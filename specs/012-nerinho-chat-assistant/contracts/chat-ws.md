# Contract: Nerinho chat WebSocket (`/chat/ws`)

**Producer**: the chat gateway (`src/chat-gateway/`, `chat-gateway.mjs`). **Consumer**: `NerinhoChat` in the
browser. **Upstream**: entrePatasETurnosAgent WebSocket `/api/chat`, agent `0.4.0`+ (its contract
`specs/004-websocket-chat/contracts/chat-websocket.md`; before 2026-12-09 it was `POST /api/chat`), and entrePatasETurnosAPI `GET /v1/users/me`.

## Connection

| Item | Value |
|---|---|
| URL | `wss://<site host>/chat/ws`; overridable by `NEXT_PUBLIC_CHAT_WS_URL` (dev: `ws://localhost:3001/chat/ws`) |
| Auth | the `ept_at` cookie, sent by the browser on the upgrade |
| Subprotocol | none |
| Frames | text, one JSON object per frame, UTF-8, ≤ 64 KiB |

### Upgrade decision (in order)

| Check | Failure answer (HTTP, before upgrade) |
|---|---|
| path is exactly `/chat/ws` | `404` |
| `Origin` ∈ `CHAT_ALLOWED_ORIGINS` (comma-separated, exact match) | `403` |
| `ept_at` cookie present | `401` |
| `GET /v1/users/me` with the token answers `200` | `401` on 401/403 · `503` otherwise |
| < 5 open connections for this token | `429` |

The browser only sees close `1006` for these failures; it calls `POST /api/chat/session` to tell them apart
(see below).

On acceptance the gateway sends `{"type":"ready"}`.

## Client → gateway

### `ask`

```json
{ "type": "ask", "id": "c8a1…", "message": "Quais serviços vocês oferecem?",
  "history": [ { "role": "user", "text": "Oi" }, { "role": "assistant", "text": "Olá! …" } ] }
```

| Field | Rule |
|---|---|
| `id` | 1–64 chars `[A-Za-z0-9_-]`, chosen by the client, echoed in the answer |
| `message` | string, 1–4000 chars after trim |
| `history` | array ≤ 50, oldest first; items `{role: "user"|"assistant", text: 1–4000 chars}`; no other fields |
| other fields | refused |

### `stop`

`{ "type": "stop", "id": "c8a1…" }` stops the pending ask with that id; any other id is ignored. The gateway closes the
agent's connection, which cancels its work, and answers `reply` with what was written so far and `finish: "cancelled"`
(`text` is empty when nothing was).

Any frame that is not valid JSON or not a known `type` → `error invalid` (no `id` if none could be read).

## Gateway → client

| `type` | Payload | When |
|---|---|---|
| `ready` | — | after acceptance |
| `typing` | `id` | the ask was accepted and sent to the agent |
| `activity` | `id`, `label` | agent `activity`: what it is doing, in pt-BR |
| `delta` | `id`, `text` | agent `delta`: a piece of the answer |
| `reply` | `id`, `text`, `finish` (`complete`\|`limit`\|`cancelled`) | agent `done`, or a `stop`; `text` is the whole answer |
| `error` | `id?`, `code`, `retryAfter?` (seconds) | see codes |
| `reauth` | `id?` (the ask that triggered it) | token near expiry, or agent `unauthorized`, `token_expired` or close `4401`; followed by close `4001` |

### Error codes

| `code` | Cause | Client behaviour |
|---|---|---|
| `invalid` | bad frame / agent `invalid_request` or close `1009` | mark message failed, offer retry |
| `busy_local` | another ask still pending | should not happen (UI blocks); ignore |
| `rate_limited` | > 10 asks/min on this connection / agent `rate_limited` | failed + retry, `retryAfter` |
| `busy` | agent `busy` | "Nerinho saiu em patrulha…", retry, `retryAfter` |
| `unavailable` | agent `unavailable`, refused upgrade, network error, closed without an answer | same |
| `timeout` | agent `timeout` or no answer in 125 s | same |
| `internal` | agent `internal`, an empty answer | same |

## Agent connection

One per ask: `auth` (the token, never in the URL), `chat` with the ask's `id`, then closed with `1000`. So idle chat
windows hold none of the agent's connection slots. The gateway presents the page's own `Origin`, so every origin in
`CHAT_ALLOWED_ORIGINS` must also be in the agent's `AGENT_WS_ALLOWED_ORIGINS`.

## Close codes

| Code | Meaning | Client action |
|---|---|---|
| `1000` | normal (client navigated away / signed out) | none |
| `1001` | gateway shutting down | reconnect with backoff |
| `4001` | token expired (`reauth`) | `POST /api/chat/session` → `204`: reconnect immediately and resend the pending ask; `401`: session expired |
| `4008` | missed pongs / policy | reconnect with backoff |
| `1006` | anything else, incl. rejected upgrade | `POST /api/chat/session` → `401`: session expired; `204`: backoff 1,2,4,8,16 s ±20 %, give up at 60 s → "Reconectar" |

## Keep-alive

Gateway pings every 25 s; two missed pongs → terminate. Browsers answer pings automatically.

## Logging

Per ask: the agent's correlation id, outcome code, duration, and why the connection failed (`detail`: `http_403`, `close_1012`…). Never: message text,
history, reply text, tokens, cookies.

## `POST /api/chat/session` (Next.js route handler)

Runs behind `src/proxy.ts` (path added to its matcher), so an expired access cookie with a valid refresh token is
renewed before the handler runs.

| Result | Status | Body |
|---|---|---|
| access cookie present and `GET /v1/users/me` → 200 | `204` | — |
| no session, or the API says 401 | `401` | `{"error":"session_expired"}` |
| API unreachable / other | `503` | `{"error":"unavailable"}` |

`Cache-Control: no-store`. Only `POST` (others `405`), so it cannot be triggered by a cross-site `<img>`; it changes
nothing except the proxy's normal cookie renewal.

## Configuration (gateway environment)

| Variable | Example | Notes |
|---|---|---|
| `CHAT_PORT` | `3001` | listen port |
| `CHAT_HOST` | `0.0.0.0` | |
| `API_BASE_URL` | `http://eptu-api` | same as the site |
| `AGENT_CHAT_URL` | `http://eptu-agent/api/chat` | `http`/`https` or `ws`/`wss`. Not the public URL in production: its per-address limits would apply to all users together |
| `CHAT_ALLOWED_ORIGINS` | `https://www.entrepataseturnos.com` | dev: `http://localhost:3000` |

Plain HTTP: `GET /healthz` → `200 {"status":"ok"}` (for probes); any other plain request → `404`.

The gateway refuses to start if any of `API_BASE_URL`, `AGENT_CHAT_URL`, `CHAT_ALLOWED_ORIGINS` is missing.
