# Research: Administrator edits the portal's prices

No NEEDS CLARIFICATION remained. These decisions settle how the spec is met with this codebase (Next.js 16.4.5,
Cache Components on, `apiFetch` server-only, the 011 in-place editing pattern, the 012 price module). Before
coding, read `node_modules/next/dist/docs/01-app/01-getting-started/07-mutating-data.md` and
`01-app/03-api-reference/04-functions/refresh.md` (AGENTS.md).

## R1 — Read the administrator's list

**Decision**: `listAllServices(token)` calls `GET /v1/services/all` with the administrator's bearer token and parses
it with `parsePriceList` from `src/lib/price-list.ts`, extended to keep `offered` (absent → `true`, so the public
list of spec 012 is unaffected). Withdrawn services (`offered: false`) are shown with a "Fora do catálogo" badge.

**Rationale**: FR-004 needs withdrawn services, which the public list never contains. One parser for both lists
keeps the validation of values identical on both sides.

**Alternatives considered**: The public list — hides withdrawn services; one request per category — the API has
no such filter and the list is small (55 prices).

## R2 — One page, client-side tabs

**Decision**: `/admin/precos` loads the whole list once. `PriceEditor` (client) shows a `tablist` of the three
groups with their price counts. The selected tab is read from `?grupo=creche|banho-e-tosa|hotel` on the server
(default `creche`, unknown values ignored) and kept in the address with `window.history.replaceState` when the
administrator switches.

**Rationale**: Switching tabs is instant and never refetches; the address still opens the same tab on reload
(Story 3, scenario 4). Native `history.replaceState` is supported by the App Router and does not re-render the
server page.

**Alternatives considered**: Three routes `/admin/precos/[grupo]` — a navigation per tab and lost editor state;
one long page without tabs — 55 prices to scroll.

## R3 — One Server Action, bound to the price id

**Decision**: `savePriceAction(priceId, prev, formData)` in `src/app/admin/precos/actions.ts`. The page binds it
per price (`savePriceAction.bind(null, price.id)`) and passes the bound actions to the client, as 011 does for
rows. The form carries only `kind`, `amount`, `min`, `max` and the original value (for "nothing changed").

**Rationale**: The price id cannot be tampered with from the form; the pattern is already reviewed in 011.

## R4 — Send the whole value

**Decision**: The action sends `PUT /v1/service-prices/{id}` with exactly one of
`{kind:"fixed",amountCents}`, `{kind:"range",minCents,maxCents}`, `{kind:"on_request"}` (API contract "Price value").
Before sending, if the parsed value equals the original, the action returns `unchanged` without calling the API.

**Rationale**: The API replaces kind and amounts together, which is FR-011's "all at once". Skipping no-op saves
avoids a request; the API would also accept it and record nothing.

## R5 — Amounts typed in reais

**Decision**: `parseReais(text)` in `src/lib/price-edit.ts`, used by the form (early feedback) and by the action
(authority before the API):

- Trims, drops a leading "R$" and spaces.
- `1.350,00`, `1350,00`, `1350,5`, `55` → comma is the decimal separator, dots are thousands.
- No comma: a dot followed by exactly 3 digits is thousands (`1.350` → 135000); a dot followed by 1–2 digits is
  decimal (`55.5` → 5550).
- Anything else (letters, two commas, more than 2 decimals, negative sign) → invalid.
- Valid range 1–9 999 999 centavos (R$ 0,01–R$ 99.999,99).

Messages: amount → "Informe um valor entre R$ 0,01 e R$ 99.999,99."; range order → "O valor máximo deve ser maior
que o mínimo." (the API's own wording).

**Rationale**: Administrators think in reais; the API speaks centavos. One function avoids client/server drift.
The input is `type="text"` with `inputMode="decimal"` (a number input would reject "1.350,00").

## R6 — Re-check the role without redirecting

**Decision**: The action uses `getAccessToken()` and `getCurrentUser()` (src/lib/auth.ts) instead of
`requireRole`. No token or no user → error state "Sua sessão expirou. Entre de novo para salvar." with a link to
`/entrar?de=/admin/precos`; a non-administrator → "Você não tem permissão para fazer isso." In both cases the API
is not called and the typed values are returned.

**Rationale**: FR-003 (re-authorize each save) and the spec edge case "typed values are not silently lost":
`requireRole` redirects from inside the action, discarding the form. The page itself still uses `requireRole`. The
proxy keeps renewing the access token on `/admin` requests, so this state appears only when the refresh token
has also expired.

## R7 — One editor at a time, warnings before losing changes

**Decision**: `PriceEditor` holds `editingId`, `dirty` and `pending` (where the administrator wants to go: another
price or another tab). Opening another price or switching tab while dirty shows an in-page prompt in the open
editor ("Descartar alterações?" — Descartar / Continuar editando). While dirty, a `beforeunload` listener asks
the browser to confirm leaving the page.

**Rationale**: FR-013 and FR-014, the 011 pattern, no `window.confirm`.

## R8 — Layout

**Decision**: Reuse 012's shape detection only to choose the layout per service: a service whose prices all have
size and coat is a grid (sizes × coats) whose cells are buttons showing the value and opening the editor below
the grid; every other service is a list of rows (label: size/coat, "Preço" when neither; unit; value; "Editar").
Cards show the service name, description, unit and the "Fora do catálogo" badge. No merging of sizes: each
price is edited on its own.

**Rationale**: The administrator recognises the public layout (FR-017) and each of the 55 prices stays
individually editable (merged lines would hide which price is changed).

## R9 — API errors

| API answer | Shown on the price |
|---|---|
| 400 with `fields.amountCents/minCents/maxCents` | that field's message, as sent |
| 400 with `fields.kind` or `body` | form message, as sent |
| 401 | session expired (R6 message) |
| 403 | "Você não tem permissão para fazer isso." |
| 404 | "Este preço não existe mais. A lista foi atualizada." + `refresh()` |
| other / network | "Não foi possível salvar agora. Tente novamente." |

Typed values are returned in every error state.

## R10 — Nothing but updates

**Decision**: `admin-prices.ts` exposes only `listAllServices` and `updatePrice`. The `withdraw`, `return` and
`history` links of the API answer are dropped by the parser and never rendered. Service names, descriptions,
sizes, coats and units are rendered as text, never as inputs.

**Rationale**: FR-015, FR-016, SC-003; a test asserts no other method or path is called.
