/**
 * Spec 012: the price pages read the public list without a token (constitution Principle III: the
 * pages must not depend on the session) and turn every failure into "unavailable" (Principle II).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicServices } from "@/lib/services";
import { seedServices } from "./fixtures/seed-services";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getPublicServices", () => {
  it("asks the API for the public list without any token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, seedServices()));
    vi.stubGlobal("fetch", fetchMock);

    const list = await getPublicServices();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/v1/services");
    expect(init.method).toBe("GET");
    expect(Object.keys(init.headers).map((h) => h.toLowerCase())).not.toContain("authorization");
    expect(init.cache).toBe("no-store");
    expect(list).not.toBe("unavailable");
    if (list === "unavailable") return;
    expect(list.categories.flatMap((c) => c.services).flatMap((s) => s.prices)).toHaveLength(55);
  });

  it.each([
    ["the API refuses", () => json(401, { error: "unauthorized" })],
    ["the API fails", () => json(500, { error: "internal" })],
    ["the body is not JSON", () => new Response("<html>", { status: 200 })],
    ["the body is not a price list", () => json(200, {})],
  ])("is unavailable when %s", async (_, answer) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(answer()));
    expect(await getPublicServices()).toBe("unavailable");
  });

  it("is unavailable when the API cannot be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    expect(await getPublicServices()).toBe("unavailable");
  });
});
