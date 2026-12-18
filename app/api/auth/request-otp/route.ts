import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import crypto from "crypto";
import { validateAuthIdentity } from "@/lib/auth/identity";
import { checkIdentityLoginEligibility } from "@/lib/auth/users";
import { canExposeDevelopmentOtp, deliverOtp } from "@/lib/auth/delivery";
import { issueOtpChallenge } from "@/lib/auth/otp-challenge";
import { completeOtpSend, createOtp, getOtpVerificationLock, OtpVerificationLockedError, releaseOtpSend, reserveOtpSend } from "@/lib/auth/otp";
import {
  consumeLocalBurstLimit,
  consumeRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import { isEmailLoginEnabled } from "@/lib/config/email-features";
import { isRedisDependencyError, redisUnavailableResponse } from "@/lib/redis-errors";
import { OTP_POLICY } from "@/lib/auth/otp-policy";

function dependencyResponse(message: string, retryAfter?: number) {
  return NextResponse.json(
    { ok: false, message, ...(retryAfter ? { retryAfter } : {}) },
    {
      status: 503,
      headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined,
    },
  );
}

function acceptedOtpResponse(input: {
  requestId: string;
  channel: "sms" | "email";
  expiresIn: number;
  resendAfter: number;
  devCode?: string;
}) {
  return NextResponse.json({
    ok: true,
    requestId: input.requestId,
    expiresIn: input.expiresIn,
    resendAfter: input.resendAfter,
    ...(input.devCode ? { devCode: input.devCode } : {}),
    channel: input.channel,
    // The same message is returned for eligible and ineligible accounts so
    // this unauthenticated endpoint cannot reveal account existence/status.
    message: "اگر این مشخصات امکان ورود داشته باشد، کد تأیید ارسال شد.",
  });
}

function challengeFailureResponse(
  reason: string,
  retryAfter: number | undefined,
  identityLabel: string,
) {
  if (reason === "verification-locked") {
    const lock = new OtpVerificationLockedError(retryAfter ?? OTP_POLICY.verificationLockSeconds);
    return rateLimitResponse(lock.retryAfter, lock.message, "OTP_VERIFICATION_LOCKED");
  }
  if (reason === "provider-circuit") {
    console.warn("OTP provider circuit breaker is open");
    return dependencyResponse(
      "ارسال کد موقتاً به دلیل حجم بالای درخواست‌ها متوقف شده است. کمی بعد دوباره تلاش کن.",
      retryAfter,
    );
  }
  if (reason === "recipient-invalid") {
    return NextResponse.json(
      { ok: false, message: "این ایمیل نامعتبر است." },
      { status: 400 },
    );
  }
  if (reason === "delivery-failed") {
    return dependencyResponse("ارسال کد انجام نشد. لطفاً کمی بعد دوباره تلاش کن.");
  }
  if (reason === "delivery-uncertain") {
    return dependencyResponse(
      "وضعیت ارسال کد قبلی هنوز قطعی نیست. ممکن است پیامک در راه باشد؛ کمی صبر کن و دوباره درخواست نده.",
      retryAfter,
    );
  }
  if (reason === "recipient-limit") {
    return rateLimitResponse(
      retryAfter ?? OTP_POLICY.resendCooldownSeconds,
      `تعداد کدهای ارسال‌شده به این ${identityLabel} زیاد شده است. بعداً دوباره تلاش کن.`,
    );
  }
  if (reason === "delivery-unknown") {
    return rateLimitResponse(
      retryAfter ?? OTP_POLICY.resendCooldownSeconds,
      "وضعیت ارسال قبلی هنوز مشخص نیست. ممکن است کد در راه باشد؛ کمی صبر کن.",
    );
  }
  if (reason === "cooldown") {
    return rateLimitResponse(
      retryAfter ?? OTP_POLICY.resendCooldownSeconds,
      "برای ارسال دوباره کد، کمی صبر کن.",
    );
  }
  if (reason === "blocked") {
    return rateLimitResponse(
      retryAfter ?? OTP_POLICY.resendCooldownSeconds,
      `درخواست‌های این ${identityLabel} موقتاً مسدود شده است. کمی بعد دوباره تلاش کن.`,
    );
  }
  return rateLimitResponse(
    retryAfter ?? 10,
    "ارسال کد قبلی هنوز در حال انجام است. چند لحظه دیگر دوباره بررسی کن.",
  );
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);

    // Cheap per-instance shield first: a 50-request burst should not become 50
    // Redis commands on the same warm function. Authoritative distributed
    // limits still run below and Edge/WAF remains the outer production layer.
    const localBurst = consumeLocalBurstLimit({
      namespace: "otp-request-edge-burst",
      identifier: ip,
      limit: OTP_POLICY.requestLocalBurstLimit,
      windowSeconds: OTP_POLICY.requestLocalBurstWindowSeconds,
    });
    if (!localBurst.allowed) return rateLimitResponse(localBurst.retryAfter);

    const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
    if (!bodyResult.ok) return NextResponse.json({ ok: false, message: bodyResult.message }, { status: bodyResult.status });
    const body = bodyResult.value;
    const rawIdentifier = body.identifier ?? body.email ?? body.phone;
    const result = validateAuthIdentity(rawIdentifier, body.channel);

    if (!result.ok) {
      return NextResponse.json({ ok: false, message: result.message }, { status: 400 });
    }

    if (result.channel === "email" && !isEmailLoginEnabled()) {
      return NextResponse.json(
        { ok: false, message: "ورود با ایمیل فعلاً فعال نیست. با شماره موبایل وارد شو." },
        { status: 503 },
      );
    }

    const identityLabel = result.channel === "email" ? "ایمیل" : "شماره";

    // Distributed IP limit MUST run before any recipient reservation/cooldown.
    // A blocked attacker therefore cannot refresh or mutate victim state.
    const ipLimit = await consumeRateLimit({
      namespace: "otp-request-ip",
      identifier: ip,
      limit: OTP_POLICY.requestIpLimit,
      windowSeconds: OTP_POLICY.requestIpWindowSeconds,
    });
    if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfter);

    const verificationLock = await getOtpVerificationLock(result.identifier);
    if (verificationLock) {
      return challengeFailureResponse("verification-locked", verificationLock.retryAfter, identityLabel);
    }

    // Account state is checked only after anti-abuse controls to avoid turning
    // this endpoint into a cheap account-enumeration oracle.
    const eligibility = await checkIdentityLoginEligibility({
      phone: result.phone,
      email: result.email,
    });
    if (!eligibility.allowed) {
      // Preserve the same recipient cooldown/budget behavior as a real send.
      // Otherwise two rapid requests would distinguish a blocked account from
      // an active/new one even if the first HTTP body were generic.
      const recipient = `${result.channel}:${result.identifier}`;
      const reservation = await reserveOtpSend(recipient);
      if (!reservation.acquired) {
        return challengeFailureResponse(
          reservation.reason,
          reservation.retryAfter,
          identityLabel,
        );
      }
      const decoyChallenge = await createOtp(result.identifier).catch(async (error) => {
        await releaseOtpSend(recipient, reservation.token).catch(() => undefined);
        throw error;
      });
      await completeOtpSend(recipient, reservation.token, "accepted");
      const requestId = crypto.randomUUID();
      console.warn("OTP request suppressed for ineligible account", {
        requestId,
        channel: result.channel,
        accountStatus: eligibility.status,
      });
      return acceptedOtpResponse({
        requestId,
        channel: result.channel,
        expiresIn: decoyChallenge.expiresIn,
        resendAfter: OTP_POLICY.resendCooldownSeconds,
      });
    }

    const exposeDevCode = canExposeDevelopmentOtp();
    const issued = await issueOtpChallenge({
      channel: result.channel,
      destination: result.identifier,
      challengeIdentifier: result.identifier,
      exposeDevelopmentCode: exposeDevCode,
      deliver: (code, expiresIn) => deliverOtp(result.channel, result.identifier, code, expiresIn),
    });

    if (!issued.ok) {
      return challengeFailureResponse(
        issued.reason,
        issued.retryAfter,
        identityLabel,
      );
    }

    return acceptedOtpResponse({
      requestId: crypto.randomUUID(),
      channel: result.channel,
      expiresIn: issued.expiresIn,
      resendAfter: issued.resendAfter,
      ...(exposeDevCode ? { devCode: issued.code } : {}),
    });
  } catch (error) {
    if (error instanceof OtpVerificationLockedError) {
      return rateLimitResponse(error.retryAfter, error.message, "OTP_VERIFICATION_LOCKED");
    }
    if (isRedisDependencyError(error)) {
      console.warn("OTP request blocked by Redis dependency", error instanceof Error ? error.message : String(error));
      return redisUnavailableResponse({
        code: "OTP_STATE_STORE_UNAVAILABLE",
        message: "ارسال کد موقتاً به‌دلیل اختلال سرویس احراز هویت در دسترس نیست. کمی بعد دوباره تلاش کن.",
      });
    }
    console.error("OTP request failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json(
      { ok: false, message: "مشکلی پیش آمد. لطفاً دوباره تلاش کن." },
      { status: 500 },
    );
  }
}
