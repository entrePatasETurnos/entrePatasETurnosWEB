import { describe, expect, it } from "vitest";
import { chatReducer, deserialize, initialState, serialize, STORED_MESSAGES_MAX, type ChatState } from "@/lib/chat/state";

const at = "2026-12-08T12:00:00.000Z";

function sent(state: ChatState = initialState(), id = "a", text = "Oi"): ChatState {
  return chatReducer(state, { type: "send", id, text, at });
}

describe("chatReducer", () => {
  it("starts minimized, connecting and empty (FR-015)", () => {
    expect(initialState()).toEqual({ messages: [], open: false, unread: 0, connection: "connecting", pendingId: null, draft: null });
  });

  it("greets only an empty conversation", () => {
    const greeted = chatReducer(initialState(), { type: "greet", text: "Au au!", at });
    expect(greeted.messages).toEqual([{ id: "greeting", author: "nerinho", kind: "greeting", text: "Au au!", at }]);
    expect(chatReducer(greeted, { type: "greet", text: "De novo", at })).toBe(greeted);
  });

  it("adds a pending message and allows only one at a time (FR-008)", () => {
    const one = sent();
    expect(one.pendingId).toBe("a");
    expect(one.messages[0]).toMatchObject({ id: "a", author: "person", status: "pending", text: "Oi" });
    expect(chatReducer(one, { type: "send", id: "b", text: "Outra", at })).toBe(one);
  });

  it("answers a message with Nerinho's reply", () => {
    const answered = chatReducer({ ...sent(), open: true }, { type: "reply", id: "a", text: "Olá!", finish: "complete", at });
    expect(answered.pendingId).toBeNull();
    expect(answered.messages).toEqual([
      expect.objectContaining({ id: "a", status: "answered" }),
      { id: "a:reply", author: "nerinho", kind: "text", text: "Olá!", at, replyTo: "a", finish: "complete" },
    ]);
    expect(answered.unread).toBe(0);
  });

  it("collects the answer while it is written, and clears it when it ends", () => {
    let state = chatReducer(sent(), { type: "activity", id: "a", label: "Consultando…" });
    expect(state.draft).toEqual({ text: "", activity: "Consultando…" });
    state = chatReducer(state, { type: "delta", id: "a", text: "Olá, " });
    state = chatReducer(state, { type: "delta", id: "a", text: "Ana" });
    expect(state.draft).toEqual({ text: "Olá, Ana", activity: null });
    expect(chatReducer(state, { type: "delta", id: "old", text: "x" })).toBe(state);
    expect(serialize(state)).not.toContain("Olá, Ana");

    expect(chatReducer(state, { type: "reply", id: "a", text: "Olá, Ana", finish: "complete", at }).draft).toBeNull();
    expect(chatReducer(state, { type: "error", id: "a", code: "timeout" }).draft).toBeNull();
    expect(chatReducer(state, { type: "typing", id: "a" }).draft).toBeNull();
  });

  it("keeps a stopped answer, or just the question when nothing was written", () => {
    const partial = chatReducer(sent(), { type: "reply", id: "a", text: "Era", finish: "cancelled", at });
    expect(partial.messages[1]).toMatchObject({ text: "Era", finish: "cancelled" });

    const empty = chatReducer(sent(), { type: "reply", id: "a", text: "", finish: "cancelled", at });
    expect(empty).toMatchObject({ pendingId: null, unread: 0 });
    expect(empty.messages).toEqual([expect.objectContaining({ id: "a", status: "answered" })]);
  });

  it("ignores a reply for an unknown or already answered message", () => {
    const state = sent();
    expect(chatReducer(state, { type: "reply", id: "zzz", text: "x", finish: "complete", at })).toBe(state);
    const answered = chatReducer(state, { type: "reply", id: "a", text: "x", finish: "complete", at });
    expect(chatReducer(answered, { type: "reply", id: "a", text: "y", finish: "complete", at })).toBe(answered);
  });

  it("marks a message failed, with the code, and frees the composer", () => {
    const failed = chatReducer(sent(), { type: "error", id: "a", code: "busy", retryAfter: 5 });
    expect(failed.pendingId).toBeNull();
    expect(failed.messages[0]).toMatchObject({ status: "failed", failure: { code: "busy", retryAfter: 5 } });
  });

  it("applies an error without id to the pending message", () => {
    const failed = chatReducer(sent(), { type: "error", code: "invalid" });
    expect(failed.messages[0]).toMatchObject({ status: "failed", failure: { code: "invalid" } });
  });

  it("retries a failed message", () => {
    const failed = chatReducer(sent(), { type: "error", id: "a", code: "unavailable" });
    const retried = chatReducer(failed, { type: "retry", id: "a" });
    expect(retried.pendingId).toBe("a");
    expect(retried.messages[0]).toMatchObject({ status: "pending", failure: undefined });
    expect(chatReducer(retried, { type: "retry", id: "a" })).toBe(retried);
  });

  it("tracks the connection", () => {
    const state = chatReducer(initialState(), { type: "connection", value: "connected" });
    expect(state.connection).toBe("connected");
    expect(chatReducer(state, { type: "connection", value: "connected" })).toBe(state);
  });

  it("counts replies that arrive while minimized and clears them on open (FR-016)", () => {
    let state = sent(initialState());
    state = chatReducer(state, { type: "reply", id: "a", text: "1", finish: "complete", at });
    state = sent(state, "b");
    state = chatReducer(state, { type: "reply", id: "b", text: "2", finish: "complete", at });
    expect(state.unread).toBe(2);
    state = chatReducer(state, { type: "open" });
    expect(state).toMatchObject({ open: true, unread: 0 });
    const minimized = chatReducer(state, { type: "minimize" });
    expect(minimized.open).toBe(false);
    expect(minimized.messages).toBe(state.messages);
  });
});

describe("serialize / deserialize", () => {
  it("keeps messages, open and unread, but not the connection", () => {
    let state = chatReducer(sent(), { type: "reply", id: "a", text: "Olá", finish: "complete", at });
    state = { ...state, unread: 3, open: false, connection: "connected" };
    const restored = deserialize(serialize(state));
    expect(restored).toEqual({ messages: state.messages, open: false, unread: 3 });
    expect(initialState(restored).connection).toBe("connecting");
  });

  it("keeps open: true", () => {
    expect(deserialize(serialize({ ...initialState(), open: true }))?.open).toBe(true);
  });

  it("turns a message pending at unload into a failed one", () => {
    const restored = deserialize(serialize(sent()));
    expect(restored?.messages[0]).toMatchObject({ status: "failed", failure: { code: "unavailable" } });
  });

  it(`stores at most the newest ${STORED_MESSAGES_MAX} messages`, () => {
    const messages = Array.from({ length: STORED_MESSAGES_MAX + 10 }, (_, i) => ({
      id: `n${i}`,
      author: "nerinho" as const,
      kind: "notice" as const,
      text: `${i}`,
      at,
    }));
    const restored = deserialize(serialize({ ...initialState(), messages }));
    expect(restored?.messages).toHaveLength(STORED_MESSAGES_MAX);
    expect(restored?.messages[0].id).toBe("n10");
  });

  it.each([null, "", "{bad", "[]", '{"messages":"x"}'])("returns null for %j", (raw) => {
    expect(deserialize(raw)).toBeNull();
  });
});
