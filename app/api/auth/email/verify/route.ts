import crypto from "crypto";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidEmailAddress } from "@/lib/validation/input-validation";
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
        title: "ثبت ایمیل انجام نشد",
        message: "کد درست بود، اما ثبت ایمیل کامل نشد.",
        suggestion: "چند ثانیه دیگر دوباره همین کد را ثبت کن.",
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
        title: "این ایمیل به حساب دیگری متصل است",
        message: "نمی‌توانیم این ایمیل را خودکار به حساب فعلی وصل کنیم.",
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
        title: "ثبت ایمیل انجام نشد",
        message: "کد درست بود، اما ذخیره ایمیل با مشکل روبه‌رو شد.",
        suggestion: "کمی بعد دوباره تلاش کن. اگر تکرار شد، شناسه پیگیری را برای پشتیبانی بفرست.",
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
      message: "کد درست بود، اما نتوانستیم ایمیل را ذخیره کنیم.",
      suggestion: "دوباره تلاش کن. اگر تکرار شد، شناسه پیگیری را برای پشتیبانی بفرست.",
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
        title: "ثبت ایمیل در دسترس نیست",
        message: "فعلاً امکان تأیید ایمیل وجود ندارد.",
        suggestion: "کمی بعد دوباره تلاش کن یا با پشتیبانی تماس بگیر.",
        errorCode: "EMAIL_DELIVERY_DISABLED",
      },
      { status: 503 },
    );
  }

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
        title: "ایمیل را بررسی کن",
        message: "آدرس ایمیل درست نیست.",
        suggestion: "ایمیل را مانند name@example.com وارد کن.",
        errorCode: "EMAIL_INVALID",
      },
      { status: 400 },
    );

  const code = validateOtpCode(body.code);
  if (!code.ok)
    return NextResponse.json(
      {
        title: "کد را کامل وارد کن",
        message: "کد تأیید باید پنج رقم باشد.",
        suggestion: "کد داخل آخرین ایمیل رواج را وارد کن.",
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
        title: verification.message.includes("منقضی") ? "کد منقضی شده است" : "کد درست نیست",
        message: verification.message.includes("منقضی")
          ? "زمان استفاده از این کد تمام شده است."
          : "کدی که وارد کردی با آخرین کد ارسال‌شده مطابقت ندارد.",
        suggestion: verification.message.includes("منقضی") || verification.message.includes("دوباره کد بگیر")
          ? "یک کد جدید درخواست کن و فقط آخرین کد ارسال‌شده را وارد کن."
          : "کد داخل آخرین ایمیل رواج را دوباره بررسی کن.",
        errorCode: "OTP_INVALID",
      },
      { status: 400 },
    );

  try {
    const user = await linkVerifiedEmail(userId, email, {
      confirmed: body.consentToMerge === true,
      expectedSourceUserId: typeof body.expectedMergeSourceUserId === "string" ? body.expectedMergeSourceUserId : null,
    });
    await deleteOtp(identity);
    return NextResponse.json({
      ok: true,
      user: publicUser(user),
      message: "ایمیل تأیید و به حساب متصل شد.",
    });
  } catch (error) {
    const conflictResponse = async (conflict: AccountMergeConflictError) => {
      if (conflict.message === "MERGE_CONSENT_REQUIRED") {
        const owner = await prisma.user.findUnique({ where: { email }, select: { id: true } });
        if (!owner || owner.id === userId) return accountLinkFailure(conflict, requestId);
        return NextResponse.json({
          title: "این ایمیل به حساب دیگری متصل است",
          message: "اتصال این ایمیل به ادغام دو حساب نیاز دارد. بدون موافقت تو هیچ ادغامی انجام نمی‌شود.",
          errorCode: "ACCOUNT_MERGE_CONSENT_REQUIRED",
          requiresMergeConsent: true,
          mergeSourceUserId: owner.id,
        }, { status: 409 });
      }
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
            title: "این ایمیل به حساب دیگری متصل است",
            message: "برای حفظ اطلاعات حساب‌ها، اتصال خودکار انجام نشد.",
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
          title: "این ایمیل به حساب دیگری متصل است",
          message: "اتصال این ایمیل باید توسط پشتیبانی بررسی شود.",
          suggestion: "هیچ اطلاعاتی حذف نشده است. از بخش پشتیبانی پیگیری کن.",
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
        const repairedUser = await linkVerifiedEmail(userId, email, {
          confirmed: body.consentToMerge === true,
          expectedSourceUserId: typeof body.expectedMergeSourceUserId === "string" ? body.expectedMergeSourceUserId : null,
        });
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
