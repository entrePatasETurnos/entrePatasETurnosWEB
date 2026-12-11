"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import type { ChatMessage } from "@/lib/chat/history";
import { splitLinks } from "@/lib/chat/links";
import { COPY, NERINHO, SUGGESTIONS, type ChatRole } from "@/lib/chat/persona";
import { MESSAGE_MAX } from "@/lib/chat/protocol";
import type { ChatState } from "@/lib/chat/state";
import { NerinhoAvatar } from "./NerinhoAvatar";
import styles from "./chat.module.css";

/** The open chat (contracts/ui-chat.md "Open"). Presentational: NerinhoChat owns the state. */

const COUNTER_FROM = 3500;
const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

type Props = {
  state: ChatState;
  role: ChatRole;
  /** Returns false when the message could not be sent (the text then stays in the box). */
  onSend(text: string): boolean;
  onRetry(id: string): void;
  /** Stops the answer being written. */
  onStop(): void;
  onMinimize(): void;
  onReconnect(): void;
  inputRef: Ref<HTMLTextAreaElement>;
};

function failureText(message: ChatMessage): string {
  if (message.failure?.code === "rate_limited") return COPY.rateLimited(message.failure.retryAfter ?? 60);
  return COPY.patrol;
}

function MessageText({ text }: { text: string }) {
  return (
    <p className={styles.text}>
      {splitLinks(text).map((segment, i) =>
        segment.kind === "link" ? (
          <a key={i} href={segment.value} target="_blank" rel="noopener noreferrer">
            {segment.value}
          </a>
        ) : (
          <span key={i}>{segment.value}</span>
        ),
      )}
    </p>
  );
}

function ConnectionLine({ state, onReconnect }: { state: ChatState; onReconnect(): void }) {
  const pathname = usePathname();
  switch (state.connection) {
    case "connected":
      return null;
    case "connecting":
      return <p className={styles.connection}>{COPY.connecting}</p>;
    case "reconnecting":
      return <p className={styles.connection}>{COPY.reconnecting}</p>;
    case "offline":
      return (
        <p className={`${styles.connection} ${styles.connectionProblem}`}>
          {COPY.gaveUp}{" "}
          <button type="button" className={styles.linkButton} onClick={onReconnect}>
            {COPY.reconnect}
          </button>
        </p>
      );
    case "expired":
      return (
        <p className={`${styles.connection} ${styles.connectionProblem}`}>
          {COPY.sessionExpired}{" "}
          <a href={`/entrar?de=${encodeURIComponent(pathname)}`}>{COPY.signIn}</a>
        </p>
      );
  }
}

export function ChatWindow({ state, role, onSend, onRetry, onStop, onMinimize, onReconnect, inputRef }: Props) {
  const [draft, setDraft] = useState("");
  const logRef = useRef<HTMLOListElement>(null);
  // Whether the person is reading the newest messages, and how many there were when they scrolled
  // away: newer ones get a "Nova mensagem" jump instead of yanking the view.
  const [atBottom, setAtBottom] = useState(true);
  const [seenCount, setSeenCount] = useState(state.messages.length);

  const connected = state.connection === "connected";
  const pending = state.pendingId !== null;
  const trimmed = draft.trim();
  const excess = trimmed.length - MESSAGE_MAX;
  const canSend = connected && !pending && trimmed.length > 0 && excess <= 0;
  const asked = state.messages.some((m) => m.author === "person");

  const newBelow = !atBottom && state.messages.length > seenCount;

  // Follow the conversation while the person is at the bottom.
  useLayoutEffect(() => {
    const log = logRef.current;
    if (log && atBottom) log.scrollTop = log.scrollHeight;
  }, [state.messages, state.draft, pending, atBottom]);

  function onScroll() {
    const log = logRef.current;
    if (!log) return;
    const bottom = log.scrollHeight - log.scrollTop - log.clientHeight < 48;
    if (bottom !== atBottom) {
      setAtBottom(bottom);
      if (!bottom) setSeenCount(state.messages.length);
    }
  }

  function jumpToNewest() {
    setAtBottom(true);
  }

  function submit() {
    if (!canSend) return;
    setAtBottom(true);
    if (onSend(trimmed)) setDraft("");
  }

  function onComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <>
      <header className={styles.header}>
        <NerinhoAvatar size={44} decorative />
        <div className={styles.title}>
          <h2 className={styles.name}>{NERINHO.name}</h2>
          <p className={styles.subtitle}>{NERINHO.subtitle}</p>
        </div>
        <button type="button" className={styles.minimize} onClick={onMinimize} aria-label={COPY.minimize}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      <div role="status" className={styles.connectionSlot}>
        <ConnectionLine state={state} onReconnect={onReconnect} />
      </div>

      <ol ref={logRef} className={styles.log} role="log" aria-live="polite" aria-relevant="additions" onScroll={onScroll}>
        {state.messages.map((message) => {
          const mine = message.author === "person";
          return (
            <li key={message.id} className={`${styles.message} ${mine ? styles.mine : styles.theirs}`}>
              {!mine && (
                <span className={styles.messageAvatar}>
                  <NerinhoAvatar size={28} decorative />
                </span>
              )}
              <div className={styles.bubble}>
                <span className={styles.meta}>
                  <span className={styles.author}>{mine ? COPY.you : NERINHO.name}</span>{" "}
                  <time dateTime={message.at}>{time.format(new Date(message.at))}</time>
                </span>
                <MessageText text={message.text} />
                {mine && message.status === "failed" && (
                  <div className={styles.failure} role="alert">
                    <span>{failureText(message)}</span>
                    <button
                      type="button"
                      className={styles.linkButton}
                      onClick={() => onRetry(message.id)}
                      disabled={!connected || pending}
                    >
                      {COPY.retry}
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
        {pending && state.draft?.text && (
          // Hidden from screen readers, which would read every fragment: they get the finished
          // message, and "typing" below meanwhile. Plain text, so no half-written links.
          <li className={`${styles.message} ${styles.theirs}`} aria-hidden="true">
            <span className={styles.messageAvatar}>
              <NerinhoAvatar size={28} decorative />
            </span>
            <div className={styles.bubble}>
              <span className={styles.meta}>
                <span className={styles.author}>{NERINHO.name}</span>
              </span>
              <p className={styles.text}>{state.draft.text}</p>
            </div>
          </li>
        )}
      </ol>

      {newBelow && (
        <button type="button" className={styles.newBelow} onClick={jumpToNewest}>
          Nova mensagem ↓
        </button>
      )}

      {pending && (
        <p className={styles.typing}>
          <span className={styles.paws} aria-hidden="true">
            <span>🐾</span>
            <span>🐾</span>
            <span>🐾</span>
          </span>
          {state.draft?.activity ?? COPY.typing}
          <button type="button" className={styles.linkButton} onClick={onStop} aria-label={COPY.stopLabel}>
            {COPY.stop}
          </button>
        </p>
      )}

      {!asked && (
        <div className={styles.suggestions} role="group" aria-label={COPY.suggestionsLabel}>
          {SUGGESTIONS[role].slice(0, 3).map((question) => (
            <button
              key={question}
              type="button"
              className={styles.suggestion}
              disabled={!connected || pending}
              onClick={() => onSend(question)}
            >
              {question}
            </button>
          ))}
        </div>
      )}

      <form
        className={styles.composer}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label htmlFor="nerinho-input" className={styles.visuallyHidden}>
          {COPY.inputLabel}
        </label>
        <textarea
          id="nerinho-input"
          ref={inputRef}
          className={styles.input}
          rows={1}
          value={draft}
          placeholder={COPY.placeholder}
          disabled={state.connection === "expired"}
          aria-describedby={trimmed.length > COUNTER_FROM ? "nerinho-counter" : undefined}
          aria-invalid={excess > 0 || undefined}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onComposerKeyDown}
        />
        <button type="submit" className={styles.send} disabled={!canSend}>
          {COPY.send}
        </button>
        {trimmed.length > COUNTER_FROM && (
          <p id="nerinho-counter" className={`${styles.counter} ${excess > 0 ? styles.counterOver : ""}`}>
            {excess > 0 ? COPY.tooLong(excess) : COPY.remaining(-excess)}
          </p>
        )}
      </form>
    </>
  );
}
