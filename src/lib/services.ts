import "server-only";
import { apiFetch } from "./api";
import { parsePriceList, type PriceList } from "./price-list";

/**
 * The public price list (API spec 046). Read at every visit, never cached (spec 012, research R1).
 *
 * Sends no token and reads no cookies: the list is public, and an expired token would make the API
 * answer 401 to a signed-in client (research R3). Any failure, or a body that is not a price list,
 * is "unavailable"; the page then says so instead of showing a partial list (research R7).
 */
export async function getPublicServices(): Promise<PriceList | "unavailable"> {
  try {
    const list = parsePriceList(await apiFetch<unknown>("/v1/services"));
    if (list) return list;
    console.error("GET /v1/services answered something that is not a price list");
  } catch (error) {
    console.error("GET /v1/services failed", error);
  }
  return "unavailable";
}
