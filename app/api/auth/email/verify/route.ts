import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { deleteOtp, verifyOtp } from "@/lib/auth/otp";
import { validateOtpCode } from "@/lib/auth/phone";
import {
  AccountMergeConflictError,
  createMergeSupportTicket,
  linkVerifiedEmail,
} from "@/lib/auth/account-merge";
import { prisma } from "@/lib/db/prisma";
import { isAccountEmailVerificationEnabled } from "@/lib/config/email-features";
import { publicUser } from "@/lib/auth/user-payload";
import {
  ensureAccountLinkSchema,
  isAccountLinkSchemaError,
} from "@/lib/auth/account-link-schema";
import {
  consumeRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

const normalizeEmail = (value: unknown) =>
  String(value ?? "")
    .trim()
    .toLowerCase();
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const otpIdentity = (userId: string, email: string) =>
  `account-email:${userId}:${email}`;

function errorCode(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return null;
  const value = (error as { code?: unknown }).code;
  return typeof value === "string" ? value : null;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

type AccountLinkFailurePayload = {
  title: string;
  message: string;
  suggestion?: string;
  errorCode: string;
  requestId: string;
  reason?: string;
};

function jsonAccountLinkFailure(payload: AccountLinkFailurePayload, status: number) {
  return NextResponse.json(payload, { status });
}

function accountLinkFailure(error: unknown, requestId: string) {
  const code = errorCode(error);

  if (code === "P2028" || code === "P2034") {
    return jsonAccountLinkFailure(
      {
        title: "ثبت ایمیل موقتاً انجام نشد",
        message: "کد تأیید درست بود، اما نتوانستیم ثبت ایمیل را کامل کنیم.",
        suggestion: "چند لحظه دیگر همین کد را دوباره وارد کن.",
        errorCode: "ACCOUNT_LINK_RETRY",
        requestId,
        reason: "DATABASE_BUSY",
      },
      503,
    );
  }

  if (code === "P2002") {
    return jsonAccountLinkFailure(
      {
        title: "این ایمیل قبلاً استفاده شده است",
        message: "این ایمیل به یک حساب دیگر متصل است و نمی‌توانیم آن را خودکار به این حساب اضافه کنیم.",
        suggestion: "با همان ایمیل وارد حساب قبلی شو یا از پشتیبانی کمک بگیر.",
        errorCode: "ACCOUNT_LINK_CONFLICT",
        requestId,
        reason: "UNIQUE_DATA_CONFLICT",
      },
      409,
    );
  }

  if (code === "P2021" || code === "P2022") {
    return jsonAccountLinkFailure(
      {
        title: "ثبت ایمیل فعلاً انجام نشد",
        message: "کد تأیید درست بود، اما در حال حاضر نتوانستیم ایمیل را به حسابت وصل کنیم.",
        suggestion: "کمی بعد دوباره تلاش کن. اگر مشکل ادامه داشت، شناسه پیگیری را برای پشتیبانی بفرست.",
        errorCode: "ACCOUNT_LINK_SCHEMA",
        requestId,
        reason: "ACCOUNT_LINK_STORAGE_UNAVAILABLE",
      },
      503,
    );
  }

  return jsonAccountLinkFailure(
    {
      title: "ثبت ایمیل انجام نشد",
      message: "کد تأیید درست بود، اما نتوانستیم ایمیل را به حسابت اضافه کنیم.",
      suggestion: "دوباره تلاش کن. اگر مشکل ادامه داشت، شناسه پیگیری را برای پشتیبانی بفرست.",
      errorCode: "ACCOUNT_LINK_FAILED",
      requestId,
      reason: "UNEXPECTED_ACCOUNT_LINK_FAILURE",
    },
    500,
  );
}

export async function POST(request: Request) {
  if (!isAccountEmailVerificationEnabled()) {
    return NextResponse.json(
      {
        title: "ثبت ایمیل موقتاً در دسترس نیست",
        message: "در حال حاضر امکان ارسال کد تأیید ایمیل وجود ندارد.",
        suggestion: "کمی بعد دوباره تلاش کن. اگر مشکل ادامه داشت، با پشتیبانی تماس بگیر.",
        errorCode: "EMAIL_DELIVERY_DISABLED",
      },
      { status: 503 },
    );
  }

  const userId = await getSessionUserId();
  if (!userId)
    return NextResponse.json(
      {
        title: "نشست کاربری منقضی شده است",
        message: "برای اتصال ایمیل باید دوباره وارد حساب شوی.",
        suggestion: "صفحه را تازه کن و دوباره وارد شو؛ سپس کد ایمیل را درخواست کن.",
        errorCode: "AUTH_REQUIRED",
      },
      { status: 401 },
    );

  const body = await request.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  if (!isEmail(email))
    return NextResponse.json(
      {
        title: "نشانی ایمیل معتبر نیست",
        message: "ایمیل واردشده ساختار درستی ندارد.",
        suggestion: "نشانی ایمیل را بدون فاصله و مانند name@example.com وارد کن.",
        errorCode: "EMAIL_INVALID",
      },
      { status: 400 },
    );

  const code = validateOtpCode(body.code);
  if (!code.ok)
    return NextResponse.json(
      {
        title: "کد تأیید کامل نیست",
        message: code.message,
        suggestion: "کد پنج‌رقمی داخل ایمیل را کامل وارد کن.",
        errorCode: "OTP_FORMAT_INVALID",
      },
      { status: 400 },
    );

  const limit = await consumeRateLimit({
    namespace: "email-link-verify",
    identifier: `${getClientIp(request)}:${userId}`,
    limit: 12,
    windowSeconds: 15 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const identity = otpIdentity(userId, email);
  // Keep a correct code alive until the database link succeeds. Otherwise a
  // temporary database error consumes the OTP and the same valid code cannot
  // be retried, which is exactly the failure mode this route must avoid.
  const verification = await verifyOtp(identity, code.code, { consume: false });
  if (!verification.ok)
    return NextResponse.json(
      {
        title: "کد تأیید پذیرفته نشد",
        message: verification.message,
        suggestion: verification.message.includes("منقضی") || verification.message.includes("دوباره کد بگیر")
          ? "یک کد جدید درخواست کن و فقط آخرین کد ارسال‌شده را وارد کن."
          : "کد داخل آخرین ایمیل رواج را دوباره بررسی کن.",
        errorCode: "OTP_INVALID",
      },
      { status: 400 },
    );

  try {
    const user = await linkVerifiedEmail(userId, email);
    await deleteOtp(identity);
    return NextResponse.json({
      ok: true,
      user: publicUser(user),
      message: "ایمیل تأیید و به حساب متصل شد.",
    });
  } catch (error) {
    const conflictResponse = async (conflict: AccountMergeConflictError) => {
      if (conflict.message === "MERGE_SUPPORT_REQUIRED") {
        const owner = await prisma.user.findUnique({
          where: { email },
          select: { id: true },
        });
        const ticket = owner
          ? await createMergeSupportTicket({
              targetUserId: userId,
              sourceUserId: owner.id,
              identity: email,
            })
          : null;
        await deleteOtp(identity);
        return NextResponse.json(
          {
            title: "این ایمیل به بررسی نیاز دارد",
            message: "این ایمیل به یک حساب دیگر متصل است و برای حفظ اطلاعات، اتصال خودکار انجام نشد.",
            suggestion: ticket?.id
              ? `درخواست بررسی پشتیبانی با شناسه ${ticket.id} ساخته شد.`
              : "درخواست را از بخش پشتیبانی پیگیری کن.",
            errorCode: "ACCOUNT_LINK_SUPPORT_REQUIRED",
            requiresSupport: true,
            ticketId: ticket?.id,
          },
          { status: 409 },
        );
      }
      await deleteOtp(identity);
      return NextResponse.json(
        {
          title: "اتصال ایمیل به بررسی نیاز دارد",
          message: "این ایمیل به اطلاعات یک حساب دیگر مرتبط است و اتصال خودکار آن کامل نشد.",
          suggestion: "اطلاعات هیچ حسابی حذف نشده است. برای بررسی، این مورد را از بخش پشتیبانی پیگیری کن.",
          errorCode: "ACCOUNT_LINK_CONFLICT",
          requiresSupport: true,
        },
        { status: 409 },
      );
    };

    if (error instanceof AccountMergeConflictError) {
      return conflictResponse(error);
    }

    let failure: unknown = error;

    // Production databases can occasionally miss a migration even though the
    // application bundle already contains the newer Prisma schema. Repair the
    // three verified-identity columns under an advisory lock, then retry the
    // exact same link once. The OTP remains valid until this retry succeeds.
    if (isAccountLinkSchemaError(error)) {
      try {
        await ensureAccountLinkSchema();
        const repairedUser = await linkVerifiedEmail(userId, email);
        await deleteOtp(identity);
        return NextResponse.json({
          ok: true,
          user: publicUser(repairedUser),
          message: "ایمیل تأیید و به حساب متصل شد.",
          repairedSchema: true,
        });
      } catch (repairError) {
        if (repairError instanceof AccountMergeConflictError) {
          return conflictResponse(repairError);
        }
        failure = repairError;
      }
    }

    // A transaction can finish successfully and a later best-effort cleanup can
    // fail. Before reporting an error, verify the database state so the UI never
    // tells the user the link failed when the email is already connected.
    const linkedUser = await prisma.user
      .findUnique({
        where: { id: userId },
        select: { email: true, emailVerifiedAt: true },
      })
      .catch(() => null);
    if (linkedUser?.email === email && linkedUser.emailVerifiedAt) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (user) {
        await deleteOtp(identity);
        return NextResponse.json({
          ok: true,
          user: publicUser(user),
          message: "ایمیل تأیید و به حساب متصل شد.",
          recovered: true,
        });
      }
    }

    const requestId = crypto.randomUUID().slice(0, 8).toUpperCase();
    console.error("Email account linking failed", {
      requestId,
      userId,
      email,
      prismaCode: errorCode(failure),
      error: errorMessage(failure),
    });
    return accountLinkFailure(failure, requestId);
  }
}
