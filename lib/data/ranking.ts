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

export type ProductGrowthInfo = {
  growthRank: number;
  growthTotal: number;
  growthScore: number;
  growthPercent: number;
  recentScore: number;
  velocityScore: number;
  freshnessScore: number;
};

type Scored = { slug: string; score: number; createdAt: Date };
type ProductGrowthScored = Scored & Pick<ProductGrowthInfo, "recentScore" | "velocityScore" | "freshnessScore">;

type InteractionTotals = {
  support: Map<string, number>;
  follow: Map<string, number>;
  vote: Map<string, number>;
  save: Map<string, number>;
};

function rankSorted(scored: Scored[]): Map<string, RankInfo> {
  // امتیاز بیشتر بالاتر؛ در تساوی، جدیدتر بالاتر
  scored.sort((a, b) => b.score - a.score || b.createdAt.getTime() - a.createdAt.getTime());
  const map = new Map<string, RankInfo>();
  scored.forEach((s, i) => map.set(s.slug, { rank: i + 1, total: scored.length, score: s.score }));
  return map;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function daysBetween(from: Date, to: Date) {
  const diff = to.getTime() - from.getTime();
  return Math.max(1, Math.ceil(diff / 86_400_000));
}

function rankGrowth(scored: ProductGrowthScored[]): Map<string, ProductGrowthInfo> {
  scored.sort((a, b) => b.score - a.score || b.createdAt.getTime() - a.createdAt.getTime());
  const maxScore = Math.max(0, ...scored.map((item) => item.score));
  const map = new Map<string, ProductGrowthInfo>();
  scored.forEach((item, index) => {
    map.set(item.slug, {
      growthRank: index + 1,
      growthTotal: scored.length,
      growthScore: Number(item.score.toFixed(2)),
      growthPercent: maxScore > 0 ? clamp(Math.round((item.score / maxScore) * 100), 1, 100) : 0,
      recentScore: Number(item.recentScore.toFixed(2)),
      velocityScore: Number(item.velocityScore.toFixed(2)),
      freshnessScore: Number(item.freshnessScore.toFixed(2)),
    });
  });
  return map;
}

// تجمیع تعامل‌ها (support/follow/vote/save) برای یک نوع موجودیت
async function interactionTotals(entityType: "product" | "need" | "campaign"): Promise<InteractionTotals> {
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

// رشد محصول با «امتیاز حرکت» محاسبه می‌شود، نه با درصد ثابت یا شمارنده خام.
// وزن اصلی با تعامل‌های تازه است؛ رأی و حمایت اثر بیشتری دارند، بعد گفت‌وگو، دنبال، ذخیره و واکنش.
// تعامل‌های قدیمی هم فقط به‌صورت سرعتِ نسبی نسبت به عمر محصول اثر می‌گذارند تا محصول‌های قدیمی همیشه بالا نمانند.
const PRODUCT_GROWTH_WEIGHTS = {
  vote: 14,
  support: 10,
  discussion: 8,
  follow: 6,
  save: 4,
  reaction: 3,
  viewVelocity: 0.35,
} as const;

async function productInteractionsSince(since?: Date): Promise<InteractionTotals> {
  const rows = await prisma.entityInteraction.groupBy({
    by: ["slug", "type"],
    where: { entityType: "product", ...(since ? { createdAt: { gte: since } } : {}) },
    _count: { _all: true },
  });
  const totals: InteractionTotals = {
    support: new Map<string, number>(),
    follow: new Map<string, number>(),
    vote: new Map<string, number>(),
    save: new Map<string, number>(),
  };
  for (const row of rows) {
    const target = totals[row.type as keyof InteractionTotals];
    if (target) target.set(row.slug, (target.get(row.slug) ?? 0) + row._count._all);
  }
  return totals;
}

function weightedInteractionScore(totals: InteractionTotals, slug: string) {
  return (
    (totals.vote.get(slug) ?? 0) * PRODUCT_GROWTH_WEIGHTS.vote +
    (totals.support.get(slug) ?? 0) * PRODUCT_GROWTH_WEIGHTS.support +
    (totals.follow.get(slug) ?? 0) * PRODUCT_GROWTH_WEIGHTS.follow +
    (totals.save.get(slug) ?? 0) * PRODUCT_GROWTH_WEIGHTS.save
  );
}

async function productDiscussionTotals(idToSlug: Map<string, string>, since?: Date) {
  const rows = await prisma.discussion.groupBy({
    by: ["productId"],
    where: { productId: { not: null }, ...(since ? { createdAt: { gte: since } } : {}) },
    _count: { _all: true },
  });
  const map = new Map<string, number>();
  for (const row of rows) {
    if (!row.productId) continue;
    const slug = idToSlug.get(row.productId);
    if (slug) map.set(slug, (map.get(slug) ?? 0) + row._count._all);
  }
  return map;
}

async function productReactionTotals(idToSlug: Map<string, string>, since?: Date) {
  const rows = await prisma.reaction.groupBy({
    by: ["productId"],
    where: { ...(since ? { createdAt: { gte: since } } : {}) },
    _count: { _all: true },
  });
  const map = new Map<string, number>();
  for (const row of rows) {
    const slug = idToSlug.get(row.productId);
    if (slug) map.set(slug, (map.get(slug) ?? 0) + row._count._all);
  }
  return map;
}

export async function computeProductGrowth(): Promise<Map<string, ProductGrowthInfo>> {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86_400_000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);

  const products = await prisma.product.findMany({
    where: { status: { in: PUBLIC_REVIEW_STATUSES } },
    select: { id: true, slug: true, viewCount: true, createdAt: true, publishedAt: true },
  });
  if (products.length === 0) return new Map();

  const idToSlug = new Map(products.map((p) => [p.id, p.slug] as const));
  const [allInteractions, interactions30d, interactions7d, allDiscussions, discussions30d, discussions7d, allReactions, reactions30d, reactions7d] = await Promise.all([
    productInteractionsSince(),
    productInteractionsSince(thirtyDaysAgo),
    productInteractionsSince(sevenDaysAgo),
    productDiscussionTotals(idToSlug),
    productDiscussionTotals(idToSlug, thirtyDaysAgo),
    productDiscussionTotals(idToSlug, sevenDaysAgo),
    productReactionTotals(idToSlug),
    productReactionTotals(idToSlug, thirtyDaysAgo),
    productReactionTotals(idToSlug, sevenDaysAgo),
  ]);

  const scored = products.map((p): ProductGrowthScored => {
    const launchDate = p.publishedAt ?? p.createdAt;
    const ageDays = daysBetween(launchDate, now);
    const score7d =
      weightedInteractionScore(interactions7d, p.slug) +
      (discussions7d.get(p.slug) ?? 0) * PRODUCT_GROWTH_WEIGHTS.discussion +
      (reactions7d.get(p.slug) ?? 0) * PRODUCT_GROWTH_WEIGHTS.reaction;
    const score30d =
      weightedInteractionScore(interactions30d, p.slug) +
      (discussions30d.get(p.slug) ?? 0) * PRODUCT_GROWTH_WEIGHTS.discussion +
      (reactions30d.get(p.slug) ?? 0) * PRODUCT_GROWTH_WEIGHTS.reaction;
    const allTimeScore =
      weightedInteractionScore(allInteractions, p.slug) +
      (allDiscussions.get(p.slug) ?? 0) * PRODUCT_GROWTH_WEIGHTS.discussion +
      (allReactions.get(p.slug) ?? 0) * PRODUCT_GROWTH_WEIGHTS.reaction;

    const recentScore = score7d * 1.45 + score30d * 0.65;
    const velocityScore = allTimeScore / Math.sqrt(Math.max(4, ageDays));
    const viewVelocityScore = Math.min(18, ((p.viewCount ?? 0) / Math.max(7, ageDays)) * PRODUCT_GROWTH_WEIGHTS.viewVelocity);
    const freshnessScore = Math.max(0, 14 - Math.log1p(ageDays) * 3);

    return {
      slug: p.slug,
      createdAt: p.createdAt,
      recentScore,
      velocityScore,
      freshnessScore,
      score: recentScore + velocityScore * 0.9 + viewVelocityScore + freshnessScore,
    };
  });

  return rankGrowth(scored);
}

export async function listProductGrowth(): Promise<{ slug: string; growthRank: number; growthScore: number; growthPercent: number }[]> {
  const map = await computeProductGrowth();
  return [...map.entries()]
    .map(([slug, info]) => ({ slug, growthRank: info.growthRank, growthScore: info.growthScore, growthPercent: info.growthPercent }))
    .sort((a, b) => a.growthRank - b.growthRank);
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
