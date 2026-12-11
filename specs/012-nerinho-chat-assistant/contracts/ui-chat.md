# Contract: Nerinho chat window (UI)

Language: pt-BR. Position: bottom-right, above page content (`z-index` above the header), never modal.

## Mount

| Area | Mounted by | Props |
|---|---|---|
| `/app` | `src/app/app/layout.tsx` → `<ChatMount/>` | `firstName`, `role: "CLIENT"`, `conversationKey` |
| `/admin`, `/admin/*` | `src/app/admin/layout.tsx` → `<ChatMount/>` | `firstName`, `role: "ADMINISTRATOR"`, `conversationKey` |
| `/`, `/entrar`, `/cadastro`, `/painel` | — | not present, no chat code loaded |

## States

### Minimized (default on the first signed-in page of a session)

- A round 56 px button (48 px under 480 px wide) with Nerinho's avatar, `aria-label="Abrir chat com o Nerinho"`.
- Unread count badge when > 0: `aria-label` becomes "Abrir chat com o Nerinho, N novas mensagens".
- Activating it → Open; focus moves to the message input.

### Open

- **≥ 640 px**: panel 380 × min(600 px, 100vh − 96 px), 16 px from right and bottom.
- **< 640 px**: fills the viewport (`100dvh`). It stays non-modal (no focus trap, no scroll lock); the panel
  simply covers the page until minimized. Minimize is always visible in the header.
- `role="region"`, `aria-label="Chat com o Nerinho"`.
- Header: avatar, "Nerinho", subtitle "Oficial de plantão 🐾", connection status text when not connected, button
  "Minimizar" (`aria-label="Minimizar chat"`).
- Log: `role="log"`, `aria-live="polite"`; each message shows author and time (`HH:mm`).
- Typing indicator: three paw prints bouncing; static "Nerinho está digitando…" text always present for screen
  readers; animation off under `prefers-reduced-motion: reduce`.
- Composer: `<textarea>` labelled "Mensagem para o Nerinho", 1–6 rows auto-grow, counter shown past 3,500 chars
  ("faltam N"/"N acima do limite"); Enter sends, Shift+Enter new line; "Enviar" button disabled when blank, over
  limit, pending, or not connected.
- Suggestions (empty conversation only): up to 3 buttons.

### Keyboard

| Key | Where | Effect |
|---|---|---|
| Tab / Shift+Tab | panel | moves through header button, log links, retry buttons, suggestions, textarea, send |
| Escape | anywhere inside the panel | minimize, focus the badge |
| Enter / Space | badge | open |

## Copy (site-written, Nerinho's voice)

| Key | Text |
|---|---|
| greeting | "Au au, {firstName}! Oficial Nerinho na escuta. 🐾 Em que posso ajudar hoje? Câmbio!" (no name: "Au au! Oficial Nerinho na escuta…") |
| connecting | "Conectando à central…" |
| reconnecting | "Sinal fraco! Reconectando…" |
| gaveUp | "Perdi o contato com a central." + button "Reconectar" |
| sessionExpired | "Sua sessão terminou. Entre de novo para continuar a conversa." + link "Entrar" → `/entrar?de=<current path>` |
| busy/unavailable/timeout/internal | "Nerinho saiu em patrulha e já volta! Tente de novo em instantes." + "Tentar de novo" |
| rate_limited | "Calma, parceiro! Muitas mensagens seguidas. Tente de novo em {n} s." + "Tentar de novo" |
| tooLong | "Mensagem grande demais: tire {n} caracteres." |
| typing | "Nerinho está digitando…" |

Failure copy never jokes about the person's problem: it describes the system state only.

## Suggestions

| Role | Questions |
|---|---|
| CLIENT | "Como faço uma reserva?" · "Quais serviços vocês oferecem?" · "Como estão minhas reservas?" |
| ADMINISTRATOR | "O que está pendente hoje?" · "Quais hospedagens estão confirmadas?" · "Como funciona o banho?" |

## Page spacing

Signed-in layouts add `padding-bottom: 88px` to their main content so the badge never hides the last control.
