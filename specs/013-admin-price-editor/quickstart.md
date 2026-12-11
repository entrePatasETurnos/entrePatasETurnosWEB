# Quickstart: Administrator price editor

Validation guide for feature 013. Contracts: [api-admin-prices.md](contracts/api-admin-prices.md),
[ui-admin-prices.md](contracts/ui-admin-prices.md); rules: [data-model.md](data-model.md).

## Prerequisites

- entrePatasETurnosAPI with spec 046 migrated and seeded (17 services, 55 prices).
- `.env.local` with `API_BASE_URL`.
- Accounts: an administrator with Google sign-in, one with password, a client.

## Automated checks

```sh
npm run lint && npm run typecheck && npm test && npm run build
```

Unit tests cover: `parseReais` (formats in research R5), validation messages, `toAdminGroups` on the seed
(7/41/7 prices, grid for bath and package), `GET /v1/services/all` and `PUT` bodies with the bearer token, the
action refusing no token and a client token without calling the API, the API error mapping (R9), `refresh()`
after a save, no call to withdraw/return/history, and the "Preços" nav link.

## Manual scenarios (`npm run dev`, `http://localhost:3000`)

1. **Reach it** — Sign in as administrator → panel nav "Preços" → tabs Creche · 7, Banho & Tosa · 41, Hotel · 7.
2. **Change a price** — Banho & Tosa → Banho grid → Pequeno · Pelo curto → 55 → Salvar: "Preço salvo: R$ 55,00".
   Open `/precos/banho-e-tosa` (wait up to a minute if cached): R$ 55,00 (SC-001, SC-002).
3. **Change the form** — Creche → Plano Essencial → Faixa 300 / 480 → saved; then A combinar → public page shows
   "A combinar"; restore R$ 280,00 a R$ 450,00.
4. **Invalid values** — On one price try `0`, `-10`, `55,555`, `abc`, `100000`, and a range 500 / 400: each refused
   with its message, typed text kept, public price unchanged (SC-005).
5. **Nothing changed / cancel** — Save the same value: "Nada mudou."; type a new value and press Escape: old value
   shown, nothing saved.
6. **Unsaved changes** — Type a value, click another price: discard prompt; switch tab: prompt; reload the page:
   browser asks to leave.
7. **Keyboard only** — Tab to the tabs, arrows between groups, Tab to a cell, Enter opens, type, Enter saves,
   Escape cancels; focus returns to the cell (SC-006).
8. **Phone** — 360 × 740: no horizontal scroll; grids become blocks per size; editor fits.
9. **Access** — Signed out: `/admin/precos` → `/entrar?de=/admin/precos`, then back after signing in. Client:
   → `/app`. Repeat 2 as a Google administrator and as a password administrator (SC-004).
10. **Withdrawn service** — Withdraw `hotel-educational` through the API: it shows "Fora do catálogo"; change its
    price: saved, still absent from `/precos/hotel`. Return it through the API afterwards.
11. **API down** — Stop the API and reload: load-failure alert with "Tentar de novo". Start it, stop it again while
    an editor is open, save: "Não foi possível salvar agora." with typed values kept.
12. **No insert/remove** — Inspect every tab: no add, delete, withdraw or return controls (SC-003).
