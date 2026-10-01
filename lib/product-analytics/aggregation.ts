import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  addCalendarDays,
  localDateString,
  zonedMidnightToUtc,
  type ProductAnalyticsTimezone,
} from "./time";

const TIMEZONE: ProductAnalyticsTimezone = "Asia/Tehran";
const SCHEMA_VERSION = 1;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

type AggregateRow = {
  productId: string;
  validViews: bigint;
  sessions: bigint;
  outboundClicks: bigint;
  cardImpressions: bigint;
  cardClicks: bigint;
  interactionAdds: bigint;
  interactionRemoves: bigint;
};

function safeCount(value: bigint) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 0) {
    throw new Error("PRODUCT_ANALYTICS_AGGREGATE_OVERFLOW");
  }
  return number;
}

async function firstAnalyticsLocalDate() {
  const [event, interaction] = await Promise.all([
    prisma.productAnalyticsEvent.findFirst({ orderBy: { occurredAt: "asc" }, select: { occurredAt: true } }),
    prisma.productInteractionEvent.findFirst({ orderBy: { occurredAt: "asc" }, select: { occurredAt: true } }),
  ]);
  const first = [event?.occurredAt, interaction?.occurredAt]
    .filter((value): value is Date => Boolean(value))
    .sort((a, b) => a.getTime() - b.getTime())[0];
  return first ? localDateString(first, TIMEZONE) : null;
}

export async function rebuildProductAnalyticsDailyBucket(reportDate: string, aggregatedAt = new Date()) {
  if (!DATE_ONLY.test(reportDate)) throw new Error("INVALID_ANALYTICS_AGGREGATION_DATE");
  const from = zonedMidnightToUtc(reportDate, TIMEZONE);
  const to = zonedMidnightToUtc(addCalendarDays(reportDate, 1), TIMEZONE);
  const rows = await prisma.$queryRaw<AggregateRow[]>(Prisma.sql`
    WITH event_counts AS (
      SELECT "productId",
        COUNT(*) FILTER (WHERE "eventType" = 'view_product')::bigint AS "validViews",
        COUNT(DISTINCT "sessionId") FILTER (WHERE "eventType" = 'view_product')::bigint AS "sessions",
        COUNT(*) FILTER (WHERE "eventType" = 'click_outbound_product')::bigint AS "outboundClicks",
        COUNT(*) FILTER (WHERE "eventType" = 'impression_card_product')::bigint AS "cardImpressions",
        COUNT(*) FILTER (WHERE "eventType" = 'click_card_product')::bigint AS "cardClicks"
      FROM "product_analytics_events"
      WHERE "occurredAt" >= ${from} AND "occurredAt" < ${to} AND "qualityStatus" = 'accepted'
      GROUP BY "productId"
    ), interaction_counts AS (
      SELECT "productId",
        COUNT(*) FILTER (WHERE "transition" IN ('added', 'created'))::bigint AS "interactionAdds",
        COUNT(*) FILTER (WHERE "transition" = 'removed')::bigint AS "interactionRemoves"
      FROM "product_interaction_events"
      WHERE "occurredAt" >= ${from} AND "occurredAt" < ${to}
      GROUP BY "productId"
    )
    SELECT COALESCE(e."productId", i."productId") AS "productId",
      COALESCE(e."validViews", 0)::bigint AS "validViews",
      COALESCE(e."sessions", 0)::bigint AS "sessions",
      COALESCE(e."outboundClicks", 0)::bigint AS "outboundClicks",
      COALESCE(e."cardImpressions", 0)::bigint AS "cardImpressions",
      COALESCE(e."cardClicks", 0)::bigint AS "cardClicks",
      COALESCE(i."interactionAdds", 0)::bigint AS "interactionAdds",
      COALESCE(i."interactionRemoves", 0)::bigint AS "interactionRemoves"
    FROM event_counts e
    FULL OUTER JOIN interaction_counts i ON i."productId" = e."productId"
  `);

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw<Array<{ locked: number }>>(Prisma.sql`
      SELECT 1::int AS "locked"
      FROM pg_advisory_xact_lock(hashtext(${`product-analytics-daily:${reportDate}:${SCHEMA_VERSION}`}))
    `);
    await tx.productAnalyticsDaily.deleteMany({ where: { reportDate: from, schemaVersion: SCHEMA_VERSION } });
    if (!rows.length) return;
    await tx.productAnalyticsDaily.createMany({
      data: rows.map((row) => ({
        productId: row.productId, reportDate: from, schemaVersion: SCHEMA_VERSION,
        validViews: safeCount(row.validViews), sessions: safeCount(row.sessions),
        outboundClicks: safeCount(row.outboundClicks), cardImpressions: safeCount(row.cardImpressions),
        cardClicks: safeCount(row.cardClicks), interactionAdds: safeCount(row.interactionAdds),
        interactionRemoves: safeCount(row.interactionRemoves), lastAggregatedAt: aggregatedAt,
      })),
    });
  });
  return { reportDate, products: rows.length, lastAggregatedAt: aggregatedAt.toISOString() };
}

export async function runProductAnalyticsAggregation(
  now = new Date(),
  options: { cursor?: string | null; maxDays?: number; deadlineAt?: number } = {},
) {
  const latestCompleteDate = addCalendarDays(localDateString(now, TIMEZONE), -1);
  const earliest = await firstAnalyticsLocalDate();
  let cursor =
    options.cursor && DATE_ONLY.test(options.cursor)
      ? options.cursor
      : earliest ?? latestCompleteDate;
  const maxDays = Math.max(1, Math.min(31, Math.floor(options.maxDays ?? 7)));
  const deadlineAt = options.deadlineAt ?? Number.POSITIVE_INFINITY;

  if (cursor > latestCompleteDate) {
    return {
      processedDays: 0,
      products: 0,
      complete: true,
      latestCompleteDate,
      checkpoint: { cursor },
    };
  }

  let processedDays = 0;
  let products = 0;
  while (
    processedDays < maxDays &&
    cursor <= latestCompleteDate &&
    Date.now() < deadlineAt - 500
  ) {
    const result = await rebuildProductAnalyticsDailyBucket(cursor, now);
    products += result.products;
    processedDays += 1;
    cursor = addCalendarDays(cursor, 1);
  }

  const complete = cursor > latestCompleteDate;
  return {
    processedDays,
    products,
    complete,
    latestCompleteDate,
    checkpoint: { cursor },
  };
}
