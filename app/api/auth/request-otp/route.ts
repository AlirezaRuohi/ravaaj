import { NextResponse } from "next/server";
import crypto from "crypto";
import { createOtp, deleteOtp } from "@/lib/auth/otp";
import { validateAuthIdentity } from "@/lib/auth/identity";
import { canExposeDevelopmentOtp, deliverOtp } from "@/lib/auth/delivery";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { isEmailLoginEnabled } from "@/lib/config/email-features";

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
        {
          ok: false,
          message:
            "ورود با ایمیل هنوز روی سرور فعال نشده است. RESEND_API_KEY و EMAIL_OTP_FROM را تنظیم کن و EMAIL_LOGIN_ENABLED را false نگذار.",
        },
        { status: 503 },
      );
    }

    const ipLimit = await consumeRateLimit({
      namespace: "otp-request-ip",
      identifier: getClientIp(request),
      limit: 12,
      windowSeconds: 15 * 60,
    });
    if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfter);

    const identityLimit = await consumeRateLimit({
      namespace: "otp-request-identity",
      identifier: result.identifier,
      limit: 5,
      windowSeconds: 15 * 60,
    });
    if (!identityLimit.allowed) return rateLimitResponse(identityLimit.retryAfter);

    const cooldown = await consumeRateLimit({
      namespace: "otp-request-cooldown",
      identifier: result.identifier,
      limit: 1,
      windowSeconds: 60,
    });
    if (!cooldown.allowed) {
      return rateLimitResponse(cooldown.retryAfter, "برای ارسال دوباره کد، یک دقیقه صبر کن.");
    }

    const { code, expiresIn } = await createOtp(result.identifier);
    const exposeDevCode = canExposeDevelopmentOtp();

    try {
      if (!exposeDevCode) await deliverOtp(result.channel, result.identifier, code);
    } catch (error) {
      await deleteOtp(result.identifier);
      console.error("OTP delivery failed", error instanceof Error ? error.message : "unknown error");
      return NextResponse.json(
        { ok: false, message: "ارسال کد انجام نشد. لطفاً کمی بعد دوباره تلاش کن." },
        { status: 503 }
      );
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
    console.error("OTP request failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json(
      { ok: false, message: "مشکلی پیش آمد. لطفاً دوباره تلاش کن." },
      { status: 500 }
    );
  }
}
