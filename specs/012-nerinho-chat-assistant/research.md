# Research: Nerinho chat assistant

All decisions below resolve the Technical Context of [plan.md](plan.md). Sources: Next.js 16.4.5 docs shipped in
`node_modules/next/dist/docs` (custom-server, backend-for-frontend, self-hosting), this repo (`src/proxy.ts`,
`src/lib/session.ts`, `src/lib/auth.ts`, CI and Dockerfile), the agent contract
(`entrePatasETurnosAgent/specs/003-api-chat-endpoint/contracts/chat-api.md`) and the deploy repo
(`deployEntrePatasETurnos/k8s/base`).

## R1. Where the WebSocket server runs

- **Decision**: A small standalone Node process, the **chat gateway**, in this repository
  (`src/chat-gateway/`), using the `ws` library. It is bundled with esbuild into one file,
  `chat-gateway.mjs`, which goes into the same site tarball and image. In production it runs as a second container
  in the site pod (`node chat-gateway.mjs`, port 3001). The site's NGINX sends `/chat/ws` to it.
- **Rationale**: Next.js cannot serve WebSockets from route handlers. Its backend-for-frontend guide says "WebSockets
  won't work because the connection closes on timeout, or after the response is generated". A custom Next server
  could handle upgrades, but the custom-server guide says standalone output "does not trace custom server files …
  These cannot be used together". This site ships standalone output (spec 002, `next.config.ts`). Keeping the
  gateway separate leaves the Next server, its build and its container contract untouched. Shipping it in the same
  image avoids a second image pipeline.
- **Alternatives considered**:
  - A custom server instead of standalone: it would drop `output: "standalone"`, ship all of `node_modules` and
    rewrite the 002 image contract. Rejected.
  - A separate repository or image for the gateway: a second CI/CD pipeline for about 300 lines. Rejected.
  - Server-Sent Events plus POST: this would work inside Next, but the user explicitly asked for WebSocket.

## R2. Authenticating the connection

- **Decision**: The browser connects to the same origin (`wss://www…/chat/ws`), so the httpOnly `ept_at` cookie
  comes with the upgrade request. Before accepting, the gateway:
  1. rejects any `Origin` that is not in `CHAT_ALLOWED_ORIGINS` (`403`). This defends against cross-site
     WebSocket hijacking, since cookies are sent automatically.
  2. reads `ept_at`. If it is missing, the gateway rejects with `401`.
  3. calls `GET /v1/users/me` on the API with the token. `200` accepts, `401` rejects with `401`, and anything else
     rejects with `503`.
  The token stays in the gateway's memory for that connection only. It is never sent to the browser or logged.
- **Rationale**: This is the same backend-for-frontend rule as `src/lib/api.ts`: the browser never sees a token.
  The API, not a local signature check, decides validity, and both sign-in methods give the same kind of token, so
  one check covers both (Principle III).
- **Alternatives**: A one-time ticket from a route handler: adds state shared between Next and the gateway, which
  are two processes. Rejected. A token in the query string: it would leak into logs. Rejected.

## R3. Access-token expiry on a long-lived connection

- **Decision**: The access token lives about 15 minutes. The proxy renews it only on page requests (`src/proxy.ts`).
  - The gateway decodes the token's `exp` (a timing hint only, not verification). If fewer than 15 s remain when a
    message arrives, or the agent answers `401`, the gateway sends `{"type":"reauth"}` and closes with code `4001`.
  - The client then calls `POST /api/chat/session`, a new route handler. Its path is added to the proxy matcher, so
    the proxy's existing refresh logic renews the cookies first. The client then reconnects and resends the pending
    message. `204` means continue. `401` means the session is over: the UI shows "sign in again" (FR-005).
- **Rationale**: This reuses the only refresh implementation the site has, including its 409 retry. The refresh
  token is never handled by the gateway: refreshing there would rotate the token without updating the browser's
  cookies, which would sign the person out.
- **Alternatives**: The gateway refreshes tokens itself: this breaks cookie rotation, as explained above. Rejected.

## R4. Diagnosing failed connections in the browser

- **Decision**: A rejected upgrade (`401`/`403`/`503`) is visible to the browser only as close code `1006`. So after
  any failure to connect, the client calls `POST /api/chat/session`:
  - `401` means the session expired. The client stops reconnecting.
  - `204` means a network or gateway problem. The client keeps backing off: 1, 2, 4, 8, 16 s with ±20 % jitter,
    stopping after 60 s and showing "Reconectar" (FR-024).
- **Rationale**: This gives a reliable distinction without exposing details on the socket.

## R5. Relaying to the agent

- **Decision**: For each `ask`, the gateway POSTs `{message, history}` to `AGENT_CHAT_URL` with
  `Authorization: Bearer <token>` and `Accept: application/json`. It then maps the result:
  - `200` → `reply` with `text` and `finish`
  - `400` → `error invalid`
  - `401` → reauth (R3)
  - `503 busy`, `unavailable` or `timeout` → `error` with the same code and the `Retry-After` value
  - `5xx`, network failure or a timeout after 125 s → `error unavailable`, `internal` or `timeout`
  The fetch is aborted when the socket closes (the agent stops work on disconnect).
  - In-cluster URL: `http://eptu-agent/api/chat`. This needs a change to the agent NetworkPolicy, which today admits
    only the ingress controller. The fallback is the public `https://api.entrepataseturnos.com/api/chat`, so it is
    configurable.
- **Rationale**: This follows the agent contract exactly: there are no extra fields (unknown fields give `400`),
  history is at most 50 items and each text is 1–4000 characters. The gateway enforces the same limits first, so
  bad input never reaches the agent.

## R6. What goes into the history (FR-013, FR-030)

- **Decision**: The client sends only answered pairs (the person's message and the agent's reply), at most the last
  50 items (25 pairs), oldest first. It never sends the greeting, statuses, errors or failed messages. The gateway
  re-validates the history and refuses anything else with `invalid`.
- **Rationale**: Site text is not the agent's output. Putting it in the history would make it look as if the agent
  had said it.

## R7. Keeping the connection alive through the proxies

- **Decision**: The gateway sends a WebSocket ping every 25 s and drops connections that miss 2 pongs.
  - NGINX gets `location /chat/ws` with `proxy_http_version 1.1`, `Upgrade`/`Connection` headers and
    `proxy_read_timeout 180s`.
  - The ingress-level `proxy-read-timeout: 60` stays as it is: the 25 s pings keep traffic flowing well inside 60 s.
    A pending agent reply (up to 120 s) does not depend on that timeout, because pings keep flowing.
- **Rationale**: The existing `location /` sets `Connection ""`, which strips upgrades, so a dedicated location is
  needed.

## R8. Abuse limits

- **Decision**:
  - At most 64 KiB per frame (`maxPayload`) and one message in flight per connection (FR-008). A second ask gives
    `error busy_local`.
  - At most 10 asks per minute per connection (`error rate_limited`) and at most 5 open connections per token
    (newer connections are rejected with `429`).
  - Message text is 1–4000 characters after trimming, the same limit as the agent's.
- **Rationale**: Each ask costs a model call, so cheap limits prevent runaway tabs or loops.

## R9. Where the chat is mounted (FR-001, FR-002)

- **Decision**: New `src/app/app/layout.tsx` and `src/app/admin/layout.tsx` each render `{children}` plus
  `<Suspense fallback={null}><ChatMount /></Suspense>`.
  - `ChatMount` is a Server Component. It calls `getCurrentUser()` (cached per request) and, only for a signed-in
    user, renders the client `<NerinhoChat firstName role conversationKey />`.
  - Public routes have no such layout, so no chat code reaches them.
- **Rationale**: Layouts persist across client navigation inside an area, so the socket and state survive. Suspense
  is needed because the mount reads cookies under `cacheComponents`. This replaces nothing: pages keep rendering
  `AppHeader`.

## R10. Browser persistence and sign-out (FR-005, FR-012)

- **Decision**:
  - The conversation and window state live in `sessionStorage` under `nerinho:v1:<conversationKey>`.
    `conversationKey` is the first 16 hex characters of `sha256(ept_sid)`, computed on the server. On mount, any
    other `nerinho:*` key is removed.
  - The "Sair" form gets `data-signout`. The chat listens for `submit` events in the capture phase and clears its
    key before the action runs.
- **Rationale**: `sessionStorage` survives reloads and navigation in the same tab and ends with the tab, which
  matches the spec's edge cases. The key per session ensures a new sign-in never sees the previous conversation,
  even if the clear on submit was missed.

## R11. Rendering replies safely (FR-011)

- **Decision**: Replies are split into text and URL segments with a strict `https?://` regex. Text is rendered as
  React text nodes, and links as `<a rel="noopener noreferrer" target="_blank">`. Line breaks are preserved with
  CSS `white-space: pre-wrap`. There is no `dangerouslySetInnerHTML` and no Markdown renderer.

## R12. Testing approach

- **Decision**: Vitest in `node` (the existing setup) covers:
  - pure modules: protocol validation, the reply-link splitter, the client reducer, history building, backoff and
    persistence keys
  - the gateway as a real server on an ephemeral port, driven by a `ws` client with `fetch` stubbed. This covers:
    origin and cookie checks, `/me` accept and reject, ask → reply, error mapping, reauth, rate limits and abort on
    close
  - the `POST /api/chat/session` handler, and the proxy matcher containing its path
  React components are checked manually through the quickstart, as in earlier features (there is no DOM test
  environment in the repo).

## R13. Dependencies added

- Runtime: `ws`, bundled into `chat-gateway.mjs` by esbuild.
- Dev: `esbuild` (gateway bundle), `tsx` (runs the gateway in dev with the `@/…` path aliases), `@types/ws`.
- No client-side library: the browser's native `WebSocket` is enough.
