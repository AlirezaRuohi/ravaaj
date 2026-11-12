import crypto from "crypto";
import { issueSignedToken, list } from "@vercel/blob";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";
import { getSmsIrConfig } from "@/lib/communications/sms-ir-config";
import { ensureDailyMaintenanceCheckpoint } from "@/lib/maintenance/checkpoint";
import {
  privateBlobCommandOptions,
  privateBlobWebhookPublicKey,
  publicBlobCommandOptions,
} from "@/lib/media/blob-config";
import { INCOMING_BLOB_PREFIX } from "@/lib/media/upload-policy";
import {
  mediaStorageProvider,
  runSupabaseStorageSmoke,
  supabaseStorageConfigReady,
} from "@/lib/media/supabase-storage";
import { IMPLEMENTED_PAYMENT_GATEWAY_PROVIDERS } from "@/lib/payments/gateways";

export const dynamic = "force-dynamic";

const CACHE_MS = Math.min(
  15 * 60_000,
  Math.max(30_000, (Number(process.env.HEALTHCHECK_CACHE_SECONDS) || 300) * 1000),
);
let cached:
  | { expiresAt: number; status: number; body: Record<string, unknown> }
  | undefined;

type HealthCheck = {
  ok: boolean;
  required: boolean;
  message?: string;
};

const NEED_REQUIRED_COLUMNS = [
  "id", "slug", "title", "description", "category", "audience", "currentSolution",
  "status", "riskLevel", "contentKind", "stage", "problem", "solution", "demoUrl",
  "readinessScore", "authorUserId", "wantsCount", "testersCount",
  "willingToPayCount", "followerCount", "commentCount", "collectedAmount",
  "metadata", "publishedAt", "createdAt", "updatedAt",
] as const;

export function isCronCheckpointFresh(input: {
  checkpointExists: boolean;
  completedAt: Date | null;
  status: string;
  anchorCreatedAt: Date;
  now?: number;
  graceHours: number;
}) {
  const now = input.now ?? Date.now();
  const graceMs = input.graceHours * 60 * 60_000;
  if (!input.checkpointExists) return now - input.anchorCreatedAt.getTime() <= graceMs;
  return Boolean(
    input.completedAt
    && Number.isFinite(input.completedAt.getTime())
    && now - input.completedAt.getTime() <= graceMs
    && ["healthy", "budget-limited"].includes(input.status),
  );
}

export function isIncomingSweepFresh(
  finishedAt: Date | null,
  now = Date.now(),
  maximumAgeMs = 2 * 60 * 60_000,
) {
  return Boolean(
    finishedAt &&
      Number.isFinite(finishedAt.getTime()) &&
      now - finishedAt.getTime() <= maximumAgeMs,
  );
}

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

function protectedHealthRequest(request: Request) {
  if (process.env.NODE_ENV !== "production") return true;
  const secret = process.env.HEALTHCHECK_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  return Boolean(secret && request.headers.get("authorization") === `Bearer ${secret}`);
}

async function checkSmsIrCredential() {
  const { apiKey, healthcheckUrl } = getSmsIrConfig();
  if (!apiKey) throw new Error("missing-key");
  const response = await fetch(healthcheckUrl, {
    method: "GET",
    headers: { "x-api-key": apiKey, accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`sms-ir-${response.status}`);
  return true;
}

async function checkResendCredential() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) throw new Error("missing-key");
  const response = await fetch("https://api.resend.com/domains?limit=1", {
    method: "GET",
    headers: { Authorization: `Bearer ${apiKey}`, accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`resend-${response.status}`);
  return true;
}

async function checkAlertWebhook() {
  const healthUrl = process.env.OPS_ALERT_WEBHOOK_HEALTH_URL?.trim();
  if (!healthUrl) {
    const configuredUrl = process.env.OPS_ALERT_WEBHOOK_URL?.trim();
    if (!configuredUrl) throw new Error("missing-url");
    new URL(configuredUrl);
    return true;
  }
  const response = await fetch(healthUrl, {
    method: "HEAD",
    cache: "no-store",
    redirect: "follow",
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`webhook-${response.status}`);
  return true;
}

async function buildReadiness() {
  const startedAt = Date.now();
  const production = process.env.NODE_ENV === "production";
  const flagEnabled = (name: string) => process.env[name]?.trim().toLowerCase() === "true";
  const emailRequired = production && (
    flagEnabled("EMAIL_LOGIN_ENABLED")
    || flagEnabled("NEWSLETTER_EMAIL_ENABLED")
    || flagEnabled("CONTACT_EMAIL_ENABLED")
  );
  const emailConfigured = configured(process.env.RESEND_API_KEY, 8) && configured(process.env.EMAIL_OTP_FROM, 6);
  const storageProviderName = mediaStorageProvider();
  const publicBlobOptions = publicBlobCommandOptions();
  const privateBlobOptions = privateBlobCommandOptions();
  const supabaseStorageConfigured =
    storageProviderName === "supabase-storage" && supabaseStorageConfigReady();
  const publicBlobConfigured =
    supabaseStorageConfigured ||
    (storageProviderName === "vercel-blob" && Boolean(publicBlobOptions));
  const privateBlobConfigured =
    supabaseStorageConfigured ||
    (storageProviderName === "vercel-blob" && Boolean(privateBlobOptions));
  const privateSigningConfigured =
    supabaseStorageConfigured ||
    (privateBlobConfigured && configured(privateBlobWebhookPublicKey(), 32));
  const supabaseStorageSmoke = supabaseStorageConfigured
    ? withTimeout(runSupabaseStorageSmoke(), 15_000)
    : null;

  const queueOverdueBefore = new Date(Date.now() - 24 * 60 * 60_000);
  const queueStaleLockBefore = new Date(Date.now() - 30 * 60_000);

  const promises = await Promise.allSettled([
    withTimeout(prisma.$queryRaw`SELECT 1`, 3_000),
    withTimeout(
      prisma.$queryRaw<Array<{ missingColumns: string[] }>>`
        WITH required("columnName") AS (VALUES ('id'), ('slug'), ('title'), ('description'), ('category'), ('audience'), ('currentSolution'), ('status'), ('riskLevel'), ('contentKind'), ('stage'), ('problem'), ('solution'), ('demoUrl'), ('readinessScore'), ('authorUserId'), ('wantsCount'), ('testersCount'), ('willingToPayCount'), ('followerCount'), ('commentCount'), ('collectedAmount'), ('metadata'), ('publishedAt'), ('createdAt'), ('updatedAt'))
        SELECT COALESCE(
          array_agg(required."columnName" ORDER BY required."columnName")
            FILTER (WHERE actual.column_name IS NULL),
          ARRAY[]::text[]
        ) AS "missingColumns"
        FROM required
        LEFT JOIN information_schema.columns actual
          ON actual.table_schema = current_schema()
         AND actual.table_name = 'needs'
         AND actual.column_name = required."columnName"
      `,
      3_000,
    ),
    withTimeout(redis.ping(), 3_000),
    storageProviderName === "supabase-storage" && supabaseStorageSmoke
      ? supabaseStorageSmoke
      : publicBlobConfigured && publicBlobOptions
        ? withTimeout(list({ limit: 1, ...publicBlobOptions }), 5_000)
        : Promise.reject(new Error("public-storage-not-configured")),
    storageProviderName === "supabase-storage" && supabaseStorageSmoke
      ? supabaseStorageSmoke
      : privateBlobConfigured && privateBlobOptions
        ? withTimeout(
            list({
              limit: 1,
              prefix: INCOMING_BLOB_PREFIX,
              ...privateBlobOptions,
            }),
            5_000,
          )
        : Promise.reject(new Error("private-storage-not-configured")),
    storageProviderName === "supabase-storage" && supabaseStorageSmoke
      ? supabaseStorageSmoke
      : privateSigningConfigured && privateBlobOptions
        ? withTimeout(
            issueSignedToken({
              ...privateBlobOptions,
              pathname: `${INCOMING_BLOB_PREFIX}health/${crypto.randomUUID()}.txt`,
              operations: ["put"],
              allowedContentTypes: ["text/plain"],
              maximumSizeInBytes: 1,
              validUntil: Date.now() + 60_000,
            }),
            5_000,
          )
        : Promise.reject(new Error("private-storage-signing-not-configured")),
    withTimeout(
      prisma.cronRun.findFirst({
        where: { job: "media-incoming-sweep", ok: true },
        orderBy: { finishedAt: "desc" },
        select: { finishedAt: true, result: true },
      }),
      3_000,
    ),
    withTimeout(
      prisma.maintenanceCheckpoint.findUnique({
        where: { job: "media-processing-worker" },
        select: { status: true, updatedAt: true, metadata: true },
      }),
      3_000,
    ),
    withTimeout(
      prisma.adminUser.aggregate({
        where: { status: "active" },
        _count: { id: true },
      }),
      3_000,
    ),
    withTimeout(prisma.paymentGateway.count({ where: { active: true, provider: { in: [...IMPLEMENTED_PAYMENT_GATEWAY_PROVIDERS] }, accessMode: "authenticated" } }), 3_000),
    withTimeout(
      prisma.adminUser.count({ where: { status: "active", mfaEnabled: false } }),
      3_000,
    ),
    withTimeout(
      prisma.adminUser.count({ where: { status: "active", email: { endsWith: "@ravaj.local", mode: "insensitive" } } }),
      3_000,
    ),
    production ? checkSmsIrCredential() : Promise.resolve(true),
    production && emailConfigured ? checkResendCredential() : Promise.resolve(true),
    production && Boolean(process.env.OPS_ALERT_WEBHOOK_URL?.trim())
      ? checkAlertWebhook()
      : Promise.resolve(true),
    withTimeout(ensureDailyMaintenanceCheckpoint(), 3_000),
    withTimeout(
      prisma.backgroundJob.count({
        where: {
          OR: [
            { status: "running", lockedAt: { lt: queueStaleLockBefore } },
            { status: "queued", runAt: { lt: queueOverdueBefore } },
          ],
        },
      }),
      3_000,
    ),
  ]);
  const [
    database,
    needSchema,
    cache,
    publicBlob,
    privateBlob,
    privateBlobSigning,
    incomingSweep,
    mediaWorker,
    adminAggregate,
    activeGateways,
    unprotectedAdmins,
    unsafeSeedAdmins,
    sms,
    resend,
    webhook,
    cronRun,
    unhealthyBackgroundJobs,
  ] = promises;
  const missingNeedColumns = needSchema.status === "fulfilled"
    ? needSchema.value[0]?.missingColumns ?? [...NEED_REQUIRED_COLUMNS]
    : [...NEED_REQUIRED_COLUMNS];
  const activeAdminCount =
    adminAggregate.status === "fulfilled" ? adminAggregate.value._count.id : 0;
  const unprotectedAdminCount =
    unprotectedAdmins.status === "fulfilled" ? unprotectedAdmins.value : activeAdminCount;
  const unsafeSeedAdminCount = unsafeSeedAdmins.status === "fulfilled" ? unsafeSeedAdmins.value : activeAdminCount;
  const mfaRequired = process.env.ADMIN_REQUIRE_MFA === "true";
  const cronGraceHours = Math.min(72, Math.max(25, Number(process.env.DAILY_CRON_HEALTH_GRACE_HOURS ?? 36)));
  const cronCheckpointExists = cronRun.status === "fulfilled" && Boolean(cronRun.value.completedAt);
  const cronCompletedAt = cronRun.status === "fulfilled" ? cronRun.value.completedAt : null;
  const cronAnchorCreatedAt = cronRun.status === "fulfilled" ? cronRun.value.createdAt : new Date(0);
  const cronFresh = isCronCheckpointFresh({
    checkpointExists: cronCheckpointExists,
    completedAt: cronCompletedAt,
    status: cronRun.status === "fulfilled" ? cronRun.value.status : "",
    anchorCreatedAt: cronAnchorCreatedAt,
    graceHours: cronGraceHours,
  });
  const incomingSweepFinishedAt =
    incomingSweep.status === "fulfilled"
      ? incomingSweep.value?.finishedAt ?? null
      : null;
  const incomingSweepFresh = isIncomingSweepFresh(incomingSweepFinishedAt);
  const videoUploadsRequested =
    process.env.MEDIA_VIDEO_UPLOADS_ENABLED?.trim().toLowerCase() === "true";
  const vercelNativeVideo = process.env.VERCEL === "1";
  const mediaWorkerFresh = Boolean(
    mediaWorker.status === "fulfilled" &&
      mediaWorker.value?.status === "healthy" &&
      Date.now() - mediaWorker.value.updatedAt.getTime() <= 2 * 60_000,
  );

  const checks: Record<string, HealthCheck> = {
    database: {
      ok: database.status === "fulfilled",
      required: true,
      message: "اتصال دیتابیس برقرار نیست.",
    },
    needSchema: {
      ok: needSchema.status === "fulfilled" && missingNeedColumns.length === 0,
      required: true,
      message: missingNeedColumns.length
        ? `ساختار جدول needs ناقص است. ستون‌های جاافتاده: ${missingNeedColumns.join("، ")}`
        : "ساختار جدول needs قابل بررسی نیست.",
    },
    redis: {
      ok: cache.status === "fulfilled",
      required: true,
      message: "Redis برای OTP و Session در دسترس نیست.",
    },
    paymentGatewayRegistry: {
      ok: activeGateways.status === "fulfilled" && activeGateways.value > 0,
      required: production,
      message: "هیچ درگاه پرداخت فعال و قابل استفاده‌ای برای کاربران واردشده ثبت نشده است.",
    },
    sessionSecret: {
      ok: configured(process.env.SESSION_SECRET, 32),
      required: true,
      message: "SESSION_SECRET باید حداقل ۳۲ کاراکتر باشد.",
    },
    siteUrl: {
      ok: !production || new Set(["https://www.ravaaj.ir", "https://famous-zabaione-2e0d31.netlify.app"]).has(process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || "https://www.ravaaj.ir"),
      required: production,
      message: "دامنه Production باید https://www.ravaaj.ir باشد.",
    },
    cronSecret: {
      ok: configured(process.env.CRON_SECRET, 24),
      required: production,
      message: "CRON_SECRET تنظیم نشده یا کوتاه است.",
    },
    dailyCronFreshness: {
      ok: !production || cronFresh,
      required: production,
      message: cronCheckpointExists
        ? `اجرای موفق Cron روزانه در ${cronGraceHours} ساعت اخیر ثبت نشده است.`
        : "هنوز اولین اجرای Cron روزانه ثبت نشده است.",
    },
    backgroundJobs: {
      ok: unhealthyBackgroundJobs.status === "fulfilled" && unhealthyBackgroundJobs.value === 0,
      required: production,
      message: "یک Job قدیمی در صف مانده یا Lock یک Worker منقضی شده است.",
    },
    publicBlob: {
      ok: production
        ? ((storageProviderName === "supabase-storage" || storageProviderName === "vercel-blob") &&
          publicBlobConfigured &&
          publicBlob.status === "fulfilled")
        : storageProviderName === "local" ||
          (publicBlobConfigured && publicBlob.status === "fulfilled"),
      required: true,
      message: production
        ? "Public Storage تنظیم نشده یا دسترسی واقعی به آن شکست خورده است."
        : "در توسعه از Storage محلی یا Storage معتبر استفاده کن.",
    },
    privateBlob: {
      ok:
        privateBlobConfigured &&
        privateBlob.status === "fulfilled",
      required: production,
      message: "Private Storage یا دسترسی فهرست‌کردن Prefix قرنطینه معتبر نیست.",
    },
    privateBlobSigning: {
      ok:
        privateSigningConfigured &&
        privateBlobSigning.status === "fulfilled",
      required: production,
      message: "صدور مجوز Signed Upload برای Private Storage شکست خورده است.",
    },
    incomingSweep: {
      ok: !production || incomingSweepFresh,
      required: production,
      message: incomingSweepFinishedAt
        ? `آخرین Sweep موفق در ${incomingSweepFinishedAt.toISOString()} ثبت شده و بیش از دو ساعت گذشته است.`
        : "هیچ اجرای موفقی برای Sweep ساعتی incoming ثبت نشده است.",
    },
    mediaProcessingWorker: {
      ok: vercelNativeVideo || !videoUploadsRequested || mediaWorkerFresh,
      required: production && videoUploadsRequested && !vercelNativeVideo,
      message: "Heartbeat مربوط به Worker پردازش ویدیو در دو دقیقه اخیر ثبت نشده است.",
    },
    smsIr: {
      ok: (() => {
        const config = getSmsIrConfig();
        return sms.status === "fulfilled"
          && Boolean(config.apiKey)
          && Boolean(config.templateId)
          && Boolean(config.lineNumber)
          && Boolean(config.codeParameter);
      })(),
      required: production,
      message: "API Key یا تنظیمات پروژه SMS.ir معتبر نیست.",
    },
    resend: {
      ok: !emailRequired || (emailConfigured && resend.status === "fulfilled"),
      required: emailRequired,
      message: "ارسال ایمیل فعال شده اما Credential سرویس Resend یا فرستنده تأییدشده معتبر نیست.",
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
    adminSeedIdentity: {
      ok: !production || unsafeSeedAdminCount === 0,
      required: production,
      message: `${unsafeSeedAdminCount} ادمین فعال هنوز از دامنه نمونه ravaj.local استفاده می‌کند.`,
    },
    alertWebhook: {
      ok: webhook.status === "fulfilled",
      required: production && Boolean(process.env.OPS_ALERT_WEBHOOK_URL?.trim()),
      message: "Webhook هشدار عملیاتی تنظیم نشده یا Health URL آن پاسخ نمی‌دهد.",
    },
  };
  const ready = Object.values(checks).every((check) => !check.required || check.ok);
  const body = {
    ok: ready,
    status: ready ? "ready" : "degraded",
    environment: production ? "production" : "development",
    storageProvider: storageProviderName,
    checks,
    responseTimeMs: Date.now() - startedAt,
    timestamp: new Date().toISOString(),
  };
  return { status: ready ? 200 : 503, body };
}

export async function GET(request: Request) {
  if (!protectedHealthRequest(request)) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(cached.body, {
      status: cached.status,
      headers: { "Cache-Control": "private, max-age=15" },
    });
  }
  const result = await buildReadiness();
  cached = { ...result, expiresAt: Date.now() + CACHE_MS };
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { "Cache-Control": "private, max-age=15" },
  });
}
