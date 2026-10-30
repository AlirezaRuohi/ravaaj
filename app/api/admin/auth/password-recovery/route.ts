import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminPasswordRecovery, resetAdminPassword, verifyAdminPasswordRecovery } from "@/lib/auth/admin-password-recovery";
import { deliverAdminPasswordRecoveryCode } from "@/lib/auth/delivery";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { completeOtpSend, releaseOtpSend, reserveOtpSend, OTP_SEND_COOLDOWN_SECONDS } from "@/lib/auth/otp";

const requestSchema = z.object({ action: z.literal("request"), email: z.string().trim().email().max(254) });
const resetSchema = z.object({ action: z.literal("reset"), email: z.string().trim().email().max(254), code: z.string().regex(/^\d{6}$/), password: z.string().min(1).max(256), confirmPassword: z.string().min(1).max(256) });

const MAX_BODY_BYTES = 8192;

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = await consumeRateLimit({ namespace: "admin-password-recovery", identifier: ip, limit: 12, windowSeconds: 15 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;

  const requestBody = requestSchema.safeParse(body);
  if (requestBody.success) {
    const normalizedEmail = requestBody.data.email.toLowerCase().trim();
    const recipient = `email:${normalizedEmail}`;
    const reservation = await reserveOtpSend(recipient);
    if (!reservation.acquired) {
      return rateLimitResponse(
        reservation.retryAfter,
        "برای ارسال دوباره کد بازیابی کمی صبر کنید.",
      );
    }

    try {
      const result = await createAdminPasswordRecovery(normalizedEmail);
      if (result.adminId) {
        try {
          await deliverAdminPasswordRecoveryCode(normalizedEmail, result.code, result.expiresIn);
        } catch (error) {
          // Keep the public response indistinguishable from a missing/disabled
          // admin while still charging the recipient cooldown. Repeated retries
          // must not turn a provider outage into an email flood.
          console.error("Admin password recovery delivery failed", error);
        }
      }
      await completeOtpSend(recipient, reservation.token, "accepted");
      return NextResponse.json({
        ok: true,
        resendAfter: OTP_SEND_COOLDOWN_SECONDS,
        message: "اگر این ایمیل مربوط به یک ادمین فعال باشد، کد بازیابی ارسال شد.",
      });
    } catch (error) {
      await releaseOtpSend(recipient, reservation.token).catch(() => undefined);
      throw error;
    }
  }

  const resetBody = resetSchema.safeParse(body);
  if (!resetBody.success) return NextResponse.json({ message: "اطلاعات بازیابی رمز معتبر نیست." }, { status: 400 });
  if (resetBody.data.password.normalize("NFKC") !== resetBody.data.confirmPassword.normalize("NFKC")) {
    return NextResponse.json({ message: "تکرار رمز عبور با رمز جدید یکسان نیست." }, { status: 400 });
  }
  const verification = await verifyAdminPasswordRecovery(resetBody.data.email, resetBody.data.code);
  if (!verification.ok) return NextResponse.json({ message: verification.message }, { status: 400 });
  // The code is single-use and is already consumed at this point, so a failed
  // write must be reported as such instead of escaping as an opaque 500 that
  // looks like the reset succeeded.
  let result: Awaited<ReturnType<typeof resetAdminPassword>>;
  try {
    result = await resetAdminPassword(verification.adminId, resetBody.data.password);
  } catch (error) {
    const drift = isDatabaseSchemaDriftError(error);
    console.error("[admin:password-recovery] reset failed", { adminId: verification.adminId, drift, message: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      {
        message: drift
          ? "بازنشانی رمز ادمین تا اعمال migration پایگاه‌داده ممکن نیست. لطفاً workflow «Release database» را اجرا کنید."
          : "بازنشانی رمز انجام نشد. کد بازیابی مصرف شد؛ لطفاً کد جدید بگیرید و دوباره تلاش کنید.",
      },
      { status: drift ? 503 : 500 },
    );
  }
  if (!result.ok) return NextResponse.json({ message: result.message }, { status: 400 });
  return NextResponse.json({ ok: true, message: "رمز عبور بازنشانی شد. اکنون با رمز جدید وارد شوید.", redirectTo: "/system/admin-entry" });
}
