import { Prisma, ReviewStatus } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import {
  getWeeklyDiscoverySettings,
  MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT,
} from "@/lib/data/weekly-discovery-settings";
import { getCurrentWeeklyWindow } from "@/lib/data/weekly-period";
import {
  resolveProductCover,
  type PublicProductMetadata,
} from "@/lib/data/products";
import { isTrustedPersistedMediaUrl } from "@/lib/media/public-url";
import {
  legacyPublicPublisherSummary,
  resolvePublisherIdentities,
  toPublicPublisherSummary,
} from "@/lib/public-profiles/publisher-identity";
import type { PublicPublisherSummary } from "@/lib/public-profiles/publisher-types";

export type WeeklyDiscoveryItem = {
  id: number;
  type: "product" | "idea" | "campaign";
  slug: string;
  href: string;
  title: string;
  creator: string;
  publisher?: PublicPublisherSummary | null;
  description: string;
  // Compatibility name used by the existing client. This is now the number
  // of meaningful weekly engagement signals, not a lifetime "like" counter.
  likes: number;
  views: number;
  comments: number;
  buyIntent: number;
  growth: number;
  score: number;
  emoji: string;
  image: string;
  imageTone: string;
};

export type WeeklyDiscoverySnapshot = {
  items: WeeklyDiscoveryItem[];
  failedSources: WeeklyDiscoverySource[];
  primarySourcesAvailable: number;
  generatedAt: string;
};

type WeeklyDiscoverySource =
  | "analytics"
  | "interactions"
  | "reactions"
  | "discussions"
  | "campaign-orders"
  | "products"
  | "needs"
  | "campaigns";

type CapturedSource<T> = {
  source: WeeklyDiscoverySource;
  data: T;
  available: boolean;
};

type PeriodMetric = {
  current: number;
  previous: number;
};

type EntityMetrics = {
  views: PeriodMetric;
  engagements: PeriodMetric;
  comments: PeriodMetric;
  buyIntent: PeriodMetric;
  amount: PeriodMetric;
};

type EntityType = "product" | "need" | "campaign";

type AnalyticsMetricRow = {
  entityType: string | null;
  entityId: string | null;
  entitySlug: string | null;
  eventType: string;
  currentCount: bigint | number;
  previousCount: bigint | number;
};

type InteractionMetricRow = {
  entityType: string;
  slug: string;
  type: string;
  currentCount: bigint | number;
  previousCount: bigint | number;
};

type ReactionMetricRow = {
  productId: string;
  currentCount: bigint | number;
  previousCount: bigint | number;
};

type DiscussionMetricRow = {
  productId: string | null;
  needId: string | null;
  campaignId: string | null;
  currentCount: bigint | number;
  previousCount: bigint | number;
};

type CampaignOrderMetricRow = {
  campaignId: string;
  currentCount: bigint | number;
  previousCount: bigint | number;
  currentAmount: bigint | number | null;
  previousAmount: bigint | number | null;
};

const WEEKLY_SOURCE_TIMEOUT_MS = 4_000;
const WEEKLY_CACHE_SECONDS = 5 * 60;
const ACTIVE_IDENTIFIER_LIMIT = 100;

const weeklyProductSelect = {
  id: true,
  slug: true,
  title: true,
  tagline: true,
  description: true,
  creatorName: true,
  coverImage: true,
  gallery: true,
  metadata: true,
} as const;

const weeklyNeedSelect = {
  id: true,
  slug: true,
  title: true,
  description: true,
  metadata: true,
} as const;

const weeklyCampaignSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  description: true,
  metadata: true,
} as const;

function zeroMetric(): PeriodMetric {
  return { current: 0, previous: 0 };
}

function zeroEntityMetrics(): EntityMetrics {
  return {
    views: zeroMetric(),
    engagements: zeroMetric(),
    comments: zeroMetric(),
    buyIntent: zeroMetric(),
    amount: zeroMetric(),
  };
}

function toNumber(value: bigint | number | null | undefined) {
  if (typeof value === "bigint") return Number(value);
  return Number.isFinite(value) ? Number(value) : 0;
}

function withSourceTimeout<T>(task: Promise<T>, source: WeeklyDiscoverySource): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error(`Weekly discovery source timed out: ${source}`));
    }, WEEKLY_SOURCE_TIMEOUT_MS);

    task.then(
      (value) => {
        clearTimeout(timeoutId);
        resolve(value);
      },
      (error) => {
        clearTimeout(timeoutId);
        reject(error);
      },
    );
  });
}

async function captureSource<T>(
  source: WeeklyDiscoverySource,
  task: () => Promise<T>,
  fallback: T,
): Promise<CapturedSource<T>> {
  try {
    return {
      source,
      data: await withSourceTimeout(task(), source),
      available: true,
    };
  } catch (error) {
    console.error("Weekly discovery source failed", { source, error });
    return { source, data: fallback, available: false };
  }
}

function metadataCover(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const metadata = value as Record<string, unknown>;
  const candidates = [
    metadata.coverImage,
    metadata.cover,
    metadata.image,
    metadata.imageUrl,
    metadata.thumbnail,
  ];

  for (const candidate of candidates) {
    if (isTrustedPersistedMediaUrl(candidate)) return String(candidate).trim();
  }

  const gallery = metadata.gallery;
  if (!Array.isArray(gallery)) return "";
  for (const item of gallery) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const candidate = record.src ?? record.url;
    if (isTrustedPersistedMediaUrl(candidate)) return String(candidate).trim();
  }
  return "";
}

function metricKey(kind: "id" | "slug", value: string) {
  return `${kind}:${value}`;
}

function getMetrics(map: Map<string, EntityMetrics>, id: string, slug: string) {
  const byId = map.get(metricKey("id", id));
  const bySlug = map.get(metricKey("slug", slug));
  if (!byId && !bySlug) return zeroEntityMetrics();
  if (!byId) return bySlug ?? zeroEntityMetrics();
  if (!bySlug) return byId;

  return {
    views: {
      current: byId.views.current + bySlug.views.current,
      previous: byId.views.previous + bySlug.views.previous,
    },
    engagements: {
      current: byId.engagements.current + bySlug.engagements.current,
      previous: byId.engagements.previous + bySlug.engagements.previous,
    },
    comments: {
      current: byId.comments.current + bySlug.comments.current,
      previous: byId.comments.previous + bySlug.comments.previous,
    },
    buyIntent: {
      current: byId.buyIntent.current + bySlug.buyIntent.current,
      previous: byId.buyIntent.previous + bySlug.buyIntent.previous,
    },
    amount: {
      current: byId.amount.current + bySlug.amount.current,
      previous: byId.amount.previous + bySlug.amount.previous,
    },
  } satisfies EntityMetrics;
}

function mutateMetrics(
  maps: Record<EntityType, Map<string, EntityMetrics>>,
  entityType: EntityType,
  key: string,
  mutate: (metrics: EntityMetrics) => void,
) {
  const map = maps[entityType];
  const metrics = map.get(key) ?? zeroEntityMetrics();
  mutate(metrics);
  map.set(key, metrics);
}

function addPeriod(metric: PeriodMetric, current: number, previous: number) {
  metric.current += current;
  metric.previous += previous;
}

function rawActivityScore(metrics: EntityMetrics, period: "current" | "previous") {
  const views = metrics.views[period];
  const engagements = metrics.engagements[period];
  const comments = metrics.comments[period];
  const buyIntent = metrics.buyIntent[period];
  const amount = metrics.amount[period];

  // Logarithmic view/amount contributions stop raw traffic or campaign price
  // from overwhelming higher-intent user actions. The same semantic weights
  // are applied to all three content types.
  const viewPoints = Math.log1p(Math.max(0, views)) * 4;
  const engagementPoints = Math.max(0, engagements) * 6;
  const commentPoints = Math.max(0, comments) * 8;
  const intentPoints = Math.max(0, buyIntent) * 14;
  const amountPoints = Math.min(20, Math.log1p(Math.max(0, amount) / 100_000) * 4);

  return viewPoints + engagementPoints + commentPoints + intentPoints + amountPoints;
}

function growthPercent(current: number, previous: number) {
  if (current <= 0 && previous <= 0) return 0;
  if (previous <= 0) return 100;
  const value = Math.round(((current - previous) / previous) * 100);
  return Math.max(-99, Math.min(999, value));
}

function typeNormalizedScores<T extends { type: WeeklyDiscoveryItem["type"]; rawScore: number }>(rows: T[]) {
  const result = new Map<T, number>();
  const groups = new Map<WeeklyDiscoveryItem["type"], T[]>();

  for (const row of rows) {
    const group = groups.get(row.type) ?? [];
    group.push(row);
    groups.set(row.type, group);
  }

  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => b.rawScore - a.rawScore);
    sorted.forEach((row, index) => {
      if (row.rawScore <= 0) {
        result.set(row, 0);
        return;
      }
      const absolute = 100 * (1 - Math.exp(-row.rawScore / 80));
      const percentile = sorted.length === 1
        ? 50
        : ((sorted.length - 1 - index) / (sorted.length - 1)) * 100;
      result.set(row, Math.round((absolute * 0.8) + (percentile * 0.2)));
    });
  }

  return result;
}

function topIdentifierValues(scores: Map<string, number>, prefix: "id:" | "slug:") {
  return [...scores.entries()]
    .filter(([key]) => key.startsWith(prefix))
    .sort((a, b) => b[1] - a[1])
    .slice(0, ACTIVE_IDENTIFIER_LIMIT)
    .map(([key]) => key.slice(prefix.length));
}

function registerCandidateScore(
  scores: Record<EntityType, Map<string, number>>,
  entityType: EntityType,
  key: string,
  current: number,
) {
  const map = scores[entityType];
  map.set(key, (map.get(key) ?? 0) + current);
}

async function computeWeeklyDiscoverySnapshot(
  periodKey: string,
  startIso: string,
  asOfIso: string,
  previousStartIso: string,
  previousAsOfIso: string,
): Promise<WeeklyDiscoverySnapshot> {
  void periodKey;
  const startAt = new Date(startIso);
  const asOf = new Date(asOfIso);
  const previousStartAt = new Date(previousStartIso);
  const previousAsOf = new Date(previousAsOfIso);

  const [analytics, interactions, reactions, discussions, campaignOrders] = await Promise.all([
    captureSource(
      "analytics",
      () => prisma.$queryRaw<AnalyticsMetricRow[]>(Prisma.sql`
        SELECT
          "entityType",
          "entityId",
          "entitySlug",
          "eventType",
          COUNT(*) FILTER (WHERE "createdAt" >= ${startAt} AND "createdAt" < ${asOf})::bigint AS "currentCount",
          COUNT(*) FILTER (WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${previousAsOf})::bigint AS "previousCount"
        FROM "analytics_events"
        WHERE "createdAt" >= ${previousStartAt}
          AND "createdAt" < ${asOf}
          AND "eventType" IN ('PRODUCT_VIEW', 'NEED_VIEW', 'CAMPAIGN_VIEW')
          AND "entityType" IN ('product', 'need', 'campaign')
        GROUP BY "entityType", "entityId", "entitySlug", "eventType"
      `),
      [],
    ),
    captureSource(
      "interactions",
      () => prisma.$queryRaw<InteractionMetricRow[]>(Prisma.sql`
        SELECT
          "entityType",
          "slug",
          "type",
          COUNT(*) FILTER (WHERE "createdAt" >= ${startAt} AND "createdAt" < ${asOf})::bigint AS "currentCount",
          COUNT(*) FILTER (WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${previousAsOf})::bigint AS "previousCount"
        FROM "entity_interactions"
        WHERE "createdAt" >= ${previousStartAt}
          AND "createdAt" < ${asOf}
          AND "entityType" IN ('product', 'need', 'campaign')
        GROUP BY "entityType", "slug", "type"
      `),
      [],
    ),
    captureSource(
      "reactions",
      () => prisma.$queryRaw<ReactionMetricRow[]>(Prisma.sql`
        SELECT
          "productId",
          COUNT(*) FILTER (WHERE "createdAt" >= ${startAt} AND "createdAt" < ${asOf})::bigint AS "currentCount",
          COUNT(*) FILTER (WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${previousAsOf})::bigint AS "previousCount"
        FROM "reactions"
        WHERE "createdAt" >= ${previousStartAt}
          AND "createdAt" < ${asOf}
        GROUP BY "productId"
      `),
      [],
    ),
    captureSource(
      "discussions",
      () => prisma.$queryRaw<DiscussionMetricRow[]>(Prisma.sql`
        SELECT
          "productId",
          "needId",
          "campaignId",
          COUNT(*) FILTER (WHERE "createdAt" >= ${startAt} AND "createdAt" < ${asOf})::bigint AS "currentCount",
          COUNT(*) FILTER (WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${previousAsOf})::bigint AS "previousCount"
        FROM "discussions"
        WHERE "createdAt" >= ${previousStartAt}
          AND "createdAt" < ${asOf}
          AND "deletedAt" IS NULL
          AND "moderationStatus" = 'published'
        GROUP BY "productId", "needId", "campaignId"
      `),
      [],
    ),
    captureSource(
      "campaign-orders",
      () => prisma.$queryRaw<CampaignOrderMetricRow[]>(Prisma.sql`
        SELECT
          "campaignId",
          COUNT(*) FILTER (WHERE "createdAt" >= ${startAt} AND "createdAt" < ${asOf})::bigint AS "currentCount",
          COUNT(*) FILTER (WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${previousAsOf})::bigint AS "previousCount",
          COALESCE(SUM("amount") FILTER (WHERE "createdAt" >= ${startAt} AND "createdAt" < ${asOf}), 0)::bigint AS "currentAmount",
          COALESCE(SUM("amount") FILTER (WHERE "createdAt" >= ${previousStartAt} AND "createdAt" < ${previousAsOf}), 0)::bigint AS "previousAmount"
        FROM "campaign_orders"
        WHERE "createdAt" >= ${previousStartAt}
          AND "createdAt" < ${asOf}
        GROUP BY "campaignId"
      `),
      [],
    ),
  ]);

  const maps: Record<EntityType, Map<string, EntityMetrics>> = {
    product: new Map(),
    need: new Map(),
    campaign: new Map(),
  };
  const candidateScores: Record<EntityType, Map<string, number>> = {
    product: new Map(),
    need: new Map(),
    campaign: new Map(),
  };

  for (const row of analytics.data) {
    const entityType = row.entityType as EntityType;
    if (!maps[entityType]) continue;
    const key = row.entityId
      ? metricKey("id", row.entityId)
      : row.entitySlug
        ? metricKey("slug", row.entitySlug)
        : null;
    if (!key) continue;
    const current = toNumber(row.currentCount);
    const previous = toNumber(row.previousCount);
    mutateMetrics(maps, entityType, key, (metrics) => addPeriod(metrics.views, current, previous));
    registerCandidateScore(candidateScores, entityType, key, current);
  }

  for (const row of interactions.data) {
    const entityType = row.entityType as EntityType;
    if (!maps[entityType] || !row.slug) continue;
    const key = metricKey("slug", row.slug);
    const current = toNumber(row.currentCount);
    const previous = toNumber(row.previousCount);
    const type = row.type;

    mutateMetrics(maps, entityType, key, (metrics) => {
      if (entityType === "need" && (type === "tester" || type === "willing_to_pay")) {
        addPeriod(metrics.buyIntent, current, previous);
      } else if (entityType === "product" && type === "support") {
        addPeriod(metrics.buyIntent, current, previous);
      } else if (entityType === "campaign" && type === "support") {
        // A successful campaign order also creates this interaction. Orders are
        // the durable source of truth, so do not double-count it here.
      } else {
        addPeriod(metrics.engagements, current, previous);
      }
    });
    registerCandidateScore(candidateScores, entityType, key, current * 4);
  }

  for (const row of reactions.data) {
    const key = metricKey("id", row.productId);
    const current = toNumber(row.currentCount);
    const previous = toNumber(row.previousCount);
    mutateMetrics(maps, "product", key, (metrics) => addPeriod(metrics.engagements, current, previous));
    registerCandidateScore(candidateScores, "product", key, current * 5);
  }

  for (const row of discussions.data) {
    const current = toNumber(row.currentCount);
    const previous = toNumber(row.previousCount);
    const target: [EntityType, string] | null = row.productId
      ? ["product", metricKey("id", row.productId)]
      : row.needId
        ? ["need", metricKey("id", row.needId)]
        : row.campaignId
          ? ["campaign", metricKey("id", row.campaignId)]
          : null;
    if (!target) continue;
    mutateMetrics(maps, target[0], target[1], (metrics) => addPeriod(metrics.comments, current, previous));
    registerCandidateScore(candidateScores, target[0], target[1], current * 6);
  }

  for (const row of campaignOrders.data) {
    const key = metricKey("id", row.campaignId);
    const current = toNumber(row.currentCount);
    const previous = toNumber(row.previousCount);
    const currentAmount = toNumber(row.currentAmount);
    const previousAmount = toNumber(row.previousAmount);
    mutateMetrics(maps, "campaign", key, (metrics) => {
      addPeriod(metrics.buyIntent, current, previous);
      addPeriod(metrics.amount, currentAmount, previousAmount);
    });
    registerCandidateScore(candidateScores, "campaign", key, current * 10);
  }

  const [products, needs, campaigns] = await Promise.all([
    captureSource(
      "products",
      () => prisma.product.findMany({
        where: {
          status: { in: [ReviewStatus.approved, ReviewStatus.published] },
          OR: [
            { id: { in: topIdentifierValues(candidateScores.product, "id:") } },
            { slug: { in: topIdentifierValues(candidateScores.product, "slug:") } },
          ],
        },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: ACTIVE_IDENTIFIER_LIMIT * 2,
        select: weeklyProductSelect,
      }),
      [],
    ),
    captureSource(
      "needs",
      () => prisma.need.findMany({
        where: {
          status: { in: [ReviewStatus.approved, ReviewStatus.published] },
          OR: [
            { id: { in: topIdentifierValues(candidateScores.need, "id:") } },
            { slug: { in: topIdentifierValues(candidateScores.need, "slug:") } },
          ],
        },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: ACTIVE_IDENTIFIER_LIMIT * 2,
        select: weeklyNeedSelect,
      }),
      [],
    ),
    captureSource(
      "campaigns",
      () => prisma.campaign.findMany({
        where: {
          status: { in: [ReviewStatus.approved, ReviewStatus.published] },
          OR: [
            { id: { in: topIdentifierValues(candidateScores.campaign, "id:") } },
            { slug: { in: topIdentifierValues(candidateScores.campaign, "slug:") } },
          ],
        },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: ACTIVE_IDENTIFIER_LIMIT * 2,
        select: weeklyCampaignSelect,
      }),
      [],
    ),
  ]);

  type Candidate = Omit<WeeklyDiscoveryItem, "id" | "score"> & { rawScore: number };
  const candidates: Candidate[] = [];

  for (const product of products.data) {
    const meta = (product.metadata ?? {}) as PublicProductMetadata;
    const metrics = getMetrics(maps.product, product.id, product.slug);
    const rawScore = rawActivityScore(metrics, "current");
    const previousRawScore = rawActivityScore(metrics, "previous");
    candidates.push({
      type: "product",
      slug: product.slug,
      href: `/products/${product.slug}`,
      title: product.title,
      creator: product.creatorName ?? "سازندهٔ رواج",
      description: product.tagline || product.description?.slice(0, 90) || "محصول رواج",
      likes: metrics.engagements.current,
      views: metrics.views.current,
      comments: metrics.comments.current,
      buyIntent: metrics.buyIntent.current,
      growth: growthPercent(rawScore, previousRawScore),
      rawScore,
      emoji: "📦",
      image: resolveProductCover(product.coverImage, product.gallery, meta),
      imageTone: "from-violet-100 via-fuchsia-50 to-emerald-50",
    });
  }

  for (const need of needs.data) {
    const metrics = getMetrics(maps.need, need.id, need.slug);
    const rawScore = rawActivityScore(metrics, "current");
    const previousRawScore = rawActivityScore(metrics, "previous");
    candidates.push({
      type: "idea",
      slug: need.slug,
      href: `/needs/${need.slug}`,
      title: need.title,
      creator: "جامعهٔ رواج",
      description: need.description?.slice(0, 90) || "نیاز کاربران",
      likes: metrics.engagements.current,
      views: metrics.views.current,
      comments: metrics.comments.current,
      buyIntent: metrics.buyIntent.current,
      growth: growthPercent(rawScore, previousRawScore),
      rawScore,
      emoji: "💡",
      image: metadataCover(need.metadata),
      imageTone: "from-sky-100 via-violet-50 to-fuchsia-50",
    });
  }

  for (const campaign of campaigns.data) {
    const metadata = (campaign.metadata ?? {}) as Record<string, unknown>;
    const metrics = getMetrics(maps.campaign, campaign.id, campaign.slug);
    const rawScore = rawActivityScore(metrics, "current");
    const previousRawScore = rawActivityScore(metrics, "previous");
    candidates.push({
      type: "campaign",
      slug: campaign.slug,
      href: `/hamrahi/${campaign.slug}`,
      title: campaign.title,
      creator: typeof metadata.maker === "string" && metadata.maker.trim()
        ? metadata.maker.trim()
        : "سازندهٔ رواج",
      description: campaign.summary || campaign.description?.slice(0, 90) || "کمپین همراهی",
      likes: metrics.engagements.current,
      views: metrics.views.current,
      comments: metrics.comments.current,
      buyIntent: metrics.buyIntent.current,
      growth: growthPercent(rawScore, previousRawScore),
      rawScore,
      emoji: "🚀",
      image: metadataCover(campaign.metadata),
      imageTone: "from-emerald-100 via-violet-50 to-sky-50",
    });
  }

  const activeCandidates = candidates.filter((candidate) => candidate.rawScore > 0);
  const scoreByCandidate = typeNormalizedScores(activeCandidates);
  const items = activeCandidates
    .map((candidate, index) => ({
      ...candidate,
      id: index + 1,
      score: scoreByCandidate.get(candidate) ?? 0,
    }))
    .map(({ rawScore: _rawScore, ...item }) => item)
    .sort((a, b) =>
      b.score - a.score
      || b.buyIntent - a.buyIntent
      || b.likes - a.likes
      || b.comments - a.comments
      || b.views - a.views
      || a.title.localeCompare(b.title, "fa"),
    )
    .slice(0, MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT);

  const captures = [analytics, interactions, reactions, discussions, campaignOrders, products, needs, campaigns];
  const failedSources = captures
    .filter((capture) => !capture.available)
    .map((capture) => capture.source);
  const primarySourcesAvailable = [products, needs, campaigns]
    .filter((capture) => capture.available)
    .length;

  return {
    items,
    failedSources,
    primarySourcesAvailable,
    generatedAt: new Date().toISOString(),
  };
}

const getCachedWeeklyDiscoverySnapshot = unstable_cache(
  computeWeeklyDiscoverySnapshot,
  ["weekly-discovery-ranking-v2"],
  { revalidate: WEEKLY_CACHE_SECONDS },
);

async function enrichWeeklyPublishers(snapshot: WeeklyDiscoverySnapshot): Promise<WeeklyDiscoverySnapshot> {
  if (!snapshot.items.length) return snapshot;

  const productSlugs = snapshot.items.filter((item) => item.type === "product").map((item) => item.slug);
  const needSlugs = snapshot.items.filter((item) => item.type === "idea").map((item) => item.slug);
  const campaignSlugs = snapshot.items.filter((item) => item.type === "campaign").map((item) => item.slug);

  const [productOwners, needOwners, campaignOwners] = await Promise.all([
    productSlugs.length
      ? prisma.product.findMany({
          where: { slug: { in: productSlugs } },
          select: { slug: true, ownerWorkspaceId: true },
        }).catch((error) => {
          console.error("[weekly-discovery] product publisher ownership unavailable", error);
          return [];
        })
      : Promise.resolve([]),
    needSlugs.length
      ? prisma.need.findMany({
          where: { slug: { in: needSlugs } },
          select: { slug: true, ownerWorkspaceId: true },
        }).catch((error) => {
          console.error("[weekly-discovery] need publisher ownership unavailable", error);
          return [];
        })
      : Promise.resolve([]),
    campaignSlugs.length
      ? prisma.campaign.findMany({
          where: { slug: { in: campaignSlugs } },
          select: { slug: true, ownerWorkspaceId: true },
        }).catch((error) => {
          console.error("[weekly-discovery] campaign publisher ownership unavailable", error);
          return [];
        })
      : Promise.resolve([]),
  ]);

  const ownerByItem = new Map<string, string>();
  for (const row of productOwners) if (row.ownerWorkspaceId) ownerByItem.set(`product:${row.slug}`, row.ownerWorkspaceId);
  for (const row of needOwners) if (row.ownerWorkspaceId) ownerByItem.set(`idea:${row.slug}`, row.ownerWorkspaceId);
  for (const row of campaignOwners) if (row.ownerWorkspaceId) ownerByItem.set(`campaign:${row.slug}`, row.ownerWorkspaceId);

  const workspaceIds = [...new Set(ownerByItem.values())];
  const identities = workspaceIds.length
    ? await resolvePublisherIdentities(workspaceIds).catch((error) => {
        console.error("[weekly-discovery] publisher identity enrichment failed closed", error);
        return new Map();
      })
    : new Map();

  return {
    ...snapshot,
    items: snapshot.items.map((item) => {
      const workspaceId = ownerByItem.get(`${item.type}:${item.slug}`);
      const identity = workspaceId ? identities.get(workspaceId) : null;
      const publisher = identity
        ? toPublicPublisherSummary(identity)
        : legacyPublicPublisherSummary({ displayName: item.creator });
      return {
        ...item,
        creator: publisher.displayName,
        publisher,
      };
    }),
  };
}

export async function dbGetWeeklyDiscoverySnapshot(): Promise<WeeklyDiscoverySnapshot> {
  const window = getCurrentWeeklyWindow();
  const bucketMs = WEEKLY_CACHE_SECONDS * 1000;
  const nowMs = Date.now();
  const asOfMs = Math.min(
    window.endAtExclusive.getTime(),
    Math.max(window.startAt.getTime(), Math.floor(nowMs / bucketMs) * bucketMs),
  );
  const elapsedMs = Math.max(0, asOfMs - window.startAt.getTime());
  const previousAsOfMs = Math.min(
    window.previousEndAtExclusive.getTime(),
    window.previousStartAt.getTime() + elapsedMs,
  );

  const snapshot = await getCachedWeeklyDiscoverySnapshot(
    window.key,
    window.startAt.toISOString(),
    new Date(asOfMs).toISOString(),
    window.previousStartAt.toISOString(),
    new Date(previousAsOfMs).toISOString(),
  );
  // Ranking stays cached, while public identity/Plus is resolved per request so
  // an expired or newly activated badge does not inherit the five-minute rank cache.
  return enrichWeeklyPublishers(snapshot);
}

// Complete weekly candidates are shared by the public page and admin settings.
// They come from the same cached, normalized ranking so the admin preview cannot
// disagree with what users actually see.
export async function dbGetWeeklyDiscoveryCandidates(): Promise<WeeklyDiscoveryItem[]> {
  const snapshot = await dbGetWeeklyDiscoverySnapshot();
  return snapshot.items;
}

export async function dbGetWeeklyDiscovery(): Promise<WeeklyDiscoveryItem[]> {
  const [snapshot, settings] = await Promise.all([
    dbGetWeeklyDiscoverySnapshot(),
    getWeeklyDiscoverySettings(),
  ]);
  return snapshot.items.slice(0, settings.displayLimit);
}
