import { NextResponse } from "next/server";
import { z } from "zod";
import { canExposeDevelopmentOtp, deliverUserPasswordRecoveryCode } from "@/lib/auth/delivery";
import {
  createUserPasswordRecovery,
  deleteUserPasswordRecovery,
  resetUserPasswordFromRecovery,
  verifyUserPasswordRecovery,
} from "@/lib/auth/user-password-recovery";
import { toEnglishDigits } from "@/lib/auth/phone";
import { validateUserPassword } from "@/lib/auth/user-password";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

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

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const body = await request.json().catch(() => ({}));
  const requestBody = requestSchema.safeParse(body);

  if (requestBody.success) {
    const ipLimit = await consumeRateLimit({ namespace: "user-password-recovery-ip", identifier: ip, limit: 10, windowSeconds: 15 * 60 });
    if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfter);
    const identityLimit = await consumeRateLimit({ namespace: "user-password-recovery-identity", identifier: requestBody.data.identifier.toLowerCase(), limit: 4, windowSeconds: 15 * 60 });
    if (!identityLimit.allowed) return rateLimitResponse(identityLimit.retryAfter);

    const result = await createUserPasswordRecovery(requestBody.data.identifier, requestBody.data.channel);
    if (!result.ok) return NextResponse.json({ message: result.message }, { status: 400 });

    if (result.eligible) {
      try {
        if (!canExposeDevelopmentOtp()) {
          await deliverUserPasswordRecoveryCode(result.channel, result.identifier, result.code);
        }
      } catch (error) {
        console.error("User password recovery delivery failed", error instanceof Error ? error.message : "unknown error");
        return NextResponse.json({ message: "ارسال کد بازیابی انجام نشد. کمی بعد دوباره تلاش کن." }, { status: 503 });
      }
    }

    return NextResponse.json({
      ok: true,
      expiresIn: result.expiresIn,
      message: "اگر این مشخصات به یک حساب فعال تعلق داشته باشد، کد بازیابی ارسال شد.",
      ...(result.eligible && canExposeDevelopmentOtp() ? { devCode: result.code } : {}),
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
