import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { ProductAnalyticsRange } from "./time";

export const PRODUCT_ANALYTICS_EVENT_SCOPE = "browser_events";

export type ProductAnalyticsCoverageState = "complete" | "partial" | "no_data";

export type ProductAnalyticsCoverageIncidentView = {
  id: string;
  scope: string;
  reason: string;
  status: string;
  startedAt: Date;
  startUpperBoundAt: Date | null;
  lastProblemAt: Date | null;
  endedAt: Date | null;
  startPrecision: string;
  endPrecision: string | null;
  certainty: string;
  affectsCoverage: boolean;
  source: string;
};

type CoverageIncidentLike = Pick<
  ProductAnalyticsCoverageIncidentView,
  "startedAt" | "endedAt" | "affectsCoverage"
>;


function overlaps(
  incident: CoverageIncidentLike,
  from: Date,
  to: Date,
) {
  return (
    incident.affectsCoverage &&
    incident.startedAt < to &&
    (!incident.endedAt || incident.endedAt > from)
  );
}

export function coverageStateForRange(input: {
  dataStartAt: Date | null;
  from: Date;
  to: Date;
  incidents?: CoverageIncidentLike[];
}): ProductAnalyticsCoverageState {
  const { dataStartAt, from, to } = input;
  if (!dataStartAt || dataStartAt >= to) return "no_data";

  const gaps: Array<{ from: Date; to: Date }> = [];
  if (dataStartAt > from) {
    gaps.push({
      from,
      to: dataStartAt < to ? dataStartAt : to,
    });
  }

  for (const incident of input.incidents || []) {
    if (!overlaps(incident, from, to)) continue;
    const gapFrom = incident.startedAt > from ? incident.startedAt : from;
    const gapTo =
      !incident.endedAt || incident.endedAt > to
        ? to
        : incident.endedAt;
    if (gapFrom < gapTo) gaps.push({ from: gapFrom, to: gapTo });
  }

  if (!gaps.length) return "complete";

  gaps.sort((a, b) => a.from.getTime() - b.from.getTime());
  const merged: Array<{ from: Date; to: Date }> = [];
  for (const gap of gaps) {
    const previous = merged[merged.length - 1];
    if (!previous || gap.from.getTime() > previous.to.getTime()) {
      merged.push({ ...gap });
      continue;
    }
    if (gap.to > previous.to) previous.to = gap.to;
  }

  const first = merged[0];
  if (
    first &&
    first.from.getTime() <= from.getTime() &&
    first.to.getTime() >= to.getTime()
  ) {
    return "no_data";
  }

  return "partial";
}

export function coverageValue<T>(
  state: ProductAnalyticsCoverageState,
  observed: T | undefined,
  zero: T,
): T | null {
  if (state === "complete") return observed ?? zero;
  return observed === undefined ? null : observed;
}

const COVERAGE_STATE_LOCK = "product-analytics-coverage-state";

async function lockCoverageState(tx: Prisma.TransactionClient) {
  await tx.$queryRaw<Array<{ locked: number }>>(
    Prisma.sql`
      SELECT 1::int AS "locked"
      FROM pg_advisory_xact_lock(hashtext(${COVERAGE_STATE_LOCK}))
    `,
  );
}

function reasonForSignal(status: string, reason: string) {
  if (status === "error") return "ingestion_error";
  if (status === "ignored" && reason === "feature_disabled") {
    return "ingestion_disabled";
  }
  return null;
}

export function affectsProductAnalyticsCoverage(status: string, reason: string) {
  return status === "accepted" || reasonForSignal(status, reason) !== null;
}

function problemSignalKey(incidentReason: string, signalAt: Date) {
  return `problem:${PRODUCT_ANALYTICS_EVENT_SCOPE}:${incidentReason}:${signalAt.toISOString()}`;
}

function laterDate(left: Date | null, right: Date) {
  return !left || right.getTime() > left.getTime() ? right : left;
}

async function latestAcceptedSignalAt(tx: Prisma.TransactionClient) {
  const row = await tx.productAnalyticsIngestionStat.findFirst({
    where: { status: "accepted" },
    orderBy: [{ lastSeenAt: "desc" }, { id: "desc" }],
    select: { lastSeenAt: true },
  });
  return row?.lastSeenAt ?? null;
}

async function closeRecoverableIncidents(
  tx: Prisma.TransactionClient,
  signalAt: Date,
  reason?: string,
  endPrecision = "exact_signal",
) {
  const where: Prisma.ProductAnalyticsCoverageIncidentWhereInput = {
    scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
    status: "open",
    affectsCoverage: true,
    ...(reason ? { reason } : {}),
    OR: [
      { lastProblemAt: { lt: signalAt } },
      {
        lastProblemAt: null,
        startUpperBoundAt: { lt: signalAt },
      },
      {
        lastProblemAt: null,
        startUpperBoundAt: null,
        startedAt: { lt: signalAt },
      },
    ],
  };

  return tx.productAnalyticsCoverageIncident.updateMany({
    where,
    data: {
      status: "closed",
      endedAt: signalAt,
      endPrecision,
      resolvedAt: signalAt,
    },
  });
}

export async function applyProductAnalyticsCoverageSignal(
  tx: Prisma.TransactionClient,
  input: {
    statId: string;
    status: string;
    reason: string;
    bucketAt: Date;
    signalAt: Date;
  },
) {
  if (input.status === "accepted") {
    await lockCoverageState(tx);
    // Recovery must be strictly newer than the last problem signal. Equal
    // timestamps are intentionally treated as ambiguous and do not recover.
    await closeRecoverableIncidents(tx, input.signalAt);
    return;
  }

  const incidentReason = reasonForSignal(input.status, input.reason);
  if (!incidentReason) return;

  await lockCoverageState(tx);
  const signalKey = problemSignalKey(incidentReason, input.signalAt);
  const duplicateSignal = await tx.productAnalyticsCoverageProblemSignal.findUnique({
    where: { signalKey },
    select: { id: true },
  });
  if (duplicateSignal) return;

  const signal = await tx.productAnalyticsCoverageProblemSignal.create({
    data: {
      scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
      incidentReason,
      sourceReason: input.reason,
      signalKey,
      signalAt: input.signalAt,
      bucketAt: input.bucketAt,
      statId: input.statId,
    },
    select: { id: true },
  });

  const openIncident = await tx.productAnalyticsCoverageIncident.findFirst({
    where: {
      scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
      reason: incidentReason,
      status: "open",
      affectsCoverage: true,
    },
    orderBy: [{ lastProblemAt: "desc" }, { startedAt: "desc" }],
    select: {
      id: true,
      startedAt: true,
      startUpperBoundAt: true,
      lastProblemAt: true,
    },
  });

  if (openIncident) {
    const currentLastProblemAt =
      openIncident.lastProblemAt ??
      openIncident.startUpperBoundAt ??
      openIncident.startedAt;
    const nextLastProblemAt = laterDate(currentLastProblemAt, input.signalAt);

    if (nextLastProblemAt.getTime() !== currentLastProblemAt.getTime()) {
      await tx.productAnalyticsCoverageIncident.update({
        where: { id: openIncident.id },
        data: { lastProblemAt: nextLastProblemAt },
      });
    }
    await tx.productAnalyticsCoverageProblemSignal.update({
      where: { id: signal.id },
      data: { incidentId: openIncident.id },
    });
    return;
  }

  // A delayed problem signal may belong to a historical episode that was
  // already closed by a strictly newer recovery. Attach it rather than
  // creating a duplicate episode.
  const historicalIncident = await tx.productAnalyticsCoverageIncident.findFirst({
    where: {
      scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
      reason: incidentReason,
      status: "closed",
      affectsCoverage: true,
      startedAt: { lte: input.signalAt },
      endedAt: { gt: input.signalAt },
    },
    orderBy: [{ endedAt: "asc" }, { startedAt: "desc" }],
    select: {
      id: true,
      startedAt: true,
      startUpperBoundAt: true,
      lastProblemAt: true,
    },
  });

  if (historicalIncident) {
    const currentLastProblemAt =
      historicalIncident.lastProblemAt ??
      historicalIncident.startUpperBoundAt ??
      historicalIncident.startedAt;
    const nextLastProblemAt = laterDate(currentLastProblemAt, input.signalAt);
    if (nextLastProblemAt.getTime() !== currentLastProblemAt.getTime()) {
      await tx.productAnalyticsCoverageIncident.update({
        where: { id: historicalIncident.id },
        data: { lastProblemAt: nextLastProblemAt },
      });
    }
    await tx.productAnalyticsCoverageProblemSignal.update({
      where: { id: signal.id },
      data: { incidentId: historicalIncident.id },
    });
    return;
  }

  const latestAcceptedAt = await latestAcceptedSignalAt(tx);
  const recoveredByKnownNewerSignal = Boolean(
    latestAcceptedAt &&
      latestAcceptedAt.getTime() > input.signalAt.getTime(),
  );

  const incident = await tx.productAnalyticsCoverageIncident.create({
    data: {
      scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
      reason: incidentReason,
      status: recoveredByKnownNewerSignal ? "closed" : "open",
      // Live signals carry their own exact timestamp. Five-minute precision is
      // reserved for historical backfill reconstructed only from bucket data.
      startedAt: input.signalAt,
      startUpperBoundAt: input.signalAt,
      lastProblemAt: input.signalAt,
      endedAt: recoveredByKnownNewerSignal ? latestAcceptedAt : null,
      startPrecision: "exact_signal",
      endPrecision: recoveredByKnownNewerSignal ? "exact_signal" : null,
      certainty: "high",
      affectsCoverage: true,
      source: "ingestion_signal",
      sourceKey: `ingestion-episode:${signalKey}`,
      detectedAt: input.signalAt,
      resolvedAt: recoveredByKnownNewerSignal ? latestAcceptedAt : null,
      evidence: {
        statId: input.statId,
        status: input.status,
        reason: input.reason,
        bucketAt: input.bucketAt.toISOString(),
        firstProblemAt: input.signalAt.toISOString(),
        latestAcceptedAtAtCreation: latestAcceptedAt?.toISOString() ?? null,
      },
    },
    select: { id: true },
  });

  await tx.productAnalyticsCoverageProblemSignal.update({
    where: { id: signal.id },
    data: { incidentId: incident.id },
  });
}

export async function syncProductAnalyticsRuntimeCoverageState(
  ingestionEnabled: boolean,
  now = new Date(),
) {
  await prisma.$transaction(async (tx) => {
    await lockCoverageState(tx);

    const openDisabled = await tx.productAnalyticsCoverageIncident.findFirst({
      where: {
        scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
        reason: "ingestion_disabled",
        status: "open",
        affectsCoverage: true,
      },
      orderBy: [{ lastProblemAt: "desc" }, { startedAt: "desc" }],
      select: {
        id: true,
        startedAt: true,
        startUpperBoundAt: true,
        lastProblemAt: true,
      },
    });

    if (!ingestionEnabled) {
      if (openDisabled) {
        const currentLastProblemAt =
          openDisabled.lastProblemAt ??
          openDisabled.startUpperBoundAt ??
          openDisabled.startedAt;
        if (now.getTime() > currentLastProblemAt.getTime()) {
          await tx.productAnalyticsCoverageIncident.update({
            where: { id: openDisabled.id },
            data: { lastProblemAt: now },
          });
        }
        return;
      }

      const sourceKey = `runtime-flag:${now.toISOString()}`;
      const duplicateObservation =
        await tx.productAnalyticsCoverageIncident.findUnique({
          where: { sourceKey },
          select: { id: true },
        });
      if (duplicateObservation) return;

      await tx.productAnalyticsCoverageIncident.create({
        data: {
          scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
          reason: "ingestion_disabled",
          status: "open",
          startedAt: now,
          startUpperBoundAt: now,
          lastProblemAt: now,
          startPrecision: "detected_at",
          certainty: "medium",
          affectsCoverage: true,
          source: "runtime_flag",
          sourceKey,
          detectedAt: now,
          evidence: {
            ingestionEnabled: false,
            boundaryMeaning:
              "first observed disabled state; actual historical toggle may be earlier",
          },
        },
      });
      return;
    }

    // Runtime flag recovery follows the same strict ordering rule as accepted
    // ingestion: equal timestamps are not enough to prove recovery.
    await closeRecoverableIncidents(
      tx,
      now,
      "ingestion_disabled",
      "detected_at",
    );
  });
}

export async function getProductAnalyticsCoverageSnapshot(
  range: ProductAnalyticsRange,
) {
  const [firstEvent, firstInteraction, incidents] = await Promise.all([
    prisma.productAnalyticsEvent.findFirst({
      where: { qualityStatus: "accepted" },
      orderBy: { occurredAt: "asc" },
      select: { occurredAt: true },
    }),
    prisma.productInteractionEvent.findFirst({
      where: { transition: { not: "unchanged" } },
      orderBy: { occurredAt: "asc" },
      select: { occurredAt: true },
    }),
    prisma.productAnalyticsCoverageIncident.findMany({
      where: {
        scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
        affectsCoverage: true,
        startedAt: { lt: range.to },
        OR: [{ endedAt: null }, { endedAt: { gt: range.previousFrom } }],
      },
      orderBy: [{ startedAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        scope: true,
        reason: true,
        status: true,
        startedAt: true,
        startUpperBoundAt: true,
        lastProblemAt: true,
        endedAt: true,
        startPrecision: true,
        endPrecision: true,
        certainty: true,
        affectsCoverage: true,
        source: true,
      },
    }),
  ]);

  const eventDataStartAt = firstEvent?.occurredAt ?? null;
  const interactionDataStartAt = firstInteraction?.occurredAt ?? null;

  const currentIncidents = incidents.filter((incident) =>
    overlaps(incident, range.from, range.to),
  );
  const comparisonIncidents = incidents.filter((incident) =>
    overlaps(incident, range.previousFrom, range.previousTo),
  );

  return {
    eventDataStartAt,
    interactionDataStartAt,
    incidents,
    currentIncidents,
    comparisonIncidents,
    eventCoverage: coverageStateForRange({
      dataStartAt: eventDataStartAt,
      from: range.from,
      to: range.to,
      incidents: currentIncidents,
    }),
    eventComparisonCoverage: coverageStateForRange({
      dataStartAt: eventDataStartAt,
      from: range.previousFrom,
      to: range.previousTo,
      incidents: comparisonIncidents,
    }),
    interactionCoverage: coverageStateForRange({
      dataStartAt: interactionDataStartAt,
      from: range.from,
      to: range.to,
      incidents: [],
    }),
    interactionComparisonCoverage: coverageStateForRange({
      dataStartAt: interactionDataStartAt,
      from: range.previousFrom,
      to: range.previousTo,
      incidents: [],
    }),
  };
}
