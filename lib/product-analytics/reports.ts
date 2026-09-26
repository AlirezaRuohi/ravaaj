import { Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export type ProductAnalyticsRange = { from: Date; to: Date; previousFrom: Date; previousTo: Date; timezone: string };

const allowedStatuses = new Set(Object.values(ReviewStatus));

export function parseAnalyticsRange(search: URLSearchParams): ProductAnalyticsRange {
  const timezone = search.get("timezone") || "Asia/Tehran";
  const to = search.get("to") ? new Date(String(search.get("to"))) : new Date();
  const from = search.get("from") ? new Date(String(search.get("from"))) : new Date(to.getTime() - 30 * 86400000);
  if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from >= to) throw new Error("INVALID_RANGE");
  const duration = to.getTime() - from.getTime();
  if (duration > 180 * 86400000) throw new Error("RANGE_TOO_LARGE");
  return { from, to, previousFrom: new Date(from.getTime() - duration), previousTo: from, timezone };
}

export function coverageStatus(dataStartAt: Date | null, range: ProductAnalyticsRange) {
  if (!dataStartAt) return "no_data";
  if (dataStartAt > range.from) return "partial";
  return "complete";
}

type ListRow = {
  id: string; slug: string; title: string; coverImage: string | null; category: string | null; status: string;
  publishedAt: Date | null; updatedAt: Date; ownerName: string | null;
  validViews: bigint; uniqueVisitors: bigint; sessions: bigint; outboundClicks: bigint; cardImpressions: bigint; cardClicks: bigint;
  previousViews: bigint; activeFollowers: bigint;
};

export async function listProductAnalytics(input: {
  q?: string; status?: string; category?: string; page: number; pageSize: number;
  sort: string; direction: "asc" | "desc"; range: ProductAnalyticsRange;
}) {
  const q = (input.q || "").trim().slice(0, 120);
  const status = allowedStatuses.has(input.status as ReviewStatus) ? input.status! : "";
  const category = (input.category || "").trim().slice(0, 120);
  const offset = (input.page - 1) * input.pageSize;
  const sortMap: Record<string, string> = {
    title: 'p."title"', publishedAt: 'p."publishedAt"', updatedAt: 'p."updatedAt"',
    views: 'COALESCE(cm."validViews",0)', outbound: 'COALESCE(cm."outboundClicks",0)',
    followers: 'COALESCE(ai."activeFollowers",0)',
    growth: '(COALESCE(cm."validViews",0) - COALESCE(pm."previousViews",0))',
  };
  const sortExpr = sortMap[input.sort] || sortMap.updatedAt;
  const dir = input.direction === "asc" ? Prisma.raw("ASC") : Prisma.raw("DESC");
  const where = Prisma.sql`
    WHERE (${q} = '' OR p."title" ILIKE ${"%" + q + "%"} OR p."slug" ILIKE ${"%" + q + "%"} OR p."id" = ${q})
      AND (${status} = '' OR p."status"::text = ${status})
      AND (${category} = '' OR p."category" = ${category})
  `;
  const rows = await prisma.$queryRaw<ListRow[]>(Prisma.sql`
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
      FROM "entity_interactions" WHERE "entityType"='product' AND "productId" IS NOT NULL GROUP BY "productId"
    )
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
    ${where}
    ORDER BY ${Prisma.raw(sortExpr)} ${dir}, p."id" ASC
    LIMIT ${input.pageSize} OFFSET ${offset}
  `);

  const [countRow, dataStart, lastEvent] = await Promise.all([
    prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`SELECT COUNT(*)::bigint AS total FROM "products" p ${where}`),
    prisma.productAnalyticsEvent.findFirst({ orderBy: { occurredAt: "asc" }, select: { occurredAt: true } }),
    prisma.productAnalyticsEvent.findFirst({ orderBy: { receivedAt: "desc" }, select: { receivedAt: true } }),
  ]);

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
        growth: previous === 0 ? (current > 0 ? { state: "new", delta: current, percent: null } : { state: "unchanged", delta: 0, percent: 0 }) : { state: "comparable", delta: current - previous, percent: ((current - previous) / previous) * 100 },
      };
    }),
    totalFiltered: Number(countRow[0]?.total || 0),
    metadata: {
      timezone: input.range.timezone,
      range: { from: input.range.from.toISOString(), to: input.range.to.toISOString() },
      comparisonRange: { from: input.range.previousFrom.toISOString(), to: input.range.previousTo.toISOString() },
      dataStartAt: dataStart?.occurredAt.toISOString() ?? null,
      lastAggregatedAt: lastEvent?.receivedAt.toISOString() ?? null,
      coverage: coverageStatus(dataStart?.occurredAt ?? null, input.range),
    },
  };
}

export async function getProductAnalyticsSummary(productId: string, range: ProductAnalyticsRange) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, slug: true, title: true, status: true, ownerWorkspace: { select: { displayName: true } }, publishedAt: true },
  });
  if (!product) return null;
  const [current, previous, active, reactions, dataStart, lastEvent] = await Promise.all([
    prisma.productAnalyticsEvent.findMany({ where: { productId, occurredAt: { gte: range.from, lt: range.to }, qualityStatus: "accepted" }, select: { eventType: true, anonymousId: true, sessionId: true, occurredAt: true } }),
    prisma.productAnalyticsEvent.count({ where: { productId, eventType: "view_product", occurredAt: { gte: range.previousFrom, lt: range.previousTo }, qualityStatus: "accepted" } }),
    prisma.entityInteraction.groupBy({ by: ["type"], where: { productId, entityType: "product" }, _count: { _all: true } }),
    prisma.reaction.groupBy({ by: ["reactionType"], where: { productId }, _count: { _all: true } }),
    prisma.productAnalyticsEvent.findFirst({ where: { productId }, orderBy: { occurredAt: "asc" }, select: { occurredAt: true } }),
    prisma.productAnalyticsEvent.findFirst({ where: { productId }, orderBy: { receivedAt: "desc" }, select: { receivedAt: true } }),
  ]);
  const views = current.filter((e) => e.eventType === "view_product");
  const outbound = current.filter((e) => e.eventType === "click_outbound_product").length;
  const impressions = current.filter((e) => e.eventType === "impression_card_product").length;
  const cardClicks = current.filter((e) => e.eventType === "click_card_product").length;
  const activeMap = Object.fromEntries(active.map((x) => [x.type, x._count._all]));
  const growth = previous === 0 ? (views.length > 0 ? { state: "new", delta: views.length, percent: null } : { state: "unchanged", delta: 0, percent: 0 }) : { state: "comparable", delta: views.length - previous, percent: ((views.length - previous) / previous) * 100 };
  return {
    product: { ...product, ownerName: product.ownerWorkspace?.displayName ?? null },
    summary: {
      validViews: views.length,
      uniqueVisitors: new Set(views.map((v) => v.anonymousId).filter(Boolean)).size,
      sessions: new Set(views.map((v) => v.sessionId).filter(Boolean)).size,
      outboundClicks: outbound,
      cardImpressions: impressions,
      cardClicks,
      cardCtr: impressions ? cardClicks / impressions : null,
      sessionOutboundRate: new Set(current.filter((e) => e.eventType === "click_outbound_product").map((e) => e.sessionId).filter(Boolean)).size / Math.max(1, new Set(views.map((v) => v.sessionId).filter(Boolean)).size),
      active: activeMap,
      reactions: Object.fromEntries(reactions.map((x) => [x.reactionType, x._count._all])),
      growth,
    },
    metadata: { timezone: range.timezone, range: { from: range.from.toISOString(), to: range.to.toISOString() }, comparisonRange: { from: range.previousFrom.toISOString(), to: range.previousTo.toISOString() }, dataStartAt: dataStart?.occurredAt.toISOString() ?? null, lastAggregatedAt: lastEvent?.receivedAt.toISOString() ?? null, coverage: coverageStatus(dataStart?.occurredAt ?? null, range) },
  };
}
