---

description: "Task list for 012 — Nerinho chat assistant"
---

# Tasks: Nerinho, the dog-officer chat assistant of the signed-in areas

**Input**: Design documents from `/specs/012-nerinho-chat-assistant/`

**Prerequisites**: plan.md, spec.md, research.md (R1–R13), data-model.md, contracts/chat-ws.md, contracts/ui-chat.md,
contracts/deploy-changes.md, quickstart.md

**Tests**: Included. The constitution (Principle III) requires automated checks for access rules, and plan R12 defines
the Vitest suites. Tests run in the existing `node` Vitest environment (`tests/**/*.test.ts`) with `fetch` stubbed.

**Organization**: Tasks are grouped by user story (spec.md US1–US5) so each can be built and checked on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1 … US5 from spec.md
- Paths are relative to the repository root

## Conventions for every task

- `src/lib/chat/*` MUST NOT import `server-only`, `next/*`, or `@/lib/api`. It is shared by the browser, the gateway
  and the tests.
- `src/chat-gateway/*` MUST NOT import from `next/*`, `react`, `@/lib/api`, `@/lib/auth` or `@/lib/session`. Those
  modules are `server-only` and throw in plain Node. It may import `@/lib/chat/*`.
- Never log message text, history, reply text, tokens or cookies (contracts/chat-ws.md "Logging").
- All user-visible copy is pt-BR and comes from `src/lib/chat/persona.ts` (contracts/ui-chat.md "Copy").

---

## Phase 1: Setup

**Purpose**: Branch, dependencies, scripts, configuration

- [X] T001 Create and switch to branch `012-nerinho-chat-assistant` from `main` (`git switch -c 012-nerinho-chat-assistant`)
- [X] T002 Install dependencies in `package.json`: `npm install ws` and `npm install -D esbuild tsx @types/ws` (research R13). Add scripts:
  - `"dev:chat": "tsx watch --env-file=.env.local src/chat-gateway/main.ts"`
  - `"build:chat": "esbuild src/chat-gateway/main.ts --bundle --platform=node --target=node22 --format=esm --outfile=dist/chat-gateway.mjs --banner:js=\"import { createRequire } from 'module'; const require = createRequire(import.meta.url);\""`

  Also add `/dist/` to `.gitignore`
- [X] T003 [P] Add the gateway variables to `.env.example`, with comments, after the existing ones: `AGENT_CHAT_URL=http://localhost:8000/api/chat`, `CHAT_ALLOWED_ORIGINS=http://localhost:3000`, `CHAT_PORT=3001`, `CHAT_HOST=127.0.0.1`, `NEXT_PUBLIC_CHAT_WS_URL=ws://localhost:3001/chat/ws` (contracts/chat-ws.md "Configuration"). Explain that `NEXT_PUBLIC_CHAT_WS_URL` is only for dev: in production it is left empty and the browser uses same-origin `/chat/ws`
- [X] T004 [P] Make sure `tsconfig.json` type-checks `src/chat-gateway/**` (it is under `src/`, so the existing `include` should already cover it). Run `npm run typecheck` once after T008 to confirm. Do not add the gateway to any Next.js route

**Checkpoint**: `npm install`, `npm run lint` and `npm run typecheck` pass.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The shared protocol, persona copy and a gateway that authenticates connections. Every story needs these.

**⚠️ CRITICAL**: No user story work starts before this phase is complete.

- [X] T005 [P] Create `src/lib/chat/protocol.ts` (contracts/chat-ws.md):
  - constants `MESSAGE_MAX = 4000`, `HISTORY_MAX = 50`, `ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/`, `CLOSE = { NORMAL: 1000, GOING_AWAY: 1001, REAUTH: 4001, POLICY: 4008 }`
  - types `HistoryItem = { role: "user" | "assistant"; text: string }`, `AskFrame`, `ServerFrame` (`ready` | `typing` | `reply` | `error` | `reauth`), `ErrorCode` (`invalid` | `busy_local` | `rate_limited` | `busy` | `unavailable` | `timeout` | `internal`)
  - `parseClientFrame(raw: string): { ok: true; frame: AskFrame } | { ok: false; id?: string }`, which refuses unknown types, unknown fields, a trimmed message outside 1–4000, more than 50 history items, bad roles and texts outside 1–4000
  - `parseServerFrame(raw: string): ServerFrame | null` for the browser
- [X] T006 [P] Create `tests/unit/chat-protocol.test.ts`. It covers a valid ask; trimming; empty, whitespace-only and 4001-character messages; a bad id; extra fields at the top level and inside history items; 51 history items; role `"system"`; non-JSON input; an unknown `type` (`ok: false`, with the id when readable); and `parseServerFrame` for every server type plus garbage
- [X] T007 [P] Create `src/lib/chat/persona.ts` (contracts/ui-chat.md "Copy" and "Suggestions", spec Persona table):
  - `NERINHO = { name: "Nerinho", subtitle: "Oficial de plantão 🐾", avatarAlt: "Nerinho, cão oficial de plantão" }`
  - `greeting(firstName: string)`, with and without a name
  - `SUGGESTIONS: Record<"CLIENT" | "ADMINISTRATOR", string[]>`
  - `COPY` with the keys `connecting`, `reconnecting`, `gaveUp`, `reconnect`, `sessionExpired`, `signIn`, `patrol` (for busy/unavailable/timeout/internal/invalid), `rateLimited(n)`, `tooLong(n)`, `typing`, `retry`, `minimize`, `openBadge(unread)`, `inputLabel`, `send`
- [X] T008 Create `src/chat-gateway/config.ts`. It reads and validates `API_BASE_URL`, `AGENT_CHAT_URL` and `CHAT_ALLOWED_ORIGINS` (comma-separated, trimmed, exact origins), plus `CHAT_PORT` (default 3001) and `CHAT_HOST` (default `0.0.0.0`). When a required value is missing it throws a clear error naming the variable. Export `loadConfig(env = process.env)`
- [X] T009 Create `src/chat-gateway/auth.ts` (research R2):
  - `isAllowedOrigin(origin: string | undefined, allowed: string[])`: an exact match only; a missing origin is refused
  - `readAccessToken(cookieHeader: string | undefined)`: parses `ept_at` without a library and URL-decodes it
  - `checkToken(apiBaseUrl, token, fetchImpl = fetch)`: calls `GET {API_BASE_URL}/v1/users/me` with `Authorization: Bearer` and `cache: "no-store"`, and returns `"ok"`, `"unauthorized"` (on 401/403) or `"unavailable"` (otherwise, including throws)
  - `tokenExpiry(token): number | null`: base64url-decodes the payload's `exp`; a timing hint only, never trusted for auth
  - `tokenKey(token)`: the first 16 hex characters of its sha256, for connection counting only
- [X] T010 Create `src/chat-gateway/main.ts`:
  - `createGateway(config, deps = { fetch })` returns `{ server, close() }`. It is a `node:http` server that answers `404` to any plain HTTP request, plus a `WebSocketServer({ noServer: true, maxPayload: 64 * 1024 })`
  - On `upgrade`, it applies the order from contracts/chat-ws.md "Upgrade decision": path is exactly `/chat/ws` → origin → cookie → `checkToken`. On failure it writes a raw `HTTP/1.1 <status>` response and destroys the socket
  - On success it calls `handleUpgrade`, stores `{ token, tokenExp }` on the connection, and sends `{"type":"ready"}`
  - Leave a `onConnection(ws, ctx)` hook that the US1 connection handler fills in
  - When run as the entry point (`import.meta.url` equals `process.argv[1]` as a file URL), it calls `loadConfig()`, listens on host and port, logs one start line without secrets, and on `SIGTERM` closes every client with `1001` and exits
- [X] T011 Create `tests/unit/chat-gateway-auth.test.ts`. It starts `createGateway` on port 0 with a stubbed `fetch`, connects with a `ws` client (setting `headers: { Origin, Cookie }`) and asserts:
  - a wrong path → 404
  - a missing or foreign Origin → 403, and `fetch` is never called
  - no `ept_at` → 401
  - `/v1/users/me` 401 → 401
  - `/v1/users/me` 500 or a throw → 503
  - `/v1/users/me` 200 → the first frame is `{"type":"ready"}`, and the stub received `Authorization: Bearer <token>`

  Also unit-test `readAccessToken` (several cookies, encoded values) and `tokenExpiry` (a valid token, garbage)

**Checkpoint**: `npm test` passes, and `npm run dev:chat` starts and accepts an authenticated connection from a browser tab on `localhost:3000` (with `new WebSocket(...)` in the console).

---

## Phase 3: User Story 1 - Talk to Nerinho from any signed-in page (Priority: P1) 🎯 MVP

**Goal**: A signed-in person opens the chat, sends a message and gets the agent's reply under Nerinho's name, live.

**Independent Test**: Sign in as a tutor, open the chat on `/app`, send "Quais serviços vocês oferecem?" and get a reply (quickstart 3–5).

### Tests for User Story 1

- [X] T012 [P] [US1] Create `tests/unit/chat-history.test.ts` for `buildHistory` (T015). It checks that:
  - only answered person messages and their Nerinho reply are included
  - greeting, notices and failed or pending messages are excluded
  - at most 50 items are kept, oldest first, starting on a `user` item
  - the roles map to `user`/`assistant`
- [X] T013 [P] [US1] Create `tests/unit/chat-links.test.ts` for `splitLinks` (T016). It covers plain text; `https://` and `http://` URLs in the middle of text; trailing punctuation (`.`, `,`, `)`) left out of the URL; `javascript:` and `data:` never becoming links; and `<img src=x onerror=…>` coming back as a text segment unchanged
- [X] T014 [P] [US1] Create `tests/unit/chat-gateway-ask.test.ts`. It uses the T011 harness and a stubbed `fetch` that serves both `/v1/users/me` and `AGENT_CHAT_URL`, and covers:
  - a valid ask → a `typing` frame with the id, then a `reply` with `text` and `finish`
  - the agent request is `POST` with exactly `{ message, history }`, `Authorization: Bearer <token>` and `Accept: application/json`
  - a second ask while one is pending → `error busy_local`, and no second agent call
  - an invalid frame → `error invalid`
  - agent `400` → `invalid`; `503` with `{"error":{"code":"busy"}}` and `Retry-After: 5` → `busy` with `retryAfter: 5`
  - `unavailable`, `timeout`, `500` and a fetch throw map as in contracts/chat-ws.md
  - closing the client aborts the agent fetch (the stub sees its `AbortSignal` fire)

### Implementation for User Story 1

- [X] T015 [P] [US1] Create `src/lib/chat/history.ts` exporting `buildHistory(messages: ChatMessage[]): HistoryItem[]` per data-model.md "History built for an ask". Define and export the `ChatMessage` type here as well, exactly as in data-model.md, so the gateway never needs the UI state module
- [X] T016 [P] [US1] Create `src/lib/chat/links.ts` exporting `splitLinks(text): Array<{ kind: "text" | "link"; value: string }>` (research R11), using the regex `/https?:\/\/[^\s<>"']+/g` and trimming trailing `.,;:!?)` from each match
- [X] T017 [US1] Create `src/chat-gateway/agent.ts` exporting `askAgent({ url, token, message, history, signal, fetchImpl, timeoutMs = 125_000 })`. It returns `{ kind: "reply", text, finish, correlationId } | { kind: "error", code, retryAfter? } | { kind: "reauth" }`. The mapping (research R5):
  - `200` → `reply`
  - `400` → `invalid`
  - `401` → `reauth`
  - `503` → `error.code` from the body (`busy`, `unavailable` or `timeout`, defaulting to `unavailable`), with `Retry-After` parsed
  - other `5xx` → `internal`
  - an abort caused by the timeout → `timeout`
  - a network error → `unavailable`

  It combines the caller's `signal` with its own timeout through `AbortSignal.any`
- [X] T018 [US1] Create `src/chat-gateway/connection.ts` exporting `handleConnection(ws, ctx, deps)`, and wire it into `onConnection` in `src/chat-gateway/main.ts`. Per message:
  1. `parseClientFrame`; on failure send `error invalid`
  2. if a message is already in flight, send `error busy_local`
  3. if `tokenExp` is less than 15 s away, send `{"type":"reauth","id"}` and close with `4001`; this is the US4 path, but implement it here
  4. send `typing`
  5. `askAgent`, then send `reply`, `error`, or `reauth` + close `4001`
  6. on close, abort the in-flight request

  Log one line per ask (correlation id, outcome code, duration in ms), nothing else
- [X] T019 [P] [US1] Create `src/lib/chat/state.ts` with `ChatState`, `initialState(persisted?)` and `chatReducer(state, action)` per data-model.md. The actions are:
  - `send {id, text, at}` adds a pending person message and sets `pendingId`
  - `typing {id}`
  - `reply {id, text, finish, at}` marks the person message answered and appends the Nerinho `text` message
  - `error {id?, code, retryAfter?}` marks the message failed with `failure`, and clears `pendingId`
  - `connection {value}`
  - `open`, `minimize`
  - `retry {id}` sets the failed message back to pending
  - `greet {text, at}` adds a `greeting` message only when `messages` is empty

  Also export `serialize(state)` and `deserialize(json)`. `serialize` persists `messages`, `open` and `unread`, keeping only the newest 200 messages. `deserialize` turns any `pending` message into `failed` with code `unavailable`, and returns `null` on bad JSON
- [X] T020 [P] [US1] Create `tests/unit/chat-state.test.ts` for `chatReducer`, `serialize` and `deserialize`. It covers every action above; the greeting only on an empty conversation; `reply` for an unknown id being ignored; pending → failed on deserialize; the 200-message cap; and bad JSON → `null`
- [X] T021 [US1] Create `src/components/chat/NerinhoAvatar.tsx`: an original inline SVG (a small round-faced mixed-breed dog with floppy ears, a navy officer cap with a gold paw badge) in brand colours from `src/app/globals.css`. Props `size`; `role="img"` and `aria-label={NERINHO.avatarAlt}` unless `decorative`, in which case `aria-hidden`
- [X] T022 [US1] Create `src/components/chat/useChatSocket.ts` (`"use client"`), the hook `useChatSocket({ onFrame, onStatus })` returning `{ send(frame), status }`:
  - URL: `process.env.NEXT_PUBLIC_CHAT_WS_URL`, or else `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/chat/ws`
  - it connects on mount and closes with `1000` on unmount
  - `ready` sets the status to `connected`; frames are parsed with `parseServerFrame`

  The reconnect, reauth and diagnose logic is added in US4 (T045); for now a close sets the status to `offline`
- [X] T023 [US1] Create `src/components/chat/ChatWindow.tsx` (`"use client"`), presentational, with props `state`, `firstName`, `role`, `onSend(text)`, `onRetry(id)`, `onMinimize()`, `inputRef`:
  - header: avatar, "Nerinho", subtitle, and a minimize button labelled `COPY.minimize`
  - log `<ol role="log" aria-live="polite" aria-relevant="additions">`: each message shows the author (Nerinho's avatar and name, or "Você") and the time as `HH:mm` (`Intl.DateTimeFormat("pt-BR")`). Text is rendered with `splitLinks`, with links as `<a target="_blank" rel="noopener noreferrer">`, never as HTML. Failed messages show `failure` copy and a "Tentar de novo" button
  - typing indicator shown when `pendingId` is set, with `COPY.typing` as visible text
  - composer: a labelled `<textarea>` (Enter sends, Shift+Enter makes a new line); a counter appears past 3500 characters (`COPY.tooLong`); "Enviar" is disabled when the text is blank, over 4000 characters, a message is pending, or the status is not `connected`; the typed text is kept while sending is held
  - auto-scroll to the newest message unless the person has scrolled up
- [X] T024 [US1] Create `src/components/chat/NerinhoChat.tsx` (`"use client"`) with props `firstName`, `role`, `conversationKey`. It holds `useReducer(chatReducer)` and `useChatSocket`, and dispatches `greet(greeting(firstName))` on the first render of an empty conversation. On send:
  1. trim the text
  2. create an id with `crypto.randomUUID()`
  3. dispatch `send`
  4. send `{type:"ask", id, message, history: buildHistory(messages before this send)}`

  Server frames map to reducer actions. For now it renders `ChatWindow` always open; minimize and the badge come in US2
- [X] T025 [US1] Create `src/components/chat/ChatMount.tsx`, an async Server Component (no `"use client"`). It calls `getCurrentUser()` from `@/lib/auth` and returns `null` when there is no user. It reads the `ept_sid` cookie (`COOKIE.session` from `@/lib/session`) and computes `conversationKey` as the first 16 hex characters of `createHash("sha256").update(sid).digest("hex")` (`node:crypto`). It renders `<NerinhoChat firstName={first word of user.name} role={user.role} conversationKey={key} />`
- [X] T026 [US1] Create `src/app/app/layout.tsx` and `src/app/admin/layout.tsx` (`LayoutProps<"/app">` / `LayoutProps<"/admin">`). Each returns `<>{children}<Suspense fallback={null}><ChatMount /></Suspense></>`. Do not move `AppHeader` or any page code
- [X] T027 [P] [US1] Create `src/components/chat/chat.module.css` with the panel layout from contracts/ui-chat.md:
  - ≥ 640 px: 380 px wide, `min(600px, 100vh - 96px)` tall, fixed 16 px from the right and bottom
  - < 640 px: `inset: 0; height: 100dvh`
  - message bubbles (Nerinho on the left with the avatar, the person on the right), `white-space: pre-wrap`, typing paws, composer
  - visible `:focus-visible` rings and `z-index` above the header

**Checkpoint**: With API, agent, `npm run dev` and `npm run dev:chat` running, quickstart steps 3–5 pass. A reply shows under Nerinho's name.

---

## Phase 4: User Story 2 - Minimize and maximize the chat (Priority: P1)

**Goal**: The chat collapses to a badge and back, keeps its state across pages and reloads, and counts unread replies.

**Independent Test**: Quickstart 6–8 and 18. Open, minimize, use the page, reopen, and find the conversation unchanged.

- [X] T028 [P] [US2] Extend `tests/unit/chat-state.test.ts`. It checks that:
  - `initialState()` without persisted data has `open: false` (FR-015)
  - a `reply` while `open` is false increments `unread`
  - `open` resets `unread` to 0
  - `minimize` keeps the messages
  - `serialize`/`deserialize` keeps `open` and `unread`
- [X] T029 [US2] In `src/lib/chat/state.ts`, implement the `unread` rules (+1 per Nerinho reply while minimized, reset on `open`) and make the default `open: false`
- [X] T030 [US2] Create `src/components/chat/ChatBadge.tsx` (`"use client"`): a `<button>` 56 px round (48 px under 480 px), showing the avatar (decorative) and an unread bubble when the count is above 0. Its `aria-label` is `COPY.openBadge(unread)`, it forwards a `ref`, and `onOpen` opens the chat
- [X] T031 [US2] In `src/components/chat/NerinhoChat.tsx`:
  - render `ChatBadge` when `!state.open` and `ChatWindow` otherwise
  - on open, focus the textarea (through `inputRef`, after paint); on minimize, focus the badge
  - pressing Escape anywhere inside the panel minimizes it (a `keydown` listener on the panel root)
  - the panel root is `role="region"` with `aria-label="Chat com o Nerinho"`: not a dialog, with no focus trap and no scroll lock (FR-018)
- [X] T032 [US2] Persist state in `src/components/chat/NerinhoChat.tsx` (research R10):
  - the storage key is `nerinho:v1:${conversationKey}`
  - on mount, read it with `deserialize`, then remove every other `sessionStorage` key that starts with `nerinho:`
  - write `serialize(state)` after every state change
  - wrap storage access in try/catch, since private mode can throw; without storage, the chat still works in memory
  - because the layout persists, the chat survives navigation inside an area; this step makes it survive reloads too
- [X] T033 [P] [US2] Add the badge and minimized styles to `src/components/chat/chat.module.css`. Also add a global rule so the main content of the signed-in areas gets `padding-bottom: 88px`. Put it in the layouts as a wrapper class, or in `src/app/globals.css` with a `:has([data-nerinho-chat])` selector on `body` (contracts/ui-chat.md "Page spacing")

**Checkpoint**: Quickstart 6, 7, 8 and 18 pass.

---

## Phase 5: User Story 3 - Only signed-in people can see and use Nerinho (Priority: P1)

**Goal**: There is no chat on public pages, the channel refuses anyone without a session, and sign-out clears everything.

**Independent Test**: Quickstart 1, 2, 8, 13, 14 and 15, plus the automated suites below.

### Tests for User Story 3

- [X] T034 [P] [US3] Create `tests/unit/chat-mount-scope.test.ts`. It reads the source files with `node:fs` and checks that:
  - `ChatMount` is imported only from `src/app/app/layout.tsx` and `src/app/admin/layout.tsx` (a `grep`-style scan over `src/app/**`)
  - `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/entrar/**` and `src/app/cadastro/**` do not reference `ChatMount`, `NerinhoChat` or `components/chat`
  - the `config.matcher` exported from `src/proxy.ts` contains `/api/chat/session`
- [X] T035 [P] [US3] Create `tests/unit/chat-session-route.test.ts` for `POST` in `src/app/api/chat/session/route.ts`. Mock `next/headers` cookies as the existing tests do (see `tests/unit/painel.test.ts`), and check that:
  - no `ept_at` → `401` with `{"error":"session_expired"}`
  - `/v1/users/me` 401 → `401`
  - 200 → `204` with `Cache-Control: no-store`
  - 500 or a throw → `503`
- [X] T036 [P] [US3] Extend `tests/unit/proxy.test.ts`: a request to `/api/chat/session` with no `ept_at` but a valid refresh and session renews the cookies (the same stubs as the existing `/app` refresh case), and is NOT redirected to `/entrar` (it is not a private page)

### Implementation for User Story 3

- [X] T037 [US3] Create `src/app/api/chat/session/route.ts` exporting only `POST(request: NextRequest)` per contracts/chat-ws.md "POST /api/chat/session". Read `COOKIE.access` from `request.cookies` and call `apiFetch("/v1/users/me", { token })`. Map `ApiError` 401/403 → 401, any other error → 503, success → `new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } })`. Any other method gets Next's automatic 405
- [X] T038 [US3] Add `"/api/chat/session"` to `config.matcher` in `src/proxy.ts`. Confirm in code that `isPrivate` stays false for it, so the proxy only refreshes and never redirects it. Update the header comment to mention the chat route
- [X] T039 [US3] Clear the chat on sign-out (FR-005):
  - add `data-signout` to the `<form action={signOut}>` in `src/components/AppHeader.tsx`
  - in `src/components/chat/NerinhoChat.tsx`, add a `document.addEventListener("submit", …, { capture: true })` that, when the form has `data-signout`, removes `nerinho:v1:${conversationKey}` and closes the socket with `1000`
  - remove the listener on unmount

**Checkpoint**: The automated suites pass, and quickstart 1, 2, 14 and 15 pass by hand (8 and 13 need US4 renewal for the expired-session path).

---

## Phase 6: User Story 4 - Recover from connection problems (Priority: P2)

**Goal**: The chat reconnects by itself, renews the token without the person noticing, keeps messages, offers retry, and shows clear states.

**Independent Test**: Quickstart 9–13.

### Tests for User Story 4

- [X] T040 [P] [US4] Create `tests/unit/chat-backoff.test.ts` for `nextDelay(attempt, random)` and `shouldGiveUp(startedAt, now)` (T042): delays are 1, 2, 4, 8 and 16 s (capped at 16), each with ±20 % jitter for a `random` of 0 and 1, and the chat gives up at 60 s or later
- [X] T041 [P] [US4] Extend `tests/unit/chat-gateway-ask.test.ts` with:
  - a token whose `exp` is 5 s away → `{"type":"reauth","id"}`, then close `4001`, and the agent is never called
  - agent `401` → reauth and close `4001`
  - the 11th ask within one minute → `error rate_limited` with `retryAfter`
  - a 6th connection with the same token → upgrade `429`
  - the server sends pings, and a client that stops answering pongs is terminated after 2 missed intervals (use fake timers or a short injectable interval)

### Implementation for User Story 4

- [X] T042 [P] [US4] Create `src/lib/chat/backoff.ts` exporting `nextDelay(attempt: number, random = Math.random): number` (in ms) and `shouldGiveUp(startedAt: number, now: number): boolean` (60 s) (research R4)
- [X] T043 [US4] Create `src/chat-gateway/limits.ts` (research R8): a `createRateLimiter(max = 10, windowMs = 60_000)` per connection, and a process-wide `ConnectionCounter` keyed by `tokenKey` with `tryAcquire(key, max = 5)` and `release(key)`. Wire them in:
  - in `main.ts`, after `checkToken`: `429` when `tryAcquire` fails, and `release` on close
  - in `connection.ts`, before `typing`: `error rate_limited` with `retryAfter`
- [X] T044 [US4] Add keep-alive to `src/chat-gateway/main.ts`: a ping every 25 s (the interval is injectable for tests), tracking `missedPongs` per connection, terminating a connection after 2 missed pongs, and clearing the interval in `close()` (research R7)
- [X] T045 [US4] Complete `src/components/chat/useChatSocket.ts` (contracts/chat-ws.md "Close codes"):
  - close `4001` → `POST /api/chat/session` (`credentials: "same-origin"`): `204` reconnects at once, `401` sets the status to `expired`
  - `1006`, `1001` or `4008` → diagnose with the same POST: `401` → `expired`; `204` → `reconnecting`, then retry after `nextDelay(attempt)` until `shouldGiveUp`, then `offline`
  - a network failure on the POST counts as `204` (keep backing off)
  - expose `reconnect()`, which resets the attempts, and `onReady`
  - never reconnect after a `1000` initiated by the client
- [X] T046 [US4] In `src/components/chat/NerinhoChat.tsx`:
  - remember the ask that was in flight when `reauth`/`4001` arrived
  - after the reconnect (`ready`), resend it automatically with the same id and a rebuilt history, so renewal is invisible (quickstart 12)
  - for any other drop while a message is pending, dispatch `error {id, code: "unavailable"}`
  - `onRetry(id)` dispatches `retry` and resends that message's text with its id
- [X] T047 [US4] In `src/components/chat/ChatWindow.tsx`, show the connection status line under the header whenever the status is not `connected`:
  - `connecting` / `reconnecting` → text, with sending disabled
  - `offline` → `COPY.gaveUp` and a "Reconectar" button calling `reconnect()`
  - `expired` → `COPY.sessionExpired` and a link `COPY.signIn` to `/entrar?de=${encodeURIComponent(location.pathname)}`, with the composer disabled

  Put the status in a `role="status"` element so changes are announced (FR-028). Map failure codes to copy: `rate_limited` → `COPY.rateLimited(retryAfter)`, everything else → `COPY.patrol`

**Checkpoint**: Quickstart 9–13 pass.

---

## Phase 7: User Story 5 - Nerinho's fun touches (Priority: P3)

**Goal**: Suggested questions, the animated typing paws and a polished persona presentation.

**Independent Test**: Quickstart 3 (suggestions), 4 (paws), 20 (reduced motion) and 21 (copy review).

- [X] T048 [US5] In `src/components/chat/ChatWindow.tsx`, show up to 3 `SUGGESTIONS[role]` as buttons below the greeting while the conversation contains only the greeting. Activating one calls `onSend(text)`, and the suggestions disappear once any person message exists
- [X] T049 [P] [US5] In `src/components/chat/chat.module.css`, animate three paw prints in the typing indicator (staggered bounce, about 1.2 s). Under `@media (prefers-reduced-motion: reduce)` turn the animation off and show the static text only. Add a subtle one-time "wag" entrance to the badge, also disabled under reduced motion (FR-029)
- [X] T050 [P] [US5] Review every string in `src/lib/chat/persona.ts` against the spec Persona table and contracts/ui-chat.md: at most one catchphrase and one dog sound per text, and failure and expired texts describe the system state without joking about the person's situation (SC-008). Adjust the copy if needed

**Checkpoint**: Quickstart 3, 4, 20 and 21 pass.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T051 Update `.github/workflows/ci.yaml` (contracts/deploy-changes.md W1). In the "Production build" job, after `npm run build`:
  - run `npm run build:chat`
  - copy `dist/chat-gateway.mjs` to `.next/standalone/chat-gateway.mjs` before the `tar`
  - in the verify step, also require `./chat-gateway.mjs` in the tarball listing (the same `grep -qx` pattern as `./server.js`)
- [X] T052 [P] Update the comment in `Dockerfile` to mention the second entry point `node chat-gateway.mjs`, started by the pod's `command` (W2). Do not change any instruction
- [X] T053 [P] Add a short "Optional second entry point: `node chat-gateway.mjs` (feature 012)" note to `specs/002-ci-docker-publish/contracts/container-image-contract.md` (W3)
- [X] T054 [P] Update `README.md`:
  - routes table: a row for `/chat/ws` (signed in, the WebSocket to Nerinho through the chat gateway) and one for `POST /api/chat/session`
  - "Running it locally": start the agent, add the new `.env.local` variables, and run `npm run dev:chat` in a second terminal
  - "How it works": add the gateway to the diagram (Browser ──ws──► chat gateway ──► agent / API)
- [ ] T055 [P] Open a PR in `deployEntrePatasETurnos` with D1–D5 from contracts/deploy-changes.md, or write them up as an issue there if the user prefers. Only do this after asking the user, since it is another repository
- [X] T056 Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build && npm run build:chat`, then run `node dist/chat-gateway.mjs` with the dev env vars to confirm the bundle starts, and fix anything that fails
- [ ] T057 Walk through every quickstart scenario (1–21) in `specs/012-nerinho-chat-assistant/quickstart.md`, and record any deviation in the PR description

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)** → **Foundational (Phase 2)** → user stories.
- **US1 (Phase 3)** depends on Phase 2. It is the MVP and every later story builds on its components.
- **US2 (Phase 4)** depends on US1 (`NerinhoChat`, `ChatWindow`, `state.ts`).
- **US3 (Phase 5)**:
  - T034–T038 depend only on Phase 2, and can run in parallel with US1.
  - T039 depends on T024 (`NerinhoChat`) and T032 (the storage key).
- **US4 (Phase 6)**:
  - T040–T044 depend on Phase 2 and T018.
  - T045–T047 depend on US1, T037 and T038 (the session route).
- **US5 (Phase 7)** depends on US1 (and on US2 for the badge animation).
- **Polish (Phase 8)**: T051–T054 can start any time after T002. T056 and T057 come last.

### Within each story

Tests are written first and fail before the implementation. Shared pure modules (`src/lib/chat/*`) come before the
gateway and components that use them.

## Parallel Example: User Story 1

```text
Together, after Phase 2:
  T012 tests/unit/chat-history.test.ts
  T013 tests/unit/chat-links.test.ts
  T014 tests/unit/chat-gateway-ask.test.ts
  T015 src/lib/chat/history.ts
  T016 src/lib/chat/links.ts
  T019 src/lib/chat/state.ts      + T020 its tests
  T027 src/components/chat/chat.module.css
Then: T017 → T018 (gateway), T021 → T022 → T023 → T024 → T025 → T026 (UI chain)
```

## Parallel Example: User Story 3 alongside User Story 1

```text
T034 chat-mount-scope test, T035 session-route test, T036 proxy test
T037 route handler, T038 proxy matcher
```

## Implementation Strategy

### MVP first (User Story 1)

Phases 1–3. A signed-in person can talk to Nerinho on `/app` and `/admin`. Stop and validate with quickstart 3–5.
Even at this stage, the gateway already refuses unauthenticated connections (Phase 2).

### Incremental delivery

1. US1: the conversation works.
2. US2: minimize and maximize, persistence, unread count. This is the minimum the user asked for.
3. US3: scope tests, the session route and clearing on sign-out. Do not release without it.
4. US4: renewal and reconnection. Needed for real use beyond 15 minutes.
5. US5: the fun touches.
6. Polish: CI packaging and docs, then the deploy-repo changes to go live.

**Release note**: US1–US4 together form the first shippable version. A session-long chat needs US4's token renewal,
and US3's guarantees are required by the constitution.
