/**
 * The price editor's Server Action (spec 013, research R3–R6, R9). The real access check runs: the role
 * comes from the API for the session's token, whatever the sign-in method (Google or password). `fetch`
 * is stubbed by route; cookies, redirects and `refresh` are mocked, as in the user list's action tests.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const jar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    set: vi.fn(),
  }),
}));

class Redirect extends Error {
  constructor(public readonly to: string) {
    super(`redirect ${to}`);
  }
}

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Redirect(to);
  },
}));

const refresh = vi.fn();
vi.mock("next/cache", () => ({ refresh: () => refresh() }));

const { savePriceAction } = await import("@/app/admin/precos/actions");
const { AMOUNT_MESSAGE, INITIAL_PRICE_EDIT_STATE, ORDER_MESSAGE } = await import("@/lib/price-edit");

type Call = { method: string; path: string; body?: unknown };
type Route = (call: Call) => Response | undefined;

const PRICE = 8;
const ORIGINAL = { kind: "fixed", amountCents: 5000 };

function json(status: number, body: unknown = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

let calls: Call[] = [];

/** Routes the API. The role check answers as an administrator unless told otherwise; a PUT echoes its body. */
function api(overrides: Route = () => undefined, role: "ADMINISTRATOR" | "CLIENT" = "ADMINISTRATOR") {
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = url.replace("http://api.test", "");
      const call: Call = { method: init?.method ?? "GET", path, body: init?.body ? JSON.parse(String(init.body)) : undefined };
      calls.push(call);
      const answer = overrides(call);
      if (answer) return answer;
      if (path.startsWith("/v1/accommodation-bookings")) return json(role === "ADMINISTRATOR" ? 200 : 403);
      if (call.method === "PUT" && path === `/v1/service-prices/${PRICE}`) {
        return json(200, { id: PRICE, size: "small", coat: "short", unit: "service", value: call.body });
      }
      return json(500, { error: "unexpected" });
    }),
  );
}

type Fields = Partial<Record<"kind" | "amount" | "min" | "max" | "original", string>>;

function form(fields: Fields) {
  const data = new FormData();
  const all = { kind: "fixed", amount: "50,00", min: "", max: "", original: JSON.stringify(ORIGINAL), ...fields };
  for (const [key, value] of Object.entries(all)) data.set(key, value);
  return data;
}

async function save(fields: Fields) {
  try {
    return await savePriceAction(PRICE, INITIAL_PRICE_EDIT_STATE, form(fields));
  } catch (error) {
    if (error instanceof Redirect) return { redirectedTo: error.to };
    throw error;
  }
}

const writes = () => calls.filter((call) => call.path.startsWith("/v1/service-prices"));

beforeEach(() => {
  jar.clear();
  jar.set("ept_at", "token-admin");
  refresh.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  // Whatever happened, the editor never asked the API for anything but a role check and a price PUT.
  for (const call of calls) {
    expect(call.path).not.toMatch(/withdraw|return|changes/);
    expect(["GET", "PUT"]).toContain(call.method);
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("saving (User Story 1)", () => {
  it("replaces the price with the typed value and refreshes the page", async () => {
    api();
    await expect(save({ amount: "55" })).resolves.toEqual({
      status: "saved",
      value: { kind: "fixed", amountCents: 5500 },
      display: "R$ 55,00",
    });
    expect(writes()).toEqual([{ method: "PUT", path: "/v1/service-prices/8", body: { kind: "fixed", amountCents: 5500 } }]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("changes the form of a price to a range and to 'a combinar'", async () => {
    api();
    await expect(save({ kind: "range", min: "300", max: "480,00" })).resolves.toMatchObject({
      status: "saved",
      display: "R$ 300,00 a R$ 480,00",
    });
    await expect(save({ kind: "on_request", amount: "" })).resolves.toMatchObject({ status: "saved", display: "A combinar" });
    expect(writes().map((w) => w.body)).toEqual([{ kind: "range", minCents: 30000, maxCents: 48000 }, { kind: "on_request" }]);
  });

  it("does not call the API when nothing changed", async () => {
    api();
    await expect(save({ amount: "50" })).resolves.toEqual({ status: "unchanged" });
    expect(writes()).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("refusals (User Story 2)", () => {
  const typed = { kind: "range", amount: "", min: "500", max: "400" };

  it("refuses invalid values before the API, keeping what was typed", async () => {
    api();
    await expect(save(typed)).resolves.toEqual({
      status: "error",
      values: typed,
      fieldErrors: { max: ORDER_MESSAGE },
    });
    await expect(save({ amount: "55,555" })).resolves.toMatchObject({ fieldErrors: { amount: AMOUNT_MESSAGE } });
    expect(writes()).toEqual([]);
  });

  it("shows the API's reason for a field", async () => {
    api(({ method }) =>
      method === "PUT" ? json(400, { error: "invalid_request", fields: { maxCents: "Motivo da API." } }) : undefined,
    );
    await expect(save({ kind: "range", min: "400", max: "500" })).resolves.toMatchObject({
      status: "error",
      values: { kind: "range", min: "400", max: "500" },
      fieldErrors: { max: "Motivo da API." },
    });
  });

  it("shows the API's reason about the whole value as a form message", async () => {
    api(({ method }) => (method === "PUT" ? json(400, { error: "invalid_request", fields: { kind: "Use fixed, range ou on_request." } }) : undefined));
    await expect(save({ amount: "55" })).resolves.toMatchObject({ formError: "Use fixed, range ou on_request.", fieldErrors: {} });
  });

  it("says the price no longer exists and refreshes the list", async () => {
    api(({ method }) => (method === "PUT" ? json(404, { error: "not_found" }) : undefined));
    await expect(save({ amount: "55" })).resolves.toMatchObject({
      status: "error",
      notFound: true,
      formError: "Este preço não existe mais. A lista foi atualizada.",
      values: { amount: "55" },
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("says when the API forbids it", async () => {
    api(({ method }) => (method === "PUT" ? json(403, { error: "forbidden" }) : undefined));
    await expect(save({ amount: "55" })).resolves.toMatchObject({ formError: "Você não tem permissão para fazer isso." });
  });

  it.each([
    ["the API fails", () => json(500, { error: "internal" })],
    ["the API cannot be reached", () => Promise.reject(new TypeError("fetch failed")) as unknown as Response],
  ])("keeps the typed values when %s", async (_, answer) => {
    api(({ method }) => (method === "PUT" ? answer() : undefined));
    await expect(save({ amount: "55" })).resolves.toMatchObject({
      status: "error",
      formError: "Não foi possível salvar agora. Tente novamente.",
      values: { amount: "55" },
    });
  });
});

describe("access (User Story 4, Principle III)", () => {
  it("refuses a signed-out caller without redirecting and without touching the price", async () => {
    jar.clear();
    api();
    await expect(save({ amount: "55" })).resolves.toMatchObject({
      status: "error",
      signIn: true,
      formError: "Sua sessão expirou. Entre de novo para salvar.",
      values: { amount: "55" },
    });
    expect(calls).toEqual([]);
  });

  it("refuses a client without touching the price", async () => {
    api(undefined, "CLIENT");
    await expect(save({ amount: "55" })).resolves.toMatchObject({
      status: "error",
      formError: "Você não tem permissão para fazer isso.",
    });
    expect(writes()).toEqual([]);
  });

  it("asks to sign in again when the token is no longer accepted", async () => {
    api(({ method }) => (method === "PUT" ? json(401, { error: "unauthorized" }) : undefined));
    await expect(save({ amount: "55" })).resolves.toMatchObject({ signIn: true, values: { amount: "55" } });
  });

  it("asks to sign in again when the role check finds the token expired", async () => {
    api(({ path }) => (path.startsWith("/v1/accommodation-bookings") ? json(401, {}) : undefined));
    await expect(save({ amount: "55" })).resolves.toMatchObject({ signIn: true });
    expect(writes()).toEqual([]);
  });
});
