import { scheduleSecurityActivity } from "@/lib/observability/security-activity";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { cookies } from "next/headers";
import { verifyOtp } from "@/lib/auth/otp";
import { validateOtpCode } from "@/lib/auth/phone";
import { validateAuthIdentity } from "@/lib/auth/identity";
import { findOrCreateUserByIdentity, UserAccessBlockedError } from "@/lib/auth/users";
import { createSession } from "@/lib/auth/session";
import { applyReferralOnSignup, REFERRAL_COOKIE } from "@/lib/auth/referrals";
import { recordReferralSignup } from "@/lib/auth/referral-analytics";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { dbCreateNotification } from "@/lib/data/notifications";
import { findUserPasswordCredential } from "@/lib/auth/user-password-compat";
import { claimExternalTeamMembershipsForUser } from "@/lib/workspaces/collaboration-invites";
import { resolvePostLoginState } from "@/lib/auth/post-login-state";
import { grantEligibleSignupPlusGift } from "@/lib/revenue/plus-gift";
import { persistSuccessfulRegistrationAdminEvent } from "@/lib/notifications/business-events";

export async function POST(request: Request) {
  try {
    const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
    if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
    const body = bodyResult.value;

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
      identifier: getClientIp(request),
      limit: 30,
      windowSeconds: 15 * 60,
    });
    if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfter);

    const otpResult = await verifyOtp(identityResult.identifier, codeResult.code);
    if (!otpResult.ok) {
      scheduleSecurityActivity(request, "otp_rejected", { status: otpResult.reason === "attempts_exhausted" ? 429 : 400 });
      if (otpResult.reason === "attempts_exhausted") {
        return rateLimitResponse(otpResult.retryAfter, otpResult.message, "OTP_VERIFICATION_LOCKED");
      }
      return NextResponse.json({ message: otpResult.message, code: otpResult.reason === "invalid_code" ? "OTP_INVALID_CODE" : undefined }, { status: 400 });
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
        await recordReferralSignup(ref, user.id).catch((error) => {
          console.error("Referral signup attribution metric failed", { error: error instanceof Error ? error.message : String(error) });
        });
        store.delete(REFERRAL_COOKIE);
      }
    }

    await createSession(user.id, {
      userAgent: request.headers.get("user-agent"),
      ip: getClientIp(request),
    });

    scheduleSecurityActivity(request, isNewUser ? "signup" : "otp_login", { userId: user.id, status: 200 });

    // A person who previously accepted an external team invitation is linked
    // to their newly verified Ravaj identity without changing public-profile privacy.
    await claimExternalTeamMembershipsForUser(user.id).catch((error) => {
      console.error("External collaborator claim failed", { userId: user.id, error: error instanceof Error ? error.message : String(error) });
    });

    await grantEligibleSignupPlusGift(user.id).catch((error) => {
      console.error("Rawag Plus signup gift grant failed", {
        userId: user.id,
        error: error instanceof Error ? error.message : String(error),
      });
    });

    const credential = await findUserPasswordCredential(user.id);

    if (isNewUser) {
      await persistSuccessfulRegistrationAdminEvent({
        userId: user.id,
        displayName: user.name,
        method: identityResult.channel === "email" ? "email" : "phone",
      }).catch((error) => {
        console.error("Admin registration notification enqueue failed", {
          userId: user.id,
          error: error instanceof Error ? error.message : String(error),
        });
      });
    }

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
    const postLogin = resolvePostLoginState({
      profileCompleted: user.profileCompleted,
      mustChangePassword,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        phone: user.phone,
        email: user.email,
        profileCompleted: user.profileCompleted,
        mustChangePassword,
      },
      isNewUser,
      next: postLogin.next,
      redirectTo: postLogin.redirectTo,
      message: user.profileCompleted
        ? "ورود با موفقیت انجام شد."
        : "راه ارتباطی شما تایید شد. حالا مشخصاتت را کامل کن.",
    });
  } catch (error) {
    if (error instanceof UserAccessBlockedError) {
      scheduleSecurityActivity(request, "otp_rejected", { status: 401 });
      console.warn("[auth:verify-otp] access denied", { accountStatus: error.status });
      return NextResponse.json(
        { message: "امکان تکمیل ورود با این مشخصات وجود ندارد. دوباره درخواست کد بده." },
        { status: 401 },
      );
    }
    return NextResponse.json(
      { message: "مشکلی پیش آمد. لطفاً دوباره تلاش کن." },
      { status: 500 }
    );
  }
}
