/**
 * Spec 013: the two API calls the administrator's price editor makes, and nothing else (research R10).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { listAllServices, updatePrice } from "@/lib/admin-prices";
import { ApiError } from "@/lib/api";
import { seedServices } from "./fixtures/seed-services";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function stub(answer: Response) {
  const fetchMock = vi.fn().mockResolvedValue(answer);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("listAllServices", () => {
  it("reads every service with the administrator's token, withdrawn ones kept", async () => {
    const body = seedServices();
    (body.categories[2].services[1] as { offered?: boolean }).offered = false;
    const fetchMock = stub(json(200, body));

    const list = await listAllServices("tok");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/v1/services/all");
    expect(init.method).toBe("GET");
    expect(init.headers.Authorization).toBe("Bearer tok");
    const hotel = list.categories[2].services;
    expect(hotel[1]).toMatchObject({ code: "hotel-educational", offered: false });
    expect(hotel[0].offered).toBe(true);
  });

  it("throws when the API fails or answers nonsense", async () => {
    stub(json(500, { error: "internal" }));
    await expect(listAllServices("tok")).rejects.toBeInstanceOf(ApiError);
    stub(json(200, {}));
    await expect(listAllServices("tok")).rejects.toThrow();
  });
});

describe("updatePrice", () => {
  const saved = (value: unknown) => ({ id: 8, size: "small", coat: "short", unit: "service", value, _links: {} });

  it.each([
    [{ kind: "fixed", amountCents: 5500 }],
    [{ kind: "range", minCents: 30000, maxCents: 48000 }],
    [{ kind: "on_request" }],
  ] as const)("sends %j as the whole new value", async (value) => {
    const fetchMock = stub(json(200, saved(value)));

    const price = await updatePrice("tok", 8, value);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/v1/service-prices/8");
    expect(init.method).toBe("PUT");
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(JSON.parse(init.body)).toEqual(value);
    expect(price).toMatchObject({ id: 8, value });
  });

  it("throws the API's refusal", async () => {
    stub(json(400, { error: "invalid_request", fields: { maxCents: "O valor máximo deve ser maior que o mínimo." } }));
    const refusal = await updatePrice("tok", 8, { kind: "range", minCents: 2, maxCents: 3 }).catch((e) => e);
    expect(refusal).toBeInstanceOf(ApiError);
    expect(refusal.status).toBe(400);
  });
});
