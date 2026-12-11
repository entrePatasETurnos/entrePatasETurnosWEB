/**
 * The proxy's signed-out handling. These cases are the constitution's Principle III check that
 * signed-out users cannot reach protected features (/painel, /admin, /app), and they run on every
 * pull request and push in the CI "Checks" box.
 */
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { config, proxy } from "@/proxy";
import { COOKIE } from "@/lib/session";

const SITE = "http://site.test";

function request(path: string, cookies: Record<string, string> = {}) {
  const cookie = Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
  return new NextRequest(SITE + path, { headers: cookie ? { cookie } : {} });
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function redirectTarget(response: Response) {
  const location = response.headers.get("location");
  if (!location) throw new Error(`expected a redirect, got status ${response.status}`);
  const url = new URL(location);
  return { pathname: url.pathname, de: url.searchParams.get("de") };
}

const session = {
  sessionId: 7,
  accessToken: "new-access",
  accessTokenExpiresAt: "2030-01-01T00:15:00Z",
  expiresIn: 900,
  refreshToken: "new-refresh",
  refreshTokenExpiresAt: "2030-01-31T00:00:00Z",
  userId: 1,
  userEmail: "tutor@example.com",
  userName: "Tutor",
  deviceName: "test",
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("signed-out visitors of protected routes", () => {
  it("sends /painel to /entrar without a return path", async () => {
    const response = await proxy(request("/painel"));
    expect(response.status).toBe(307);
    expect(redirectTarget(response)).toEqual({ pathname: "/entrar", de: null });
  });

  it.each([
    ["/admin", "/admin"],
    ["/admin/reservas?x=1", "/admin/reservas?x=1"],
    ["/admin/hospedagens?status=approved", "/admin/hospedagens?status=approved"],
    ["/admin/precos?grupo=hotel", "/admin/precos?grupo=hotel"],
    ["/app", "/app"],
    ["/app/pets", "/app/pets"],
  ])("sends %s to /entrar and remembers where they were going", async (path, de) => {
    const response = await proxy(request(path));
    expect(response.status).toBe(307);
    expect(redirectTarget(response)).toEqual({ pathname: "/entrar", de });
  });

  it("does not call the API when there is no session at all", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await proxy(request("/admin"));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("expired access token", () => {
  const stale = { [COOKIE.refresh]: "old-refresh", [COOKIE.session]: "7" };

  it("signs the visitor out when the API rejects the refresh token", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(401, { error: "invalid_refresh_token" })));

    const response = await proxy(request("/admin", stale));

    expect(response.status).toBe(307);
    expect(redirectTarget(response).pathname).toBe("/entrar");
    const cleared = response.headers.getSetCookie().join("\n");
    for (const name of Object.values(COOKIE)) {
      expect(cleared).toMatch(new RegExp(`${name}=;`));
    }
  });

  it("renews the session and lets the request through when the refresh succeeds", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, session));
    vi.stubGlobal("fetch", fetchMock);

    const response = await proxy(request("/admin", stale));

    expect(response.headers.get("location")).toBeNull();
    expect(response.cookies.get(COOKIE.access)?.value).toBe("new-access");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/v1/auth/sessions/7/refresh",
      expect.objectContaining({ method: "POST" }),
    );
  });
});

describe("the sign-in page", () => {
  it("sends a signed-in visitor on to /painel", async () => {
    const response = await proxy(request("/entrar", { [COOKIE.access]: "token" }));
    expect(response.status).toBe(307);
    expect(redirectTarget(response).pathname).toBe("/painel");
  });

  it("shows the page to a signed-out visitor", async () => {
    const response = await proxy(request("/entrar"));
    expect(response.headers.get("location")).toBeNull();
  });
});

describe("the registration page (spec 009)", () => {
  it("sends a signed-in visitor on to /painel", async () => {
    const response = await proxy(request("/cadastro", { [COOKIE.access]: "token" }));
    expect(response.status).toBe(307);
    expect(redirectTarget(response).pathname).toBe("/painel");
  });

  it("shows the page to a signed-out visitor", async () => {
    const response = await proxy(request("/cadastro"));
    expect(response.headers.get("location")).toBeNull();
  });
});

describe("the price pages (spec 012)", () => {
  /** "/admin/:path*" → /^\/admin(?:\/.*)?$/, the only pattern form the matcher uses. */
  function matches(pattern: string, path: string) {
    const source = pattern.replace(/\/:path\*$/, "(?:/.*)?");
    return new RegExp(`^${source}$`).test(path);
  }

  it("are not behind the proxy: no session is needed or renewed to read prices", () => {
    for (const path of ["/precos", "/precos/creche", "/precos/banho-e-tosa", "/precos/hotel"]) {
      expect(config.matcher.some((pattern) => matches(pattern, path))).toBe(false);
    }
  });

  it("keeps the protected areas behind the proxy", () => {
    for (const path of ["/admin", "/admin/usuarios", "/app", "/painel"]) {
      expect(config.matcher.some((pattern) => matches(pattern, path))).toBe(true);
    }
  });

  it("would not redirect a visitor with an expired session even if it ran", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(401, { error: "invalid_refresh_token" })));
    const response = await proxy(request("/precos/hotel", { [COOKIE.refresh]: "old-refresh", [COOKIE.session]: "7" }));
    expect(response.headers.get("location")).toBeNull();
  });
});

describe("Nerinho's session check (spec 012)", () => {
  const stale = { [COOKIE.refresh]: "old-refresh", [COOKIE.session]: "7" };

  it("renews an expired access cookie and lets the request reach the handler", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, session)));

    const response = await proxy(request("/api/chat/session", stale));

    expect(response.headers.get("location")).toBeNull();
    expect(response.cookies.get(COOKIE.access)?.value).toBe("new-access");
  });

  it("never redirects it to the sign-in page: the handler answers 401 itself", async () => {
    expect((await proxy(request("/api/chat/session"))).headers.get("location")).toBeNull();

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(401, { error: "invalid_refresh_token" })));
    expect((await proxy(request("/api/chat/session", stale))).headers.get("location")).toBeNull();
  });
});
