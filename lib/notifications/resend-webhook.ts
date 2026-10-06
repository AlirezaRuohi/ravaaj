import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

const RESEND_TOLERANCE_SECONDS = 5 * 60;

type ResendWebhookPayload = {
  type: string;
  created_at?: string;
  data?: Record<string, unknown>;
};

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function decodeWebhookSecret(secret: string) {
  const raw = secret.startsWith("whsec_") ? secret.slice(6) : "";
  if (!raw) return null;
  try {
    const normalized = raw.replace(/-/g, "+").replace(/_/g, "/");
    const padding = normalized.length % 4 ? "=".repeat(4 - (normalized.length % 4)) : "";
    const decoded = Buffer.from(normalized + padding, "base64");
    return decoded.length ? decoded : null;
  } catch {
    return null;
  }
}

export function verifyResendWebhookSignature(input: {
  rawBody: string;
  id: string | null;
  timestamp: string | null;
  signature: string | null;
  secret: string;
  now?: number;
}) {
  if (!input.id || !input.timestamp || !input.signature) return false;
  const key = decodeWebhookSecret(input.secret.trim());
  if (!key) return false;
  const timestamp = Number(input.timestamp);
  const nowSeconds = Math.floor((input.now ?? Date.now()) / 1000);
  if (!Number.isInteger(timestamp) || Math.abs(nowSeconds - timestamp) > RESEND_TOLERANCE_SECONDS) return false;
  const expected = crypto.createHmac("sha256", key)
    .update(`${input.id}.${input.timestamp}.${input.rawBody}`, "utf8")
    .digest();
  for (const token of input.signature.trim().split(/\s+/)) {
    const [version, encoded] = token.split(",", 2);
    if (version !== "v1" || !encoded) continue;
    let actual: Buffer;
    try {
      actual = Buffer.from(encoded, "base64");
    } catch {
      continue;
    }
    if (actual.length === expected.length && crypto.timingSafeEqual(actual, expected)) return true;
  }
  return false;
}

export function parseResendWebhook(rawBody: string): ResendWebhookPayload | null {
  try {
    const payload = JSON.parse(rawBody) as ResendWebhookPayload;
    return payload && typeof payload.type === "string" && payload.data && typeof payload.data === "object"
      ? payload
      : null;
  } catch {
    return null;
  }
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function notificationEmailDestinationHash(email: string) {
  return crypto.createHash("sha256").update(normalizeEmail(email), "utf8").digest("hex");
}

export async function isNotificationEmailSuppressed(email: string) {
  const row = await prisma.notificationEmailSuppression.findUnique({
    where: { destinationHash: notificationEmailDestinationHash(email) },
    select: { reason: true, suppressedAt: true },
  });
  return row ?? null;
}

function firstRecipient(data: Record<string, unknown>) {
  const to = data.to;
  if (Array.isArray(to)) {
    const email = to.find((value): value is string => typeof value === "string" && value.includes("@"));
    return email ? normalizeEmail(email) : null;
  }
  return typeof to === "string" && to.includes("@") ? normalizeEmail(to) : null;
}

function tagValue(tags: unknown, key: string) {
  if (Array.isArray(tags)) {
    for (const entry of tags) {
      const row = object(entry);
      if (row.name === key && typeof row.value === "string") return row.value;
    }
    return null;
  }
  const row = object(tags);
  return typeof row[key] === "string" ? String(row[key]) : null;
}

function eventTime(payload: ResendWebhookPayload) {
  const value = payload.created_at ? new Date(payload.created_at) : new Date();
  return Number.isFinite(value.getTime()) ? value : new Date();
}

function providerError(payload: ResendWebhookPayload) {
  const data = object(payload.data);
  const bounce = object(data.bounce);
  const error = object(data.error);
  const candidates = [bounce.message, error.message, data.message];
  const message = candidates.find((value): value is string => typeof value === "string" && Boolean(value.trim()));
  return message?.trim().slice(0, 1000) ?? null;
}

export function nextResendDeliveryStatus(currentStatus: string, eventType: string) {
  if (eventType === "email.complained") return "complained";
  if (eventType === "email.bounced") return currentStatus === "complained" ? currentStatus : "bounced";
  if (eventType === "email.suppressed") return ["complained", "bounced"].includes(currentStatus) ? currentStatus : "suppressed";
  if (eventType === "email.failed") {
    return ["delivered", "bounced", "complained", "suppressed"].includes(currentStatus) ? currentStatus : "failed";
  }
  if (eventType === "email.delivered") {
    return ["bounced", "complained", "suppressed"].includes(currentStatus) ? currentStatus : "delivered";
  }
  if (eventType === "email.sent" || eventType === "email.delivery_delayed") {
    return ["delivered", "bounced", "complained", "suppressed", "failed"].includes(currentStatus)
      ? currentStatus
      : "accepted";
  }
  return currentStatus;
}

function sanitizedProviderDetails(payload: ResendWebhookPayload, recipientHash: string | null) {
  const data = object(payload.data);
  const bounce = object(data.bounce);
  return {
    eventType: payload.type,
    providerMessageId: typeof data.email_id === "string" ? data.email_id : null,
    recipientHash,
    bounceType: typeof bounce.type === "string" ? bounce.type.slice(0, 80) : null,
    bounceSubType: typeof bounce.subType === "string" ? bounce.subType.slice(0, 120) : null,
    occurredAt: eventTime(payload).toISOString(),
  } as Prisma.InputJsonValue;
}

export async function applyVerifiedResendWebhook(input: {
  providerEventId: string;
  payload: ResendWebhookPayload;
}) {
  const data = object(input.payload.data);
  const providerMessageId = typeof data.email_id === "string" ? data.email_id.trim() : "";
  const taggedDeliveryId = tagValue(data.tags, "rawag_delivery_id");
  const recipient = firstRecipient(data);
  const recipientHash = recipient ? notificationEmailDestinationHash(recipient) : null;
  const occurredAt = eventTime(input.payload);

  try {
    return await prisma.$transaction(async (tx) => {
      const providerEvent = await tx.notificationProviderEvent.create({
        data: {
          provider: "resend",
          providerEventId: input.providerEventId,
          providerMessageId: providerMessageId || null,
          eventType: input.payload.type,
          occurredAt,
          details: sanitizedProviderDetails(input.payload, recipientHash),
        },
      });

      const [byProvider, byTag] = await Promise.all([
        providerMessageId
          ? tx.notificationDelivery.findFirst({ where: { channel: "email", providerMessageId } })
          : Promise.resolve(null),
        taggedDeliveryId
          ? tx.notificationDelivery.findUnique({ where: { id: taggedDeliveryId } })
          : Promise.resolve(null),
      ]);
      if (byProvider && byTag && byProvider.id !== byTag.id) {
        await tx.notificationProviderEvent.update({
          where: { id: providerEvent.id },
          data: { applied: false, details: { mismatch: true, recipientHash } as Prisma.InputJsonValue },
        });
        return { duplicate: false, matched: false, mismatch: true, status: null };
      }
      const delivery = byProvider ?? byTag;
      if (!delivery || delivery.channel !== "email") {
        return { duplicate: false, matched: false, mismatch: false, status: null };
      }

      const nextStatus = nextResendDeliveryStatus(delivery.status, input.payload.type);
      const currentMetadata = object(delivery.metadata);
      const error = providerError(input.payload);
      const terminalError = ["failed", "bounced", "complained", "suppressed"].includes(nextStatus);
      await tx.notificationDelivery.update({
        where: { id: delivery.id },
        data: {
          status: nextStatus,
          providerMessageId: providerMessageId || delivery.providerMessageId,
          deliveredAt: nextStatus === "delivered" ? (delivery.deliveredAt ?? occurredAt) : delivery.deliveredAt,
          lastError: terminalError ? (error ?? `provider_${nextStatus}`) : null,
          skipReason: nextStatus === "suppressed" ? "provider_suppressed" : delivery.skipReason,
          metadata: {
            ...currentMetadata,
            provider: "resend",
            lastProviderEvent: input.payload.type,
            lastProviderEventAt: occurredAt.toISOString(),
            providerRecipientHash: recipientHash,
          } as Prisma.InputJsonValue,
        },
      });

      if (recipientHash && ["email.bounced", "email.complained", "email.suppressed"].includes(input.payload.type)) {
        const reason = input.payload.type.replace("email.", "");
        await tx.notificationEmailSuppression.upsert({
          where: { destinationHash: recipientHash },
          create: {
            destinationHash: recipientHash,
            reason,
            provider: "resend",
            sourceProviderEventId: input.providerEventId,
            suppressedAt: occurredAt,
          },
          update: {
            reason,
            provider: "resend",
            sourceProviderEventId: input.providerEventId,
            suppressedAt: occurredAt,
          },
        });
      }

      await tx.notificationProviderEvent.update({
        where: { id: providerEvent.id },
        data: { deliveryId: delivery.id, applied: true },
      });
      return { duplicate: false, matched: true, mismatch: false, status: nextStatus, deliveryId: delivery.id };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { duplicate: true, matched: false, mismatch: false, status: null };
    }
    throw error;
  }
}
