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

const DATABASE_PART_LABELS: Record<string, string> = {
  payment_gateway_access: "بخش دسترسی کاربران به درگاه‌های پرداخت",
  payment_gateways: "فهرست درگاه‌های پرداخت",
  payments: "اطلاعات پرداخت‌ها",
  users: "اطلاعات حساب‌های کاربری",
  entity_interactions: "ذخیره تعامل‌های کاربر",
  discussion_reports: "گزارش‌های گفتگو",
  reactions: "واکنش‌های محصولات",
  launch_reminders: "یادآورهای انتشار",
  admin_records: "سوابق مدیریتی",
  products: "اطلاعات محصولات",
  needs: "اطلاعات نیازها",
  campaigns: "اطلاعات همراهی‌ها",
  campaign_orders: "سفارش‌های همراهی",
  campaign_stop_requests: "درخواست‌های توقف همراهی",
  discussions: "گفتگوها",
  discussion_replies: "پاسخ‌های گفتگو",
  notifications: "اعلان‌ها",
  support_tickets: "درخواست‌های پشتیبانی",
};

function jsonAccountLinkFailure(payload: AccountLinkFailurePayload, status: number) {
  return NextResponse.json(payload, { status });
}

function missingDatabaseObject(error: unknown) {
  const text = errorMessage(error);
  const tableMatch = text.match(/The table [`'"](?:[^.`'"]+\.)?([^`'"]+)[`'"] does not exist/i);
  if (tableMatch?.[1]) {
    return { kind: "table" as const, name: tableMatch[1] };
  }

  const columnMatch = text.match(/The column [`'"]([^`'"]+)[`'"] does not exist/i);
  if (columnMatch?.[1]) {
    const raw = columnMatch[1];
    const name = raw.split(".").at(-1) ?? raw;
    return { kind: "column" as const, name };
  }

  return null;
}

function accountLinkFailure(error: unknown, requestId: string) {
  const code = errorCode(error);

  if (code === "P2028" || code === "P2034") {
    return jsonAccountLinkFailure(
      {
        title: "اتصال ایمیل موقتاً انجام نشد",
        message: "کد ایمیل درست بود، اما پایگاه داده در همان لحظه نتوانست ادغام حساب را کامل کند.",
        suggestion: "چند ثانیه دیگر همین کد را دوباره ثبت کن؛ تا پایان زمان اعتبار، کد حذف نمی‌شود.",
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
        title: "این ایمیل با یک حساب دیگر تداخل دارد",
        message: "کد ایمیل درست بود، اما یکی از اطلاعات یکتا هنگام ادغام دو حساب تکراری است و اتصال خودکار کامل نشد.",
        suggestion: "با همان ایمیل وارد حساب قبلی شو یا شناسه پیگیری را برای پشتیبانی بفرست تا حساب‌ها بررسی شوند.",
        errorCode: "ACCOUNT_LINK_CONFLICT",
        requestId,
        reason: "UNIQUE_DATA_CONFLICT",
      },
      409,
    );
  }

  if (code === "P2021" || code === "P2022") {
    const missing = missingDatabaseObject(error);

    if (missing?.kind === "table" && missing.name === "payment_gateway_access") {
      return jsonAccountLinkFailure(
        {
          title: "به‌روزرسانی بخش درگاه‌های پرداخت ناقص است",
          message: "کد ایمیل درست بود. برای اتصال این ایمیل، اطلاعات دو حساب باید ادغام شود؛ اما بخش دسترسی کاربران به درگاه‌های پرداخت هنوز روی دیتابیس سرور ساخته نشده است.",
          suggestion: "مدیر سایت باید migration مربوط به درگاه‌های پرداخت را روی دیتابیس Production اجرا کند. این مشکل از کد واردشده نیست.",
          errorCode: "ACCOUNT_LINK_PAYMENT_GATEWAY_SCHEMA",
          requestId,
          reason: "PAYMENT_GATEWAY_ACCESS_TABLE_MISSING",
        },
        503,
      );
    }

    if (missing?.kind === "table") {
      const label = DATABASE_PART_LABELS[missing.name] ?? "یکی از بخش‌های موردنیاز ادغام حساب";
      return jsonAccountLinkFailure(
        {
          title: "به‌روزرسانی دیتابیس سرور کامل نشده است",
          message: `کد ایمیل درست بود، اما ${label} هنوز روی دیتابیس سرور ایجاد نشده است.`,
          suggestion: "مدیر سایت باید migrationهای عقب‌مانده را اجرا کند. این مشکل از ایمیل یا کد واردشده نیست.",
          errorCode: "ACCOUNT_LINK_SCHEMA",
          requestId,
          reason: `MISSING_TABLE:${missing.name}`,
        },
        503,
      );
    }

    if (missing?.kind === "column") {
      const identityColumns = new Set(["emailVerifiedAt", "phoneVerifiedAt", "mergedIntoUserId"]);
      const isIdentityColumn = identityColumns.has(missing.name);
      return jsonAccountLinkFailure(
        {
          title: isIdentityColumn
            ? "به‌روزرسانی اتصال حساب‌های کاربری ناقص است"
            : "به‌روزرسانی دیتابیس سرور کامل نشده است",
          message: isIdentityColumn
            ? "کد ایمیل درست بود، اما یکی از فیلدهای لازم برای ثبت ایمیل تأییدشده روی دیتابیس سرور وجود ندارد."
            : "کد ایمیل درست بود، اما یکی از فیلدهای موردنیاز ادغام حساب روی دیتابیس سرور وجود ندارد.",
          suggestion: "مدیر سایت باید migrationهای دیتابیس Production را اجرا کند. کد تا پایان زمان اعتبار قابل استفاده است.",
          errorCode: "ACCOUNT_LINK_SCHEMA",
          requestId,
          reason: `MISSING_COLUMN:${missing.name}`,
        },
        503,
      );
    }

    return jsonAccountLinkFailure(
      {
        title: "به‌روزرسانی دیتابیس سرور کامل نشده است",
        message: "کد ایمیل درست بود، اما یکی از جدول‌ها یا فیلدهای لازم برای ادغام حساب در دیتابیس Production وجود ندارد.",
        suggestion: "مدیر سایت باید migrationهای عقب‌مانده را اجرا کند. شناسه پیگیری برای پیدا کردن بخش دقیق در لاگ‌ها ثبت شده است.",
        errorCode: "ACCOUNT_LINK_SCHEMA",
        requestId,
        reason: "DATABASE_SCHEMA_OUTDATED",
      },
      503,
    );
  }

  return jsonAccountLinkFailure(
    {
      title: "اتصال ایمیل کامل نشد",
      message: "کد ایمیل درست بود، اما هنگام ذخیره اطلاعات حساب یک خطای پیش‌بینی‌نشده رخ داد.",
      suggestion: "همین کد را یک بار دیگر امتحان کن. اگر خطا ادامه داشت، شناسه پیگیری را برای پشتیبانی بفرست.",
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
        title: "ارسال ایمیل روی سرور فعال نیست",
        message: "سرویس ارسال کد ایمیل هنوز در محیط Production تنظیم نشده است.",
        suggestion: "مدیر سایت باید تنظیمات فرستنده ایمیل و کلید سرویس ارسال را در Vercel ثبت کند.",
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
            title: "ادغام خودکار این دو حساب ممکن نیست",
            message: "کد ایمیل درست بود، اما هر دو حساب پروفایل سازنده دارند و برای جلوگیری از جابه‌جایی اشتباه اطلاعات، ادغام خودکار متوقف شد.",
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
          message: conflict.message,
          suggestion: "اطلاعات هیچ حسابی حذف نشده است. پیام خطا را برای پشتیبانی بفرست تا وضعیت دو حساب بررسی شود.",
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
