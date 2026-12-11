# Feature Specification: Administrator edits the portal's prices

**Feature Branch**: `013-admin-price-editor`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Generates on admistrator painel the place where my adminstrator can change the prices of portal. Never remove, nor insert, just update. Make this screen beatifull and only viewd by administrator"

## Overview

Feature 012 put the price list on the public site ("Preços"), read live from the backend. Today the only way to
change one of those prices is outside the site. The backend already lets an administrator replace any price
(API spec 046).

This feature adds a **"Preços" section to the administrator panel**. It shows every price of every service,
grouped as on the public pages (Creche, Banho & Tosa, Hotel). The administrator changes any price **in place**
and saves it; the public pages show the new value on their next visit.

It only **updates existing prices**. It never creates a service or a price, never deletes one, and never
withdraws a service from the catalogue or returns one to it. The section is visible and usable only by
administrators.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An administrator changes a price (Priority: P1)

Rafael, an administrator, opens "Preços" in the panel, goes to Banho & Tosa, finds Banho → porte pequeno →
pelo curto at R$ 50,00, changes it to R$ 55,00 and saves. A confirmation appears next to that price. A client who
opens the public Banho & Tosa page afterwards reads R$ 55,00.

**Why this priority**: It is the request; without it the prices can only be changed outside the site.

**Independent Test**: As an administrator, change one price, then open the public page of its group: that price
shows the new value and every other price is unchanged.

**Acceptance Scenarios**:

1. **Given** the small short-coat bath costs R$ 50,00, **When** the administrator changes it to R$ 55,00 and saves,
   **Then** the panel shows R$ 55,00 with a "Preço salvo" confirmation on that price, and the public page shows
   R$ 55,00 on its next visit.
2. **Given** the Essencial plan costs R$ 280,00 a R$ 450,00, **When** the administrator changes it to R$ 300,00 a
   R$ 480,00 and saves, **Then** the new range is shown in the panel and on the public page.
3. **Given** any price, **When** the administrator changes it from a single value to a range, to "A combinar", or
   back, and saves, **Then** the price is shown in its new form everywhere.
4. **Given** the administrator typed a new value, **When** they cancel instead of saving, **Then** the price shows
   its previous value and nothing is sent.
5. **Given** a price, **When** the administrator saves exactly the value already there, **Then** it is accepted
   with no change and they are told nothing changed.

---

### User Story 2 - Invalid values are refused with a clear reason (Priority: P1)

Rafael types "0", "-10", "55,555" or a range whose maximum is below its minimum. The price is not saved; the
field says what is wrong, his typed values stay so he can correct them, and the price on the public pages is
unchanged.

**Why this priority**: Prices are money shown to clients; a wrong value published is worse than no change.

**Independent Test**: Try each invalid value on one price; each is refused with its own message and the public
price is unchanged.

**Acceptance Scenarios**:

1. **Given** any price, **When** the administrator enters zero, a negative value, letters, more than two decimal
   places, or a value above R$ 99.999,99, **Then** saving is refused with "Informe um valor entre R$ 0,01 e
   R$ 99.999,99." and the typed value stays in the field.
2. **Given** a range, **When** the maximum is not greater than the minimum, **Then** saving is refused with "O valor
   máximo deve ser maior que o mínimo."
3. **Given** the backend refuses a value the panel accepted, **When** the answer comes back, **Then** the
   backend's reason is shown on that price and the typed values stay.
4. **Given** the connection fails while saving, **When** the error comes back, **Then** the panel says the price
   was not saved, keeps the typed values and lets the administrator try again.

---

### User Story 3 - Find the price to change quickly (Priority: P2)

Rafael wants to change the daily rate of the hotel for a large dog. He opens "Preços", picks the Hotel tab, and
sees the services in the same order as the public page, each price labelled with its size and coat and what it is
charged per.

**Why this priority**: With 55 prices, finding the right one must be easy, but Story 1 already works without tabs
by scrolling.

**Independent Test**: An administrator who has never used the screen finds and changes a named price in under one
minute.

**Acceptance Scenarios**:

1. **Given** the section, **When** it opens, **Then** it shows tabs for Creche, Banho & Tosa and Hotel, each with
   its number of prices, and the first tab selected.
2. **Given** a group, **When** it is shown, **Then** services appear in the public order, each with its name and
   description, and each price with its size, coat and what it is charged per, as on the public pages.
3. **Given** a service withdrawn from the catalogue, **When** its group is shown, **Then** it appears marked "Fora
   do catálogo" (not shown to clients); its prices can still be changed, and changing them does not put it back
   in the catalogue.
4. **Given** a group tab, **When** the administrator reloads the page or shares its address, **Then** the same tab
   opens.

---

### User Story 4 - Only administrators reach the screen (Priority: P1)

Ana, a client, types the section's address. She is not shown any price editing. A visitor who is not signed in is
sent to the sign-in page.

**Why this priority**: Changing prices is an administrator power; any leak lets anyone change what clients pay.

**Independent Test**: Open the section signed out, as a client, and as an administrator signed in with Google and
with a password; only administrators see it.

**Acceptance Scenarios**:

1. **Given** a visitor not signed in, **When** they open the section, **Then** they are sent to the sign-in page,
   and after signing in as an administrator they land back on it.
2. **Given** a signed-in client, **When** they open the section's address, **Then** they are sent to their own area
   and see no price editing.
3. **Given** a client or a signed-out visitor, **When** they try to save a price by any means, **Then** the change
   is refused and no price changes.
4. **Given** an administrator, signed in with Google or with a password, **When** they open the panel, **Then**
   "Preços" is in the panel's navigation and the section works the same.

### Edge Cases

- **The price list cannot be loaded**: the section says so and offers to try again; no empty editor is shown.
- **The list has no services at all**: the section says there is nothing to edit.
- **A price was deleted or changed elsewhere between loading and saving** (another administrator): the save
  answers with the price as it now stands; if the price no longer exists, the panel says so and reloads the list.
- **Two administrators change the same price**: both saves succeed in turn and the last one stands (the backend
  keeps both in its history).
- **The administrator leaves a tab or the page with an unsaved change**: they are warned in the page before the
  change is lost.
- **The administrator's session expires while editing**: the save is refused, the typed values are not silently
  lost, and they are sent to sign in again.
- **Amounts in the thousands** ("1.350,00"), with or without the thousands separator, and with a comma or a dot
  as decimal separator ("55,5", "55.50"), are read as reais.
- **A narrow phone screen**: every price can be read and edited without horizontal scrolling.

## Requirements *(mandatory)*

### Functional Requirements

**Access**

- **FR-001**: The administrator panel MUST have a "Preços" section, listed in the panel's navigation next to
  Pendências, Hospedagens and Usuários.
- **FR-002**: Only signed-in administrators MUST be able to see the section and save prices, whichever sign-in
  method they used. Signed-out visitors are sent to sign in; clients are sent to their own area.
- **FR-003**: Every save MUST be authorized again at the moment it happens, not only when the page was opened.

**Showing prices**

- **FR-004**: The section MUST list every service the backend knows, including those withdrawn from the
  catalogue, grouped by Creche, Banho & Tosa and Hotel, in the backend's order.
- **FR-005**: Each price MUST show its current value in the public format ("R$ 50,00", "R$ 280,00 a R$ 450,00",
  "A combinar"), its size and coat where they apply, and what it is charged per.
- **FR-006**: Withdrawn services MUST be visibly marked "Fora do catálogo".
- **FR-007**: The section MUST offer one view per group, reachable by its own address, with the group's price count.

**Changing prices**

- **FR-008**: The administrator MUST be able to change any single price in place: its form (valor único, faixa de
  valores, a combinar) and its amounts.
- **FR-009**: Amounts MUST be typed in reais (e.g. "55", "55,50", "1.350,00") and accepted only from R$ 0,01 to
  R$ 99.999,99 with at most two decimals; a range MUST have its maximum greater than its minimum.
- **FR-010**: Invalid values MUST be refused before saving with the messages of User Story 2; refusals from the
  backend MUST show the backend's reason. Typed values MUST be kept after any refusal or failure.
- **FR-011**: Saving MUST change only that one price, all at once (form and amounts together), and MUST show a
  confirmation on that price with its new value.
- **FR-012**: Cancelling MUST restore the shown value and send nothing.
- **FR-013**: Only one price MAY be in edit at a time; opening another while one has unsaved changes MUST ask the
  administrator to save or discard first.
- **FR-014**: Leaving the page or the group with an unsaved change MUST warn the administrator first.

**Never insert, never remove**

- **FR-015**: The section MUST NOT offer any way to create a service or a price, to delete one, or to withdraw a
  service from the catalogue or return it. Changing a withdrawn service's price MUST NOT return it to the
  catalogue.
- **FR-016**: Size, coat, what a price is charged per, and service names and descriptions MUST be shown but not
  editable.

**Quality and look**

- **FR-017**: The section MUST follow the panel's existing look and the brand's colours, laid out as cards per
  service with prices in tables or grids that mirror the public pages (bath as sizes × coats), so the
  administrator recognises each price from the public page.
- **FR-018**: Loading, failure (with retry) and empty states MUST be explicit; a save in progress MUST be shown
  on its price and MUST block a second save of the same price.
- **FR-019**: Every action MUST be usable with the keyboard alone (open edit, type, save with Enter, cancel with
  Escape) and with screen readers (each field labelled with its service, size and coat; confirmations and errors
  announced).
- **FR-020**: The section MUST work on phones and desktops without horizontal scrolling.

### Key Entities

- **Service**: name, description, group, position, whether it is in the catalogue. Read-only here.
- **Price**: belongs to one service; size and coat (optional), what it is charged per, and its value. Only the
  value is changed here.
- **Price value**: one of: a single amount; a range from a minimum to a maximum; "a combinar" (no amount).
  Amounts in reais with two decimals.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An administrator changes a named price and sees it confirmed in under 1 minute from opening the
  panel, without help.
- **SC-002**: After a confirmed save, 100% of visits to the public price pages that start more than 1 minute later
  show the new value.
- **SC-003**: 0 ways exist in the section to add, delete, withdraw or return a service or price.
- **SC-004**: 100% of attempts by clients and signed-out visitors to open the section or save a price are refused,
  for both sign-in methods.
- **SC-005**: 100% of invalid values listed in User Story 2 are refused with their message and leave the public
  price unchanged.
- **SC-006**: All 55 prices of the initial list can be found and edited using only the keyboard, and on a phone
  360 px wide without horizontal scrolling.
- **SC-007**: The business owner, shown the section next to the rest of the panel, judges it consistent with the
  panel and pleasant to use.

## Assumptions

- The backend (API spec 046) already offers what this needs: the full list of services for administrators,
  withdrawn ones included, and replacing one price's form and amounts in one step, with its own validation and
  a history of changes. No backend change is required.
- "Never remove, nor insert" also excludes withdrawing a service from the catalogue and returning it, even though
  the backend allows both: they change what clients see beyond a price. They can be added later if wanted.
- Changing a price's form (single value, range, "a combinar") is an update, not an insertion, and is allowed.
- The history of a price's changes, kept by the backend, is not shown in this feature.
- Panel copy is in Brazilian Portuguese, like the rest of the panel.
- "Beautiful" is met by following the panel's established look, the brand tokens and the public pages' price
  layouts (SC-007), not by a new visual language.
