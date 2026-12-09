import type { ChatMessage } from "./history";
import type { ErrorCode, Finish } from "./protocol";

/** The chat window's state (data-model.md "ChatState"). */

export type Connection = "connecting" | "connected" | "reconnecting" | "offline" | "expired";

export type ChatState = {
  messages: ChatMessage[];
  open: boolean;
  unread: number;
  connection: Connection;
  /** The one ask awaiting a reply (FR-008). */
  pendingId: string | null;
  /** Its answer so far, while it is being written. Never stored: the `reply` replaces it. */
  draft: Draft | null;
};

export type Draft = { text: string; activity: string | null };

export type ChatAction =
  | { type: "greet"; text: string; at: string }
  | { type: "send"; id: string; text: string; at: string }
  | { type: "typing"; id: string }
  | { type: "activity"; id: string; label: string }
  | { type: "delta"; id: string; text: string }
  | { type: "reply"; id: string; text: string; finish: Finish; at: string }
  | { type: "error"; id?: string; code: ErrorCode; retryAfter?: number }
  | { type: "retry"; id: string }
  | { type: "connection"; value: Connection }
  | { type: "open" }
  | { type: "minimize" }
  | { type: "restore"; state: Persisted };

export const STORED_MESSAGES_MAX = 200;

export type Persisted = Pick<ChatState, "messages" | "open" | "unread">;

export function initialState(persisted?: Persisted | null): ChatState {
  return {
    messages: persisted?.messages ?? [],
    open: persisted?.open ?? false,
    unread: persisted?.unread ?? 0,
    connection: "connecting",
    pendingId: null,
    draft: null,
  };
}

function updateMessage(
  messages: ChatMessage[],
  id: string,
  change: (message: ChatMessage) => ChatMessage,
): ChatMessage[] {
  return messages.map((message) => (message.id === id && message.author === "person" ? change(message) : message));
}

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "greet":
      if (state.messages.length > 0) return state;
      return {
        ...state,
        messages: [{ id: "greeting", author: "nerinho", kind: "greeting", text: action.text, at: action.at }],
      };

    case "send":
      if (state.pendingId) return state;
      return {
        ...state,
        pendingId: action.id,
        messages: [
          ...state.messages,
          { id: action.id, author: "person", kind: "text", text: action.text, at: action.at, status: "pending" },
        ],
      };

    // The gateway started (or, after a session renewal, restarted) on the ask.
    case "typing":
      return state.pendingId === action.id ? { ...state, draft: null } : state;

    case "activity":
      if (state.pendingId !== action.id) return state;
      return { ...state, draft: { text: state.draft?.text ?? "", activity: action.label } };

    case "delta":
      if (state.pendingId !== action.id) return state;
      return { ...state, draft: { text: (state.draft?.text ?? "") + action.text, activity: null } };

    case "reply": {
      const asked = state.messages.find((m) => m.id === action.id && m.author === "person");
      if (!asked || asked.status === "answered") return state;
      const current = state.pendingId === action.id;
      const messages = updateMessage(state.messages, action.id, (m) => ({ ...m, status: "answered", failure: undefined }));
      const settled = { ...state, pendingId: current ? null : state.pendingId, draft: current ? null : state.draft };
      // Stopped before the first word: there is nothing to show.
      if (!action.text) return { ...settled, messages };
      return {
        ...settled,
        unread: state.open ? state.unread : state.unread + 1,
        messages: [
          ...messages,
          {
            id: `${action.id}:reply`,
            author: "nerinho",
            kind: "text",
            text: action.text,
            at: action.at,
            replyTo: action.id,
            finish: action.finish,
          },
        ],
      };
    }

    case "error": {
      const id = action.id ?? state.pendingId;
      if (!id) return state;
      const asked = state.messages.find((m) => m.id === id && m.author === "person");
      if (!asked || asked.status === "answered") {
        return state.pendingId === id ? { ...state, pendingId: null, draft: null } : state;
      }
      const failure = action.retryAfter !== undefined ? { code: action.code, retryAfter: action.retryAfter } : { code: action.code };
      return {
        ...state,
        pendingId: state.pendingId === id ? null : state.pendingId,
        draft: state.pendingId === id ? null : state.draft,
        messages: updateMessage(state.messages, id, (m) => ({ ...m, status: "failed", failure })),
      };
    }

    case "retry": {
      if (state.pendingId) return state;
      const failed = state.messages.find((m) => m.id === action.id && m.author === "person" && m.status === "failed");
      if (!failed) return state;
      return {
        ...state,
        pendingId: action.id,
        draft: null,
        messages: updateMessage(state.messages, action.id, (m) => ({ ...m, status: "pending", failure: undefined })),
      };
    }

    case "connection":
      return state.connection === action.value ? state : { ...state, connection: action.value };

    case "open":
      return { ...state, open: true, unread: 0 };

    case "minimize":
      return { ...state, open: false };

    case "restore":
      return { ...state, messages: action.state.messages, open: action.state.open, unread: action.state.unread };
  }
}

export function serialize(state: Persisted): string {
  const persisted: Persisted = {
    messages: state.messages.slice(-STORED_MESSAGES_MAX),
    open: state.open,
    unread: state.unread,
  };
  return JSON.stringify(persisted);
}

/**
 * Reads what serialize wrote. A message still pending when the page went away will never get its
 * reply, so it comes back as failed, with "Tentar de novo".
 */
export function deserialize(json: string | null): Persisted | null {
  if (!json) return null;
  try {
    const data = JSON.parse(json) as Partial<Persisted>;
    if (!Array.isArray(data.messages)) return null;
    const messages = data.messages
      .filter(
        (m): m is ChatMessage =>
          typeof m === "object" &&
          m !== null &&
          typeof m.id === "string" &&
          (m.author === "person" || m.author === "nerinho") &&
          typeof m.text === "string" &&
          typeof m.at === "string",
      )
      .map((m) =>
        m.author === "person" && m.status === "pending"
          ? { ...m, status: "failed" as const, failure: { code: "unavailable" as const } }
          : m,
      );
    return {
      messages,
      open: data.open === true,
      unread: typeof data.unread === "number" && data.unread > 0 ? Math.floor(data.unread) : 0,
    };
  } catch {
    return null;
  }
}
