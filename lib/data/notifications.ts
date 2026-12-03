import { prisma } from "@/lib/db/prisma";
import crypto from "node:crypto";
import { canonicalNotificationEventType } from "@/lib/notifications/catalog";
import { buildNotificationCopy } from "@/lib/notifications/templates";
import { emitNotificationEvent } from "@/lib/notifications/events";
import { safeNotificationActionHref } from "@/lib/notifications/action-href";

export type NotificationView = {
  id: string;
  type: string;
  actorName: string | null;
  title: string;
  body: string | null;
  entityType: "product" | "need" | "campaign" | null;
  entitySlug: string | null;
  discussionId: string | null;
  targetHref: string | null;
  read: boolean;
  createdAt: string;
};

type CreateInput = {
  userId: string;
  type: string;
  actorName?: string | null;
  title: string;
  body?: string | null;
  entityType?: "product" | "need" | "campaign" | null;
  entitySlug?: string | null;
  discussionId?: string | null;
  targetHref?: string | null;
  dedupeKey?: string | null;
};

function isMissingTargetHrefColumn(error: unknown) {
  const err = error as { code?: string; meta?: { column?: string }; message?: string } | null;
  return (
    err?.code === "P2022" &&
    (err.meta?.column === "notifications.targetHref" || String(err.message ?? "").includes("notifications.targetHref"))
  );
}

const notificationSelect = {
  id: true,
  type: true,
  actorName: true,
  title: true,
  body: true,
  entityType: true,
  entitySlug: true,
  discussionId: true,
  targetHref: true,
  dedupeKey: true,
  read: true,
  createdAt: true,
} as const;

const notificationSelectWithoutTargetHref = {
  id: true,
  type: true,
  actorName: true,
  title: true,
  body: true,
  entityType: true,
  entitySlug: true,
  discussionId: true,
  dedupeKey: true,
  read: true,
  createdAt: true,
} as const;

type NotificationRow = {
  id: string;
  type: string;
  actorName: string | null;
  title: string;
  body: string | null;
  entityType: string | null;
  entitySlug: string | null;
  discussionId: string | null;
  targetHref?: string | null;
  dedupeKey: string | null;
  read: boolean;
  createdAt: Date;
};

export async function dbCreateNotification(input: CreateInput) {
  const type = canonicalNotificationEventType(input.type, input.entityType);
  const eventKey = input.dedupeKey
    ? `legacy:${input.userId}:${input.dedupeKey}`
    : `legacy:${input.userId}:${crypto.randomUUID()}`;

  await emitNotificationEvent({
    eventKey,
    type,
    entityType: input.entityType ?? null,
    entitySlug: input.entitySlug ?? null,
    ownerUserId: input.userId,
    payload: {
      notificationTitle: input.title,
      notificationBody: input.body ?? null,
      targetHref: input.targetHref ?? null,
      actorName: input.actorName ?? null,
      discussionId: input.discussionId ?? null,
      legacyType: input.type,
    },
    recipients: [{ type: "USER", id: input.userId }],
  });
}

async function findNotificationsSafely(
  where: { userId: string; read?: boolean },
  take: number,
): Promise<NotificationRow[]> {
  try {
    return (await prisma.notification.findMany({
      where,
      select: notificationSelect,
      orderBy: { createdAt: "desc" },
      take,
    })) as NotificationRow[];
  } catch (error) {
    if (!isMissingTargetHrefColumn(error)) throw error;
    return (await prisma.notification.findMany({
      where,
      select: notificationSelectWithoutTargetHref,
      orderBy: { createdAt: "desc" },
      take,
    })) as NotificationRow[];
  }
}

export async function dbListNotifications(
  userId: string,
  options: { unreadOnly?: boolean } = {},
): Promise<{ notifications: NotificationView[]; unread: number }> {
  const where = { userId, ...(options.unreadOnly ? { read: false } : {}) };
  const [rows, unread] = await Promise.all([
    findNotificationsSafely(where, 50),
    prisma.notification.count({ where: { userId, read: false } }),
  ]);

  // Older successful logins were incorrectly mapped to account.security.changed.
  // Confirm the original event payload before correcting their labels; a real
  // password or account-security change must keep its security warning.
  const legacyDeliveryPrefix = "notification-delivery:";
  const legacyCandidates = rows.filter((row) =>
    row.type === "account.security.changed"
    && row.title === "تنظیمات امنیتی حساب تغییر کرد"
    && row.dedupeKey?.startsWith(legacyDeliveryPrefix),
  );
  const legacyLoginPayloads = new Map<string, Record<string, unknown>>();
  if (legacyCandidates.length) {
    const deliveryIds = legacyCandidates.map((row) => row.dedupeKey!.slice(legacyDeliveryPrefix.length));
    try {
      const deliveries = await prisma.notificationDelivery.findMany({
        where: { id: { in: deliveryIds }, userId, channel: "in_app" },
        select: { id: true, event: { select: { payload: true } } },
      });
      for (const delivery of deliveries) {
        const payload = delivery.event.payload;
        if (payload && typeof payload === "object" && !Array.isArray(payload)
          && (payload as Record<string, unknown>).legacyType === "security_login") {
          legacyLoginPayloads.set(delivery.id, payload as Record<string, unknown>);
        }
      }
    } catch (error) {
      // The inbox should remain readable even if legacy delivery records were pruned.
      console.warn("Legacy login notification classification unavailable", {
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return {
    unread,
    notifications: rows.map((n) => {
      const id = n.dedupeKey?.startsWith(legacyDeliveryPrefix)
        ? n.dedupeKey.slice(legacyDeliveryPrefix.length) : "";
      const legacyLoginPayload = legacyLoginPayloads.get(id);
      const corrected = legacyLoginPayload
        ? buildNotificationCopy("account.login.new", legacyLoginPayload, "USER")
        : null;
      return {
        id: n.id,
        type: corrected ? "account.login.new" : n.type,
        actorName: n.actorName,
        title: corrected?.title ?? n.title,
        body: corrected?.body ?? n.body,
        entityType: (n.entityType as NotificationView["entityType"]) ?? null,
        entitySlug: n.entitySlug,
        discussionId: n.discussionId,
        targetHref: n.targetHref ?? null,
        read: n.read,
        createdAt: n.createdAt.toISOString(),
      };
    }),
  };
}

const MARKED_READ = "NOTIFICATION_FIRST_MARKED_READ";
const DETAIL_OPENED = "NOTIFICATION_FIRST_DETAIL_OPENED";
const ACTION_CLICKED = "NOTIFICATION_FIRST_ACTION_CLICKED";
type NotificationObservationType = typeof MARKED_READ | typeof DETAIL_OPENED | typeof ACTION_CLICKED;

function notificationObservationId(eventType: NotificationObservationType, id: string) {
  return `notification-first:${eventType}:${id}`;
}

function notificationObservation(userId: string, id: string, eventType: NotificationObservationType, createdAt: Date) {
  return {
    id: notificationObservationId(eventType, id),
    actorUserId: userId,
    eventType,
    entityType: "notification",
    entityId: id,
    source: "in_app",
    createdAt,
  };
}

// An observation never marks an unread item. Duplicates preserve the first
// timestamp, including across devices and parallel requests.
export async function dbRecordNotificationDetailOpen(userId: string, id: string) {
  const item = await prisma.notification.findFirst({ where: { userId, id }, select: { id: true } });
  if (!item) return;
  await prisma.analyticsEvent.createMany({
    data: [notificationObservation(userId, item.id, DETAIL_OPENED, new Date())],
    skipDuplicates: true,
  });
}

export async function dbRecordNotificationActionClick(userId: string, id: string) {
  const item = await prisma.notification.findFirst({
    where: { userId, id },
    select: { id: true, targetHref: true },
  });
  if (!item || !safeNotificationActionHref(item.targetHref)) return;
  await prisma.analyticsEvent.createMany({
    data: [notificationObservation(userId, item.id, ACTION_CLICKED, new Date())],
    skipDuplicates: true,
  });
}

export async function dbMarkNotificationsRead(userId: string, ids?: string[]) {
  // Only explicit marks write receipts; never treat an empty ids list as "all".
  if (ids?.length === 0) return { ok: true as const };
  await prisma.$transaction(async (tx) => {
    const rows = await tx.notification.updateManyAndReturn({
      where: { userId, read: false, ...(ids ? { id: { in: ids } } : {}) },
      data: { read: true },
      select: { id: true },
    });
    const createdAt = new Date();
    for (let offset = 0; offset < rows.length; offset += 500) {
      await tx.analyticsEvent.createMany({
        data: rows.slice(offset, offset + 500).map(({ id }) => notificationObservation(userId, id, MARKED_READ, createdAt)),
        skipDuplicates: true,
      });
    }
  });
  return { ok: true as const };
}

type NotificationDeliveryObservation = {
  markedRead: boolean;
  markedReadAt: string | null;
  detailOpenedAt: string | null;
  actionClickedAt: string | null;
};

export async function dbReadUserDeliveryObservations(
  deliveries: Array<{ id: string; userId: string }>,
): Promise<Map<string, NotificationDeliveryObservation>> {
  if (!deliveries.length) return new Map();
  const prefix = "notification-delivery:";
  const deliveryById = new Map(deliveries.map(({ id, userId }) => [id, userId]));
  const linkedRows = await prisma.notification.findMany({
    where: { dedupeKey: { in: deliveries.map(({ id }) => prefix + id) } },
    select: { id: true, userId: true, dedupeKey: true, read: true },
  });
  const byDeliveryId = new Map<string, NotificationDeliveryObservation>();
  const byNotificationId = new Map<string, { userId: string; observation: NotificationDeliveryObservation }>();
  for (const row of linkedRows) {
    const deliveryId = row.dedupeKey?.startsWith(prefix) ? row.dedupeKey.slice(prefix.length) : "";
    if (!deliveryId || deliveryById.get(deliveryId) !== row.userId) continue;
    const observation = { markedRead: row.read, markedReadAt: null, detailOpenedAt: null, actionClickedAt: null };
    byDeliveryId.set(deliveryId, observation);
    byNotificationId.set(row.id, { userId: row.userId, observation });
  }
  if (!byNotificationId.size) return byDeliveryId;
  const receiptIds = [...byNotificationId.keys()].flatMap((id) =>
    ([MARKED_READ, DETAIL_OPENED, ACTION_CLICKED] as const).map((eventType) => notificationObservationId(eventType, id)),
  );
  const observations = await prisma.analyticsEvent.findMany({
    where: {
      id: { in: receiptIds },
      source: "in_app",
      entityType: "notification",
    },
    select: { actorUserId: true, entityId: true, eventType: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  for (const event of observations) {
    const row = event.entityId ? byNotificationId.get(event.entityId) : undefined;
    if (!row || event.actorUserId !== row.userId) continue;
    const timestamp = event.createdAt.toISOString();
    if (event.eventType === MARKED_READ && row.observation.markedRead) row.observation.markedReadAt ??= timestamp;
    if (event.eventType === DETAIL_OPENED) row.observation.detailOpenedAt ??= timestamp;
    if (event.eventType === ACTION_CLICKED) row.observation.actionClickedAt ??= timestamp;
  }
  return byDeliveryId;
}

// تعدادِ اعلانِ خوانده‌نشده به تفکیکِ بخشِ سایدبار/باکس‌های داشبورد.
// نکته مهم: badgeهای داشبورد باید از همان منطق اعلان‌ها بیایند، نه فقط وقتی کاربر وارد یک بخش می‌شود.
const NOTIF_TYPE_TO_VIEW: Record<string, string> = {
  reply: "messages",
  discussion: "messages",
  comment: "messages",
  comment_reply: "messages",
  referral: "invite",
  invite: "invite",
  invitation: "invite",
  support: "support",
  support_reply: "support",
  support_message: "support",
  support_answer: "support",
  support_answered: "support",
  support_ticket: "support",
  support_ticket_reply: "support",
  ticket: "support",
  ticket_reply: "support",
  ticket_answer: "support",
  ticket_answered: "support",
  payment: "payments",
  payment_success: "payments",
  payment_failed: "payments",
  credit: "wallet",
  wallet: "wallet",
  wallet_topup: "wallet",
  wallet_referral: "wallet",
  wallet_adjustment: "wallet",
  refund: "payments",
  settlement: "payments",
  invoice: "payments",
  reward: "badges",
  badge: "badges",
  achievement: "badges",
  reminder: "reminders",
  campaign: "campaign-tracking",
  product: "products",
  performance_alert: "products",
  need: "needs",
};

const NOTIF_TEXT_TO_VIEW: Array<{ view: string; keys: string[] }> = [
  { view: "support", keys: ["support", "ticket", "پشتیبانی", "تیکت", "پاسخ تیکت"] },
  { view: "messages", keys: ["reply", "discussion", "comment", "گفت‌وگو", "گفتگو", "کامنت", "دیدگاه"] },
  { view: "invite", keys: ["referral", "invite", "دعوت", "معرفی"] },
  { view: "wallet", keys: ["wallet", "credit", "wallet_topup", "کیف پول", "اعتبار هدیه", "شارژ کیف پول"] },
  { view: "payments", keys: ["payment", "refund", "settlement", "پرداخت", "بازپرداخت", "تسویه"] },
  { view: "badges", keys: ["badge", "reward", "achievement", "نشان", "پاداش", "امتیاز"] },
  { view: "reminders", keys: ["reminder", "calendar", "یادآور", "یادآوری"] },
  { view: "campaign-tracking", keys: ["campaign", "hamrahi", "همراهی", "کمپین"] },
  { view: "products", keys: ["product", "محصول"] },
  { view: "needs", keys: ["need", "نیاز", "ایده"] },
];

function notificationTypeToView(type: string, extraText = ""): string | undefined {
  const normalized = String(type || "").trim().toLowerCase();
  if (normalized.startsWith("content.product.")) return "products";
  if (NOTIF_TYPE_TO_VIEW[normalized]) return NOTIF_TYPE_TO_VIEW[normalized];
  const haystack = `${normalized} ${extraText}`.trim().toLowerCase();
  for (const row of NOTIF_TEXT_TO_VIEW) {
    if (row.keys.some((key) => haystack.includes(key.toLowerCase()))) return row.view;
  }
  return undefined;
}

export async function dbNavBadgeCounts(userId: string): Promise<Record<string, number>> {
  try {
    const rows = await prisma.notification.findMany({
      where: { userId, read: false },
      select: { type: true, title: true, body: true, entityType: true, entitySlug: true },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    const out: Record<string, number> = { notifications: rows.length };
    for (const r of rows) {
      const view = notificationTypeToView(r.type, `${r.entityType ?? ""} ${r.entitySlug ?? ""} ${r.title ?? ""} ${r.body ?? ""}`);
      if (view) out[view] = (out[view] ?? 0) + 1;
    }
    return out;
  } catch (error) {
    console.error("dbNavBadgeCounts failed", error);
    return {};
  }
}

// شناسهٔ گفت‌وگوهایی که پاسخِ خوانده‌نشده دارند (برای دایرهٔ قرمز روی پیام در داشبورد)
export async function dbUnreadReplyDiscussionIds(userId: string): Promise<Record<string, number>> {
  try {
    const rows = await prisma.notification.groupBy({
      by: ["discussionId"],
      where: { userId, read: false, type: "reply", discussionId: { not: null } },
      _count: { _all: true },
    });
    const out: Record<string, number> = {};
    for (const r of rows) if (r.discussionId) out[r.discussionId] = r._count._all;
    return out;
  } catch (error) {
    console.error("dbUnreadReplyDiscussionIds failed", error);
    return {};
  }
}
