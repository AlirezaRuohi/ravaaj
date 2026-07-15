import { NextResponse } from "next/server";
import {
  getSessionUserId,
  listUserSessions,
  revokeOtherUserSessions,
  revokeSelectedUserSessions,
} from "@/lib/auth/session";
import { authenticatedWriteRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  }

  try {
    const sessions = await listUserSessions(userId, {
      userAgent: request.headers.get("user-agent"),
      ip: getClientIp(request),
    });
    return NextResponse.json({ ok: true, sessions });
  } catch (error) {
    console.error("List user sessions failed", {
      userId,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { ok: false, message: "نشست‌های فعال دریافت نشدند. دوباره تلاش کن." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  }
  const limited = await authenticatedWriteRateLimit("revoke-selected-sessions", userId, { limit: 10 });
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const sessionIds = body && typeof body === "object" && "sessionIds" in body
    ? (body as { sessionIds?: unknown }).sessionIds
    : undefined;
  if (!Array.isArray(sessionIds) || sessionIds.some((value) => typeof value !== "string")) {
    return NextResponse.json(
      { ok: false, message: "حداقل یک دستگاه را انتخاب کن." },
      { status: 400 },
    );
  }

  try {
    const revoked = await revokeSelectedUserSessions(userId, sessionIds);
    return NextResponse.json({
      ok: true,
      revoked,
      message: revoked > 0
        ? `${revoked.toLocaleString("fa-IR")} نشست از حساب خارج شد.`
        : "نشست انتخاب‌شده‌ای برای خروج پیدا نشد.",
    });
  } catch (error) {
    console.error("Revoke selected sessions failed", {
      userId,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { ok: false, message: "خروج دستگاه‌های انتخاب‌شده انجام نشد. دوباره تلاش کن." },
      { status: 500 },
    );
  }
}

// Backward-compatible action for callers that still request revoking every other session.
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
