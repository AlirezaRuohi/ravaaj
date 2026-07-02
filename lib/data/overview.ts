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

export async function dbGetUserOverview(userId: string) {
  const [products, needs, campaigns, payAgg, paySuccess, discussions, replies, interactions, unread] = await Promise.all([
    prisma.product.count({ where: { creatorId: userId } }),
    prisma.need.count({ where: { authorUserId: userId } }),
    prisma.campaign.count({ where: { creatorId: userId } }),
    prisma.payment.aggregate({ where: { userId, status: PaymentStatus.success }, _sum: { amount: true }, _count: { _all: true } }),
    prisma.payment.count({ where: { userId, status: PaymentStatus.success } }),
    prisma.discussion.count({ where: { userId } }),
    prisma.discussionReply.count({ where: { userId } }),
    prisma.entityInteraction.count({ where: { userId } }),
    prisma.notification.count({ where: { userId, read: false } }),
  ]);

  // «اتفاق‌های امروز» — رویدادهای واقعیِ مرتبط با کاربر از ابتدای امروزِ تهران تا الان.
  // منابع: اعلان‌های دریافتی + پرداخت‌ها + گفت‌وگوها + پاسخ‌های خودِ کاربر.
  const dayStart = startOfTehranDay();
  const [todayNotifs, todayPayments, todayDiscussions, todayReplies] = await Promise.all([
    prisma.notification.count({ where: { userId, createdAt: { gte: dayStart } } }),
    prisma.payment.count({ where: { userId, createdAt: { gte: dayStart } } }),
    prisma.discussion.count({ where: { userId, createdAt: { gte: dayStart } } }),
    prisma.discussionReply.count({ where: { userId, createdAt: { gte: dayStart } } }),
  ]);
  const todayCount = todayNotifs + todayPayments + todayDiscussions + todayReplies;

  // فید فعالیت اخیر از منابع واقعی
  const [recentPayments, recentDiscussions, recentNotifs] = await Promise.all([
    prisma.payment.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.discussion.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 12,
      include: { product: { select: { slug: true, title: true } }, need: { select: { slug: true, title: true } }, campaign: { select: { slug: true, title: true } } },
    }),
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 12 }),
  ]);

  const activity: OverviewActivity[] = [];
  for (const p of recentPayments) {
    const meta = (p.metadata ?? {}) as Record<string, unknown>;
    const kind = (meta.entityKind as string) ?? null;
    const slug = (meta.entitySlug as string) ?? null;
    activity.push({
      kind: "payment",
      title: p.status === PaymentStatus.success ? "پرداخت موفق" : "پرداخت ناموفق",
      detail: p.title,
      href: `/payment/receipt?order=${encodeURIComponent(p.orderCode)}`,
      orderCode: p.orderCode,
      createdAt: p.createdAt.toISOString(),
    });
    void kind; void slug;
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
      paymentsCount: paySuccess,
      paymentsTotal: payAgg._sum.amount ?? 0,
      discussions,
      replies,
      interactions,
      unreadNotifications: unread,
      todayCount,
    },
    activity: activity.slice(0, 24),
  };
}
