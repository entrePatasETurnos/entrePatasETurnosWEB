"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { nextDelay, shouldGiveUp } from "@/lib/chat/backoff";
import { CLOSE, parseServerFrame, type ClientFrame, type ServerFrame } from "@/lib/chat/protocol";
import type { Connection } from "@/lib/chat/state";

/**
 * The chat's WebSocket: connecting, renewing the session, reconnecting
 * (contracts/chat-ws.md "Close codes"; research R3, R4).
 */

type Handlers = {
  onFrame(frame: ServerFrame): void;
  onStatus(status: Connection): void;
};

type SessionCheck = "ok" | "expired" | "unknown";

/** Same origin in production (NGINX routes /chat/ws); its own port in local development. */
function chatUrl(): string {
  const configured = process.env.NEXT_PUBLIC_CHAT_WS_URL;
  if (configured) return configured;
  const scheme = window.location.protocol === "https:" ? "wss" : "ws";
  return `${scheme}://${window.location.host}/chat/ws`;
}

/**
 * A refused upgrade looks like any other drop to the browser (1006), so ask the site. The proxy
 * renews the access cookie on the way if the refresh token is still good.
 */
async function checkSession(): Promise<SessionCheck> {
  try {
    const response = await fetch("/api/chat/session", { method: "POST", credentials: "same-origin" });
    if (response.status === 204) return "ok";
    if (response.status === 401) return "expired";
    return "unknown";
  } catch {
    return "unknown";
  }
}

export function useChatSocket(handlers: Handlers) {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  const wsRef = useRef<WebSocket | null>(null);
  const stoppedRef = useRef(false);
  const attemptRef = useRef(0);
  const downSinceRef = useRef<number | null>(null);
  const lastReauthRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const connectRef = useRef<() => void>(() => undefined);

  const status = useCallback((value: Connection) => handlersRef.current.onStatus(value), []);

  const scheduleRetry = useCallback(() => {
    const since = (downSinceRef.current ??= Date.now());
    if (shouldGiveUp(since, Date.now())) {
      status("offline");
      return;
    }
    status("reconnecting");
    timerRef.current = setTimeout(() => connectRef.current(), nextDelay(attemptRef.current++));
  }, [status]);

  const afterClose = useCallback(
    async (code: number) => {
      if (stoppedRef.current || code === CLOSE.NORMAL) return;
      const session = await checkSession();
      if (stoppedRef.current) return;
      if (session === "expired") {
        stoppedRef.current = true;
        status("expired");
        return;
      }
      // Renewal: reconnect at once with the fresh cookie, unless it just happened (no loops).
      if (code === CLOSE.REAUTH && session === "ok" && Date.now() - lastReauthRef.current > 10_000) {
        lastReauthRef.current = Date.now();
        status("connecting");
        connectRef.current();
        return;
      }
      scheduleRetry();
    },
    [scheduleRetry, status],
  );

  const connect = useCallback(() => {
    clearTimeout(timerRef.current);
    if (stoppedRef.current) return;
    let ws: WebSocket;
    try {
      ws = new WebSocket(chatUrl());
    } catch {
      scheduleRetry();
      return;
    }
    wsRef.current = ws;
    ws.onmessage = (event) => {
      const frame = parseServerFrame(String(event.data));
      if (!frame) return;
      if (frame.type === "ready") {
        attemptRef.current = 0;
        downSinceRef.current = null;
        status("connected");
      }
      handlersRef.current.onFrame(frame);
    };
    ws.onclose = (event) => {
      if (wsRef.current !== ws) return;
      wsRef.current = null;
      void afterClose(event.code);
    };
  }, [afterClose, scheduleRetry, status]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  const stop = useCallback(() => {
    stoppedRef.current = true;
    clearTimeout(timerRef.current);
    const ws = wsRef.current;
    wsRef.current = null;
    ws?.close(CLOSE.NORMAL);
  }, []);

  /** The "Reconectar" button, and the browser coming back online. */
  const reconnect = useCallback(() => {
    if (wsRef.current) return;
    stoppedRef.current = false;
    attemptRef.current = 0;
    downSinceRef.current = null;
    clearTimeout(timerRef.current);
    status("connecting");
    connect();
  }, [connect, status]);

  const send = useCallback((frame: ClientFrame): boolean => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(frame));
    return true;
  }, []);

  useEffect(() => {
    stoppedRef.current = false;
    connect();
    const online = () => {
      if (!wsRef.current && !stoppedRef.current) reconnect();
    };
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("online", online);
      stop();
    };
  }, [connect, reconnect, stop]);

  return useMemo(() => ({ send, reconnect, stop }), [send, reconnect, stop]);
}
