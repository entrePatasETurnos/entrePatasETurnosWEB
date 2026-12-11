import { describe, expect, it } from "vitest";
import { HISTORY_MAX, MESSAGE_MAX, parseClientFrame, parseServerFrame } from "@/lib/chat/protocol";

const ask = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ type: "ask", id: "abc-1", message: "Oi", history: [], ...over });

describe("parseClientFrame", () => {
  it("accepts a valid ask and trims the message", () => {
    const result = parseClientFrame(
      ask({ message: "  Quais serviços?  ", history: [{ role: "user", text: "Oi" }, { role: "assistant", text: "Olá" }] }),
    );
    expect(result).toEqual({
      ok: true,
      frame: {
        type: "ask",
        id: "abc-1",
        message: "Quais serviços?",
        history: [
          { role: "user", text: "Oi" },
          { role: "assistant", text: "Olá" },
        ],
      },
    });
  });

  it("treats a missing history as empty", () => {
    const result = parseClientFrame(JSON.stringify({ type: "ask", id: "a", message: "Oi" }));
    expect(result).toMatchObject({ ok: true, frame: { history: [] } });
  });

  it.each([
    ["empty message", { message: "" }],
    ["whitespace message", { message: "   " }],
    ["too long message", { message: "x".repeat(MESSAGE_MAX + 1) }],
    ["non-string message", { message: 3 }],
    ["extra top-level field", { extra: true }],
    ["too much history", { history: Array.from({ length: HISTORY_MAX + 1 }, () => ({ role: "user", text: "a" })) }],
    ["system role", { history: [{ role: "system", text: "a" }] }],
    ["extra field in history", { history: [{ role: "user", text: "a", tool: "x" }] }],
    ["empty history text", { history: [{ role: "user", text: "" }] }],
    ["history not array", { history: "x" }],
  ])("refuses %s, keeping the id", (_name, over) => {
    expect(parseClientFrame(ask(over))).toEqual({ ok: false, id: "abc-1" });
  });

  it("accepts a message of exactly the limit", () => {
    expect(parseClientFrame(ask({ message: "x".repeat(MESSAGE_MAX) })).ok).toBe(true);
  });

  it.each([
    ["bad id", ask({ id: "has space" })],
    ["no id", JSON.stringify({ type: "ask", message: "Oi" })],
    ["not JSON", "{oops"],
    ["array", "[]"],
  ])("refuses %s without an id", (_name, raw) => {
    expect(parseClientFrame(raw)).toEqual({ ok: false });
  });

  it("accepts a stop, and nothing more in it", () => {
    expect(parseClientFrame('{"type":"stop","id":"a"}')).toEqual({ ok: true, frame: { type: "stop", id: "a" } });
    expect(parseClientFrame('{"type":"stop","id":"a","x":1}')).toEqual({ ok: false, id: "a" });
    expect(parseClientFrame('{"type":"stop"}')).toEqual({ ok: false });
  });

  it("refuses an unknown type but reports its id", () => {
    expect(parseClientFrame(JSON.stringify({ type: "hello", id: "x1" }))).toEqual({ ok: false, id: "x1" });
  });
});

describe("parseServerFrame", () => {
  it("reads every server frame", () => {
    expect(parseServerFrame('{"type":"ready"}')).toEqual({ type: "ready" });
    expect(parseServerFrame('{"type":"typing","id":"a"}')).toEqual({ type: "typing", id: "a" });
    expect(parseServerFrame('{"type":"reply","id":"a","text":"Oi","finish":"limit"}')).toEqual({
      type: "reply",
      id: "a",
      text: "Oi",
      finish: "limit",
    });
    expect(parseServerFrame('{"type":"activity","id":"a","label":"Consultando…"}')).toEqual({
      type: "activity",
      id: "a",
      label: "Consultando…",
    });
    expect(parseServerFrame('{"type":"delta","id":"a","text":" O"}')).toEqual({ type: "delta", id: "a", text: " O" });
    expect(parseServerFrame('{"type":"reply","id":"a","text":"","finish":"cancelled"}')).toMatchObject({
      finish: "cancelled",
    });
    expect(parseServerFrame('{"type":"reply","id":"a","text":"Oi"}')).toMatchObject({ finish: "complete" });
    expect(parseServerFrame('{"type":"error","id":"a","code":"busy","retryAfter":5}')).toEqual({
      type: "error",
      id: "a",
      code: "busy",
      retryAfter: 5,
    });
    expect(parseServerFrame('{"type":"error","code":"invalid"}')).toEqual({ type: "error", code: "invalid" });
    expect(parseServerFrame('{"type":"reauth","id":"a"}')).toEqual({ type: "reauth", id: "a" });
    expect(parseServerFrame('{"type":"reauth"}')).toEqual({ type: "reauth" });
  });

  it.each(["garbage", "null", '{"type":"nope"}', '{"type":"error","code":"weird"}', '{"type":"reply","id":"a"}', '{"type":"delta","id":"a"}'])(
    "returns null for %s",
    (raw) => {
      expect(parseServerFrame(raw)).toBeNull();
    },
  );
});
