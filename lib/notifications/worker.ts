import crypto from "node:crypto";
import type { BackgroundJob } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isWeeklyUserDigestEnabled } from "@/lib/config/weekly-user-digest";
import { EmailDeliveryUncertainError, sendUserAlertEmail } from "@/lib/communications/email";
import {
  claimNextBackgroundJob,
  completeBackgroundJob,
  deferBackgroundJob,
  failBackgroundJob,
} from "@/lib/jobs/background-queue";
import { getDraftPublicationForOwner } from "@/lib/products/draft-publication";
import { adminCanReceiveNotification } from "@/lib/notifications/business-events";
import { ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED, notificationEventDefinition, PRODUCT_DRAFT_PUBLICATION_REQUESTED, type NotificationChannel, type NotificationRecipientType } from "@/lib/notifications/catalog";
import {
  getNotificationPreference,
  notificationPolicyDecision,
  notificationPreferenceAllows,
} from "@/lib/notifications/preferences";
import { buildNotificationCopy } from "@/lib/notifications/templates";
import {
  decodeStoredSubscription,
  revokeGonePushSubscription,
} from "@/lib/notifications/push-subscriptions";
import { notificationQuietHoursUntil } from "@/lib/notifications/quiet-hours";
import { persistAdminDeliveryDegraded } from "@/lib/notifications/phase4-events";
import { isNotificationEmailSuppressed } from "@/lib/notifications/resend-webhook";
import {
  PushSubscriptionDataError,
  sendWebPushMessage,
  WebPushConfigurationError,
} from "@/lib/notifications/web-push";

const TYPE = "notification.dispatch";
const MAKER_TYPE = "notification.maker-fanout";
const RETRY_SECONDS = [60, 300, 900, 3600] as const;

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 1000) : String(error).slice(0, 1000);
}

function retryDelay(attempts: number) {
  return RETRY_SECONDS[Math.min(RETRY_SECONDS.length - 1, Math.max(0, attempts - 1))];
}

function retryDelayFromHeader(value: string | null, attempts: number) {
  if (!value) return retryDelay(attempts);
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(86_400, Math.max(retryDelay(attempts), Math.ceil(seconds)));
  const date = new Date(value);
  if (Number.isFinite(date.getTime())) {
    return Math.min(86_400, Math.max(retryDelay(attempts), Math.ceil((date.getTime() - Date.now()) / 1000)));
  }
  return retryDelay(attempts);
}

async function skip(id: string, reason: string) {
  await prisma.notificationDelivery.update({
    where: { id },
    data: { status: "skipped", skipReason: reason, lastError: null },
  });
}

async function eligibleRecipient(delivery: {
  recipientType: string;
  userId: string | null;
  adminId: string | null;
}) {
  if (delivery.recipientType === "USER" && delivery.userId) {
    return prisma.user.findUnique({
      where: { id: delivery.userId },
      select: { id: true, status: true, email: true, emailVerifiedAt: true },
    });
  }
  if (delivery.recipientType === "ADMIN" && delivery.adminId) {
    return prisma.adminUser.findUnique({
      where: { id: delivery.adminId },
      select: { id: true, status: true, email: true, role: true, permissions: true },
    });
  }
  return null;
}

async function dispatchDelivery(deliveryId: string): Promise<{ retry: boolean; deferUntil?: Date }> {
  const delivery = await prisma.notificationDelivery.findUnique({
    where: { id: deliveryId },
    include: { event: true, pushSubscription: true },
  });
  if (!delivery || !["queued", "retrying"].includes(delivery.status)) return { retry: false };
  if (delivery.event.type === "activity.weekly_digest" && !isWeeklyUserDigestEnabled()) {
    await skip(delivery.id, "weekly_digest_paused");
    return { retry: false };
  }
  const now = new Date();
  if (delivery.nextAttemptAt > now) return { retry: true };
  if (delivery.event.supersededAt) {
    await skip(delivery.id, "superseded");
    return { retry: false };
  }
  if ((delivery.ttlAt && delivery.ttlAt <= now) || (delivery.event.expiresAt && delivery.event.expiresAt <= now)) {
    await skip(delivery.id, "expired");
    return { retry: false };
  }

  const recipientType = delivery.recipientType as NotificationRecipientType;
  const channel = delivery.channel as NotificationChannel;
  const recipientId = delivery.userId ?? delivery.adminId;
  if (!recipientId || !["USER", "ADMIN"].includes(recipientType)) {
    await skip(delivery.id, "access_revoked");
    return { retry: false };
  }

  const recipient = await eligibleRecipient(delivery);
  if (!recipient || recipient.status !== "active"
    || (delivery.event.type === ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED
      && (!("role" in recipient) || !adminCanReceiveNotification(recipient, delivery.event.type)))) {
    await skip(delivery.id, "access_revoked");
    return { retry: false };
  }

  const [{ settings }, policy] = await Promise.all([
    getNotificationPreference(prisma, recipientType, recipientId),
    notificationPolicyDecision(prisma, delivery.event.type, channel),
  ]);
  if (!policy.allowed) {
    await skip(delivery.id, policy.reason);
    return { retry: false };
  }
  if (!notificationPreferenceAllows(settings, recipientType, delivery.event.type, channel)) {
    await skip(delivery.id, "preference_disabled");
    return { retry: false };
  }

  const quietUntil = notificationQuietHoursUntil(settings, channel, now);
  if (quietUntil) {
    const deadline = delivery.ttlAt ?? delivery.event.expiresAt;
    if (deadline && quietUntil >= deadline) {
      await skip(delivery.id, "expired");
      return { retry: false };
    }
    await prisma.notificationDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "retrying",
        nextAttemptAt: quietUntil,
        skipReason: "quiet_hours_deferred",
        lastError: null,
      },
    });
    return { retry: false, deferUntil: quietUntil };
  }

  const payload = object(delivery.event.payload);
  if (delivery.event.type === PRODUCT_DRAFT_PUBLICATION_REQUESTED) {
    const { entitySlug } = delivery.event;
    const request = entitySlug && typeof payload.requestId === "string"
      ? await getDraftPublicationForOwner(entitySlug, payload.requestId, recipientId)
      : null;
    if (request?.state !== "pending") {
      await skip(delivery.id, "superseded");
      return { retry: false };
    }
  }
  let copy = buildNotificationCopy(delivery.event.type, payload, recipientType);
  const templatePolicy = await prisma.notificationPolicy.findUnique({
    where: { key: `template:${delivery.event.type}` },
    select: { enabled: true, settings: true },
  });
  if (templatePolicy?.enabled) {
    const template = object(templatePolicy.settings);
    copy = {
      ...copy,
      title: typeof template.title === "string" && template.title.trim() ? template.title.trim().slice(0, 180) : copy.title,
      body: typeof template.body === "string" && template.body.trim() ? template.body.trim().slice(0, 2000) : copy.body,
      pushTitle: typeof template.pushTitle === "string" && template.pushTitle.trim() ? template.pushTitle.trim().slice(0, 120) : copy.pushTitle,
      pushBody: typeof template.pushBody === "string" && template.pushBody.trim() ? template.pushBody.trim().slice(0, 300) : copy.pushBody,
    };
  }

  if (channel === "in_app") {
    if (recipientType === "USER" && delivery.userId) {
      await prisma.notification.upsert({
        where: { dedupeKey: `notification-delivery:${delivery.id}` },
        create: {
          userId: delivery.userId,
          type: delivery.event.type,
          title: copy.title,
          body: copy.body,
          entityType: ["product", "need", "campaign"].includes(delivery.event.entityType ?? "")
            ? delivery.event.entityType
            : null,
          entitySlug: delivery.event.entitySlug,
          targetHref: copy.targetHref,
          dedupeKey: `notification-delivery:${delivery.id}`,
        },
        update: {},
      });
    }
    await prisma.notificationDelivery.update({
      where: { id: delivery.id },
      data: { status: "delivered", attempts: { increment: 1 }, acceptedAt: now, deliveredAt: now },
    });
    return { retry: false };
  }

  if (channel === "email") {
    const email = "email" in recipient ? recipient.email : null;
    const verified = recipientType === "ADMIN" || ("emailVerifiedAt" in recipient && Boolean(recipient.emailVerifiedAt));
    if (!email || !verified) {
      await skip(delivery.id, "no_verified_email");
      return { retry: false };
    }
    const suppression = await isNotificationEmailSuppressed(email);
    if (suppression) {
      await skip(delivery.id, "provider_suppressed");
      return { retry: false };
    }
    try {
      const result = await sendUserAlertEmail({
        to: email,
        title: copy.title,
        body: copy.body,
        targetHref: copy.targetHref,
        ctaLabel: copy.ctaLabel,
        idempotencyKey: `notification-${delivery.id}`,
        deliveryId: delivery.id,
      });
      if (!result.sent) {
        await skip(delivery.id, "channel_unavailable");
        return { retry: false };
      }
      await prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: {
          status: "accepted",
          attempts: { increment: 1 },
          acceptedAt: now,
          providerMessageId: result.id ?? null,
          lastError: null,
        },
      });
      return { retry: false };
    } catch (error) {
      const nextAttempts = delivery.attempts + 1;
      if (error instanceof EmailDeliveryUncertainError) {
        await prisma.notificationDelivery.update({
          where: { id: delivery.id },
          data: {
            status: "unknown",
            attempts: nextAttempts,
            lastError: "provider_acceptance_unknown",
            metadata: {
              ...object(delivery.metadata),
              provider: "resend",
              reconciliationRequired: true,
              unknownSince: now.toISOString(),
            },
          },
        });
        return { retry: false };
      }
      const retry = nextAttempts < delivery.maxAttempts;
      await prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: retry
          ? {
              status: "retrying",
              attempts: nextAttempts,
              nextAttemptAt: new Date(now.getTime() + retryDelay(nextAttempts) * 1000),
              lastError: errorText(error),
            }
          : {
              status: "failed",
              attempts: nextAttempts,
              lastError: errorText(error),
            },
      });
      if (!retry && delivery.event.type !== "admin.delivery.degraded") {
        await persistAdminDeliveryDegraded({
          deliveryId: delivery.id,
          eventType: delivery.event.type,
          channel,
          error: errorText(error),
        }).catch(() => undefined);
      }
      return { retry };
    }
  }

  if (channel === "push") {
    if (!delivery.pushSubscriptionId) {
      const subscriptions = await prisma.pushSubscription.findMany({
        where: { recipientKey: delivery.recipientKey, status: "active" },
        orderBy: { lastSeenAt: "desc" },
        take: 20,
      });
      if (!subscriptions.length) {
        await skip(delivery.id, "no_active_subscription");
        return { retry: false };
      }
      await prisma.notificationDelivery.createMany({
        data: subscriptions.map((subscription) => ({
          eventId: delivery.eventId,
          recipientKey: delivery.recipientKey,
          recipientType: delivery.recipientType,
          userId: delivery.userId,
          adminId: delivery.adminId,
          channel: "push",
          destinationKey: `subscription:${subscription.id}:g${subscription.generation}`,
          pushSubscriptionId: subscription.id,
          status: "queued",
          maxAttempts: delivery.maxAttempts,
          nextAttemptAt: now,
          ttlAt: delivery.ttlAt,
          metadata: { expandedFrom: delivery.id, generation: subscription.generation },
        })),
        skipDuplicates: true,
      });
      await skip(delivery.id, "expanded_to_devices");
      const children = await prisma.notificationDelivery.findMany({
        where: {
          eventId: delivery.eventId,
          recipientKey: delivery.recipientKey,
          channel: "push",
          pushSubscriptionId: { in: subscriptions.map((subscription) => subscription.id) },
          status: { in: ["queued", "retrying"] },
        },
        select: { id: true },
        orderBy: { createdAt: "asc" },
      });
      let retry = false;
      let deferUntil: Date | undefined;
      for (const child of children) {
        const result = await dispatchDelivery(child.id);
        retry = retry || result.retry;
        if (result.deferUntil && (!deferUntil || result.deferUntil < deferUntil)) deferUntil = result.deferUntil;
      }
      return deferUntil ? { retry, deferUntil } : { retry };
    }

    if (!delivery.pushSubscription || delivery.pushSubscription.status !== "active") {
      await skip(delivery.id, "no_active_subscription");
      return { retry: false };
    }

    const definition = notificationEventDefinition(delivery.event.type);
    const allowDetails = settings.pushDetailMode === "title" && definition.pushSensitivity === "title_allowed";
    const pushTitle = "pushTitle" in copy && typeof copy.pushTitle === "string" ? copy.pushTitle : copy.title;
    const pushBody = "pushBody" in copy && typeof copy.pushBody === "string" ? copy.pushBody : copy.body;
    const title = allowDetails
      ? pushTitle
      : recipientType === "ADMIN"
        ? "اعلان مدیریتی رواج"
        : "اعلان جدید رواج";
    const body = allowDetails ? pushBody : "برای دیدن جزئیات وارد رواج شو.";
    const targetHref = copy.targetHref.startsWith("/") && !copy.targetHref.startsWith("//")
      ? copy.targetHref
      : recipientType === "ADMIN" ? "/admin" : "/me?view=notifications";
    const deadline = delivery.ttlAt ?? delivery.event.expiresAt;
    const ttlSeconds = deadline
      ? Math.max(0, Math.ceil((deadline.getTime() - now.getTime()) / 1000))
      : 3600;

    try {
      const result = await sendWebPushMessage({
        subscription: decodeStoredSubscription(delivery.pushSubscription),
        payload: {
          title,
          body,
          url: targetHref,
          icon: "/images/brand/pwa-512.png",
          badge: "/icons/ravaj-pwa.svg",
          tag: `rawag:${delivery.event.type}:${delivery.event.id}`,
          data: {
            deliveryId: delivery.id,
            eventType: delivery.event.type,
          },
        },
        ttlSeconds,
        urgency: definition.category === "account_security" ? "high" : "normal",
      });

      if ([404, 410].includes(result.status)) {
        await revokeGonePushSubscription(delivery.pushSubscription.id);
        await prisma.notificationDelivery.update({
          where: { id: delivery.id },
          data: {
            status: "skipped",
            attempts: { increment: 1 },
            skipReason: "subscription_gone",
            lastError: null,
          },
        });
        return { retry: false };
      }

      if (result.ok) {
        await prisma.notificationDelivery.update({
          where: { id: delivery.id },
          data: {
            status: "accepted",
            attempts: { increment: 1 },
            acceptedAt: now,
            providerMessageId: result.providerMessageId,
            lastError: null,
          },
        });
        await prisma.pushSubscription.update({
          where: { id: delivery.pushSubscription.id },
          data: { lastSeenAt: now },
        });
        return { retry: false };
      }

      const nextAttempts = delivery.attempts + 1;
      const retry = (result.status === 429 || result.status >= 500) && nextAttempts < delivery.maxAttempts;
      const providerError = `push provider HTTP ${result.status}: ${result.responseText}`.slice(0, 1000);
      await prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: retry
          ? {
              status: "retrying",
              attempts: nextAttempts,
              nextAttemptAt: new Date(now.getTime() + retryDelayFromHeader(result.retryAfter, nextAttempts) * 1000),
              lastError: providerError,
            }
          : {
              status: "failed",
              attempts: nextAttempts,
              lastError: providerError,
            },
      });
      if (!retry && delivery.event.type !== "admin.delivery.degraded") {
        await persistAdminDeliveryDegraded({
          deliveryId: delivery.id,
          eventType: delivery.event.type,
          channel,
          error: providerError,
        }).catch(() => undefined);
      }
      return { retry };
    } catch (error) {
      const nextAttempts = delivery.attempts + 1;
      if (error instanceof PushSubscriptionDataError) {
        await revokeGonePushSubscription(delivery.pushSubscription.id);
        await prisma.notificationDelivery.update({
          where: { id: delivery.id },
          data: {
            status: "skipped",
            attempts: nextAttempts,
            skipReason: "subscription_unreadable",
            lastError: errorText(error),
          },
        });
        return { retry: false };
      }
      const retry = !(error instanceof WebPushConfigurationError) && nextAttempts < delivery.maxAttempts;
      await prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: retry
          ? {
              status: "retrying",
              attempts: nextAttempts,
              nextAttemptAt: new Date(now.getTime() + retryDelay(nextAttempts) * 1000),
              lastError: errorText(error),
            }
          : {
              status: "failed",
              attempts: nextAttempts,
              lastError: errorText(error),
            },
      });
      if (!retry && delivery.event.type !== "admin.delivery.degraded") {
        await persistAdminDeliveryDegraded({
          deliveryId: delivery.id,
          eventType: delivery.event.type,
          channel,
          error: errorText(error),
        }).catch(() => undefined);
      }
      return { retry };
    }
  }

  // Notification SMS is deliberately blocked at the lowest shared dispatch layer.
  await skip(delivery.id, "channel_disabled");
  return { retry: false };
}

async function processJob(job: BackgroundJob, workerId: string) {
  const payload = object(job.payload);
  const eventId = typeof payload.eventId === "string" ? payload.eventId : "";
  if (!eventId) throw new Error("notification dispatch job missing eventId");

  const deliveries = await prisma.notificationDelivery.findMany({
    where: {
      eventId,
      status: { in: ["queued", "retrying"] },
    },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  let retry = false;
  let deferUntil: Date | null = null;
  for (const delivery of deliveries) {
    const result = await dispatchDelivery(delivery.id);
    retry = retry || result.retry;
    if (result.deferUntil && (!deferUntil || result.deferUntil < deferUntil)) deferUntil = result.deferUntil;
  }
  if (deferUntil) {
    const deferred = await deferBackgroundJob({
      id: job.id,
      workerId,
      runAt: deferUntil,
      reason: "quiet_hours_deferred",
    });
    if (!deferred.count) throw new Error("notification job lock lost before defer");
    return { requeued: true };
  }
  if (retry) {
    await failBackgroundJob({
      job,
      workerId,
      error: new Error("notification deliveries waiting for retry"),
      retryDelaySeconds: retryDelay(job.attempts),
    });
    return { requeued: true };
  }
  const completed = await completeBackgroundJob({ id: job.id, workerId, result: { eventId, deliveries: deliveries.length } });
  if (!completed.count) throw new Error("notification job lock lost before completion");
  return { requeued: false };
}

export async function drainNotificationDispatch(input?: {
  maxJobs?: number;
  runtimeMs?: number;
  workerId?: string;
}) {
  const dispatchPolicy = await prisma.notificationPolicy.findUnique({
    where: { eventType_channel: { eventType: "*", channel: "dispatch" } },
    select: { enabled: true },
  });
  if (dispatchPolicy?.enabled === false) return { processed: 0, requeued: 0, paused: true };
  await prisma.notificationDelivery.updateMany({
    where: { status: "processing", updatedAt: { lt: new Date(Date.now() - 15 * 60_000) } },
    data: { status: "retrying", nextAttemptAt: new Date(), lastError: "stale_processing_recovered" },
  });
  const maxJobs = Math.max(1, Math.min(100, input?.maxJobs ?? 20));
  const deadline = Date.now() + Math.max(500, Math.min(50_000, input?.runtimeMs ?? 10_000));
  const workerId = input?.workerId ?? `notification:${crypto.randomUUID()}`;
  let processed = 0;
  let requeued = 0;
  while (processed < maxJobs && Date.now() < deadline) {
    const job = await claimNextBackgroundJob({ workerId, allowedTypes: [TYPE, MAKER_TYPE] });
    if (!job) break;
    try {
      const result = job.type === MAKER_TYPE
        ? await (await import("./maker-publication")).processMakerPublicationJob(job, workerId)
        : await processJob(job, workerId);
      processed += 1;
      if (result.requeued) {
        requeued += 1;
        if (job.type !== MAKER_TYPE) break;
      }
    } catch (error) {
      await failBackgroundJob({ job, workerId, error, retryDelaySeconds: retryDelay(job.attempts) });
      throw error;
    }
  }
  return { processed, requeued };
}
