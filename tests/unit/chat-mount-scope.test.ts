/**
 * Nerinho exists only in the signed-in areas (FR-001, FR-002; constitution III): only the /app and
 * /admin layouts may mount the chat, and its session check must sit behind the proxy.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { config } from "@/proxy";

const ROOT = join(__dirname, "..", "..");
const APP_DIR = join(ROOT, "src", "app");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(tsx?|jsx?)$/.test(name) ? [path] : [];
  });
}

const CHAT_REFERENCE = /components\/chat|ChatMount|NerinhoChat/;

describe("where the chat is mounted", () => {
  it("is referenced only by the /app and /admin layouts", () => {
    const users = files(APP_DIR)
      .filter((path) => CHAT_REFERENCE.test(readFileSync(path, "utf8")))
      .map((path) => relative(ROOT, path))
      .sort();
    expect(users).toEqual(["src/app/admin/layout.tsx", "src/app/app/layout.tsx"]);
  });

  it("is not in the root layout or any signed-out page", () => {
    const publicFiles = [
      join(APP_DIR, "layout.tsx"),
      join(APP_DIR, "page.tsx"),
      ...files(join(APP_DIR, "entrar")),
      ...files(join(APP_DIR, "cadastro")),
    ];
    for (const path of publicFiles) {
      expect(readFileSync(path, "utf8"), relative(ROOT, path)).not.toMatch(CHAT_REFERENCE);
    }
  });

  it("checks the session behind the proxy, which renews it", () => {
    expect(config.matcher).toContain("/api/chat/session");
  });
});
