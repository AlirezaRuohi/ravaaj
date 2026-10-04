import { prisma } from "@/lib/db/prisma";
import { normalizeAccountPreferences, notificationAllowed, shouldEmailNotification } from "@/lib/account/preferences";
import { sendUserAlertEmail } from "@/lib/communications/email";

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
  read: boolean;
  createdAt: Date;
};

export async function dbCreateNotification(input: CreateInput) {
  const recipient = await prisma.user.findUnique({
    where: { id: input.userId },
    select: {
      notificationSettings: true,
      email: true,
      emailVerifiedAt: true,
    },
  }).catch(() => null);
  if (!recipient) return;

  const preferences = normalizeAccountPreferences(recipient.notificationSettings);
  if (!notificationAllowed(preferences, input)) return;

  const data = {
    userId: input.userId,
    type: input.type,
    actorName: input.actorName ?? null,
    title: input.title,
    body: input.body ?? null,
    entityType: input.entityType ?? null,
    entitySlug: input.entitySlug ?? null,
    discussionId: input.discussionId ?? null,
    targetHref: input.targetHref ?? null,
    dedupeKey: input.dedupeKey ?? null,
  };

  let created = false;
  try {
    await prisma.notification.create({ data });
    created = true;
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code === "P2002" && input.dedupeKey) return;
    if (isMissingTargetHrefColumn(error)) {
      const { targetHref: _targetHref, ...fallbackData } = data;
      try {
        await prisma.notification.create({ data: fallbackData });
        created = true;
      } catch {
        // اعلان نباید مسیر اصلی (مثلاً ثبت پاسخ) را بشکند
      }
    }
    // اعلان نباید مسیر اصلی (مثلاً ثبت پاسخ) را بشکند
  }

  if (
    created &&
    preferences.emailAlerts &&
    recipient.email &&
    recipient.emailVerifiedAt &&
    shouldEmailNotification(input.type)
  ) {
    try {
      await sendUserAlertEmail({
        to: recipient.email,
        title: input.title,
        body: input.body,
        targetHref: input.targetHref,
      });
    } catch (error) {
      console.error("User alert email delivery failed", {
        userId: input.userId,
        type: input.type,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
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
  return {
    unread,
    notifications: rows.map((n) => ({
      id: n.id,
      type: n.type,
      actorName: n.actorName,
      title: n.title,
      body: n.body,
      entityType: (n.entityType as NotificationView["entityType"]) ?? null,
      entitySlug: n.entitySlug,
      discussionId: n.discussionId,
      targetHref: n.targetHref ?? null,
      read: n.read,
      createdAt: n.createdAt.toISOString(),
    })),
  };
}

export async function dbMarkNotificationsRead(userId: string, ids?: string[]) {
  await prisma.notification.updateMany({
    where: { userId, read: false, ...(ids && ids.length ? { id: { in: ids } } : {}) },
    data: { read: true },
  });
  return { ok: true as const };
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
