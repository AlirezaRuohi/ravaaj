import { NextResponse } from "next/server";
import { getSessionUserId, revokeOtherUserSessions } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export async function POST() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  }
  const limited = await authenticatedWriteRateLimit("revoke-other-sessions", userId, { limit: 5 });
  if (limited) return limited;

  try {
    const revoked = await revokeOtherUserSessions(userId);
    return NextResponse.json({
      ok: true,
      revoked,
      message: revoked > 0 ? "دستگاه‌های دیگر از حساب خارج شدند." : "نشست فعال دیگری پیدا نشد.",
    });
  } catch (error) {
    console.error("Revoke other sessions failed", {
      userId,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { ok: false, message: "خروج دستگاه‌های دیگر انجام نشد. دوباره تلاش کن." },
      { status: 500 },
    );
  }
}
