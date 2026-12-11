"use client";

import { useCallback, useEffect, useReducer, useRef, type KeyboardEvent } from "react";
import { buildHistory } from "@/lib/chat/history";
import { COPY, greeting, type ChatRole } from "@/lib/chat/persona";
import { MESSAGE_MAX, type ServerFrame } from "@/lib/chat/protocol";
import { chatReducer, deserialize, initialState, serialize, type ChatState, type Connection } from "@/lib/chat/state";
import { ChatBadge } from "./ChatBadge";
import { ChatWindow } from "./ChatWindow";
import { useChatSocket } from "./useChatSocket";
import styles from "./chat.module.css";

/**
 * Nerinho's chat on every signed-in page (spec 012). Mounted by the /app and /admin layouts, so it
 * survives navigation inside an area; sessionStorage makes it survive reloads (research R10).
 */

const STORAGE_PREFIX = "nerinho:";

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null; // blocked storage: the chat still works, in memory
  }
}

export function NerinhoChat({
  firstName,
  role,
  conversationKey,
}: {
  firstName: string;
  role: ChatRole;
  conversationKey: string;
}) {
  const storageKey = `${STORAGE_PREFIX}v1:${conversationKey}`;
  const [state, dispatch] = useReducer(chatReducer, undefined, () => initialState());
  /** Storage is written only after it was read, and no longer once the person signs out. */
  const restoredRef = useRef(false);

  const stateRef = useRef<ChatState>(state);
  useEffect(() => {
    stateRef.current = state;
  });

  /** The ask interrupted by a token renewal, resent as soon as the socket is back. */
  const resendRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const badgeRef = useRef<HTMLButtonElement>(null);
  /** Focus moves only when the person opens or minimizes, never on page load. */
  const focusOnToggleRef = useRef(false);

  // Restore this session's conversation; forget any other (an earlier sign-in's).
  useEffect(() => {
    const store = storage();
    if (store) {
      for (let i = store.length - 1; i >= 0; i--) {
        const key = store.key(i);
        if (key?.startsWith(STORAGE_PREFIX) && key !== storageKey) store.removeItem(key);
      }
      const persisted = deserialize(store.getItem(storageKey));
      if (persisted) dispatch({ type: "restore", state: persisted });
    }
    dispatch({ type: "greet", text: greeting(firstName), at: new Date().toISOString() });
    restoredRef.current = true;
  }, [storageKey, firstName]);

  // Not on every state change: an answer being written arrives in many small pieces.
  const { messages, open: isOpen, unread } = state;
  useEffect(() => {
    if (!restoredRef.current) return;
    try {
      storage()?.setItem(storageKey, serialize({ messages, open: isOpen, unread }));
    } catch {
      // full or blocked storage: keep going in memory
    }
  }, [messages, isOpen, unread, storageKey]);

  const sendAsk = useRef<(id: string, text: string) => void>(() => undefined);

  const onFrame = useCallback((frame: ServerFrame) => {
    const at = new Date().toISOString();
    switch (frame.type) {
      case "ready": {
        const id = resendRef.current;
        resendRef.current = null;
        const message = id && stateRef.current.messages.find((m) => m.id === id && m.status === "pending");
        if (message) sendAsk.current(message.id, message.text);
        break;
      }
      case "reply":
        dispatch({ type: "reply", id: frame.id, text: frame.text, finish: frame.finish, at });
        break;
      case "error":
        if (frame.code !== "busy_local") dispatch({ type: "error", id: frame.id, code: frame.code, retryAfter: frame.retryAfter });
        break;
      case "reauth":
        resendRef.current = frame.id ?? stateRef.current.pendingId;
        break;
      case "typing":
      case "activity":
      case "delta":
        dispatch(frame);
        break;
    }
  }, []);

  const onStatus = useCallback((value: Connection) => {
    dispatch({ type: "connection", value });
    // Anything still waiting will not be answered on this connection.
    if (value === "reconnecting" || value === "offline" || value === "expired") {
      resendRef.current = null;
      if (stateRef.current.pendingId) dispatch({ type: "error", id: stateRef.current.pendingId, code: "unavailable" });
    }
  }, []);

  const socket = useChatSocket({ onFrame, onStatus });

  useEffect(() => {
    sendAsk.current = (id, text) => {
      const history = buildHistory(stateRef.current.messages.filter((m) => m.id !== id));
      if (!socket.send({ type: "ask", id, message: text, history })) {
        dispatch({ type: "error", id, code: "unavailable" });
      }
    };
  }, [socket]);

  // Signing out clears the conversation before the sign-out action runs (FR-005).
  useEffect(() => {
    const onSubmit = (event: Event) => {
      if (!(event.target instanceof HTMLFormElement) || !event.target.hasAttribute("data-signout")) return;
      try {
        storage()?.removeItem(storageKey);
      } catch {
        // nothing to clear
      }
      restoredRef.current = false;
      socket.stop();
    };
    document.addEventListener("submit", onSubmit, { capture: true });
    return () => document.removeEventListener("submit", onSubmit, { capture: true });
  }, [socket, storageKey]);

  useEffect(() => {
    if (!focusOnToggleRef.current) return;
    focusOnToggleRef.current = false;
    if (state.open) inputRef.current?.focus();
    else badgeRef.current?.focus();
  }, [state.open]);

  function onSend(text: string): boolean {
    const message = text.trim();
    const current = stateRef.current;
    if (!message || message.length > MESSAGE_MAX || current.pendingId || current.connection !== "connected") return false;
    const id = crypto.randomUUID();
    dispatch({ type: "send", id, text: message, at: new Date().toISOString() });
    sendAsk.current(id, message);
    return true;
  }

  function onRetry(id: string) {
    const message = stateRef.current.messages.find((m) => m.id === id && m.status === "failed");
    if (!message || stateRef.current.pendingId || stateRef.current.connection !== "connected") return;
    dispatch({ type: "retry", id });
    sendAsk.current(id, message.text);
  }

  function onStop() {
    const id = stateRef.current.pendingId;
    if (id) socket.send({ type: "stop", id });
    inputRef.current?.focus();
  }

  function open() {
    focusOnToggleRef.current = true;
    dispatch({ type: "open" });
  }

  function minimize() {
    focusOnToggleRef.current = true;
    dispatch({ type: "minimize" });
  }

  function onPanelKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      minimize();
    }
  }

  return (
    <div data-nerinho-chat="" className={styles.root}>
      {state.open ? (
        <section className={styles.panel} aria-label={COPY.region} onKeyDown={onPanelKeyDown}>
          <ChatWindow
            state={state}
            role={role}
            onSend={onSend}
            onRetry={onRetry}
            onStop={onStop}
            onMinimize={minimize}
            onReconnect={socket.reconnect}
            inputRef={inputRef}
          />
        </section>
      ) : (
        <ChatBadge ref={badgeRef} unread={state.unread} onOpen={open} />
      )}
    </div>
  );
}
