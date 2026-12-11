/**
 * The Nerinho chat WebSocket protocol (specs/012-nerinho-chat-assistant/contracts/chat-ws.md).
 *
 * Shared by the browser, the chat gateway and the tests, so it must stay free of `server-only`,
 * `next/*` and anything that only runs in one of those places.
 */

/** The assistant's limits (entrePatasETurnosAgent chat contract). */
export const MESSAGE_MAX = 4000;
export const HISTORY_MAX = 50;
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export const CLOSE = {
  NORMAL: 1000,
  GOING_AWAY: 1001,
  ABNORMAL: 1006,
  REAUTH: 4001,
  POLICY: 4008,
} as const;

export type HistoryItem = { role: "user" | "assistant"; text: string };

export type AskFrame = { type: "ask"; id: string; message: string; history: HistoryItem[] };

/** Stops the answer being written; what already arrived becomes the answer. */
export type StopFrame = { type: "stop"; id: string };

export type ClientFrame = AskFrame | StopFrame;

export type ErrorCode =
  | "invalid"
  | "busy_local"
  | "rate_limited"
  | "busy"
  | "unavailable"
  | "timeout"
  | "internal";

export type Finish = "complete" | "limit" | "cancelled";

export type ServerFrame =
  | { type: "ready" }
  | { type: "typing"; id: string }
  /** What the assistant is doing meanwhile, in words for the person ("Consultando…"). */
  | { type: "activity"; id: string; label: string }
  /** A piece of the answer, as it is written. The `reply` that follows carries the whole text. */
  | { type: "delta"; id: string; text: string }
  | { type: "reply"; id: string; text: string; finish: Finish }
  | { type: "error"; id?: string; code: ErrorCode; retryAfter?: number }
  | { type: "reauth"; id?: string };

const ERROR_CODES: readonly ErrorCode[] = [
  "invalid",
  "busy_local",
  "rate_limited",
  "busy",
  "unavailable",
  "timeout",
  "internal",
];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function isValidId(value: unknown): value is string {
  return typeof value === "string" && ID_PATTERN.test(value);
}

function isValidText(value: unknown): value is string {
  return typeof value === "string" && value.length >= 1 && value.length <= MESSAGE_MAX;
}

function tryJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/** Validates a frame sent by the browser. On failure, returns the id when one could be read. */
export function parseClientFrame(
  raw: string,
): { ok: true; frame: ClientFrame } | { ok: false; id?: string } {
  const data = tryJson(raw);
  if (!isObject(data)) return { ok: false };
  const id = isValidId(data.id) ? data.id : undefined;
  const fail = id ? { ok: false as const, id } : { ok: false as const };

  if (data.type === "stop" && id) {
    return hasOnlyKeys(data, ["type", "id"]) ? { ok: true, frame: { type: "stop", id } } : fail;
  }
  if (data.type !== "ask" || !id) return fail;
  if (!hasOnlyKeys(data, ["type", "id", "message", "history"])) return fail;
  if (typeof data.message !== "string") return fail;
  const message = data.message.trim();
  if (!isValidText(message)) return fail;

  const rawHistory = data.history ?? [];
  if (!Array.isArray(rawHistory) || rawHistory.length > HISTORY_MAX) return fail;
  const history: HistoryItem[] = [];
  for (const item of rawHistory) {
    if (!isObject(item) || !hasOnlyKeys(item, ["role", "text"])) return fail;
    if (item.role !== "user" && item.role !== "assistant") return fail;
    if (!isValidText(item.text)) return fail;
    history.push({ role: item.role, text: item.text });
  }

  return { ok: true, frame: { type: "ask", id, message, history } };
}

/** Reads a frame sent by the gateway; anything unexpected is null. */
export function parseServerFrame(raw: string): ServerFrame | null {
  const data = tryJson(raw);
  if (!isObject(data)) return null;
  switch (data.type) {
    case "ready":
      return { type: "ready" };
    case "typing":
      return isValidId(data.id) ? { type: "typing", id: data.id } : null;
    case "activity":
      return isValidId(data.id) && typeof data.label === "string"
        ? { type: "activity", id: data.id, label: data.label }
        : null;
    case "delta":
      return isValidId(data.id) && typeof data.text === "string"
        ? { type: "delta", id: data.id, text: data.text }
        : null;
    case "reply":
      if (!isValidId(data.id) || typeof data.text !== "string") return null;
      return {
        type: "reply",
        id: data.id,
        text: data.text,
        finish: data.finish === "limit" || data.finish === "cancelled" ? data.finish : "complete",
      };
    case "error": {
      if (!ERROR_CODES.includes(data.code as ErrorCode)) return null;
      const frame: ServerFrame = { type: "error", code: data.code as ErrorCode };
      if (isValidId(data.id)) frame.id = data.id;
      if (typeof data.retryAfter === "number" && data.retryAfter >= 0) frame.retryAfter = data.retryAfter;
      return frame;
    }
    case "reauth":
      return isValidId(data.id) ? { type: "reauth", id: data.id } : { type: "reauth" };
    default:
      return null;
  }
}
