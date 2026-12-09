/** Relaying asks to the agent (contracts/chat-ws.md; research R3, R5, R7, R8). */
import { afterEach, describe, expect, it } from "vitest";
import { CLOSE } from "@/lib/chat/protocol";
import type { GatewayDeps } from "@/chat-gateway/main";
import {
  answer,
  connect,
  defaultHandler,
  open,
  ORIGIN,
  startAgent,
  startGateway,
  tokenWithExp,
  type AgentScript,
  type AgentTurn,
} from "./chat-gateway-harness";

let stops: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const stop of stops.reverse()) await stop();
  stops = [];
});

async function gateway(script?: AgentScript, overrides: Partial<GatewayDeps> = {}) {
  const agent = await startAgent(script);
  stops.push(agent.close);
  const started = await startGateway(defaultHandler(), overrides, agent.url);
  stops.push(started.close);
  return { ...started, agent };
}

const ask = (id: string, message = "Quais serviços?", history: unknown[] = []) => ({ type: "ask", id, message, history });

/** A script that keeps the question open and hands it to the test. */
function held() {
  let resolve!: (turn: AgentTurn) => void;
  const turn = new Promise<AgentTurn>((r) => (resolve = r));
  return { script: { onChat: (t: AgentTurn) => resolve(t) }, turn };
}

describe("asking the agent", () => {
  it("relays the answer as it is written, speaking to the agent exactly as its contract says", async () => {
    const logs: Record<string, unknown>[] = [];
    const { url, agent } = await gateway(
      {
        onChat: ({ id, send }) => {
          send({ type: "ack", id, correlation_id: "c1" });
          send({ type: "activity", id, kind: "info", label: "Consultando informações…" });
          send({ type: "delta", id, text: "Hotel, " });
          send({ type: "delta", id, text: "banho!" });
          send({ type: "done", id, correlation_id: "c1", finish: "limit" });
        },
      },
      { log: (entry) => logs.push(entry) },
    );
    const client = await open(url, { cookie: "ept_at=tok-9" });
    const history = [
      { role: "user", text: "Oi" },
      { role: "assistant", text: "Olá" },
    ];
    client.send(ask("q1", "  Quais serviços?  ", history));

    expect(await client.next()).toEqual({ type: "typing", id: "q1" });
    expect(await client.next()).toEqual({ type: "activity", id: "q1", label: "Consultando informações…" });
    expect(await client.next()).toEqual({ type: "delta", id: "q1", text: "Hotel, " });
    expect(await client.next()).toEqual({ type: "delta", id: "q1", text: "banho!" });
    expect(await client.next()).toEqual({ type: "reply", id: "q1", text: "Hotel, banho!", finish: "limit" });

    expect(agent.seen).toEqual([
      {
        path: "/api/chat",
        origin: ORIGIN,
        frames: [
          { type: "auth", token: "tok-9" },
          { type: "chat", id: "q1", message: "Quais serviços?", history },
        ],
      },
    ]);
    expect(logs).toContainEqual(expect.objectContaining({ event: "ask", outcome: "reply", correlation_id: "c1" }));
    expect(JSON.stringify(logs)).not.toMatch(/tok-9|Hotel|serviços/);
    client.ws.close();
  });

  it("refuses a second ask while one is pending, without calling the agent again (FR-008)", async () => {
    const { script, turn } = held();
    const { url, agent } = await gateway(script);
    const client = await open(url);
    client.send(ask("q1"));
    expect(await client.next()).toEqual({ type: "typing", id: "q1" });
    client.send(ask("q2"));
    expect(await client.next()).toEqual({ type: "error", id: "q2", code: "busy_local" });
    answer(await turn);
    expect(await client.next()).toMatchObject({ type: "delta", id: "q1" });
    expect(await client.next()).toMatchObject({ type: "reply", id: "q1" });
    expect(agent.seen).toHaveLength(1);
    client.ws.close();
  });

  it("answers invalid frames with error invalid", async () => {
    const { url, agent } = await gateway();
    const client = await open(url);
    client.send("not json");
    expect(await client.next()).toEqual({ type: "error", code: "invalid" });
    client.send(ask("q1", ""));
    expect(await client.next()).toEqual({ type: "error", id: "q1", code: "invalid" });
    expect(agent.seen).toHaveLength(0);
    client.ws.close();
  });

  const failing = (code: string, extra: object = {}): AgentScript => ({
    onChat: ({ id, send }) => send({ type: "error", id, error: { code, message: "x" }, ...extra }),
  });

  it.each<[string, AgentScript, object]>([
    ["error invalid_request", failing("invalid_request"), { code: "invalid" }],
    ["error busy", failing("busy", { retry_after: 5 }), { code: "busy", retryAfter: 5 }],
    ["error rate_limited", failing("rate_limited", { retry_after: 9 }), { code: "rate_limited", retryAfter: 9 }],
    ["error unavailable", failing("unavailable", { retry_after: 30 }), { code: "unavailable", retryAfter: 30 }],
    ["error timeout", failing("timeout"), { code: "timeout" }],
    ["error internal", failing("internal"), { code: "internal" }],
    ["error of a new kind", failing("weird"), { code: "internal" }],
    [
      "over capacity",
      {
        onAuth: (send, close) => {
          send({ type: "error", error: { code: "busy", message: "x" }, retry_after: 5 });
          close(1013);
        },
      },
      { code: "busy", retryAfter: 5 },
    ],
    ["restarting (1012)", { onAuth: (_send, close) => close(1012) }, { code: "unavailable" }],
    ["frame too large (1009)", { onChat: ({ close }) => close(1009) }, { code: "invalid" }],
    ["refused upgrade", { refuse: 403 }, { code: "unavailable" }],
    [
      "an empty answer",
      { onChat: ({ id, send }) => send({ type: "done", id, correlation_id: "c", finish: "complete" }) },
      { code: "internal" },
    ],
    [
      "an answer the agent cancelled itself",
      { onChat: ({ id, send }) => send({ type: "done", id, correlation_id: "c", finish: "cancelled" }) },
      { code: "unavailable" },
    ],
  ])("maps agent %s to an error frame", async (_name, script, expected) => {
    const { url } = await gateway(script);
    const client = await open(url);
    client.send(ask("q1"));
    await client.next(); // typing
    expect(await client.next()).toEqual({ type: "error", id: "q1", ...expected });
    client.ws.close();
  });

  it("maps an unreachable agent to unavailable", async () => {
    const started = await startGateway(defaultHandler());
    stops.push(started.close);
    const client = await open(started.url);
    client.send(ask("q1"));
    await client.next();
    expect(await client.next()).toEqual({ type: "error", id: "q1", code: "unavailable" });
    client.ws.close();
  });

  it("logs why the agent refused the connection", async () => {
    const logs: Record<string, unknown>[] = [];
    const { url } = await gateway({ refuse: 403 }, { log: (entry) => logs.push(entry) });
    const client = await open(url);
    client.send(ask("q1"));
    await client.next();
    await client.next();
    expect(logs).toContainEqual(expect.objectContaining({ outcome: "unavailable", detail: "http_403" }));
    client.ws.close();
  });

  it("maps an agent that does not answer in time to timeout", async () => {
    const { url } = await gateway(held().script, { agentTimeoutMs: 50 });
    const client = await open(url);
    client.send(ask("q1"));
    await client.next();
    expect(await client.next()).toEqual({ type: "error", id: "q1", code: "timeout" });
    client.ws.close();
  });

  it("closes the agent's connection when the browser goes away", async () => {
    const { script, turn } = held();
    const { url } = await gateway(script);
    const client = await open(url);
    client.send(ask("q1"));
    const { closed } = await turn;
    client.ws.close();
    await closed;
  });
});

describe("stopping an answer", () => {
  it("keeps what was written, makes the agent stop, and takes the next ask", async () => {
    const first = held();
    let asks = 0;
    const { url } = await gateway({
      onChat: (turn) => (asks++ === 0 ? first.script.onChat(turn) : answer(turn)),
    });
    const client = await open(url);
    client.send(ask("q1"));
    const turn = await first.turn;
    turn.send({ type: "delta", id: "q1", text: "Era uma vez" });
    expect(await client.next()).toEqual({ type: "typing", id: "q1" });
    expect(await client.next()).toEqual({ type: "delta", id: "q1", text: "Era uma vez" });

    client.send({ type: "stop", id: "q1" });
    expect(await client.next()).toEqual({ type: "reply", id: "q1", text: "Era uma vez", finish: "cancelled" });
    await turn.closed;

    client.send(ask("q2"));
    expect(await client.next()).toEqual({ type: "typing", id: "q2" });
    expect(await client.next()).toMatchObject({ type: "delta", id: "q2" });
    expect(await client.next()).toMatchObject({ type: "reply", id: "q2", finish: "complete" });
    client.ws.close();
  });

  it("works while still connecting to the agent", async () => {
    const { url } = await gateway({ onAuth: () => undefined });
    const client = await open(url);
    client.send(ask("q1"));
    client.send({ type: "stop", id: "q1" });
    expect(await client.next()).toEqual({ type: "typing", id: "q1" });
    expect(await client.next()).toEqual({ type: "reply", id: "q1", text: "", finish: "cancelled" });
    client.ws.close();
  });

  it("ignores a stop for anything else", async () => {
    const { script, turn } = held();
    const { url } = await gateway(script);
    const client = await open(url);
    client.send(ask("q1"));
    await turn;
    client.send({ type: "stop", id: "other" });
    answer(await turn);
    expect(await client.next()).toMatchObject({ type: "typing" });
    expect(await client.next()).toMatchObject({ type: "delta" });
    expect(await client.next()).toMatchObject({ type: "reply", finish: "complete" });
    client.ws.close();
  });
});

describe("token renewal (research R3)", () => {
  it("asks the browser to renew when the token is about to expire, without calling the agent", async () => {
    const { url, agent } = await gateway();
    const soon = Math.floor(Date.now() / 1000) + 5;
    const client = await open(url, { cookie: `ept_at=${tokenWithExp(soon)}` });
    client.send(ask("q1"));
    expect(await client.next()).toEqual({ type: "reauth", id: "q1" });
    expect((await client.closed).code).toBe(CLOSE.REAUTH);
    expect(agent.seen).toHaveLength(0);
  });

  it.each<[string, AgentScript]>([
    [
      "refuses the token",
      {
        onAuth: (send, close) => {
          send({ type: "error", error: { code: "unauthorized", message: "x" } });
          close(4401);
        },
      },
    ],
    ["closes 4401", { onAuth: (_send, close) => close(4401) }],
    [
      "says the token expired",
      { onChat: ({ id, send }) => send({ type: "error", id, error: { code: "token_expired", message: "x" } }) },
    ],
  ])("asks the browser to renew when the agent %s", async (_name, script) => {
    const { url } = await gateway(script);
    const later = Math.floor(Date.now() / 1000) + 600;
    const client = await open(url, { cookie: `ept_at=${tokenWithExp(later)}` });
    client.send(ask("q1"));
    expect(await client.next()).toEqual({ type: "typing", id: "q1" });
    expect(await client.next()).toEqual({ type: "reauth", id: "q1" });
    expect((await client.closed).code).toBe(CLOSE.REAUTH);
  });
});

describe("abuse limits (research R8)", () => {
  it("allows 10 asks a minute per connection", async () => {
    const { url } = await gateway();
    const client = await open(url);
    for (let i = 0; i < 10; i++) {
      client.send(ask(`q${i}`));
      expect(await client.next()).toMatchObject({ type: "typing" });
      expect(await client.next()).toMatchObject({ type: "delta" });
      expect(await client.next()).toMatchObject({ type: "reply" });
    }
    client.send(ask("q10"));
    const limited = await client.next();
    expect(limited).toMatchObject({ type: "error", id: "q10", code: "rate_limited" });
    expect(limited.type === "error" && limited.retryAfter).toBeGreaterThan(0);
    client.ws.close();
  });

  it("refuses a 6th connection with the same token", async () => {
    const { url } = await gateway();
    const clients = [];
    for (let i = 0; i < 5; i++) clients.push(await open(url, { cookie: "ept_at=same" }));
    expect(await connect(url, { cookie: "ept_at=same" })).toEqual({ status: 429 });
    const other = await open(url, { cookie: "ept_at=other" });

    clients[0].ws.close();
    await clients[0].closed;
    await expect.poll(async () => {
      const result = await connect(url, { cookie: "ept_at=same" });
      if ("client" in result) result.client.ws.close();
      return "client" in result;
    }).toBe(true);

    for (const client of [...clients.slice(1), other]) client.ws.close();
  });
});

describe("keep-alive (research R7)", () => {
  it("pings, and drops a browser that stops answering", async () => {
    const { url } = await gateway(undefined, { pingIntervalMs: 30 });

    const healthy = await open(url);
    let pings = 0;
    healthy.ws.on("ping", () => pings++);
    await expect.poll(() => pings, { timeout: 1000 }).toBeGreaterThan(3);
    expect(healthy.ws.readyState).toBe(healthy.ws.OPEN);

    const silent = await open(url, { autoPong: false });
    expect((await silent.closed).code).toBe(CLOSE.ABNORMAL);
    healthy.ws.close();
  });
});
