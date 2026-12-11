# UI Contract: Preços (administrator panel)

All copy in Brazilian Portuguese. Panel header and navigation as on the other `/admin` pages.

## Route and access

| Path | Who | Result |
|---|---|---|
| `/admin/precos` | administrator | the editor, tab `creche` |
| `/admin/precos?grupo=banho-e-tosa` | administrator | the editor, that tab (unknown values → `creche`) |
| `/admin/precos` | signed out | proxy → `/entrar?de=/admin/precos` |
| `/admin/precos` | client | `requireRole` → `/app` |

`<title>`: "Preços". `AdminNav` gains "Preços" after "Usuários" (`aria-current="page"` here).

## Page

1. Intro: eyebrow "Preços", `<h1>` "Preços", "Altere os valores que aparecem na página pública de preços. As
   mudanças valem na próxima visita.", link "Ver página pública" → `/precos` (new tab not forced).
2. Tabs: `role="tablist"` with three `role="tab"` buttons "Creche · 7", "Banho & Tosa · 41", "Hotel · 7";
   `aria-selected`, roving `tabIndex`, Left/Right/Home/End move between tabs; the panel is `role="tabpanel"`
   labelled by its tab.
3. Panel: one card per service, API order.

## Service card

- Header: service name (`<h2>`), unit chip ("por dia"), "Fora do catálogo" badge when withdrawn (with the note
  "Não aparece para os clientes. Mudar o preço não o coloca de volta.").
- Description under the name, when present.
- **list layout**: rows `label · value · [Editar]`. The `Editar` button's accessible name is
  "Editar preço: <service> — <label>".
- **grid layout**: `<table>` sizes (row headers) × coats (column headers); each cell is a button showing the value,
  accessible name "Editar preço: Banho — Médio · Pelo longo, R$ 90,00". The editor opens under the table, titled
  with the same label. Under 640 px the table becomes one block per size.

## Editor (one at a time)

- `<form>` with a `<fieldset>` "Tipo de preço": radios **Valor único**, **Faixa de valores**, **A combinar**.
- Valor único: input "Valor (R$)". Faixa: inputs "Mínimo (R$)" and "Máximo (R$)". A combinar: no input, note
  "O preço aparece como “A combinar” na página pública."
- Inputs: `type="text"`, `inputMode="decimal"`, prefix "R$", `aria-invalid` + `aria-describedby` to their message.
- Preview line: "Vai aparecer como: R$ 55,00" (updates as typed; "—" when invalid).
- Buttons: **Salvar** (primary), **Cancelar**. Enter submits; Escape cancels (or closes the discard prompt).
- On open, focus goes to the first input (or the kind radios for "A combinar"); on close, back to the button that
  opened it.
- While saving: "Salvando…" on the button, form `aria-busy`, inputs read-only, second submit ignored.
- Discard prompt (inside the open editor, `role="alertdialog"`): "Descartar as alterações deste preço?" —
  **Descartar** / **Continuar editando**. Shown when opening another price or another tab with changes.

## Status messages (in a `role="status"` region of the price)

| State | Message |
|---|---|
| saved | "Preço salvo: R$ 55,00" (fades after 6 s, stays in the region for screen readers) |
| unchanged | "Nada mudou." |
| error | field messages under fields; form message in `role="alert"`; session expired adds link "Entrar de novo" |

## Page states

| State | Shown |
|---|---|
| loading | skeleton tabs and three skeleton cards (`aria-busy`) |
| load failure | `role="alert"` "Não foi possível carregar os preços." + link "Tentar de novo" (same URL) |
| empty list | "Nenhum serviço cadastrado." |
| empty group | "Nenhum serviço nesta categoria." |

## Never shown

Buttons or links to add, delete, duplicate, withdraw or return a service or price; inputs for names,
descriptions, sizes, coats or units.

## Look

Panel tokens (`admin.module.css` intro, cards, buttons; `globals.css` colours). Cards: white on cream, copper
values, teal headings; withdrawn cards dimmed with a copper dashed border; the open editor has a teal left border.
No horizontal page scroll at 360 px.
