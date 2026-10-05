import crypto from "node:crypto";
import type { BackgroundJob } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { sendUserAlertEmail } from "@/lib/communications/email";
import {
  claimNextBackgroundJob,
  completeBackgroundJob,
  failBackgroundJob,
} from "@/lib/jobs/background-queue";
import type { NotificationChannel, NotificationRecipientType } from "@/lib/notifications/catalog";
import {
  getNotificationPreference,
  notificationPolicyAllows,
  notificationPreferenceAllows,
} from "@/lib/notifications/preferences";
import { buildNotificationCopy } from "@/lib/notifications/templates";

const TYPE = "notification.dispatch";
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
      select: { id: true, status: true, email: true },
    });
  }
  return null;
}

async function dispatchDelivery(deliveryId: string) {
  const delivery = await prisma.notificationDelivery.findUnique({
    where: { id: deliveryId },
    include: { event: true, pushSubscription: true },
  });
  if (!delivery || !["queued", "retrying"].includes(delivery.status)) return { retry: false };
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
  if (!recipient || recipient.status !== "active") {
    await skip(delivery.id, "access_revoked");
    return { retry: false };
  }

  const [{ settings }, policyAllowed] = await Promise.all([
    getNotificationPreference(prisma, recipientType, recipientId),
    notificationPolicyAllows(prisma, delivery.event.type, channel),
  ]);
  if (!policyAllowed) {
    await skip(delivery.id, "channel_disabled");
    return { retry: false };
  }
  if (!notificationPreferenceAllows(settings, recipientType, delivery.event.type, channel)) {
    await skip(delivery.id, "preference_disabled");
    return { retry: false };
  }

  const payload = object(delivery.event.payload);
  const copy = buildNotificationCopy(delivery.event.type, payload, recipientType);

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
    try {
      const result = await sendUserAlertEmail({
        to: email,
        title: copy.title,
        body: copy.body,
        targetHref: copy.targetHref,
        ctaLabel: copy.ctaLabel,
        idempotencyKey: `notification-${delivery.id}`,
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
      return { retry };
    }
  }

  if (channel === "push") {
    // Phase 3 resolves this placeholder into one delivery per active device.
    await skip(delivery.id, "no_active_subscription");
    return { retry: false };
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
  for (const delivery of deliveries) {
    const result = await dispatchDelivery(delivery.id);
    retry = retry || result.retry;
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
  const maxJobs = Math.max(1, Math.min(100, input?.maxJobs ?? 20));
  const deadline = Date.now() + Math.max(500, Math.min(50_000, input?.runtimeMs ?? 10_000));
  const workerId = input?.workerId ?? `notification:${crypto.randomUUID()}`;
  let processed = 0;
  let requeued = 0;
  while (processed < maxJobs && Date.now() < deadline) {
    const job = await claimNextBackgroundJob({ workerId, allowedTypes: [TYPE] });
    if (!job) break;
    try {
      const result = await processJob(job, workerId);
      processed += 1;
      if (result.requeued) {
        requeued += 1;
        break;
      }
    } catch (error) {
      await failBackgroundJob({ job, workerId, error, retryDelaySeconds: retryDelay(job.attempts) });
      throw error;
    }
  }
  return { processed, requeued };
}
