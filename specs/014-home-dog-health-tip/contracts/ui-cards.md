# UI Contract: Health Tip Card and Daily-Log Example Card

## HealthTipCard — public home (`/`), hero, right of the hero text

- Audience: everyone (signed out or in); no sign-in needed to read (FR-004).
- Element: `<article aria-labelledby="dica-saude">`.
- Shows, in order:
  1. Paw icon (decorative, `aria-hidden`) and heading `<h2 id="dica-saude">Dicas para saúde do seu cão</h2>`.
  2. Tip title (`<h3>`): `healthTip.title`.
  3. Tip text (`<p>`): `healthTip.text`.
  4. Small note: "Em caso de dúvida, consulte o veterinário."
- No links, buttons or inputs.
- Layout: same box as the former Thor card (max 440 px, wraps under the text on narrow screens); no horizontal
  scroll at 360 px.

The home page MUST NOT contain "O dia do Thor" or any day-example entry (FR-001).

## DayExampleCard — tutor area (`/app`), primary column, after the booking note

- Audience: signed-in tutors only; `/app` is already protected (proxy matcher + `requireRole("CLIENT")`) (FR-007).
- Wrapping section: `<section aria-labelledby="acompanhamento">` with eyebrow "Acompanhamento", heading
  `<h2 id="acompanhamento">Assim você acompanha o dia do seu cão</h2>`, an "Exemplo" badge and a line
  "Um exemplo do que você verá durante a hospedagem do seu cão." (FR-006)
- Card (`<figure aria-label="Exemplo do acompanhamento diário no app">`), unchanged from the home page (FR-005):
  avatar "T", "O dia do Thor", "Hospedagem · Hoje", "Ao vivo" badge, the four entries as an ordered list with
  `<time>`, and the team note "Equipe: “Ele está ótimo, mandamos fotos!”" as `<figcaption>`.
- Style: tutor-area border instead of the hero shadow.
- No links, buttons or inputs.
- The rest of `/app` (services, booking note, "Minhas reservas" with its loading/empty/error states, WhatsApp and
  Preços links) is unchanged (FR-009).
