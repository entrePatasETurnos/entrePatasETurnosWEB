# Feature Specification: Dog Health Tip on the Public Home, Daily-Log Example in the Tutor Area

**Feature Branch**: `014-home-dog-health-tip`

**Created**: 2026-12-12

**Status**: Draft

**Input**: User description: "Remove the card on home, not logged area: O dia do Thor, put this on logged area. Change on not logged area to a \"Dicas para saúde do seu cão\", generte a good tip for the dog"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visitor sees a dog health tip on the public home (Priority: P1)

A visitor who is not signed in opens the public home page. Where the "O dia do Thor" daily-log example used to be, next to the hero text, they now see a card titled "Dicas para saúde do seu cão" with one practical, trustworthy health tip. The visitor gets something useful right away, and the business comes across as caring and knowledgeable about dogs.

**Why this priority**: It is the visible change most people will see: the public home is the first page every visitor reaches.

**Independent Test**: Open the home page while signed out and confirm the tip card is shown in the hero area and the "O dia do Thor" card is not shown anywhere on the page.

**Acceptance Scenarios**:

1. **Given** a signed-out visitor, **When** they open the home page, **Then** a card headed "Dicas para saúde do seu cão" is shown in the hero area with the tip's title and text.
2. **Given** a signed-out visitor, **When** they open the home page, **Then** no "O dia do Thor" card, nor any part of its daily-log example, appears on the page.
3. **Given** a visitor on a phone, **When** they open the home page, **Then** the tip card is fully readable without horizontal scrolling.

---

### User Story 2 - Tutor sees the daily-log example in their area (Priority: P2)

A tutor signs in and lands on the tutor area. There they see the "O dia do Thor" card, the same illustration of the daily log that used to be on the public home, showing what following their dog's day looks like in the app.

**Why this priority**: It keeps the example that shows off the daily follow-up, now in front of the people who use the service, but it is secondary to the public home change.

**Independent Test**: Sign in as a tutor, open the tutor area and confirm the "O dia do Thor" card is shown with the same entries as before.

**Acceptance Scenarios**:

1. **Given** a signed-in tutor, **When** they open the tutor area, **Then** the "O dia do Thor" card is shown with its entries (07:30, 09:30, 13:00, 20:00) and the team's note.
2. **Given** a signed-in tutor, **When** they view the card, **Then** it is clearly identified as an example, so it is not mistaken for their own dog's real data.
3. **Given** a signed-in tutor, **When** the tutor area shows the card, **Then** the existing content of the tutor area (services, "Minhas reservas", contact and prices links) is still present and works as before.

---

### Edge Cases

- A tutor whose dog is not named Thor sees the card: it must read as an illustration ("Exemplo"), not as a report about their dog.
- A signed-out visitor who opens the tutor area address is sent to sign in, as today; the example card is never shown to them.
- The tutor area's bookings fail to load or are empty: the example card is still shown, and the bookings section keeps its existing loading, empty and error handling.
- Narrow screens: both the tip card and the example card stack without overlapping other content.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The public home page MUST no longer show the "O dia do Thor" card.
- **FR-002**: The public home page MUST show, in the place of that card, a card headed "Dicas para saúde do seu cão" containing one dog health tip with a short title and body text.
- **FR-003**: The tip MUST be the following text, in Portuguese:
  - **Title**: "Água fresca e passeios nas horas frescas"
  - **Text**: "Na seca de Brasília, deixe sempre água limpa e fresca à vontade e troque ao longo do dia. Prefira passear antes das 10h ou depois das 17h: se o asfalto estiver quente demais para encostar o dorso da mão por 7 segundos, está quente demais para as patas do seu cão. Língua muito vermelha, ofegância intensa ou apatia são sinais para procurar o veterinário."
- **FR-004**: The tip card MUST be purely informative: it MUST NOT require sign-in or any action from the visitor to be read.
- **FR-005**: The tutor area MUST show the "O dia do Thor" card with the same content it had on the public home: the dog's name and initial, "Hospedagem · Hoje", the "Ao vivo" badge, the four timed entries and the team's note.
- **FR-006**: The "O dia do Thor" card in the tutor area MUST be labelled as an example of the daily follow-up (for example with the word "Exemplo"), so tutors do not take it for their own dog's data.
- **FR-007**: The "O dia do Thor" card MUST be visible only to signed-in tutors; it MUST NOT appear on any page reachable while signed out.
- **FR-008**: Both cards MUST be readable on desktop and mobile browsers, and neither MUST contain interactive elements that cannot be reached by keyboard.
- **FR-009**: Moving the card MUST NOT change any other content or behaviour of the public home or the tutor area.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of signed-out visits to the home page show the health tip card and 0% show the "O dia do Thor" card.
- **SC-002**: 100% of signed-in tutor visits to the tutor area show the "O dia do Thor" card labelled as an example.
- **SC-003**: A visitor can read the whole tip in under 30 seconds, and it fits on a phone screen without horizontal scrolling.
- **SC-004**: The public home page loads as fast as it does today (no extra wait introduced by the tip).

## Assumptions

- "Logged area" means the tutor area (the page tutors land on after signing in), not the administrator area.
- The "O dia do Thor" card stays an illustration with fixed content, as it was on the home page; showing a tutor's real daily log is out of scope, since that data is not available to the web app yet.
- One fixed tip is enough for this feature; rotating tips, a list of tips or tips managed by the team are out of scope.
- The tip is general care guidance, not veterinary advice, and is worded to send the tutor to a veterinarian when warning signs appear.
- The tip refers to Brasília's dry season because the business is in Vicente Pires, Brasília.
- The tip card reuses the look of the hero area so the page keeps its current layout.
