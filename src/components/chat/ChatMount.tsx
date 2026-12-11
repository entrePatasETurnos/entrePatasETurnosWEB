import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { COOKIE } from "@/lib/session";
import { NerinhoChat } from "./NerinhoChat";

/**
 * Puts Nerinho on the page, for a signed-in person only (FR-001, FR-002). Rendered by the /app and
 * /admin layouts inside Suspense, because it reads the session.
 *
 * The conversation key identifies this sign-in without revealing it: a new session never sees
 * the previous one's conversation stored in the browser (research R10).
 */
export async function ChatMount() {
  const user = await getCurrentUser();
  if (!user) return null;

  const sessionId = (await cookies()).get(COOKIE.session)?.value ?? "";
  const conversationKey = createHash("sha256").update(`nerinho:${sessionId}`).digest("hex").slice(0, 16);
  const firstName = user.name.trim().split(/\s+/)[0] ?? "";

  return <NerinhoChat firstName={firstName} role={user.role} conversationKey={conversationKey} />;
}
