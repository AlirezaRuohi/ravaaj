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

function accountLinkFailure(error: unknown, requestId: string) {
  const code = errorCode(error);

  if (code === "P2028" || code === "P2034") {
    return NextResponse.json(
      {
        message: "کد درست بود، اما ذخیره اتصال حساب به‌دلیل شلوغی پایگاه داده کامل نشد. چند لحظه دیگر دوباره تلاش کن.",
        errorCode: "ACCOUNT_LINK_RETRY",
        requestId,
      },
      { status: 503 },
    );
  }

  if (code === "P2002") {
    return NextResponse.json(
      {
        message: "کد درست بود، اما این ایمیل با اطلاعات یک حساب دیگر تداخل دارد و اتصال خودکار کامل نشد.",
        errorCode: "ACCOUNT_LINK_CONFLICT",
        requestId,
      },
      { status: 409 },
    );
  }

  if (code === "P2021" || code === "P2022") {
    return NextResponse.json(
      {
        message: "کد درست بود، اما ساختار پایگاه داده برای اتصال ایمیل به‌روز نیست. این مورد باید در انتشار سرور اصلاح شود.",
        errorCode: "ACCOUNT_LINK_SCHEMA",
        requestId,
      },
      { status: 503 },
    );
  }

  return NextResponse.json(
    {
      message: "کد درست بود، اما هنگام ذخیره اتصال ایمیل خطای غیرمنتظره‌ای رخ داد.",
      errorCode: "ACCOUNT_LINK_FAILED",
      requestId,
    },
    { status: 500 },
  );
}

export async function POST(request: Request) {
  if (!isAccountEmailVerificationEnabled()) {
    return NextResponse.json(
      {
        message:
          "سرویس ارسال ایمیل هنوز تنظیم نشده است. RESEND_API_KEY و EMAIL_OTP_FROM را در محیط Production ثبت کن.",
      },
      { status: 503 },
    );
  }

  const userId = await getSessionUserId();
  if (!userId)
    return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  if (!isEmail(email))
    return NextResponse.json({ message: "ایمیل معتبر نیست." }, { status: 400 });

  const code = validateOtpCode(body.code);
  if (!code.ok)
    return NextResponse.json({ message: code.message }, { status: 400 });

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
      { message: verification.message, errorCode: "OTP_INVALID" },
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
            message:
              "کد درست بود، اما هر دو حساب پروفایل سازنده دارند؛ درخواست بررسی پشتیبانی ساخته شد.",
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
          message: conflict.message,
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
