# Feature Specification: Public price pages on the portal

**Feature Branch**: `012-public-service-prices`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "On portal, I wanna a space to inform my cients the prices of services. Call this GEt -> /v1/services to take all services and build pages like this zip attached." Attached: four price flyers (Banho & Tosa, Creche Educativa twice — with and without the daily rate — and Hotelaria Comportamental; a fifth image was an exact duplicate).

## Overview

Today a client who wants to know what a bath or a night at the hotel costs has to ask on WhatsApp or find a
flyer someone shared. Since API spec 046 the prices live in the backend, where administrators change them, and
the backend publishes the current list of services on offer to anyone, without signing in.

This feature gives the public site a **"Preços" space**: one page per service group — **Creche**, **Banho &
Tosa** and **Hotel** — laid out like the flyers, filled with the prices the backend lists at that moment. When an
administrator changes a price or withdraws a service, the pages show it on the next visit, with no new flyer and
no release of the site.

The pages only inform. They do not calculate what a booking costs, do not book, and take no payment.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A visitor looks up a bath price (Priority: P1)

Carla is considering a bath for Mel, a medium dog with long hair. From the home page, without signing in, she
opens "Preços", chooses Banho & Tosa, finds Banho → porte médio → pelo longo, and reads R$ 90,00. On the same page
she sees the 4-bath package, the groomings, the extra services, and that a double coat means coat plus undercoat.

**Why this priority**: It is the request, and Banho & Tosa holds most of the prices (41 of 55).

**Independent Test**: Signed out, open the Banho & Tosa page and compare every price on it with the backend's list
for that group: same services, same sizes and coats, same amounts.

**Acceptance Scenarios**:

1. **Given** the backend lists the bath for a medium dog with long hair at R$ 90,00, **When** a signed-out visitor
   opens the Banho & Tosa page, **Then** they find that price under Banho, porte médio, pelo longo.
2. **Given** the bath and the bath package are priced per size and coat, **When** the page is shown, **Then** each
   appears as a grid of sizes (pequeno, médio, grande, gigante) by coats (pelo curto, dupla pelagem, pelo longo),
   and the package is labelled as a package of 4 baths.
3. **Given** a grooming priced per size where neighbouring sizes cost the same (for example pequeno and médio both
   R$ 60,00), **When** the page is shown, **Then** those sizes are shown together on one line ("P e M: R$ 60,00"),
   as on the flyer; sizes with different amounts are shown on separate lines.
4. **Given** a service priced once for any size, such as the nail trim, **When** the page is shown, **Then** it
   shows a single amount with no size.
5. **Given** the home page, **When** a visitor uses only the keyboard, **Then** they can reach "Preços", choose a
   group and read every price.

---

### User Story 2 - A visitor compares daycare plans and hotel options (Priority: P1)

João wants to know whether daycare twice a week fits his budget, and what a week at the hotel would cost. He opens
the Creche page and reads the three plans as a table — plan, how often, what it includes, monthly price — with the
daily rate per size below. Then he opens the Hotel page and reads each kind of stay with what it includes and its
daily price, and the daily price by dog size.

**Why this priority**: Daycare and hotel are the other two groups on offer; without them the space shows a third
of the price list.

**Independent Test**: Signed out, open the Creche and Hotel pages and compare each with the backend's list for that
group.

**Acceptance Scenarios**:

1. **Given** the backend lists the Essencial plan at R$ 280,00 to R$ 450,00 per month, **When** the Creche page is
   shown, **Then** the plan appears with its description and "R$ 280,00 a R$ 450,00" under the monthly price.
2. **Given** a service with prices per size charged per day, **When** its page is shown, **Then** it appears as a
   strip of sizes, each with its daily amount, as the "Valor da diária" and "Precificação por tamanho" strips on the
   flyers.
3. **Given** a service whose price is "a combinar" (behavioural cases), **When** its page is shown, **Then** it is
   shown as "A combinar" with its description, never as an amount or as zero.
4. **Given** any price, **When** it is shown, **Then** it says what it is charged per: por mês, por dia, por serviço
   or por pacote.

---

### User Story 3 - The pages follow what the administrator decides (Priority: P2)

Rafael, an administrator, raises the small short-coat bath to R$ 55,00 and withdraws "Hospedagem Educativa". The
next visitor to Banho & Tosa reads R$ 55,00; the Hotel page no longer mentions Hospedagem Educativa.

**Why this priority**: It is what makes the space better than a flyer, but it comes from reading the backend's
list at each visit, which Stories 1 and 2 already do.

**Independent Test**: Change one price and withdraw one service through the administrator's tools, then reload the
pages: the new amount is shown and the withdrawn service is gone.

**Acceptance Scenarios**:

1. **Given** an administrator changed a price more than a minute ago, **When** a visitor opens the page of its
   group, **Then** they see the new amount.
2. **Given** an administrator withdrew a service more than a minute ago, **When** a visitor opens the page of its
   group, **Then** the service and all its prices are absent.
3. **Given** every service of a group is withdrawn, **When** a visitor opens "Preços", **Then** that group is not
   offered, and opening its page directly shows that it has no services on offer right now, with a way to the
   other groups and to WhatsApp.
4. **Given** the backend starts listing a service this site has never seen, **When** its group's page is shown,
   **Then** the service appears, with its name, description and every price (with size and coat where they apply),
   in a plain layout rather than being hidden.

---

### User Story 4 - A signed-in client finds the prices from their area (Priority: P3)

Ana is signed in, looking at her reservations. She follows "Preços" from her area and reads the same pages.

**Why this priority**: The pages are public, so a client can already reach them from the home page; a link from the
client area only saves a step.

**Independent Test**: Signed in as a client with each sign-in method, follow "Preços" from the client area and see
the same prices a signed-out visitor sees.

**Acceptance Scenarios**:

1. **Given** a signed-in client, **When** they follow "Preços" from their area, **Then** they see the price pages,
   with the same content as a signed-out visitor.
2. **Given** a client whose session has expired, **When** they open the price pages, **Then** the prices are still
   shown; an expired session never blocks them.

### Edge Cases

- **The backend cannot be reached, or answers with an error**: the page says the prices could not be loaded,
  offers to try again and gives the WhatsApp contact; it never shows a blank page or an empty grid.
- **The backend is slow**: the page shows that prices are loading, in the place they will appear.
- **The backend lists no service at all**: "Preços" says there are no prices published right now and gives the
  WhatsApp contact.
- **A sized service lacks one of the sizes or coats** (for example a withdrawn combination): the grid shows a dash
  in that cell rather than shifting other amounts.
- **A large amount** (for example R$ 1.350,00): formatted with the thousands separator and two decimals.
- **A visitor opens the page of a group that does not exist**: the site shows its "not found" page.
- **A narrow phone screen**: grids of sizes by coats stay readable — each size may become its own block of three
  coats — without horizontal scrolling of the page.

## Requirements *(mandatory)*

### Functional Requirements

**Space and navigation**

- **FR-001**: The public site MUST offer a "Preços" space, reachable from the home page's main navigation and from
  its "Serviços" section, without signing in.
- **FR-002**: The space MUST have one page per service group the backend lists — Creche, Banho & Tosa, Hotel — each
  at its own address that can be shared and bookmarked, and an entry that lists the groups on offer.
- **FR-003**: Groups MUST appear in the order the backend gives them; services and prices within a group MUST keep
  the backend's order.
- **FR-004**: Every price page MUST let the visitor move to the other groups and back to the home page.
- **FR-005**: The client area MUST link to the "Preços" space.

**Content**

- **FR-006**: Every service and every price MUST come from the backend's current public list at the time of the
  visit; no amount, service name or service description may be written into the site.
- **FR-007**: Each service MUST show its name and, when it has one, its description.
- **FR-008**: Each price MUST show, where they apply, the dog size and the coat it is for, and what it is charged
  per (por mês, por dia, por serviço, por pacote).
- **FR-009**: Amounts MUST be shown in Brazilian reais with two decimals and thousands separators ("R$ 1.350,00");
  a range as "R$ 280,00 a R$ 450,00"; a price on request as "A combinar".
- **FR-010**: Sizes MUST be named as on the flyers: Pequeno, Médio, Grande, Gigante (short forms P, M, G, GG where
  space is tight); coats as Pelo curto, Dupla pelagem, Pelo longo.
- **FR-011**: A service priced by both size and coat MUST be shown as a grid of sizes by coats.
- **FR-012**: A service priced by size only MUST be shown one line or cell per size, joining neighbouring sizes that
  have exactly the same price into one ("P e M"), as on the flyers.
- **FR-013**: A service the site has no dedicated layout for MUST still be shown, with all its prices, in a generic
  layout.
- **FR-014**: The pages MUST never show a withdrawn service, and MUST NOT reveal that a service was withdrawn or who
  changed a price.

**Look**

- **FR-015**: Each page MUST follow the flyers' visual identity: the Entre Patas e Turnos logo and tagline, cream
  background, dark green and brown palette, paw motifs, a section heading with an icon per group, and a closing
  band with "Cuidado, carinho e respeito em todos os turnos", Instagram @entrepataseturnos and WhatsApp.
- **FR-016**: Each page MUST carry the group's fixed presentation text from its flyer, which does not come from the
  backend:
  - Banho & Tosa: what every bath includes (tooth brushing, ear cleaning and nail trim; hypoallergenic, vegan
    products), the note that a double coat is coat plus undercoat, and the accepted payment methods (credit and
    debit card, cash, PIX, bank transfer).
  - Creche: "Propósito: Educar para a liberdade" with its line, and "Mais que diversão" with the three promises
    (ambiente seguro, monitores especializados, educação com propósito).
  - Hotel: "Mais que hospedagem" with its line, and "Nossa promessa" with its three items, plus the address in
    Vicente Pires.
- **FR-017**: The daycare plans and the hotel stays MUST be shown as tables with columns matching the flyers (plan,
  frequency, what it includes, monthly price; service, what it includes, daily price), turning into stacked cards
  on narrow screens.

**States and quality**

- **FR-018**: While the list is loading, each page MUST show a loading state where the prices will appear.
- **FR-019**: When the list cannot be obtained, each page MUST say so, offer to try again and give the WhatsApp
  contact.
- **FR-020**: When a group has no service on offer, or the list is empty, the page MUST say there are no prices
  published for it right now, instead of a blank area.
- **FR-021**: The pages MUST be fully readable and navigable on phones and desktops and with the keyboard alone;
  icons and images MUST be decorative or carry a text alternative, and tables MUST be read correctly by screen
  readers.
- **FR-022**: Reading the prices MUST NOT depend on being signed in; a signed-in or expired session MUST NOT change
  or block what is shown.

### Key Entities

- **Service group**: Creche, Banho & Tosa or Hotel. Has a display name and an ordered list of services.
- **Service**: something the business sells. Name, optional description, ordered list of prices.
- **Price**: one case of a service. Optional dog size, optional coat, what it is charged per, and a value that is a
  single amount, a range from–to, or "a combinar".

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a fresh installation, the three pages together show all 17 services and 55 prices of the initial
  price list, each with the same amount as the flyer.
- **SC-002**: A first-time visitor finds the price of a given service, size and coat in under 30 seconds and at most
  3 clicks or taps from the home page.
- **SC-003**: Any visit that starts more than 1 minute after an administrator changes a price or withdraws a service
  reflects the change, with no change to the site.
- **SC-004**: On a phone 360 px wide, every price on every page can be read without horizontal scrolling or zooming.
- **SC-005**: Every page can be read from top to bottom, and every link reached, using only the keyboard.
- **SC-006**: When the backend is unavailable, 100% of visits to a price page show an explanatory message with a
  retry and the WhatsApp contact, and none shows a blank or partial price grid.
- **SC-007**: Placed side by side with its flyer, each page is recognised by the business owner as the same piece:
  same groups, same sections, same order and same visual identity.

## Assumptions

- "Portal" means the public website, the same one that hosts the home page. The prices are public, as the flyers
  are and as the backend's public list is; the client area only links to them.
- The backend's public list (API spec 046) already exists, is reachable without signing in, and gives amounts in
  centavos with the group, size, coat, unit and kind of every price. Editing prices and withdrawing services happen
  in the backend's administrator tools and are out of scope here.
- Layout is chosen per group, and, inside a group, by the shape of each service's prices (size × coat, size only,
  single price, range, on request), so a price change or a new size never needs a site change. The flyers' grouping
  of the extra services under "Serviços avulsos" (nail trim, detangling, hair removal) and of the groomings into a
  framed box is kept by recognising those services in the list; anything unrecognised falls back to the generic
  layout (FR-013).
- The two daycare flyers differ only in the daily-rate strip and the behavioural note; the page follows the more
  complete one and shows those parts only when the backend lists those services.
- Photos of dogs from the flyers are decorative and may be replaced by equivalent illustrations. The flyer logo is
  supplied by the business as an image file; until it is, the logo the site already uses stands in.
- Training (Adestramento) has no prices in the backend's list and gets no price page until it does.
- Prices are read from the backend when a visit starts. Reusing a list up to 1 minute old to keep the pages fast is
  acceptable (SC-003).
- Texts on the pages are in Brazilian Portuguese, as the rest of the site.
