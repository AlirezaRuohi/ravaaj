import { NextResponse } from "next/server";
import { z } from "zod";
import { canExposeDevelopmentOtp, deliverUserPasswordRecoveryCode, isOtpDeliveryError } from "@/lib/auth/delivery";
import {
  createUserPasswordRecovery,
  deleteUserPasswordRecovery,
  resetUserPasswordFromRecovery,
  verifyUserPasswordRecovery,
} from "@/lib/auth/user-password-recovery";
import { toEnglishDigits } from "@/lib/auth/phone";
import { validateAuthIdentity } from "@/lib/auth/identity";
import { completeOtpSend, releaseOtpSend, reserveOtpProviderCapacity, reserveOtpSend, OTP_DELIVERY_UNCERTAIN_SECONDS, OTP_SEND_COOLDOWN_SECONDS } from "@/lib/auth/otp";
import { validateUserPassword } from "@/lib/auth/user-password";
import { accountAccessMessage } from "@/lib/auth/users";
import { consumeLocalBurstLimit, consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { isRedisDependencyError, redisUnavailableResponse } from "@/lib/redis-errors";

const requestSchema = z.object({
  action: z.literal("request"),
  identifier: z.string().trim().min(1).max(254),
  channel: z.enum(["sms", "email"]),
});

const resetSchema = z.object({
  action: z.literal("reset"),
  identifier: z.string().trim().min(1).max(254),
  channel: z.enum(["sms", "email"]),
  code: z.string().min(1).max(12),
  password: z.string().min(1).max(256),
  confirmPassword: z.string().min(1).max(256),
});

async function handlePost(request: Request) {
  const ip = getClientIp(request);
  const localBurst = consumeLocalBurstLimit({
    namespace: "password-recovery-burst",
    identifier: ip,
    limit: 10,
    windowSeconds: 10,
  });
  if (!localBurst.allowed) return rateLimitResponse(localBurst.retryAfter);

  const body = await request.json().catch(() => ({}));
  const requestBody = requestSchema.safeParse(body);

  if (requestBody.success) {
    const normalized = validateAuthIdentity(requestBody.data.identifier, requestBody.data.channel);
    if (!normalized.ok) return NextResponse.json({ message: normalized.message }, { status: 400 });

    const ipLimit = await consumeRateLimit({ namespace: "user-password-recovery-ip", identifier: ip, limit: 10, windowSeconds: 15 * 60 });
    if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfter);
    const recipient = `${normalized.channel}:${normalized.identifier}`;
    const reservation = await reserveOtpSend(recipient);
    if (!reservation.acquired) {
      return rateLimitResponse(
        reservation.retryAfter,
        reservation.reason === "delivery-unknown"
          ? "وضعیت ارسال قبلی هنوز مشخص نیست. ممکن است کد در راه باشد؛ کمی صبر کن."
          : "برای ارسال دوباره کد بازیابی کمی صبر کن.",
      );
    }

    const result = await createUserPasswordRecovery(normalized.identifier, normalized.channel);
    if (!result.ok) {
      await releaseOtpSend(recipient, reservation.token);
      return NextResponse.json({ message: result.message }, { status: 400 });
    }

    // حساب مسدود، حذف‌شده یا ادغام‌شده نباید منتظر کدی بماند که هرگز نمی‌رسد.
    if (result.reason === "blocked" && result.accountStatus) {
      await releaseOtpSend(recipient, reservation.token);
      return NextResponse.json(
        {
          ok: false,
          errorCode: "ACCOUNT_BLOCKED",
          accountStatus: result.accountStatus,
          message: accountAccessMessage(result.accountStatus),
        },
        { status: 403 },
      );
    }

    const exposeDevCode = canExposeDevelopmentOtp();
    if (result.eligible) {
      if (!exposeDevCode) {
        const capacity = await reserveOtpProviderCapacity(result.channel);
        if (!capacity.allowed) {
          if (result.createdNew) await deleteUserPasswordRecovery(result.identifier, result.channel);
          await releaseOtpSend(recipient, reservation.token);
          return NextResponse.json(
            { message: "ارسال کد بازیابی موقتاً به دلیل حجم بالای درخواست‌ها متوقف شده است.", retryAfter: capacity.retryAfter },
            { status: 503, headers: { "Retry-After": String(capacity.retryAfter) } },
          );
        }

        try {
          await deliverUserPasswordRecoveryCode(result.channel, result.identifier, result.code);
          await completeOtpSend(recipient, reservation.token, "accepted");
        } catch (error) {
          if (isOtpDeliveryError(error) && error.kind === "unknown") {
            await completeOtpSend(recipient, reservation.token, "unknown");
            console.warn("User password recovery delivery outcome is uncertain", { channel: result.channel });
            return NextResponse.json(
              { message: "وضعیت ارسال کد بازیابی هنوز قطعی نیست. ممکن است پیام در راه باشد؛ کمی صبر کن.", retryAfter: OTP_DELIVERY_UNCERTAIN_SECONDS },
              { status: 503, headers: { "Retry-After": String(OTP_DELIVERY_UNCERTAIN_SECONDS) } },
            );
          }
          if (result.createdNew) await deleteUserPasswordRecovery(result.identifier, result.channel);
          await releaseOtpSend(recipient, reservation.token);
          console.error("User password recovery delivery failed", error instanceof Error ? error.message : "unknown error");
          return NextResponse.json({ message: "ارسال کد بازیابی انجام نشد. کمی بعد دوباره تلاش کن." }, { status: 503 });
        }
      } else {
        await completeOtpSend(recipient, reservation.token, "accepted");
      }
    } else {
      await releaseOtpSend(recipient, reservation.token);
      // کدی ارسال نشده؛ پاسخ برای جلوگیری از افشای حساب‌ها یکسان می‌ماند، ولی
      // دلیلش ثبت می‌شود تا گزارش «کد نیامد» قابل پیگیری باشد.
      console.warn("Password recovery request skipped", { reason: result.reason, channel: result.channel });
    }

    return NextResponse.json({
      ok: true,
      expiresIn: result.expiresIn,
      resendAfter: OTP_SEND_COOLDOWN_SECONDS,
      channel: result.channel,
      message: "اگر این مشخصات روی حسابی فعال باشد، کد بازیابی ارسال شد.",
      ...(result.eligible && exposeDevCode ? { devCode: result.code } : {}),
    });
  }
  const resetBody = resetSchema.safeParse(body);
  if (!resetBody.success) return NextResponse.json({ message: "اطلاعات بازیابی رمز معتبر نیست." }, { status: 400 });
  const code = toEnglishDigits(resetBody.data.code).trim();
  if (!/^\d{6}$/.test(code)) return NextResponse.json({ message: "کد بازیابی باید ۶ رقم باشد." }, { status: 400 });
  if (resetBody.data.password.normalize("NFKC") !== resetBody.data.confirmPassword.normalize("NFKC")) {
    return NextResponse.json({ message: "تکرار رمز عبور با رمز جدید یکسان نیست." }, { status: 400 });
  }
  const passwordValidation = validateUserPassword(resetBody.data.password);
  if (!passwordValidation.ok) return NextResponse.json({ message: passwordValidation.message }, { status: 400 });

  const limit = await consumeRateLimit({ namespace: "user-password-recovery-reset", identifier: ip, limit: 12, windowSeconds: 15 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const verification = await verifyUserPasswordRecovery(resetBody.data.identifier, resetBody.data.channel, code);
  if (!verification.ok) return NextResponse.json({ message: verification.message }, { status: 400 });
  const result = await resetUserPasswordFromRecovery(verification.userId, resetBody.data.password);
  if (!result.ok) return NextResponse.json({ message: result.message }, { status: 400 });
  await deleteUserPasswordRecovery(resetBody.data.identifier, resetBody.data.channel);

  return NextResponse.json({ ok: true, message: "رمز عبور با موفقیت تغییر کرد. حالا با رمز جدید وارد شو.", redirectTo: "/auth/password" });
}


export async function POST(request: Request) {
  try {
    return await handlePost(request);
  } catch (error) {
    if (isRedisDependencyError(error)) {
      console.warn("Password recovery blocked by Redis dependency", error instanceof Error ? error.message : String(error));
      return redisUnavailableResponse({
        code: "PASSWORD_RECOVERY_STATE_STORE_UNAVAILABLE",
        message: "بازیابی رمز موقتاً به‌دلیل اختلال سرویس احراز هویت در دسترس نیست. کمی بعد دوباره تلاش کن.",
      });
    }
    console.error("Password recovery failed", error instanceof Error ? error.message : String(error));
    return NextResponse.json({ message: "بازیابی رمز موقتاً با مشکل روبه‌رو شده است. کمی بعد دوباره تلاش کن." }, { status: 500 });
  }
}
