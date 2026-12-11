# Implementation Plan: Administrator edits the portal's prices

**Branch**: `013-admin-price-editor` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/013-admin-price-editor/spec.md`

## Summary

Add `/admin/precos` to the administrator panel. The page loads every service with
`GET /v1/services/all` (API 046, administrator token), withdrawn ones included, and shows them in three
client-side tabs (Creche, Banho & Tosa, Hotel; `?grupo=` keeps the tab in the address). Each service is a card;
each price is a row (or a size × coat grid cell for the bath) that opens an inline editor: form
(valor único / faixa / a combinar) and amounts typed in reais. Saving calls one Server Action, bound to the price
id on the server, which re-checks the administrator, validates, and sends one `PUT /v1/service-prices/{id}`
with the whole value, then `refresh()`es. No create, delete, withdraw or return is wired anywhere. Patterns
follow spec 011's in-place editing (one editor open at a time, in-page discard prompt, `useActionState`).

## Technical Context

**Language/Version**: TypeScript 5, Node ≥ 22

**Primary Dependencies**: Next.js 16.4.5 (App Router, Server Components, Server Actions, `refresh` from
`next/cache`, Cache Components on), React 19.3 (`useActionState`); no new dependencies

**Storage**: N/A (prices live in entrePatasETurnosAPI)

**Testing**: Vitest 5 unit tests in `tests/unit/` with `fetch` stubbed and `next/headers` / `next/cache` mocked as in
`tests/unit/admin-users-action.test.ts`; `npm run lint`, `npm run typecheck`, `npm run build`

**Target Platform**: Node standalone server (Kubernetes behind NGINX); desktop and mobile browsers

**Project Type**: Web application (backend-for-frontend over entrePatasETurnosAPI)

**Performance Goals**: Page renders with one API call (+ the role check); a save is one API call; a named price
changed in under 1 minute (SC-001)

**Constraints**: API access server-only, token never reaches the browser; keyboard-only operable (Enter saves,
Escape cancels); no horizontal scroll at 360 px; Portuguese copy; no `window.confirm`; no create/delete/withdraw/
return anywhere (FR-015)

**Scale/Scope**: 17 services, 55 prices; 1 new page, 1 server-only data module, 1 pure module, 1 Server Action,
3 client components, 1 CSS module, 1 nav link

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applies | How compliance is verified |
|---|---|---|
| I. Next.js and React, responsive and keyboard-usable | Yes | Server Component page + client `PriceEditor`/`PriceRow`/`PriceForm`. Native inputs, radios, buttons and links only; Enter submits, Escape cancels, focus moves into the editor and back to its "Editar" button; tabs are a `tablist` with arrow keys. Grids collapse to one card per size under 640 px. Quickstart 7–8 (360 px, keyboard only). |
| II. entrePatasETurnosAPI as the backend | Yes | Reads and writes only through `src/lib/admin-prices.ts` → `apiFetch`; the API stays the authority on values (its 400 reasons are shown); the site only pre-validates for early feedback. Loading (Suspense skeleton, "Salvando…" per price), failure (load error with retry link; per-price error with kept values) and empty ("Nenhum serviço cadastrado.") states in [contracts/ui-admin-prices.md](contracts/ui-admin-prices.md). Unit tests cover the API error mapping. |
| III. Two sign-in methods, one set of access rules | Yes | Page calls `requireRole("ADMINISTRATOR")`; the action re-checks the role against the API on every save (no redirect, returns an error state; research R6), whatever the sign-in method. `/admin/:path*` is already in the proxy matcher (signed-out → `/entrar?de=…`). Unit tests: action refused with no token and with a CLIENT token, and the API never called. Quickstart 9 covers Google and password administrators, a client and a signed-out visitor. |
| IV. Plans document compliance verification | Yes | This table. |

**Gate result (pre-research)**: PASS. **Post-design re-check**: PASS — only `PUT /v1/service-prices/{id}` is
written; no route outside `/admin`; no token in the browser.

## Project Structure

### Documentation (this feature)

```text
specs/013-admin-price-editor/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   ├── api-admin-prices.md  # API calls relied on (046)
│   └── ui-admin-prices.md   # Page, tabs, cards, editor, states, keyboard
├── checklists/requirements.md
└── tasks.md             # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── lib/
│   ├── price-list.ts            # UPDATE: Service gains `offered` (default true when absent); export
│   │                            #   parseValue for reuse; no behaviour change for spec 012
│   ├── admin-prices.ts          # NEW server-only: listAllServices(token), updatePrice(token, id, value)
│   └── price-edit.ts            # NEW pure: parseReais(), validatePriceInput(), readPriceForm(),
│                                #   PriceEditState, toAdminGroups(), priceLabel(), valueToInput()
├── app/admin/
│   ├── AdminNav.tsx             # UPDATE: + { key: "precos", href: "/admin/precos", label: "Preços" }
│   └── precos/
│       ├── page.tsx             # NEW: requireRole, Suspense, loads list, binds one action per price
│       ├── actions.ts           # NEW "use server": savePriceAction(priceId, prev, formData)
│       ├── PriceEditor.tsx      # NEW client: tabs, editingId/dirty, discard prompt, beforeunload
│       ├── PriceRow.tsx         # NEW client: view ↔ edit for one price, useActionState
│       ├── PriceForm.tsx        # NEW client: kind radios + amount inputs, Enter/Escape
│       └── prices.module.css    # NEW: cards, grid, editor, badges (panel look, brand tokens)
tests/unit/
├── price-edit.test.ts           # NEW: reais parsing, validation, grouping, labels
├── admin-prices.test.ts         # NEW: GET /all with token, PUT body per kind, errors
├── admin-prices-action.test.ts  # NEW: role re-check, validation, API error mapping, refresh
└── admin-nav.test.ts            # UPDATE: "Preços" link
```

**Structure Decision**: Same split as 011: server-only API access in `src/lib/admin-prices.ts`, pure rules shared
by the client form and the action in `src/lib/price-edit.ts`, route-local components next to `page.tsx`.
Parsing reuses `src/lib/price-list.ts` from 012 so both sides read the API the same way.

## Key design decisions (details in [research.md](research.md))

- **R1** Read `GET /v1/services/all` with the administrator's token; withdrawn services included and marked.
- **R2** One page, client-side tabs, `?grupo=` in the address via `history.replaceState`; no per-tab request.
- **R3** One Server Action bound to the price id on the server; the id is never read from the form.
- **R4** The whole value is sent (`PUT` replaces kind and amounts); "nothing changed" is detected before sending.
- **R5** Amounts typed in reais, parsed to centavos by one pure function shared by client and server.
- **R6** The action re-checks the role without redirecting, so typed values survive an expired session.
- **R7** One editor open at a time; in-page discard prompt; `beforeunload` while dirty; tab switch asks too.
- **R8** Bath and package shown as size × coat grids whose cells open the same editor; others as rows.
- **R9** API errors mapped to field and form messages; 404 reloads the list.
- **R10** No create/delete/withdraw/return: those API links are ignored and nothing in the UI calls them.

## Complexity Tracking

No constitution violations.
