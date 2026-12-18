import crypto from "crypto";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidEmailAddress } from "@/lib/validation/input-validation";
import { getSessionUserId } from "@/lib/auth/session";
import {
  canExposeDevelopmentOtp,
  deliverAccountEmailVerification,
} from "@/lib/auth/delivery";
import { issueOtpChallenge } from "@/lib/auth/otp-challenge";
import { OTP_POLICY } from "@/lib/auth/otp-policy";
import {
  consumeRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import { prisma } from "@/lib/db/prisma";
import { isAccountEmailVerificationEnabled } from "@/lib/config/email-features";
import { accountContactConflictPayload, isAccountContactUsedByAnotherUser } from "@/lib/auth/account-contact-conflict";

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

  const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message, errorCode: "REQUEST_BODY_INVALID" }, { status: bodyResult.status });
  const body = bodyResult.value;
  const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
  if (!isValidEmailAddress(email))
    return NextResponse.json(
      {
        title: "ایمیل نامعتبر است",
        message: "این ایمیل نامعتبر است.",
        suggestion: "نشانی را کامل وارد کن. ایمیل کاری شرکت هم قابل ثبت است.",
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

  if (await isAccountContactUsedByAnotherUser("email", email, userId)) {
    return NextResponse.json(accountContactConflictPayload("email"), { status: 409 });
  }

  const identity = otpIdentity(userId, email);
  const exposeDevCode = canExposeDevelopmentOtp();
  const issued = await issueOtpChallenge({
    channel: "email",
    destination: email,
    challengeIdentifier: identity,
    exposeDevelopmentCode: exposeDevCode,
    deliver: (code, expiresIn) => deliverAccountEmailVerification(email, code, expiresIn),
  });

  if (!issued.ok) {
    if (issued.reason === "provider-circuit" || issued.reason === "delivery-uncertain") {
      return NextResponse.json(
        {
          title: "ارسال موقتاً متوقف است",
          message: issued.reason === "delivery-uncertain"
            ? "وضعیت ارسال قبلی هنوز قطعی نیست؛ ممکن است ایمیل در راه باشد."
            : "به دلیل حجم بالای درخواست‌ها، ارسال کد موقتاً متوقف شده است.",
          suggestion: "کمی صبر کن و دوباره درخواست نده.",
          errorCode: "EMAIL_DELIVERY_TEMPORARILY_UNAVAILABLE",
          retryAfter: issued.retryAfter,
        },
        { status: 503, headers: issued.retryAfter ? { "Retry-After": String(issued.retryAfter) } : undefined },
      );
    }
    if (issued.reason === "recipient-invalid") {
      return NextResponse.json(
        {
          title: "ایمیل نامعتبر است",
          message: "این ایمیل نامعتبر است.",
          suggestion: "نشانی را کامل وارد کن. ایمیل کاری شرکت هم قابل ثبت است.",
          errorCode: "EMAIL_INVALID",
        },
        { status: 400 },
      );
    }
    if (issued.reason === "delivery-failed") {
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
    return rateLimitResponse(issued.retryAfter ?? OTP_POLICY.resendCooldownSeconds, "برای ارسال دوباره کد کمی صبر کن.");
  }

  return NextResponse.json({
    ok: true,
    requestId: crypto.randomUUID(),
    expiresIn: issued.expiresIn,
    resendAfter: issued.resendAfter,
    ...(exposeDevCode ? { devCode: issued.code } : {}),
    message: "کد تأیید به ایمیل ارسال شد.",
  });
}
