import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { syncMakerNotifications } from "@/lib/notifications/maker-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
const headers = { "Cache-Control": "private, no-store" };

// Reading the inbox never creates events. This authenticated operation performs
// bounded, idempotent reconciliation separately, at most once per five minutes.
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ ok: false }, { status: 403, headers });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false }, { status: 401, headers });
  const limited = await authenticatedWriteRateLimit("maker-notification-sync", userId, { limit: 60 });
  if (limited) return limited;
  try {
    return NextResponse.json({ ok: true, ...await syncMakerNotifications(userId) }, { headers });
  } catch (error) {
    console.error("[notifications:maker-sync] failed", { message: error instanceof Error ? error.message : String(error) });
    return NextResponse.json({ ok: false }, { status: 503, headers });
  }
}
