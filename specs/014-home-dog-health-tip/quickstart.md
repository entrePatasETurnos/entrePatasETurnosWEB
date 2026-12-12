# Quickstart: validate the health tip and the moved daily-log example

## Prerequisites

- `npm install`; `.env.local` pointing at a running entrePatasETurnosAPI (for `/app`).
- A tutor account for each sign-in method (Google and username/password).

## Automated checks

```bash
npm run lint && npm run typecheck && npm test
npm run build   # `/` must still be listed as static (○)
```

`tests/unit/home-cards.test.ts` must pass: tip title and text match FR-003; the landing page has the tip and no
"O dia do Thor"; the example card has "O dia do Thor", the four entries and the "Exemplo" label.

## Manual scenarios (`npm run dev`)

1. Signed out, open `/`: the hero shows "Dicas para saúde do seu cão" with the tip; "O dia do Thor" appears
   nowhere on the page.
2. Same page at 360 px wide: the tip card sits under the hero text, fully readable, no horizontal scroll.
3. Sign in as a tutor, land on `/app`: under the services and the booking note, the "Acompanhamento" section
   shows the "Exemplo" label and the Thor card with 07:30, 09:30, 13:00, 20:00 and the team note.
4. `/app` at 360 px: the section stacks without overlap and without horizontal scroll.
5. On `/app`, "Minhas reservas", the WhatsApp and Preços links behave as before (including the empty state for a
   tutor with no bookings).
6. Repeat 3 with the other sign-in method; sign out and open `/app`: redirected to `/entrar`, the Thor card is
   not shown.
7. Keyboard only on `/` and `/app`: Tab order is unchanged; neither card adds a focus stop.
