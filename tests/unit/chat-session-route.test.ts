/** POST /api/chat/session: how Nerinho's chat tells an expired session from a network drop. */
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/chat/session/route";
import { COOKIE } from "@/lib/session";

function post(cookie?: string) {
  return new NextRequest("http://site.test/api/chat/session", {
    method: "POST",
    headers: cookie ? { cookie } : {},
  });
}

function api(status: number) {
  return new Response(JSON.stringify(status === 200 ? { id: 1 } : { error: "x" }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("POST /api/chat/session", () => {
  it("answers 401 without asking the API when there is no session", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(post());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "session_expired" });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers 204 when the API accepts the token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(api(200));
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(post(`${COOKIE.access}=tok`));

    expect(response.status).toBe(204);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/v1/users/me");
    expect(init.headers.Authorization).toBe("Bearer tok");
  });

  it.each([401, 403])("answers 401 when the API answers %s", async (status) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(api(status)));
    expect((await POST(post(`${COOKIE.access}=tok`))).status).toBe(401);
  });

  it("answers 503 when the API fails or cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(api(500)));
    expect((await POST(post(`${COOKIE.access}=tok`))).status).toBe(503);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    expect((await POST(post(`${COOKIE.access}=tok`))).status).toBe(503);
  });
});
