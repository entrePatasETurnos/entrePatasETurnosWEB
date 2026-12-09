/**
 * Starts the real chat gateway on an ephemeral port with a stubbed fetch, and connects to it with a
 * real WebSocket client. Not a test file itself (Vitest only collects *.test.ts).
 */
import type { AddressInfo } from "node:net";
import { vi } from "vitest";
import WebSocket from "ws";
import { createGateway, type GatewayDeps } from "@/chat-gateway/main";
import type { ServerFrame } from "@/lib/chat/protocol";

export const ORIGIN = "http://site.test";
export const API = "http://api.test";
export const AGENT = "http://agent.test/api/chat";

export type FetchHandler = (url: string, init: RequestInit | undefined) => Response | Promise<Response>;

export function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A JWT-shaped token whose payload carries `exp` (seconds); the signature is irrelevant here. */
export function tokenWithExp(expSeconds: number): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "RS256" })}.${part({ sub: "1", exp: expSeconds })}.sig`;
}

/** /v1/users/me answers 200 unless the handler says otherwise. */
export function defaultHandler(agent: FetchHandler = () => json(200, { reply: { role: "assistant", text: "Au!" }, finish: "complete" })): FetchHandler {
  return (url, init) => (url === `${API}/v1/users/me` ? json(200, { id: 1 }) : agent(url, init));
}

export async function startGateway(handler: FetchHandler, overrides: Partial<GatewayDeps> = {}) {
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => handler(String(input), init));
  const gateway = createGateway(
    { apiBaseUrl: API, agentChatUrl: AGENT, allowedOrigins: [ORIGIN], port: 0, host: "127.0.0.1" },
    { fetch: fetchMock as unknown as typeof fetch, log: () => undefined, ...overrides },
  );
  await new Promise<void>((resolve) => gateway.server.listen(0, "127.0.0.1", resolve));
  const { port } = gateway.server.address() as AddressInfo;
  return {
    fetchMock,
    base: `ws://127.0.0.1:${port}`,
    url: `ws://127.0.0.1:${port}/chat/ws`,
    close: () => gateway.close(),
  };
}

export type Client = {
  ws: WebSocket;
  next(): Promise<ServerFrame>;
  closed: Promise<{ code: number }>;
  send(frame: unknown): void;
};

export type ConnectResult = { status: number } | { client: Client };

export function connect(
  url: string,
  {
    origin = ORIGIN,
    cookie = "ept_at=tok",
    autoPong = true,
  }: { origin?: string | null; cookie?: string | null; autoPong?: boolean } = {},
): Promise<ConnectResult> {
  const headers: Record<string, string> = {};
  if (cookie) headers.Cookie = cookie;
  const ws = new WebSocket(url, { headers, autoPong, ...(origin ? { origin } : {}) });

  const queue: ServerFrame[] = [];
  const waiters: Array<(frame: ServerFrame) => void> = [];
  ws.on("message", (data) => {
    const frame = JSON.parse(data.toString()) as ServerFrame;
    const waiter = waiters.shift();
    if (waiter) waiter(frame);
    else queue.push(frame);
  });
  const closed = new Promise<{ code: number }>((resolve) => ws.on("close", (code) => resolve({ code })));

  return new Promise((resolve, rejectPromise) => {
    ws.on("unexpected-response", (_req, res) => {
      resolve({ status: res.statusCode ?? 0 });
      ws.terminate();
    });
    ws.on("error", (error) => {
      if (ws.readyState !== WebSocket.CLOSED) rejectPromise(error);
    });
    ws.on("open", () =>
      resolve({
        client: {
          ws,
          closed,
          send: (frame) => ws.send(typeof frame === "string" ? frame : JSON.stringify(frame)),
          next: () =>
            new Promise((res) => {
              const frame = queue.shift();
              if (frame) res(frame);
              else waiters.push(res);
            }),
        },
      }),
    );
  });
}

/** Connects and expects success, returning the client after its `ready` frame. */
export async function open(url: string, options?: Parameters<typeof connect>[1]): Promise<Client> {
  const result = await connect(url, options);
  if (!("client" in result)) throw new Error(`upgrade refused with ${result.status}`);
  const ready = await result.client.next();
  if (ready.type !== "ready") throw new Error(`expected ready, got ${JSON.stringify(ready)}`);
  return result.client;
}
