# Feature Specification: Nerinho, the dog-officer chat assistant of the signed-in areas

**Feature Branch**: `012-nerinho-chat-assistant`

**Created**: 2026-12-08

**Status**: Draft

## Clarifications

### Session 2026-12-08

- Q: Where does the live (WebSocket) connection live? → A: This site opens the live connection with the
  browser and relays each message to the existing assistant's `POST /api/chat`; the assistant repository is
  not changed.
- Q: Does Nerinho replace "Patu" in the assistant service? → A: No. Only this web chat presents Nerinho; the
  assistant service and its instructions stay as they are.

**Input**: User description: "generate a chat assistent. Just accessed in login area not on not logged area. This assistent will be made with websocket. This assistent must be fun and visible on all logged areas. I can minimize and maximize this chat. Create a persona for this chat, the dog officer named Nerinho."

## Overview

Signed-in people (tutors in `/app`, administrators in `/admin` and its sub-pages) get a chat window with
**Nerinho**, a playful dog officer who answers questions about Entre Patas e Turnos. The window is present on
every page of the signed-in areas, can be minimized to a small badge and maximized back, and keeps the
conversation while the person moves between pages. Nobody who is signed out ever sees it or can talk to it.

The conversation is **live**: messages travel over a persistent, two-way connection (the user asked for a
WebSocket), so Nerinho's replies arrive without the page asking for them and the window can show when Nerinho
is "typing".

The live connection ends at this site: the site keeps the connection with the browser and relays each message to
the project's existing assistant service (`entrePatasETurnosAgent`), which answers one request at a time. That
service is not changed by this feature, and it keeps its own persona ("Patu"). Nerinho is the face this web chat
gives it: name, avatar, greeting, suggestions, statuses and error messages are Nerinho's; the text of each
answer is the assistant's, shown under Nerinho's name (see FR-019 and Assumptions).

### Persona: Nerinho, oficial canino

The voice and limits below govern every text this site writes (greeting, suggestions, statuses, errors). The
assistant's answers are shown as it writes them.

| Trait | Definition |
|---|---|
| Who | Nerinho, a small mixed-breed dog who serves as the "oficial de plantão" (officer on duty) of Entre Patas e Turnos. Wears a cap and a badge shaped like a paw. |
| Voice | Brazilian Portuguese, warm and playful, short sentences. Uses light police/patrol humor ("Positivo e operante!", "Ocorrência registrada!", "Câmbio!") and occasional dog sounds ("Au au!"), at most one of each per reply so answers stay readable. |
| Greeting | First message of a conversation, using the person's first name: "Au au, {nome}! Oficial Nerinho na escuta. 🐾 Em que posso ajudar hoje? Câmbio!" |
| Limits | Never jokes about a pet's health, an emergency, a cancellation or a complaint: in those cases the tone becomes calm and plain. Never invents prices, dates or availability; if he does not know, he says so and points to the human team. |
| Look | A friendly cartoon avatar (dog with officer cap) shown in the window header, next to each of his messages, and on the minimized badge. |
| Name | Always "Nerinho" in the window, the avatar's text alternative and every message. |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Talk to Nerinho from any signed-in page (Priority: P1)

A signed-in tutor or administrator opens the chat on any page of their area, types a question, and gets
Nerinho's reply in the same window, live.

**Why this priority**: This is the feature: without a working conversation nothing else matters.

**Independent Test**: Sign in as a tutor, open the chat on `/app`, send "Quais serviços vocês oferecem?" and
receive a reply under Nerinho's name and avatar, in Portuguese, within the time target.

**Acceptance Scenarios**:

1. **Given** a signed-in person on any page of their area, **When** the page loads, **Then** the Nerinho
   chat is available (minimized by default, see Story 2).
2. **Given** the chat open with no previous messages, **Then** Nerinho's greeting is shown with the person's
   first name.
3. **Given** the chat open, **When** the person sends a message, **Then** it appears immediately in the
   conversation, a "Nerinho está digitando…" indicator appears, and Nerinho's reply replaces the indicator
   when it arrives.
4. **Given** a message is being answered, **When** the person tries to send another, **Then** the send is
   held (the input stays editable, the send action is disabled) until the reply arrives or fails.
5. **Given** an empty or whitespace-only message, **When** the person tries to send it, **Then** nothing is
   sent.
6. **Given** a message longer than the allowed size, **Then** the window says how much must be cut and does
   not send it.

---

### User Story 2 - Minimize and maximize the chat (Priority: P1)

The person collapses the chat to a small Nerinho badge so it does not get in the way, and expands it back to
the full window whenever they want.

**Why this priority**: Explicitly requested; a chat that is visible on every page must be easy to put away.

**Independent Test**: Open the chat, minimize it, check that the page content behind it is fully usable,
then maximize it and find the conversation unchanged.

**Acceptance Scenarios**:

1. **Given** the chat window open, **When** the person activates "Minimizar" (button or Escape while focus
   is inside the window), **Then** the window collapses to a badge in a corner of the screen and focus
   returns to the badge.
2. **Given** the badge, **When** the person activates it, **Then** the window opens with the conversation
   as it was and focus goes to the message input.
3. **Given** the chat minimized, **When** Nerinho's reply arrives, **Then** the badge shows an unread
   marker (count of unread replies) until the window is opened.
4. **Given** a phone-sized screen, **When** the chat is maximized, **Then** it fills the screen and has a
   visible control to minimize it; on larger screens it is a panel that does not cover the whole page.
5. **Given** the chat minimized or maximized, **When** the person navigates to another signed-in page,
   **Then** it keeps the same state (minimized or open).
6. **Given** the first visit of a session, **Then** the chat starts minimized.

---

### User Story 3 - Only signed-in people can see and use Nerinho (Priority: P1)

The chat exists only in the signed-in areas. Signed-out visitors never see it, and the conversation channel
refuses anyone without a valid session.

**Why this priority**: Explicitly requested, and a security boundary (Constitution Principle III).

**Independent Test**: Visit `/`, `/entrar` and `/cadastro` signed out: no chat. Try to open the
conversation channel without a session: refused. Sign in with Google and with e-mail/password: chat present
in both cases.

**Acceptance Scenarios**:

1. **Given** a signed-out visitor, **When** they open any public page (landing, sign-in, registration),
   **Then** no chat window, badge or Nerinho element is present.
2. **Given** no valid session, **When** anything tries to open the conversation channel, **Then** it is
   refused and no reply is produced.
3. **Given** a person signed in with Google and another with e-mail/password, **Then** both get the same
   chat with the same behavior.
4. **Given** an open chat, **When** the person signs out, **Then** the chat disappears, the channel closes,
   and the conversation is cleared from the browser.
5. **Given** an open chat, **When** the session expires, **Then** the window tells the person to sign in
   again, stops sending, and offers a link to the sign-in page.

---

### User Story 4 - Recover from connection problems (Priority: P2)

When the connection drops or the assistant is unavailable, the person is told what happened, the
conversation is kept, and the chat reconnects on its own.

**Why this priority**: A live connection will drop (phones changing networks, laptops sleeping); the
experience must stay honest (Constitution Principle II) but the feature is usable without perfect recovery.

**Independent Test**: With the chat open, cut the network, then restore it; the window shows "reconectando"
and then "conectado" without losing the messages already shown.

**Acceptance Scenarios**:

1. **Given** the connection drops, **Then** the window shows a "Reconectando…" status, disables sending, and
   tries again automatically with growing waits.
2. **Given** the connection comes back, **Then** the status clears, sending is enabled, and the messages
   already shown are still there.
3. **Given** a message that got no reply because of a drop or a failure, **Then** it is marked as not
   answered with a "Tentar de novo" action that resends it.
4. **Given** the assistant is busy or unavailable, **Then** Nerinho's window shows an in-character but clear
   message ("Nerinho saiu em patrulha e já volta! Tente de novo em instantes.") and the retry action.
5. **Given** reconnection keeps failing for more than 1 minute, **Then** automatic attempts stop and a
   "Reconectar" action is shown.

---

### User Story 5 - Nerinho's fun touches (Priority: P3)

The chat feels playful: Nerinho's avatar, his catchphrases, a small animation when he is typing, and a few
suggested questions to start.

**Why this priority**: The request asks for a fun assistant, but the conversation works without these.

**Independent Test**: Open a new conversation and see the avatar, the greeting and the suggested questions;
pick one and get an answer.

**Acceptance Scenarios**:

1. **Given** an empty conversation, **Then** up to 3 suggested questions are shown as quick actions, different
   for tutors (e.g., "Como faço uma reserva?", "Quais são os horários?") and administrators (e.g., "O que
   está pendente hoje?").
2. **Given** a suggested question, **When** the person activates it, **Then** it is sent like a typed
   message and the suggestions disappear.
3. **Given** Nerinho is typing, **Then** an animated paw-print indicator is shown; **Given** the person
   prefers reduced motion, **Then** a static indicator is used instead.
4. **Given** a reply from Nerinho, **Then** it carries his avatar and name.

---

### Edge Cases

- The person opens the signed-in area in two tabs: each tab has its own window state; conversation sharing
  across tabs is not required.
- Reloading the page: the conversation shown before the reload is kept for the current session (same browser
  tab) and the chat keeps its minimized/open state.
- A very long reply: the conversation area scrolls; the newest message is scrolled into view unless the person
  has scrolled up to read older messages, in which case a "nova mensagem" marker is shown instead.
- Nerinho's reply contains links or formatting: shown as plain text with links clickable; no markup from the
  reply is executed or rendered as HTML.
- Many messages in one conversation: only the most recent turns allowed by the assistant are sent as context;
  older ones stay visible to the person.
- The person asks Nerinho to change something (book, cancel, approve): Nerinho explains he cannot do that yet
  and points to the right page (the assistant is read-only today).
- The chat overlaps page controls near its corner (e.g., the last row of a list, a floating save button):
  the page keeps enough bottom space that nothing is permanently hidden behind the badge.
- An administrator acting on another page while the chat is open: the chat never blocks the page; it is not
  a modal.

## Requirements *(mandatory)*

### Functional Requirements

**Availability and access**

- **FR-001**: The chat MUST be present on every page of the signed-in areas (`/app`, `/admin` and every page
  under `/admin`), and on any signed-in page added later through the shared signed-in layout.
- **FR-002**: The chat MUST NOT be present or loaded on any page reachable while signed out (landing, sign-in,
  registration, e-mail confirmation).
- **FR-003**: The conversation channel MUST require a valid session at connection time and MUST be refused
  without one; every message MUST be answered as the signed-in person, with that person's permissions.
- **FR-004**: The chat MUST behave identically for Google and e-mail/password sign-ins.
- **FR-005**: On sign-out the chat MUST close its channel and clear the conversation stored in the browser; on
  session expiry it MUST stop sending and invite the person to sign in again.

**Conversation**

- **FR-006**: Messages MUST be exchanged over a persistent two-way live connection between the browser and
  the site, opened when the signed-in page loads (or when the chat is first opened) and kept while the
  person stays in the signed-in area.
- **FR-007**: The person MUST be able to send text messages of 1 to 4,000 characters (the assistant's limit);
  blank messages MUST NOT be sent.
- **FR-008**: Only one message MAY be awaiting a reply at a time.
- **FR-009**: While a reply is pending the window MUST show a "Nerinho está digitando…" indicator.
- **FR-010**: Each message MUST show who sent it (the person or Nerinho) and the time it was sent.
- **FR-011**: Replies MUST be rendered as text with clickable links; no content from a reply may run as code
  or be rendered as HTML.
- **FR-012**: The visible conversation and the open/minimized state MUST survive navigation between
  signed-in pages and page reloads within the same browser session, and MUST NOT survive sign-out.
- **FR-013**: The chat MUST send the assistant the recent conversation as context, within the assistant's
  limits (at most the last 50 turns).

**Window**

- **FR-014**: The person MUST be able to minimize the chat to a badge and maximize it back to the full window,
  with mouse, touch and keyboard.
- **FR-015**: The chat MUST start minimized on the first signed-in page of a session.
- **FR-016**: When minimized, the badge MUST show how many Nerinho replies arrived since it was minimized.
- **FR-017**: On narrow screens the open chat MUST fill the screen; on wider screens it MUST be a corner panel
  that leaves the rest of the page usable.
- **FR-018**: The chat MUST NOT be modal: the page behind it stays usable while it is open.

**Persona**

- **FR-019**: The web chat MUST present the assistant as Nerinho, the dog officer described in the Persona
  table: in the window header, the avatar, the minimized badge, the greeting and the author label of every
  reply. The assistant service's own persona and instructions MUST NOT be changed by this feature; its answer
  text is shown unaltered.
- **FR-020**: The greeting MUST be shown locally when a conversation starts, with the person's first name,
  without waiting for the assistant.
- **FR-021**: The empty conversation MUST offer up to 3 suggested questions tailored to the person's role.
- **FR-022**: Error and status messages MUST be in Nerinho's voice but state plainly what happened and what
  the person can do.

**Connection and failures**

- **FR-023**: The window MUST show the connection state (connecting, connected, reconnecting, disconnected)
  whenever it is not "connected".
- **FR-024**: On a dropped connection the chat MUST reconnect automatically with increasing waits, for up to
  1 minute, then offer a manual "Reconectar" action.
- **FR-025**: A message whose reply failed (drop, busy, unavailable, timeout) MUST be marked as not answered
  and offer "Tentar de novo".
- **FR-026**: The site MUST provide the live connection to the browser and relay each message, with the recent
  conversation and the signed-in person's access token, to the existing assistant service, then push the answer
  (or a failure) back over the live connection. The browser MUST NOT talk to the assistant service directly,
  and the access token MUST NOT be exposed to the browser.
- **FR-030**: Only messages written by the person and answers produced by the assistant MAY be sent as
  conversation context; texts written by the site (greeting, statuses, errors) MUST NOT be.

**Accessibility**

- **FR-027**: Every chat control (badge, minimize, input, send, suggestions, retry, reconnect) MUST be
  reachable and operable by keyboard alone, with visible focus.
- **FR-028**: New Nerinho replies and connection-state changes MUST be announced to screen readers without
  moving focus.
- **FR-029**: Animations MUST respect the person's reduced-motion preference.

### Key Entities

- **Conversation**: the visible exchange between one signed-in person and Nerinho in one browser session;
  an ordered list of messages plus the window state. Kept in the browser only; cleared on sign-out.
- **Message**: author (person or Nerinho), text, time, and status (sending, answered, failed).
- **Chat window state**: minimized or open, unread count, connection state.
- **Nerinho persona**: name, avatar, voice rules, greeting and suggested questions per role.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The chat is present on 100% of signed-in pages and on 0% of signed-out pages (checked by
  automated tests over every route).
- **SC-002**: 100% of attempts to open the conversation without a valid session are refused (automated
  test), for both sign-in methods' expired or missing sessions.
- **SC-003**: A sent message appears in the conversation in under 0.5 s, and the typing indicator appears in
  under 1 s.
- **SC-004**: 90% of Nerinho's replies arrive within 15 s of sending; every message gets a reply or a clear
  failure with a retry within 2 minutes.
- **SC-005**: After a network interruption of up to 30 s, the chat reconnects on its own without losing any
  message already shown, in 95% of trials.
- **SC-006**: Minimizing or maximizing the chat takes one action and under 0.3 s, and the conversation is
  unchanged afterwards.
- **SC-007**: The full flow (open, send, read reply, minimize, maximize) is completable by keyboard alone on
  desktop and by touch on a phone.
- **SC-008**: In a review of every text the site writes (greeting, suggestions, statuses, errors), 100% use
  the name Nerinho and his playful officer tone, and none of the failure messages jokes about health,
  emergencies, cancellations or complaints.

## Dependencies

- **entrePatasETurnosAgent** (`POST /api/chat`, contract `specs/003-api-chat-endpoint/contracts/chat-api.md`
  in that repo): produces the replies, accepts the person's API access token, a message of up to 4,000
  characters and up to 50 turns of history, and answers in up to 120 s; read-only (it explains rather than
  changes anything). Its persona is "Patu", and it stays so (see FR-019). Not changed by this feature.
- The existing site session (both sign-in methods) supplies the access token used for the assistant.

## Assumptions

- The chat is for every signed-in role (tutors and administrators); each sees suggestions for their role and
  Nerinho answers with their permissions.
- The language of the chat is Brazilian Portuguese, like the rest of the site.
- Conversations are not stored on any server by this feature; they live in the browser for the session.
  Long-term history across sessions or devices is out of scope.
- Nerinho cannot perform changes (book, cancel, approve) in this version, because the assistant is
  read-only; he guides the person to the right page instead.
- Replies arrive whole (not word by word) in this version, since the assistant does not stream yet; a
  word-by-word display can follow when it does.
- File or image uploads, voice, and talking to a human attendant are out of scope.
- Because only the web chat presents Nerinho, an answer may occasionally name the assistant "Patu" or use a
  different tone. This is accepted for this version; making the assistant itself speak as Nerinho would be a
  change in `entrePatasETurnosAgent`/`entrePatasETurnosMCP` and is out of scope.
- Nerinho's avatar is an original illustration created for this project.
- The chat sits in the bottom-right corner of the screen.
