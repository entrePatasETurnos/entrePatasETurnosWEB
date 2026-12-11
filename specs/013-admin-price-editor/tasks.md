---

description: "Task list for 013 — administrator edits the portal's prices"
---

# Tasks: Administrator edits the portal's prices

**Input**: Design documents from `specs/013-admin-price-editor/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api-admin-prices.md, contracts/ui-admin-prices.md, quickstart.md

**Tests**: Included. Constitution Principle III requires automated checks that clients and signed-out users
cannot use protected features, and the plan names `tests/unit/price-edit.test.ts`, `tests/unit/admin-prices.test.ts`,
`tests/unit/admin-prices-action.test.ts` and an update to `tests/unit/admin-nav.test.ts`. Action tests copy the
harness of `tests/unit/admin-users-action.test.ts`: the `next/headers` cookie jar mock, the `next/navigation`
redirect mock, `vi.mock("next/cache", () => ({ refresh: () => refresh() }))`, and the `api()` fetch router (the
role check answers through `/v1/accommodation-bookings` as there). Reuse `tests/unit/fixtures/seed-services.ts`
(spec 012) for list answers.

**Organization**: Tasks are grouped by user story. Before writing Next.js code read (AGENTS.md)
`node_modules/next/dist/docs/01-app/01-getting-started/07-mutating-data.md` and
`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/refresh.md`. All copy is Brazilian Portuguese.
Never add create, delete, withdraw or return anywhere (FR-015).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1 change a price, US2 invalid values, US3 find a price (tabs, layout), US4 administrators only (spec.md)

---

## Phase 1: Setup

- [X] T001 Create and switch to branch `013-admin-price-editor` from `origin/main` after fetching (`git fetch origin && git switch -c 013-admin-price-editor origin/main`); confirm `src/lib/price-list.ts` (spec 012) is present
- [X] T002 Create folder `src/app/admin/precos/`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Reading the administrator's list, amount parsing, and the access re-check used by every story.

- [X] T003 In `src/lib/price-list.ts` add `offered: boolean` to `Service` (read `raw.offered`; `true` unless it is exactly `false`) and export `parseValue`; run `npm test -- tests/unit/price-list.test.ts` to confirm spec 012 is unaffected
- [X] T004 [P] Create `tests/unit/price-edit.test.ts` cases for `parseReais` (research R5): "55"→5500, "55,5"→5550, "55,50"→5550, "55.50"→5550, "1.350,00"→135000, "1350,00"→135000, "1.350"→135000, "R$ 1.350,00"→135000, " 0,01 "→1, "99.999,99"→9999999; invalid → null: "", "0", "0,00", "-10", "abc", "55,555", "1,2,3", "100.000,00", "1.35,00"
- [X] T005 Create `src/lib/price-edit.ts` (pure, no `server-only`, no `next` imports) with `parseReais(text): number | null` per research R5 and constants `AMOUNT_MESSAGE = "Informe um valor entre R$ 0,01 e R$ 99.999,99."`, `ORDER_MESSAGE = "O valor máximo deve ser maior que o mínimo."`; make T004 pass
- [X] T006 [P] Create `tests/unit/admin-prices.test.ts`: `listAllServices("tok")` calls `GET http://api.test/v1/services/all` with `Authorization: Bearer tok` and returns the parsed list (use the seed fixture with `offered:false` set on `hotel-educational`; assert it is kept with `offered === false`); throws on 500 and on `{}`; `updatePrice("tok", 8, {kind:"fixed",amountCents:5500})` sends `PUT /v1/service-prices/8` with body `{"kind":"fixed","amountCents":5500}` and the bearer token, and returns the parsed price; range and on_request bodies have exactly their keys; non-2xx throws `ApiError` with the status
- [X] T007 Create `src/lib/admin-prices.ts` with `import "server-only"`: `listAllServices(token): Promise<PriceList>` (`apiFetch<unknown>("/v1/services/all", { token })` → `parsePriceList`, throw `new Error("unexpected body")` when null) and `updatePrice(token, id, value): Promise<Price>` (`apiFetch("/v1/service-prices/" + id, { method: "PUT", token, body })` with body built per kind, then parse the answer with `parsePrice`-equivalent logic — export a `parsePrice` from `price-list.ts` if needed). No other exports (research R10). Make T006 pass

**Checkpoint**: `npm run typecheck` passes.

---

## Phase 3: User Story 1 - An administrator changes a price (Priority: P1) 🎯 MVP

**Goal**: `/admin/precos` lists every price; any one can be changed in place and saved; the public page shows it.

**Independent Test**: Quickstart 1–3 and 5: change one price, see "Preço salvo", see it on `/precos`.

### Tests for User Story 1

- [X] T008 [P] [US1] In `tests/unit/price-edit.test.ts` add: `readPriceForm` reads `kind`, `amount`, `min`, `max`, `original` from `FormData`; `validatePriceInput` returns `{value}` for valid fixed/range/on_request inputs (on_request ignores amounts); `valueToInput` gives `{kind:"fixed",amount:"50,00"}`, `{kind:"range",min:"280,00",max:"450,00"}`, `{kind:"on_request",amount:"",min:"",max:""}`; `isSameValue(original, value)` true for equal values
- [X] T009 [P] [US1] Create `tests/unit/admin-prices-action.test.ts` with the 011 harness (see Tests note) and cases: an administrator saving `kind=fixed, amount=55` on price 8 sends one `PUT /v1/service-prices/8` with `{kind:"fixed",amountCents:5500}`, returns `{status:"saved", display:"R$ 55,00"}` and calls `refresh()` once; saving the original value returns `{status:"unchanged"}` with no PUT; changing to a range and to on_request sends those bodies

### Implementation for User Story 1

- [X] T010 [US1] In `src/lib/price-edit.ts` add `PriceKind`, `PriceInput {kind, amount, min, max, original}`, `readPriceForm(formData)`, `validatePriceInput(input)` (fixed/range/on_request; field errors keyed `amount|min|max`; `formError` "Escolha o tipo de preço." for an unknown kind), `valueToInput(value)` (amounts formatted "50,00", no "R$", thousands with "."), `isSameValue` (re-export `sameValue` from price-list), and `PriceEditState` = `{status:"idle"} | {status:"unchanged"} | {status:"saved", value, display} | {status:"error", values, fieldErrors, formError?, signIn?, notFound?}` with `INITIAL_PRICE_EDIT_STATE`; make T008 pass
- [X] T011 [US1] Create `src/app/admin/precos/actions.ts` (`"use server"`): `savePriceAction(priceId: number, _prev: PriceEditState, formData: FormData)`: access check per research R6 (implemented fully in T028; for now `getAccessToken()` + `getCurrentUser()` and require `role === "ADMINISTRATOR"`), `readPriceForm` → `validatePriceInput` (return error state with typed values on failure) → if `isSameValue(JSON.parse(original), value)` return `unchanged` → `updatePrice(token, priceId, value)` → `refresh()` → `{status:"saved", value: saved.value, display: formatValue(saved.value)}`; on any thrown error return `{status:"error", formError:"Não foi possível salvar agora. Tente novamente."}` with typed values (refined in T021). Make T009 pass
- [X] T012 [US1] In `src/lib/price-edit.ts` add `toAdminGroups(list)` per data-model "View model": always the three `GROUPS` (spec 012) in order with `priceCount`; services with `layout` (`grid` when every price has size and coat, else `list`), `unitLabel` from the first price, `sizes`/`coats` for grids, and `AdminPrice {id,label,value,display}` (`label`: "Pequeno · Pelo curto", "Médio", or "Preço"). Add tests in `tests/unit/price-edit.test.ts`: seed → counts 7/41/7, bath and package `grid`, Tosa completa `list` with 4 labelled prices, Plano Essencial label "Preço" and display "R$ 280,00 a R$ 450,00"
- [X] T013 [P] [US1] Create `src/app/admin/precos/prices.module.css` per contracts/ui-admin-prices.md "Look": service cards (white on `--cream-50`, `--radius-lg`, `--shadow-xs`), card header with name, unit chip and withdrawn badge (copper dashed border, dimmed), price rows (label · value in copper `--font-display` 700 · Editar button), grid table (teal header row, cells as full-size buttons, hover/focus states), editor panel (teal left border, kind radios as segmented pills, "R$" input prefix, preview line, Salvar/Cancelar), status line (ok green `--ok-text`, error copper), discard prompt, skeletons, tabs (pill tabs with count badge, selected teal); grid → one block per size under 640 px; no horizontal overflow at 360 px; reuse `.input`/`.button` look from `src/app/admin/usuarios/users.module.css` by copying the rules (CSS Modules cannot share classes across files)
- [X] T014 [US1] Create `src/app/admin/precos/PriceForm.tsx` (client): props `{ label, initial: PriceInput-like values, errors, pending, onCancel, onDirtyChange, formAction }`; `<form action={formAction}>` with hidden `original`; `<fieldset>` legend "Tipo de preço" with radios Valor único / Faixa de valores / A combinar; inputs per kind (`type="text"`, `inputMode="decimal"`, labels "Valor (R$)", "Mínimo (R$)", "Máximo (R$)", `aria-invalid`, `aria-describedby`); preview "Vai aparecer como: …" using `parseReais` + `formatValue`; Salvar ("Salvando…" when pending, disabled) and Cancelar; `onKeyDown` Escape → `onCancel`; focus the first input on mount; report dirty when any value differs from `initial`
- [X] T015 [US1] *(done inside `PriceEditor.tsx` as `ServiceCard`, which renders rows and grid cells; each editor `PriceForm` owns its save state and hands the answer to `PriceEditor`)* Create `src/app/admin/precos/PriceRow.tsx` (client): one price in view or edit mode; `useActionState(action, INITIAL_PRICE_EDIT_STATE)`; view shows label, display value and an "Editar" button (accessible name "Editar preço: <service> — <label>"); edit renders `PriceForm`; on `saved` close the editor, show the new display value and a `role="status"` "Preço salvo: R$ …"; on `unchanged` close with "Nada mudou."; on `error` stay open with the returned values and messages; on close return focus to the Editar button. Also export `PriceGridCell` (button cell variant for grids, same accessible name plus the value) that delegates to the same editor rendered below the grid
- [X] T016 [US1] Create `src/app/admin/precos/PriceEditor.tsx` (client): props `{ groups: AdminGroup[], actions: Record<number, PriceAction>, initialGroup }`; holds `editingId`; renders the selected group's service cards (header, description, unit chip; `list` → `PriceRow`s; `grid` → `<table>` of `PriceGridCell`s with `<th scope>` headers plus the open editor below it); only one price editable at a time (opening another closes the current one — the discard prompt comes in T026); for now render all groups stacked (tabs in T025)
- [X] T017 [US1] Create `src/app/admin/precos/page.tsx`: `metadata.title` "Preços"; `AppHeader` + `AdminNav current="precos"` + intro (eyebrow, `<h1>` "Preços", text and "Ver página pública" link to `/precos` per contracts/ui-admin-prices.md) like `src/app/admin/usuarios/page.tsx`; a Suspense-wrapped async `Prices` that calls `requireRole("ADMINISTRATOR")`, `listAllServices(token)`, `toAdminGroups`, builds `actions[price.id] = savePriceAction.bind(null, price.id)` for every price, and renders `<PriceEditor>`; skeleton fallback
- [X] T018 [US1] Update `src/app/admin/AdminNav.tsx`: add `{ key: "precos", href: "/admin/precos", label: "Preços" }` after Usuários; update `tests/unit/admin-nav.test.ts` with a case that "Preços" links to `/admin/precos` and is `aria-current="page"` when `current="precos"`

**Checkpoint**: Quickstart 1–3, 5 pass. MVP.

---

## Phase 4: User Story 2 - Invalid values are refused with a clear reason (Priority: P1)

**Goal**: Every invalid value refused with its message, typed values kept; API refusals and failures shown.

**Independent Test**: Quickstart 4 and 11 (save part).

### Tests for User Story 2

- [X] T019 [P] [US2] In `tests/unit/price-edit.test.ts` add `validatePriceInput` refusals: fixed "0", "-10", "abc", "55,555", "100.000,00" → `fieldErrors.amount === AMOUNT_MESSAGE`; range with empty min → `min` message; range 500/400 and 400/400 → `fieldErrors.max === ORDER_MESSAGE`; unknown kind → `formError`
- [X] T020 [P] [US2] In `tests/unit/admin-prices-action.test.ts` add: invalid input returns error with the typed values and no PUT; API 400 `{"fields":{"maxCents":"O valor máximo deve ser maior que o mínimo."}}` → `fieldErrors.max` with that text; 400 `fields.kind` → `formError` with the API text; 404 → `formError` "Este preço não existe mais. A lista foi atualizada.", `notFound: true` and `refresh()` called; 403 → "Você não tem permissão para fazer isso."; 500 and a rejected fetch → "Não foi possível salvar agora. Tente novamente."; every error keeps the typed values

### Implementation for User Story 2

- [X] T021 [US2] In `src/app/admin/precos/actions.ts` map failures per research R9: `ApiError` 400 → map `fields.amountCents|minCents|maxCents` to `amount|min|max`, `fields.kind|body` to `formError`; 401 → session message (T028); 403 → forbidden; 404 → not-found message + `refresh()`; else generic; always return the typed values. Make T019–T020 pass
- [X] T022 [US2] In `src/app/admin/precos/PriceForm.tsx` show client-side messages on blur and on submit using `validatePriceInput` (prevent submit when invalid, focus the first invalid field), field messages under inputs, `formError` in a `role="alert"` paragraph, and the session-expired link "Entrar de novo" to `/entrar?de=/admin/precos` when `signIn` is set

**Checkpoint**: Quickstart 4 and 11 (save) pass.

---

## Phase 5: User Story 3 - Find the price to change quickly (Priority: P2)

**Goal**: Tabs per group with counts and address, public order, labels, withdrawn badge, unsaved-change guards.

**Independent Test**: Quickstart 1, 6, 7, 8, 10.

### Tests for User Story 3

- [X] T023 [P] [US3] In `tests/unit/price-edit.test.ts` add `parseGroupParam`: "creche"/"banho-e-tosa"/"hotel" kept, `undefined`, arrays and unknown values → "creche"; and `toAdminGroups` keeps `offered:false` services (marked) and gives an absent group `priceCount: 0` and no services

### Implementation for User Story 3

- [X] T024 [US3] In `src/lib/price-edit.ts` add `parseGroupParam(value: string | string[] | undefined): GroupSlug`; in `src/app/admin/precos/page.tsx` read `searchParams.grupo` and pass `initialGroup`
- [X] T025 [US3] In `src/app/admin/precos/PriceEditor.tsx` replace the stacked groups with a `role="tablist"` of three tab buttons "Creche · 7" etc. (`aria-selected`, `aria-controls`, roving `tabIndex`, Left/Right/Home/End), one `role="tabpanel"` for the selected group, `window.history.replaceState(null, "", "?grupo=" + slug)` on switch, "Nenhum serviço nesta categoria." for an empty group, and the "Fora do catálogo" badge plus note on withdrawn service cards
- [X] T026 [US3] In `src/app/admin/precos/PriceEditor.tsx` add the unsaved-change guards (research R7): track `dirty` from the open form; opening another price or switching tab while dirty sets `pending` and shows the in-editor `role="alertdialog"` prompt "Descartar as alterações deste preço?" with Descartar / Continuar editando (focus moves to it; Escape = Continuar editando); a `beforeunload` listener (`event.preventDefault()`) is active only while dirty

**Checkpoint**: Quickstart 1, 6–8, 10 pass.

---

## Phase 6: User Story 4 - Only administrators reach the screen (Priority: P1)

**Goal**: Signed-out and client access refused on the page and on every save, for both sign-in methods.

**Independent Test**: Quickstart 9; action tests without token and with a client token.

### Tests for User Story 4

- [X] T027 [P] [US4] In `tests/unit/admin-prices-action.test.ts` add: no access cookie → error with `signIn: true`, "Sua sessão expirou. Entre de novo para salvar.", typed values kept, and no call to `/v1/service-prices`; a CLIENT token → "Você não tem permissão para fazer isso.", no PUT; API 401 on the PUT → the session message with `signIn: true`; across all action tests, assert no request path contains `withdraw`, `return` or `changes` and no method other than GET/PUT is used

### Implementation for User Story 4

- [X] T028 [US4] Finish the access check in `src/app/admin/precos/actions.ts` per research R6 (no `redirect` from the action): no token or no user → session error state; role other than ADMINISTRATOR → forbidden error state; API 401 → session error state. Make T027 pass
- [X] T029 [US4] Verify `src/proxy.ts` `config.matcher` already covers `/admin/:path*` (no change) and that `src/app/admin/precos/page.tsx` calls `requireRole("ADMINISTRATOR")` before any API call; add a case to `tests/unit/proxy.test.ts` that `/admin/precos` without cookies redirects to `/entrar?de=/admin/precos`

**Checkpoint**: Quickstart 9 passes.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T030 Load failure and empty states in `src/app/admin/precos/page.tsx`: catch errors from `listAllServices` and render `role="alert"` "Não foi possível carregar os preços." with a "Tentar de novo" link to the same URL; an empty list → "Nenhum serviço cadastrado." (contracts/ui-admin-prices.md "Page states")
- [X] T031 [P] Review `src/app/admin/precos/` for FR-015/FR-016: no add/delete/withdraw/return controls, names/descriptions/sizes/coats/units rendered as text only (`grep -RniE "withdraw|return\(|delete|excluir|adicionar|novo serviço" src/app/admin/precos src/lib/admin-prices.ts` shows nothing relevant)
- [X] T032 Run `npm run lint && npm run typecheck && npm test && npm run build`; fix failures
- [ ] T033 *(partly done: against a mock API serving the seed, the page rendered every tab with counts 7/41/7, the bath grid, the "Fora do catálogo" badge; signed-out → `/entrar?de=/admin/precos`, client → streamed redirect to `/app` with no prices. Still to do in a browser: saving through the UI, desktop/360 px look, keyboard-only pass)* Walk quickstart.md scenarios 1–12 with a real API (or the mock from spec 012 extended with `/v1/services/all` and `PUT /v1/service-prices/{id}`), at desktop width and 360 px, keyboard only for scenario 7; fix layout, focus and contrast issues in `src/app/admin/precos/prices.module.css`

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories. T003 before T005–T007 (types); T004 ∥ T006.
- **US1** needs Phase 2. **US2** needs T010–T011 (action and validation exist) and T014 (form). **US3** needs T016–T017. **US4** needs T011 (action); it can run right after US1, before US2/US3, if access is to be closed first.
- Within each story: tests first (fail), then `price-edit.ts`, then the action, then components, then the page.

## Parallel Opportunities

- Phase 2: T004 and T006 together.
- US1: T008, T009 and T013 together; T014 before T015 before T016 (same component chain).
- US2: T019 ∥ T020. US3: T023 alone, then T024–T026 in order (same file). US4: T027 ∥ T029.

```text
# US1 kick-off in parallel:
T008 price-edit tests   T009 action tests   T013 prices.module.css
```

## Implementation Strategy

1. **MVP**: Phases 1–3 plus T028 (access re-check) — an administrator can change any price; access already safe.
2. **Increment 2**: Phase 4 — validation and error messages.
3. **Increment 3**: Phase 5 — tabs, address, withdrawn badge, unsaved-change guards.
4. **Increment 4**: Phase 6 tests and Phase 7 polish.
