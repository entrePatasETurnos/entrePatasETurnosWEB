# UI Contract: Preços

All copy in Brazilian Portuguese. All pages public; no session read.

## Routes

| Path | Content |
|---|---|
| `/precos` | Intro, one card per group present in the list (name, icon, "Ver preços") |
| `/precos/creche` | Creche flyer |
| `/precos/banho-e-tosa` | Banho & Tosa flyer |
| `/precos/hotel` | Hotel flyer |
| `/precos/<anything else>` | Site's not-found page |

`<title>`: "Preços — <Group> | Entre Patas e Turnos"; the index "Preços | Entre Patas e Turnos".

## Entry points

- Home page nav: "Preços" between "Serviços" and "Como funciona"; `#servicos` section: "Ver preços" link to
  `/precos`.
- Client area (`/app`): "Preços" link to `/precos`.

## Shared layout (`/precos/*`)

1. Header: logo (or `PawIcon` mark), "Entre Patas e Turnos", tagline "Creche canina • Banho & Tosa • Hotel •
   Adestramento", link back to the home page.
2. Group tabs: `<nav aria-label="Categorias de preço">` with links to the three groups; the current one has
   `aria-current="page"`. Shown statically (all three), so navigation never waits for the API.
3. Page content.
4. Closing band (dark green): "Cuidado, carinho e respeito em todos os turnos!", Instagram @entrepataseturnos
   (link), WhatsApp (61) 99881-7120 (link), address (Hotel page and footer).

## Page anatomy

Each group page: `<h1>` with the group's icon, the fixed flyer copy (FR-016) around a single price area
rendered by `PriceSection`.

| Page | Heading | Fixed copy | Price area (on the seed) |
|---|---|---|---|
| Creche | "Creche Educativa (Daycare)" | "Propósito: Educar para a liberdade." + line; "Mais que diversão" + 3 promises | plans table; "Valor da diária" strip; "A combinar" callout |
| Banho & Tosa | "Banho & Tosa" | "*Dupla pelagem: pelo + subpelo"; "O banho mais completo, especial e transparente." + what is included; "Formas de pagamento" list | grid "Banho"; grid "Pacote de 4 banhos"; tosa box; "Serviços avulsos" |
| Hotel | "Hotelaria Comportamental" | "Mais que hospedagem" + line; "Nossa promessa" + 3 items; address | stays table; "Precificação por tamanho" strip; "A combinar" callout |

Section headings inside the price area are the API service names (on the seed "Banho", "Pacote de 4 banhos"),
never text written into the site.

## Blocks

| Block | Markup | Narrow (< 640 px) |
|---|---|---|
| table | `<table>` with `<caption>` (visually hidden), `<th scope="col">`, row header `<th scope="row">` = service name | each row becomes a card: name, description, price |
| sizeCoatGrid | `<table>`: rows = sizes (`<th scope="row">`), columns = coats | one block per size listing the three coats |
| sizeStrip | `<dl>`: `<dt>` size label, `<dd>` amount | wraps to 2 columns |
| callout | `<section>` with a decorative alert icon, name, description, "A combinar" | full width |
| tosaBox | framed box, one column per service, each a `sizeStrip` | stacked |
| extras | `<ul>`: "Name: amount" or "Name P e M: amount" | — |
| generic | `<section>`: name, description, `<dl>` of labelled prices | — |

Every amount shows its unit where the block does not already say it (table headers "Mensalidade", "Diária"
carry the unit for their rows).

## States (inside the price area only)

| State | Markup |
|---|---|
| loading | skeleton shapes with `aria-busy="true"` and visually hidden "Carregando preços…" |
| empty | `<p>` "Nenhum serviço com preço publicado nesta categoria agora." + links to the other groups + WhatsApp |
| unavailable | `role="alert"` "Não foi possível carregar os preços agora." + link "Tentar de novo" (same path) + WhatsApp |

Index: loading skeleton cards; empty "Nenhum preço publicado agora." + WhatsApp; unavailable same alert as
above, with the three group links still offered (they are static).

## Keyboard and accessibility

- Only links and native elements; Tab order follows reading order: header, tabs, content, band.
- Visible focus ring (`--focus-ring`) on every link.
- Icons and paw backgrounds `aria-hidden="true"`; the logo image has `alt="Entre Patas e Turnos"`.
- One `<h1>` per page; group sections `<h2>`, services `<h3>`.
- Text contrast ≥ 4.5:1 against the cream and green backgrounds.

## Responsive

No horizontal page scroll at 360 px; tables and grids reflow as above. Decorative dog photos/illustrations
hidden under 640 px.
