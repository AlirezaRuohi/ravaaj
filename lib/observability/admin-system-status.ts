import { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { readDailyMaintenanceSchedule } from "@/lib/maintenance/schedule";
import { prisma } from "@/lib/db/prisma";
import {
  getSharedLiveSystemStatus,
  type PublicServiceStatus,
  type PublicSystemStatus,
} from "@/lib/observability/public-system-status";

export type AdminAlertSeverity = "critical" | "warning" | "info";
export type AdminAlertKind = "incident" | "background_job" | "cron" | "media" | "service";

export type AdminOperationalAlert = {
  id: string;
  kind: AdminAlertKind;
  severity: AdminAlertSeverity;
  serviceId: string;
  source: string;
  title: string;
  message: string;
  occurredAt: string;
  count: number;
  details: Record<string, string | number | boolean | null>;
};

export type AdminStatusService = {
  id: string;
  name: string;
  description: string;
  status: PublicServiceStatus;
  latencyMs: number | null;
  detail: string;
  alertCount: number;
  criticalAlertCount: number;
};

export type AdminSystemStatus = {
  ok: boolean;
  status: PublicSystemStatus["status"];
  headline: string;
  summary: string;
  checkedAt: string;
  responseTimeMs: number;
  maintenanceSchedule?: { lastSuccessAt: string | null; lastAttemptAt: string | null; nextRunAt: string; missed: boolean } | null;
  services: AdminStatusService[];
  alerts: AdminOperationalAlert[];
  metrics: {
    totalServices: number;
    operationalServices: number;
    degradedServices: number;
    outageServices: number;
    activeAlerts: number;
    criticalAlerts: number;
  };
};

type JsonObject = Record<string, Prisma.JsonValue>;

const SENSITIVE_KEY = /authorization|cookie|token|secret|password|api[-_]?key|merchant|credential|private|signature/i;
const CLOSED_INCIDENT_STATUSES = new Set(["resolved", "closed", "dismissed", "archived", "repaired"]);
const ACTIVE_INCIDENT_WINDOW_MS = 30 * 24 * 60 * 60_000;
const ADMIN_LIVE_REVALIDATE_SECONDS = 30;

const getCachedAdminLiveSystemStatus = unstable_cache(
  getSharedLiveSystemStatus,
  ["admin-system-live-v1"],
  { revalidate: ADMIN_LIVE_REVALIDATE_SECONDS },
);

function objectValue(value: Prisma.JsonValue | null | undefined): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}

function safeText(value: unknown, max = 700): string {
  const text = value instanceof Error ? value.message : String(value ?? "");
  return text.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]").slice(0, max);
}

function safeScalar(value: unknown): string | number | boolean | null {
  if (value == null) return null;
  if (typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "string") return safeText(value, 320);
  if (Array.isArray(value)) return safeText(value.slice(0, 8).map((item) => String(item)).join("، "), 320);
  if (typeof value === "object") return safeText(JSON.stringify(value), 320);
  return safeText(value, 320);
}

function safeDetails(value: unknown): Record<string, string | number | boolean | null> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([key]) => !SENSITIVE_KEY.test(key))
    .slice(0, 12)
    .map(([key, item]) => [key.slice(0, 80), safeScalar(item)] as const);
  return Object.fromEntries(entries);
}

function inferServiceId(scope: string, message: string): string {
  const scopeText = scope.toLowerCase();
  // Scope describes the affected subsystem more reliably than a generic Prisma
  // error message. Keep media/queue failures out of the database service card.
  if (/blob|media|upload|storage|image|video/.test(scopeText)) return "storage";
  if (/payment|gateway|refund|settlement|wallet|ledger/.test(scopeText)) return "payments";
  if (/redis|session|auth|login|password|security/.test(scopeText)) return "auth";
  if (/sms|otp|sms\.ir/.test(scopeText)) return "otp";
  if (/email|resend|newsletter|mail/.test(scopeText)) return "email";
  if (/cron|job|queue|worker|maintenance|sweep|lifecycle/.test(scopeText)) return "jobs";

  const text = `${scopeText} ${message.toLowerCase()}`;
  if (/postgres|prisma|database|db\b|sql/.test(text)) return "database";
  if (/blob|media|upload|storage|image|video/.test(text)) return "storage";
  if (/payment|gateway|refund|settlement|wallet|ledger/.test(text)) return "payments";
  if (/redis|session|auth|login|password|security/.test(text)) return "auth";
  if (/sms|otp|sms\.ir/.test(text)) return "otp";
  if (/email|resend|newsletter|mail/.test(text)) return "email";
  if (/cron|job|queue|worker|maintenance|sweep|lifecycle/.test(text)) return "jobs";
  return "web";
}

function incidentSeverity(value: unknown): AdminAlertSeverity {
  const severity = String(value ?? "").toLowerCase();
  if (["critical", "sev1", "high"].includes(severity)) return "critical";
  if (["medium", "warning", "sev2", "sev3"].includes(severity)) return "warning";
  return "info";
}

async function safeQuery<T>(task: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await task();
  } catch {
    return fallback;
  }
}

async function readOperationalAlerts(now: Date): Promise<AdminOperationalAlert[]> {
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60_000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60_000);
  const incidentCutoff = new Date(now.getTime() - ACTIVE_INCIDENT_WINDOW_MS);
  const staleLockBefore = new Date(now.getTime() - 30 * 60_000);
  const overdueBefore = new Date(now.getTime() - 24 * 60 * 60_000);

  const [incidentRows, backgroundRows, cronRows, mediaRows, uploadRows] = await Promise.all([
    safeQuery(
      () => prisma.adminRecord.findMany({
        where: { entity: "incidents", updatedAt: { gte: incidentCutoff } },
        orderBy: { updatedAt: "desc" },
        take: 40,
        select: { recordId: true, status: true, riskLevel: true, data: true, createdAt: true, updatedAt: true },
      }),
      [],
    ),
    safeQuery(
      () => prisma.backgroundJob.findMany({
        where: {
          OR: [
            { status: "failed", updatedAt: { gte: oneDayAgo } },
            { status: "running", lockedAt: { lt: staleLockBefore } },
            { status: "queued", runAt: { lt: overdueBefore } },
          ],
        },
        orderBy: { updatedAt: "desc" },
        take: 24,
        select: {
          id: true,
          type: true,
          status: true,
          attempts: true,
          maxAttempts: true,
          runAt: true,
          lockedAt: true,
          finishedAt: true,
          lastError: true,
          updatedAt: true,
        },
      }),
      [],
    ),
    safeQuery(
      () => prisma.cronRun.findMany({
        where: { finishedAt: { gte: sevenDaysAgo } },
        orderBy: { finishedAt: "desc" },
        take: 50,
        select: { id: true, job: true, ok: true, startedAt: true, finishedAt: true, durationMs: true, error: true },
      }),
      [],
    ),
    safeQuery(
      () => prisma.mediaProcessingJob.findMany({
        where: { status: "failed", updatedAt: { gte: oneDayAgo } },
        orderBy: { updatedAt: "desc" },
        take: 16,
        select: { id: true, sessionId: true, status: true, attempts: true, maxAttempts: true, lastError: true, finishedAt: true, updatedAt: true },
      }),
      [],
    ),
    safeQuery(
      () => prisma.mediaUploadSession.findMany({
        where: { status: "failed", updatedAt: { gte: oneDayAgo } },
        orderBy: { updatedAt: "desc" },
        take: 16,
        select: { id: true, errorCode: true, errorMessage: true, failedAt: true, updatedAt: true },
      }),
      [],
    ),
  ]);

  const alerts: AdminOperationalAlert[] = [];

  for (const row of incidentRows) {
    const data = objectValue(row.data);
    const status = String(row.status ?? data.status ?? "open").toLowerCase();
    if (CLOSED_INCIDENT_STATUSES.has(status)) continue;
    const scope = safeText(data.scope ?? "incident", 180) || "incident";
    const message = safeText(data.message ?? data.summary ?? "رخداد عملیاتی نیازمند بررسی است.");
    const severity = incidentSeverity(data.severity ?? row.riskLevel);
    const occurredAt = safeText(data.lastSeenAt ?? row.updatedAt.toISOString(), 80);
    if (Date.parse(occurredAt) < incidentCutoff.getTime()) continue;
    alerts.push({
      id: row.recordId,
      kind: "incident",
      severity,
      serviceId: inferServiceId(scope, message),
      source: scope,
      title: safeText(data.title ?? `رخداد عملیاتی ${scope}`, 220),
      message,
      occurredAt,
      count: Math.max(1, Number(data.count) || 1),
      details: {
        fingerprint: safeScalar(data.fingerprint),
        firstSeenAt: safeScalar(data.firstSeenAt ?? row.createdAt.toISOString()),
        status,
        ...safeDetails(data.details),
      },
    });
  }

  for (const row of backgroundRows) {
    const stale = row.status === "running" && Boolean(row.lockedAt && row.lockedAt < staleLockBefore);
    const overdue = row.status === "queued" && row.runAt < overdueBefore;
    const exhausted = row.attempts >= row.maxAttempts;
    const message = row.lastError
      ? safeText(row.lastError)
      : stale
        ? "Lock این Job بیش از ۳۰ دقیقه بدون تکمیل باقی مانده است."
        : overdue
          ? "این Job بیش از ۲۴ ساعت از زمان اجرای برنامه‌ریزی‌شده عقب افتاده است."
          : "Job پس‌زمینه با شکست روبه‌رو شده است.";
    alerts.push({
      id: `job:${row.id}`,
      kind: "background_job",
      severity: exhausted || stale ? "critical" : "warning",
      serviceId: "jobs",
      source: row.type,
      title: `Job پس‌زمینه · ${safeText(row.type, 140)}`,
      message,
      occurredAt: (row.finishedAt ?? row.updatedAt).toISOString(),
      count: Math.max(1, row.attempts),
      details: {
        status: row.status,
        attempts: row.attempts,
        maxAttempts: row.maxAttempts,
        runAt: row.runAt.toISOString(),
        lockedAt: row.lockedAt?.toISOString() ?? null,
      },
    });
  }

  const latestCronByJob = new Map<string, (typeof cronRows)[number]>();
  for (const row of cronRows) {
    if (!latestCronByJob.has(row.job)) latestCronByJob.set(row.job, row);
  }
  for (const row of latestCronByJob.values()) {
    if (row.ok) continue;
    alerts.push({
      id: `cron:${row.id}`,
      kind: "cron",
      severity: "warning",
      serviceId: "jobs",
      source: row.job,
      title: `Cron ناموفق · ${safeText(row.job, 140)}`,
      message: safeText(row.error ?? "اجرای زمان‌بندی‌شده ناموفق بوده است."),
      occurredAt: row.finishedAt.toISOString(),
      count: 1,
      details: {
        durationMs: row.durationMs,
        startedAt: row.startedAt.toISOString(),
        finishedAt: row.finishedAt.toISOString(),
      },
    });
  }

  for (const row of mediaRows) {
    alerts.push({
      id: `media-job:${row.id}`,
      kind: "media",
      severity: row.attempts >= row.maxAttempts ? "critical" : "warning",
      serviceId: "storage",
      source: "media-processing",
      title: "خطای پردازش رسانه",
      message: safeText(row.lastError ?? "پردازش فایل رسانه‌ای ناموفق بوده است."),
      occurredAt: (row.finishedAt ?? row.updatedAt).toISOString(),
      count: Math.max(1, row.attempts),
      details: {
        sessionId: row.sessionId,
        attempts: row.attempts,
        maxAttempts: row.maxAttempts,
        status: row.status,
      },
    });
  }

  for (const row of uploadRows) {
    alerts.push({
      id: `media-upload:${row.id}`,
      kind: "media",
      severity: "warning",
      serviceId: "storage",
      source: "media-upload",
      title: "آپلود رسانه ناموفق",
      message: safeText(row.errorMessage ?? row.errorCode ?? "آپلود فایل ناموفق بوده است."),
      occurredAt: (row.failedAt ?? row.updatedAt).toISOString(),
      count: 1,
      details: {
        sessionId: row.id,
        errorCode: safeScalar(row.errorCode),
      },
    });
  }

  return alerts
    .sort((a, b) => {
      const severityScore = (value: AdminAlertSeverity) => value === "critical" ? 3 : value === "warning" ? 2 : 1;
      const score = severityScore(b.severity) - severityScore(a.severity);
      if (score) return score;
      return Date.parse(b.occurredAt) - Date.parse(a.occurredAt);
    })
    .slice(0, 60);
}

export async function getAdminSystemStatus(): Promise<AdminSystemStatus> {
  const now = new Date();
  const [publicStatus, persistedAlerts, schedule] = await Promise.all([
    getCachedAdminLiveSystemStatus(),
    readOperationalAlerts(now),
    readDailyMaintenanceSchedule(now).catch(() => null),
  ]);
  if (schedule?.missed) {
    persistedAlerts.push({
      id: "cron:daily-maintenance:missing-run",
      kind: "cron",
      severity: "critical",
      serviceId: "jobs",
      source: "daily-maintenance",
      title: "کارهای روزانه در موعد اجرا نشده‌اند",
      message: "انتشار زمان‌بندی‌شده، یادآوری لانچ و تجمیع آمار نیاز به بررسی دارند.",
      occurredAt: schedule.dueAt.toISOString(),
      count: 1,
      details: { lastSuccessAt: schedule.lastSuccessAt?.toISOString() ?? null, nextRunAt: schedule.nextRunAt.toISOString() },
    });
  }
  const liveServiceAlerts: AdminOperationalAlert[] = publicStatus.services
    .filter((service) => service.status !== "operational")
    .map((service) => ({
      id: `service:${service.id}`,
      kind: "service" as const,
      severity: service.status === "outage" ? "critical" as const : service.status === "degraded" ? "warning" as const : "info" as const,
      serviceId: service.id,
      source: "live-probe",
      title: `${service.name} · ${service.status === "outage" ? "از دسترس خارج" : service.status === "degraded" ? "اختلال جزئی" : "نگهداری"}`,
      message: service.detail,
      occurredAt: publicStatus.checkedAt,
      count: 1,
      details: {
        latencyMs: service.latencyMs,
        status: service.status,
      },
    }));
  const alerts = [...liveServiceAlerts, ...persistedAlerts].sort((a, b) => {
    const severityScore = (value: AdminAlertSeverity) => value === "critical" ? 3 : value === "warning" ? 2 : 1;
    const score = severityScore(b.severity) - severityScore(a.severity);
    if (score) return score;
    return Date.parse(b.occurredAt) - Date.parse(a.occurredAt);
  });

  const services: AdminStatusService[] = publicStatus.services.map((service) => {
    const related = alerts.filter((alert) => alert.serviceId === service.id);
    return {
      ...service,
      alertCount: related.length,
      criticalAlertCount: related.filter((alert) => alert.severity === "critical").length,
    };
  });

  const operationalServices = services.filter((service) => service.status === "operational").length;
  const degradedServices = services.filter((service) => service.status === "degraded" || service.status === "maintenance").length;
  const outageServices = services.filter((service) => service.status === "outage").length;
  const criticalAlerts = alerts.filter((alert) => alert.severity === "critical").length;

  return {
    ok: publicStatus.ok && criticalAlerts === 0,
    status: publicStatus.status,
    headline: publicStatus.headline,
    summary: publicStatus.summary,
    checkedAt: publicStatus.checkedAt,
    responseTimeMs: publicStatus.responseTimeMs,
    maintenanceSchedule: schedule && {
      lastSuccessAt: schedule.lastSuccessAt?.toISOString() ?? null,
      lastAttemptAt: schedule.lastAttemptAt?.toISOString() ?? null,
      nextRunAt: schedule.nextRunAt.toISOString(),
      missed: schedule.missed,
    },
    services,
    alerts,
    metrics: {
      totalServices: services.length,
      operationalServices,
      degradedServices,
      outageServices,
      activeAlerts: alerts.length,
      criticalAlerts,
    },
  };
}
