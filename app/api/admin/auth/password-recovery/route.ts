import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminPasswordRecovery, resetAdminPassword, verifyAdminPasswordRecovery } from "@/lib/auth/admin-password-recovery";
import { deliverAdminPasswordRecoveryCode } from "@/lib/auth/delivery";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

const requestSchema = z.object({ action: z.literal("request"), email: z.string().trim().email().max(254) });
const resetSchema = z.object({ action: z.literal("reset"), email: z.string().trim().email().max(254), code: z.string().regex(/^\d{6}$/), password: z.string().min(1).max(256), confirmPassword: z.string().min(1).max(256) });

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = await consumeRateLimit({ namespace: "admin-password-recovery", identifier: ip, limit: 12, windowSeconds: 15 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = await request.json().catch(() => ({}));

  const requestBody = requestSchema.safeParse(body);
  if (requestBody.success) {
    const result = await createAdminPasswordRecovery(requestBody.data.email);
    if (result.adminId) {
      try { await deliverAdminPasswordRecoveryCode(requestBody.data.email, result.code); }
      catch (error) { console.error("Admin password recovery delivery failed", error); }
    }
    return NextResponse.json({ ok: true, message: "اگر این ایمیل مربوط به یک ادمین فعال باشد، کد بازیابی ارسال شد." });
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
