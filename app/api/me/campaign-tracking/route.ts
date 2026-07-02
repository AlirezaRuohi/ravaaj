import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { listUserInteractions } from "@/lib/data/interactions";

export const dynamic = "force-dynamic";

const SUCCESS_STATUSES = ["success", "succeeded", "paid"];

const STATUS_LABEL: Record<string, string> = {
  published: "در حال اجرا",
  approved: "در حال اجرا",
  pending_review: "در انتظار بررسی",
  rejected: "متوقف‌شده",
  draft: "پیش‌نویس",
};

type RoadmapStage = { id: string; title: string; description?: string; status: "done" | "active" | "planned" };

// پیگیریِ کمپین‌ها (همراهی‌ها): برای هر کمپینی که کاربر پول داده یا حمایت/دنبالش کرده،
// پیشرفت، مرحلهٔ ساخت (roadmap)، پرداخت/هدیهٔ خودِ کاربر، و آپدیت‌های سازنده را برمی‌گرداند.
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ campaigns: [], loggedIn: false });

  // ۱) پرداخت‌های کاربر روی کمپین‌ها (گروه‌بندی بر اساس slug)
  const paymentRows = await prisma.payment.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  type MyPayment = {
    orderCode: string;
    title: string;
    amount: number;
    status: string;
    success: boolean;
    createdAt: string;
  };
  const paymentsBySlug = new Map<string, MyPayment[]>();
  for (const p of paymentRows) {
    const meta = (p.metadata ?? {}) as Record<string, unknown>;
    if (meta.entityKind !== "campaign") continue;
    const slug = typeof meta.entitySlug === "string" ? meta.entitySlug : null;
    if (!slug) continue;
    const list = paymentsBySlug.get(slug) ?? [];
    list.push({
      orderCode: p.orderCode,
      title: p.title,
      amount: p.amount,
      status: p.status,
      success: SUCCESS_STATUSES.includes(p.status),
      createdAt: p.createdAt.toISOString(),
    });
    paymentsBySlug.set(slug, list);
  }

  // ۲) کمپین‌هایی که کاربر حمایت/دنبال کرده
  const grouped = await listUserInteractions(userId);
  const supportedSlugs = new Set(
    grouped.support.filter((i) => i.entityType === "campaign").map((i) => i.slug),
  );
  const followingSlugs = new Set(
    grouped.follow.filter((i) => i.entityType === "campaign").map((i) => i.slug),
  );

  const slugs = Array.from(
    new Set<string>([...paymentsBySlug.keys(), ...supportedSlugs, ...followingSlugs]),
  );
  if (slugs.length === 0) return NextResponse.json({ campaigns: [], loggedIn: true });

  // ۳) دادهٔ کمپین + آپدیت‌ها + شمارِ گفت‌وگوها در یک کوئری
  const rows = await prisma.campaign.findMany({
    where: { slug: { in: slugs } },
    include: {
      updates: { orderBy: { createdAt: "desc" }, take: 20 },
      _count: { select: { discussions: true } },
    },
  });

  const campaigns = rows.map((c) => {
    const meta = (c.metadata ?? {}) as Record<string, unknown>;
    const rich = (meta._kind === "hamrahi" ? meta : {}) as Record<string, unknown>;
    const myPayments = paymentsBySlug.get(c.slug) ?? [];
    const myContribution = myPayments
      .filter((p) => p.success)
      .reduce((sum, p) => sum + p.amount, 0);
    const goal = c.targetAmount ?? c.currentAmount ?? 0;
    const progress = goal > 0 ? Math.min(100, Math.round((c.currentAmount / goal) * 100)) : 0;
    const roadmap: RoadmapStage[] = Array.isArray(meta.roadmap)
      ? (meta.roadmap as RoadmapStage[])
      : [];

    return {
      slug: c.slug,
      title: c.title,
      href: `/hamrahi/${c.slug}`,
      image: (rich.image as string) ?? (meta.image as string) ?? null,
      maker: (rich.maker as string) ?? (meta.maker as string) ?? "سازندهٔ رواج",
      makerRole: (rich.makerRole as string) ?? "سازندهٔ کمپین",
      summary: c.summary ?? null,
      stage: (rich.stage as string) ?? STATUS_LABEL[c.status] ?? "در حال اجرا",
      statusLabel: STATUS_LABEL[c.status] ?? c.status,
      gift: (rich.gift as string) ?? null,
      badges: Array.isArray(rich.badges) ? (rich.badges as string[]) : [],
      collected: c.currentAmount,
      goal,
      progress,
      supporters: c.supporterCount,
      daysLeft: typeof rich.daysLeft === "number" ? (rich.daysLeft as number) : null,
      deliveryDate: c.deliveryDate ? c.deliveryDate.toISOString() : null,
      giftStatus: typeof meta.giftStatus === "string" ? (meta.giftStatus as string) : "pending",
      discussionsCount: c._count.discussions,
      myContribution,
      myPayments,
      supported: supportedSlugs.has(c.slug),
      following: followingSlugs.has(c.slug),
      roadmap: roadmap.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description ?? "",
        status: r.status,
      })),
      updates: c.updates.map((u) => ({
        id: u.id,
        title: u.title,
        body: u.body,
        createdAt: u.createdAt.toISOString(),
      })),
    };
  });

  // اول کمپین‌هایی که بیشترین پرداخت را داشته‌ای، سپس بیشترین پیشرفت
  campaigns.sort((a, b) => b.myContribution - a.myContribution || b.progress - a.progress);

  return NextResponse.json({ campaigns, loggedIn: true });
}
