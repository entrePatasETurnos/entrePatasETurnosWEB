# Data Model: Public price pages on the portal

The site stores nothing. It reads the API's public list ([contracts/api-services.md](contracts/api-services.md))
and turns it into display blocks. Types live in `src/lib/price-list.ts` (client-safe, pure).

## API shapes (as read)

| Type | Fields | Notes |
|---|---|---|
| `PriceList` | `categories: Category[]` | `_links` ignored |
| `Category` | `category: string`, `name: string`, `services: Service[]` | known: `daycare`, `grooming`, `hotel`; order kept |
| `Service` | `id: number`, `code: string`, `name: string`, `description: string \| null`, `prices: Price[]` | order kept |
| `Price` | `id: number`, `size: Size \| null`, `coat: Coat \| null`, `unit: Unit`, `value: Value` | order kept |
| `Value` | `{kind:"fixed", amountCents}` \| `{kind:"range", minCents, maxCents}` \| `{kind:"on_request"}` | integer centavos |

Enums: `Size` = `small | medium | large | giant`; `Coat` = `short | double | long`;
`Unit` = `month | day | service | package`.

### Validation on read (`parsePriceList`)

- The body must be an object with a `categories` array; otherwise the list is `"unavailable"`.
- A category with an unknown `category` value is dropped (no page shows it).
- A price with an unknown `kind`, or amounts that are not positive integers, is dropped; a service left with no
  price is dropped. Unknown `size`, `coat` or `unit` values are treated as `null` / shown without a unit label.
- Never throws: a malformed item costs that item, not the page.

## Labels

| Value | Full | Short |
|---|---|---|
| `small` / `medium` / `large` / `giant` | Pequeno / Médio / Grande / Gigante | P / M / G / GG |
| `short` / `double` / `long` | Pelo curto / Dupla pelagem / Pelo longo | — |
| `month` / `day` / `service` / `package` | por mês / por dia / por serviço / por pacote | /mês, /dia |
| `daycare` / `grooming` / `hotel` | Creche / Banho & Tosa / Hotel (API `name` preferred) | slug `creche` / `banho-e-tosa` / `hotel` |

## Display model (`toGroupView(list, category)`)

```text
GroupView
├── name: string                    # API category name
├── state: "ok" | "empty"           # empty: category absent or no service left
└── blocks: Block[]                 # in API order, arranged per research R4

Block =
  | { type: "table", rows: Row[] }                        # consecutive single unsized, not on_request
  | { type: "sizeCoatGrid", service, sizes[], coats[], cells[size][coat]: Display | null }
  | { type: "sizeStrip", service, lines: { label, value: Display }[] }
  | { type: "callout", service }                          # only price is on_request
  | { type: "single", service, value: Display }
  | { type: "generic", service, lines: { label, value: Display }[] }
  | { type: "tosaBox", services: (sizeStrip)[] }          # grooming only, codes full-/hygienic-grooming
  | { type: "extras", items: (single | sizeStrip)[] }     # grooming only, "Serviços avulsos"

Row     = { name, description | null, value: Display }
Display = { text: string, unit: string | null }           # "R$ 280,00 a R$ 450,00", "/mês"
```

### Rules

- **Formatting**: `fixed` → "R$ 50,00"; `range` → "R$ 280,00 a R$ 450,00"; `on_request` → "A combinar".
  Thousands with "." ("R$ 1.350,00").
- **Grid**: sizes and coats that appear in the service, in enum order; a missing combination is `null`, shown
  as "—".
- **Merging** (`sizeStrip` only): neighbouring sizes (enum order, none missing in between) with equal values join
  into one line labelled with short forms: "P e M", "G e GG", "P, M e G". A line for one size uses the full
  name.
- **Totals** (for SC-001 checks): the number of prices shown equals the number of valid prices read; merging
  changes lines, not prices.

## State per page

| State | When | Shown |
|---|---|---|
| loading | request in flight | skeleton in the price area |
| ok | list read, group has services | blocks |
| empty | list read, group absent or empty | "Nenhum serviço com preço publicado nesta categoria agora." + other groups + WhatsApp |
| unavailable | network error, non-2xx, bad body | alert + "Tentar de novo" + WhatsApp |

The index (`/precos`) lists the groups present in the list; if none, "Nenhum preço publicado agora." + WhatsApp.
