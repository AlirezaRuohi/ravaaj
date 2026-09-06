import { Prisma } from "@prisma/client";
import { list } from "@vercel/blob";
import { unstable_cache } from "next/cache";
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

type SnapshotRow = {
  bucketStart: Date;
  checkedAt: Date;
  overallStatus: string;
  services: Prisma.JsonValue;
};

const SNAPSHOT_BUCKET_MS = 5 * 60_000;
const HISTORY_INTERVAL_MS = 24 * 60 * 60_000;
const HISTORY_SEGMENTS = 30;
const HISTORY_WINDOW_HOURS = HISTORY_SEGMENTS * 24;
const SUMMARY_FRESH_MS = 5 * 60_000;
const SERVICE_STATUSES = new Set<PublicServiceStatus>(["operational", "degraded", "outage", "maintenance"]);
const OVERALL_STATUSES = new Set<PublicSystemStatus["status"]>(["operational", "degraded", "major_outage"]);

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
  const currentIntervalStart = Math.floor(checkedAt.getTime() / HISTORY_INTERVAL_MS) * HISTORY_INTERVAL_MS;
  const firstIntervalStart = currentIntervalStart - ((HISTORY_SEGMENTS - 1) * HISTORY_INTERVAL_MS);
  const parsedSnapshots = snapshots.map((snapshot) => ({
    at: snapshot.checkedAt.getTime(),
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

async function readStatusSnapshots(checkedAt: Date): Promise<SnapshotRow[]> {
  const since = new Date(checkedAt.getTime() - (HISTORY_WINDOW_HOURS * 60 * 60_000) - HISTORY_INTERVAL_MS);
  try {
    return await prisma.serviceStatusSnapshot.findMany({
      where: { checkedAt: { gte: since } },
      orderBy: { checkedAt: "asc" },
      select: {
        bucketStart: true,
        checkedAt: true,
        overallStatus: true,
        services: true,
      },
    });
  } catch {
    // History is non-critical. During a rolling deploy the application may run
    // briefly before the migration reaches the database; live status must still work.
    return [];
  }
}

async function recordStatusSnapshot(input: {
  checkedAt: Date;
  overallStatus: PublicSystemStatus["status"];
  services: Array<Pick<PublicStatusService, "id" | "status">>;
  responseTimeMs: number;
}) {
  const bucketStart = new Date(Math.floor(input.checkedAt.getTime() / SNAPSHOT_BUCKET_MS) * SNAPSHOT_BUCKET_MS);
  const serviceMap = Object.fromEntries(input.services.map((service) => [service.id, service.status]));

  try {
    await prisma.serviceStatusSnapshot.upsert({
      where: { bucketStart },
      create: {
        bucketStart,
        checkedAt: input.checkedAt,
        overallStatus: input.overallStatus,
        services: serviceMap as Prisma.InputJsonValue,
        responseTimeMs: input.responseTimeMs,
      },
      update: {
        checkedAt: input.checkedAt,
        overallStatus: input.overallStatus,
        services: serviceMap as Prisma.InputJsonValue,
        responseTimeMs: input.responseTimeMs,
      },
    });
  } catch {
    // Status telemetry is non-critical. The page must keep working during rolling
    // migrations or a temporary persistence failure.
  }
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

async function buildPublicSystemStatus(): Promise<PublicSystemStatus> {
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

  // Dependent probes are skipped when their core dependency is down. This keeps
  // the monitoring endpoint from amplifying an outage or consuming avoidable quota.
  const [smsProvider, paymentRegistry, backgroundJobs] = await Promise.all([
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
  ]);

  const smsOk = smsProvider.ok;
  const storageOk = storage.ok;
  const paymentCount = paymentRegistry.ok ? Number(paymentRegistry.value ?? 0) : 0;
  const backgroundIssueCount = backgroundJobs.ok ? Number(backgroundJobs.value ?? 0) : 1;
  const emailIsDisabled = emailProvider.ok && emailProvider.value === "disabled";

  const servicesWithoutHistory: Array<Omit<PublicStatusService, "history">> = [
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
      status: backgroundJobs.ok && backgroundIssueCount === 0 ? "operational" : backgroundJobs.ok ? "degraded" : "outage",
      latencyMs: backgroundJobs.latencyMs,
      detail: backgroundJobs.ok && backgroundIssueCount === 0
        ? "صف‌های پس‌زمینه وضعیت طبیعی دارند."
        : backgroundJobs.ok
          ? "یک یا چند پردازش قدیمی یا متوقف‌شده نیازمند بررسی است."
          : "وضعیت پردازش‌های پس‌زمینه قابل بررسی نیست.",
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

  const coreServices = servicesWithoutHistory.filter((item) => item.status !== "maintenance");
  const outageCount = coreServices.filter((item) => item.status === "outage").length;
  const degradedCount = coreServices.filter((item) => item.status === "degraded").length;
  const overallStatus: PublicSystemStatus["status"] = outageCount >= 2 || !dbOk
    ? "major_outage"
    : outageCount > 0 || degradedCount > 0
      ? "degraded"
      : "operational";
  const copy = overallCopy(overallStatus);
  const responseTimeMs = Date.now() - startedAt;

  await recordStatusSnapshot({
    checkedAt,
    overallStatus,
    services: servicesWithoutHistory,
    responseTimeMs,
  });

  const snapshots = await readStatusSnapshots(checkedAt);
  const services: PublicStatusService[] = servicesWithoutHistory.map((service) => ({
    ...service,
    history: buildHistory(service.id, service.status, checkedAt, snapshots),
  }));

  return {
    ok: overallStatus === "operational",
    status: overallStatus,
    headline: copy.headline,
    summary: copy.summary,
    services,
    checkedAt: checkedAt.toISOString(),
    responseTimeMs,
    historyWindowHours: HISTORY_WINDOW_HOURS,
  };
}

export async function capturePublicSystemStatus() {
  return buildPublicSystemStatus();
}

export async function prunePublicStatusSnapshots(now = new Date()) {
  const before = new Date(now.getTime() - ((HISTORY_WINDOW_HOURS + 24 * 7) * 60 * 60_000));
  try {
    const result = await prisma.serviceStatusSnapshot.deleteMany({
      where: { checkedAt: { lt: before } },
    });
    return result.count;
  } catch {
    return 0;
  }
}

export const getPublicSystemStatus = unstable_cache(
  buildPublicSystemStatus,
  ["public-system-status-v2"],
  { revalidate: 60 },
);

async function buildPublicStatusSummary(): Promise<PublicStatusSummary> {
  try {
    const latest = await prisma.serviceStatusSnapshot.findFirst({
      orderBy: { checkedAt: "desc" },
      select: { overallStatus: true, checkedAt: true },
    });

    if (latest && Date.now() - latest.checkedAt.getTime() <= SUMMARY_FRESH_MS && OVERALL_STATUSES.has(latest.overallStatus as PublicSystemStatus["status"])) {
      const status = latest.overallStatus as PublicSystemStatus["status"];
      const copy = overallCopy(status);
      return {
        ok: status === "operational",
        status,
        headline: copy.headline,
        summary: copy.summary,
        checkedAt: latest.checkedAt.toISOString(),
      };
    }
  } catch {
    // Fall back to the cached live probe during rolling migrations or telemetry failures.
  }

  const live = await getPublicSystemStatus();
  return {
    ok: live.ok,
    status: live.status,
    headline: live.headline,
    summary: live.summary,
    checkedAt: live.checkedAt,
  };
}

export const getPublicStatusSummary = unstable_cache(
  buildPublicStatusSummary,
  ["public-status-summary-v1"],
  { revalidate: 300 },
);
