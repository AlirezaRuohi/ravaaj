import { list } from "@vercel/blob";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";
import { getSmsIrConfig } from "@/lib/communications/sms-ir-config";
import { publicBlobCommandOptions } from "@/lib/media/blob-config";
import { IMPLEMENTED_PAYMENT_GATEWAY_PROVIDERS } from "@/lib/payments/gateways";

export type PublicServiceStatus = "operational" | "degraded" | "outage" | "maintenance";

export type PublicStatusService = {
  id: string;
  name: string;
  description: string;
  status: PublicServiceStatus;
  latencyMs: number | null;
  detail: string;
};

export type PublicSystemStatus = {
  ok: boolean;
  status: "operational" | "degraded" | "major_outage";
  headline: string;
  summary: string;
  services: PublicStatusService[];
  checkedAt: string;
  responseTimeMs: number;
};

type ProbeResult<T = unknown> = {
  ok: boolean;
  latencyMs: number | null;
  value?: T;
};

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

async function buildPublicSystemStatus(): Promise<PublicSystemStatus> {
  const startedAt = Date.now();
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

  // Dependent probes are deliberately skipped when their core dependency is down.
  // This keeps the status page itself from amplifying an outage or consuming avoidable quota.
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

  const services: PublicStatusService[] = [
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
      status: dbOk && redisOk ? "operational" : dbOk ? "outage" : "outage",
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

  const coreServices = services.filter((item) => item.status !== "maintenance");
  const outageCount = coreServices.filter((item) => item.status === "outage").length;
  const degradedCount = coreServices.filter((item) => item.status === "degraded").length;
  const overallStatus: PublicSystemStatus["status"] = outageCount >= 2 || !dbOk
    ? "major_outage"
    : outageCount > 0 || degradedCount > 0
      ? "degraded"
      : "operational";

  const headline = overallStatus === "operational"
    ? "همه سرویس‌های اصلی فعال‌اند"
    : overallStatus === "degraded"
      ? "بخشی از سرویس‌ها با اختلال روبه‌رو هستند"
      : "اختلال گسترده در سرویس‌های رواج";

  const summary = overallStatus === "operational"
    ? "در حال حاضر اختلال فعالی در سرویس‌های اصلی رواج مشاهده نمی‌شود."
    : `${outageCount} سرویس از دسترس خارج و ${degradedCount} سرویس در وضعیت محدود قرار دارد.`;

  return {
    ok: overallStatus === "operational",
    status: overallStatus,
    headline,
    summary,
    services,
    checkedAt: new Date().toISOString(),
    responseTimeMs: Date.now() - startedAt,
  };
}

export const getPublicSystemStatus = unstable_cache(
  buildPublicSystemStatus,
  ["public-system-status-v1"],
  { revalidate: 60 },
);
