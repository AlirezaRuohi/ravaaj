import { prisma } from "@/lib/db/prisma";

export type ProductAnalyticsIngestionStatus =
  | "accepted"
  | "duplicate"
  | "ignored"
  | "rejected"
  | "error";
export type ProductAnalyticsCollectionHealth = {
  state: "healthy" | "degraded" | "unknown";
  reason: "recent_signals_ok" | "ingestion_errors" | "no_recent_ingestion_signal";
  errorCount: number;
  observedCount: number;
};

export function classifyProductAnalyticsCollectionHealth(
  totals: Record<string, number>,
): ProductAnalyticsCollectionHealth {
  const errorCount = Math.max(0, Number(totals.error || 0));
  const observedCount = Object.values(totals).reduce(
    (sum, value) => sum + Math.max(0, Number(value || 0)),
    0,
  );

  if (errorCount > 0) {
    return {
      state: "degraded",
      reason: "ingestion_errors",
      errorCount,
      observedCount,
    };
  }
  if (observedCount === 0) {
    return {
      state: "unknown",
      reason: "no_recent_ingestion_signal",
      errorCount: 0,
      observedCount: 0,
    };
  }
  return {
    state: "healthy",
    reason: "recent_signals_ok",
    errorCount: 0,
    observedCount,
  };
}


function fiveMinuteBucket(date: Date) {
  const bucket = new Date(date);
  bucket.setUTCSeconds(0, 0);
  bucket.setUTCMinutes(Math.floor(bucket.getUTCMinutes() / 5) * 5);
  return bucket;
}

export async function recordProductAnalyticsIngestion(
  status: ProductAnalyticsIngestionStatus,
  reason = "none",
  now = new Date(),
) {
  const safeReason = String(reason || "none").slice(0, 80);
  const bucketAt = fiveMinuteBucket(now);
  try {
    await prisma.productAnalyticsIngestionStat.upsert({
      where: {
        bucketAt_status_reason: {
          bucketAt,
          status,
          reason: safeReason,
        },
      },
      create: {
        bucketAt,
        status,
        reason: safeReason,
        count: 1,
        lastSeenAt: now,
      },
      update: {
        count: { increment: 1 },
        lastSeenAt: now,
      },
    });
  } catch (error) {
    console.warn("product_analytics_ingestion_stat_failed", {
      status,
      reason: safeReason,
      error: error instanceof Error ? error.name : "unknown",
    });
  }
}

export async function getProductAnalyticsCollectionSignals(now = new Date()) {
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const [stats, lastEvent, lastAggregate] = await Promise.all([
    prisma.productAnalyticsIngestionStat.findMany({
      where: { bucketAt: { gte: since } },
      orderBy: [{ bucketAt: "desc" }, { status: "asc" }, { reason: "asc" }],
      select: {
        bucketAt: true,
        status: true,
        reason: true,
        count: true,
        lastSeenAt: true,
      },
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

  const totals: Record<string, number> = {};
  for (const row of stats) {
    totals[row.status] = (totals[row.status] ?? 0) + row.count;
  }

  return {
    window: { from: since.toISOString(), to: now.toISOString() },
    totals,
    health: classifyProductAnalyticsCollectionHealth(totals),
    lastEventReceivedAt: lastEvent?.receivedAt.toISOString() ?? null,
    lastAggregatedAt: lastAggregate?.lastAggregatedAt.toISOString() ?? null,
    buckets: stats.map((row) => ({
      ...row,
      bucketAt: row.bucketAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
    })),
  };
}
