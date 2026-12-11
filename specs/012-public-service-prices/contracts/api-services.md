# API Contract Relied On: public price list (API spec 046)

Source of truth: `entrePatasETurnosAPI/specs/046-service-prices/contracts/rest-api.md`. Only the call below is
used by this feature.

## `GET /v1/services`

- **Auth**: none. The site sends **no** `Authorization` header, ever, for this call (an expired token would
  be `401`).
- **Headers sent**: `Accept: application/json`.
- **Caching**: the API answers `Cache-Control: no-store`; the site fetches with `cache: "no-store"`.

### 200

```json
{
  "categories": [
    {
      "category": "grooming",
      "name": "Banho & Tosa",
      "services": [
        {
          "id": 6, "code": "bath", "name": "Banho", "description": null,
          "prices": [
            { "id": 8, "size": "small", "coat": "short", "unit": "service",
              "value": { "kind": "fixed", "amountCents": 5000 } }
          ]
        }
      ]
    }
  ],
  "_links": { "self": { "href": "/v1/services", "method": "GET" } }
}
```

Relied-on guarantees:

- Categories in the order `daycare`, `grooming`, `hotel`; a category with nothing on offer is absent.
- Services and prices in position order.
- Withdrawn services are never listed; nothing says who changed a price.
- `size`, `coat`, `description` always present, `null` when not applicable.
- `value` is exactly one of `fixed` (`amountCents`), `range` (`minCents < maxCents`), `on_request`; amounts are
  integers in centavos, 1–9 999 999.

### Anything else

Network failure, timeout, any non-2xx status, or a body without a `categories` array → the site treats the
list as unavailable (data-model "State per page"). No retry on the server; the visitor's "Tentar de novo"
link repeats the request.

## Site function

`getPublicServices(): Promise<PriceList | "unavailable">` in `src/lib/services.ts` (server-only), wrapping
`apiFetch("/v1/services")` without a token and `parsePriceList` from `src/lib/price-list.ts`.
