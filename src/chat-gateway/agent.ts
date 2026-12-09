import type { ErrorCode, Finish, HistoryItem } from "@/lib/chat/protocol";

/**
 * One call to entrePatasETurnosAgent's POST /api/chat (its specs/003-api-chat-endpoint contract),
 * made as the signed-in person (research R5). Exactly `{ message, history }`: the agent refuses
 * any other field.
 */

export type AgentResult =
  | { kind: "reply"; text: string; finish: Finish; correlationId?: string }
  | { kind: "error"; code: ErrorCode; retryAfter?: number; correlationId?: string }
  | { kind: "reauth"; correlationId?: string };

export type AskAgentOptions = {
  url: string;
  token: string;
  message: string;
  history: HistoryItem[];
  /** Aborted when the browser goes away; the agent then stops working on it. */
  signal: AbortSignal;
  fetchImpl?: typeof fetch;
  /** The agent answers within 120 s; a little more covers the network. */
  timeoutMs?: number;
};

const AGENT_503_CODES: readonly ErrorCode[] = ["busy", "unavailable", "timeout"];

function retryAfterSeconds(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.round(seconds) : undefined;
}

function errorCodeOf(body: unknown): unknown {
  if (typeof body !== "object" || body === null) return undefined;
  const error = (body as { error?: unknown }).error;
  if (typeof error !== "object" || error === null) return undefined;
  return (error as { code?: unknown }).code;
}

export async function askAgent(options: AskAgentOptions): Promise<AgentResult> {
  const { url, token, message, history, signal, fetchImpl = fetch, timeoutMs = 125_000 } = options;
  const timeout = AbortSignal.timeout(timeoutMs);

  let response: Response;
  let body: unknown;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ message, history }),
      signal: AbortSignal.any([signal, timeout]),
      cache: "no-store",
    });
    const text = await response.text();
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      body = undefined;
    }
  } catch {
    return { kind: "error", code: timeout.aborted ? "timeout" : "unavailable" };
  }

  const correlationId = response.headers.get("x-correlation-id") ?? undefined;
  const meta = correlationId ? { correlationId } : {};

  if (response.status === 200) {
    const reply = (body as { reply?: { text?: unknown } } | undefined)?.reply;
    if (typeof reply?.text !== "string" || reply.text.length === 0) {
      return { kind: "error", code: "internal", ...meta };
    }
    const finish: Finish = (body as { finish?: unknown }).finish === "limit" ? "limit" : "complete";
    return { kind: "reply", text: reply.text, finish, ...meta };
  }
  if (response.status === 401) return { kind: "reauth", ...meta };
  if (response.status === 400 || response.status === 413) return { kind: "error", code: "invalid", ...meta };
  if (response.status === 503) {
    const code = errorCodeOf(body);
    const retryAfter = retryAfterSeconds(response.headers.get("retry-after"));
    return {
      kind: "error",
      code: AGENT_503_CODES.includes(code as ErrorCode) ? (code as ErrorCode) : "unavailable",
      ...(retryAfter !== undefined ? { retryAfter } : {}),
      ...meta,
    };
  }
  return { kind: "error", code: "internal", ...meta };
}
