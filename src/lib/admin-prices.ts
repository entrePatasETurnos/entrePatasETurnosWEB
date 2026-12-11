import "server-only";
import { apiFetch } from "./api";
import { parsePrice, parsePriceList, type Price, type PriceList, type Value } from "./price-list";

/**
 * The administrator's side of the price list (API spec 046, spec 013). Only two calls exist on purpose:
 * read every service, and replace one price's value. Nothing here creates, deletes, withdraws or returns
 * anything (research R10).
 */

/** Every service, withdrawn ones included (`offered: false`). Throws when the API fails or answers nonsense. */
export async function listAllServices(token: string): Promise<PriceList> {
  const list = parsePriceList(await apiFetch<unknown>("/v1/services/all", { token }));
  if (!list) throw new Error("GET /v1/services/all answered something that is not a price list");
  return list;
}

function body(value: Value) {
  switch (value.kind) {
    case "fixed":
      return { kind: "fixed", amountCents: value.amountCents };
    case "range":
      return { kind: "range", minCents: value.minCents, maxCents: value.maxCents };
    case "on_request":
      return { kind: "on_request" };
  }
}

/** Replaces one price's kind and amounts at once. Throws `ApiError` when the API refuses. */
export async function updatePrice(token: string, id: number, value: Value): Promise<Price> {
  const answer = await apiFetch<unknown>(`/v1/service-prices/${id}`, { method: "PUT", token, body: body(value) });
  const price = parsePrice(answer);
  if (!price) throw new Error(`PUT /v1/service-prices/${id} answered something that is not a price`);
  return price;
}
