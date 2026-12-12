# Implementation Plan: Dog Health Tip on the Public Home, Daily-Log Example in the Tutor Area

**Branch**: `014-home-dog-health-tip` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/014-home-dog-health-tip/spec.md`

## Summary

Move the "O dia do Thor" daily-log illustration out of the public home's hero (`src/app/page.tsx`) into a
shared Server Component, `src/components/DayExampleCard.tsx`, and render it in the tutor area (`/app`, primary
column, under the services) with an "Exemplo" label. In the home hero, render a new static
`HealthTipCard` ("Dicas para saúde do seu cão") with the tip from FR-003, kept as data in
`src/lib/health-tip.ts`. Everything is static content: no API calls, no new routes, no new dependencies. The home
page stays fully prerendered.

## Technical Context

**Language/Version**: TypeScript 5, Node ≥ 22

**Primary Dependencies**: Next.js 16.4.5 (App Router, Server Components), React 19.3; no new dependencies

**Storage**: N/A (fixed content in the source)

**Testing**: Vitest 5 unit tests in `tests/unit/` (node environment) rendering the components with
`react-dom/server`'s `renderToStaticMarkup`, `next/link` mocked as a plain anchor where a page is rendered;
`npm run lint`, `npm run typecheck`, `npm run build`

**Target Platform**: Node standalone server (Kubernetes behind NGINX); desktop and mobile browsers

**Project Type**: Web application (backend-for-frontend over entrePatasETurnosAPI)

**Performance Goals**: Home stays a static, prerendered page (SC-004): the build output must still mark `/` as
static (○)

**Constraints**: Portuguese copy; no horizontal scroll at 360 px; no interactive elements added; the Thor card
only under `/app` (already behind the proxy matcher and `requireRole("CLIENT")`)

**Scale/Scope**: 2 new components + 1 CSS module, 1 content module, 2 pages edited, 1 CSS module trimmed,
1 unit test file

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Applies | How compliance is verified |
|---|---|---|
| I. Next.js and React, responsive and keyboard-usable | Yes | Both cards are Server Components with no interactive elements, so nothing needs keyboard handling; the tip uses `<article>` + heading, the example stays a `<figure>`. Layout uses the existing flex-wrap columns; quickstart steps 2 and 4 check 360 px without horizontal scroll. |
| II. entrePatasETurnosAPI as the backend | No (content is static; no API data added) | Not applicable: the feature adds no API call. The tutor area's existing `MyBookings` loading/empty/error states are untouched (quickstart step 5). |
| III. Two sign-in methods, one set of access rules | Yes (FR-007: example only for signed-in tutors) | The card renders only inside `src/app/app/page.tsx`, which is under the `/app/:path*` proxy matcher and `requireRole("CLIENT")`; no access rule is changed. The existing `tests/unit/proxy.test.ts` keeps covering signed-out access to `/app`. Quickstart step 6 checks both a Google and a password tutor, and a signed-out visit to `/app`. |
| IV. Plans document compliance verification | Yes | This table. |

**Gate result (pre-research)**: PASS. **Post-design re-check**: PASS — no new route, no API call, no change to
access rules; `/` remains static.

## Project Structure

### Documentation (this feature)

```text
specs/014-home-dog-health-tip/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output (static content shapes)
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── ui-cards.md      # What each card shows, where, and to whom
├── checklists/requirements.md
└── tasks.md             # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── lib/
│   └── health-tip.ts               # NEW: the tip (title, text) and the day example entries
├── components/
│   ├── DayExampleCard.tsx          # NEW: "O dia do Thor" figure, moved from src/app/page.tsx; "Exemplo" label
│   ├── HealthTipCard.tsx           # NEW: "Dicas para saúde do seu cão" card
│   └── cards.module.css            # NEW: .day* rules moved from landing.module.css + .tip* rules
└── app/
    ├── page.tsx                    # UPDATE: hero renders <HealthTipCard />; dayExample and the figure removed
    ├── landing.module.css          # UPDATE: .dayCard … .dayNote rules removed (moved)
    └── app/
        ├── page.tsx                # UPDATE: primary column gets a "Acompanhamento" section with <DayExampleCard />
        └── tutor.module.css        # UPDATE: spacing for the new section, if needed

tests/unit/
└── home-cards.test.ts              # NEW: tip text rendered; Thor card has "Exemplo"; LandingPage has the tip and no Thor
```

**Structure Decision**: Single Next.js app as in previous features. Shared presentational components go in
`src/components/` (like `AppHeader`); fixed content goes in `src/lib/` so tests can import it without rendering.

## Complexity Tracking

No constitution violations.
