# Data Model: Administrator edits the portal's prices

The site stores nothing. It reads the administrator's list and replaces one price value at a time
([contracts/api-admin-prices.md](contracts/api-admin-prices.md)). Types live in `src/lib/price-list.ts` (shared with
spec 012) and `src/lib/price-edit.ts` (pure, client-safe).

## Read model

Same as spec 012's `PriceList` (`categories → services → prices`), with one addition:

| Type | Field | Notes |
|---|---|---|
| `Service` | `offered: boolean` | from `GET /v1/services/all`; absent (public list) → `true` |

Prices keep their `id` (the save target). Invalid prices are dropped by the parser as in 012.

## View model (`toAdminGroups(list)`)

```text
AdminGroup
├── slug: "creche" | "banho-e-tosa" | "hotel"
├── name: string                     # API category name
├── priceCount: number
└── services: AdminService[]         # API order

AdminService
├── id, name, description | null, offered
├── unitLabel: string | null         # "por mês", "por dia", "por serviço", "por pacote"
├── layout: "grid" | "list"          # grid: every price has size and coat (research R8)
├── sizes: Size[], coats: Coat[]     # grid only
└── prices: AdminPrice[]

AdminPrice
├── id: number
├── label: string                    # "Pequeno · Pelo curto", "Médio", "Preço"
├── value: Value                     # current
└── display: string                  # "R$ 50,00", "R$ 280,00 a R$ 450,00", "A combinar"
```

A group absent from the list is still a tab, with `priceCount: 0` and an empty message.

## Edit input (`readPriceForm(formData)`)

| Field | Form name | Rule |
|---|---|---|
| kind | `kind` | `fixed` \| `range` \| `on_request`; otherwise form error "Escolha o tipo de preço." |
| amount | `amount` | required for `fixed`; `parseReais` (research R5) |
| min | `min` | required for `range`; `parseReais` |
| max | `max` | required for `range`; `parseReais`; must be > min |
| original | `original` | JSON of the value shown when editing started; only for "nothing changed" |

`validatePriceInput(input) → { value: Value } | { fieldErrors, formError? }`.

Messages: amounts "Informe um valor entre R$ 0,01 e R$ 99.999,99."; order "O valor máximo deve ser maior que o
mínimo.".

`valueToInput(value)` fills the form: fixed → amount "50,00"; range → min/max; on_request → empty amounts.

## Save state (`PriceEditState`)

```text
idle
unchanged                                   # parsed value equals original; API not called
saved   { value: Value, display: string }   # from the API answer
error   { values: {kind, amount, min, max}, fieldErrors: {amount?, min?, max?}, formError?: string,
          signIn?: true, notFound?: true }
```

Transitions per price: `view → editing → (saving) → saved | unchanged | error(editing kept)`; `editing → view` on
cancel or Escape; `saved/unchanged` return to view with a status message.
