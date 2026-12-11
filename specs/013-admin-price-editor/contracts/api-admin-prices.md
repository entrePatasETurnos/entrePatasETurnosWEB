# API Contract Relied On: administrator prices (API spec 046)

Source of truth: `entrePatasETurnosAPI/specs/046-service-prices/contracts/rest-api.md`. Only these two calls are used.
Both send `Authorization: Bearer <administrator access token>`; the token stays on the server.

## `GET /v1/services/all`

Same shape as `GET /v1/services`, with every service (withdrawn included). Each service adds `offered` and
`_links` (`self`, `withdraw` or `return`); each price adds `_links` (`self`, `edit`, `history`). The site keeps
`offered` and ignores every `_links` (research R10).

| Answer | Site |
|---|---|
| 200 | parsed with `parsePriceList` |
| 401 / 403 | page already guarded by `requireRole`; treated as a load failure if it happens |
| other, network, bad body | load failure: "Não foi possível carregar os preços." + "Tentar de novo" |

## `PUT /v1/service-prices/{id}`

Body: exactly one price value, amounts in integer centavos:

```json
{ "kind": "fixed", "amountCents": 5500 }
{ "kind": "range", "minCents": 30000, "maxCents": 48000 }
{ "kind": "on_request" }
```

| Answer | Site |
|---|---|
| 200 with the price | `saved` with its value |
| 400 `{"error":"invalid_request","fields":{…}}` | field messages as sent (research R9) |
| 401 | session expired message, values kept |
| 403 | "Você não tem permissão para fazer isso." |
| 404 | "Este preço não existe mais. A lista foi atualizada." + refresh |
| other, network | "Não foi possível salvar agora. Tente novamente." |

Saving the value already there is `200` and records nothing; the site does not send it at all (research R4).

## Not used

`GET /v1/services/{id}`, `PUT /v1/services/{id}/withdraw`, `PUT /v1/services/{id}/return`,
`GET /v1/service-prices/{id}`, `GET /v1/service-prices/{id}/changes`.

## Site functions (`src/lib/admin-prices.ts`, server-only)

- `listAllServices(token): Promise<PriceList>` — throws `ApiError` / `Error("bad body")` on failure.
- `updatePrice(token, id, value): Promise<Price>` — throws `ApiError` on non-2xx.
