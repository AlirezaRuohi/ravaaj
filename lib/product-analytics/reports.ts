import { Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { calculateGrowth } from "./metrics";
import {
  addCalendarDays,
  parseProductAnalyticsRange,
  type ProductAnalyticsRange,
} from "./time";

export type { ProductAnalyticsRange } from "./time";
export { parseProductAnalyticsRange as parseAnalyticsRange } from "./time";

const allowedStatuses = new Set(Object.values(ReviewStatus));

export function coverageStatus(dataStartAt: Date | null, range: ProductAnalyticsRange) {
  if (!dataStartAt) return "no_data";
  if (dataStartAt > range.from) return "partial";
  return "complete";
}

type ListRow = {
  id: string;
  slug: string;
  title: string;
  coverImage: string | null;
  category: string | null;
  status: string;
  publishedAt: Date | null;
  updatedAt: Date;
  ownerName: string | null;
  validViews: bigint;
  uniqueVisitors: bigint;
  sessions: bigint;
  outboundClicks: bigint;
  cardImpressions: bigint;
  cardClicks: bigint;
  previousViews: bigint;
  activeFollowers: bigint;
};

type SummaryRow = {
  validViews: bigint;
  uniqueVisitors: bigint;
  sessions: bigint;
  outboundClicks: bigint;
};

async function analyticsMetadata(range: ProductAnalyticsRange) {
  const [dataStart, lastEvent, lastAggregate] = await Promise.all([
    prisma.productAnalyticsEvent.findFirst({
      orderBy: { occurredAt: "asc" },
      select: { occurredAt: true },
    }),
    prisma.productAnalyticsEvent.findFirst({
      orderBy: { receivedAt: "desc" },
      select: { receivedAt: true },
    }),
    prisma.productAnalyticsDaily.findFirst({
      orderBy: { lastAggregatedAt: "desc" },
      select: { lastAggregatedAt: true },
    }),
  ]);

  return {
    coverageStartAt: dataStart?.occurredAt ?? null,
    metadata: {
      timezone: range.timezone,
      range: { from: range.from.toISOString(), to: range.to.toISOString() },
      comparisonRange: {
        from: range.previousFrom.toISOString(),
        to: range.previousTo.toISOString(),
      },
      dataStartAt: dataStart?.occurredAt.toISOString() ?? null,
      lastEventReceivedAt: lastEvent?.receivedAt.toISOString() ?? null,
      lastAggregatedAt: lastAggregate?.lastAggregatedAt.toISOString() ?? null,
      coverage: coverageStatus(dataStart?.occurredAt ?? null, range),
    },
  };
}

export async function listProductAnalytics(input: {
  q?: string;
  status?: string;
  category?: string;
  owner?: string;
  metricFilter?: string;
  source?: string;
  coverageFilter?: string;
  publishedFrom?: string;
  publishedTo?: string;
  page: number;
  pageSize: number;
  sort: string;
  direction: "asc" | "desc";
  range: ProductAnalyticsRange;
}) {
  const q = (input.q || "").trim().slice(0, 120);
  const status = allowedStatuses.has(input.status as ReviewStatus) ? input.status! : "";
  const category = (input.category || "").trim().slice(0, 120);
  const owner = (input.owner || "").trim().slice(0, 120);
  const normalizedQuery = q
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/‌/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  const allowedSources = new Set(["search", "social", "referral", "campaign", "direct_or_unknown"]);
  const source = allowedSources.has(input.source || "") ? input.source! : "";
  const coverageFilter = input.coverageFilter === "insufficient" ? "insufficient" : "";
  const publishedFromRaw = (input.publishedFrom || "").trim();
  const publishedToRaw = (input.publishedTo || "").trim();
  const publishedFrom = publishedFromRaw
    ? parseProductAnalyticsRange(new URLSearchParams({
        timezone: input.range.timezone,
        from: publishedFromRaw,
        to: addCalendarDays(publishedFromRaw, 1),
      })).from
    : null;
  const publishedTo = publishedToRaw
    ? parseProductAnalyticsRange(new URLSearchParams({
        timezone: input.range.timezone,
        from: publishedToRaw,
        to: addCalendarDays(publishedToRaw, 1),
      })).to
    : null;
  if (publishedFrom && publishedTo && publishedFrom >= publishedTo) {
    throw new Error("INVALID_PUBLISHED_RANGE");
  }
  const offset = (input.page - 1) * input.pageSize;
  const sortMap: Record<string, string> = {
    title: 'p."title"',
    publishedAt: 'p."publishedAt"',
    updatedAt: 'p."updatedAt"',
    views: 'COALESCE(cm."validViews",0)',
    outbound: 'COALESCE(cm."outboundClicks",0)',
    followers: 'COALESCE(ai."activeFollowers",0)',
    growth: '(COALESCE(cm."validViews",0) - COALESCE(pm."previousViews",0))',
  };
  const sortExpr = sortMap[input.sort] || sortMap.updatedAt;
  const dir = input.direction === "asc" ? Prisma.raw("ASC") : Prisma.raw("DESC");

  const productWhere = Prisma.sql`
    WHERE (
      ${normalizedQuery} = ''
      OR lower(regexp_replace(translate(COALESCE(p."title", ''), 'يك', 'یک'), '[‌[:space:]]+', ' ', 'g')) ILIKE ${"%" + normalizedQuery + "%"}
      OR lower(p."slug") ILIKE ${"%" + normalizedQuery + "%"}
      OR p."id" = ${q}
    )
      AND (${status} = '' OR p."status"::text = ${status})
      AND (${category} = '' OR p."category" = ${category})
      AND (${owner} = '' OR w."displayName" ILIKE ${"%" + owner + "%"} OR w."slug" ILIKE ${"%" + owner + "%"})
      AND (${publishedFrom}::timestamp IS NULL OR p."publishedAt" >= ${publishedFrom})
      AND (${publishedTo}::timestamp IS NULL OR p."publishedAt" < ${publishedTo})
      AND (
        ${source} = ''
        OR EXISTS (
          SELECT 1
          FROM "product_analytics_events" source_event
          WHERE source_event."productId" = p."id"
            AND source_event."occurredAt" >= ${input.range.from}
            AND source_event."occurredAt" < ${input.range.to}
            AND source_event."qualityStatus" = 'accepted'
            AND source_event."acquisitionChannel" = ${source}
        )
      )
      AND (
        ${coverageFilter} = ''
        OR (
          SELECT MIN(coverage_event."occurredAt")
          FROM "product_analytics_events" coverage_event
          WHERE coverage_event."qualityStatus" = 'accepted'
        ) IS NULL
        OR (
          SELECT MIN(coverage_event."occurredAt")
          FROM "product_analytics_events" coverage_event
          WHERE coverage_event."qualityStatus" = 'accepted'
        ) > ${input.range.previousFrom}
      )
  `;

  const metricWhere =
    input.metricFilter === "no_views"
      ? Prisma.sql`AND COALESCE(cm."validViews",0) = 0`
      : input.metricFilter === "no_clicks"
        ? Prisma.sql`AND COALESCE(cm."outboundClicks",0) = 0`
        : input.metricFilter === "growing"
          ? Prisma.sql`AND COALESCE(cm."validViews",0) > COALESCE(pm."previousViews",0)`
          : input.metricFilter === "declining"
            ? Prisma.sql`AND COALESCE(cm."validViews",0) < COALESCE(pm."previousViews",0)`
            : Prisma.empty;

  const commonCtes = Prisma.sql`
    WITH cm AS (
      SELECT "productId",
        COUNT(*) FILTER (WHERE "eventType"='view_product')::bigint AS "validViews",
        COUNT(DISTINCT "anonymousId") FILTER (WHERE "eventType"='view_product')::bigint AS "uniqueVisitors",
        COUNT(DISTINCT "sessionId") FILTER (WHERE "eventType"='view_product')::bigint AS "sessions",
        COUNT(*) FILTER (WHERE "eventType"='click_outbound_product')::bigint AS "outboundClicks",
        COUNT(*) FILTER (WHERE "eventType"='impression_card_product')::bigint AS "cardImpressions",
        COUNT(*) FILTER (WHERE "eventType"='click_card_product')::bigint AS "cardClicks"
      FROM "product_analytics_events"
      WHERE "occurredAt" >= ${input.range.from} AND "occurredAt" < ${input.range.to} AND "qualityStatus"='accepted'
      GROUP BY "productId"
    ), pm AS (
      SELECT "productId", COUNT(*) FILTER (WHERE "eventType"='view_product')::bigint AS "previousViews"
      FROM "product_analytics_events"
      WHERE "occurredAt" >= ${input.range.previousFrom} AND "occurredAt" < ${input.range.previousTo} AND "qualityStatus"='accepted'
      GROUP BY "productId"
    ), ai AS (
      SELECT "productId", COUNT(*) FILTER (WHERE "type"='follow')::bigint AS "activeFollowers"
      FROM "entity_interactions"
      WHERE "entityType"='product' AND "productId" IS NOT NULL
      GROUP BY "productId"
    )
  `;

  const [rows, countRow, summaryRows, meta] = await Promise.all([
    prisma.$queryRaw<ListRow[]>(Prisma.sql`
      ${commonCtes}
      SELECT p."id", p."slug", p."title", p."coverImage", p."category", p."status"::text AS "status",
        p."publishedAt", p."updatedAt", w."displayName" AS "ownerName",
        COALESCE(cm."validViews",0)::bigint AS "validViews",
        COALESCE(cm."uniqueVisitors",0)::bigint AS "uniqueVisitors",
        COALESCE(cm."sessions",0)::bigint AS "sessions",
        COALESCE(cm."outboundClicks",0)::bigint AS "outboundClicks",
        COALESCE(cm."cardImpressions",0)::bigint AS "cardImpressions",
        COALESCE(cm."cardClicks",0)::bigint AS "cardClicks",
        COALESCE(pm."previousViews",0)::bigint AS "previousViews",
        COALESCE(ai."activeFollowers",0)::bigint AS "activeFollowers"
      FROM "products" p
      LEFT JOIN "workspaces" w ON w."id"=p."ownerWorkspaceId"
      LEFT JOIN cm ON cm."productId"=p."id"
      LEFT JOIN pm ON pm."productId"=p."id"
      LEFT JOIN ai ON ai."productId"=p."id"
      ${productWhere}
      ${metricWhere}
      ORDER BY ${Prisma.raw(sortExpr)} ${dir}, p."id" ASC
      LIMIT ${input.pageSize} OFFSET ${offset}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      ${commonCtes}
      SELECT COUNT(*)::bigint AS total
      FROM "products" p
      LEFT JOIN "workspaces" w ON w."id"=p."ownerWorkspaceId"
      LEFT JOIN cm ON cm."productId"=p."id"
      LEFT JOIN pm ON pm."productId"=p."id"
      ${productWhere}
      ${metricWhere}
    `),
    prisma.$queryRaw<SummaryRow[]>(Prisma.sql`
      WITH filtered AS (
        SELECT p."id"
        FROM "products" p
        LEFT JOIN "workspaces" w ON w."id"=p."ownerWorkspaceId"
        ${productWhere}
      )
      SELECT
        COUNT(*) FILTER (WHERE e."eventType"='view_product')::bigint AS "validViews",
        COUNT(DISTINCT e."anonymousId") FILTER (WHERE e."eventType"='view_product')::bigint AS "uniqueVisitors",
        COUNT(DISTINCT e."sessionId") FILTER (WHERE e."eventType"='view_product')::bigint AS "sessions",
        COUNT(*) FILTER (WHERE e."eventType"='click_outbound_product')::bigint AS "outboundClicks"
      FROM filtered f
      LEFT JOIN "product_analytics_events" e
        ON e."productId"=f."id"
        AND e."occurredAt">=${input.range.from}
        AND e."occurredAt"<${input.range.to}
        AND e."qualityStatus"='accepted'
    `),
    analyticsMetadata(input.range),
  ]);

  const summary = summaryRows[0];

  return {
    items: rows.map((row) => {
      const current = Number(row.validViews);
      const previous = Number(row.previousViews);
      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        coverImage: row.coverImage,
        category: row.category,
        status: row.status,
        publishedAt: row.publishedAt,
        updatedAt: row.updatedAt,
        ownerName: row.ownerName,
        validViews: current,
        uniqueVisitors: Number(row.uniqueVisitors),
        sessions: Number(row.sessions),
        outboundClicks: Number(row.outboundClicks),
        cardImpressions: Number(row.cardImpressions),
        cardClicks: Number(row.cardClicks),
        activeFollowers: Number(row.activeFollowers),
        growth: calculateGrowth({
          current,
          previous,
          coverageStartAt: meta.coverageStartAt,
          publishedAt: row.publishedAt,
          range: input.range,
        }),
      };
    }),
    totalFiltered: Number(countRow[0]?.total || 0),
    summary: {
      validViews: Number(summary?.validViews || 0),
      uniqueVisitors: Number(summary?.uniqueVisitors || 0),
      sessions: Number(summary?.sessions || 0),
      outboundClicks: Number(summary?.outboundClicks || 0),
    },
    metadata: meta.metadata,
  };
}


export async function resolveProductAnalyticsSelectionIds(input: {
  q?: string;
  status?: string;
  category?: string;
  owner?: string;
  metricFilter?: string;
  source?: string;
  coverageFilter?: string;
  publishedFrom?: string;
  publishedTo?: string;
  range: ProductAnalyticsRange;
  limit?: number;
}) {
  const q = (input.q || "").trim().slice(0, 120);
  const normalizedQuery = q
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/‌/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  const status = allowedStatuses.has(input.status as ReviewStatus) ? input.status! : "";
  const category = (input.category || "").trim().slice(0, 120);
  const owner = (input.owner || "").trim().slice(0, 120);
  const allowedSources = new Set(["search", "social", "referral", "campaign", "direct_or_unknown"]);
  const source = allowedSources.has(input.source || "") ? input.source! : "";
  const coverageFilter = input.coverageFilter === "insufficient" ? "insufficient" : "";
  const publishedFromRaw = (input.publishedFrom || "").trim();
  const publishedToRaw = (input.publishedTo || "").trim();
  const publishedFrom = publishedFromRaw
    ? parseProductAnalyticsRange(new URLSearchParams({
        timezone: input.range.timezone,
        from: publishedFromRaw,
        to: addCalendarDays(publishedFromRaw, 1),
      })).from
    : null;
  const publishedTo = publishedToRaw
    ? parseProductAnalyticsRange(new URLSearchParams({
        timezone: input.range.timezone,
        from: publishedToRaw,
        to: addCalendarDays(publishedToRaw, 1),
      })).to
    : null;
  const limit = Math.min(10_000, Math.max(1, Math.floor(input.limit ?? 10_000)));

  const metricWhere =
    input.metricFilter === "no_views"
      ? Prisma.sql`AND COALESCE(cm."validViews",0) = 0`
      : input.metricFilter === "no_clicks"
        ? Prisma.sql`AND COALESCE(cm."outboundClicks",0) = 0`
        : input.metricFilter === "growing"
          ? Prisma.sql`AND COALESCE(cm."validViews",0) > COALESCE(pm."previousViews",0)`
          : input.metricFilter === "declining"
            ? Prisma.sql`AND COALESCE(cm."validViews",0) < COALESCE(pm."previousViews",0)`
            : Prisma.empty;

  const rows = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    WITH cm AS (
      SELECT "productId",
        COUNT(*) FILTER (WHERE "eventType"='view_product')::bigint AS "validViews",
        COUNT(*) FILTER (WHERE "eventType"='click_outbound_product')::bigint AS "outboundClicks"
      FROM "product_analytics_events"
      WHERE "occurredAt" >= ${input.range.from}
        AND "occurredAt" < ${input.range.to}
        AND "qualityStatus"='accepted'
      GROUP BY "productId"
    ), pm AS (
      SELECT "productId",
        COUNT(*) FILTER (WHERE "eventType"='view_product')::bigint AS "previousViews"
      FROM "product_analytics_events"
      WHERE "occurredAt" >= ${input.range.previousFrom}
        AND "occurredAt" < ${input.range.previousTo}
        AND "qualityStatus"='accepted'
      GROUP BY "productId"
    )
    SELECT p."id"
    FROM "products" p
    LEFT JOIN "workspaces" w ON w."id"=p."ownerWorkspaceId"
    LEFT JOIN cm ON cm."productId"=p."id"
    LEFT JOIN pm ON pm."productId"=p."id"
    WHERE (
      ${normalizedQuery} = ''
      OR lower(regexp_replace(translate(COALESCE(p."title", ''), 'يك', 'یک'), '[‌[:space:]]+', ' ', 'g')) ILIKE ${"%" + normalizedQuery + "%"}
      OR lower(p."slug") ILIKE ${"%" + normalizedQuery + "%"}
      OR p."id" = ${q}
    )
      AND (${status} = '' OR p."status"::text = ${status})
      AND (${category} = '' OR p."category" = ${category})
      AND (${owner} = '' OR w."displayName" ILIKE ${"%" + owner + "%"} OR w."slug" ILIKE ${"%" + owner + "%"})
      AND (${publishedFrom}::timestamp IS NULL OR p."publishedAt" >= ${publishedFrom})
      AND (${publishedTo}::timestamp IS NULL OR p."publishedAt" < ${publishedTo})
      AND (
        ${source} = ''
        OR EXISTS (
          SELECT 1 FROM "product_analytics_events" source_event
          WHERE source_event."productId" = p."id"
            AND source_event."occurredAt" >= ${input.range.from}
            AND source_event."occurredAt" < ${input.range.to}
            AND source_event."qualityStatus" = 'accepted'
            AND source_event."acquisitionChannel" = ${source}
        )
      )
      AND (
        ${coverageFilter} = ''
        OR (
          SELECT MIN(coverage_event."occurredAt")
          FROM "product_analytics_events" coverage_event
          WHERE coverage_event."qualityStatus" = 'accepted'
        ) IS NULL
        OR (
          SELECT MIN(coverage_event."occurredAt")
          FROM "product_analytics_events" coverage_event
          WHERE coverage_event."qualityStatus" = 'accepted'
        ) > ${input.range.previousFrom}
      )
      ${metricWhere}
    ORDER BY p."id" ASC
    LIMIT ${limit + 1}
  `);

  return {
    ids: rows.slice(0, limit).map((row) => row.id),
    truncated: rows.length > limit,
    limit,
  };
}

type ProductSummaryRow = {
  validViews: bigint;
  uniqueVisitors: bigint;
  sessions: bigint;
  outboundClicks: bigint;
  outboundSessions: bigint;
  cardImpressions: bigint;
  cardClicks: bigint;
};

type SeriesRow = {
  day: string;
  validViews: bigint;
  outboundClicks: bigint;
};

export async function getProductAnalyticsSummary(productId: string, range: ProductAnalyticsRange) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      ownerWorkspace: { select: { displayName: true } },
      publishedAt: true,
    },
  });
  if (!product) return null;

  const [currentRows, previous, active, reactions, meta, seriesRows] = await Promise.all([
    prisma.$queryRaw<ProductSummaryRow[]>(Prisma.sql`
      SELECT
        COUNT(*) FILTER (WHERE "eventType"='view_product')::bigint AS "validViews",
        COUNT(DISTINCT "anonymousId") FILTER (WHERE "eventType"='view_product')::bigint AS "uniqueVisitors",
        COUNT(DISTINCT "sessionId") FILTER (WHERE "eventType"='view_product')::bigint AS "sessions",
        COUNT(*) FILTER (WHERE "eventType"='click_outbound_product')::bigint AS "outboundClicks",
        COUNT(DISTINCT "sessionId") FILTER (WHERE "eventType"='click_outbound_product')::bigint AS "outboundSessions",
        COUNT(*) FILTER (WHERE "eventType"='impression_card_product')::bigint AS "cardImpressions",
        COUNT(*) FILTER (WHERE "eventType"='click_card_product')::bigint AS "cardClicks"
      FROM "product_analytics_events"
      WHERE "productId"=${productId}
        AND "occurredAt">=${range.from}
        AND "occurredAt"<${range.to}
        AND "qualityStatus"='accepted'
    `),
    prisma.productAnalyticsEvent.count({
      where: {
        productId,
        eventType: "view_product",
        occurredAt: { gte: range.previousFrom, lt: range.previousTo },
        qualityStatus: "accepted",
      },
    }),
    prisma.entityInteraction.groupBy({
      by: ["type"],
      where: { productId, entityType: "product" },
      _count: { _all: true },
    }),
    prisma.reaction.groupBy({
      by: ["reactionType"],
      where: { productId },
      _count: { _all: true },
    }),
    analyticsMetadata(range),
    prisma.$queryRaw<SeriesRow[]>(Prisma.sql`
      SELECT
        to_char(date_trunc('day', "occurredAt" AT TIME ZONE ${range.timezone}), 'YYYY-MM-DD') AS day,
        COUNT(*) FILTER (WHERE "eventType"='view_product')::bigint AS "validViews",
        COUNT(*) FILTER (WHERE "eventType"='click_outbound_product')::bigint AS "outboundClicks"
      FROM "product_analytics_events"
      WHERE "productId"=${productId}
        AND "occurredAt">=${range.from}
        AND "occurredAt"<${range.to}
        AND "qualityStatus"='accepted'
      GROUP BY 1
      ORDER BY 1 ASC
    `),
  ]);

  const current = currentRows[0];
  const views = Number(current?.validViews || 0);
  const sessions = Number(current?.sessions || 0);
  const outboundClicks = Number(current?.outboundClicks || 0);
  const outboundSessions = Number(current?.outboundSessions || 0);
  const impressions = Number(current?.cardImpressions || 0);
  const cardClicks = Number(current?.cardClicks || 0);
  const activeMap = Object.fromEntries(active.map((item) => [item.type, item._count._all]));

  return {
    product: {
      ...product,
      ownerName: product.ownerWorkspace?.displayName ?? null,
    },
    summary: {
      validViews: views,
      uniqueVisitors: Number(current?.uniqueVisitors || 0),
      sessions,
      outboundClicks,
      cardImpressions: impressions,
      cardClicks,
      cardCtr: impressions ? cardClicks / impressions : null,
      sessionOutboundRate: sessions ? outboundSessions / sessions : null,
      active: activeMap,
      reactions: Object.fromEntries(reactions.map((item) => [item.reactionType, item._count._all])),
      growth: calculateGrowth({
        current: views,
        previous,
        coverageStartAt: meta.coverageStartAt,
        publishedAt: product.publishedAt,
        range,
      }),
    },
    series: seriesRows.map((row) => ({
      day: row.day,
      validViews: Number(row.validViews),
      outboundClicks: Number(row.outboundClicks),
    })),
    metadata: meta.metadata,
  };
}

// Keep the parser referenced from this module so consumers can continue importing
// from reports.ts while the time contract remains independently testable.
void parseProductAnalyticsRange;
