import { prisma } from "@/lib/db/prisma";
import { webPushConfigured } from "@/lib/notifications/web-push";
import { getPublicSiteUrl } from "@/lib/site-url";
import { normalizeRavaajEmailAddress } from "@/lib/communications/email-domain";

let providerCache: { expiresAt: number; reachable: boolean; domainVerified: boolean | null; status: string | null } | null = null;

function senderDomain() {
  const sender = process.env.NOTIFICATION_EMAIL_FROM?.trim() || process.env.EMAIL_OTP_FROM?.trim() || "";
  const normalizedSender = normalizeRavaajEmailAddress(sender.match(/<([^>]+)>/)?.[1] ?? sender);
  const at = normalizedSender.lastIndexOf("@");
  return at > 0 ? normalizedSender.slice(at + 1).trim().toLowerCase() : null;
}

function siteOrigin() {
  return getPublicSiteUrl();
}

async function checkResendDomain() {
  const domain = senderDomain();
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!domain || !apiKey) return { reachable: false, domainVerified: null, status: "not_configured" };
  if (providerCache && providerCache.expiresAt > Date.now()) {
    return { reachable: providerCache.reachable, domainVerified: providerCache.domainVerified, status: providerCache.status };
  }
  try {
    const response = await fetch("https://api.resend.com/domains", {
      headers: { Authorization: `Bearer ${apiKey}`, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`resend_${response.status}`);
    const payload = await response.json().catch(() => ({})) as { data?: Array<{ name?: string; status?: string }> };
    const row = payload.data?.find((item) => item.name?.toLowerCase() === domain) ?? null;
    const status = row?.status ?? null;
    const result = { reachable: true, domainVerified: status === "verified", status };
    providerCache = { ...result, expiresAt: Date.now() + 5 * 60_000 };
    return result;
  } catch {
    const result = { reachable: false, domainVerified: null, status: "unreachable" };
    providerCache = { ...result, expiresAt: Date.now() + 60_000 };
    return result;
  }
}

export async function notificationOperationalReadiness() {
  const now = new Date();
  const emailEnabled = process.env.NOTIFICATION_EMAIL_ENABLED !== "false";
  const emailConfigured = Boolean(
    process.env.RESEND_API_KEY?.trim()
    && (process.env.NOTIFICATION_EMAIL_FROM?.trim() || process.env.EMAIL_OTP_FROM?.trim()),
  );
  const webhookConfigured = Boolean(process.env.NOTIFICATION_RESEND_WEBHOOK_SECRET?.trim());
  const smsEnvironmentEnabled = process.env.NOTIFICATION_SMS_ENABLED === "true";
  const [provider, pendingJobs, oldestDue, lastWebhook, activePushDevices, suppressions, dispatchPolicy] = await Promise.all([
    checkResendDomain(),
    prisma.backgroundJob.count({ where: { type: "notification.dispatch", status: { in: ["queued", "running"] } } }),
    prisma.backgroundJob.findFirst({
      where: { type: "notification.dispatch", status: { in: ["queued", "running"] }, runAt: { lte: now } },
      orderBy: { runAt: "asc" },
      select: { runAt: true, status: true, attempts: true },
    }),
    prisma.notificationProviderEvent.findFirst({
      where: { provider: "resend" },
      orderBy: { occurredAt: "desc" },
      select: { occurredAt: true, eventType: true, applied: true },
    }),
    prisma.pushSubscription.count({ where: { status: "active" } }),
    prisma.notificationEmailSuppression.count(),
    prisma.notificationPolicy.findUnique({ where: { eventType_channel: { eventType: "*", channel: "dispatch" } } }),
  ]);
  const oldestAgeSeconds = oldestDue ? Math.max(0, Math.floor((Date.now() - oldestDue.runAt.getTime()) / 1000)) : 0;
  return {
    checkedAt: now.toISOString(),
    origin: { value: siteOrigin(), https: siteOrigin().startsWith("https://") },
    email: {
      enabled: emailEnabled,
      configured: emailConfigured,
      senderDomain: senderDomain(),
      providerReachable: provider.reachable,
      domainVerified: provider.domainVerified,
      domainStatus: provider.status,
      webhookConfigured,
      webhookPath: "/api/webhooks/resend",
      lastWebhookAt: lastWebhook?.occurredAt.toISOString() ?? null,
      lastWebhookType: lastWebhook?.eventType ?? null,
      lastWebhookApplied: lastWebhook?.applied ?? null,
      suppressedDestinations: suppressions,
    },
    push: {
      configured: webPushConfigured(),
      activeDevices: activePushDevices,
      serviceWorkerPath: "/sw.js",
    },
    worker: {
      dispatchPaused: dispatchPolicy?.enabled === false,
      pendingJobs,
      oldestDueAt: oldestDue?.runAt.toISOString() ?? null,
      oldestAgeSeconds,
      inlineDispatch: true,
      dailyFallback: true,
      scheduleNote: "رویدادهای emit شده inline تلاش می‌شوند و صف durable در maintenance روزانه fallback دارد.",
    },
    sms: {
      environmentEnabled: smsEnvironmentEnabled,
      dispatchNetworkEnabled: false,
      locked: true,
    },
  };
}
