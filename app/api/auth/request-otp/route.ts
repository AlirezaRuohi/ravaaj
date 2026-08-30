import { NextResponse } from "next/server";
import crypto from "crypto";
import {
  blockOtpSend,
  createOtp,
  deleteOtp,
  releaseOtpSend,
  reserveOtpSend,
} from "@/lib/auth/otp";
import { validateAuthIdentity } from "@/lib/auth/identity";
import { checkIdentityLoginEligibility } from "@/lib/auth/users";
import { canExposeDevelopmentOtp, deliverOtp } from "@/lib/auth/delivery";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { isEmailLoginEnabled } from "@/lib/config/email-features";
import { isRedisDependencyError, redisUnavailableResponse } from "@/lib/redis-errors";

export async function POST(request: Request) {
  try {
    const body = await request.json();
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

    // متن خطا باید همان کانالی را بگوید که کاربر انتخاب کرده؛
    // وگرنه کاربر ایمیلی پیام مربوط به شماره می‌گیرد.
    const identityLabel = result.channel === "email" ? "ایمیل" : "شماره";

    // Evaluate this before taking the distributed reservation so an unusual
    // runtime/configuration failure cannot strand a reservation until TTL.
    const exposeDevCode = canExposeDevelopmentOtp();
    const reservation = await reserveOtpSend(result.identifier);
    if (!reservation.acquired) {
      if (reservation.reason === "blocked") {
        // reserveOtpSend already renewed the deny window atomically while it
        // checked the block, so there is no expiry gap before this response.
        return rateLimitResponse(reservation.retryAfter, `درخواست‌های این ${identityLabel} موقتاً مسدود شده است. کمی بعد دوباره تلاش کن.`);
      }

      const burstLimit = await consumeRateLimit({
        namespace: "otp-request-cooldown-abuse",
        identifier: result.identifier,
        limit: 3,
        windowSeconds: 60,
      });
      const retryAfter = !burstLimit.allowed
        ? await blockOtpSend(result.identifier)
        : reservation.retryAfter;
      return rateLimitResponse(retryAfter, "ارسال کد موقتاً در حال انجام است. کمی بعد دوباره تلاش کن.");
    }

    let code = "";
    let expiresIn = 0;
    let otpCreated = false;
    let keepReservation = false;

    try {
      // Only the reservation owner evaluates the normal request limits. Other
      // members of the same burst are handled above, so they cannot exhaust
      // the winner's IP/identity counters before the first OTP is delivered.
      const ipLimit = await consumeRateLimit({
        namespace: "otp-request-ip",
        identifier: getClientIp(request),
        limit: 12,
        windowSeconds: 15 * 60,
      });
      // An abusive IP must not be able to globally block an arbitrary victim
      // identity. The IP gets its own 429; only identity-specific abuse below
      // creates the shared phone/email deny key.
      if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfter);

      const identityLimit = await consumeRateLimit({
        namespace: "otp-request-identity",
        identifier: result.identifier,
        limit: 5,
        windowSeconds: 15 * 60,
      });
      if (!identityLimit.allowed) {
        const retryAfter = await blockOtpSend(result.identifier);
        return rateLimitResponse(retryAfter, `درخواست‌های این ${identityLabel} زیاد بود. کمی بعد دوباره تلاش کن.`);
      }

      // حساب مسدود، حذف‌شده یا ادغام‌شده نباید کد بگیرد و بعد از وارد
      // کردن کد رد شود؛ همین‌جا جواب روشن می‌گیرد. این بررسی بعد از
      // محدودیت IP و هویت انجام می‌شود تا وسیله‌ای برای حدس وضعیت
      // حساب‌ها نشود، و قبل از cooldown ۶۰ ثانیه‌ای که معنایی ندارد.
      const eligibility = await checkIdentityLoginEligibility({
        phone: result.phone,
        email: result.email,
      });
      if (!eligibility.allowed) {
        return NextResponse.json(
          {
            ok: false,
            errorCode: "ACCOUNT_BLOCKED",
            accountStatus: eligibility.status,
            message: eligibility.message,
          },
          { status: 403 },
        );
      }

      const cooldown = await consumeRateLimit({
        namespace: "otp-request-cooldown",
        identifier: result.identifier,
        limit: 1,
        windowSeconds: 60,
      });
      if (!cooldown.allowed) {
        const burstLimit = await consumeRateLimit({
          namespace: "otp-request-cooldown-abuse",
          identifier: result.identifier,
          limit: 3,
          windowSeconds: 60,
        });
        const retryAfter = !burstLimit.allowed
          ? await blockOtpSend(result.identifier)
          : cooldown.retryAfter;
        return rateLimitResponse(retryAfter, "برای ارسال دوباره کد، یک دقیقه صبر کن.");
      }

      const created = await createOtp(result.identifier);
      code = created.code;
      expiresIn = created.expiresIn;
      otpCreated = true;
      if (!exposeDevCode) await deliverOtp(result.channel, result.identifier, code);
      keepReservation = true;
    } catch (error) {
      if (otpCreated) await deleteOtp(result.identifier);
      console.error("OTP delivery failed", error instanceof Error ? error.message : "unknown error");
      return NextResponse.json(
        { ok: false, message: "ارسال کد انجام نشد. لطفاً کمی بعد دوباره تلاش کن." },
        { status: 503 }
      );
    } finally {
      if (!keepReservation) await releaseOtpSend(result.identifier, reservation.token);
    }

    return NextResponse.json({
      ok: true,
      requestId: crypto.randomUUID(),
      expiresIn,
      ...(exposeDevCode ? { devCode: code } : {}),
      channel: result.channel,
      message: result.channel === "email" ? "کد تایید ایمیل شد." : "کد تایید پیامک شد.",
    });
  } catch (error) {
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
      { status: 500 }
    );
  }
}
