import { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getWeeklyDiscoverySettings, MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT } from "@/lib/data/weekly-discovery-settings";

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

export type WeeklyDiscoveryItem = {
  id: number;
  type: "product" | "idea" | "campaign";
  slug: string;
  href: string;
  title: string;
  creator: string;
  description: string;
  likes: number;
  views: number;
  comments: number;
  buyIntent: number;
  growth: number;
  emoji: string;
  image: string;
  imageTone: string;
};

// کاندیدهای کامل «جعبه کشف هفتگی» را از داده‌ی واقعی می‌سازد: پرمخاطب‌ترین محصول‌ها، نیازها و کمپین‌ها
export async function dbGetWeeklyDiscoveryCandidates(): Promise<WeeklyDiscoveryItem[]> {
  const [products, needs, campaigns, prodDisc, needDisc, campDisc] = await Promise.all([
    prisma.product.findMany({ where: { status: { in: PUBLIC_REVIEW_STATUSES } }, orderBy: [{ viewCount: "desc" }, { reactionCount: "desc" }], take: MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT }),
    prisma.need.findMany({ where: { status: { in: PUBLIC_REVIEW_STATUSES } }, orderBy: [{ wantsCount: "desc" }, { followerCount: "desc" }], take: MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT }),
    prisma.campaign.findMany({ where: { status: { in: PUBLIC_REVIEW_STATUSES } }, orderBy: [{ supporterCount: "desc" }, { currentAmount: "desc" }], take: MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT }),
    prisma.discussion.groupBy({ by: ["productId"], where: { productId: { not: null } }, _count: { _all: true } }),
    prisma.discussion.groupBy({ by: ["needId"], where: { needId: { not: null } }, _count: { _all: true } }),
    prisma.discussion.groupBy({ by: ["campaignId"], where: { campaignId: { not: null } }, _count: { _all: true } }),
  ]);

  const prodCommentOf = new Map(prodDisc.map((d) => [d.productId, d._count._all]));
  const needCommentOf = new Map(needDisc.map((d) => [d.needId, d._count._all]));
  const campCommentOf = new Map(campDisc.map((d) => [d.campaignId, d._count._all]));

  const items: WeeklyDiscoveryItem[] = [];
  let id = 1;

  for (const p of products) {
    const meta = (p.metadata ?? {}) as Record<string, unknown>;
    items.push({
      id: id++, type: "product", slug: p.slug, href: `/products/${p.slug}`, title: p.title,
      creator: p.creatorName ?? "سازندهٔ رواج", description: p.tagline || p.description?.slice(0, 90) || "محصول رواج",
      likes: p.reactionCount + p.saveCount, views: p.viewCount, comments: prodCommentOf.get(p.id) ?? 0,
      buyIntent: p.saveCount, growth: 0, emoji: "📦", image: (meta.cover as string) || (meta.image as string) || "",
      imageTone: "from-violet-100 via-fuchsia-50 to-emerald-50",
    });
  }
  for (const n of needs) {
    items.push({
      id: id++, type: "idea", slug: n.slug, href: `/needs/${n.slug}`, title: n.title,
      creator: "جامعهٔ رواج", description: n.description?.slice(0, 90) || "نیاز کاربران",
      likes: n.wantsCount, views: n.wantsCount + n.followerCount, comments: needCommentOf.get(n.id) ?? 0,
      buyIntent: n.willingToPayCount, growth: 0, emoji: "💡", image: "",
      imageTone: "from-sky-100 via-violet-50 to-fuchsia-50",
    });
  }
  for (const c of campaigns) {
    const meta = (c.metadata ?? {}) as Record<string, unknown>;
    items.push({
      id: id++, type: "campaign", slug: c.slug, href: `/hamrahi/${c.slug}`, title: c.title,
      creator: (meta.maker as string) || "سازندهٔ رواج", description: c.summary || c.description?.slice(0, 90) || "کمپین همراهی",
      likes: c.supporterCount, views: c.supporterCount, comments: campCommentOf.get(c.id) ?? 0,
      buyIntent: c.supporterCount, growth: 0, emoji: "🚀", image: (meta.image as string) || "",
      imageTone: "from-emerald-100 via-violet-50 to-sky-50",
    });
  }

  // مرتب‌سازی کلی بر اساس محبوبیت (لایک/واکنش‌ها)
  return items.sort((a, b) => b.likes - a.likes);
}

export async function dbGetWeeklyDiscovery(): Promise<WeeklyDiscoveryItem[]> {
  const [items, settings] = await Promise.all([
    dbGetWeeklyDiscoveryCandidates(),
    getWeeklyDiscoverySettings(),
  ]);
  return items.slice(0, settings.displayLimit);
}
