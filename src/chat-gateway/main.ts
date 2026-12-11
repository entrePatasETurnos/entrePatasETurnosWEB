/**
 * The Nerinho chat gateway (feature 012, research R1).
 *
 * Next.js cannot keep a WebSocket open, and a custom Next server cannot be combined with the
 * standalone build this site ships, so the chat socket lives in this small separate process. It is
 * bundled into chat-gateway.mjs (npm run build:chat), shipped in the same image, and NGINX routes
 * /chat/ws to it. It never imports Next.js or the site's server-only modules.
 *
 * Contract: specs/012-nerinho-chat-assistant/contracts/chat-ws.md
 */
import { createServer, STATUS_CODES, type IncomingMessage, type Server } from "node:http";
import type { Duplex } from "node:stream";
import { pathToFileURL } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import { CLOSE } from "@/lib/chat/protocol";
import { checkToken, isAllowedOrigin, readAccessToken, tokenExpiry, tokenKey } from "./auth";
import { loadConfig, type GatewayConfig } from "./config";
import { handleConnection } from "./connection";
import { ConnectionCounter } from "./limits";

export const CHAT_PATH = "/chat/ws";
const MAX_FRAME_BYTES = 64 * 1024;

export type GatewayDeps = {
  fetch: typeof fetch;
  now: () => number;
  log: (entry: Record<string, unknown>) => void;
  /** Keep-alive ping interval (research R7). */
  pingIntervalMs: number;
  agentTimeoutMs?: number;
  maxConnectionsPerToken: number;
};

export type Gateway = {
  server: Server;
  close(): Promise<void>;
};

const defaultLog = (entry: Record<string, unknown>) => {
  console.log(JSON.stringify({ at: new Date().toISOString(), ...entry }));
};

export function createGateway(config: GatewayConfig, overrides: Partial<GatewayDeps> = {}): Gateway {
  const deps: GatewayDeps = {
    // Late-bound, so tests that stub the global fetch are honoured.
    fetch: (...args) => fetch(...args),
    now: Date.now,
    log: defaultLog,
    pingIntervalMs: 25_000,
    maxConnectionsPerToken: 5,
    ...overrides,
  };

  const connections = new ConnectionCounter(deps.maxConnectionsPerToken);
  const missedPongs = new WeakMap<WebSocket, number>();
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_FRAME_BYTES });

  const server = createServer((req, res) => {
    // Plain HTTP: only a health answer for probes; the socket path needs an upgrade.
    if (req.method === "GET" && req.url === "/healthz") {
      res.writeHead(200, { "Content-Type": "application/json" }).end('{"status":"ok"}');
      return;
    }
    res.writeHead(404, { "Content-Type": "application/json" }).end('{"error":"not_found"}');
  });

  server.on("upgrade", (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    socket.on("error", () => socket.destroy());
    onUpgrade(req, socket, head).catch(() => reject(socket, 500));
  });

  async function onUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
    const path = (req.url ?? "/").split("?")[0];
    if (path !== CHAT_PATH) return reject(socket, 404);
    const origin = req.headers.origin;
    if (!origin || !isAllowedOrigin(origin, config.allowedOrigins)) return reject(socket, 403);

    const token = readAccessToken(req.headers.cookie);
    if (!token) return reject(socket, 401);

    const check = await checkToken(config.apiBaseUrl, token, deps.fetch);
    if (check === "unauthorized") return reject(socket, 401);
    if (check === "unavailable") return reject(socket, 503);

    const key = tokenKey(token);
    if (!connections.tryAcquire(key)) return reject(socket, 429);
    if (socket.destroyed) {
      connections.release(key);
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      missedPongs.set(ws, 0);
      ws.on("pong", () => missedPongs.set(ws, 0));
      ws.on("close", () => connections.release(key));
      handleConnection(
        ws,
        { token, tokenExp: tokenExpiry(token), origin },
        {
          agentChatUrl: config.agentChatUrl,
          now: deps.now,
          log: deps.log,
          agentTimeoutMs: deps.agentTimeoutMs,
        },
      );
      ws.send(JSON.stringify({ type: "ready" }));
    });
  }

  // Keeps the connection alive through NGINX and the ingress (60 s read timeout), and drops
  // browsers that went away without closing.
  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      const missed = missedPongs.get(ws) ?? 0;
      if (missed >= 2) {
        ws.terminate();
        continue;
      }
      missedPongs.set(ws, missed + 1);
      ws.ping();
    }
  }, deps.pingIntervalMs);
  ping.unref();

  return {
    server,
    close() {
      clearInterval(ping);
      for (const ws of wss.clients) ws.close(CLOSE.GOING_AWAY, "shutting down");
      return new Promise((resolve) => {
        wss.close(() => {
          server.close(() => resolve());
          server.closeAllConnections();
        });
      });
    },
  };
}

function reject(socket: Duplex, status: number) {
  if (socket.destroyed) return;
  socket.end(
    `HTTP/1.1 ${status} ${STATUS_CODES[status] ?? ""}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
  );
}

function isEntryPoint(): boolean {
  const entry = process.argv[1];
  return !!entry && import.meta.url === pathToFileURL(entry).href;
}

if (isEntryPoint()) {
  const config = loadConfig();
  const gateway = createGateway(config);
  gateway.server.listen(config.port, config.host, () => {
    defaultLog({
      event: "start",
      listen: `${config.host}:${config.port}`,
      path: CHAT_PATH,
      origins: config.allowedOrigins,
    });
  });
  const stop = () => {
    defaultLog({ event: "stop" });
    gateway.close().then(() => process.exit(0));
    setTimeout(() => process.exit(0), 5_000).unref();
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
