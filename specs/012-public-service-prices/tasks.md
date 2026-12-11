---

description: "Task list for 012 — public price pages on the portal"
---

# Tasks: Public price pages on the portal

**Input**: Design documents from `specs/012-public-service-prices/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api-services.md, contracts/ui-prices.md, quickstart.md

**Tests**: Included. The plan names `tests/unit/price-list.test.ts`, `tests/unit/services.test.ts` and an update
to `tests/unit/proxy.test.ts`; Constitution Principle III needs an automated check that the price read sends no
token and that `/precos` is not behind the proxy. Tests use Vitest 5 (`tests/**/*.test.ts`, Node environment,
`API_BASE_URL=http://api.test`) with `fetch` stubbed via `vi.stubGlobal("fetch", ...)`; see
`tests/unit/proxy.test.ts` for the `json()` response helper.

**Organization**: Tasks are grouped by user story. Before writing Next.js code, read (AGENTS.md):
`node_modules/next/dist/docs/01-app/01-getting-started/08-caching.md` ("Streaming uncached data"),
`03-layouts-and-pages.md`, `14-metadata-and-og-images.md`, and `02-guides/public-static-pages.md`.
Do **not** add `use cache` (research R1). All copy is Brazilian Portuguese.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1 Banho & Tosa, US2 Creche and Hotel, US3 follows the administrator, US4 client area (spec.md)

---

## Phase 1: Setup

**Purpose**: Branch and folders.

- [X] T001 Create and switch to branch `012-public-service-prices` from `011-admin-user-list-edit` (`git switch -c 012-public-service-prices`)
- [X] T002 Create folders `src/app/precos/`, `src/app/precos/blocks/`, `src/app/precos/creche/`, `src/app/precos/banho-e-tosa/`, `src/app/precos/hotel/` (empty until later tasks)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Reading and formatting the list, and the shared page frame with its loading/error/empty states.
Every story depends on this phase.

- [X] T003 Create `src/lib/price-list.ts` (no `server-only`, no imports from `next`): export types `Size`, `Coat`, `Unit`, `Value`, `Price`, `Service`, `Category`, `PriceList` exactly as in data-model.md "API shapes"; constants `SIZES = ["small","medium","large","giant"]`, `COATS = ["short","double","long"]`; label maps `SIZE_LABEL` (Pequeno/Médio/Grande/Gigante), `SIZE_SHORT` (P/M/G/GG), `COAT_LABEL` (Pelo curto/Dupla pelagem/Pelo longo), `UNIT_LABEL` (por mês/por dia/por serviço/por pacote) and `UNIT_SUFFIX` (`month`→"/mês", `day`→"/dia", others null); `GROUPS = [{slug:"creche",category:"daycare",name:"Creche"},{slug:"banho-e-tosa",category:"grooming",name:"Banho & Tosa"},{slug:"hotel",category:"hotel",name:"Hotel"}]`
- [X] T004 In `src/lib/price-list.ts` add `formatCents(cents)` using `new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"})` with every ` ` replaced by a regular space ("R$ 1.350,00"), `formatValue(value)` → `{fixed:"R$ 50,00", range:"R$ 280,00 a R$ 450,00", on_request:"A combinar"}`, and `sameValue(a,b)` (same kind and amounts) (research R6)
- [X] T005 In `src/lib/price-list.ts` add `parsePriceList(body: unknown): PriceList | null` per data-model.md "Validation on read": `null` when body is not an object with a `categories` array; drop categories with unknown `category`; drop prices with unknown `kind` or amounts that are not positive integers (and ranges with `minCents >= maxCents`); drop services left with no price; unknown `size`/`coat` → `null`, unknown `unit` → kept but labelled null; never throws; keeps API order everywhere
- [X] T006 Create `src/lib/services.ts` with `import "server-only"` and `getPublicServices(): Promise<PriceList | "unavailable">`: `apiFetch<unknown>("/v1/services")` with **no** `token` option and no cookie reads, then `parsePriceList`; return `"unavailable"` on any thrown error (network or `ApiError`) or a `null` parse; log the error with `console.error` once (contracts/api-services.md)
- [X] T007 [P] Add decorative icons to `src/components/icons.tsx`, following the existing `PawIcon` signature (`{ size = 24, ...rest }: IconProps`, `aria-hidden` by default): `ShowerIcon`, `BathtubIcon`, `CardIcon`, `ShieldPawIcon`, `HouseIcon`, `GraduationIcon`, `InstagramIcon`, `WhatsAppIcon`, `AlertIcon`, `HeartIcon` (simple 24×24 stroke SVGs in `currentColor`)
- [X] T008 [P] Create `src/app/precos/prices.module.css` with the flyer look using only `globals.css` tokens (research R9): cream page (`--cream-100`) with low-opacity paw background (inline SVG data URI), dark green (`--teal-900`) header blob and closing band, copper (`--copper-700`) subheadings, Montserrat 800 uppercase headings; classes for header, tabs (`aria-current` style), section heading with round icon, table (`<th>` green header row), table-as-cards under 640 px, size×coat grid and its per-size blocks under 640 px, size strip (`<dl>`), framed box, callout, extras list, skeleton (`aria-busy`), alert, empty message, closing band; visible `:focus-visible` ring with `--focus-ring`; no horizontal overflow at 360 px (contracts/ui-prices.md "Responsive")
- [X] T009 Create `src/app/precos/layout.tsx` (Server Component, no data fetching, no cookies): header with `PawIcon` mark + "Entre Patas e Turnos" + tagline "Creche canina • Banho & Tosa • Hotel • Adestramento" + link "Início" to `/`; `<nav aria-label="Categorias de preço">` linking the three `GROUPS` slugs (current one marked `aria-current="page"` — make this nav a small client component `src/app/precos/GroupTabs.tsx` using `usePathname`); `{children}` in `<main>`; closing band with "Cuidado, carinho e respeito em todos os turnos!", Instagram link `https://www.instagram.com/entrepataseturnos/`, WhatsApp link `https://wa.me/5561998817120` labelled "(61) 99881-7120"; default `metadata.title` "Preços | Entre Patas e Turnos" (contracts/ui-prices.md "Shared layout")
- [X] T010 Create `src/app/precos/PriceStates.tsx` with three presentational Server Components: `PricesLoading` (skeleton blocks, `aria-busy="true"`, visually hidden "Carregando preços…"), `PricesUnavailable({ path })` (`role="alert"` "Não foi possível carregar os preços agora.", link "Tentar de novo" to `path`, WhatsApp link), `PricesEmpty({ currentSlug })` ("Nenhum serviço com preço publicado nesta categoria agora.", links to the other two groups, WhatsApp link) (data-model.md "State per page")
- [X] T011 Create `src/app/precos/PriceSection.tsx`: `PriceSection({ slug, children })` where `children` is a render function `(view: GroupView) => ReactNode`; renders `<Suspense fallback={<PricesLoading/>}>` around an inner async component that calls `getPublicServices()`, then `PricesUnavailable({ path: "/precos/" + slug })` on `"unavailable"`, `PricesEmpty` when `toGroupView(...).state === "empty"`, otherwise `children(view)`. Since a function prop cannot cross to a Client Component, keep everything here a Server Component (research R1, R7)

**Checkpoint**: `npm run typecheck` passes; nothing is routed yet.

---

## Phase 3: User Story 1 - A visitor looks up a bath price (Priority: P1) 🎯 MVP

**Goal**: Signed out, a visitor goes Home → Preços → Banho & Tosa and reads any bath, package, grooming and extra price.

**Independent Test**: Quickstart scenarios 1–2: the Banho & Tosa page shows the 41 grooming prices of the seed, "P e M"/"G e GG" lines for groomings, a single amount for the nail trim, and the fixed copy.

### Tests for User Story 1

- [X] T012 [P] [US1] Create `tests/unit/price-list.test.ts` importing `SEED` from a new `tests/unit/fixtures/seed-services.ts` holding the full `GET /v1/services` answer for the initial price list (17 services, 55 prices; codes, units and amounts from `entrePatasETurnosAPI/specs/046-service-prices/data-model.md` "Seed" and `spec.md` "Initial price list"). Cases: `formatCents(5000)` = "R$ 50,00", `formatCents(135000)` = "R$ 1.350,00"; `formatValue` for range and on_request; `parsePriceList(SEED)` keeps 55 prices; bad bodies (`null`, `{}`, `{categories:"x"}`) → `null`; a price with `amountCents: 0`, `1.5` or unknown kind is dropped and its service survives if it has other prices
- [X] T013 [P] [US1] In `tests/unit/price-list.test.ts` add grooming cases for `toGroupView(SEED,"grooming")`: blocks in order `sizeCoatGrid` (bath), `sizeCoatGrid` (bath-package), `tosaBox` (full-grooming, hygienic-grooming), `extras` (nail-trim, detangling, hair-removal); bath grid cell medium/long = "R$ 90,00"; `mergeSameSizes` gives tosa completa lines `[{label:"P e M",text:"R$ 60,00"},{label:"G e GG",text:"R$ 70,00"}]`; three different neighbours stay three lines with full names; equal values separated by a missing size are not merged; nail trim is `single` "R$ 10,00"; total prices across blocks = 41

### Implementation for User Story 1

- [X] T014 [US1] In `src/lib/price-list.ts` add `GroupView`, `Block`, `Row`, `Display` types (data-model.md "Display model") and `mergeSameSizes(prices)` (research R5: enum order, only adjacent present sizes with `sameValue`, short labels joined "P e M" / "P, M e G" when merged, full label when alone)
- [X] T015 [US1] In `src/lib/price-list.ts` add `toGroupView(list, category)` with shape detection (`sizeCoatGrid` when any price has both size and coat; `sizeStrip` when prices have size and no coat; `single` for one unsized coatless price; else `generic`) and, for `grooming`, the arrangement of research R4: grids in order, `full-grooming`/`hygienic-grooming` gathered into one `tosaBox` at the position of the first of them, every other `sizeStrip`/`single` gathered into one `extras` at the position of the first of them; `state: "empty"` when the category is absent or has no services; grid cells `null` for missing combinations; `name` from the API category name. Make T012–T013 pass
- [X] T016 [P] [US1] Create `src/app/precos/blocks/SizeCoatGrid.tsx`: `<h3>` service name (+ description if any), `<table>` with visually hidden `<caption>` "<name>: preço por porte e pelagem", coats as `<th scope="col">`, sizes as `<th scope="row">` full labels, "—" for null cells, unit label under the heading when not `service` (contracts/ui-prices.md "Blocks")
- [X] T017 [P] [US1] Create `src/app/precos/blocks/SizeStrip.tsx` (`<dl>` of merged lines; optional `title` prop used by US2 strips) and `src/app/precos/blocks/TosaBox.tsx` (framed box, one column per service: `<h3>` name + `SizeStrip`)
- [X] T018 [P] [US1] Create `src/app/precos/blocks/ExtrasList.tsx`: `<h2>` "Serviços avulsos" with the existing `ScissorsIcon` in a round green badge, `<ul>` with one `<li>` per line: single → "Name: R$ 10,00"; sizeStrip → one `<li>` per merged line "Name P e M: R$ 20,00"
- [X] T019 [US1] Create `src/app/precos/banho-e-tosa/page.tsx`: `metadata.title` "Preços — Banho & Tosa | Entre Patas e Turnos"; `<h1>` "Banho & Tosa" with `ShowerIcon`; `<PriceSection slug="banho-e-tosa">` rendering the grooming blocks in order (grids with section `<h2>` = service name, `BathtubIcon` for the package grid, TosaBox, ExtrasList); after the price area the static copy of FR-016: "*Dupla pelagem: pelo + subpelo", "O banho mais completo, especial e transparente." + "Escovação dos dentes, limpeza das orelhas e corte de unhas inclusos. Utilizamos produtos hipoalergênicos e veganos.", "Formas de pagamento" list (Cartão de crédito e débito, Dinheiro, PIX, Transferência bancária) with `CardIcon`
- [X] T020 [US1] Create `src/app/precos/page.tsx` (index): static intro ("Preços" `<h1>`, one sentence), then a Suspense-wrapped list of cards for each `GROUPS` entry present in `getPublicServices()` (name, icon, "Ver preços" link to `/precos/<slug>`); on `"unavailable"` show `PricesUnavailable({path:"/precos"})` plus the three static group links; when no category is present show "Nenhum preço publicado agora." + WhatsApp (contracts/ui-prices.md "States")
- [X] T021 [US1] Update `src/app/page.tsx`: add `<Link href="/precos">Preços</Link>` in the main nav between "Serviços" and "Como funciona", and a "Ver preços" `Link` to `/precos` at the end of the `#servicos` section (reuse an existing link style from `landing.module.css`)

**Checkpoint**: Quickstart 1–2, 6–7 pass for Banho & Tosa. MVP shippable.

---

## Phase 4: User Story 2 - A visitor compares daycare plans and hotel options (Priority: P1)

**Goal**: Creche and Hotel pages with plan/stay tables, size strips and "A combinar" callouts.

**Independent Test**: Quickstart scenarios 3–4: every Creche and Hotel price of the seed shown with its unit.

### Tests for User Story 2

- [X] T022 [P] [US2] In `tests/unit/price-list.test.ts` add: `toGroupView(SEED,"daycare")` blocks are `table` (3 rows, Essencial "R$ 280,00 a R$ 450,00", unit "/mês", description kept), `sizeStrip` (daycare-day: P/M/G lines R$ 55,00, R$ 65,00, R$ 80,00, no merging), `callout` (daycare-behavioural); `toGroupView(SEED,"hotel")` blocks are `table` (3 rows: R$ 90,00 a R$ 120,00, R$ 170,00, R$ 125,00, unit "/dia"), `sizeStrip` (80/95/125), `callout`; total prices daycare 7, hotel 7, all groups 55; non-consecutive single-price services form separate tables

### Implementation for User Story 2

- [X] T023 [US2] Extend `toGroupView` in `src/lib/price-list.ts` for `daycare`/`hotel` (research R4): consecutive services whose only price is unsized, coatless and not `on_request` become one `table` block of `Row`s; a service whose only price is `on_request` becomes `callout`; `sizeStrip` services stay strips. Make T022 pass
- [X] T024 [P] [US2] Create `src/app/precos/blocks/PriceTable.tsx`: props `rows`, `columns` (`["Plano","O que inclui","Mensalidade"]` or `["Serviço","O que inclui","Diária"]`), `caption`; real `<table>` with `<th scope="col">`, service name as `<th scope="row">`, description cell ("—" if null), price cell with unit suffix; stacked cards under 640 px via CSS only
- [X] T025 [P] [US2] Create `src/app/precos/blocks/Callout.tsx`: `<section>` with `AlertIcon` (decorative), service name as `<h3>`, description, emphasised "A combinar"
- [X] T026 [US2] Create `src/app/precos/creche/page.tsx`: `metadata.title` "Preços — Creche | Entre Patas e Turnos"; `<h1>` "Creche Educativa" + "(Daycare)" with `GraduationIcon`; static "Propósito: Educar para a liberdade." + "Conhecimento que transforma o cão e liberta a família."; `<PriceSection slug="creche">` rendering table (Plano/O que inclui/Mensalidade), strips with `title` = service name (styled as "Valor da diária" strip), callouts; static "Mais que diversão: uma rotina estruturada que desenvolve o comportamento, autonomia e equilíbrio do seu cão." and the three promises (Ambiente seguro, Monitores especializados, Educação com propósito)
- [X] T027 [US2] Create `src/app/precos/hotel/page.tsx`: `metadata.title` "Preços — Hotel | Entre Patas e Turnos"; `<h1>` "Hotelaria Comportamental" with `HouseIcon`; static "Mais que hospedagem: cuidado, estrutura e educação para manter o equilíbrio do seu cão, mesmo longe de casa."; `<PriceSection slug="hotel">` rendering table (Serviço/O que inclui/Diária), strips (titled with the service name, styled as "Precificação por tamanho"), callouts; static "Nossa promessa" ("Segurança, rotina estruturada, educação e muito carinho em todos os turnos." + Ambiente seguro e monitorado 24h, Monitores especializados, Educação que gera equilíbrio) and the address "Rua 04, Chácara 136, Conjunto 2, Lote 10 — Vicente Pires, Brasília/DF (Setor Habitacional Vicente Pires, Trecho 3)"

**Checkpoint**: Quickstart 3–4 pass; the three pages show all 55 prices (SC-001).

---

## Phase 5: User Story 3 - The pages follow what the administrator decides (Priority: P2)

**Goal**: Withdrawn services disappear, empty groups are handled, unknown services still show.

**Independent Test**: Quickstart scenario 5, and unit cases for withdrawn/unknown services.

### Tests for User Story 3

- [X] T028 [P] [US3] In `tests/unit/price-list.test.ts` add: SEED without `hotel-educational` gives a 2-row hotel table; SEED without the `hotel` category gives `state:"empty"`; an unknown service in grooming with a size+coat price and an unsized range price becomes a `generic` block with labelled lines ("Médio · Pelo longo: R$ 90,00") at its API position; an unknown service in daycare with one fixed price joins the table if consecutive with other rows; an unknown category value is dropped by `parsePriceList`

### Implementation for User Story 3

- [X] T029 [US3] In `src/lib/price-list.ts` finish the `generic` block: lines labelled with full size and coat names joined by " · " (or "Preço" when neither), value text and unit suffix; ensure grooming never puts a `generic` service into `tosaBox`/`extras`. Make T028 pass
- [X] T030 [P] [US3] Create `src/app/precos/blocks/GenericService.tsx`: `<section>` with `<h3>` name, description, `<dl>` of labelled lines; and render `generic` blocks in all three group pages (`src/app/precos/creche/page.tsx`, `src/app/precos/banho-e-tosa/page.tsx`, `src/app/precos/hotel/page.tsx`) via a shared `src/app/precos/blocks/BlockList.tsx` switch over `Block.type` used by the three pages (refactor T019/T026/T027 to use it)

**Checkpoint**: Quickstart 5 passes.

---

## Phase 6: User Story 4 - A signed-in client finds the prices from their area (Priority: P3)

**Goal**: Link from the client area; pages identical and never blocked by the session.

**Independent Test**: Quickstart scenario 8; unit tests prove no token is sent and `/precos` is not proxied.

### Tests for User Story 4

- [X] T031 [P] [US4] Create `tests/unit/services.test.ts`: stub `fetch`; `getPublicServices()` requests `http://api.test/v1/services` with method GET and **no** `Authorization` header; returns the parsed list on 200 SEED-like body (import `SEED` from `tests/unit/fixtures/seed-services.ts`, T012); returns `"unavailable"` on 401, 500, fetch rejection, non-JSON body and `{}`
- [X] T032 [P] [US4] In `tests/unit/proxy.test.ts` add a case importing `config` from `@/proxy` asserting no `matcher` entry matches `/precos` or `/precos/hotel`, and that `proxy(request("/precos/hotel"))` with only an expired refresh cookie does not redirect

### Implementation for User Story 4

- [X] T033 [US4] Update `src/app/app/page.tsx`: add a `Link` "Preços" to `/precos` near the WhatsApp/chat link (reuse an existing class from `tutor.module.css`)
- [X] T034 [US4] Verify `src/proxy.ts` `config.matcher` is unchanged (no `/precos`) and that nothing under `src/app/precos/` imports `@/lib/auth`, `@/lib/session` or `next/headers` (`grep -R "lib/auth\|lib/session\|next/headers" src/app/precos` returns nothing)

**Checkpoint**: Quickstart 8 passes.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T035 *(open: logo not supplied yet; header uses the PawIcon mark)* [P] Add `public/logo-entre-patas.png` when the business supplies it and use it in `src/app/precos/layout.tsx` via `next/image` with `alt="Entre Patas e Turnos"`, keeping the `PawIcon` mark as the fallback until then (research R10) — skip if not supplied
- [X] T036 Run `npm run lint && npm run typecheck && npm test`; fix any failure
- [X] T037 Run `npm run build` with `API_BASE_URL` pointing at an unreachable host; it must succeed and list `/precos*` routes as partially prerendered (research R1)
- [ ] T038 *(partly done: every page, the error and empty states and the 404 were checked on the rendered HTML against a mock API serving the seed; the visual pass at desktop and 360 px and the keyboard pass are still to do in a browser)* Walk quickstart.md scenarios 1–10 at desktop width and at 360 px, keyboard only for scenario 7; fix layout overflow, focus visibility and contrast issues in `src/app/precos/prices.module.css`

---

## Dependencies & Execution Order

- **Phase 1 → Phase 2 → stories.** T003–T005 before T006; T007–T008 in parallel with T003–T006; T009–T011 after T003, T006, T008.
- **US1 (Phase 3)** depends only on Phase 2. **US2** depends on Phase 2 and T014–T015 (`toGroupView` exists). **US3** depends on US1 and US2 pages (T030 refactors them). **US4** depends only on Phase 2 (T031 reuses the fixture from T012).
- Within a story: tests first (they fail), then `price-list.ts` logic, then blocks, then pages.

## Parallel Opportunities

- Phase 2: T007 (icons) and T008 (CSS) alongside T003–T006.
- US1: T012 and T013 together; T016, T017, T018 together after T015.
- US2: T022 alongside T024 and T025; T026 and T027 together after T023–T025.
- US4: T031, T032, T033 together.

```text
# US1 blocks in parallel after T015:
T016 SizeCoatGrid.tsx   T017 SizeStrip.tsx + TosaBox.tsx   T018 ExtrasList.tsx
```

## Implementation Strategy

1. **MVP**: Phases 1–3 — the Banho & Tosa page, the index and the home link. Ship and show the owner next to the flyer.
2. **Increment 2**: Phase 4 — Creche and Hotel; all 55 prices online.
3. **Increment 3**: Phase 5 — robustness to withdrawn and new services.
4. **Increment 4**: Phase 6 — client-area link and session-independence checks; Phase 7 polish.
