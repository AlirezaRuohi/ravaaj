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
  if (!isAccountEmailVerificationEnabled())
    return NextResponse.json(
      {
        title: "ارسال کد در دسترس نیست",
        message: "فعلاً امکان ارسال کد تأیید وجود ندارد.",
        suggestion: "کمی بعد دوباره تلاش کن یا با پشتیبانی تماس بگیر.",
        errorCode: "EMAIL_DELIVERY_DISABLED",
      },
      { status: 503 },
    );
  const userId = await getSessionUserId();
  if (!userId)
    return NextResponse.json(
      {
        title: "دوباره وارد حساب شو",
        message: "ورودت منقضی شده است.",
        suggestion: "صفحه را تازه کن و دوباره وارد شو.",
        errorCode: "AUTH_REQUIRED",
      },
      { status: 401 },
    );

  const body = await request.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  if (!isEmail(email))
    return NextResponse.json(
      {
        title: "ایمیل را بررسی کن",
        message: "آدرس ایمیل درست نیست.",
        suggestion: "ایمیل را مانند name@example.com وارد کن.",
        errorCode: "EMAIL_INVALID",
      },
      { status: 400 },
    );

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, emailVerifiedAt: true },
  });
  if (!user)
    return NextResponse.json(
      {
        title: "حساب پیدا نشد",
        message: "اطلاعات حسابت در دسترس نیست.",
        suggestion: "صفحه را تازه کن و دوباره وارد شو.",
        errorCode: "ACCOUNT_NOT_FOUND",
      },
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
      {
        title: "کد ارسال نشد",
        message: "در ارسال ایمیل مشکلی پیش آمد.",
        suggestion: "کمی بعد دوباره تلاش کن.",
        errorCode: "EMAIL_DELIVERY_FAILED",
      },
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
