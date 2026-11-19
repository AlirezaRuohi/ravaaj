import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { startOfTehranDay } from "@/lib/time/day";

export type OverviewActivity = {
  kind: "payment" | "discussion" | "reply" | "support" | "notification";
  title: string;
  detail: string;
  href: string | null;
  orderCode?: string; // برای پرداخت‌ها: تا در داشبورد به همان ردیف دیپ‌لینک شود
  createdAt: string;
};

const PREFIX: Record<string, string> = { product: "/products/", need: "/needs/", campaign: "/hamrahi/" };

export async function dbGetUserOverview(userId: string, options: { workspaceId?: string | null; includeLegacyUserOwned?: boolean } = {}) {
  let degraded = false;
  async function safeDb<T>(label: string, fallback: T, run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      degraded = true;
      console.error(`dbGetUserOverview ${label} failed`, error);
      return fallback;
    }
  }

  const counters = Promise.all([
    safeDb("products-count", 0, () => prisma.product.count({ where: options.workspaceId ? { OR: [{ ownerWorkspaceId: options.workspaceId }, ...(options.includeLegacyUserOwned ? [{ ownerWorkspaceId: null, creatorId: userId }] : [])] } : { creatorId: userId } })),
    safeDb("needs-count", 0, () => prisma.need.count({ where: options.workspaceId ? { OR: [{ ownerWorkspaceId: options.workspaceId }, ...(options.includeLegacyUserOwned ? [{ ownerWorkspaceId: null, authorUserId: userId }] : [])] } : { authorUserId: userId } })),
    safeDb("campaigns-count", 0, () => prisma.campaign.count({ where: options.workspaceId ? { OR: [{ ownerWorkspaceId: options.workspaceId }, ...(options.includeLegacyUserOwned ? [{ ownerWorkspaceId: null, creatorId: userId }] : [])] } : { creatorId: userId } })),
    safeDb("payments-aggregate", { _sum: { amount: 0 as number | null }, _count: { _all: 0 } }, () =>
      prisma.payment.aggregate({ where: { userId, status: PaymentStatus.success }, _sum: { amount: true }, _count: { _all: true } }),
    ),
    safeDb("discussions-count", 0, () => prisma.discussion.count({ where: { userId } })),
    safeDb("replies-count", 0, () => prisma.discussionReply.count({ where: { userId } })),
    safeDb("interactions-count", 0, () => prisma.entityInteraction.count({ where: { userId } })),
    safeDb("unread-notifications", 0, () => prisma.notification.count({ where: { userId, read: false } })),
  ]);

  // «اتفاق‌های امروز» — رویدادهای واقعیِ مرتبط با کاربر از ابتدای امروزِ تهران تا الان.
  // هر شمارنده جداگانه امن شده تا خرابی یک جدول کل داشبورد را در loading نگه ندارد.
  const dayStart = startOfTehranDay();
  const today = Promise.all([
    safeDb("today-notifications", 0, () => prisma.notification.count({ where: { userId, createdAt: { gte: dayStart } } })),
    safeDb("today-payments", 0, () => prisma.payment.count({ where: { userId, createdAt: { gte: dayStart } } })),
    safeDb("today-discussions", 0, () => prisma.discussion.count({ where: { userId, createdAt: { gte: dayStart } } })),
    safeDb("today-replies", 0, () => prisma.discussionReply.count({ where: { userId, createdAt: { gte: dayStart } } })),
  ]);

  // فید فعالیت اخیر از منابع واقعی. در صورت خطای هر منبع، همان منبع خالی می‌شود نه کل API.
  const recent = Promise.all([
    safeDb("recent-payments", [] as Array<{ status: PaymentStatus; title: string; orderCode: string; createdAt: Date }>, () => prisma.payment.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 12, select: { status: true, title: true, orderCode: true, createdAt: true } })),
    safeDb("recent-discussions", [] as Array<{ id: string; question: string; createdAt: Date; product: { slug: string } | null; need: { slug: string } | null; campaign: { slug: string } | null }>, () =>
      prisma.discussion.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 12,
        select: { id: true, question: true, createdAt: true, product: { select: { slug: true } }, need: { select: { slug: true } }, campaign: { select: { slug: true } } },
      }),
    ),
    safeDb("recent-notifications", [] as Array<{ title: string; body: string | null; entityType: string | null; entitySlug: string | null; createdAt: Date }>, () =>
      prisma.notification.findMany({
        where: { userId },
        select: { title: true, body: true, entityType: true, entitySlug: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 12,
      }),
    ),
  ]);

  const [
    [products, needs, campaigns, payAgg, discussions, replies, interactions, unread],
    [todayNotifs, todayPayments, todayDiscussions, todayReplies],
    [recentPayments, recentDiscussions, recentNotifs],
  ] = await Promise.all([counters, today, recent]);
  const todayCount = todayNotifs + todayPayments + todayDiscussions + todayReplies;
  const activity: OverviewActivity[] = [];
  for (const p of recentPayments) {
    activity.push({
      kind: "payment",
      title: p.status === PaymentStatus.success ? "پرداخت موفق" : "پرداخت ناموفق",
      detail: p.title,
      href: `/payment/receipt?order=${encodeURIComponent(p.orderCode)}`,
      orderCode: p.orderCode,
      createdAt: p.createdAt.toISOString(),
    });
  }
  for (const d of recentDiscussions) {
    const e = d.product ? { t: "product", slug: d.product.slug } : d.need ? { t: "need", slug: d.need.slug } : d.campaign ? { t: "campaign", slug: d.campaign.slug } : null;
    activity.push({
      kind: "discussion",
      title: "گفت‌وگوی تو",
      detail: d.question,
      // دیپ‌لینک به خودِ پیام: صفحهٔ مقصد پارامتر ?discussion= را می‌خواند و همان پیام را هایلایت می‌کند.
      href: e ? `${PREFIX[e.t]}${encodeURIComponent(e.slug)}?discussion=${d.id}` : null,
      createdAt: d.createdAt.toISOString(),
    });
  }
  for (const n of recentNotifs) {
    activity.push({
      kind: "notification",
      title: n.title,
      detail: n.body ?? "",
      href: n.entityType && n.entitySlug ? `${PREFIX[n.entityType]}${encodeURIComponent(n.entitySlug)}` : null,
      createdAt: n.createdAt.toISOString(),
    });
  }
  activity.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return {
    metrics: {
      products,
      needs,
      campaigns,
      paymentsCount: payAgg._count._all,
      paymentsTotal: payAgg._sum.amount ?? 0,
      discussions,
      replies,
      interactions,
      unreadNotifications: unread,
      todayCount,
    },
    activity: activity.slice(0, 24),
    degraded,
  };
}
