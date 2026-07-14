import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { createOtp, deleteOtp } from "@/lib/auth/otp";
import {
  canExposeDevelopmentOtp,
  deliverAccountEmailVerification,
} from "@/lib/auth/delivery";
import {
  consumeRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import { prisma } from "@/lib/db/prisma";
import { isAccountEmailVerificationEnabled } from "@/lib/config/email-features";

const normalizeEmail = (value: unknown) =>
  String(value ?? "")
    .trim()
    .toLowerCase();
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const otpIdentity = (userId: string, email: string) =>
  `account-email:${userId}:${email}`;

export async function POST(request: Request) {
  if (!isAccountEmailVerificationEnabled()) return NextResponse.json({ message: "سرویس ارسال ایمیل هنوز تنظیم نشده است. RESEND_API_KEY و EMAIL_OTP_FROM را در محیط Production ثبت کن." }, { status: 503 });
  const userId = await getSessionUserId();
  if (!userId)
    return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  if (!isEmail(email))
    return NextResponse.json({ message: "ایمیل معتبر نیست." }, { status: 400 });

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, emailVerifiedAt: true },
  });
  if (!user)
    return NextResponse.json(
      { message: "حساب کاربری پیدا نشد." },
      { status: 404 },
    );
  if (user.email === email && user.emailVerifiedAt) {
    return NextResponse.json({
      ok: true,
      alreadyVerified: true,
      message: "این ایمیل قبلاً تأیید شده است.",
    });
  }

  const ipLimit = await consumeRateLimit({
    namespace: "email-link-ip",
    identifier: getClientIp(request),
    limit: 10,
    windowSeconds: 15 * 60,
  });
  if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfter);
  const identityLimit = await consumeRateLimit({
    namespace: "email-link-account",
    identifier: `${userId}:${email}`,
    limit: 4,
    windowSeconds: 15 * 60,
  });
  if (!identityLimit.allowed)
    return rateLimitResponse(identityLimit.retryAfter);

  const identity = otpIdentity(userId, email);
  const { code, expiresIn } = await createOtp(identity);
  const exposeDevCode = canExposeDevelopmentOtp();
  try {
    if (!exposeDevCode) await deliverAccountEmailVerification(email, code, expiresIn);
  } catch (error) {
    await deleteOtp(identity);
    console.error(
      "Email link OTP delivery failed",
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { message: "ارسال کد ایمیل انجام نشد." },
      { status: 503 },
    );
  }

  return NextResponse.json({
    ok: true,
    requestId: crypto.randomUUID(),
    expiresIn,
    ...(exposeDevCode ? { devCode: code } : {}),
    message: "کد تأیید به ایمیل ارسال شد.",
  });
}
