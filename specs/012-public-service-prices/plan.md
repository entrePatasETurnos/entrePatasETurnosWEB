# Implementation Plan: Public price pages on the portal

**Branch**: `012-public-service-prices` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/012-public-service-prices/spec.md`

## Summary

Add a public "Preços" space to the site: `/precos` (index of groups) and one page per group —
`/precos/creche`, `/precos/banho-e-tosa`, `/precos/hotel` — styled after the four flyers. Each page is a
static shell (header, flyer texts, closing band) prerendered at build time, with the prices streamed in at
request time from `GET /v1/services` (API spec 046), sent with **no** `Authorization` header. A pure,
client-safe module turns the API answer into display blocks (size × coat grid, size strip with "P e M"
merging, plan/stay tables, single price, generic fallback) and formats centavos as pt-BR reais; the pages
only render those blocks. Loading, failure (with retry and WhatsApp) and empty states are explicit. The
home page and the client area link to the space.

## Technical Context

**Language/Version**: TypeScript 5, Node ≥ 22

**Primary Dependencies**: Next.js 16.4.5 (App Router, Server Components, Cache Components on, `Suspense`
streaming), React 19.3; no new dependencies

**Storage**: N/A (prices live in entrePatasETurnosAPI)

**Testing**: Vitest 5 unit tests in `tests/unit/` with `fetch` stubbed; `npm run lint`, `npm run typecheck`,
`npm run build`

**Target Platform**: Node standalone server (Kubernetes behind NGINX); desktop and mobile browsers

**Project Type**: Web application (backend-for-frontend over entrePatasETurnosAPI)

**Performance Goals**: Static shell served instantly; one API call per page view; price lookup in ≤ 3 clicks
from the home page (SC-002)

**Constraints**: API access server-only; no token sent for this read; keyboard-only operable; no
horizontal scroll at 360 px (SC-004); Portuguese copy; no amount, service name or description in the site's
code (FR-006); flyer text that the API does not hold is static (FR-016)

**Scale/Scope**: 3 groups, 17 services, 55 prices on a fresh install; 4 new routes, 1 data module, 1 pure
view-model module, ~6 presentational components, 2 links added to existing pages

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applies | How compliance is verified |
|---|---|---|
| I. Next.js and React, responsive and keyboard-usable | Yes | Server Components only (the retry is a plain link, no client JS needed). Tables are real `<table>`s with `<th scope>` and a `<caption>`, collapsing to stacked cards under 640 px via CSS; the size × coat grid becomes one block per size. Quickstart 6–7: 360 px phone and keyboard-only walk-through of every page. |
| II. entrePatasETurnosAPI as the backend | Yes | Prices come only from `GET /v1/services` via `src/lib/services.ts` → `apiFetch`; nothing is recomputed (no sums, no derived prices; "P e M" merging only joins identical amounts). Loading (Suspense skeleton in the static shell), failure (in-page alert, retry link, WhatsApp) and empty (per-group and whole-list messages) states in [contracts/ui-prices.md](contracts/ui-prices.md). Unit tests: response parsing, error → `unavailable`, unknown values tolerated. |
| III. Two sign-in methods, one set of access rules | Yes (public feature) | The pages are public and must not depend on the session (FR-022). `/precos` stays outside the proxy matcher; `getPublicServices()` never reads cookies and sends no `Authorization` header (an expired token would be a 401 per the API). Unit test asserts the header is absent. Quickstart 8 opens the pages signed out, signed in with Google, with password, and with an expired session. Existing proxy tests keep covering the protected areas; a new case asserts `/precos` is not matched. |
| IV. Plans document compliance verification | Yes | This table. |

**Gate result (pre-research)**: PASS. **Post-design re-check**: PASS — no protected route touched, no token
use, no state outside the API; the only fixed content is flyer copy the API does not hold (spec FR-016).

## Project Structure

### Documentation (this feature)

```text
specs/012-public-service-prices/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   ├── api-services.md  # The API call relied on (046)
│   └── ui-prices.md     # Routes, layouts per group, states, keyboard and responsive behaviour
├── checklists/requirements.md
└── tasks.md             # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
public/
└── logo-entre-patas.png         # NEW, supplied by the business (flyer logo); PawIcon mark until then
src/
├── lib/
│   ├── services.ts              # NEW server-only: getPublicServices() → PriceList | "unavailable"
│   └── price-list.ts            # NEW pure: types, formatCents/formatValue, labels, group slugs,
│                                #   toGroupView() → display blocks, mergeSameSizes()
├── components/
│   └── icons.tsx                # UPDATE: + ShowerIcon, BathtubIcon, CardIcon, ShieldPawIcon,
│                                #   HouseIcon, InstagramIcon, AlertIcon (decorative, aria-hidden)
├── app/
│   ├── page.tsx                 # UPDATE: "Preços" in nav and a "Ver preços" link in #servicos
│   ├── app/page.tsx             # UPDATE: "Preços" link in the client area
│   └── precos/
│       ├── layout.tsx           # NEW: flyer header (logo, tagline), group tabs, closing band
│       ├── prices.module.css    # NEW: flyer look (cream, teal, copper, paws), tables → cards
│       ├── page.tsx             # NEW: index of groups on offer (streams), static intro
│       ├── PriceSection.tsx     # NEW: Suspense + loader + error/empty for one group
│       ├── blocks/              # NEW: SizeCoatGrid, SizeStrip, PlanTable, StayTable,
│       │                        #   ExtrasList, GenericService (presentational)
│       ├── creche/page.tsx      # NEW: Creche flyer texts + <PriceSection group="daycare">
│       ├── banho-e-tosa/page.tsx# NEW: Banho & Tosa flyer texts + <PriceSection group="grooming">
│       └── hotel/page.tsx       # NEW: Hotel flyer texts + <PriceSection group="hotel">
tests/unit/
├── price-list.test.ts           # NEW: formatting, merging, block selection, seed → 55 prices
├── services.test.ts             # NEW: fetch call (no auth, path), errors → "unavailable"
└── proxy.test.ts                # UPDATE: /precos not matched
```

**Structure Decision**: Same split as earlier features: server-only API access in `src/lib/services.ts`,
pure rules in `src/lib/price-list.ts` (unit-tested without rendering), route-local presentational
components under `src/app/precos/`. Three explicit route folders instead of a dynamic `[grupo]` segment
(research R2).

## Key design decisions (details in [research.md](research.md))

- **R1** Read at request time, no `use cache`: static shell + Suspense; each visit sees the current list.
- **R2** Three fixed routes with Portuguese slugs; unknown groups fall to the site's 404.
- **R3** No token, no cookies: the read is public and session-independent.
- **R4** Layout chosen by the shape of each service's prices, with a few service codes recognised only to
  group them as on the flyers; unrecognised services use the generic block.
- **R5** "P e M" merging only for neighbouring sizes with identical values.
- **R6** Money formatted from integer centavos with `Intl.NumberFormat("pt-BR", BRL)`.
- **R7** Errors become an in-page state (no `error.tsx`), with a plain retry link and WhatsApp.
- **R8** Flyer copy is static per page; no prices or service names in it.
- **R9** Look reuses the brand tokens; no new font package.
- **R10** Logo as a static asset supplied by the business; `PawIcon` mark meanwhile.

## Complexity Tracking

No constitution violations.
