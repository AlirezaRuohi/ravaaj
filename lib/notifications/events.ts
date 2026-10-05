import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { notificationEventDefinition, type NotificationRecipientType } from "@/lib/notifications/catalog";
import { recipientKey } from "@/lib/notifications/preferences";

export type NotificationRecipient = { type: NotificationRecipientType; id: string };

export type PersistNotificationEventInput = {
  eventKey: string;
  type: string;
  version?: number;
  entityType?: string | null;
  entityId?: string | null;
  entitySlug?: string | null;
  ownerUserId?: string | null;
  actorUserId?: string | null;
  actorAdminId?: string | null;
  payload?: Record<string, unknown>;
  occurredAt?: Date;
  expiresAt?: Date | null;
  recipients: NotificationRecipient[];
};

function json(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value ?? {})) as Prisma.InputJsonValue;
}

export async function persistNotificationEvent(
  tx: Prisma.TransactionClient,
  input: PersistNotificationEventInput,
) {
  const existing = await tx.notificationEvent.findUnique({ where: { eventKey: input.eventKey } });
  if (existing) return { event: existing, created: false as const };

  const definition = notificationEventDefinition(input.type);
  const occurredAt = input.occurredAt ?? new Date();
  const expiresAt = input.expiresAt === undefined
    ? new Date(occurredAt.getTime() + definition.ttlSeconds * 1000)
    : input.expiresAt;

  const event = await tx.notificationEvent.create({
    data: {
      eventKey: input.eventKey,
      type: input.type,
      version: input.version ?? 1,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      entitySlug: input.entitySlug ?? null,
      ownerUserId: input.ownerUserId ?? null,
      actorUserId: input.actorUserId ?? null,
      actorAdminId: input.actorAdminId ?? null,
      payload: json(input.payload),
      occurredAt,
      expiresAt,
    },
  });

  const uniqueRecipients = new Map<string, NotificationRecipient>();
  for (const recipient of input.recipients) {
    if (!recipient.id) continue;
    uniqueRecipients.set(recipientKey(recipient.type, recipient.id), recipient);
  }

  const rows = [];
  for (const [key, recipient] of uniqueRecipients) {
    for (const channel of ["in_app", "email", "push", "sms"] as const) {
      rows.push({
        eventId: event.id,
        recipientKey: key,
        recipientType: recipient.type,
        userId: recipient.type === "USER" ? recipient.id : null,
        adminId: recipient.type === "ADMIN" ? recipient.id : null,
        channel,
        destinationKey: channel === "push" ? "unresolved" : "primary",
        status: channel === "sms" ? "skipped" : "queued",
        skipReason: channel === "sms" ? "channel_disabled" : null,
        ttlAt: expiresAt,
        metadata: json({ plannedAt: occurredAt.toISOString() }),
      });
    }
  }
  if (rows.length) await tx.notificationDelivery.createMany({ data: rows, skipDuplicates: true });

  await tx.backgroundJob.upsert({
    where: { dedupeKey: `notification:event:${event.id}` },
    create: {
      type: "notification.dispatch",
      dedupeKey: `notification:event:${event.id}`,
      payload: json({ eventId: event.id }),
      priority: 150,
      maxAttempts: 5,
      runAt: occurredAt,
    },
    update: {},
  });
  return { event, created: true as const };
}

export async function emitNotificationEvent(input: Omit<PersistNotificationEventInput, "eventKey"> & { eventKey?: string }) {
  const eventKey = input.eventKey?.trim() || `event:${crypto.randomUUID()}`;
  const result = await prisma.$transaction((tx) => persistNotificationEvent(tx, { ...input, eventKey }));
  if (result.created) {
    try {
      const { drainNotificationDispatch } = await import("@/lib/notifications/worker");
      await drainNotificationDispatch({ maxJobs: 1, runtimeMs: 8_000, workerId: `inline:${crypto.randomUUID()}` });
    } catch (error) {
      console.error("Inline notification dispatch deferred to durable queue", {
        eventId: result.event.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return result;
}
