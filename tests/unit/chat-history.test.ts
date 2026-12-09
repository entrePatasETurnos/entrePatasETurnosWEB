import { describe, expect, it } from "vitest";
import { buildHistory, type ChatMessage } from "@/lib/chat/history";

const at = "2026-12-08T12:00:00.000Z";
const person = (id: string, text: string, status: ChatMessage["status"] = "answered"): ChatMessage => ({
  id,
  author: "person",
  kind: "text",
  text,
  at,
  status,
});
const reply = (id: string, text: string): ChatMessage => ({
  id: `${id}:reply`,
  author: "nerinho",
  kind: "text",
  text,
  at,
  replyTo: id,
  finish: "complete",
});

describe("buildHistory", () => {
  it("keeps answered exchanges in order and leaves out site-written text (FR-030)", () => {
    const messages: ChatMessage[] = [
      { id: "greeting", author: "nerinho", kind: "greeting", text: "Au au!", at },
      person("a", "Oi"),
      reply("a", "Olá!"),
      person("b", "Falhou", "failed"),
      { id: "n1", author: "nerinho", kind: "notice", text: "Reconectando", at },
      person("c", "Quais serviços?"),
      reply("c", "Hotel e banho."),
      person("d", "Ainda esperando", "pending"),
    ];
    expect(buildHistory(messages)).toEqual([
      { role: "user", text: "Oi" },
      { role: "assistant", text: "Olá!" },
      { role: "user", text: "Quais serviços?" },
      { role: "assistant", text: "Hotel e banho." },
    ]);
  });

  it("is empty for a new conversation", () => {
    expect(buildHistory([{ id: "greeting", author: "nerinho", kind: "greeting", text: "Au!", at }])).toEqual([]);
  });

  it("skips an answered message whose reply is missing", () => {
    expect(buildHistory([person("a", "Oi")])).toEqual([]);
  });

  it("keeps at most the last 50 items, starting on a user turn", () => {
    const messages = Array.from({ length: 30 }, (_, i) => [person(`m${i}`, `q${i}`), reply(`m${i}`, `r${i}`)]).flat();
    const history = buildHistory(messages);
    expect(history).toHaveLength(50);
    expect(history[0]).toEqual({ role: "user", text: "q5" });
    expect(history[49]).toEqual({ role: "assistant", text: "r29" });
  });
});
