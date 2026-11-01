import { Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { calculateGrowth } from "./metrics";
import { getProductAnalyticsCollectionSignals } from "./health";
import {
  coverageStateForRange,
  coverageValue,
  getProductAnalyticsCoverageSnapshot,
  type ProductAnalyticsCoverageState,
} from "./coverage";
import {
  addCalendarDays,
  localDateString,
  parseProductAnalyticsRange,
  zonedMidnightToUtc,
  type ProductAnalyticsRange,
} from "./time";

export type { ProductAnalyticsRange } from "./time";
export { parseProductAnalyticsRange as parseAnalyticsRange } from "./time";

const allowedStatuses = new Set(Object.values(ReviewStatus));

export type { ProductAnalyticsCoverageState } from "./coverage";

export function coverageStatus(
  dataStartAt: Date | null,
  from: Date,
  to: Date,
  dataEndAt: Date | null = null,
): ProductAnalyticsCoverageState {
  return coverageStateForRange({
    dataStartAt,
    from,
    to,
    incidents: dataEndAt
      ? [{ startedAt: dataEndAt, endedAt: null, affectsCoverage: true }]
      : [],
  });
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
  qualifyingExposures: bigint;
  clickedQualifiedExposures: bigint;
  outboundSessions: bigint;
  previousViews: bigint;
  activeFollowers: bigint;
  activeSaves: bigint;
  activeSupports: bigint;
  activeVotes: bigint;
  reactionCount: bigint;
  discussionCount: bigint;
  dominantSource: string | null;
  scheduledApprovalAt: string | null;
};

type SummaryRow = {
  validViews: bigint;
  uniqueVisitors: bigint;
  sessions: bigint;
  outboundClicks: bigint;
};

export async function getProductAnalyticsMetadata(
  range: ProductAnalyticsRange,
  now = new Date(),
) {
  const [coverageSnapshot, collectionSignals] = await Promise.all([
    getProductAnalyticsCoverageSnapshot(range),
    getProductAnalyticsCollectionSignals(now),
  ]);

  const qualityReasons: string[] = [];
  if (coverageSnapshot.eventCoverage === "partial") {
    qualityReasons.push("current_event_range_partial");
  }
  if (coverageSnapshot.eventCoverage === "no_data") {
    qualityReasons.push("current_event_range_uncovered");
  }
  if (coverageSnapshot.eventComparisonCoverage === "partial") {
    qualityReasons.push("comparison_event_range_partial");
  }
  if (coverageSnapshot.eventComparisonCoverage === "no_data") {
    qualityReasons.push("comparison_event_range_uncovered");
  }
  if (coverageSnapshot.interactionCoverage === "partial") {
    qualityReasons.push("current_interaction_range_partial");
  }
  if (coverageSnapshot.interactionCoverage === "no_data") {
    qualityReasons.push("current_interaction_range_uncovered");
  }

  const lastAggregatedAt = collectionSignals.lastAggregatedAt
    ? new Date(collectionSignals.lastAggregatedAt)
    : null;
  const aggregationLagMinutes = lastAggregatedAt
    ? Math.max(0, Math.floor((now.getTime() - lastAggregatedAt.getTime()) / 60000))
    : null;

  const serializeIncident = (
    incident: (typeof coverageSnapshot.incidents)[number],
  ) => ({
    id: incident.id,
    scope: incident.scope,
    reason: incident.reason,
    status: incident.status,
    startedAt: incident.startedAt.toISOString(),
    startUpperBoundAt: incident.startUpperBoundAt?.toISOString() ?? null,
    endedAt: incident.endedAt?.toISOString() ?? null,
    startPrecision: incident.startPrecision,
    endPrecision: incident.endPrecision,
    certainty: incident.certainty,
    source: incident.source,
  });

  const bothNoData =
    coverageSnapshot.eventCoverage === "no_data" &&
    coverageSnapshot.interactionCoverage === "no_data";

  return {
    coverageStartAt: coverageSnapshot.eventDataStartAt,
    interactionDataStartAt: coverageSnapshot.interactionDataStartAt,
    eventIncidents: coverageSnapshot.incidents,
    metadata: {
      timezone: range.timezone,
      range: { from: range.from.toISOString(), to: range.to.toISOString() },
      comparisonRange: {
        from: range.previousFrom.toISOString(),
        to: range.previousTo.toISOString(),
      },
      dataStartAt: coverageSnapshot.eventDataStartAt?.toISOString() ?? null,
      interactionDataStartAt:
        coverageSnapshot.interactionDataStartAt?.toISOString() ?? null,
      lastEventReceivedAt: collectionSignals.lastEventReceivedAt,
      lastAggregatedAt: collectionSignals.lastAggregatedAt,
      aggregationLagMinutes,
      coverage: coverageSnapshot.eventCoverage,
      comparisonCoverage: coverageSnapshot.eventComparisonCoverage,
      interactionCoverage: coverageSnapshot.interactionCoverage,
      interactionComparisonCoverage:
        coverageSnapshot.interactionComparisonCoverage,
      coverageIncidents: {
        current: coverageSnapshot.currentIncidents.map(serializeIncident),
        comparison: coverageSnapshot.comparisonIncidents.map(serializeIncident),
      },
      dataQuality: {
        state:
          bothNoData
            ? "no_data"
            : qualityReasons.length > 0
              ? "incomplete"
              : "complete",
        reasons: qualityReasons,
      },
      collectionHealth: collectionSignals.health,
    },
  };
}

const analyticsMetadata = getProductAnalyticsMetadata;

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
  const allowedCoverageFilters = new Set(["insufficient", "partial", "no_data"]);
  const coverageFilter = allowedCoverageFilters.has(input.coverageFilter || "")
    ? input.coverageFilter!
    : "";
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
  const meta = await analyticsMetadata(input.range);
  const eventComparable =
    meta.metadata.coverage === "complete" &&
    meta.metadata.comparisonCoverage === "complete";
  const currentEventComplete = meta.metadata.coverage === "complete";
  const sortMap: Record<string, string> = {
    title: 'p."title"',
    publishedAt: 'p."publishedAt"',
    updatedAt: 'p."updatedAt"',
    views: 'COALESCE(cm."validViews",0)',
    outbound: 'COALESCE(cm."outboundClicks",0)',
    followers: 'COALESCE(ai."activeFollowers",0)',
  };
  const sortExpr = sortMap[input.sort] || sortMap.updatedAt;
  const dir = input.direction === "asc" ? Prisma.raw("ASC") : Prisma.raw("DESC");
  const growthOrder =
    input.sort === "growth"
      ? Prisma.sql`
          CASE
            WHEN ${!eventComparable} THEN NULL
            WHEN p."publishedAt" >= ${input.range.from} AND p."publishedAt" < ${input.range.to} THEN NULL
            WHEN p."publishedAt" > ${input.range.previousFrom} AND p."publishedAt" < ${input.range.from} THEN NULL
            WHEN COALESCE(pm."previousViews",0) = 0 THEN NULL
            WHEN (
              SELECT MIN(growth_coverage."occurredAt")
              FROM "product_analytics_events" growth_coverage
              WHERE growth_coverage."qualityStatus"='accepted'
            ) IS NULL THEN NULL
            WHEN (
              SELECT MIN(growth_coverage."occurredAt")
              FROM "product_analytics_events" growth_coverage
              WHERE growth_coverage."qualityStatus"='accepted'
            ) > ${input.range.previousFrom} THEN NULL
            ELSE (
              (COALESCE(cm."validViews",0) - COALESCE(pm."previousViews",0))::numeric
              / NULLIF(COALESCE(pm."previousViews",0),0)
            )
          END ${dir} NULLS LAST,
          p."id" ASC
        `
      : Prisma.sql`${Prisma.raw(sortExpr)} ${dir}, p."id" ASC`;

  const productWhere = Prisma.sql`
    WHERE (
      ${normalizedQuery} = ''
      OR lower(regexp_replace(translate(COALESCE(p."title", ''), 'يك', 'یک'), '[‌[:space:]]+', ' ', 'g')) ILIKE ${"%" + normalizedQuery + "%"}
      OR lower(p."slug") ILIKE ${"%" + normalizedQuery + "%"}
      OR p."id" = ${q}
    )
      AND p."status"::text <> 'removed'
      AND (${status} = '' OR p."status"::text = ${status})
      AND (${category} = '' OR p."category" = ${category})
      AND (
        ${owner} = ''
        OR w."displayName" ILIKE ${"%" + owner + "%"}
        OR w."slug" ILIKE ${"%" + owner + "%"}
        OR COALESCE(p."creatorName",'') ILIKE ${"%" + owner + "%"}
        OR COALESCE(u."name",'') ILIKE ${"%" + owner + "%"}
        OR COALESCE(u."username",'') ILIKE ${"%" + owner + "%"}
      )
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
        OR (${coverageFilter} = 'partial' AND ${meta.metadata.coverage === "partial"})
        OR (${coverageFilter} = 'no_data' AND ${meta.metadata.coverage === "no_data"})
        OR (
          ${coverageFilter} = 'insufficient'
          AND (
            ${!eventComparable}
            OR (
              p."publishedAt" > ${input.range.previousFrom}
              AND p."publishedAt" < ${input.range.from}
            )
          )
        )
      )
  `;

  const comparisonCoverage = Prisma.sql`
    AND ${eventComparable}
    AND COALESCE(pm."previousViews",0) > 0
    AND (p."publishedAt" IS NULL OR p."publishedAt" <= ${input.range.previousFrom})
  `;
  const metricWhere =
    input.metricFilter === "no_views"
      ? Prisma.sql`AND ${currentEventComplete} AND COALESCE(cm."validViews",0) = 0`
      : input.metricFilter === "no_clicks"
        ? Prisma.sql`AND ${currentEventComplete} AND COALESCE(cm."outboundClicks",0) = 0`
        : input.metricFilter === "growing"
          ? Prisma.sql`${comparisonCoverage} AND COALESCE(cm."validViews",0) > COALESCE(pm."previousViews",0)`
          : input.metricFilter === "declining"
            ? Prisma.sql`${comparisonCoverage} AND COALESCE(cm."validViews",0) < COALESCE(pm."previousViews",0)`
            : Prisma.empty;

  const metricCtes = Prisma.sql`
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
    )
  `;

  const listCtes = Prisma.sql`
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
    ), viewed_sessions AS (
      SELECT DISTINCT "productId", "sessionId"
      FROM "product_analytics_events"
      WHERE "occurredAt" >= ${input.range.from}
        AND "occurredAt" < ${input.range.to}
        AND "qualityStatus"='accepted'
        AND "eventType"='view_product'
        AND "sessionId" IS NOT NULL
    ), outbound_session_counts AS (
      SELECT vs."productId", COUNT(*)::bigint AS "outboundSessions"
      FROM viewed_sessions vs
      WHERE EXISTS (
        SELECT 1
        FROM "product_analytics_events" outbound_event
        WHERE outbound_event."productId"=vs."productId"
          AND outbound_event."sessionId"=vs."sessionId"
          AND outbound_event."eventType"='click_outbound_product'
          AND outbound_event."qualityStatus"='accepted'
          AND outbound_event."occurredAt" >= ${input.range.from}
          AND outbound_event."occurredAt" < ${input.range.to}
      )
      GROUP BY vs."productId"
    ), qualified_exposures AS (
      SELECT DISTINCT "productId", "exposureId"
      FROM "product_analytics_events"
      WHERE "occurredAt" >= ${input.range.from}
        AND "occurredAt" < ${input.range.to}
        AND "qualityStatus"='accepted'
        AND "eventType"='impression_card_product'
        AND "exposureId" IS NOT NULL
    ), clicked_exposures AS (
      SELECT DISTINCT "productId", "exposureId"
      FROM "product_analytics_events"
      WHERE "occurredAt" >= ${input.range.from}
        AND "occurredAt" < ${input.range.to}
        AND "qualityStatus"='accepted'
        AND "eventType"='click_card_product'
        AND "exposureId" IS NOT NULL
    ), card_rates AS (
      SELECT q."productId",
        COUNT(*)::bigint AS "qualifyingExposures",
        COUNT(c."exposureId")::bigint AS "clickedQualifiedExposures"
      FROM qualified_exposures q
      LEFT JOIN clicked_exposures c
        ON c."productId"=q."productId" AND c."exposureId"=q."exposureId"
      GROUP BY q."productId"
    ), source_counts AS (
      SELECT "productId", "acquisitionChannel",
        COUNT(DISTINCT "sessionId")::bigint AS "sourceSessions"
      FROM "product_analytics_events"
      WHERE "occurredAt" >= ${input.range.from}
        AND "occurredAt" < ${input.range.to}
        AND "qualityStatus"='accepted'
        AND "eventType"='view_product'
        AND "sessionId" IS NOT NULL
        AND "acquisitionChannel" IS NOT NULL
      GROUP BY "productId", "acquisitionChannel"
    ), dominant_source AS (
      SELECT DISTINCT ON ("productId")
        "productId", "acquisitionChannel" AS "dominantSource"
      FROM source_counts
      ORDER BY "productId", "sourceSessions" DESC, "acquisitionChannel" ASC
    ), ai AS (
      SELECT "productId",
        COUNT(*) FILTER (WHERE "type"='follow')::bigint AS "activeFollowers",
        COUNT(*) FILTER (WHERE "type"='save')::bigint AS "activeSaves",
        COUNT(*) FILTER (WHERE "type"='support')::bigint AS "activeSupports",
        COUNT(*) FILTER (WHERE "type"='vote')::bigint AS "activeVotes"
      FROM "entity_interactions"
      WHERE "entityType"='product' AND "productId" IS NOT NULL
      GROUP BY "productId"
    ), rc AS (
      SELECT "productId", COUNT(*)::bigint AS "reactionCount"
      FROM "reactions"
      GROUP BY "productId"
    ), dc AS (
      SELECT "productId", COUNT(*)::bigint AS "discussionCount"
      FROM "discussions"
      WHERE "productId" IS NOT NULL AND "deletedAt" IS NULL
      GROUP BY "productId"
    )
  `;

  const [rows, countRow, summaryRows] = await Promise.all([
    prisma.$queryRaw<ListRow[]>(Prisma.sql`
      ${listCtes}
      SELECT p."id", p."slug", p."title", p."coverImage", p."category", p."status"::text AS "status",
        p."publishedAt", p."updatedAt",
        COALESCE(w."displayName", NULLIF(p."creatorName",''), u."name", u."username") AS "ownerName",
        NULLIF(p."metadata"->>'scheduledApprovalAt','') AS "scheduledApprovalAt",
        COALESCE(cm."validViews",0)::bigint AS "validViews",
        COALESCE(cm."uniqueVisitors",0)::bigint AS "uniqueVisitors",
        COALESCE(cm."sessions",0)::bigint AS "sessions",
        COALESCE(cm."outboundClicks",0)::bigint AS "outboundClicks",
        COALESCE(cm."cardImpressions",0)::bigint AS "cardImpressions",
        COALESCE(cm."cardClicks",0)::bigint AS "cardClicks",
        COALESCE(cr."qualifyingExposures",0)::bigint AS "qualifyingExposures",
        COALESCE(cr."clickedQualifiedExposures",0)::bigint AS "clickedQualifiedExposures",
        COALESCE(osc."outboundSessions",0)::bigint AS "outboundSessions",
        COALESCE(pm."previousViews",0)::bigint AS "previousViews",
        COALESCE(ai."activeFollowers",0)::bigint AS "activeFollowers",
        COALESCE(ai."activeSaves",0)::bigint AS "activeSaves",
        COALESCE(ai."activeSupports",0)::bigint AS "activeSupports",
        COALESCE(ai."activeVotes",0)::bigint AS "activeVotes",
        COALESCE(rc."reactionCount",0)::bigint AS "reactionCount",
        COALESCE(dc."discussionCount",0)::bigint AS "discussionCount",
        ds."dominantSource"
      FROM "products" p
      LEFT JOIN "workspaces" w ON w."id"=p."ownerWorkspaceId"
      LEFT JOIN "users" u ON u."id"=p."creatorId"
      LEFT JOIN cm ON cm."productId"=p."id"
      LEFT JOIN pm ON pm."productId"=p."id"
      LEFT JOIN ai ON ai."productId"=p."id"
      LEFT JOIN outbound_session_counts osc ON osc."productId"=p."id"
      LEFT JOIN card_rates cr ON cr."productId"=p."id"
      LEFT JOIN dominant_source ds ON ds."productId"=p."id"
      LEFT JOIN rc ON rc."productId"=p."id"
      LEFT JOIN dc ON dc."productId"=p."id"
      ${productWhere}
      ${metricWhere}
      ORDER BY ${growthOrder}
      LIMIT ${input.pageSize} OFFSET ${offset}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      ${metricCtes}
      SELECT COUNT(*)::bigint AS total
      FROM "products" p
      LEFT JOIN "workspaces" w ON w."id"=p."ownerWorkspaceId"
      LEFT JOIN "users" u ON u."id"=p."creatorId"
      LEFT JOIN cm ON cm."productId"=p."id"
      LEFT JOIN pm ON pm."productId"=p."id"
      ${productWhere}
      ${metricWhere}
    `),
    prisma.$queryRaw<SummaryRow[]>(Prisma.sql`
      ${metricCtes}
      SELECT
        COUNT(*) FILTER (WHERE e."eventType"='view_product')::bigint AS "validViews",
        COUNT(DISTINCT e."anonymousId") FILTER (WHERE e."eventType"='view_product')::bigint AS "uniqueVisitors",
        COUNT(DISTINCT e."sessionId") FILTER (WHERE e."eventType"='view_product')::bigint AS "sessions",
        COUNT(*) FILTER (WHERE e."eventType"='click_outbound_product')::bigint AS "outboundClicks"
      FROM (
        SELECT p."id"
        FROM "products" p
        LEFT JOIN "workspaces" w ON w."id"=p."ownerWorkspaceId"
      LEFT JOIN "users" u ON u."id"=p."creatorId"
        LEFT JOIN cm ON cm."productId"=p."id"
        LEFT JOIN pm ON pm."productId"=p."id"
        ${productWhere}
        ${metricWhere}
      ) filtered
      LEFT JOIN "product_analytics_events" e
        ON e."productId"=filtered."id"
        AND e."occurredAt">=${input.range.from}
        AND e."occurredAt"<${input.range.to}
        AND e."qualityStatus"='accepted'
    `),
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
        scheduledApprovalAt: row.scheduledApprovalAt,
        validViews: current,
        uniqueVisitors: Number(row.uniqueVisitors),
        sessions: Number(row.sessions),
        outboundClicks: Number(row.outboundClicks),
        cardImpressions: Number(row.cardImpressions),
        cardClicks: Number(row.cardClicks),
        cardCtr: Number(row.qualifyingExposures)
          ? Number(row.clickedQualifiedExposures) / Number(row.qualifyingExposures)
          : null,
        sessionOutboundRate: Number(row.sessions)
          ? Number(row.outboundSessions) / Number(row.sessions)
          : null,
        activeFollowers: Number(row.activeFollowers),
        activeSaves: Number(row.activeSaves),
        activeSupports: Number(row.activeSupports),
        activeVotes: Number(row.activeVotes),
        reactionCount: Number(row.reactionCount),
        discussionCount: Number(row.discussionCount),
        dominantSource: row.dominantSource,
        growth: (() => {
          const calculated = calculateGrowth({
            current,
            previous,
            coverageStartAt: meta.coverageStartAt,
            publishedAt: row.publishedAt,
            range: input.range,
          });
          return meta.metadata.coverage === "complete" &&
            meta.metadata.comparisonCoverage === "complete"
            ? calculated
            : { state: "insufficient" as const, delta: calculated.delta, percent: null };
        })(),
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
  const allowedCoverageFilters = new Set(["insufficient", "partial", "no_data"]);
  const coverageFilter = allowedCoverageFilters.has(input.coverageFilter || "")
    ? input.coverageFilter!
    : "";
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
  const limit = Math.min(10_000, Math.max(1, Math.floor(input.limit ?? 10_000)));
  const meta = await analyticsMetadata(input.range);
  const eventComparable =
    meta.metadata.coverage === "complete" &&
    meta.metadata.comparisonCoverage === "complete";
  const currentEventComplete = meta.metadata.coverage === "complete";

  const comparisonCoverage = Prisma.sql`
    AND ${eventComparable}
    AND COALESCE(pm."previousViews",0) > 0
    AND (p."publishedAt" IS NULL OR p."publishedAt" <= ${input.range.previousFrom})
  `;
  const metricWhere =
    input.metricFilter === "no_views"
      ? Prisma.sql`AND ${currentEventComplete} AND COALESCE(cm."validViews",0) = 0`
      : input.metricFilter === "no_clicks"
        ? Prisma.sql`AND ${currentEventComplete} AND COALESCE(cm."outboundClicks",0) = 0`
        : input.metricFilter === "growing"
          ? Prisma.sql`${comparisonCoverage} AND COALESCE(cm."validViews",0) > COALESCE(pm."previousViews",0)`
          : input.metricFilter === "declining"
            ? Prisma.sql`${comparisonCoverage} AND COALESCE(cm."validViews",0) < COALESCE(pm."previousViews",0)`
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
      LEFT JOIN "users" u ON u."id"=p."creatorId"
    LEFT JOIN cm ON cm."productId"=p."id"
    LEFT JOIN pm ON pm."productId"=p."id"
    WHERE (
      ${normalizedQuery} = ''
      OR lower(regexp_replace(translate(COALESCE(p."title", ''), 'يك', 'یک'), '[‌[:space:]]+', ' ', 'g')) ILIKE ${"%" + normalizedQuery + "%"}
      OR lower(p."slug") ILIKE ${"%" + normalizedQuery + "%"}
      OR p."id" = ${q}
    )
      AND p."status"::text <> 'removed'
      AND (${status} = '' OR p."status"::text = ${status})
      AND (${category} = '' OR p."category" = ${category})
      AND (
        ${owner} = ''
        OR w."displayName" ILIKE ${"%" + owner + "%"}
        OR w."slug" ILIKE ${"%" + owner + "%"}
        OR COALESCE(p."creatorName",'') ILIKE ${"%" + owner + "%"}
        OR COALESCE(u."name",'') ILIKE ${"%" + owner + "%"}
        OR COALESCE(u."username",'') ILIKE ${"%" + owner + "%"}
      )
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
        OR (${coverageFilter} = 'partial' AND ${meta.metadata.coverage === "partial"})
        OR (${coverageFilter} = 'no_data' AND ${meta.metadata.coverage === "no_data"})
        OR (
          ${coverageFilter} = 'insufficient'
          AND (
            ${!eventComparable}
            OR (
              p."publishedAt" > ${input.range.previousFrom}
              AND p."publishedAt" < ${input.range.from}
            )
          )
        )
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
  qualifyingExposures: bigint;
  clickedQualifiedExposures: bigint;
  shareIntents: bigint;
  shareCopySuccess: bigint;
  shareNativeSuccess: bigint;
};

type SeriesRow = {
  day: string;
  validViews: bigint;
  outboundClicks: bigint;
};

type InteractionSeriesRow = {
  day: string;
  interactionEvents: bigint;
};

type InteractionSummaryRow = {
  interactionType: string;
  adds: bigint;
  removes: bigint;
  uniqueAddUsers: bigint;
  uniqueRemoveUsers: bigint;
};

type DiscussionSummaryRow = {
  published: bigint;
  pending: bigint;
  deleted: bigint;
};

type DiscussionLikesRow = {
  likes: bigint;
};

export async function getProductAnalyticsSummary(
  productId: string,
  range: ProductAnalyticsRange,
  options: { includeComparison?: boolean } = {},
) {
  const includeComparison = options.includeComparison !== false;
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      ownerWorkspace: { select: { displayName: true } },
      creatorName: true,
      creator: { select: { name: true, username: true } },
      publishedAt: true,
    },
  });
  if (!product) return null;

  const [
    currentRows,
    previous,
    active,
    interactionSummaryRows,
    reactions,
    discussionSummaryRows,
    discussionLikesRows,
    meta,
    seriesRows,
    previousSeriesRows,
    interactionSeriesRows,
    previousInteractionSeriesRows,
  ] = await Promise.all([
    prisma.$queryRaw<ProductSummaryRow[]>(Prisma.sql`
      WITH product_events AS (
        SELECT *
        FROM "product_analytics_events"
        WHERE "productId"=${productId}
          AND "occurredAt">=${range.from}
          AND "occurredAt"<${range.to}
          AND "qualityStatus"='accepted'
      ), viewed_sessions AS (
        SELECT DISTINCT "sessionId"
        FROM product_events
        WHERE "eventType"='view_product' AND "sessionId" IS NOT NULL
      ), qualified_exposures AS (
        SELECT DISTINCT "exposureId"
        FROM product_events
        WHERE "eventType"='impression_card_product' AND "exposureId" IS NOT NULL
      )
      SELECT
        COUNT(*) FILTER (WHERE "eventType"='view_product')::bigint AS "validViews",
        COUNT(DISTINCT "anonymousId") FILTER (WHERE "eventType"='view_product')::bigint AS "uniqueVisitors",
        (SELECT COUNT(*)::bigint FROM viewed_sessions) AS "sessions",
        COUNT(*) FILTER (WHERE "eventType"='click_outbound_product')::bigint AS "outboundClicks",
        (
          SELECT COUNT(*)::bigint
          FROM viewed_sessions viewed
          WHERE EXISTS (
            SELECT 1 FROM product_events outbound_event
            WHERE outbound_event."sessionId"=viewed."sessionId"
              AND outbound_event."eventType"='click_outbound_product'
          )
        ) AS "outboundSessions",
        COUNT(*) FILTER (WHERE "eventType"='impression_card_product')::bigint AS "cardImpressions",
        COUNT(*) FILTER (WHERE "eventType"='click_card_product')::bigint AS "cardClicks",
        COUNT(*) FILTER (WHERE "eventType"='intent_share_product')::bigint AS "shareIntents",
        COUNT(*) FILTER (WHERE "eventType"='success_copy_share_product')::bigint AS "shareCopySuccess",
        COUNT(*) FILTER (WHERE "eventType"='success_native_share_product')::bigint AS "shareNativeSuccess",
        (SELECT COUNT(*)::bigint FROM qualified_exposures) AS "qualifyingExposures",
        (
          SELECT COUNT(*)::bigint
          FROM qualified_exposures qualified
          WHERE EXISTS (
            SELECT 1 FROM product_events clicked
            WHERE clicked."exposureId"=qualified."exposureId"
              AND clicked."eventType"='click_card_product'
          )
        ) AS "clickedQualifiedExposures"
      FROM product_events
    `),
    includeComparison
      ? prisma.productAnalyticsEvent.count({
          where: {
            productId,
            eventType: "view_product",
            occurredAt: { gte: range.previousFrom, lt: range.previousTo },
            qualityStatus: "accepted",
          },
        })
      : Promise.resolve(0),
    prisma.entityInteraction.groupBy({
      by: ["type"],
      where: { productId, entityType: "product" },
      _count: { _all: true },
    }),
    prisma.$queryRaw<InteractionSummaryRow[]>(Prisma.sql`
      SELECT
        "interactionType",
        COUNT(*) FILTER (WHERE "transition" IN ('added','created'))::bigint AS adds,
        COUNT(*) FILTER (WHERE "transition"='removed')::bigint AS removes,
        COUNT(DISTINCT "userId") FILTER (
          WHERE "transition" IN ('added','created')
        )::bigint AS "uniqueAddUsers",
        COUNT(DISTINCT "userId") FILTER (
          WHERE "transition"='removed'
        )::bigint AS "uniqueRemoveUsers"
      FROM "product_interaction_events"
      WHERE "productId"=${productId}
        AND "occurredAt">=${range.from}
        AND "occurredAt"<${range.to}
        AND "transition"<>'unchanged'
      GROUP BY "interactionType"
    `),
    prisma.reaction.groupBy({
      by: ["reactionType"],
      where: { productId },
      _count: { _all: true },
    }),
    prisma.$queryRaw<DiscussionSummaryRow[]>(Prisma.sql`
      SELECT
        COUNT(*) FILTER (
          WHERE "deletedAt" IS NULL AND "moderationStatus"='published'
        )::bigint AS published,
        COUNT(*) FILTER (
          WHERE "deletedAt" IS NULL AND "moderationStatus"<>'published'
        )::bigint AS pending,
        COUNT(*) FILTER (WHERE "deletedAt" IS NOT NULL)::bigint AS deleted
      FROM "discussions"
      WHERE "productId"=${productId}
    `),
    prisma.$queryRaw<DiscussionLikesRow[]>(Prisma.sql`
      SELECT COUNT(*)::bigint AS likes
      FROM "entity_interactions" ei
      INNER JOIN "discussions" d ON d."id"=ei."slug"
      WHERE ei."entityType"='discussion'
        AND ei."type"='like'
        AND d."productId"=${productId}
    `),
    analyticsMetadata(range),
    prisma.$queryRaw<SeriesRow[]>(Prisma.sql`
      SELECT
        to_char(date_trunc('day', ("occurredAt" AT TIME ZONE 'UTC') AT TIME ZONE ${range.timezone}), 'YYYY-MM-DD') AS day,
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
    includeComparison
      ? prisma.$queryRaw<SeriesRow[]>(Prisma.sql`
          SELECT
            to_char(date_trunc('day', ("occurredAt" AT TIME ZONE 'UTC') AT TIME ZONE ${range.timezone}), 'YYYY-MM-DD') AS day,
            COUNT(*) FILTER (WHERE "eventType"='view_product')::bigint AS "validViews",
            COUNT(*) FILTER (WHERE "eventType"='click_outbound_product')::bigint AS "outboundClicks"
          FROM "product_analytics_events"
          WHERE "productId"=${productId}
            AND "occurredAt">=${range.previousFrom}
            AND "occurredAt"<${range.previousTo}
            AND "qualityStatus"='accepted'
          GROUP BY 1
          ORDER BY 1 ASC
        `)
      : Promise.resolve([] as SeriesRow[]),
    prisma.$queryRaw<InteractionSeriesRow[]>(Prisma.sql`
      SELECT
        to_char(date_trunc('day', ("occurredAt" AT TIME ZONE 'UTC') AT TIME ZONE ${range.timezone}), 'YYYY-MM-DD') AS day,
        COUNT(*) FILTER (WHERE "transition"<>'unchanged')::bigint AS "interactionEvents"
      FROM "product_interaction_events"
      WHERE "productId"=${productId}
        AND "occurredAt">=${range.from}
        AND "occurredAt"<${range.to}
      GROUP BY 1
      ORDER BY 1 ASC
    `),
    includeComparison
      ? prisma.$queryRaw<InteractionSeriesRow[]>(Prisma.sql`
          SELECT
            to_char(date_trunc('day', ("occurredAt" AT TIME ZONE 'UTC') AT TIME ZONE ${range.timezone}), 'YYYY-MM-DD') AS day,
            COUNT(*) FILTER (WHERE "transition"<>'unchanged')::bigint AS "interactionEvents"
          FROM "product_interaction_events"
          WHERE "productId"=${productId}
            AND "occurredAt">=${range.previousFrom}
            AND "occurredAt"<${range.previousTo}
          GROUP BY 1
          ORDER BY 1 ASC
        `)
      : Promise.resolve([] as InteractionSeriesRow[]),
  ]);

  const current = currentRows[0];
  const views = Number(current?.validViews || 0);
  const sessions = Number(current?.sessions || 0);
  const outboundClicks = Number(current?.outboundClicks || 0);
  const outboundSessions = Number(current?.outboundSessions || 0);
  const impressions = Number(current?.cardImpressions || 0);
  const cardClicks = Number(current?.cardClicks || 0);
  const activeMap: Record<string, number> = Object.fromEntries(
    active.map((item) => [item.type, Number(item._count._all)]),
  );
  const interactionSummaryMap = Object.fromEntries(
    interactionSummaryRows.map((item) => [
      item.interactionType,
      {
        adds: Number(item.adds),
        removes: Number(item.removes),
        uniqueAddUsers: Number(item.uniqueAddUsers),
        uniqueRemoveUsers: Number(item.uniqueRemoveUsers),
      },
    ]),
  );
  const reactionMap = Object.fromEntries(reactions.map((item) => [item.reactionType, item._count._all]));
  const reactionTotal = Object.values(reactionMap).reduce((sum, value) => sum + Number(value), 0);
  const activeSummary: Record<string, number> = {
    ...activeMap,
    reaction: reactionTotal,
  };
  const discussionSummary = discussionSummaryRows[0] ?? { published: BigInt(0), pending: BigInt(0), deleted: BigInt(0) };
  const discussionLikes = Number(discussionLikesRows[0]?.likes ?? BigInt(0));

  const currentSeriesMap = new Map(
    seriesRows.map((row) => [
      row.day,
      { validViews: Number(row.validViews), outboundClicks: Number(row.outboundClicks) },
    ]),
  );
  const previousSeriesMap = new Map(
    previousSeriesRows.map((row) => [
      row.day,
      { validViews: Number(row.validViews), outboundClicks: Number(row.outboundClicks) },
    ]),
  );
  const currentInteractionMap = new Map(
    interactionSeriesRows.map((row) => [row.day, Number(row.interactionEvents)]),
  );
  const previousInteractionMap = new Map(
    previousInteractionSeriesRows.map((row) => [row.day, Number(row.interactionEvents)]),
  );

  const currentEnd = localDateString(range.to, range.timezone);
  const previousEnd = localDateString(range.previousTo, range.timezone);
  let currentDay = localDateString(range.from, range.timezone);
  let previousDay = localDateString(range.previousFrom, range.timezone);
  const denseSeries: Array<{
    day: string;
    covered: boolean;
    eventCoverage: ProductAnalyticsCoverageState;
    interactionCoverage: ProductAnalyticsCoverageState;
    validViews: number | null;
    outboundClicks: number | null;
    interactionEvents: number | null;
    previous: {
      day: string;
      covered: boolean;
      eventCoverage: ProductAnalyticsCoverageState;
      interactionCoverage: ProductAnalyticsCoverageState;
      validViews: number | null;
      outboundClicks: number | null;
      interactionEvents: number | null;
    };
  }> = [];

  while (currentDay < currentEnd && previousDay < previousEnd) {
    const currentFrom = zonedMidnightToUtc(currentDay, range.timezone);
    const currentTo = zonedMidnightToUtc(addCalendarDays(currentDay, 1), range.timezone);
    const previousFrom = zonedMidnightToUtc(previousDay, range.timezone);
    const previousTo = zonedMidnightToUtc(addCalendarDays(previousDay, 1), range.timezone);

    const currentEventCoverage = coverageStateForRange({
      dataStartAt: meta.coverageStartAt,
      from: currentFrom,
      to: currentTo,
      incidents: meta.eventIncidents,
    });
    const previousEventCoverage = coverageStateForRange({
      dataStartAt: meta.coverageStartAt,
      from: previousFrom,
      to: previousTo,
      incidents: meta.eventIncidents,
    });
    const currentInteractionCoverage = coverageStateForRange({
      dataStartAt: meta.interactionDataStartAt,
      from: currentFrom,
      to: currentTo,
      incidents: [],
    });
    const previousInteractionCoverage = coverageStateForRange({
      dataStartAt: meta.interactionDataStartAt,
      from: previousFrom,
      to: previousTo,
      incidents: [],
    });

    const currentValues = currentSeriesMap.get(currentDay);
    const previousValues = previousSeriesMap.get(previousDay);
    denseSeries.push({
      day: currentDay,
      covered: currentEventCoverage === "complete",
      eventCoverage: currentEventCoverage,
      interactionCoverage: currentInteractionCoverage,
      validViews: coverageValue(
        currentEventCoverage,
        currentValues?.validViews,
        0,
      ),
      outboundClicks: coverageValue(
        currentEventCoverage,
        currentValues?.outboundClicks,
        0,
      ),
      interactionEvents: coverageValue(
        currentInteractionCoverage,
        currentInteractionMap.get(currentDay),
        0,
      ),
      previous: {
        day: previousDay,
        covered: previousEventCoverage === "complete",
        eventCoverage: previousEventCoverage,
        interactionCoverage: previousInteractionCoverage,
        validViews: coverageValue(
          previousEventCoverage,
          previousValues?.validViews,
          0,
        ),
        outboundClicks: coverageValue(
          previousEventCoverage,
          previousValues?.outboundClicks,
          0,
        ),
        interactionEvents: coverageValue(
          previousInteractionCoverage,
          previousInteractionMap.get(previousDay),
          0,
        ),
      },
    });
    currentDay = addCalendarDays(currentDay, 1);
    previousDay = addCalendarDays(previousDay, 1);
  }

  return {
    product: {
      ...product,
      ownerName:
        product.ownerWorkspace?.displayName
        ?? product.creatorName
        ?? product.creator?.name
        ?? product.creator?.username
        ?? null,
    },
    summary: {
      validViews: views,
      uniqueVisitors: Number(current?.uniqueVisitors || 0),
      sessions,
      outboundClicks,
      cardImpressions: impressions,
      cardClicks,
      cardCtr: Number(current?.qualifyingExposures || 0)
        ? Number(current?.clickedQualifiedExposures || 0) / Number(current?.qualifyingExposures || 0)
        : null,
      sessionOutboundRate: sessions ? outboundSessions / sessions : null,
      active: activeSummary,
      interactions: Object.fromEntries(
        ["save", "support", "follow", "vote"].map((type) => {
          const item = interactionSummaryMap[type] ?? {
            adds: 0,
            removes: 0,
            uniqueAddUsers: 0,
            uniqueRemoveUsers: 0,
          };
          return [
            type,
            {
              ...item,
              net: item.adds - item.removes,
              activeCurrent: Number(activeMap[type] || 0),
            },
          ];
        }),
      ),
      shares: {
        intents: Number(current?.shareIntents || 0),
        copySuccess: Number(current?.shareCopySuccess || 0),
        nativeSuccess: Number(current?.shareNativeSuccess || 0),
        successful: Number(current?.shareCopySuccess || 0) + Number(current?.shareNativeSuccess || 0),
      },
      reactions: reactionMap,
      discussions: {
        published: Number(discussionSummary.published),
        pending: Number(discussionSummary.pending),
        deleted: Number(discussionSummary.deleted),
        likes: discussionLikes,
      },
      growth: (() => {
        const calculated = calculateGrowth({
          current: views,
          previous,
          coverageStartAt: meta.coverageStartAt,
          publishedAt: product.publishedAt,
          range,
        });
        return includeComparison &&
          meta.metadata.coverage === "complete" &&
          meta.metadata.comparisonCoverage === "complete"
          ? calculated
          : { state: "insufficient" as const, delta: calculated.delta, percent: null };
      })(),
    },
    series: denseSeries,
    metadata: meta.metadata,
  };
}

// Keep the parser referenced from this module so consumers can continue importing
// from reports.ts while the time contract remains independently testable.
void parseProductAnalyticsRange;
