# Data model: Nerinho chat

No server-side storage. Everything below lives in the browser tab (`sessionStorage`) or in the gateway's memory for
the life of one connection.

## Browser

### ChatMessage

| Field | Type | Rules |
|---|---|---|
| `id` | string | client-generated (`crypto.randomUUID()`), unique in the conversation; used as the `ask` id |
| `author` | `"person" \| "nerinho"` | |
| `kind` | `"text" \| "greeting" \| "notice"` | `greeting`/`notice` are site-written and never sent as history (FR-030) |
| `text` | string | person: 1–4000 chars trimmed; nerinho: as received |
| `at` | ISO string | time shown as `HH:mm` |
| `status` | `"pending" \| "answered" \| "failed"` | person messages only |
| `failure` | error `code` + `retryAfter?` | set when `status = failed` |
| `finish` | `"complete" \| "limit"` | nerinho replies only |

**Transitions (person message)**: `pending` → `answered` (on `reply`, which also appends the nerinho message) ·
`pending` → `failed` (on `error`, close with no reply, or give-up) · `failed` → `pending` (retry; same id reused
only if no reply was recorded, else a new id).

### ChatState

| Field | Type | Notes |
|---|---|---|
| `messages` | ChatMessage[] | capped at 200 displayed; older dropped from storage first |
| `open` | boolean | default `false` on first load of the session (FR-015) |
| `unread` | number | +1 per nerinho reply while `open = false`; reset on open (FR-016) |
| `connection` | `"connecting" \| "connected" \| "reconnecting" \| "offline" \| "expired"` | `offline` = gave up after 60 s; `expired` = session over |
| `pendingId` | string \| null | the one ask awaiting a reply (FR-008) |

Persisted: `messages`, `open`, `unread` under `nerinho:v1:<conversationKey>`; `connection` and `pendingId` are not
persisted (a pending message found on load becomes `failed` with "Tentar de novo").

### History built for an ask

From `messages`, in order, take only `author=person,status=answered` and the `nerinho` reply that answered it
(`kind=text`); map to `{role:"user"|"assistant", text}`; keep the last 50 items, starting on a `user` item.

### Props from the server (ChatMount)

| Prop | Source |
|---|---|
| `firstName` | first word of `getCurrentUser().name`, or empty |
| `role` | `getCurrentUser().role` |
| `conversationKey` | first 16 hex of `sha256(ept_sid cookie)` |

## Gateway (per connection, memory only)

| Field | Notes |
|---|---|
| `token` | from `ept_at` at upgrade; never logged or sent to the client |
| `tokenExp` | decoded `exp` (timing only) |
| `inFlight` | `{id, abort: AbortController}` or null |
| `askTimes` | timestamps of the last minute's asks (rate limit) |
| `missedPongs` | 0–2 |

Process-wide: `connectionsByToken: Map<tokenHash, count>` (limit 5).

## Persona (static, `src/lib/chat/persona.ts`)

`name = "Nerinho"`, `subtitle`, `greeting(firstName)`, `suggestions[role]`, notice copy (see
[contracts/ui-chat.md](contracts/ui-chat.md)); avatar is an original inline SVG component.
