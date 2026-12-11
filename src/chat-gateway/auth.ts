import { createHash } from "node:crypto";

/**
 * Who may open the chat socket (research R2). The browser sends the httpOnly session cookie with
 * the upgrade; the API, not this process, decides whether its token is valid.
 */

/** Same name as COOKIE.access in src/lib/session.ts (that module is server-only, so not imported). */
export const ACCESS_COOKIE = "ept_at";

/**
 * Cookies travel with every request to the site, even one started by another website's script, so
 * the Origin check is what stops cross-site WebSocket hijacking. Exact match only.
 */
export function isAllowedOrigin(origin: string | undefined, allowed: readonly string[]): boolean {
  return typeof origin === "string" && allowed.includes(origin);
}

export function readAccessToken(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() !== ACCESS_COOKIE) continue;
    const raw = part.slice(eq + 1).trim();
    if (!raw) return null;
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return null;
}

export type TokenCheck = "ok" | "unauthorized" | "unavailable";

export async function checkToken(
  apiBaseUrl: string,
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<TokenCheck> {
  try {
    const response = await fetchImpl(`${apiBaseUrl}/v1/users/me`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    // The body is not needed; release it.
    await response.body?.cancel().catch(() => undefined);
    if (response.ok) return "ok";
    if (response.status === 401 || response.status === 403) return "unauthorized";
    return "unavailable";
  } catch {
    return "unavailable";
  }
}

/**
 * The token's `exp` in milliseconds, read without verifying the signature: only a hint for when to
 * ask the browser to renew. Validity is always decided by the API and the agent.
 */
export function tokenExpiry(token: string): number | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: unknown };
    return typeof data.exp === "number" ? data.exp * 1000 : null;
  } catch {
    return null;
  }
}

/** A stable, non-reversible key for counting connections per token. */
export function tokenKey(token: string): string {
  return createHash("sha256").update(token).digest("hex").slice(0, 16);
}
