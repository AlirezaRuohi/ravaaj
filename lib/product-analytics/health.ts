import { prisma } from "@/lib/db/prisma";
import { productAnalyticsIngestionEnabled } from "./flags";

export type ProductAnalyticsIngestionStatus =
  | "accepted"
  | "duplicate"
  | "ignored"
  | "rejected"
  | "error";

export type ProductAnalyticsCollectionHealth = {
  state: "healthy" | "degraded" | "unknown";
  reason:
    | "recent_accepted_signals"
    | "ingestion_errors"
    | "ingestion_disabled"
    | "no_recent_accepted_signal";
  errorCount: number;
  observedCount: number;
};

export function classifyProductAnalyticsCollectionHealth(
  totals: Record<string, number>,
  options: { ingestionEnabled?: boolean } = {},
): ProductAnalyticsCollectionHealth {
  const errorCount = Math.max(0, Number(totals.error || 0));
  const observedCount = Object.values(totals).reduce(
    (sum, value) => sum + Math.max(0, Number(value || 0)),
    0,
  );
  const acceptedCount = Math.max(0, Number(totals.accepted || 0));

  if (options.ingestionEnabled === false) {
    return {
      state: "degraded",
      reason: "ingestion_disabled",
      errorCount,
      observedCount,
    };
  }
  if (errorCount > 0) {
    return {
      state: "degraded",
      reason: "ingestion_errors",
      errorCount,
      observedCount,
    };
  }
  // Ignored/rejected/duplicate requests prove the endpoint was reached, not
  // that analytics data was successfully collected.
  if (acceptedCount === 0) {
    return {
      state: "unknown",
      reason: "no_recent_accepted_signal",
      errorCount: 0,
      observedCount,
    };
  }
  return {
    state: "healthy",
    reason: "recent_accepted_signals",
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

function earliestDate(values: Date[]) {
  return values.length
    ? new Date(Math.min(...values.map((value) => value.getTime())))
    : null;
}

function latestDate(values: Date[]) {
  return values.length
    ? new Date(Math.max(...values.map((value) => value.getTime())))
    : null;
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

  const ingestionEnabled = productAnalyticsIngestionEnabled();
  const acceptedSignals = stats
    .filter((row) => row.status === "accepted")
    .map((row) => row.lastSeenAt);
  const errorSignals = stats
    .filter((row) => row.status === "error")
    .map((row) => row.bucketAt);
  const disabledSignals = stats
    .filter((row) => row.status === "ignored" && row.reason === "feature_disabled")
    .map((row) => row.bucketAt);

  const latestAcceptedAt = latestDate(acceptedSignals);
  const unrecoveredErrors = errorSignals.filter(
    (value) => !latestAcceptedAt || value.getTime() > latestAcceptedAt.getTime(),
  );

  const health = classifyProductAnalyticsCollectionHealth(totals, { ingestionEnabled });

  let coverageGapStartedAt: Date | null = null;
  if (!ingestionEnabled) {
    coverageGapStartedAt =
      earliestDate(disabledSignals) ??
      lastEvent?.receivedAt ??
      now;
  } else if (unrecoveredErrors.length > 0) {
    coverageGapStartedAt = earliestDate(unrecoveredErrors);
  } else if (health.state === "unknown" && lastEvent?.receivedAt) {
    // Without an accepted collection signal in the health window we cannot
    // prove continuity after the last stored event. Prefer an explicit
    // incomplete gap over fabricating zero traffic.
    coverageGapStartedAt = lastEvent.receivedAt;
  }

  return {
    window: { from: since.toISOString(), to: now.toISOString() },
    totals,
    ingestionEnabled,
    health,
    coverageGapStartedAt: coverageGapStartedAt?.toISOString() ?? null,
    lastAcceptedSignalAt: latestAcceptedAt?.toISOString() ?? null,
    lastEventReceivedAt: lastEvent?.receivedAt.toISOString() ?? null,
    lastAggregatedAt: lastAggregate?.lastAggregatedAt.toISOString() ?? null,
    buckets: stats.map((row) => ({
      ...row,
      bucketAt: row.bucketAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
    })),
  };
}
