# Quickstart: validating the Nerinho chat

## Prerequisites

1. API running (`./db.sh && ./mvnw quarkus:dev` in entrePatasETurnosAPI → `http://localhost:8080`).
2. Agent running (entrePatasETurnosAgent `make run` → `http://localhost:8000`), configured with the same JWT public
   key as the API, plus its MCP server.
3. Here: `.env.local` with the existing variables plus (see [contracts/chat-ws.md](contracts/chat-ws.md)):
   `AGENT_CHAT_URL=http://localhost:8000/api/chat`, `CHAT_ALLOWED_ORIGINS=http://localhost:3000`,
   `CHAT_PORT=3001`, `NEXT_PUBLIC_CHAT_WS_URL=ws://localhost:3001/chat/ws`.
4. `npm install`, then in two terminals: `npm run dev` and `npm run dev:chat`.
5. Two accounts: a tutor (e-mail/password) and an administrator (Google).

## Automated checks

`npm run lint && npm run typecheck && npm test` — all pass, including the chat suites (protocol, reducer, history,
links, gateway server, session route, proxy matcher).

## Scenarios

| # | Steps | Expected |
|---|---|---|
| 1 | Signed out, open `/`, `/entrar`, `/cadastro` | No badge; DevTools Network shows no `/chat/ws` and no chat chunk (FR-002, SC-001) |
| 2 | Sign in as the tutor | `/app` shows the minimized Nerinho badge bottom-right (FR-015) |
| 3 | Open the badge | Greeting "Au au, {nome}! …", 3 tutor suggestions, focus in the textarea |
| 4 | Pick "Quais serviços vocês oferecem?" | Message appears at once, typing paws, then a reply under Nerinho's name (SC-003/004) |
| 5 | Send while a reply is pending | Send disabled (FR-008); blank message cannot be sent; 4,001 chars shows "tire 1 caracteres" |
| 6 | Minimize (button, then Escape) while a reply is pending | Badge gets the unread count when the reply lands; reopening shows the conversation unchanged (SC-006) |
| 7 | Reload the page | Conversation and open/minimized state kept (FR-012) |
| 8 | Sign in as the administrator in another browser; navigate Pendências → Hospedagens → Usuários with the chat open | Chat stays open, same conversation, admin suggestions; no reconnect in DevTools between pages |
| 9 | DevTools → Network → Offline for 20 s, then Online | "Sinal fraco! Reconectando…", send disabled, then back to normal without losing messages (SC-005) |
| 10 | Stop the gateway for 70 s | After ~60 s "Perdi o contato com a central." + "Reconectar"; start it and press Reconectar → connected |
| 11 | Stop the agent, send a message | "Nerinho saiu em patrulha…" + "Tentar de novo"; start agent, retry → reply |
| 12 | Wait > 15 min idle (or delete the `ept_at` cookie), send a message | Transparent renewal: reply arrives, no visible error (R3) |
| 13 | Delete all `ept_*` cookies, send a message | "Sua sessão terminou…" + "Entrar" link (FR-005) |
| 14 | Click "Sair" | Chat gone; `sessionStorage` has no `nerinho:*` key; signing in again starts a fresh greeting |
| 15 | From a page on another origin, run `new WebSocket("ws://localhost:3001/chat/ws")` | Refused (403), no `ready` |
| 16 | Ask Nerinho for a reply containing a link, and paste `<img src=x onerror=alert(1)>` as a message | Link clickable, opens in new tab; markup shown as text, nothing executes (FR-011) |
| 17 | Keyboard only: Tab to the badge, Enter, type, Enter, Tab to a retry, Escape | Whole flow works with visible focus (FR-027, SC-007) |
| 18 | 375 px wide phone emulation | Open chat fills the screen, Minimizar visible; minimized badge does not hide the last list row |
| 19 | Screen reader (VoiceOver) | New replies and connection changes announced without moving focus (FR-028) |
| 20 | `prefers-reduced-motion: reduce` | Static typing indicator (FR-029) |
| 21 | Review all site-written copy (contracts/ui-chat.md) | Every text in Nerinho's voice; failure texts never joke about the person's situation (SC-008) |
