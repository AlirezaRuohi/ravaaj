import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { createOtp, deleteOtp } from "@/lib/auth/otp";
import { canExposeDevelopmentOtp, deliverOtp } from "@/lib/auth/delivery";
import { validatePhone } from "@/lib/auth/phone";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { prisma } from "@/lib/db/prisma";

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

  const identity = otpIdentity(userId, phone);
  const { code, expiresIn } = await createOtp(identity);
  const exposeDevCode = canExposeDevelopmentOtp();
  try {
    if (!exposeDevCode) await deliverOtp("sms", phone, code);
  } catch (error) {
    await deleteOtp(identity);
    console.error("Phone link OTP delivery failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ message: "ارسال کد پیامک انجام نشد." }, { status: 503 });
  }

  return NextResponse.json({
    ok: true,
    requestId: crypto.randomUUID(),
    expiresIn,
    ...(exposeDevCode ? { devCode: code } : {}),
    message: "کد تأیید به شماره موبایل ارسال شد.",
  });
}
