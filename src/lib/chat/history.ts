import type { ErrorCode, Finish, HistoryItem } from "./protocol";
import { HISTORY_MAX } from "./protocol";

/** One line of the visible conversation (data-model.md "ChatMessage"). */
export type ChatMessage = {
  id: string;
  author: "person" | "nerinho";
  /** greeting and notice are written by the site and never sent to the assistant (FR-030). */
  kind: "text" | "greeting" | "notice";
  text: string;
  /** ISO time. */
  at: string;
  /** Person messages only. */
  status?: "pending" | "answered" | "failed";
  failure?: { code: ErrorCode; retryAfter?: number };
  /** Nerinho replies only: the id of the person message it answers. */
  replyTo?: string;
  finish?: Finish;
};

/**
 * The context sent with an ask (research R6): only answered exchanges, oldest first, at most the
 * assistant's limit, and never starting on an assistant turn.
 */
export function buildHistory(messages: readonly ChatMessage[]): HistoryItem[] {
  const replies = new Map<string, ChatMessage>();
  for (const message of messages) {
    if (message.author === "nerinho" && message.kind === "text" && message.replyTo) {
      replies.set(message.replyTo, message);
    }
  }

  const items: HistoryItem[] = [];
  for (const message of messages) {
    if (message.author !== "person" || message.kind !== "text" || message.status !== "answered") continue;
    const reply = replies.get(message.id);
    if (!reply) continue;
    items.push({ role: "user", text: message.text }, { role: "assistant", text: reply.text });
  }

  let recent = items.slice(-HISTORY_MAX);
  if (recent[0]?.role === "assistant") recent = recent.slice(1);
  return recent;
}
