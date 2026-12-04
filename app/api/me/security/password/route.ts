import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { destroySession, getSessionUserId } from "@/lib/auth/session";
import { readUserPasswordCredentialState } from "@/lib/auth/user-password-compat";
import {
  changeUserPassword,
  initializeUserPassword,
  verifyUserPasswordById,
} from "@/lib/auth/user-password";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { emitNotificationEvent } from "@/lib/notifications/events";

/**
 * Account settings needs its own password endpoint: `/api/auth/password-change`
 * exists for the forced rotation of a temporary password and deliberately asks
 * for nothing but the new one. Offering that as a general settings action would
 * let a stolen session take the account over, so this route proves ownership
 * first — with the current password, or with the session alone when the account
 * has never had one (an OTP-only user has nothing else to prove).
 */
const SCHEMA_PENDING_MESSAGE = "مدیریت رمز عبور موقتاً در دسترس نیست.";

function unauthorized() {
  return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
}

function schemaPending() {
  return NextResponse.json(
    { ok: false, code: "USER_PASSWORD_SCHEMA_PENDING", message: SCHEMA_PENDING_MESSAGE },
    { status: 503 },
  );
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();

  try {
    const state = await readUserPasswordCredentialState(userId);
    return NextResponse.json({
      ok: true,
      schemaReady: state.schemaReady,
      hasPassword: state.hasPassword,
      mustChangePassword: state.mustChangePassword,
      changedAt: state.changedAt?.toISOString() ?? null,
      ...(state.schemaReady ? {} : { code: "USER_PASSWORD_SCHEMA_PENDING", message: SCHEMA_PENDING_MESSAGE }),
    });
  } catch (error) {
    console.error("[me:password] state read failed", {
      userId,
      message: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({ ok: false, message: "وضعیت رمز عبور دریافت نشد. دوباره تلاش کن." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ ok: false, message: "درخواست از نشانی معتبر رواج ارسال نشده است." }, { status: 403 });
  }
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();
  const limited = await authenticatedWriteRateLimit("account-password", userId, { limit: 10, windowSeconds: 15 * 60 });
  if (limited) return limited;

  const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ ok: false, message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  const password = typeof body.password === "string" ? body.password : "";
  const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  if (password.normalize("NFKC") !== confirmPassword.normalize("NFKC")) {
    return NextResponse.json({ ok: false, message: "تکرار رمز عبور با رمز جدید یکسان نیست." }, { status: 400 });
  }

  try {
    const state = await readUserPasswordCredentialState(userId);
    if (!state.schemaReady) return schemaPending();

    if (!state.hasPassword) {
      const created = await initializeUserPassword(userId, password);
      if (!created.ok) return NextResponse.json({ ok: false, message: created.message }, { status: 400 });
      await emitNotificationEvent({
        eventKey: `account-security:${userId}:password-initialized:${Date.now()}`,
        type: "account.security.changed",
        entityType: "user",
        entityId: userId,
        ownerUserId: userId,
        payload: { changeType: "password_initialized", targetHref: "/me?view=security" },
        recipients: [{ type: "USER", id: userId }],
      });
      return NextResponse.json({
        ok: true,
        hasPassword: true,
        message: "رمز عبور تعیین شد.",
      });
    }

    if (!currentPassword) {
      return NextResponse.json(
        { ok: false, code: "CURRENT_PASSWORD_REQUIRED", message: "برای تغییر رمز، رمز فعلی را وارد کن." },
        { status: 400 },
      );
    }
    if (!(await verifyUserPasswordById(userId, currentPassword))) {
      return NextResponse.json(
        { ok: false, code: "CURRENT_PASSWORD_INVALID", message: "رمز فعلی درست نیست." },
        { status: 400 },
      );
    }

    const changed = await changeUserPassword(userId, password);
    if (!changed.ok) return NextResponse.json({ ok: false, message: changed.message }, { status: 400 });
    await emitNotificationEvent({
      eventKey: `account-security:${userId}:password-changed:${Date.now()}`,
      type: "account.security.changed",
      entityType: "user",
      entityId: userId,
      ownerUserId: userId,
      payload: { changeType: "password_changed", targetHref: "/me?view=security" },
      recipients: [{ type: "USER", id: userId }],
    });
    await destroySession();
    return NextResponse.json({
      ok: true,
      hasPassword: true,
      redirectTo: "/auth",
      message: "رمز عبور تغییر کرد. همه نشست‌ها بسته شدند؛ دوباره وارد شو.",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PASSWORD_RECENTLY_USED") {
      return NextResponse.json({ ok: false, message: "رمز جدید نباید با پنج رمز قبلی یکسان باشد." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "PASSWORD_CREDENTIAL_NOT_FOUND") {
      return NextResponse.json({ ok: false, message: "رمزی ثبت نشده است. صفحه را تازه کن." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "PASSWORD_CREDENTIAL_CHANGED") {
      return NextResponse.json({ ok: false, message: "وضعیت رمز عبور تغییر کرده است. صفحه را تازه کن." }, { status: 409 });
    }
    if (isDatabaseSchemaDriftError(error)) return schemaPending();
    console.error("[me:password] update failed", {
      userId,
      message: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({ ok: false, message: "تغییر رمز عبور انجام نشد. دوباره تلاش کن." }, { status: 500 });
  }
}
