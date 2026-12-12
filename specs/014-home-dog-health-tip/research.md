# Research: Dog Health Tip on the Public Home, Daily-Log Example in the Tutor Area

No NEEDS CLARIFICATION items were left in the Technical Context. The decisions below record the design choices.

## R1. Where the tip and the example live in the code

- **Decision**: Two Server Components in `src/components/` (`HealthTipCard`, `DayExampleCard`) sharing one CSS
  module; their content in `src/lib/health-tip.ts`.
- **Rationale**: The Thor card is used by a page other than the one that defines it today, so it has to leave
  `src/app/page.tsx`. Keeping the content as data lets tests check the exact tip text (FR-003) without matching
  markup.
- **Alternatives considered**: Copy the figure into `/app/page.tsx` (two copies of the same markup and CSS drift
  apart); a CMS or API-served tip (out of scope: one fixed tip, see spec Assumptions).

## R2. Placement in the tutor area

- **Decision**: In the primary column, after the "O agendamento online está chegando" note, as a section with the
  eyebrow "Acompanhamento", heading "Assim você acompanha o dia do seu cão" and the card below it.
- **Rationale**: The primary column talks about what the service does; the aside is for the tutor's own data
  (bookings) and contact links, where an example could be confused with real data (FR-006).
- **Alternatives considered**: Top of the aside (next to "Minhas reservas", invites confusion with real
  bookings); above the services (pushes the main task, booking, down).

## R3. Labelling the example (FR-006)

- **Decision**: Put an "Exemplo" badge and a short caption in the section header above the card, and keep the
  figure's `aria-label` "Exemplo do acompanhamento diário no app". FR-005 requires the "Ao vivo" badge to stay, so
  it remains inside the card as part of the illustration.
- **Rationale**: Keeps the illustration identical (FR-005) while making it unmistakable as an example.
- **Alternatives considered**: Removing "Ao vivo" (contradicts FR-005).

## R4. Visual treatment

- **Decision**: The tip card reuses the Thor card's hero look (cream panel, large radius, shadow, same size) with
  a paw icon, a heading "Dicas para saúde do seu cão", the tip title and text, and a small line "Em caso de
  dúvida, consulte o veterinário." In the tutor area the example card takes a `className` that swaps the heavy
  hero shadow for the area's subtle border.
- **Rationale**: The hero layout stays as it is (spec Assumption); the tutor area keeps its lighter style.

## R5. Testing static pages

- **Decision**: Unit tests render the components with `renderToStaticMarkup`; the landing page test mocks
  `next/link` as a plain `<a>` and asserts the tip is present and "O dia do Thor" is absent. Static generation of
  `/` is checked in the `npm run build` output.
- **Rationale**: The project has no browser test runner; this covers FR-001–FR-003 and FR-005–FR-006 cheaply.
