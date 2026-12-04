import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { destroySession, getSessionUserId } from "@/lib/auth/session";
import { changeUserPassword } from "@/lib/auth/user-password";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { emitNotificationEvent } from "@/lib/notifications/events";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ message: "درخواست از نشانی معتبر رواج ارسال نشده است." }, { status: 403 });
  }
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای تغییر رمز باید وارد حساب شوید." }, { status: 401 });

  const limit = await consumeRateLimit({ namespace: "password-change", identifier: `${userId}:${getClientIp(request)}`, limit: 10, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  const password = body.password;
  const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";
  const normalizedPassword = typeof password === "string" ? password.normalize("NFKC") : "";
  if (normalizedPassword !== confirmPassword.normalize("NFKC")) {
    return NextResponse.json({ message: "تکرار رمز عبور با رمز جدید یکسان نیست." }, { status: 400 });
  }

  try {
    const result = await changeUserPassword(userId, password, { requireTemporary: true });
    if (!result.ok) return NextResponse.json({ message: result.message }, { status: 400 });
    await emitNotificationEvent({
      eventKey: `account-security:${userId}:forced-password-changed:${Date.now()}`,
      type: "account.security.changed",
      entityType: "user",
      entityId: userId,
      ownerUserId: userId,
      payload: { changeType: "password_changed", targetHref: "/me?view=security" },
      recipients: [{ type: "USER", id: userId }],
    });
    await destroySession();
    return NextResponse.json({ ok: true, redirectTo: "/auth", message: "رمز عبور تغییر کرد. برای ادامه دوباره وارد شوید." });
  } catch (error) {
    if (error instanceof Error && ["TEMPORARY_PASSWORD_REQUIRED", "PASSWORD_CREDENTIAL_NOT_FOUND"].includes(error.message)) {
      return NextResponse.json({ message: "این مسیر برای تغییر رمز موقت است. برای تغییر رمز از تنظیمات حساب استفاده کن." }, { status: 403 });
    }
    if (error instanceof Error && error.message === "PASSWORD_CREDENTIAL_CHANGED") {
      return NextResponse.json({ message: "وضعیت رمز عبور تغییر کرده است. دوباره وارد شو." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "PASSWORD_RECENTLY_USED") {
      return NextResponse.json({ message: "رمز جدید نباید با پنج رمز قبلی یکسان باشد." }, { status: 409 });
    }
    console.error("[auth:password-change] failed", error);
    return NextResponse.json({ message: "تغییر رمز عبور انجام نشد." }, { status: 500 });
  }
}
