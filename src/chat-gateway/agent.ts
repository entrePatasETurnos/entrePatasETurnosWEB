import { WebSocket } from "ws";
import type { ErrorCode, Finish, HistoryItem } from "@/lib/chat/protocol";

/**
 * One question to entrePatasETurnosAgent, over its WebSocket on /api/chat (its
 * specs/004-websocket-chat contract), made as the signed-in person.
 *
 * Each question gets its own connection: auth, chat, answer, close. Idle chat windows then hold none
 * of the agent's connection slots, every question carries a token checked just before, and closing
 * the connection is all it takes to make the agent stop working on an answer.
 */

export type AgentResult = (
  | { kind: "reply"; text: string; finish: Finish }
  | { kind: "error"; code: ErrorCode; retryAfter?: number }
  | { kind: "reauth" }
) & {
  correlationId?: string;
  /** For the log only: why the connection failed (e.g. "http_403", "close_1012"). */
  detail?: string;
};

export type AskAgentOptions = {
  /** The agent's /api/chat; http(s):// and ws(s):// mean the same. */
  url: string;
  /** Sent in the first frame, never in the URL. */
  token: string;
  /** The page's origin, already checked by the gateway; the agent has its own allowlist. */
  origin: string;
  id: string;
  message: string;
  history: HistoryItem[];
  /** Aborted with STOP when the person stops the answer, or otherwise when the browser goes away. */
  signal: AbortSignal;
  onDelta(text: string): void;
  onActivity(label: string): void;
  /** The agent answers within 110 s; a little more covers the network. */
  timeoutMs?: number;
};

/** Abort reason: the person pressed "Parar". What was already written is the answer. */
export const STOP = "stop";

const HANDSHAKE_TIMEOUT_MS = 10_000;
const MAX_EVENT_BYTES = 1024 * 1024;

const ERROR_CODES: Record<string, ErrorCode> = {
  invalid_request: "invalid",
  busy: "busy",
  rate_limited: "rate_limited",
  unavailable: "unavailable",
  timeout: "timeout",
  internal: "internal",
};

type AgentEvent = Record<string, unknown> & { type?: unknown };

function parseEvent(raw: string): AgentEvent | null {
  try {
    const data: unknown = JSON.parse(raw);
    return typeof data === "object" && data !== null && !Array.isArray(data) ? (data as AgentEvent) : null;
  } catch {
    return null;
  }
}

function errorResult(event: AgentEvent): AgentResult {
  const code = String((event.error as { code?: unknown } | null | undefined)?.code);
  if (code === "unauthorized" || code === "token_expired") return { kind: "reauth" };
  const retryAfter = event.retry_after;
  return {
    kind: "error",
    code: ERROR_CODES[code] ?? "internal",
    ...(typeof retryAfter === "number" && retryAfter >= 0 ? { retryAfter } : {}),
  };
}

/** The agent closed without a final event (its contract's "Close codes"). */
function closeResult(closeCode: number): AgentResult {
  const detail = `close_${closeCode}`;
  if (closeCode === 4401) return { kind: "reauth", detail };
  if (closeCode === 1009) return { kind: "error", code: "invalid", detail };
  if (closeCode === 1003 || closeCode === 1008) return { kind: "error", code: "internal", detail };
  return { kind: "error", code: "unavailable", detail };
}

export function askAgent(options: AskAgentOptions): Promise<AgentResult> {
  const { url, token, origin, id, message, history, signal, onDelta, onActivity, timeoutMs = 125_000 } = options;

  return new Promise((resolve) => {
    let text = "";
    let correlationId: string | undefined;
    let settled = false;

    const ws = new WebSocket(url, {
      origin,
      perMessageDeflate: false,
      handshakeTimeout: HANDSHAKE_TIMEOUT_MS,
      maxPayload: MAX_EVENT_BYTES,
    });

    const finish = (result: AgentResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      // Safe in any state: while still connecting it aborts the handshake.
      ws.close(1000);
      resolve(correlationId ? { correlationId, ...result } : result);
    };

    const onAbort = () =>
      finish(
        signal.reason === STOP
          ? { kind: "reply", text, finish: "cancelled" }
          : { kind: "error", code: "unavailable" },
      );
    const timer = setTimeout(() => finish({ kind: "error", code: "timeout" }), timeoutMs);

    // Stays attached to the end: an "error" event nobody listens to would crash the gateway.
    ws.on("error", (error: NodeJS.ErrnoException) =>
      finish({ kind: "error", code: "unavailable", detail: error.code ?? "connection_error" }),
    );
    ws.on("unexpected-response", (_request, response) => {
      response.resume();
      finish({ kind: "error", code: "unavailable", detail: `http_${response.statusCode}` });
    });
    ws.on("close", (code) => finish(closeResult(code)));
    ws.on("open", () => ws.send(JSON.stringify({ type: "auth", token })));

    ws.on("message", (data) => {
      if (settled) return;
      const event = parseEvent(data.toString());
      if (!event) return;
      if (event.type === "ready") {
        ws.send(JSON.stringify({ type: "chat", id, message, history }));
        return;
      }
      // Connection-level errors (bad token, agent at capacity) carry no id.
      if (event.type === "error" && (event.id === undefined || event.id === id)) {
        if (typeof event.correlation_id === "string") correlationId = event.correlation_id;
        finish(errorResult(event));
        return;
      }
      if (event.id !== id) return;
      switch (event.type) {
        case "ack":
          if (typeof event.correlation_id === "string") correlationId = event.correlation_id;
          break;
        case "activity":
          if (typeof event.label === "string") onActivity(event.label);
          break;
        case "delta":
          if (typeof event.text === "string" && event.text) {
            text += event.text;
            onDelta(event.text);
          }
          break;
        case "done":
          if (event.finish === "cancelled") finish({ kind: "error", code: "unavailable", detail: "cancelled" });
          else if (!text) finish({ kind: "error", code: "internal", detail: "empty" });
          else finish({ kind: "reply", text, finish: event.finish === "limit" ? "limit" : "complete" });
          break;
      }
    });

    if (signal.aborted) onAbort();
    else signal.addEventListener("abort", onAbort, { once: true });
  });
}
