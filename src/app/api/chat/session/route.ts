import { NextResponse, type NextRequest } from "next/server";
import { ApiError, apiFetch } from "@/lib/api";
import { COOKIE } from "@/lib/session";

/**
 * POST /api/chat/session: "is my session still good?", asked by Nerinho's chat when its socket
 * closes (contracts/chat-ws.md). It runs behind src/proxy.ts, so an expired access cookie is renewed
 * from the refresh token before this handler sees the request; the chat then reconnects with it.
 *
 * POST only, so another website cannot trigger it with an <img>. It changes nothing besides the
 * proxy's normal cookie renewal.
 */
export async function POST(request: NextRequest) {
  const token = request.cookies.get(COOKIE.access)?.value;
  if (!token) return expired();

  try {
    await apiFetch("/v1/users/me", { token });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return expired();
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

function expired() {
  return NextResponse.json({ error: "session_expired" }, { status: 401, headers: { "Cache-Control": "no-store" } });
}
