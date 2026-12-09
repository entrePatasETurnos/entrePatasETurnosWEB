/**
 * Who may open the chat socket (contracts/chat-ws.md "Upgrade decision", constitution III):
 * only a page of this site, carrying a session the API accepts.
 */
import { afterEach, describe, expect, it } from "vitest";
import { readAccessToken, tokenExpiry } from "@/chat-gateway/auth";
import { loadConfig } from "@/chat-gateway/config";
import { API, connect, defaultHandler, json, startGateway, tokenWithExp } from "./chat-gateway-harness";

let stop: (() => Promise<void>) | undefined;
afterEach(async () => {
  await stop?.();
  stop = undefined;
});

async function gateway(handler = defaultHandler()) {
  const started = await startGateway(handler);
  stop = started.close;
  return started;
}

describe("chat gateway upgrade", () => {
  it("accepts a page of the site with a valid session and says ready", async () => {
    const { url, fetchMock } = await gateway();
    const result = await connect(url, { cookie: "other=1; ept_at=tok-123; ept_sid=9" });

    expect("client" in result).toBe(true);
    if (!("client" in result)) return;
    expect(await result.client.next()).toEqual({ type: "ready" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchMock.mock.calls[0];
    expect(calledUrl).toBe(`${API}/v1/users/me`);
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer tok-123");
    result.client.ws.close();
  });

  it("answers 404 to any other path", async () => {
    const { base } = await gateway();
    expect(await connect(`${base}/other`)).toEqual({ status: 404 });
  });

  it.each([
    ["another website", "http://evil.test"],
    ["no Origin at all", null],
  ])("refuses %s with 403 without asking the API", async (_name, origin) => {
    const { url, fetchMock } = await gateway();
    expect(await connect(url, { origin })).toEqual({ status: 403 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["no cookie", null],
    ["no session cookie", "ept_name=Ana"],
    ["an empty session cookie", "ept_at="],
  ])("refuses %s with 401 without asking the API", async (_name, cookie) => {
    const { url, fetchMock } = await gateway();
    expect(await connect(url, { cookie })).toEqual({ status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403])("refuses a token the API answers %s to, with 401", async (status) => {
    const { url } = await gateway(() => json(status, { error: "unauthorized" }));
    expect(await connect(url)).toEqual({ status: 401 });
  });

  it("answers 503 when the API fails or cannot be reached", async () => {
    const failing = await gateway(() => json(500, {}));
    expect(await connect(failing.url)).toEqual({ status: 503 });
    await stop?.();

    const unreachable = await gateway(() => {
      throw new TypeError("fetch failed");
    });
    expect(await connect(unreachable.url)).toEqual({ status: 503 });
  });
});

describe("readAccessToken", () => {
  it("finds the session token among other cookies and decodes it", () => {
    expect(readAccessToken("a=1; ept_at=abc.def; ept_rt=zzz")).toBe("abc.def");
    expect(readAccessToken("ept_at=a%2Eb")).toBe("a.b");
    expect(readAccessToken("xept_at=1")).toBeNull();
    expect(readAccessToken(undefined)).toBeNull();
    expect(readAccessToken("ept_at=")).toBeNull();
  });
});

describe("tokenExpiry", () => {
  it("reads exp in milliseconds, and null for anything else", () => {
    expect(tokenExpiry(tokenWithExp(1_700_000_000))).toBe(1_700_000_000_000);
    expect(tokenExpiry("garbage")).toBeNull();
    expect(tokenExpiry("a.%%%.c")).toBeNull();
  });
});

describe("loadConfig", () => {
  const env = {
    API_BASE_URL: "http://api/",
    AGENT_CHAT_URL: "http://agent/api/chat",
    CHAT_ALLOWED_ORIGINS: " https://www.example.com , http://localhost:3000 ",
  };

  it("reads the variables with defaults", () => {
    expect(loadConfig(env)).toEqual({
      apiBaseUrl: "http://api",
      agentChatUrl: "http://agent/api/chat",
      allowedOrigins: ["https://www.example.com", "http://localhost:3000"],
      port: 3001,
      host: "0.0.0.0",
    });
  });

  it.each(["API_BASE_URL", "AGENT_CHAT_URL", "CHAT_ALLOWED_ORIGINS"])("refuses to start without %s", (name) => {
    expect(() => loadConfig({ ...env, [name]: "" })).toThrow(name);
  });
});
