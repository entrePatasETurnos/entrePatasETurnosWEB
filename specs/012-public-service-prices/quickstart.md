# Quickstart: Public price pages

Validation guide for feature 012. Contracts: [api-services.md](contracts/api-services.md),
[ui-prices.md](contracts/ui-prices.md); display rules: [data-model.md](data-model.md).

## Prerequisites

- entrePatasETurnosAPI running with spec 046 migrated and seeded (17 services, 55 prices).
- `.env.local` with `API_BASE_URL` pointing at it.
- An administrator account in the API (to change a price and withdraw a service), a client account with Google
  sign-in and one with password.

## Automated checks

```sh
npm run lint && npm run typecheck && npm test && npm run build
```

Expected: all pass. `npm run build` must succeed **without** the API reachable (the price areas are not
prerendered, research R1). Unit tests cover formatting, "P e M" merging, block selection, the seed giving 55
prices across the three groups, the request sent without `Authorization`, failures → unavailable, and
`/precos` outside the proxy matcher.

## Manual scenarios

Run `npm run dev` and open `http://localhost:3000`, signed out.

1. **Reach the prices** — Home nav "Preços" → `/precos` lists Creche, Banho & Tosa, Hotel. ≤ 3 clicks to any
   price (SC-002).
2. **Banho & Tosa** — Banho, médio, pelo longo reads R$ 90,00. Tosa completa shows "P e M: R$ 60,00" and
   "G e GG: R$ 70,00". Corte de unhas avulso shows a single R$ 10,00. Fixed copy (inclusions, dupla pelagem
   note, payment methods) present.
3. **Creche** — Essencial "R$ 280,00 a R$ 450,00" under Mensalidade; Elite "R$ 850,00 a R$ 1.350,00";
   daily strip P R$ 55,00, M R$ 65,00, G R$ 80,00; behavioural callout "A combinar".
4. **Hotel** — Hospedagem Padrão "R$ 90,00 a R$ 120,00"; Educativa R$ 170,00; Long Stay R$ 125,00; size strip
   R$ 80,00 / R$ 95,00 / R$ 125,00; callout "A combinar". Compare all three pages with the flyers: 55 prices,
   same values (SC-001, SC-007).
5. **Follows the administrator** — In the API, change the small short-coat bath to R$ 55,00 and withdraw
   `hotel-educational`. Reload: Banho shows R$ 55,00; Hotel no longer lists Hospedagem Educativa (SC-003).
   Withdraw every hotel service: `/precos` omits Hotel; `/precos/hotel` shows the empty message with links.
   Return them afterwards.
6. **Phone** — Device toolbar at 360 × 740: no horizontal scroll on any page; grids become one block per
   size; tables become cards (SC-004).
7. **Keyboard only** — From the home page, Tab to "Preços", Enter, Tab through tabs and links on each page;
   focus always visible; nothing needs a mouse (SC-005).
8. **Session independence** — Repeat 2 signed in with Google, with password, and with an expired access cookie
   (edit its value): same prices, no redirect, no error. From `/app`, the "Preços" link opens `/precos`.
9. **API down** — Stop the API, reload `/precos/banho-e-tosa`: the flyer copy remains, the price area shows the
   alert, "Tentar de novo" and WhatsApp; no empty grid (SC-006). Start the API, follow "Tentar de novo":
   prices appear.
10. **Unknown path** — `/precos/adestramento` shows the not-found page.
