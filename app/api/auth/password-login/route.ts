import { scheduleSecurityActivity } from "@/lib/observability/security-activity";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { USER_PASSWORD_MAX_LENGTH } from "@/lib/auth/password-policy";
import { authenticateUserPassword } from "@/lib/auth/user-password";
import { UserAccessBlockedError } from "@/lib/auth/users";
import { createSession } from "@/lib/auth/session";
import { consumeLocalBurstLimit, consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { dbCreateNotification } from "@/lib/data/notifications";
import { isRedisDependencyError, redisUnavailableResponse } from "@/lib/redis-errors";
import { resolvePostLoginState } from "@/lib/auth/post-login-state";
import { grantEligibleSignupPlusGift } from "@/lib/revenue/plus-gift";

const INVALID_LOGIN_MESSAGE = "ایمیل/موبایل یا رمز عبور صحیح نیست.";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const localBurst = consumeLocalBurstLimit({ namespace: "password-login-burst", identifier: ip, limit: 12, windowSeconds: 10 });
    if (!localBurst.allowed) return rateLimitResponse(localBurst.retryAfter);

    const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
    if (!bodyResult.ok) return NextResponse.json({ message: INVALID_LOGIN_MESSAGE }, { status: 400 });
    const body = bodyResult.value;
    const identifier = String(body.identifier ?? body.email ?? body.phone ?? "").trim().toLowerCase();
    const password = typeof body.password === "string" && body.password.length <= USER_PASSWORD_MAX_LENGTH ? body.password : "";

    const [ipLimit, identityLimit] = await Promise.all([
      consumeRateLimit({ namespace: "password-login-ip", identifier: ip, limit: 30, windowSeconds: 15 * 60 }),
      consumeRateLimit({ namespace: "password-login-identity", identifier: identifier || "missing", limit: 12, windowSeconds: 15 * 60 }),
    ]);
    const rejected = [ipLimit, identityLimit].find((entry) => !entry.allowed);
    if (rejected) return rateLimitResponse(rejected.retryAfter);

    const result = await authenticateUserPassword({
      identifier,
      channel: body.channel,
      password,
    });
    if (!result.ok) {
      scheduleSecurityActivity(request, "password_rejected", { status: 401 });
      return NextResponse.json({ message: INVALID_LOGIN_MESSAGE }, { status: 401 });
    }

    await createSession(result.user.id, {
      userAgent: request.headers.get("user-agent"),
      ip,
    });
    scheduleSecurityActivity(request, "password_login", { userId: result.user.id, status: 200 });
    await grantEligibleSignupPlusGift(result.user.id).catch((error) => {
      console.error("Rawag Plus signup gift retry failed", {
        userId: result.user.id,
        error: error instanceof Error ? error.message : String(error),
      });
    });
    await dbCreateNotification({
      userId: result.user.id,
      type: "security_login",
      title: "ورود جدید به حساب رواج",
      body: "ورود با رمز عبور انجام شد.",
      targetHref: "/me?view=account",
    }).catch(() => undefined);

    const postLogin = resolvePostLoginState(result.user);
    return NextResponse.json({
      ok: true,
      user: result.user,
      next: postLogin.next,
      redirectTo: postLogin.redirectTo,
      message: "ورود با موفقیت انجام شد.",
    });
  } catch (error) {
    if (error instanceof UserAccessBlockedError) {
      scheduleSecurityActivity(request, "password_rejected", { status: 401 });
      console.warn("[auth:password-login] access denied", { accountStatus: error.status });
      return NextResponse.json({ message: INVALID_LOGIN_MESSAGE }, { status: 401 });
    }
    if (isRedisDependencyError(error)) {
      console.warn("[auth:password-login] Redis dependency unavailable", error instanceof Error ? error.message : String(error));
      return redisUnavailableResponse({
        code: "AUTH_STATE_STORE_UNAVAILABLE",
        message: "سامانه ورود موقتاً به سرویس نشست دسترسی ندارد. کمی بعد دوباره تلاش کن.",
      });
    }
    console.error("[auth:password-login] failed", error);
    return NextResponse.json({ message: "ورود با رمز عبور فعلاً در دسترس نیست. از کد یک‌بارمصرف استفاده کن." }, { status: 500 });
  }
}
