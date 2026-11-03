import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { canExposeDevelopmentOtp, deliverOtp } from "@/lib/auth/delivery";
import { issueOtpChallenge } from "@/lib/auth/otp-challenge";
import { validatePhone } from "@/lib/auth/phone";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { prisma } from "@/lib/db/prisma";
import { OTP_POLICY } from "@/lib/auth/otp-policy";
import { accountContactConflictPayload, isAccountContactUsedByAnotherUser } from "@/lib/auth/account-contact-conflict";

const otpIdentity = (userId: string, phone: string) => `account-phone:${userId}:${phone}`;

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const result = validatePhone(body.phone);
  if (!result.ok) return NextResponse.json({ message: result.message }, { status: 400 });
  const phone = result.phone;

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { phone: true, phoneVerifiedAt: true } });
  if (!user) return NextResponse.json({ message: "حساب کاربری پیدا نشد." }, { status: 404 });
  if (user.phone === phone && user.phoneVerifiedAt) {
    return NextResponse.json({ ok: true, alreadyVerified: true, message: "این شماره قبلاً تأیید شده است." });
  }

  const ipLimit = await consumeRateLimit({ namespace: "phone-link-ip", identifier: getClientIp(request), limit: 10, windowSeconds: 15 * 60 });
  if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfter);
  const accountLimit = await consumeRateLimit({ namespace: "phone-link-account", identifier: `${userId}:${phone}`, limit: 4, windowSeconds: 15 * 60 });
  if (!accountLimit.allowed) return rateLimitResponse(accountLimit.retryAfter);

  if (await isAccountContactUsedByAnotherUser("phone", phone, userId)) {
    return NextResponse.json(accountContactConflictPayload("phone"), { status: 409 });
  }

  const identity = otpIdentity(userId, phone);
  const exposeDevCode = canExposeDevelopmentOtp();
  const issued = await issueOtpChallenge({
    channel: "sms",
    destination: phone,
    challengeIdentifier: identity,
    exposeDevelopmentCode: exposeDevCode,
    deliver: (code) => deliverOtp("sms", phone, code),
  });

  if (!issued.ok) {
    if (issued.reason === "delivery-failed") {
      return NextResponse.json({ message: "ارسال کد پیامک انجام نشد." }, { status: 503 });
    }
    if (issued.reason === "provider-circuit" || issued.reason === "delivery-uncertain") {
      return NextResponse.json(
        { message: "ارسال پیامک موقتاً در دسترس نیست. کمی بعد دوباره تلاش کن.", retryAfter: issued.retryAfter },
        { status: 503, headers: issued.retryAfter ? { "Retry-After": String(issued.retryAfter) } : undefined },
      );
    }
    return rateLimitResponse(issued.retryAfter ?? OTP_POLICY.resendCooldownSeconds, "برای ارسال دوباره کد کمی صبر کن.");
  }

  return NextResponse.json({
    ok: true,
    requestId: crypto.randomUUID(),
    expiresIn: issued.expiresIn,
    resendAfter: issued.resendAfter,
    ...(exposeDevCode ? { devCode: issued.code } : {}),
    message: "کد تأیید به شماره موبایل ارسال شد.",
  });
}
