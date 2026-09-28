import { prisma } from "@/lib/db/prisma";
import { productAnalyticsIngestionEnabled } from "./flags";
import {
  applyProductAnalyticsCoverageSignal,
  PRODUCT_ANALYTICS_EVENT_SCOPE,
  syncProductAnalyticsRuntimeCoverageState,
} from "./coverage";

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
  options: {
    ingestionEnabled?: boolean;
    latestAcceptedAt?: Date | null;
    latestErrorAt?: Date | null;
  } = {},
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

  const latestAcceptedAt = options.latestAcceptedAt ?? null;
  const latestErrorAt = options.latestErrorAt ?? null;
  if (
    latestErrorAt &&
    (!latestAcceptedAt || latestErrorAt.getTime() > latestAcceptedAt.getTime())
  ) {
    return {
      state: "degraded",
      reason: "ingestion_errors",
      errorCount,
      observedCount,
    };
  }
  // Pure/unit callers may only have aggregate counts. Keep the conservative
  // legacy behavior in that case; runtime health passes exact signal times.
  if (!latestErrorAt && !latestAcceptedAt && errorCount > 0) {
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
      errorCount,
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
    await prisma.$transaction(async (tx) => {
      const stat = await tx.productAnalyticsIngestionStat.upsert({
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
        select: {
          id: true,
          bucketAt: true,
          lastSeenAt: true,
        },
      });

      await applyProductAnalyticsCoverageSignal(tx, {
        statId: stat.id,
        status,
        reason: safeReason,
        bucketAt: stat.bucketAt,
        signalAt: stat.lastSeenAt,
      });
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
  const ingestionEnabled = productAnalyticsIngestionEnabled();

  // This persists only the boundary that we actually observe. If the flag
  // changed earlier while there was no traffic, the stored precision remains
  // "detected_at" rather than inventing a historical timestamp.
  await syncProductAnalyticsRuntimeCoverageState(ingestionEnabled, now);

  const [stats, lastEvent, lastAggregate, openIncidents] = await Promise.all([
    prisma.productAnalyticsIngestionStat.findMany({
      where: { bucketAt: { gte: since } },
      orderBy: [{ lastSeenAt: "desc" }, { bucketAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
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
    prisma.productAnalyticsCoverageIncident.findMany({
      where: {
        scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
        status: "open",
        affectsCoverage: true,
      },
      orderBy: [{ startedAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        reason: true,
        startedAt: true,
        startUpperBoundAt: true,
        startPrecision: true,
        certainty: true,
      },
    }),
  ]);

  const totals: Record<string, number> = {};
  for (const row of stats) {
    totals[row.status] = (totals[row.status] ?? 0) + row.count;
  }

  const acceptedSignals = stats
    .filter((row) => row.status === "accepted")
    .map((row) => row.lastSeenAt);
  const errorSignals = stats
    .filter((row) => row.status === "error")
    .map((row) => row.lastSeenAt);

  const latestAcceptedAt = latestDate(acceptedSignals);
  const latestErrorAt = latestDate(errorSignals);
  const currentHealth = classifyProductAnalyticsCollectionHealth(totals, {
    ingestionEnabled,
    latestAcceptedAt,
    latestErrorAt,
  });

  return {
    window: { from: since.toISOString(), to: now.toISOString() },
    totals,
    ingestionEnabled,
    health: currentHealth,
    coverageGapStartedAt: openIncidents[0]?.startedAt.toISOString() ?? null,
    lastAcceptedSignalAt: latestAcceptedAt?.toISOString() ?? null,
    lastErrorSignalAt: latestErrorAt?.toISOString() ?? null,
    lastEventReceivedAt: lastEvent?.receivedAt.toISOString() ?? null,
    lastAggregatedAt: lastAggregate?.lastAggregatedAt.toISOString() ?? null,
    openIncidents: openIncidents.map((incident) => ({
      ...incident,
      startedAt: incident.startedAt.toISOString(),
      startUpperBoundAt: incident.startUpperBoundAt?.toISOString() ?? null,
    })),
    buckets: stats.map((row) => ({
      ...row,
      bucketAt: row.bucketAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
    })),
  };
}
