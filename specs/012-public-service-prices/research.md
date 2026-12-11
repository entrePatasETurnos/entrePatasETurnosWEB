# Research: Public price pages on the portal

All Technical Context items were known; no NEEDS CLARIFICATION remained. The decisions below settle how the
spec is met with this codebase (Next.js 16.4.5 with `cacheComponents: true`, `apiFetch` server-only).

## R1 — Read the list at request time; no `use cache`

**Decision**: Each group page is a static shell (layout, flyer texts, headings) prerendered at build time. The
prices are an async Server Component inside `<Suspense>` that calls `GET /v1/services` at request time,
through `apiFetch` (which already uses `cache: "no-store"`).

**Rationale**:
- With Cache Components, uncached async work inside `<Suspense>` streams at request time while the fallback
  ships in the shell (`node_modules/next/dist/docs/01-app/01-getting-started/08-caching.md`, "Streaming
  uncached data"). That gives FR-018's loading state for free.
- SC-003 allows up to one minute of staleness, but nothing requires it: one small GET per view is cheap, and
  fresh reads remove the question of when a change shows up.
- A `use cache` function would be prerendered at build time, when CI has no API to call, and would risk
  caching a failure or an empty list.

**Alternatives considered**: `use cache` + `cacheLife("minutes")` — faster repeat views, but build-time API
dependency and cached failures; `use cache: remote` — needs a cache handler the deployment does not have.
Revisit only if the API's load becomes a concern.

## R2 — Three fixed routes with Portuguese slugs

**Decision**: `/precos`, `/precos/creche`, `/precos/banho-e-tosa`, `/precos/hotel`. A shared `layout.tsx`
holds the flyer header, the group tabs and the closing band. Slugs map to API categories in
`price-list.ts` (`creche`→`daycare`, `banho-e-tosa`→`grooming`, `hotel`→`hotel`).

**Rationale**: Each group has its own fixed flyer copy (FR-016), so each page has its own file anyway. Any
other path under `/precos` falls to the site's existing not-found page (spec edge case). Addresses are
shareable and bookmarkable (FR-002).

**Alternatives considered**: `[grupo]` dynamic segment with `generateStaticParams` — one file holding three
different flyers' copy behind a switch, for no gain; a single long page with anchors — loses per-group
addresses and the one-flyer-per-page look.

## R3 — No token, no cookies

**Decision**: `getPublicServices()` calls `apiFetch("/v1/services")` with no `token` and never reads cookies.
`/precos` stays out of the proxy matcher.

**Rationale**: The API answers `401` to an expired token on this public endpoint (API contract), so sending
the session's token could break the page for a signed-in client with a stale cookie (spec Story 4, scenario
2). Not reading cookies also keeps the route's shell static. FR-022.

**Alternatives considered**: Sending the token when present to get the administrator's `manage` link — the
pages are for clients; administrators manage prices elsewhere.

## R4 — Layout from the shape of the prices, codes only for grouping

**Decision**: `toGroupView(category)` returns display blocks in the API's order. Each service's block is chosen
by the shape of its prices:

| Shape | Block |
|---|---|
| prices with both `size` and `coat` | `sizeCoatGrid` (sizes × coats) |
| prices with `size`, no `coat` | `sizeStrip` (merged "P e M" lines, R5) |
| one price, no size, no coat | `single` |
| anything else | `generic` (one line per price with its size/coat labels) |

Within a group, blocks are then arranged as on the flyers, mostly by shape:

- **Table rows**: consecutive services whose only price is unsized and not "a combinar" are rows of one table
  (Creche: plano, o que inclui, mensalidade; Hotel: serviço, o que inclui, diária). The flyers' "frequência"
  column is not an API field; the description is shown whole (on the seed it already begins "1x na semana.").
- **Strips**: a `sizeStrip` service in Creche or Hotel is drawn as the flyers' size strip ("Valor da diária",
  "Precificação por tamanho"), titled with the service's API name.
- **Callout**: a service whose only price is "a combinar" is drawn as the flyers' callout ("A combinar" with
  the description).
- **Banho & Tosa**: `sizeCoatGrid` services each get their own section (Banho, Pacotes de Banho). Among the
  `sizeStrip` and `single` services, only the codes `full-grooming` and `hygienic-grooming` go in the framed
  tosa box; every other one goes in "Serviços avulsos". This is the only place a code is matched, because the
  flyer's split cannot be told from shape.

On the seed (API 046 data-model "Seed") this yields exactly the flyers: three plan rows, the daily strip and
the behavioural callout for Creche; three stay rows, the size strip and the callout for Hotel; two grids, the
tosa box and three avulsos (nail trim, detangling and hair removal, the last two in "P e M" and "G e GG" lines) for Banho & Tosa.

**Rationale**: Prices and services stay dynamic (FR-006, FR-013, Story 3 scenario 4); recognising codes only
affects grouping, so a renamed service keeps working and an unknown one is still shown.

**Alternatives considered**: Hard-coded tables per flyer — breaks on the first withdrawn service or new size;
a fully generic list — loses the flyer look (SC-007).

## R5 — Merging sizes with the same price

**Decision**: In a `sizeStrip`, walk sizes in order (small, medium, large, giant) and join neighbours whose
values are equal (same kind and amounts) into one line: "P e M", "G e GG", "P, M e G". Labels use the short
forms when merged, full names otherwise. Missing sizes break a run. The bath grids are never merged.

**Rationale**: Matches the flyer (FR-012) without inventing data; it is display only.

## R6 — Money formatting

**Decision**: `formatCents(c) = Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
.format(c / 100)`, normalising the non-breaking space after "R$" to a regular one for tests; ranges are
"R$ 280,00 a R$ 450,00"; `on_request` is "A combinar"; unit suffixes "/mês", "/dia", "por serviço",
"pacote".

**Rationale**: FR-009; integer centavos avoid rounding (API contract).

## R7 — Errors handled in the page

**Decision**: `getPublicServices()` returns `"unavailable"` on network errors, non-2xx answers or a body that is
not the expected shape; `PriceSection` renders an alert ("Não foi possível carregar os preços agora."), a
"Tentar de novo" link to the same path, and the WhatsApp link. No `error.tsx`.

**Rationale**: The static flyer copy around the prices stays visible; a plain link works without JavaScript
and with the keyboard (FR-019, SC-006). Unexpected shapes are treated as a failure rather than rendering a
partial grid.

## R8 — Flyer copy is static

**Decision**: Each group page holds its flyer's fixed copy (FR-016) as JSX. It names no price, no amount and no
service; headings that name a service ("Banho", "Pacotes de Banho") come from the API names.

**Rationale**: The API holds no such copy (API 046 keeps only name and description per service).

## R9 — Look

**Decision**: Reuse `globals.css` tokens (cream, teal, copper; Montserrat display, Lato body). Headings in
Montserrat 800 uppercase with tight tracking stand in for the flyers' condensed face; decorative paws are an
inline SVG background at low opacity. Section icons are inline SVGs added to `icons.tsx`, `aria-hidden`.

**Rationale**: The brand tokens were sampled from the same logo; no new font dependency.

**Alternatives considered**: `@fontsource/oswald` for the condensed headings — closer to the flyers; can be
added later if the owner asks (SC-007 is judged by the owner).

## R10 — Logo

**Decision**: The flyer logo is served from `public/logo-entre-patas.png` once the business supplies it (the
repository has no `public/` folder yet). Until then the header shows the `PawIcon` mark and the name, as on
the home page.

**Rationale**: The logo cannot be redrawn faithfully from a photo of a flyer.
