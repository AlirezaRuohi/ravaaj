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

function reasonForSignal(status: string, reason: string) {
  if (status === "error") return "ingestion_error";
  if (status === "ignored" && reason === "feature_disabled") {
    return "ingestion_disabled";
  }
  return null;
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
  await tx.$queryRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtext('product-analytics-coverage-signal'))`,
  );

  if (input.status === "accepted") {
    await tx.productAnalyticsCoverageIncident.updateMany({
      where: {
        scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
        status: "open",
        affectsCoverage: true,
        OR: [
          { startUpperBoundAt: { lte: input.signalAt } },
          {
            startUpperBoundAt: null,
            startedAt: { lte: input.signalAt },
          },
        ],
      },
      data: {
        status: "closed",
        endedAt: input.signalAt,
        endPrecision: "exact_signal",
        resolvedAt: input.signalAt,
      },
    });
    return;
  }

  const incidentReason = reasonForSignal(input.status, input.reason);
  if (!incidentReason) return;

  const existing = await tx.productAnalyticsCoverageIncident.findFirst({
    where: {
      scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
      reason: incidentReason,
      status: "open",
      affectsCoverage: true,
    },
    orderBy: { startedAt: "desc" },
    select: { id: true },
  });
  if (existing) return;

  await tx.productAnalyticsCoverageIncident.create({
    data: {
      scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
      reason: incidentReason,
      status: "open",
      startedAt: input.bucketAt,
      startUpperBoundAt: input.signalAt,
      startPrecision: "bucket_5m",
      certainty: "high",
      affectsCoverage: true,
      source: "ingestion_stat",
      sourceKey: `ingestion-stat:${input.statId}`,
      detectedAt: input.signalAt,
      evidence: {
        statId: input.statId,
        status: input.status,
        reason: input.reason,
        bucketAt: input.bucketAt.toISOString(),
        signalAt: input.signalAt.toISOString(),
      },
    },
  });
}

export async function syncProductAnalyticsRuntimeCoverageState(
  ingestionEnabled: boolean,
  now = new Date(),
) {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtext('product-analytics-runtime-coverage-state'))`,
    );

    const openDisabled = await tx.productAnalyticsCoverageIncident.findFirst({
      where: {
        scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
        reason: "ingestion_disabled",
        status: "open",
        affectsCoverage: true,
      },
      orderBy: { startedAt: "desc" },
      select: { id: true },
    });

    if (!ingestionEnabled) {
      if (!openDisabled) {
        await tx.productAnalyticsCoverageIncident.create({
          data: {
            scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
            reason: "ingestion_disabled",
            status: "open",
            startedAt: now,
            startUpperBoundAt: now,
            startPrecision: "detected_at",
            certainty: "medium",
            affectsCoverage: true,
            source: "runtime_flag",
            sourceKey: `runtime-flag:${now.toISOString()}:${crypto.randomUUID()}`,
            detectedAt: now,
            evidence: {
              ingestionEnabled: false,
              boundaryMeaning: "first observed disabled state; actual historical toggle may be earlier",
            },
          },
        });
      }
      return;
    }

    if (openDisabled) {
      await tx.productAnalyticsCoverageIncident.updateMany({
        where: {
          scope: PRODUCT_ANALYTICS_EVENT_SCOPE,
          reason: "ingestion_disabled",
          status: "open",
          affectsCoverage: true,
        },
        data: {
          status: "closed",
          endedAt: now,
          endPrecision: "detected_at",
          resolvedAt: now,
        },
      });
    }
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
