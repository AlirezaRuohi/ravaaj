import { readPublicDiscovery } from "@/lib/cache/public-discovery";
import { PaymentStatus, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { campaignPaymentContributionAmount } from "@/lib/payments/reconciliation";
import { getNeedSignalCountsForSlugs } from "@/lib/data/interactions";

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
      growthPercent: maxScore > 0 && item.score > 0 ? clamp(Math.round((item.score / maxScore) * 100), 1, 100) : 0,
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

async function computeRankingUncached(): Promise<Map<string, RankInfo>> {
  const products = await prisma.product.findMany({
    where: { status: { in: PUBLIC_REVIEW_STATUSES } },
    select: { id: true, slug: true, reactionCount: true, createdAt: true, publishedAt: true },
  });
  if (products.length === 0) return new Map();

  const idToSlug = new Map(products.map((p) => [p.id, p.slug] as const));
  const [it, discussions] = await Promise.all([
    interactionTotals("product"),
    prisma.discussion.groupBy({
      by: ["productId"],
      where: { productId: { not: null }, deletedAt: null, moderationStatus: "published" },
      _count: { _all: true },
    }),
  ]);
  const discussionBy = new Map<string, number>();
  for (const row of discussions) {
    if (!row.productId) continue;
    const slug = idToSlug.get(row.productId);
    if (slug) discussionBy.set(slug, row._count._all);
  }

  const scored = products.map((p) => ({
    slug: p.slug,
    // همان tie-breaker فهرست محبوب: تاریخ انتشار (و در نبود آن، تاریخ ساخت).
    // این باعث می‌شود ترتیب SQL و عدد rank در کارت‌ها دقیقاً یک منطق داشته باشند.
    createdAt: p.publishedAt ?? p.createdAt,
    score:
      (it.vote.get(p.slug) ?? 0) * PRODUCT_WEIGHTS.vote +
      (it.support.get(p.slug) ?? 0) * PRODUCT_WEIGHTS.support +
      (discussionBy.get(p.slug) ?? 0) * PRODUCT_WEIGHTS.discussion +
      (it.follow.get(p.slug) ?? 0) * PRODUCT_WEIGHTS.follow +
      (p.reactionCount ?? 0) * PRODUCT_WEIGHTS.reaction,
  }));
  return rankSorted(scored);
}

// رشد محصول با «امتیاز مومنتوم» محاسبه می‌شود؛ یعنی چیزی که واقعاً در روزهای اخیر حرکت گرفته، نه صرفاً محصولی که از قدیم عدد بزرگ دارد.
// ایدهٔ اصلی: هر تعامل با گذشت زمان کم‌اثر می‌شود، جهش ۷ روز اخیر نسبت به ۳۰ روز اخیر امتیاز اضافه می‌گیرد،
// و بازدیدِ تجمعی فقط یک اثر کمکیِ سقف‌دار دارد چون هنوز تاریخچهٔ روزانهٔ بازدید نداریم.
const PRODUCT_GROWTH_WEIGHTS = {
  support: 18,
  vote: 14,
  discussion: 9,
  follow: 7,
  save: 5,
  reaction: 3,
  viewVelocity: 2,
} as const;

const GROWTH_LOOKBACK_DAYS = 90;
const GROWTH_HALF_LIFE_DAYS = 14;

function eventAgeDays(date: Date, now: Date) {
  return Math.max(0, (now.getTime() - date.getTime()) / 86_400_000);
}

function decayByAge(date: Date, now: Date) {
  return Math.pow(0.5, eventAgeDays(date, now) / GROWTH_HALF_LIFE_DAYS);
}

function addScore(map: Map<string, number>, slug: string, amount: number) {
  map.set(slug, (map.get(slug) ?? 0) + amount);
}

function growthInteractionWeight(type: string) {
  if (type === "support") return PRODUCT_GROWTH_WEIGHTS.support;
  if (type === "vote") return PRODUCT_GROWTH_WEIGHTS.vote;
  if (type === "follow") return PRODUCT_GROWTH_WEIGHTS.follow;
  if (type === "save") return PRODUCT_GROWTH_WEIGHTS.save;
  return 0;
}

function compressedScore(value: number, factor: number) {
  return Math.log1p(Math.max(0, value)) * factor;
}

async function computeProductGrowthUncached(): Promise<Map<string, ProductGrowthInfo>> {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86_400_000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
  const lookbackStart = new Date(now.getTime() - GROWTH_LOOKBACK_DAYS * 86_400_000);

  const products = await prisma.product.findMany({
    where: { status: { in: PUBLIC_REVIEW_STATUSES } },
    select: { id: true, slug: true, viewCount: true, createdAt: true, publishedAt: true },
  });
  if (products.length === 0) return new Map();

  const idToSlug = new Map(products.map((p) => [p.id, p.slug] as const));
  const productIds = products.map((p) => p.id);

  const [interactions, discussions, reactions] = await Promise.all([
    prisma.entityInteraction.findMany({
      where: { entityType: "product", createdAt: { gte: lookbackStart } },
      select: { slug: true, type: true, createdAt: true },
    }),
    prisma.discussion.findMany({
      where: { productId: { in: productIds }, createdAt: { gte: lookbackStart } },
      select: { productId: true, createdAt: true },
    }),
    prisma.reaction.findMany({
      where: { productId: { in: productIds }, createdAt: { gte: lookbackStart } },
      select: { productId: true, createdAt: true },
    }),
  ]);

  const decayedBySlug = new Map<string, number>();
  const score7dBySlug = new Map<string, number>();
  const score30dBySlug = new Map<string, number>();

  const addEvent = (slug: string | undefined, typeWeight: number, createdAt: Date) => {
    if (!slug || typeWeight <= 0) return;
    addScore(decayedBySlug, slug, typeWeight * decayByAge(createdAt, now));
    if (createdAt >= sevenDaysAgo) addScore(score7dBySlug, slug, typeWeight);
    if (createdAt >= thirtyDaysAgo) addScore(score30dBySlug, slug, typeWeight);
  };

  for (const row of interactions) addEvent(row.slug, growthInteractionWeight(row.type), row.createdAt);
  for (const row of discussions) addEvent(row.productId ? idToSlug.get(row.productId) : undefined, PRODUCT_GROWTH_WEIGHTS.discussion, row.createdAt);
  for (const row of reactions) addEvent(idToSlug.get(row.productId), PRODUCT_GROWTH_WEIGHTS.reaction, row.createdAt);

  const scored = products.map((p): ProductGrowthScored => {
    const launchDate = p.publishedAt ?? p.createdAt;
    const ageDays = daysBetween(launchDate, now);
    const score7d = score7dBySlug.get(p.slug) ?? 0;
    const score30d = score30dBySlug.get(p.slug) ?? 0;
    const previous23dScore = Math.max(0, score30d - score7d);
    const expected7dFromPreviousRate = (previous23dScore / 23) * 7;
    const accelerationScore = Math.max(0, score7d - expected7dFromPreviousRate);
    const decayedScore = decayedBySlug.get(p.slug) ?? 0;

    // چون viewCount تاریخچه ندارد، فقط به‌عنوان سیگنال کمکی و سقف‌دار استفاده می‌شود تا رشد واقعی را خراب نکند.
    const averageViewsPerDay = (p.viewCount ?? 0) / Math.max(7, ageDays);
    const viewVelocityScore = Math.min(12, compressedScore(averageViewsPerDay, PRODUCT_GROWTH_WEIGHTS.viewVelocity));
    const freshnessScore = Math.max(0, 10 - Math.log1p(ageDays) * 2.2);

    const recentScore = compressedScore(decayedScore, 26) + compressedScore(score7d, 10);
    const velocityScore = compressedScore(accelerationScore, 18);
    const confidencePenalty = score30d > 0 ? 1 : 0.72;

    return {
      slug: p.slug,
      createdAt: p.createdAt,
      recentScore,
      velocityScore,
      freshnessScore,
      score: (recentScore + velocityScore + viewVelocityScore + freshnessScore) * confidencePenalty,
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
// رتبه‌بندی نیازها باید بر اساس تقاضای واقعی باشد، نه فقط شمارنده خام.
// سیگنال‌های قوی‌تر: پرداخت واقعی و آمادگی پرداخت؛ سپس خواستن، تست، گفت‌وگو، دنبال‌کردن و ذخیره.
const NEED_WEIGHTS = {
  paidAmount: 0.00008,
  willingToPay: 7,
  want: 6,
  tester: 5,
  discussion: 4,
  follow: 2,
  save: 1,
  freshness: 3,
} as const;

function freshnessBonus(createdAt: Date, now = new Date()) {
  const age = daysBetween(createdAt, now);
  return Math.max(0, 18 - Math.log1p(age) * NEED_WEIGHTS.freshness);
}

async function computeNeedRankingUncached(): Promise<Map<string, RankInfo>> {
  const allNeeds = await prisma.need.findMany({
    where: { contentKind: "need", status: { in: PUBLIC_REVIEW_STATUSES } },
    select: {
      id: true,
      slug: true,
      wantsCount: true,
      testersCount: true,
      willingToPayCount: true,
      followerCount: true,
      collectedAmount: true,
      metadata: true,
      createdAt: true,
    },
  });
  const needs = allNeeds.filter((item) => ((item.metadata ?? {}) as Record<string, unknown>).allowPublic !== false);
  if (needs.length === 0) return new Map();

  const idToSlug = new Map(needs.map((n) => [n.id, n.slug] as const));
  const [it, discussions, needSignals] = await Promise.all([
    interactionTotals("need"),
    prisma.discussion.groupBy({ by: ["needId"], where: { needId: { not: null } }, _count: { _all: true } }),
    getNeedSignalCountsForSlugs(needs.map((need) => need.slug)),
  ]);

  const discussionBy = new Map<string, number>();
  for (const row of discussions) {
    if (!row.needId) continue;
    const slug = idToSlug.get(row.needId);
    if (slug) discussionBy.set(slug, row._count._all);
  }

  const scored = needs.map((n) => {
    const signals = needSignals.get(n.slug) ?? { support: 0, follow: 0, tester: 0, willingToPay: 0 };
    // سیگنال‌های تقاضا مستقیماً از Interaction خوانده می‌شوند؛ شمارنده‌های قدیمی یا همزمانی درخواست‌ها رتبه را خراب نمی‌کنند.
    const realDemand =
      signals.support * NEED_WEIGHTS.want +
      signals.tester * NEED_WEIGHTS.tester +
      signals.willingToPay * NEED_WEIGHTS.willingToPay +
      signals.follow * NEED_WEIGHTS.follow;
    const engagement =
      (it.save.get(n.slug) ?? 0) * NEED_WEIGHTS.save +
      (discussionBy.get(n.slug) ?? 0) * NEED_WEIGHTS.discussion;
    // collectedAmount منبع واحد مبلغ موفق است؛ پرداخت‌ها جداگانه دوباره جمع نمی‌شوند.
    const moneySignal = Math.log1p(n.collectedAmount ?? 0) * NEED_WEIGHTS.paidAmount * 100000;
    return { slug: n.slug, createdAt: n.createdAt, score: realDemand + engagement + moneySignal + freshnessBonus(n.createdAt) };
  });
  return rankSorted(scored);
}

export async function getNeedRank(slug: string): Promise<RankInfo | null> {
  return (await computeNeedRanking()).get(slug) ?? null;
}

export async function listRankedNeeds(): Promise<{ slug: string; rank: number; score: number }[]> {
  const map = await computeNeedRanking();
  return [...map.entries()].map(([slug, info]) => ({ slug, rank: info.rank, score: Number(info.score.toFixed(2)) })).sort((a, b) => a.rank - b.rank);
}

// ─── همراهی‌ها (campaign) ───────────────────────────────────
// پیشرفت مالی و تعداد همراهان واقعی محرک اصلی رتبه‌اند.
const CAMPAIGN_WEIGHTS = { support: 4, supporter: 3, follow: 2, save: 1, progress: 0.2 } as const;

async function computeCampaignRankingUncached(): Promise<Map<string, RankInfo>> {
  const campaigns = await prisma.campaign.findMany({
    where: { status: { in: PUBLIC_REVIEW_STATUSES } },
    select: { id: true, slug: true, targetAmount: true, createdAt: true },
  });
  if (campaigns.length === 0) return new Map();

  const [it, payments] = await Promise.all([
    interactionTotals("campaign"),
    prisma.payment.findMany({
      where: { campaignId: { in: campaigns.map((campaign) => campaign.id) }, status: PaymentStatus.success },
      select: { campaignId: true, userId: true, amount: true, id: true, campaignOrder: { select: { rewardShippingCost: true } } },
    }),
  ]);
  const amountByCampaign = new Map<string, number>();
  const usersByCampaign = new Map<string, Set<string>>();
  const guestsByCampaign = new Map<string, number>();
  for (const payment of payments) {
    if (!payment.campaignId) continue;
    amountByCampaign.set(payment.campaignId, (amountByCampaign.get(payment.campaignId) ?? 0) + campaignPaymentContributionAmount(payment));
    if (payment.userId) {
      const users = usersByCampaign.get(payment.campaignId) ?? new Set<string>();
      users.add(payment.userId);
      usersByCampaign.set(payment.campaignId, users);
    } else {
      guestsByCampaign.set(payment.campaignId, (guestsByCampaign.get(payment.campaignId) ?? 0) + 1);
    }
  }
  const scored = campaigns.map((campaign) => {
    const currentAmount = amountByCampaign.get(campaign.id) ?? 0;
    const supporters = (usersByCampaign.get(campaign.id)?.size ?? 0) + (guestsByCampaign.get(campaign.id) ?? 0);
    const progressPct = campaign.targetAmount && campaign.targetAmount > 0 ? Math.min(100, (currentAmount / campaign.targetAmount) * 100) : 0;
    return {
      slug: campaign.slug,
      createdAt: campaign.createdAt,
      score:
        (it.support.get(campaign.slug) ?? 0) * CAMPAIGN_WEIGHTS.support +
        supporters * CAMPAIGN_WEIGHTS.supporter +
        (it.follow.get(campaign.slug) ?? 0) * CAMPAIGN_WEIGHTS.follow +
        (it.save.get(campaign.slug) ?? 0) * CAMPAIGN_WEIGHTS.save +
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


export async function computeRanking(): Promise<Map<string, RankInfo>> {
  const entries = await readPublicDiscovery("product-ranking", "product", async () => [...(await computeRankingUncached()).entries()]);
  return new Map(entries);
}

export async function computeProductGrowth(): Promise<Map<string, ProductGrowthInfo>> {
  const entries = await readPublicDiscovery("product-growth", "product", async () => [...(await computeProductGrowthUncached()).entries()]);
  return new Map(entries);
}

export async function computeNeedRanking(): Promise<Map<string, RankInfo>> {
  const entries = await readPublicDiscovery("need-ranking", "need", async () => [...(await computeNeedRankingUncached()).entries()]);
  return new Map(entries);
}

export async function computeCampaignRanking(): Promise<Map<string, RankInfo>> {
  const entries = await readPublicDiscovery("campaign-ranking", "campaign", async () => [...(await computeCampaignRankingUncached()).entries()]);
  return new Map(entries);
}
