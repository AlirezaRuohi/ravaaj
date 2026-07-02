import { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

// رتبه‌بندی موجودیت‌ها بر اساس داده‌ی واقعی تعامل هر موجودیت.
// رأی بیشترین وزن را دارد، سپس حمایت، گفت‌وگو، دنبال، ذخیره و واکنش.

export type RankInfo = {
  rank: number;
  total: number;
  score: number;
};

type Scored = { slug: string; score: number; createdAt: Date };

function rankSorted(scored: Scored[]): Map<string, RankInfo> {
  // امتیاز بیشتر بالاتر؛ در تساوی، جدیدتر بالاتر
  scored.sort((a, b) => b.score - a.score || b.createdAt.getTime() - a.createdAt.getTime());
  const map = new Map<string, RankInfo>();
  scored.forEach((s, i) => map.set(s.slug, { rank: i + 1, total: scored.length, score: s.score }));
  return map;
}

// تجمیع تعامل‌ها (support/follow/vote/save) برای یک نوع موجودیت
async function interactionTotals(entityType: "product" | "need" | "campaign") {
  const rows = await prisma.entityInteraction.groupBy({
    by: ["slug", "type"],
    where: { entityType },
    _count: { _all: true },
  });
  const by = { support: new Map<string, number>(), follow: new Map<string, number>(), vote: new Map<string, number>(), save: new Map<string, number>() };
  for (const r of rows) {
    const target = by[r.type as keyof typeof by];
    if (target) target.set(r.slug, (target.get(r.slug) ?? 0) + r._count._all);
  }
  return by;
}

// ─── محصولات ───────────────────────────────────────────────
const PRODUCT_WEIGHTS = { vote: 5, support: 4, discussion: 3, follow: 2, reaction: 1.5 } as const;

export async function computeRanking(): Promise<Map<string, RankInfo>> {
  const products = await prisma.product.findMany({
    where: { status: { in: PUBLIC_REVIEW_STATUSES } },
    select: { id: true, slug: true, reactionCount: true, createdAt: true },
  });
  if (products.length === 0) return new Map();

  const idToSlug = new Map(products.map((p) => [p.id, p.slug] as const));
  const [it, discussions] = await Promise.all([
    interactionTotals("product"),
    prisma.discussion.groupBy({ by: ["productId"], where: { productId: { not: null } }, _count: { _all: true } }),
  ]);
  const discussionBy = new Map<string, number>();
  for (const row of discussions) {
    if (!row.productId) continue;
    const slug = idToSlug.get(row.productId);
    if (slug) discussionBy.set(slug, row._count._all);
  }

  const scored = products.map((p) => ({
    slug: p.slug,
    createdAt: p.createdAt,
    score:
      (it.vote.get(p.slug) ?? 0) * PRODUCT_WEIGHTS.vote +
      (it.support.get(p.slug) ?? 0) * PRODUCT_WEIGHTS.support +
      (discussionBy.get(p.slug) ?? 0) * PRODUCT_WEIGHTS.discussion +
      (it.follow.get(p.slug) ?? 0) * PRODUCT_WEIGHTS.follow +
      (p.reactionCount ?? 0) * PRODUCT_WEIGHTS.reaction,
  }));
  return rankSorted(scored);
}

export async function getProductRank(slug: string): Promise<RankInfo | null> {
  return (await computeRanking()).get(slug) ?? null;
}

export async function listRankedProducts(): Promise<{ slug: string; rank: number; score: number }[]> {
  const map = await computeRanking();
  return [...map.entries()].map(([slug, info]) => ({ slug, rank: info.rank, score: info.score })).sort((a, b) => a.rank - b.rank);
}

// ─── نیازها («کاش یکی می‌ساخت») ─────────────────────────────
// علاوه بر تعامل عمومی، سیگنال‌های اختصاصی نیاز (می‌خواهم / حاضرم تست کنم) هم وزن دارند.
const NEED_WEIGHTS = { vote: 5, support: 4, want: 3, follow: 2, tester: 2, save: 1 } as const;

export async function computeNeedRanking(): Promise<Map<string, RankInfo>> {
  const needs = await prisma.need.findMany({
    where: { status: { in: PUBLIC_REVIEW_STATUSES } },
    select: { slug: true, wantsCount: true, testersCount: true, createdAt: true },
  });
  if (needs.length === 0) return new Map();

  const it = await interactionTotals("need");
  const scored = needs.map((n) => ({
    slug: n.slug,
    createdAt: n.createdAt,
    score:
      (it.vote.get(n.slug) ?? 0) * NEED_WEIGHTS.vote +
      (it.support.get(n.slug) ?? 0) * NEED_WEIGHTS.support +
      (n.wantsCount ?? 0) * NEED_WEIGHTS.want +
      (it.follow.get(n.slug) ?? 0) * NEED_WEIGHTS.follow +
      (n.testersCount ?? 0) * NEED_WEIGHTS.tester +
      (it.save.get(n.slug) ?? 0) * NEED_WEIGHTS.save,
  }));
  return rankSorted(scored);
}

export async function getNeedRank(slug: string): Promise<RankInfo | null> {
  return (await computeNeedRanking()).get(slug) ?? null;
}

export async function listRankedNeeds(): Promise<{ slug: string; rank: number; score: number }[]> {
  const map = await computeNeedRanking();
  return [...map.entries()].map(([slug, info]) => ({ slug, rank: info.rank, score: info.score })).sort((a, b) => a.rank - b.rank);
}

// ─── همراهی‌ها (campaign) ───────────────────────────────────
// پیشرفت مالی و تعداد همراهان واقعی محرک اصلی رتبه‌اند.
const CAMPAIGN_WEIGHTS = { support: 4, supporter: 3, follow: 2, save: 1, progress: 0.2 } as const;

export async function computeCampaignRanking(): Promise<Map<string, RankInfo>> {
  const campaigns = await prisma.campaign.findMany({
    where: { status: { in: PUBLIC_REVIEW_STATUSES }, type: "hamrahi" },
    select: { slug: true, supporterCount: true, currentAmount: true, targetAmount: true, createdAt: true },
  });
  if (campaigns.length === 0) return new Map();

  const it = await interactionTotals("campaign");
  const scored = campaigns.map((c) => {
    const progressPct = c.targetAmount && c.targetAmount > 0 ? Math.min(100, (c.currentAmount / c.targetAmount) * 100) : 0;
    return {
      slug: c.slug,
      createdAt: c.createdAt,
      score:
        (it.support.get(c.slug) ?? 0) * CAMPAIGN_WEIGHTS.support +
        (c.supporterCount ?? 0) * CAMPAIGN_WEIGHTS.supporter +
        (it.follow.get(c.slug) ?? 0) * CAMPAIGN_WEIGHTS.follow +
        (it.save.get(c.slug) ?? 0) * CAMPAIGN_WEIGHTS.save +
        progressPct * CAMPAIGN_WEIGHTS.progress,
    };
  });
  return rankSorted(scored);
}

export async function getCampaignRank(slug: string): Promise<RankInfo | null> {
  return (await computeCampaignRanking()).get(slug) ?? null;
}

export async function listRankedCampaigns(): Promise<{ slug: string; rank: number; score: number }[]> {
  const map = await computeCampaignRanking();
  return [...map.entries()].map(([slug, info]) => ({ slug, rank: info.rank, score: info.score })).sort((a, b) => a.rank - b.rank);
}
