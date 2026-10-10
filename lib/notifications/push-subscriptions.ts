import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { NotificationRecipientType } from "@/lib/notifications/catalog";
import {
  defaultNotificationSettings,
  getNotificationPreference,
  hasLegacyNotificationSettings,
  migrateLegacyUserNotificationSettings,
  recipientKey,
  upsertNotificationPreference,
} from "@/lib/notifications/preferences";
import {
  decryptStoredPushField,
  encryptStoredPushField,
  PushSubscriptionDataError,
  requireWebPushConfig,
  sendWebPushMessage,
  validateWebPushSubscriptionData,
  webPushConfigured,
  webPushEndpointHash,
  webPushPublicKey,
  type WebPushSubscriptionData,
} from "@/lib/notifications/web-push";

const MAX_ACTIVE_DEVICES = 10;
type Db = PrismaClient | Prisma.TransactionClient;

export type PushRecipient = { type: NotificationRecipientType; id: string };

export type RegisterPushInput = {
  installationId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceName?: string | null;
};

function cleanInstallationId(value: string) {
  const clean = value.trim();
  if (!/^[A-Za-z0-9._:-]{12,128}$/.test(clean)) {
    throw new PushSubscriptionDataError("شناسه نصب معتبر نیست.");
  }
  return clean;
}

function cleanDeviceName(value?: string | null) {
  return value?.trim().replace(/\s+/g, " ").slice(0, 100) || null;
}

function safeOrigin(value: string) {
  const url = new URL(value);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new PushSubscriptionDataError("Push registration requires a secure origin.");
  }
  return url.origin;
}

function deviceView(row: {
  id: string;
  installationId: string;
  origin: string;
  deviceName: string | null;
  status: string;
  generation: number;
  lastSeenAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}, currentInstallationId?: string | null, currentOrigin?: string | null) {
  return {
    id: row.id,
    deviceName: row.deviceName || "دستگاه بدون نام",
    status: row.status,
    generation: row.generation,
    lastSeenAt: row.lastSeenAt.toISOString(),
    revokedAt: row.revokedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    current: Boolean(currentInstallationId && currentOrigin && row.installationId === currentInstallationId && row.origin === currentOrigin),
  };
}

export function pushServerCapabilities() {
  return {
    configured: webPushConfigured(),
    publicKey: webPushPublicKey(),
    maxDevices: MAX_ACTIVE_DEVICES,
  };
}

export async function listPushDevices(
  recipient: PushRecipient,
  input?: { currentInstallationId?: string | null; currentOrigin?: string | null },
) {
  const key = recipientKey(recipient.type, recipient.id);
  const rows = await prisma.pushSubscription.findMany({
    where: { recipientKey: key },
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    take: 30,
    select: {
      id: true,
      installationId: true,
      origin: true,
      deviceName: true,
      status: true,
      generation: true,
      lastSeenAt: true,
      revokedAt: true,
      createdAt: true,
    },
  });
  return rows.map((row) => deviceView(row, input?.currentInstallationId, input?.currentOrigin));
}

async function enablePushPreference(db: Db, recipient: PushRecipient) {
  const current = await getNotificationPreference(db, recipient.type, recipient.id);
  if (current.settings.channels.push) return;

  let fallback = defaultNotificationSettings(recipient.type);
  if (recipient.type === "USER") {
    const user = await db.user.findUnique({ where: { id: recipient.id }, select: { notificationSettings: true } });
    if (user && hasLegacyNotificationSettings(user.notificationSettings)) {
      fallback = migrateLegacyUserNotificationSettings(user.notificationSettings);
    }
  }

  await upsertNotificationPreference({
    db,
    recipientType: recipient.type,
    recipientId: recipient.id,
    patch: { channels: { push: true } as never },
    expectedEtag: current.row?.etag,
    fallbackSettings: current.row ? current.settings : fallback,
    migratedFrom: current.row ? null : "push-device-opt-in",
  });
}

export async function registerPushSubscription(input: {
  recipient: PushRecipient;
  origin: string;
  userAgent?: string | null;
  body: RegisterPushInput;
  enablePushChannel?: boolean;
}) {
  requireWebPushConfig();
  const origin = safeOrigin(input.origin);
  const installationId = cleanInstallationId(input.body.installationId);
  const validated = validateWebPushSubscriptionData({
    endpoint: input.body.endpoint,
    p256dh: input.body.p256dh,
    auth: input.body.auth,
  });
  const endpointHash = webPushEndpointHash(validated.endpoint);
  const key = recipientKey(input.recipient.type, input.recipient.id);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    // Reusing the same browser for another USER (or another ADMIN) must not
    // keep sending the previous account's private notifications to this device.
    await tx.pushSubscription.updateMany({
      where: {
        recipientType: input.recipient.type,
        recipientKey: { not: key },
        status: "active",
        OR: [{ origin, installationId }, { endpointHash }],
      },
      data: { status: "revoked", revokedAt: now },
    });

    const [byInstallation, byEndpoint] = await Promise.all([
      tx.pushSubscription.findFirst({ where: { recipientKey: key, origin, installationId } }),
      tx.pushSubscription.findFirst({ where: { recipientKey: key, endpointHash } }),
    ]);

    let current = byInstallation ?? byEndpoint;
    if (byInstallation && byEndpoint && byInstallation.id !== byEndpoint.id) {
      // Both rows describe the same logical browser after endpoint rotation.
      // Keep the installation row because installationId is the client-stable key.
      await tx.pushSubscription.delete({ where: { id: byEndpoint.id } });
      current = byInstallation;
    }

    let generation = current?.generation ?? 1;
    if (current) {
      let changed = current.endpointHash !== endpointHash || current.recipientKey !== key;
      if (!changed) {
        try {
          changed =
            decryptStoredPushField(current.p256dhEncrypted) !== validated.p256dh ||
            decryptStoredPushField(current.authEncrypted) !== validated.auth;
        } catch {
          changed = true;
        }
      }
      if (changed) generation += 1;
    }

    const data = {
      recipientKey: key,
      recipientType: input.recipient.type,
      userId: input.recipient.type === "USER" ? input.recipient.id : null,
      adminId: input.recipient.type === "ADMIN" ? input.recipient.id : null,
      installationId,
      origin,
      endpointHash,
      endpointEncrypted: encryptStoredPushField(validated.endpoint),
      p256dhEncrypted: encryptStoredPushField(validated.p256dh),
      authEncrypted: encryptStoredPushField(validated.auth),
      deviceName: cleanDeviceName(input.body.deviceName),
      userAgent: input.userAgent?.slice(0, 600) ?? null,
      status: "active",
      generation,
      lastSeenAt: now,
      revokedAt: null,
    };

    const row = current
      ? await tx.pushSubscription.update({ where: { id: current.id }, data })
      : await tx.pushSubscription.create({ data });

    const active = await tx.pushSubscription.findMany({
      where: { recipientKey: key, status: "active" },
      orderBy: [{ lastSeenAt: "desc" }, { createdAt: "desc" }],
      select: { id: true },
    });
    const overflowIds = active.slice(MAX_ACTIVE_DEVICES).map((item) => item.id);
    if (overflowIds.length) {
      await tx.pushSubscription.updateMany({
        where: { id: { in: overflowIds } },
        data: { status: "revoked", revokedAt: now },
      });
    }

    if (input.enablePushChannel !== false) {
      await enablePushPreference(tx, input.recipient);
    }

    return deviceView(row, installationId, origin);
  });
}

export async function revokePushSubscription(recipient: PushRecipient, id: string) {
  const key = recipientKey(recipient.type, recipient.id);
  const result = await prisma.pushSubscription.updateMany({
    where: { id, recipientKey: key, status: "active" },
    data: { status: "revoked", revokedAt: new Date() },
  });
  return result.count > 0;
}

export async function revokeGonePushSubscription(id: string) {
  await prisma.pushSubscription.updateMany({
    where: { id, status: "active" },
    data: { status: "revoked", revokedAt: new Date() },
  });
}

export function decodeStoredSubscription(row: {
  endpointEncrypted: string;
  p256dhEncrypted: string;
  authEncrypted: string;
}): WebPushSubscriptionData {
  return {
    endpoint: decryptStoredPushField(row.endpointEncrypted),
    p256dh: decryptStoredPushField(row.p256dhEncrypted),
    auth: decryptStoredPushField(row.authEncrypted),
  };
}

export async function sendPushTest(recipient: PushRecipient, subscriptionId: string) {
  const key = recipientKey(recipient.type, recipient.id);
  const row = await prisma.pushSubscription.findFirst({
    where: { id: subscriptionId, recipientKey: key, status: "active" },
  });
  if (!row) {
    const error = new Error("PUSH_DEVICE_NOT_FOUND");
    (error as Error & { code?: string }).code = "PUSH_DEVICE_NOT_FOUND";
    throw error;
  }
  const result = await sendWebPushMessage({
    subscription: decodeStoredSubscription(row),
    payload: {
      title: "اعلان دستگاه رواج فعال است",
      body: "این پیام آزمایشی یعنی مرورگر و سرور Push با هم ارتباط دارند.",
      url: recipient.type === "ADMIN" ? "/admin/account" : "/me?view=notification-settings",
      icon: "/images/brand/pwa-512.png",
      badge: "/images/brand/pwa-512.png",
      tag: "rawag-push-test",
      data: { kind: "push-test" },
    },
    ttlSeconds: 60,
    urgency: "high",
  });
  if ([404, 410].includes(result.status)) {
    await revokeGonePushSubscription(row.id);
    const error = new Error("PUSH_DEVICE_GONE");
    (error as Error & { code?: string }).code = "PUSH_DEVICE_GONE";
    throw error;
  }
  if (!result.ok) {
    const error = new Error(`PUSH_TEST_FAILED_${result.status}`);
    (error as Error & { code?: string; status?: number }).code = "PUSH_TEST_FAILED";
    (error as Error & { status?: number }).status = result.status;
    throw error;
  }
  await prisma.pushSubscription.update({
    where: { id: row.id },
    data: { lastSeenAt: new Date() },
  });
  return { ok: true, status: result.status };
}
