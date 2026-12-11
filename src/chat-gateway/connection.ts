import type { WebSocket } from "ws";
import { CLOSE, parseClientFrame, type ServerFrame } from "@/lib/chat/protocol";
import { askAgent, STOP } from "./agent";
import { createRateLimiter } from "./limits";

/** One browser's conversation with the agent, relayed (contracts/chat-ws.md). */

export type ConnectionContext = {
  /** Never logged, never sent to the browser. */
  token: string;
  /** From the token's `exp`, in ms; a hint only. */
  tokenExp: number | null;
  /** The page's origin, presented to the agent, which checks it too. */
  origin: string;
};

export type ConnectionDeps = {
  agentChatUrl: string;
  now: () => number;
  log: (entry: Record<string, unknown>) => void;
  agentTimeoutMs?: number;
};

/** Below this, the token may expire before the agent checks it: renew first (research R3). */
export const REAUTH_MARGIN_MS = 15_000;

export function handleConnection(ws: WebSocket, ctx: ConnectionContext, deps: ConnectionDeps): void {
  const limiter = createRateLimiter();
  let inFlight: { id: string; abort: AbortController } | null = null;

  const send = (frame: ServerFrame) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(frame));
  };

  const reauth = (id: string) => {
    send({ type: "reauth", id });
    ws.close(CLOSE.REAUTH, "reauth");
  };

  ws.on("close", () => {
    inFlight?.abort.abort();
    inFlight = null;
  });

  ws.on("message", (data, isBinary) => {
    if (isBinary) {
      send({ type: "error", code: "invalid" });
      return;
    }
    void onFrame(data.toString());
  });

  async function onFrame(raw: string) {
    const parsed = parseClientFrame(raw);
    if (!parsed.ok) {
      send(parsed.id ? { type: "error", id: parsed.id, code: "invalid" } : { type: "error", code: "invalid" });
      return;
    }
    if (parsed.frame.type === "stop") {
      // Unknown or already answered: nothing to stop.
      if (inFlight?.id === parsed.frame.id) inFlight.abort.abort(STOP);
      return;
    }
    const { id, message, history } = parsed.frame;

    if (inFlight) {
      send({ type: "error", id, code: "busy_local" });
      return;
    }
    if (ctx.tokenExp !== null && ctx.tokenExp - deps.now() < REAUTH_MARGIN_MS) {
      reauth(id);
      return;
    }
    const wait = limiter.take(deps.now());
    if (wait > 0) {
      send({ type: "error", id, code: "rate_limited", retryAfter: Math.ceil(wait / 1000) });
      return;
    }

    const abort = new AbortController();
    inFlight = { id, abort };
    send({ type: "typing", id });
    const started = deps.now();

    const result = await askAgent({
      url: deps.agentChatUrl,
      token: ctx.token,
      origin: ctx.origin,
      id,
      message,
      history,
      signal: abort.signal,
      onDelta: (text) => send({ type: "delta", id, text }),
      onActivity: (label) => send({ type: "activity", id, label }),
      timeoutMs: deps.agentTimeoutMs,
    });

    const closedMeanwhile = abort.signal.aborted && abort.signal.reason !== STOP;
    if (inFlight?.id === id) inFlight = null;

    deps.log({
      event: "ask",
      outcome: closedMeanwhile
        ? "client_gone"
        : result.kind === "error"
          ? result.code
          : result.kind === "reply" && result.finish === "cancelled"
            ? "stopped"
            : result.kind,
      ms: deps.now() - started,
      ...(result.correlationId ? { correlation_id: result.correlationId } : {}),
      ...(result.detail ? { detail: result.detail } : {}),
    });
    if (closedMeanwhile) return;

    switch (result.kind) {
      case "reply":
        send({ type: "reply", id, text: result.text, finish: result.finish });
        break;
      case "reauth":
        reauth(id);
        break;
      case "error":
        send({
          type: "error",
          id,
          code: result.code,
          ...(result.retryAfter !== undefined ? { retryAfter: result.retryAfter } : {}),
        });
        break;
    }
  }
}
