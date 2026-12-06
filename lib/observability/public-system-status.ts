import { Prisma } from "@prisma/client";
import { list } from "@vercel/blob";
import { unstable_cache } from "next/cache";
import { publicReadCache } from "@/lib/cache/public-discovery";
import { readDailyMaintenanceSchedule } from "@/lib/maintenance/schedule";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";
import { getSmsIrConfig } from "@/lib/communications/sms-ir-config";
import { publicBlobCommandOptions } from "@/lib/media/blob-config";
import { IMPLEMENTED_PAYMENT_GATEWAY_PROVIDERS } from "@/lib/payments/gateways";

export type PublicServiceStatus = "operational" | "degraded" | "outage" | "maintenance";
export type PublicHistoryStatus = PublicServiceStatus | "unknown";

export type PublicStatusHistoryPoint = {
  at: string;
  status: PublicHistoryStatus;
};

export type PublicStatusService = {
  id: string;
  name: string;
  description: string;
  status: PublicServiceStatus;
  latencyMs: number | null;
  detail: string;
  history: PublicStatusHistoryPoint[];
};

export type PublicSystemStatus = {
  ok: boolean;
  status: "operational" | "degraded" | "major_outage";
  headline: string;
  summary: string;
  services: PublicStatusService[];
  checkedAt: string;
  responseTimeMs: number;
  historyWindowHours: number;
};

export type PublicStatusSummary = Pick<PublicSystemStatus, "ok" | "status" | "headline" | "summary" | "checkedAt">;

type ProbeResult<T = unknown> = {
  ok: boolean;
  latencyMs: number | null;
  value?: T;
};

export type LiveStatusService = Omit<PublicStatusService, "history">;
export type LiveSystemStatus = Omit<PublicSystemStatus, "services" | "historyWindowHours"> & {
  services: LiveStatusService[];
};

type SnapshotRow = {
  bucketStart: string;
  checkedAt: string;
  overallStatus: string;
  services: Prisma.JsonValue;
};

const HISTORY_INTERVAL_MS = 24 * 60 * 60_000;
const HISTORY_SEGMENTS = 30;
const HISTORY_WINDOW_HOURS = HISTORY_SEGMENTS * 24;
const LIVE_REVALIDATE_SECONDS = 5 * 60;
const HISTORY_REVALIDATE_SECONDS = 60 * 60;
const SERVICE_STATUSES = new Set<PublicServiceStatus>(["operational", "degraded", "outage", "maintenance"]);

function utcDayStart(value: Date) {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}

async function probe<T>(task: () => Promise<T>, timeoutMs: number): Promise<ProbeResult<T>> {
  const startedAt = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const value = await Promise.race([
      task(),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("status-probe-timeout")), timeoutMs);
      }),
    ]);
    return { ok: true, latencyMs: Date.now() - startedAt, value };
  } catch {
    return { ok: false, latencyMs: Date.now() - startedAt };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function enabled(name: string) {
  return process.env[name]?.trim().toLowerCase() === "true";
}

function serviceStatus(ok: boolean, degraded = false): PublicServiceStatus {
  if (!ok) return "outage";
  return degraded ? "degraded" : "operational";
}

function normalizeServiceMap(value: Prisma.JsonValue): Record<string, PublicServiceStatus> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, PublicServiceStatus> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (typeof raw === "string" && SERVICE_STATUSES.has(raw as PublicServiceStatus)) {
      result[key] = raw as PublicServiceStatus;
    }
  }
  return result;
}

function severity(status: PublicServiceStatus) {
  if (status === "outage") return 3;
  if (status === "degraded") return 2;
  if (status === "maintenance") return 1;
  return 0;
}

function worstStatus(values: PublicServiceStatus[]): PublicHistoryStatus {
  if (!values.length) return "unknown";
  return values.reduce((worst, current) => severity(current) > severity(worst) ? current : worst, values[0]);
}

function buildHistory(
  serviceId: string,
  currentStatus: PublicServiceStatus,
  checkedAt: Date,
  snapshots: SnapshotRow[],
): PublicStatusHistoryPoint[] {
  const currentIntervalStart = utcDayStart(checkedAt).getTime();
  const firstIntervalStart = currentIntervalStart - ((HISTORY_SEGMENTS - 1) * HISTORY_INTERVAL_MS);
  const parsedSnapshots = snapshots.map((snapshot) => ({
    at: new Date(snapshot.checkedAt).getTime(),
    services: normalizeServiceMap(snapshot.services),
  }));

  return Array.from({ length: HISTORY_SEGMENTS }, (_, index) => {
    const intervalStart = firstIntervalStart + (index * HISTORY_INTERVAL_MS);
    const intervalEnd = intervalStart + HISTORY_INTERVAL_MS;
    const values = parsedSnapshots
      .filter((snapshot) => snapshot.at >= intervalStart && snapshot.at < intervalEnd)
      .map((snapshot) => snapshot.services[serviceId])
      .filter((status): status is PublicServiceStatus => Boolean(status));

    if (checkedAt.getTime() >= intervalStart && checkedAt.getTime() < intervalEnd) {
      values.push(currentStatus);
    }

    return {
      at: new Date(intervalStart).toISOString(),
      status: worstStatus(values),
    };
  });
}

function overallCopy(status: PublicSystemStatus["status"]) {
  if (status === "operational") {
    return {
      headline: "همه سرویس‌های اصلی فعال‌اند",
      summary: "در حال حاضر اختلال فعالی در سرویس‌های اصلی رواج مشاهده نمی‌شود.",
    };
  }
  if (status === "degraded") {
    return {
      headline: "برخی سرویس‌ها با اختلال جزئی روبه‌رو هستند",
      summary: "در بخشی از سرویس‌ها کاهش کیفیت مشاهده شده است. تیم فنی وضعیت را زیر نظر دارد.",
    };
  }
  return {
    headline: "اختلال در بخشی از سرویس‌های رواج",
    summary: "دسترسی به برخی قابلیت‌ها با اختلال روبه‌رو است. تیم فنی در حال پیگیری و بازیابی سرویس‌هاست.",
  };
}

export async function buildLiveSystemStatus(): Promise<LiveSystemStatus> {
  const startedAt = Date.now();
  const checkedAt = new Date();
  const production = process.env.NODE_ENV === "production";
  const storageProvider = (process.env.MEDIA_STORAGE_PROVIDER || (production ? "vercel-blob" : "local")).trim();
  const blobOptions = publicBlobCommandOptions();
  const smsConfig = getSmsIrConfig();
  const emailEnabled = enabled("EMAIL_LOGIN_ENABLED") || enabled("NEWSLETTER_EMAIL_ENABLED") || enabled("CONTACT_EMAIL_ENABLED");

  const [database, redisProbe, storage, emailProvider] = await Promise.all([
    probe(() => prisma.$queryRaw`SELECT 1`, 3_000),
    probe(() => redis.ping(), 2_500),
    probe(async () => {
      if (storageProvider === "local" && !production) return true;
      if (storageProvider !== "vercel-blob" || !blobOptions) throw new Error("blob-not-configured");
      await list({ limit: 1, ...blobOptions });
      return true;
    }, 4_500),
    probe(async () => {
      if (!emailEnabled) return "disabled" as const;
      const apiKey = process.env.RESEND_API_KEY?.trim();
      if (!apiKey) throw new Error("email-not-configured");
      const response = await fetch("https://api.resend.com/domains?limit=1", {
        method: "GET",
        headers: { Authorization: `Bearer ${apiKey}`, accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(4_000),
      });
      if (!response.ok) throw new Error("email-provider-unavailable");
      return "enabled" as const;
    }, 4_500),
  ]);

  const dbOk = database.ok;
  const redisOk = redisProbe.ok;

  // Dependent probes are skipped when their core dependency is down. This avoids
  // turning a single outage into a burst of avoidable downstream requests.
  const [smsProvider, paymentRegistry, backgroundJobs, dailyMaintenance] = await Promise.all([
    redisOk
      ? probe(async () => {
          if (!smsConfig.apiKey || !smsConfig.templateId || !smsConfig.lineNumber || !smsConfig.codeParameter) {
            throw new Error("sms-not-configured");
          }
          const response = await fetch(smsConfig.healthcheckUrl, {
            method: "GET",
            headers: { "x-api-key": smsConfig.apiKey, accept: "application/json" },
            cache: "no-store",
            signal: AbortSignal.timeout(4_000),
          });
          if (!response.ok) throw new Error("sms-provider-unavailable");
          return true;
        }, 4_500)
      : Promise.resolve<ProbeResult>({ ok: false, latencyMs: null }),
    dbOk
      ? probe(
          () => prisma.paymentGateway.count({
            where: {
              active: true,
              provider: { in: [...IMPLEMENTED_PAYMENT_GATEWAY_PROVIDERS] },
              accessMode: "authenticated",
            },
          }),
          3_000,
        )
      : Promise.resolve<ProbeResult<number>>({ ok: false, latencyMs: null }),
    dbOk
      ? probe(
          () => prisma.backgroundJob.count({
            where: {
              OR: [
                { status: "running", lockedAt: { lt: new Date(Date.now() - 30 * 60_000) } },
                { status: "queued", runAt: { lt: new Date(Date.now() - 24 * 60 * 60_000) } },
              ],
            },
          }),
          3_000,
        )
      : Promise.resolve<ProbeResult<number>>({ ok: false, latencyMs: null }),
    dbOk ? probe(() => readDailyMaintenanceSchedule(), 3_000) : null,
  ]);

  const smsOk = smsProvider.ok;
  const storageOk = storage.ok;
  const paymentCount = paymentRegistry.ok ? Number(paymentRegistry.value ?? 0) : 0;
  const backgroundIssueCount = backgroundJobs.ok ? Number(backgroundJobs.value ?? 0) : 1;
  const scheduleUnknown = dailyMaintenance?.ok !== true;
  const scheduleMissed = dailyMaintenance?.value?.missed === true;
  const emailIsDisabled = emailProvider.ok && emailProvider.value === "disabled";

  const services: LiveStatusService[] = [
    {
      id: "web",
      name: "وب‌سایت و API",
      description: "دسترسی به صفحات عمومی و APIهای اصلی رواج",
      status: "operational",
      latencyMs: null,
      detail: "سرویس اصلی در دسترس است.",
    },
    {
      id: "database",
      name: "پایگاه داده",
      description: "داده‌های کاربران، محصولات، همراهی‌ها و عملیات اصلی",
      status: serviceStatus(dbOk),
      latencyMs: database.latencyMs,
      detail: dbOk ? "اتصال پایگاه داده پایدار است." : "اتصال پایگاه داده با اختلال روبه‌رو است.",
    },
    {
      id: "auth",
      name: "ورود و نشست کاربران",
      description: "ورود، نشست، محدودسازی درخواست و وضعیت‌های کوتاه‌عمر امنیتی",
      status: dbOk && redisOk ? "operational" : "outage",
      latencyMs: redisProbe.latencyMs,
      detail: dbOk && redisOk
        ? "زیرساخت ورود و نشست در دسترس است."
        : !redisOk
          ? "زیرساخت موقت احراز هویت در دسترس نیست."
          : "وابستگی پایگاه داده احراز هویت در دسترس نیست.",
    },
    {
      id: "otp",
      name: "پیامک و کد یکبارمصرف",
      description: "ارسال OTP و پیامک‌های امنیتی",
      status: redisOk && smsOk ? "operational" : "outage",
      latencyMs: smsProvider.latencyMs,
      detail: redisOk && smsOk
        ? "ارسال کد یکبارمصرف آماده است."
        : !redisOk
          ? "OTP به‌دلیل اختلال در زیرساخت وضعیت موقت در دسترس نیست."
          : "ارتباط با سرویس پیامک با اختلال روبه‌رو است.",
    },
    {
      id: "storage",
      name: "فایل‌ها و رسانه",
      description: "تصاویر، فایل‌ها و محتوای رسانه‌ای رواج",
      status: serviceStatus(storageOk),
      latencyMs: storage.latencyMs,
      detail: storageOk ? "فضای ذخیره‌سازی رسانه در دسترس است." : "فضای ذخیره‌سازی رسانه با اختلال روبه‌رو است.",
    },
    {
      id: "payments",
      name: "پرداخت و درگاه‌ها",
      description: "ثبت پرداخت و دسترسی به درگاه‌های فعال",
      status: paymentRegistry.ok && paymentCount > 0 ? "operational" : paymentRegistry.ok ? "degraded" : "outage",
      latencyMs: paymentRegistry.latencyMs,
      detail: paymentRegistry.ok && paymentCount > 0
        ? "درگاه پرداخت فعال آماده پردازش است."
        : paymentRegistry.ok
          ? "درگاه فعال قابل استفاده‌ای ثبت نشده است."
          : "وضعیت درگاه‌های پرداخت قابل بررسی نیست.",
    },
    {
      id: "jobs",
      name: "پردازش‌های پس‌زمینه",
      description: "صف‌ها، پردازش‌های زمان‌بندی‌شده و کارهای غیرهمزمان",
      status: !backgroundJobs.ok ? "outage" : backgroundIssueCount || scheduleMissed || scheduleUnknown ? "degraded" : "operational",
      latencyMs: backgroundJobs.latencyMs,
      detail: !backgroundJobs.ok
        ? "وضعیت پردازش‌های پس‌زمینه قابل بررسی نیست."
        : scheduleMissed
          ? "اجرای موفق کارهای روزانه در موعد ثبت نشده است."
          : scheduleUnknown
            ? "زمان آخرین اجرای کارهای روزانه قابل بررسی نیست."
            : backgroundIssueCount
              ? "یک یا چند پردازش قدیمی یا متوقف‌شده نیازمند بررسی است."
              : "صف‌ها و زمان‌بندی کارهای روزانه وضعیت طبیعی دارند.",
    },
    {
      id: "email",
      name: "ایمیل و اعلان‌ها",
      description: "ایمیل ورود، اعلان‌ها و پیام‌های سیستمی",
      status: emailIsDisabled ? "maintenance" : serviceStatus(emailProvider.ok),
      latencyMs: emailIsDisabled ? null : emailProvider.latencyMs,
      detail: emailIsDisabled
        ? "ارسال ایمیل در تنظیمات فعلی فعال نیست."
        : emailProvider.ok
          ? "سرویس ارسال ایمیل در دسترس است."
          : "سرویس ارسال ایمیل با اختلال روبه‌رو است.",
    },
  ];

  const coreServices = services.filter((item) => item.status !== "maintenance");
  const outageCount = coreServices.filter((item) => item.status === "outage").length;
  const degradedCount = coreServices.filter((item) => item.status === "degraded").length;
  const overallStatus: PublicSystemStatus["status"] = outageCount >= 2 || !dbOk
    ? "major_outage"
    : outageCount > 0 || degradedCount > 0
      ? "degraded"
      : "operational";
  const copy = overallCopy(overallStatus);

  return {
    ok: overallStatus === "operational",
    status: overallStatus,
    headline: copy.headline,
    summary: copy.summary,
    services,
    checkedAt: checkedAt.toISOString(),
    responseTimeMs: Date.now() - startedAt,
  };
}

export const getSharedLiveSystemStatus = publicReadCache("shared-live-status", buildLiveSystemStatus, 30, ["shared-live-status-v1"]);

const getCachedLiveSystemStatus = unstable_cache(
  getSharedLiveSystemStatus,
  ["public-system-live-v4"],
  { revalidate: LIVE_REVALIDATE_SECONDS },
);

async function readStatusSnapshots(): Promise<SnapshotRow[]> {
  const now = new Date();
  const since = new Date(utcDayStart(now).getTime() - ((HISTORY_SEGMENTS - 1) * HISTORY_INTERVAL_MS));
  try {
    const rows = await prisma.serviceStatusSnapshot.findMany({
      where: { checkedAt: { gte: since } },
      orderBy: { checkedAt: "asc" },
      select: {
        bucketStart: true,
        checkedAt: true,
        overallStatus: true,
        services: true,
      },
    });
    return rows.map((row) => ({
      bucketStart: row.bucketStart.toISOString(),
      checkedAt: row.checkedAt.toISOString(),
      overallStatus: row.overallStatus,
      services: row.services,
    }));
  } catch {
    // Historical telemetry must never take the public status page down.
    return [];
  }
}

const getCachedStatusSnapshots = unstable_cache(
  readStatusSnapshots,
  ["public-status-history-v4"],
  { revalidate: HISTORY_REVALIDATE_SECONDS },
);

async function recordDailyStatusSnapshot(live: LiveSystemStatus) {
  const checkedAt = new Date(live.checkedAt);
  const bucketStart = utcDayStart(checkedAt);
  const serviceMap = Object.fromEntries(live.services.map((service) => [service.id, service.status]));

  await prisma.serviceStatusSnapshot.upsert({
    where: { bucketStart },
    create: {
      bucketStart,
      checkedAt,
      overallStatus: live.status,
      services: serviceMap as Prisma.InputJsonValue,
      responseTimeMs: live.responseTimeMs,
    },
    update: {
      checkedAt,
      overallStatus: live.status,
      services: serviceMap as Prisma.InputJsonValue,
      responseTimeMs: live.responseTimeMs,
    },
  });
}

export async function prunePublicStatusSnapshots(now = new Date()) {
  const keepFrom = new Date(utcDayStart(now).getTime() - ((HISTORY_SEGMENTS - 1) * HISTORY_INTERVAL_MS));

  const [oldRows, recentRows] = await Promise.all([
    prisma.serviceStatusSnapshot.deleteMany({ where: { checkedAt: { lt: keepFrom } } }),
    prisma.serviceStatusSnapshot.findMany({
      where: { checkedAt: { gte: keepFrom } },
      orderBy: { checkedAt: "desc" },
      select: { bucketStart: true, checkedAt: true },
    }),
  ]);

  // Compact legacy five-minute buckets left by earlier versions. In steady state
  // there is exactly one row per UTC day and at most 30 rows in this table.
  const grouped = new Map<string, typeof recentRows>();
  for (const row of recentRows) {
    const dayKey = utcDayStart(row.checkedAt).toISOString();
    const items = grouped.get(dayKey) ?? [];
    items.push(row);
    grouped.set(dayKey, items);
  }

  const duplicateBuckets: Date[] = [];
  for (const rows of grouped.values()) {
    const canonical = rows.find((row) => row.bucketStart.getTime() === utcDayStart(row.checkedAt).getTime()) ?? rows.at(0);
    if (!canonical) continue;
    for (const row of rows) {
      if (row.bucketStart.getTime() !== canonical.bucketStart.getTime()) duplicateBuckets.push(row.bucketStart);
    }
  }

  const duplicates = duplicateBuckets.length
    ? await prisma.serviceStatusSnapshot.deleteMany({ where: { bucketStart: { in: duplicateBuckets } } })
    : { count: 0 };

  return oldRows.count + duplicates.count;
}

export async function capturePublicSystemStatus() {
  const live = await buildLiveSystemStatus();
  await recordDailyStatusSnapshot(live);
  return live;
}

export async function getPublicSystemStatus(): Promise<PublicSystemStatus> {
  const [live, snapshots] = await Promise.all([
    getCachedLiveSystemStatus(),
    getCachedStatusSnapshots(),
  ]);
  const checkedAt = new Date(live.checkedAt);

  return {
    ...live,
    services: live.services.map((service) => ({
      ...service,
      history: buildHistory(service.id, service.status, checkedAt, snapshots),
    })),
    historyWindowHours: HISTORY_WINDOW_HOURS,
  };
}

export async function getPublicStatusSummary(): Promise<PublicStatusSummary> {
  const live = await getCachedLiveSystemStatus();
  return {
    ok: live.ok,
    status: live.status,
    headline: live.headline,
    summary: live.summary,
    checkedAt: live.checkedAt,
  };
}
