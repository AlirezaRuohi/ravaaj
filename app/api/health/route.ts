import { list } from "@vercel/blob";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";

export const dynamic = "force-dynamic";

type HealthCheck = {
  ok: boolean;
  required: boolean;
  message?: string;
};

async function withTimeout<T>(promise: Promise<T>, ms: number) {
  return Promise.race<T>([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), ms),
    ),
  ]);
}

function configured(value: string | undefined, minLength = 1) {
  return Boolean(value?.trim() && value.trim().length >= minLength);
}

export async function GET() {
  const startedAt = Date.now();
  const production = process.env.NODE_ENV === "production";
  const storageProvider = (
    process.env.MEDIA_STORAGE_PROVIDER || (production ? "vercel-blob" : "local")
  ).trim();

  const databasePromise = withTimeout(prisma.$queryRaw`SELECT 1`, 3_000);
  const redisPromise = withTimeout(redis.ping(), 3_000);
  const adminMfaPromise = withTimeout(
    prisma.adminUser.aggregate({
      where: { status: "active" },
      _count: { id: true },
    }),
    3_000,
  );
  const unprotectedAdminsPromise = withTimeout(
    prisma.adminUser.count({
      where: { status: "active", mfaEnabled: false },
    }),
    3_000,
  );

  const blobConfigured =
    storageProvider === "vercel-blob" &&
    configured(process.env.BLOB_READ_WRITE_TOKEN, 20);
  const blobPromise = blobConfigured
    ? withTimeout(
        list({ limit: 1, token: process.env.BLOB_READ_WRITE_TOKEN }),
        5_000,
      )
    : Promise.reject(new Error("blob-not-configured"));

  const [database, cache, blob, adminAggregate, unprotectedAdmins] =
    await Promise.allSettled([
      databasePromise,
      redisPromise,
      blobPromise,
      adminMfaPromise,
      unprotectedAdminsPromise,
    ]);

  const smsConfigured =
    configured(process.env.SMS_IR_API_KEY, 8) &&
    Number(process.env.SMS_IR_TEMPLATE_ID || 115980) > 0 &&
    Number(process.env.SMS_IR_LINE_NUMBER || 30001333001873) > 0;
  const emailConfigured =
    configured(process.env.RESEND_API_KEY, 8) &&
    configured(process.env.EMAIL_OTP_FROM);
  const mfaRequired = process.env.ADMIN_REQUIRE_MFA === "true";
  const activeAdminCount =
    adminAggregate.status === "fulfilled" ? adminAggregate.value._count.id : 0;
  const unprotectedAdminCount =
    unprotectedAdmins.status === "fulfilled"
      ? unprotectedAdmins.value
      : activeAdminCount;

  const checks: Record<string, HealthCheck> = {
    database: {
      ok: database.status === "fulfilled",
      required: true,
      message:
        database.status === "fulfilled"
          ? undefined
          : "اتصال دیتابیس برقرار نیست.",
    },
    redis: {
      ok: cache.status === "fulfilled",
      required: true,
      message:
        cache.status === "fulfilled"
          ? undefined
          : "Redis برای OTP و Session در دسترس نیست.",
    },
    sessionSecret: {
      ok: configured(process.env.SESSION_SECRET, 32),
      required: true,
      message: "SESSION_SECRET باید حداقل ۳۲ کاراکتر باشد.",
    },
    siteUrl: {
      ok:
        !production || process.env.NEXT_PUBLIC_SITE_URL === "https://rawag.ir",
      required: production,
      message: "دامنه Production باید https://rawag.ir باشد.",
    },
    cron: {
      ok: configured(process.env.CRON_SECRET, 24),
      required: production,
      message: "CRON_SECRET تنظیم نشده یا کوتاه است.",
    },
    storage: {
      ok: production
        ? storageProvider === "vercel-blob" &&
          blobConfigured &&
          blob.status === "fulfilled"
        : storageProvider === "local" ||
          (blobConfigured && blob.status === "fulfilled"),
      required: true,
      message: production
        ? "Vercel Blob تنظیم نشده یا دسترسی واقعی به آن شکست خورده است."
        : "در توسعه از MEDIA_STORAGE_PROVIDER=local استفاده کن یا Blob معتبر متصل کن.",
    },
    smsIr: {
      ok: smsConfigured,
      required: production,
      message: "تنظیمات SMS.ir ناقص است.",
    },
    resend: {
      ok: emailConfigured,
      required: production,
      message: "تنظیمات Resend یا فرستنده ایمیل ناقص است.",
    },
    adminMfa: {
      ok: mfaRequired && activeAdminCount > 0 && unprotectedAdminCount === 0,
      required: production,
      message: !mfaRequired
        ? "ADMIN_REQUIRE_MFA فعال نیست."
        : activeAdminCount === 0
          ? "ادمین فعال پیدا نشد."
          : `${unprotectedAdminCount} ادمین فعال MFA ندارد.`,
    },
    alertWebhook: {
      ok: configured(process.env.OPS_ALERT_WEBHOOK_URL, 12),
      required: production,
      message: "Webhook هشدار عملیاتی تنظیم نشده است.",
    },
  };

  const ready = Object.values(checks).every(
    (check) => !check.required || check.ok,
  );
  const publicChecks = Object.fromEntries(
    Object.entries(checks).map(([name, check]) => [
      name,
      {
        ok: check.ok,
        required: check.required,
        ...(check.ok ? {} : { message: check.message }),
      },
    ]),
  );

  return NextResponse.json(
    {
      ok: ready,
      status: ready ? "ready" : "degraded",
      environment: production ? "production" : "development",
      storageProvider,
      checks: publicChecks,
      responseTimeMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
    },
    { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
