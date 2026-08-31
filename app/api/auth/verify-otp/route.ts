import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyOtp } from "@/lib/auth/otp";
import { validateOtpCode } from "@/lib/auth/phone";
import { validateAuthIdentity } from "@/lib/auth/identity";
import { findOrCreateUserByIdentity, UserAccessBlockedError } from "@/lib/auth/users";
import { createSession } from "@/lib/auth/session";
import { applyReferralOnSignup, REFERRAL_COOKIE } from "@/lib/auth/referrals";
import { consumeLocalBurstLimit, consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { dbCreateNotification } from "@/lib/data/notifications";
import { findUserPasswordCredential } from "@/lib/auth/user-password-compat";
import { isRedisDependencyError, redisUnavailableResponse } from "@/lib/redis-errors";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const localBurst = consumeLocalBurstLimit({ namespace: "otp-verify-burst", identifier: ip, limit: 16, windowSeconds: 10 });
    if (!localBurst.allowed) return rateLimitResponse(localBurst.retryAfter);

    const body = await request.json();

    const identityResult = validateAuthIdentity(
      body.identifier ?? body.email ?? body.phone,
      body.channel
    );
    if (!identityResult.ok) {
      return NextResponse.json({ message: identityResult.message }, { status: 400 });
    }

    const codeResult = validateOtpCode(body.code);
    if (!codeResult.ok) {
      return NextResponse.json({ message: codeResult.message }, { status: 400 });
    }

    const ipLimit = await consumeRateLimit({
      namespace: "otp-verify-ip",
      identifier: ip,
      limit: 30,
      windowSeconds: 15 * 60,
    });
    if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfter);

    const otpResult = await verifyOtp(identityResult.identifier, codeResult.code);
    if (!otpResult.ok) {
      return NextResponse.json({ message: otpResult.message }, { status: 400 });
    }

    const { user, isNewUser } = await findOrCreateUserByIdentity({
      phone: identityResult.phone,
      email: identityResult.email,
    });

    // اگر کاربرِ جدید با لینکِ دعوت آمده، او را به دعوت‌کننده وصل کن و کوکی را پاک کن.
    if (isNewUser) {
      const store = await cookies();
      const ref = store.get(REFERRAL_COOKIE)?.value;
      if (ref) {
        await applyReferralOnSignup(user.id, ref);
        store.delete(REFERRAL_COOKIE);
      }
    }

    await createSession(user.id, {
      userAgent: request.headers.get("user-agent"),
      ip,
    });

    const credential = await findUserPasswordCredential(user.id);

    if (!isNewUser) {
      await dbCreateNotification({
        userId: user.id,
        type: "security_login",
        title: "ورود جدید به حساب رواج",
        body: identityResult.channel === "email"
          ? "ورود با کد ایمیل انجام شد."
          : "ورود با کد پیامکی انجام شد.",
        targetHref: "/me?view=account",
      });
    }

    const mustChangePassword = Boolean(credential?.mustChangePassword);
    const redirectTo = mustChangePassword
      ? "/auth/password/change"
      : user.profileCompleted ? "/me" : "/complete-profile";

    return NextResponse.json({
      user: {
        id: user.id,
        phone: user.phone,
        email: user.email,
        profileCompleted: user.profileCompleted,
        mustChangePassword,
      },
      isNewUser,
      next: mustChangePassword ? "password-change" : user.profileCompleted ? "me" : "complete-profile",
      redirectTo,
      message: user.profileCompleted
        ? "ورود با موفقیت انجام شد."
        : "راه ارتباطی شما تایید شد. حالا مشخصاتت را کامل کن.",
    });
  } catch (error) {
    if (error instanceof UserAccessBlockedError) {
      return NextResponse.json({ message: error.message }, { status: 403 });
    }
    if (isRedisDependencyError(error)) {
      console.warn("OTP verification blocked by Redis dependency", error instanceof Error ? error.message : String(error));
      return redisUnavailableResponse({
        code: "OTP_STATE_STORE_UNAVAILABLE",
        message: "تأیید کد موقتاً به‌دلیل اختلال سرویس احراز هویت در دسترس نیست. کمی بعد دوباره تلاش کن.",
      });
    }
    return NextResponse.json(
      { message: "مشکلی پیش آمد. لطفاً دوباره تلاش کن." },
      { status: 500 }
    );
  }
}
