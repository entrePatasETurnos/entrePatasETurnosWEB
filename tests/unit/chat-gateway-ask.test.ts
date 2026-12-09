/** Relaying asks to the agent (contracts/chat-ws.md; research R3, R5, R7, R8). */
import { afterEach, describe, expect, it } from "vitest";
import { CLOSE } from "@/lib/chat/protocol";
import type { GatewayDeps } from "@/chat-gateway/main";
import {
  AGENT,
  connect,
  defaultHandler,
  json,
  open,
  startGateway,
  tokenWithExp,
  type FetchHandler,
} from "./chat-gateway-harness";

let stop: (() => Promise<void>) | undefined;
afterEach(async () => {
  await stop?.();
  stop = undefined;
});

async function gateway(agent?: FetchHandler, overrides: Partial<GatewayDeps> = {}) {
  const started = await startGateway(defaultHandler(agent), overrides);
  stop = started.close;
  return started;
}

const ask = (id: string, message = "Quais serviços?", history: unknown[] = []) => ({ type: "ask", id, message, history });

function agentCalls(fetchMock: Awaited<ReturnType<typeof gateway>>["fetchMock"]) {
  return fetchMock.mock.calls.filter(([url]) => url === AGENT);
}

describe("asking the agent", () => {
  it("sends typing, then the agent's reply, calling the agent exactly as its contract says", async () => {
    const { url, fetchMock } = await gateway(() =>
      json(200, { reply: { role: "assistant", text: "Hotel, banho e adestramento!" }, finish: "limit" }, {
        "X-Correlation-Id": "c1",
      }),
    );
    const client = await open(url, { cookie: "ept_at=tok-9" });
    const history = [
      { role: "user", text: "Oi" },
      { role: "assistant", text: "Olá" },
    ];
    client.send(ask("q1", "  Quais serviços?  ", history));

    expect(await client.next()).toEqual({ type: "typing", id: "q1" });
    expect(await client.next()).toEqual({ type: "reply", id: "q1", text: "Hotel, banho e adestramento!", finish: "limit" });

    const calls = agentCalls(fetchMock);
    expect(calls).toHaveLength(1);
    const init = calls[0][1]!;
    expect(init.method).toBe("POST");
    const headers = new Headers(init.headers);
    expect(headers.get("authorization")).toBe("Bearer tok-9");
    expect(headers.get("accept")).toBe("application/json");
    expect(headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(String(init.body))).toEqual({ message: "Quais serviços?", history });
    client.ws.close();
  });

  it("refuses a second ask while one is pending, without calling the agent again (FR-008)", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const { url, fetchMock } = await gateway(async () => {
      await gate;
      return json(200, { reply: { text: "ok" }, finish: "complete" });
    });
    const client = await open(url);
    client.send(ask("q1"));
    expect(await client.next()).toEqual({ type: "typing", id: "q1" });
    client.send(ask("q2"));
    expect(await client.next()).toEqual({ type: "error", id: "q2", code: "busy_local" });
    release();
    expect(await client.next()).toMatchObject({ type: "reply", id: "q1" });
    expect(agentCalls(fetchMock)).toHaveLength(1);
    client.ws.close();
  });

  it("answers invalid frames with error invalid", async () => {
    const { url, fetchMock } = await gateway();
    const client = await open(url);
    client.send("not json");
    expect(await client.next()).toEqual({ type: "error", code: "invalid" });
    client.send(ask("q1", ""));
    expect(await client.next()).toEqual({ type: "error", id: "q1", code: "invalid" });
    expect(agentCalls(fetchMock)).toHaveLength(0);
    client.ws.close();
  });

  it.each([
    ["400", () => json(400, { error: { code: "invalid_request" } }), { code: "invalid" }],
    ["503 busy", () => json(503, { error: { code: "busy" } }, { "Retry-After": "5" }), { code: "busy", retryAfter: 5 }],
    ["503 unavailable", () => json(503, { error: { code: "unavailable" } }, { "Retry-After": "30" }), { code: "unavailable", retryAfter: 30 }],
    ["503 timeout", () => json(503, { error: { code: "timeout" } }), { code: "timeout" }],
    ["503 unknown", () => json(503, {}), { code: "unavailable" }],
    ["500", () => json(500, { error: { code: "internal" } }), { code: "internal" }],
    ["200 without text", () => json(200, { finish: "complete" }), { code: "internal" }],
    [
      "a network failure",
      () => {
        throw new TypeError("fetch failed");
      },
      { code: "unavailable" },
    ],
  ])("maps agent %s to an error frame", async (_name, agent, expected) => {
    const { url } = await gateway(agent as FetchHandler);
    const client = await open(url);
    client.send(ask("q1"));
    await client.next(); // typing
    expect(await client.next()).toEqual({ type: "error", id: "q1", ...expected });
    client.ws.close();
  });

  it("maps an agent that does not answer in time to timeout", async () => {
    const { url } = await gateway(
      (_url, init) =>
        new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal?.reason))),
      { agentTimeoutMs: 50 },
    );
    const client = await open(url);
    client.send(ask("q1"));
    await client.next();
    expect(await client.next()).toEqual({ type: "error", id: "q1", code: "timeout" });
    client.ws.close();
  });

  it("aborts the agent call when the browser goes away", async () => {
    let signal: AbortSignal | undefined;
    let started!: () => void;
    const calling = new Promise<void>((resolve) => (started = resolve));
    const { url } = await gateway((_url, init) => {
      signal = init?.signal ?? undefined;
      started();
      return new Promise((_resolve, reject) => signal?.addEventListener("abort", () => reject(signal?.reason)));
    });
    const client = await open(url);
    client.send(ask("q1"));
    await calling;
    expect(signal?.aborted).toBe(false);
    client.ws.close();
    await client.closed;
    await expect.poll(() => signal?.aborted).toBe(true);
  });
});

describe("token renewal (research R3)", () => {
  it("asks the browser to renew when the token is about to expire, without calling the agent", async () => {
    const { url, fetchMock } = await gateway();
    const soon = Math.floor(Date.now() / 1000) + 5;
    const client = await open(url, { cookie: `ept_at=${tokenWithExp(soon)}` });
    client.send(ask("q1"));
    expect(await client.next()).toEqual({ type: "reauth", id: "q1" });
    expect((await client.closed).code).toBe(CLOSE.REAUTH);
    expect(agentCalls(fetchMock)).toHaveLength(0);
  });

  it("asks the browser to renew when the agent answers 401", async () => {
    const { url } = await gateway(() => json(401, { error: { code: "unauthorized" } }));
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
