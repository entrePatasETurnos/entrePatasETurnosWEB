# Implementation Plan: Nerinho, the dog-officer chat assistant of the signed-in areas

**Branch**: `012-nerinho-chat-assistant` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/012-nerinho-chat-assistant/spec.md`

## Summary

Add a chat window with Nerinho to every page of `/app` and `/admin`. It can be minimized and maximized, keeps its
conversation across pages and reloads, and is never present when signed out.

The browser talks over a same-origin WebSocket (`/chat/ws`) to a small **chat gateway**: a Node process in this repo,
bundled into the existing site image and run as a second container in the site pod. Next.js cannot hold WebSockets
open, and a custom Next server cannot be combined with the standalone build.

The gateway:
- authenticates the upgrade with the httpOnly session cookie and `GET /v1/users/me`, after an Origin allowlist check
- relays each `ask` to the existing agent's `POST /api/chat` with the person's token
- pushes `typing`, `reply` and `error` frames back

When the token expires, the client calls `POST /api/chat/session`, whose path is added to the proxy matcher so the
proxy's existing refresh renews the cookies. It then reconnects and resends the message. Nerinho is a site-side
persona (name, avatar, greeting, suggestions and status copy); the agent's answer text is shown unaltered.

## Technical Context

**Language/Version**: TypeScript 5, Node ≥ 22

**Primary Dependencies**:
- Existing: Next.js 16.4.5 (App Router, Cache Components, route handlers, `proxy.ts`) and React 19.3.
- New runtime dependency: `ws` (gateway only).
- New dev dependencies: `esbuild` (gateway bundle), `tsx` (gateway in dev) and `@types/ws`.
- The browser uses its native `WebSocket`.

**Storage**: No server storage. The browser uses `sessionStorage` per tab, keyed per session. The gateway keeps
per-connection memory only.

**Testing**:
- Vitest 5 (`node` environment), with `fetch` stubbed: unit tests for the pure chat modules, plus the gateway
  started on an ephemeral port and driven by a `ws` client.
- `npm run lint` and `npm run typecheck`.
- The manual quickstart covers UI, keyboard, mobile and screen readers.

**Target Platform**:
- Next standalone server, plus `node chat-gateway.mjs` in the same image, on Kubernetes behind web NGINX and
  ingress-nginx.
- Desktop and mobile browsers.

**Project Type**: Web application (backend-for-frontend over entrePatasETurnosAPI and entrePatasETurnosAgent)

**Performance Goals**:
- A sent message is shown in under 0.5 s and the typing indicator in under 1 s (the gateway emits `typing` before
  calling the agent).
- Gateway overhead is under 50 ms per ask.
- Replies are bounded by the agent's 120 s deadline, with the gateway giving up at 125 s.

**Constraints**:
- Tokens never reach the browser.
- The chat is non-modal and fully keyboard-operable.
- It works at 320 px wide.
- All copy is in pt-BR.
- Agent limits apply: 4000 characters per message and at most 50 history items.
- One message may be in flight per connection.
- The ingress read timeout of 60 s is handled by 25 s pings.

**Scale/Scope**: Tens of concurrent signed-in people. The change adds:
- 1 gateway with about 6 modules
- 1 route handler
- 2 new layouts
- about 6 client components
- 4 shared pure modules
- CI packaging and deploy-repo changes

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applies | How compliance is verified |
|---|---|---|
| I. Next.js and React, responsive and keyboard-usable | Yes | The UI is React Client Components mounted from Next.js layouts. The gateway is a non-UI relay, justified in Complexity Tracking. Quickstart 17 (keyboard only: badge, open, send, retry, Escape to minimize with focus returned), 18 (375 px full-screen panel, badge never hides content) and 19–20 (live announcements, reduced motion). Only native buttons, textarea and links are used. |
| II. entrePatasETurnosAPI as the backend | Yes | Session validity is decided by the API (`GET /v1/users/me` in the gateway and in `POST /api/chat/session`), and token renewal reuses the proxy's API refresh. Chat answers come from the agent, which reads the API as the person through MCP; the site reimplements no business rule. Loading, failure and empty states: "Conectando…"/typing indicator; reconnect, "Tentar de novo", "Reconectar" and session-expired copy; the empty conversation shows the greeting plus suggestions ([contracts/ui-chat.md](contracts/ui-chat.md)). Gateway tests cover every agent and API failure mapping. |
| III. Two sign-in methods, one set of access rules | Yes | Both sign-in methods produce the same `ept_*` cookies and API token, and the gateway and the session route only consult the API about that token. Automated: the gateway refuses upgrades with no cookie, with an API-401 token and with a foreign Origin; `/api/chat/session` answers 401 when signed out; the proxy matcher includes the route. Signed-out pages have no chat mount: an automated check asserts only the `app/` and `admin/` layouts import `ChatMount`. Manual quickstart 2 (password) and 8 (Google). |
| IV. Plans document compliance verification | Yes | This table. |

**Gate result (pre-research)**: PASS, with one justified deviation (see Complexity Tracking).

**Post-design re-check**: PASS.
- No chat code on public routes.
- No token in the browser, in WebSocket frames or in logs.
- Origin allowlist against cross-site WebSocket hijacking.
- Abuse limits in place (R8).
- Deploy-repo changes are listed in [contracts/deploy-changes.md](contracts/deploy-changes.md) as an explicit
  dependency for going live.

## Project Structure

### Documentation (this feature)

```text
specs/012-nerinho-chat-assistant/
├── plan.md              # This file
├── research.md          # Phase 0 output (R1–R13)
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   ├── chat-ws.md       # WebSocket protocol, upgrade auth, close codes, /api/chat/session, gateway env
│   ├── ui-chat.md       # Window states, keyboard, copy, suggestions
│   └── deploy-changes.md# Deploy-repo + CI changes
├── checklists/requirements.md
└── tasks.md             # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── lib/chat/                      # shared, pure, no "server-only" (used by browser, gateway and tests)
│   ├── protocol.ts                # frame types; parseClientFrame/parseServerFrame; limits (4000, 50, ids)
│   ├── history.ts                 # buildHistory(messages) → last 50 answered items (FR-013, FR-030)
│   ├── state.ts                   # ChatState + reducer (send, typing, reply, error, connection, open/close, unread)
│   ├── links.ts                   # splitLinks(text) → text/url segments (FR-011)
│   ├── backoff.ts                 # 1,2,4,8,16 s ±20 %, give up at 60 s
│   └── persona.ts                 # name, greeting, suggestions per role, notice copy
├── chat-gateway/                  # Node process (bundled to chat-gateway.mjs); never imported by Next
│   ├── main.ts                    # env check, http server + ws upgrade on /chat/ws, ping loop, SIGTERM drain
│   ├── auth.ts                    # origin check, cookie parse, GET /v1/users/me, token exp decode
│   ├── agent.ts                   # POST AGENT_CHAT_URL, abort, 125 s timeout, error mapping
│   ├── connection.ts              # per-connection handler: validate → typing → agent → reply/error/reauth
│   └── limits.ts                  # rate limit, connections per token
├── components/chat/
│   ├── ChatMount.tsx              # Server Component: getCurrentUser + conversationKey → <NerinhoChat>
│   ├── NerinhoChat.tsx            # client: reducer, sessionStorage, socket lifecycle, sign-out listener
│   ├── useChatSocket.ts           # client: connect, reconnect/backoff, reauth via /api/chat/session
│   ├── ChatWindow.tsx             # client: header, log, typing, composer, suggestions
│   ├── ChatBadge.tsx              # client: minimized button + unread count
│   ├── NerinhoAvatar.tsx          # original inline SVG
│   └── chat.module.css
├── components/AppHeader.tsx       # UPDATE: data-signout on the "Sair" form
├── app/app/layout.tsx             # NEW: children + Suspense(ChatMount)
├── app/admin/layout.tsx           # NEW: children + Suspense(ChatMount)
├── app/api/chat/session/route.ts  # NEW: POST → 204/401/503
└── proxy.ts                       # UPDATE: matcher + "/api/chat/session"
tests/unit/
├── chat-protocol.test.ts
├── chat-history.test.ts
├── chat-state.test.ts
├── chat-links.test.ts
├── chat-backoff.test.ts
├── chat-gateway.test.ts           # real server on ephemeral port, ws client, fetch stubbed
├── chat-session-route.test.ts
└── chat-mount-scope.test.ts       # only app/ and admin/ layouts import ChatMount; proxy matcher includes the route
package.json                       # + ws; dev: esbuild, tsx, @types/ws; scripts dev:chat, build:chat
.github/workflows/ci.yaml          # build:chat, copy into standalone, verify ./chat-gateway.mjs
.env.example, README.md            # new variables and dev step
```

**Structure Decision**: This is the same single Next.js project, with one extra entry point
(`src/chat-gateway/main.ts`) bundled separately. Code shared between the browser and the gateway lives in
`src/lib/chat/` and stays free of `server-only` and Next imports, so the gateway bundle and the browser can both use
it. Server-only API access in the gateway uses its own small fetch helper. `src/lib/api.ts` is marked `server-only`,
which throws in plain Node.

## Key design decisions (details in [research.md](research.md))

- **R1**: A separate gateway process in the same image, because Next cannot serve WebSockets and a custom server
  cannot be combined with standalone output.
- **R2**: The upgrade is authenticated with the httpOnly cookie, an Origin allowlist and `GET /v1/users/me`. The
  token stays in the gateway.
- **R3/R4**: When the token expires, the gateway sends `reauth` and close `4001`. The client calls
  `POST /api/chat/session` (the proxy renews), reconnects and resends. `1006` is diagnosed the same way.
- **R5**: The gateway relays to the agent with exactly its contract, maps every status and aborts on close.
- **R6**: The history holds only answered pairs, at most 50 items, and no site-written text.
- **R7**: 25 s pings, plus a dedicated NGINX `location = /chat/ws` with upgrade headers.
- **R8**: 64 KiB frames, 1 message in flight, 10 asks per minute and 5 connections per token.
- **R9**: Mounted from new `app/` and `admin/` layouts inside Suspense, so it persists across in-area navigation.
- **R10**: `sessionStorage` keyed by a hash of the session id; cleared on "Sair" submit and when the key changes.
- **R11**: Replies are rendered as text plus safe links, never as HTML.
- **R12/R13**: Vitest for the pure modules and a real gateway server. New dependencies are `ws`, `esbuild`, `tsx`
  and `@types/ws`.

## External dependency

Going live needs the deploy-repo changes D1–D5 in [contracts/deploy-changes.md](contracts/deploy-changes.md):
- a sidecar container
- a Service port
- the NGINX WebSocket location
- an agent NetworkPolicy change, or use of the public agent URL
- per-environment origins

The site can ship before them: without the `/chat/ws` route, the chat shows "Perdi o contato com a central." and
nothing else breaks.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| A non-Next.js Node process (`chat-gateway`) next to the Next.js app (Principle I: "built with Next.js and React") | The user requires WebSocket. Next.js route handlers cannot keep a WebSocket open (Next docs, backend-for-frontend guide), and a custom Next server "cannot be used together" with standalone output (custom-server guide), which the site's image contract (spec 002) depends on. | Custom Next server: would drop standalone and rewrite the image and CI contract. SSE inside Next: contradicts the explicit WebSocket requirement. Separate repo or image: a second pipeline for about 300 lines. The gateway has no UI; every user-facing piece remains Next.js and React. |
