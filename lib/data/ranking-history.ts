import { Prisma, ReviewStatus } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { getCurrentWeeklyPeriod, getCurrentWeeklyWindow } from "@/lib/data/weekly-period";
import { resolveProductCover, type PublicProductMetadata } from "@/lib/data/products";
import { isTrustedPersistedMediaUrl } from "@/lib/media/public-url";
import type { WeeklyDiscoveryItem } from "@/lib/data/weekly";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ITEMS = 24;
const IDENTIFIER_LIMIT = 100;

export type RankingHistoryWeek = {
  offset: number;
  key: string;
  label: string;
  dateRange: string;
  items: WeeklyDiscoveryItem[];
  degraded: boolean;
};

type Metric = { current: number; previous: number };
type Metrics = {
  views: Metric;
  engagements: Metric;
  comments: Metric;
  buyIntent: Metric;
  amount: Metric;
};
type EntityType = "product" | "need" | "campaign";

type AnalyticsRow = {
  entityType: string | null;
  entityId: string | null;
  entitySlug: string | null;
  currentCount: bigint | number;
  previousCount: bigint | number;
};
type InteractionRow = {
  entityType: string;
  slug: string;
  type: string;
  currentCount: bigint | number;
  previousCount: bigint | number;
};
type ReactionRow = {
  productId: string;
  currentCount: bigint | number;
  previousCount: bigint | number;
};
type DiscussionRow = {
  productId: string | null;
  needId: string | null;
  campaignId: string | null;
  currentCount: bigint | number;
  previousCount: bigint | number;
};
type OrderRow = {
  campaignId: string;
  currentCount: bigint | number;
  previousCount: bigint | number;
  currentAmount: bigint | number | null;
  previousAmount: bigint | number | null;
};

function n(value: bigint | number | null | undefined) {
  return typeof value === "bigint" ? Number(value) : Number(value || 0);
}

function zeroMetric(): Metric {
  return { current: 0, previous: 0 };
}

function zeroMetrics(): Metrics {
  return {
    views: zeroMetric(),
    engagements: zeroMetric(),
    comments: zeroMetric(),
    buyIntent: zeroMetric(),
    amount: zeroMetric(),
  };
}

function add(metric: Metric, current: number, previous: number) {
  metric.current += current;
  metric.previous += previous;
}

function key(kind: "id" | "slug", value: string) {
  return `${kind}:${value}`;
}

function mutate(
  maps: Record<EntityType, Map<string, Metrics>>,
  type: EntityType,
  metricKey: string,
  fn: (metrics: Metrics) => void,
) {
  const metrics = maps[type].get(metricKey) ?? zeroMetrics();
  fn(metrics);
  maps[type].set(metricKey, metrics);
}

function resolveMetrics(map: Map<string, Metrics>, id: string, slug: string) {
  const a = map.get(key("id", id));
  const b = map.get(key("slug", slug));
  if (!a && !b) return zeroMetrics();
  if (!a) return b ?? zeroMetrics();
  if (!b) return a;
  const merged = zeroMetrics();
  for (const field of ["views", "engagements", "comments", "buyIntent", "amount"] as const) {
    merged[field].current = a[field].current + b[field].current;
    merged[field].previous = a[field].previous + b[field].previous;
  }
  return merged;
}

function rawScore(metrics: Metrics, period: "current" | "previous") {
  return (
    Math.log1p(Math.max(0, metrics.views[period])) * 4 +
    Math.max(0, metrics.engagements[period]) * 6 +
    Math.max(0, metrics.comments[period]) * 8 +
    Math.max(0, metrics.buyIntent[period]) * 14 +
    Math.min(20, Math.log1p(Math.max(0, metrics.amount[period]) / 100_000) * 4)
  );
}

function growth(current: number, previous: number) {
  if (current <= 0 && previous <= 0) return 0;
  if (previous <= 0) return 100;
  return Math.max(-99, Math.min(999, Math.round(((current - previous) / previous) * 100)));
}

function metadataCover(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const metadata = value as Record<string, unknown>;
  for (const candidate of [metadata.coverImage, metadata.cover, metadata.image, metadata.imageUrl, metadata.thumbnail]) {
    if (isTrustedPersistedMediaUrl(candidate)) return String(candidate).trim();
  }
  if (Array.isArray(metadata.gallery)) {
    for (const item of metadata.gallery) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const record = item as Record<string, unknown>;
      const candidate = record.src ?? record.url;
      if (isTrustedPersistedMediaUrl(candidate)) return String(candidate).trim();
    }
  }
  return "";
}

function normalize<T extends { type: WeeklyDiscoveryItem["type"]; rawScore: number }>(rows: T[]) {
  const groups = new Map<WeeklyDiscoveryItem["type"], T[]>();
  for (const row of rows) groups.set(row.type, [...(groups.get(row.type) ?? []), row]);
  const scores = new Map<T, number>();
  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => b.rawScore - a.rawScore);
    sorted.forEach((row, index) => {
      if (row.rawScore <= 0) return scores.set(row, 0);
      const absolute = 100 * (1 - Math.exp(-row.rawScore / 80));
      const percentile = sorted.length === 1 ? 50 : ((sorted.length - 1 - index) / (sorted.length - 1)) * 100;
      scores.set(row, Math.round(absolute * 0.8 + percentile * 0.2));
    });
  }
  return scores;
}

async function computeHistoryWeek(
  offset: number,
  periodKey: string,
  startIso: string,
  endIso: string,
  previousStartIso: string,
  previousEndIso: string,
): Promise<RankingHistoryWeek> {
  const periodDate = new Date(Date.now() - offset * 7 * DAY_MS);
  const period = getCurrentWeeklyPeriod(periodDate);

  if (!process.env.DATABASE_URL) {
    return { offset, key: periodKey, label: `هفته ${offset} قبل`, dateRange: period.dateRange, items: [], degraded: true };
  }

  const startAt = new Date(startIso);
  const endAt = new Date(endIso);
  const previousStartAt = new Date(previousStartIso);
  const previousEndAt = new Date(previousEndIso);

  const [analytics, interactions, reactions, discussions, orders] = await Promise.all([
    prisma.$queryRaw<AnalyticsRow[]>(Prisma.sql`
      SELECT "entityType", "entityId", "entitySlug",
        COUNT(*) FILTER (WHERE "createdAt" >= ${startAt} AND "createdAt" < ${endAt})::bigint AS "currentCount",
        COUNT(*) FILTER (WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${previousEndAt})::bigint AS "previousCount"
      FROM "analytics_events"
      WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${endAt}
        AND "eventType" IN ('PRODUCT_VIEW','NEED_VIEW','CAMPAIGN_VIEW')
        AND "entityType" IN ('product','need','campaign')
      GROUP BY "entityType", "entityId", "entitySlug"
    `),
    prisma.$queryRaw<InteractionRow[]>(Prisma.sql`
      SELECT "entityType", "slug", "type",
        COUNT(*) FILTER (WHERE "createdAt" >= ${startAt} AND "createdAt" < ${endAt})::bigint AS "currentCount",
        COUNT(*) FILTER (WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${previousEndAt})::bigint AS "previousCount"
      FROM "entity_interactions"
      WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${endAt}
        AND "entityType" IN ('product','need','campaign')
      GROUP BY "entityType", "slug", "type"
    `),
    prisma.$queryRaw<ReactionRow[]>(Prisma.sql`
      SELECT "productId",
        COUNT(*) FILTER (WHERE "createdAt" >= ${startAt} AND "createdAt" < ${endAt})::bigint AS "currentCount",
        COUNT(*) FILTER (WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${previousEndAt})::bigint AS "previousCount"
      FROM "reactions"
      WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${endAt}
      GROUP BY "productId"
    `),
    prisma.$queryRaw<DiscussionRow[]>(Prisma.sql`
      SELECT "productId", "needId", "campaignId",
        COUNT(*) FILTER (WHERE "createdAt" >= ${startAt} AND "createdAt" < ${endAt})::bigint AS "currentCount",
        COUNT(*) FILTER (WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${previousEndAt})::bigint AS "previousCount"
      FROM "discussions"
      WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${endAt}
        AND "deletedAt" IS NULL AND "moderationStatus" = 'published'
      GROUP BY "productId", "needId", "campaignId"
    `),
    prisma.$queryRaw<OrderRow[]>(Prisma.sql`
      SELECT "campaignId",
        COUNT(*) FILTER (WHERE "createdAt" >= ${startAt} AND "createdAt" < ${endAt})::bigint AS "currentCount",
        COUNT(*) FILTER (WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${previousEndAt})::bigint AS "previousCount",
        COALESCE(SUM("amount") FILTER (WHERE "createdAt" >= ${startAt} AND "createdAt" < ${endAt}),0)::bigint AS "currentAmount",
        COALESCE(SUM("amount") FILTER (WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${previousEndAt}),0)::bigint AS "previousAmount"
      FROM "campaign_orders"
      WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${endAt}
      GROUP BY "campaignId"
    `),
  ]);

  const maps: Record<EntityType, Map<string, Metrics>> = { product: new Map(), need: new Map(), campaign: new Map() };
  const identifiers: Record<EntityType, Set<string>> = { product: new Set(), need: new Set(), campaign: new Set() };

  for (const row of analytics) {
    const type = row.entityType as EntityType;
    if (!maps[type]) continue;
    const metricKey = row.entityId ? key("id", row.entityId) : row.entitySlug ? key("slug", row.entitySlug) : "";
    if (!metricKey) continue;
    identifiers[type].add(metricKey);
    mutate(maps, type, metricKey, (m) => add(m.views, n(row.currentCount), n(row.previousCount)));
  }
  for (const row of interactions) {
    const type = row.entityType as EntityType;
    if (!maps[type] || !row.slug) continue;
    const metricKey = key("slug", row.slug);
    identifiers[type].add(metricKey);
    mutate(maps, type, metricKey, (m) => {
      if ((type === "need" && (row.type === "tester" || row.type === "willing_to_pay")) || (type === "product" && row.type === "support")) {
        add(m.buyIntent, n(row.currentCount), n(row.previousCount));
      } else if (!(type === "campaign" && row.type === "support")) {
        add(m.engagements, n(row.currentCount), n(row.previousCount));
      }
    });
  }
  for (const row of reactions) {
    const metricKey = key("id", row.productId);
    identifiers.product.add(metricKey);
    mutate(maps, "product", metricKey, (m) => add(m.engagements, n(row.currentCount), n(row.previousCount)));
  }
  for (const row of discussions) {
    const target: [EntityType, string] | null = row.productId
      ? ["product", row.productId]
      : row.needId
        ? ["need", row.needId]
        : row.campaignId
          ? ["campaign", row.campaignId]
          : null;
    if (!target) continue;
    const metricKey = key("id", target[1]);
    identifiers[target[0]].add(metricKey);
    mutate(maps, target[0], metricKey, (m) => add(m.comments, n(row.currentCount), n(row.previousCount)));
  }
  for (const row of orders) {
    const metricKey = key("id", row.campaignId);
    identifiers.campaign.add(metricKey);
    mutate(maps, "campaign", metricKey, (m) => {
      add(m.buyIntent, n(row.currentCount), n(row.previousCount));
      add(m.amount, n(row.currentAmount), n(row.previousAmount));
    });
  }

  const ids = (type: EntityType) => [...identifiers[type]].filter((v) => v.startsWith("id:")).map((v) => v.slice(3)).slice(0, IDENTIFIER_LIMIT);
  const slugs = (type: EntityType) => [...identifiers[type]].filter((v) => v.startsWith("slug:")).map((v) => v.slice(5)).slice(0, IDENTIFIER_LIMIT);

  const [products, needs, campaigns] = await Promise.all([
    prisma.product.findMany({
      where: { status: { in: [ReviewStatus.approved, ReviewStatus.published] }, OR: [{ id: { in: ids("product") } }, { slug: { in: slugs("product") } }] },
      select: { id: true, slug: true, title: true, tagline: true, description: true, creatorName: true, coverImage: true, gallery: true, metadata: true },
    }),
    prisma.need.findMany({
      where: { status: { in: [ReviewStatus.approved, ReviewStatus.published] }, OR: [{ id: { in: ids("need") } }, { slug: { in: slugs("need") } }] },
      select: { id: true, slug: true, title: true, description: true, metadata: true },
    }),
    prisma.campaign.findMany({
      where: { status: { in: [ReviewStatus.approved, ReviewStatus.published] }, OR: [{ id: { in: ids("campaign") } }, { slug: { in: slugs("campaign") } }] },
      select: { id: true, slug: true, title: true, summary: true, description: true, metadata: true },
    }),
  ]);

  type Candidate = Omit<WeeklyDiscoveryItem, "id" | "score"> & { rawScore: number };
  const candidates: Candidate[] = [];

  for (const product of products) {
    const metrics = resolveMetrics(maps.product, product.id, product.slug);
    const current = rawScore(metrics, "current");
    const previous = rawScore(metrics, "previous");
    const meta = (product.metadata ?? {}) as PublicProductMetadata;
    candidates.push({
      type: "product", slug: product.slug, href: `/products/${product.slug}`, title: product.title,
      creator: product.creatorName ?? "سازندهٔ رواج", description: product.tagline || product.description?.slice(0, 90) || "محصول رواج",
      likes: metrics.engagements.current, views: metrics.views.current, comments: metrics.comments.current,
      buyIntent: metrics.buyIntent.current, growth: growth(current, previous), rawScore: current, emoji: "📦",
      image: resolveProductCover(product.coverImage, product.gallery, meta), imageTone: "from-violet-100 via-fuchsia-50 to-emerald-50",
    });
  }
  for (const need of needs) {
    const metrics = resolveMetrics(maps.need, need.id, need.slug);
    const current = rawScore(metrics, "current");
    const previous = rawScore(metrics, "previous");
    candidates.push({
      type: "idea", slug: need.slug, href: `/needs/${need.slug}`, title: need.title, creator: "جامعهٔ رواج",
      description: need.description?.slice(0, 90) || "نیاز کاربران", likes: metrics.engagements.current,
      views: metrics.views.current, comments: metrics.comments.current, buyIntent: metrics.buyIntent.current,
      growth: growth(current, previous), rawScore: current, emoji: "💡", image: metadataCover(need.metadata), imageTone: "from-sky-100 via-violet-50 to-fuchsia-50",
    });
  }
  for (const campaign of campaigns) {
    const metrics = resolveMetrics(maps.campaign, campaign.id, campaign.slug);
    const current = rawScore(metrics, "current");
    const previous = rawScore(metrics, "previous");
    const metadata = (campaign.metadata ?? {}) as Record<string, unknown>;
    candidates.push({
      type: "campaign", slug: campaign.slug, href: `/hamrahi/${campaign.slug}`, title: campaign.title,
      creator: typeof metadata.maker === "string" && metadata.maker.trim() ? metadata.maker.trim() : "سازندهٔ رواج",
      description: campaign.summary || campaign.description?.slice(0, 90) || "کمپین همراهی", likes: metrics.engagements.current,
      views: metrics.views.current, comments: metrics.comments.current, buyIntent: metrics.buyIntent.current,
      growth: growth(current, previous), rawScore: current, emoji: "🚀", image: metadataCover(campaign.metadata), imageTone: "from-emerald-100 via-violet-50 to-sky-50",
    });
  }

  const active = candidates.filter((item) => item.rawScore > 0);
  const normalized = normalize(active);
  const items = active
    .map((item, index) => ({ ...item, id: index + 1, score: normalized.get(item) ?? 0 }))
    .map(({ rawScore: _raw, ...item }) => item)
    .sort((a, b) => b.score - a.score || b.buyIntent - a.buyIntent || b.likes - a.likes || b.views - a.views)
    .slice(0, MAX_ITEMS);

  return { offset, key: periodKey, label: `هفته ${offset} قبل`, dateRange: period.dateRange, items, degraded: false };
}

async function computeRankingHistoryFirstActivity() {
  if (!process.env.DATABASE_URL) return null;

  const rows = await prisma.$queryRaw<{ firstAt: Date | null }[]>(Prisma.sql`
    SELECT MIN("moment") AS "firstAt"
    FROM (
      SELECT MIN("createdAt") AS "moment" FROM "analytics_events"
      UNION ALL SELECT MIN("createdAt") FROM "entity_interactions"
      UNION ALL SELECT MIN("createdAt") FROM "reactions"
      UNION ALL SELECT MIN("createdAt") FROM "discussions"
      UNION ALL SELECT MIN("createdAt") FROM "campaign_orders"
    ) AS activity
  `);

  return rows[0]?.firstAt?.toISOString() ?? null;
}

const cachedFirstActivity = unstable_cache(
  computeRankingHistoryFirstActivity,
  ["ranking-history-first-activity-v1"],
  { revalidate: 60 * 60 },
);

export async function getRankingHistoryFirstActivity(): Promise<Date | null> {
  const timestamp = await cachedFirstActivity();
  return timestamp ? new Date(timestamp) : null;
}

const cachedHistoryWeek = unstable_cache(computeHistoryWeek, ["ranking-history-v1"], { revalidate: 24 * 60 * 60 });

export async function getRankingHistoryWeek(offset: number): Promise<RankingHistoryWeek> {
  const safeOffset = Math.max(1, Math.floor(offset));
  const reference = new Date(Date.now() - safeOffset * 7 * DAY_MS);
  const window = getCurrentWeeklyWindow(reference);
  return cachedHistoryWeek(
    safeOffset,
    window.key,
    window.startAt.toISOString(),
    window.endAtExclusive.toISOString(),
    window.previousStartAt.toISOString(),
    window.previousEndAtExclusive.toISOString(),
  );
}

export async function getRankingHistoryWeeks(offset: number, limit: number) {
  const safeOffset = Math.max(1, Math.floor(offset));
  const safeLimit = Math.max(1, Math.min(5, Math.floor(limit)));
  return Promise.all(Array.from({ length: safeLimit }, (_, index) => getRankingHistoryWeek(safeOffset + index)));
}
