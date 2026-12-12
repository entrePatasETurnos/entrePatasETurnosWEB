---

description: "Task list for the dog health tip on the public home and the daily-log example in the tutor area"
---

# Tasks: Dog Health Tip on the Public Home, Daily-Log Example in the Tutor Area

**Input**: Design documents from `/specs/014-home-dog-health-tip/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui-cards.md, quickstart.md

**Tests**: Included. The plan names `tests/unit/home-cards.test.ts` (research R5) as the check for FR-001–FR-003 and
FR-005–FR-006.

**Organization**: Tasks are grouped by user story so each story can be implemented and tested on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: The user story the task belongs to (US1, US2)

---

## Phase 1: Setup

**Purpose**: Branch for the feature

- [X] T001 Create and switch to branch `014-home-dog-health-tip` from the current `HEAD` (repository root)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared content module and the shared CSS module both cards use

- [X] T002 Create `src/lib/health-tip.ts` exporting `healthTip: { title: string; text: string }` with the exact FR-003 title "Água fresca e passeios nas horas frescas" and text (see spec.md FR-003 and data-model.md), and `dayExample: { dogName: "Thor"; subtitle: "Hospedagem · Hoje"; entries: { time: string; text: string }[]; teamNote: "Ele está ótimo, mandamos fotos!" }` with the four entries currently in `dayExample` in `src/app/page.tsx` (07:30, 09:30, 13:00, 20:00); add a short doc comment saying the day example is an illustration, not real data
- [X] T003 [P] Create `src/components/cards.module.css` by moving the rules `.dayCard`, `.dayHead`, `.dayAvatar`, `.dayWho`, `.dayWho strong`, `.liveBadge`, `.dayList`, `.dayList li`, `.dayList li:last-child`, `.dayList time`, `.dayNote`, `.dayNote svg` verbatim from `src/app/landing.module.css` (the "Daily log illustration" block); do not delete them from `landing.module.css` yet (T008 does)

**Checkpoint**: Content and styles available to both stories

---

## Phase 3: User Story 1 - Visitor sees a dog health tip on the public home (Priority: P1) 🎯 MVP

**Goal**: The home hero shows "Dicas para saúde do seu cão" with the FR-003 tip; "O dia do Thor" is gone from the home page.

**Independent Test**: Signed out, open `/`: the tip card is in the hero; "O dia do Thor" appears nowhere; at 360 px there is no horizontal scroll.

### Tests for User Story 1

- [X] T004 [P] [US1] In `tests/unit/home-cards.test.ts`, add tests using `renderToStaticMarkup` from `react-dom/server` and `React.createElement` (the file is `.ts`, no JSX): (a) `healthTip.title`/`healthTip.text` equal the FR-003 strings exactly; (b) `HealthTipCard` markup contains "Dicas para saúde do seu cão", the title, the text and "Em caso de dúvida, consulte o veterinário."; (c) rendering the default export of `src/app/page.tsx` with `vi.mock("next/link", () => ({ default: ({ href, children, ...rest }) => React.createElement("a", { href, ...rest }, children) }))` contains "Dicas para saúde do seu cão" and does NOT contain "O dia do Thor" nor "Chegou animado"

### Implementation for User Story 1

- [X] T005 [P] [US1] Add `.tipCard` (same box as `.dayCard`: `flex: 1 1 360px; min-width: 0; max-width: 440px; margin: 0 auto; padding: 24px; border-radius: var(--radius-xl); background: var(--cream-50); color: var(--text-body); box-shadow: 0 18px 48px rgba(0,0,0,0.25); display: flex; flex-direction: column; gap: 16px`), `.tipHead` (row with icon in a `--teal-100`/`--teal-700` 44 px circle like `.dayAvatar`, heading in `--font-display`, `--teal-900`, 16 px), `.tipTitle` (`--font-display`, 700, 18 px, `--teal-900`), `.tipText` (15 px, line-height 1.6) and `.tipNote` (styled like `.dayNote`) to `src/components/cards.module.css`
- [X] T006 [US1] Create Server Component `src/components/HealthTipCard.tsx` per contracts/ui-cards.md: `<article aria-labelledby="dica-saude" className={styles.tipCard}>` with a decorative `PawIcon` (from `@/components/icons`, wrapper `aria-hidden="true"`), `<h2 id="dica-saude">Dicas para saúde do seu cão</h2>`, `<h3>{healthTip.title}</h3>`, `<p>{healthTip.text}</p>` and `<p className={styles.tipNote}>Em caso de dúvida, consulte o veterinário.</p>`; no links or buttons
- [X] T007 [US1] In `src/app/page.tsx`, remove the `dayExample` constant and the whole `<figure className={styles.dayCard}>…</figure>`, render `<HealthTipCard />` in its place inside `.heroInner`, and drop imports that become unused (keep `ChatIcon`, still used by the WhatsApp button)
- [X] T008 [US1] Delete the "Daily log illustration" block (`.dayCard` … `.dayNote svg`) from `src/app/landing.module.css`, now living in `src/components/cards.module.css`

**Checkpoint**: US1 works on its own: `npm test -- home-cards` passes for (a)–(c); `/` shows the tip

---

## Phase 4: User Story 2 - Tutor sees the daily-log example in their area (Priority: P2)

**Goal**: `/app` shows the "O dia do Thor" card, unchanged, in an "Acompanhamento" section labelled "Exemplo".

**Independent Test**: Sign in as a tutor, open `/app`: the section and the card with 07:30, 09:30, 13:00, 20:00 and the team note are under the services; "Minhas reservas" and the links still work.

### Tests for User Story 2

- [X] T009 [P] [US2] In `tests/unit/home-cards.test.ts`, add a test rendering `DayExampleCard` with `renderToStaticMarkup`: markup contains "O dia do Thor", "Hospedagem · Hoje", "Ao vivo", the four times and texts, "Ele está ótimo, mandamos fotos!" and `aria-label="Exemplo do acompanhamento diário no app"`

### Implementation for User Story 2

- [X] T010 [P] [US2] Add a `.dayCardFlat` modifier to `src/components/cards.module.css` that replaces the hero shadow with the tutor-area style (`box-shadow: none; border: 1px solid var(--border-subtle); background: var(--white); max-width: none; margin: 0`)
- [X] T011 [US2] Create Server Component `src/components/DayExampleCard.tsx` taking an optional `className`, rendering the figure moved from `src/app/page.tsx` (avatar with `dayExample.dogName[0]`, `<strong>O dia do {dogName}</strong>`, subtitle, "Ao vivo" badge, `<ol>` of entries with `<time>` keyed by `time`, `<figcaption>` with `ChatIcon` and `Equipe: “{teamNote}”`), `aria-label="Exemplo do acompanhamento diário no app"`, classes from `src/components/cards.module.css` and `className` appended to `.dayCard`
- [X] T012 [US2] In `src/app/app/page.tsx`, after the `<p className={styles.soon}>` paragraph inside `.primary`, add `<section aria-labelledby="acompanhamento" className={styles.example}>` containing a header with `<span className="eyebrow">Acompanhamento</span>`, `<h2 id="acompanhamento">Assim você acompanha o dia do seu cão</h2>`, a badge `<span className={`${styles.badge} ${styles.pending}`}>Exemplo</span>` and `<p className={styles.muted}>Um exemplo do que você verá durante a hospedagem do seu cão.</p>`, then `<DayExampleCard className={cardStyles.dayCardFlat} />` (import `cardStyles` from `@/components/cards.module.css`); leave everything else in the page untouched
- [X] T013 [US2] Add `.example` (`display: flex; flex-direction: column; gap: 12px`) and `.exampleHead` (row, `align-items: center`, `gap: 10px`, `flex-wrap: wrap`) to `src/app/app/tutor.module.css`, and apply `.exampleHead` to the section header in `src/app/app/page.tsx`; check `.badge`/`.pending` exist there and reuse them

**Checkpoint**: Both stories work independently; `npm test -- home-cards` passes

---

## Phase 5: Polish & Cross-Cutting Concerns

- [X] T014 Run `npm run lint`, `npm run typecheck` and `npm test`; fix any failure
- [X] T015 Run `npm run build` and confirm `/` is still listed as static (○) (SC-004)
- [ ] T016 Walk through manual scenarios 1–7 in `specs/014-home-dog-health-tip/quickstart.md` (360 px, keyboard only, Google and password tutors, signed-out `/app`) and note the result in the PR description — partly done: `/` checked on the built server (tip shown, no Thor) and signed-out `/app` → `/entrar`; signed-in tutor views, 360 px and keyboard checks still to do by hand

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none
- **Foundational (Phase 2)**: after T001; blocks both stories
- **US1 (Phase 3)** and **US2 (Phase 4)**: after Phase 2; independent of each other, except that both edit `src/components/cards.module.css` (T005, T010) and `tests/unit/home-cards.test.ts` (T004, T009), so do those edits one after the other if working in parallel
- **Polish (Phase 5)**: after the stories you ship

### Within Each Story

- Tests first (T004, T009) and expected to fail until the components exist
- CSS → component → page edit
- T008 only after T007 (the home page must stop using `.dayCard` first)

### Parallel Opportunities

- T002 and T003 (different files)
- In US1: T004 and T005
- In US2: T009 and T010
- US1 and US2 as a whole, by different people, serialising only the shared-file edits noted above

## Parallel Example: User Story 1

```text
Task: "T004 [US1] tests (a)–(c) in tests/unit/home-cards.test.ts"
Task: "T005 [US1] .tip* rules in src/components/cards.module.css"
```

## Parallel Example: User Story 2

```text
Task: "T009 [US2] DayExampleCard test in tests/unit/home-cards.test.ts"
Task: "T010 [US2] .dayCardFlat in src/components/cards.module.css"
```

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1 + Phase 2
2. Phase 3 (US1): the public home shows the tip and no longer shows Thor
3. Validate with T004 and quickstart steps 1–2. Note that shipping US1 alone removes the Thor card from the site until US2 lands.

### Incremental Delivery

1. Setup + Foundational
2. US1 → validate
3. US2 → validate (the Thor card reappears in `/app`)
4. Polish → open the PR
