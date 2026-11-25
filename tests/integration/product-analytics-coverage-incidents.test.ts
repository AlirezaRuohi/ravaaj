import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";

const enabled =
  process.env.RUN_DB_INTEGRATION_TESTS === "1" &&
  process.env.PRODUCT_ANALYTICS_DB_TEST_ENV === "isolated";

let prisma: typeof import("@/lib/db/prisma").prisma;
let previousIngestionFlag: string | undefined;

const d = (value: string) => new Date(value);
const errorReason = "coverage-regression-database-write-failed";
const acceptedReason = "coverage-regression-accepted";

async function resetCoverageState() {
  await prisma.productAnalyticsCoverageProblemSignal.deleteMany({});
  await prisma.productAnalyticsCoverageIncident.deleteMany({});
  await prisma.productAnalyticsIngestionStat.deleteMany({});
  await prisma.productAnalyticsDaily.deleteMany({});
  await prisma.productAnalyticsEvent.deleteMany({});
}

async function record(
  status: "accepted" | "error" | "ignored",
  reason: string,
  at: string,
) {
  const { recordProductAnalyticsIngestion } = await import(
    "@/lib/product-analytics/health"
  );
  await recordProductAnalyticsIngestion(status, reason, d(at));
}

before(async () => {
  if (!enabled) return;
  ({ prisma } = await import("@/lib/db/prisma"));
  previousIngestionFlag = process.env.PRODUCT_ANALYTICS_INGESTION_ENABLED;
  process.env.PRODUCT_ANALYTICS_INGESTION_ENABLED = "true";
});

beforeEach(async () => {
  if (!enabled) return;
  await resetCoverageState();
  process.env.PRODUCT_ANALYTICS_INGESTION_ENABLED = "true";
});

after(async () => {
  if (!enabled || !prisma) return;
  await resetCoverageState();
  if (previousIngestionFlag === undefined) {
    delete process.env.PRODUCT_ANALYTICS_INGESTION_ENABLED;
  } else {
    process.env.PRODUCT_ANALYTICS_INGESTION_ENABLED = previousIngestionFlag;
  }
  await prisma.$disconnect();
});

test(
  "record path keeps a second same-bucket error after recovery",
  { skip: !enabled },
  async () => {
    await record("error", errorReason, "2026-09-28T10:01:00.000Z");
    await record("accepted", acceptedReason, "2026-09-28T10:02:00.000Z");
    await record("error", errorReason, "2026-09-28T10:04:00.000Z");

    const errorStat = await prisma.productAnalyticsIngestionStat.findUnique({
      where: {
        bucketAt_status_reason: {
          bucketAt: d("2026-09-28T10:00:00.000Z"),
          status: "error",
          reason: errorReason,
        },
      },
    });
    assert.equal(errorStat?.count, 2);
    assert.equal(errorStat?.lastSeenAt.toISOString(), "2026-09-28T10:04:00.000Z");

    const incidents = await prisma.productAnalyticsCoverageIncident.findMany({
      where: { reason: "ingestion_error" },
      orderBy: { startedAt: "asc" },
    });
    assert.equal(incidents.length, 2);
    assert.equal(incidents[0]?.status, "closed");
    assert.equal(incidents[0]?.lastProblemAt?.toISOString(), "2026-09-28T10:01:00.000Z");
    assert.equal(incidents[1]?.status, "open");
    assert.equal(incidents[1]?.lastProblemAt?.toISOString(), "2026-09-28T10:04:00.000Z");

    const { getProductAnalyticsCollectionSignals } = await import(
      "@/lib/product-analytics/health"
    );
    const signals = await getProductAnalyticsCollectionSignals(
      d("2026-09-28T10:04:30.000Z"),
    );
    assert.equal(signals.lastErrorSignalAt, "2026-09-28T10:04:00.000Z");
    assert.equal(signals.health.state, "degraded");
    assert.equal(signals.health.reason, "ingestion_errors");
  },
);

test(
  "record path supports multiple error/recovery cycles inside one five-minute bucket",
  { skip: !enabled },
  async () => {
    await record("error", errorReason, "2026-09-28T10:00:30.000Z");
    await record("accepted", acceptedReason, "2026-09-28T10:01:00.000Z");
    await record("error", errorReason, "2026-09-28T10:02:00.000Z");
    await record("accepted", acceptedReason, "2026-09-28T10:03:00.000Z");
    await record("error", errorReason, "2026-09-28T10:04:00.000Z");

    const incidents = await prisma.productAnalyticsCoverageIncident.findMany({
      where: { reason: "ingestion_error" },
      orderBy: { startedAt: "asc" },
    });
    assert.deepEqual(
      incidents.map((row) => ({
        status: row.status,
        startedAt: row.startedAt.toISOString(),
        lastProblemAt: row.lastProblemAt?.toISOString(),
        endedAt: row.endedAt?.toISOString() ?? null,
      })),
      [
        {
          status: "closed",
          startedAt: "2026-09-28T10:00:30.000Z",
          lastProblemAt: "2026-09-28T10:00:30.000Z",
          endedAt: "2026-09-28T10:01:00.000Z",
        },
        {
          status: "closed",
          startedAt: "2026-09-28T10:02:00.000Z",
          lastProblemAt: "2026-09-28T10:02:00.000Z",
          endedAt: "2026-09-28T10:03:00.000Z",
        },
        {
          status: "open",
          startedAt: "2026-09-28T10:04:00.000Z",
          lastProblemAt: "2026-09-28T10:04:00.000Z",
          endedAt: null,
        },
      ],
    );

    const errorStat = await prisma.productAnalyticsIngestionStat.findUnique({
      where: {
        bucketAt_status_reason: {
          bucketAt: d("2026-09-28T10:00:00.000Z"),
          status: "error",
          reason: errorReason,
        },
      },
    });
    assert.equal(errorStat?.count, 3);
    assert.equal(errorStat?.lastSeenAt.toISOString(), "2026-09-28T10:04:00.000Z");
  },
);

test(
  "older accepted signal cannot close an incident whose last problem is newer",
  { skip: !enabled },
  async () => {
    await record("error", errorReason, "2026-09-28T10:01:00.000Z");
    await record("error", errorReason, "2026-09-28T10:04:00.000Z");
    await record("accepted", acceptedReason, "2026-09-28T10:02:00.000Z");

    let incident = await prisma.productAnalyticsCoverageIncident.findFirstOrThrow({
      where: { reason: "ingestion_error" },
    });
    assert.equal(incident.status, "open");
    assert.equal(incident.lastProblemAt?.toISOString(), "2026-09-28T10:04:00.000Z");

    // Equal timestamps are conservative: they do not prove recovery.
    await record("accepted", acceptedReason, "2026-09-28T10:04:00.000Z");
    incident = await prisma.productAnalyticsCoverageIncident.findUniqueOrThrow({
      where: { id: incident.id },
    });
    assert.equal(incident.status, "open");

    const { coverageStateForRange } = await import(
      "@/lib/product-analytics/coverage"
    );
    const range = {
      dataStartAt: d("2026-09-28T09:00:00.000Z"),
      to: d("2026-09-28T10:05:00.000Z"),
      incidents: [incident],
    };
    assert.equal(incident.startedAt.toISOString(), "2026-09-28T10:01:00.000Z");
    assert.equal(incident.endedAt, null);
    // The window includes one minute of coverage before the open outage.
    assert.equal(
      coverageStateForRange({ ...range, from: d("2026-09-28T10:00:00.000Z") }),
      "partial",
    );
    // The original window falls wholly within the same unresolved outage.
    assert.equal(
      coverageStateForRange({ ...range, from: d("2026-09-28T10:03:00.000Z") }),
      "no_data",
    );

    await record("accepted", acceptedReason, "2026-09-28T10:06:00.000Z");
    incident = await prisma.productAnalyticsCoverageIncident.findUniqueOrThrow({
      where: { id: incident.id },
    });
    assert.equal(incident.status, "closed");
    assert.equal(incident.endedAt?.toISOString(), "2026-09-28T10:06:00.000Z");
    assert.equal(incident.affectsCoverage, true);
  },
);

test(
  "old and concurrent problem signals never move lastSeenAt backward or duplicate an episode",
  { skip: !enabled },
  async () => {
    await Promise.all(
      Array.from({ length: 6 }, () =>
        record("error", errorReason, "2026-09-28T10:04:00.000Z"),
      ),
    );
    await record("error", errorReason, "2026-09-28T10:01:00.000Z");

    const stat = await prisma.productAnalyticsIngestionStat.findUniqueOrThrow({
      where: {
        bucketAt_status_reason: {
          bucketAt: d("2026-09-28T10:00:00.000Z"),
          status: "error",
          reason: errorReason,
        },
      },
    });
    assert.equal(stat.count, 7);
    assert.equal(stat.lastSeenAt.toISOString(), "2026-09-28T10:04:00.000Z");

    const incidents = await prisma.productAnalyticsCoverageIncident.findMany({
      where: { reason: "ingestion_error" },
    });
    assert.equal(incidents.length, 1);
    assert.equal(incidents[0]?.lastProblemAt?.toISOString(), "2026-09-28T10:04:00.000Z");

    const problemSignals =
      await prisma.productAnalyticsCoverageProblemSignal.findMany({
        orderBy: { signalAt: "asc" },
      });
    assert.deepEqual(
      problemSignals.map((row) => row.signalAt.toISOString()),
      ["2026-09-28T10:01:00.000Z", "2026-09-28T10:04:00.000Z"],
    );
    assert.ok(problemSignals.every((row) => row.incidentId === incidents[0]?.id));
  },
);

test(
  "late old problem after a newer recovery becomes historical, not a permanent open outage",
  { skip: !enabled },
  async () => {
    await record("accepted", acceptedReason, "2026-09-28T10:06:00.000Z");
    await record("error", errorReason, "2026-09-28T10:01:00.000Z");
    await record("error", errorReason, "2026-09-28T10:01:00.000Z");

    const incidents = await prisma.productAnalyticsCoverageIncident.findMany({
      where: { reason: "ingestion_error" },
    });
    assert.equal(incidents.length, 1);
    assert.equal(incidents[0]?.status, "closed");
    assert.equal(incidents[0]?.lastProblemAt?.toISOString(), "2026-09-28T10:01:00.000Z");
    assert.equal(incidents[0]?.endedAt?.toISOString(), "2026-09-28T10:06:00.000Z");
    assert.equal(
      await prisma.productAnalyticsCoverageProblemSignal.count(),
      1,
    );

    const { getProductAnalyticsCollectionSignals } = await import(
      "@/lib/product-analytics/health"
    );
    const signals = await getProductAnalyticsCollectionSignals(
      d("2026-09-28T10:07:00.000Z"),
    );
    assert.equal(signals.health.state, "healthy");
  },
);

test(
  "runtime disabled/enabled observations use the same strict ordering semantics",
  { skip: !enabled },
  async () => {
    const { getProductAnalyticsCollectionSignals } = await import(
      "@/lib/product-analytics/health"
    );

    process.env.PRODUCT_ANALYTICS_INGESTION_ENABLED = "false";
    await getProductAnalyticsCollectionSignals(d("2026-09-28T11:00:00.000Z"));
    await getProductAnalyticsCollectionSignals(d("2026-09-28T11:04:00.000Z"));

    process.env.PRODUCT_ANALYTICS_INGESTION_ENABLED = "true";
    await getProductAnalyticsCollectionSignals(d("2026-09-28T11:02:00.000Z"));

    let incident = await prisma.productAnalyticsCoverageIncident.findFirstOrThrow({
      where: { reason: "ingestion_disabled" },
    });
    assert.equal(incident.status, "open");
    assert.equal(incident.lastProblemAt?.toISOString(), "2026-09-28T11:04:00.000Z");

    await getProductAnalyticsCollectionSignals(d("2026-09-28T11:06:00.000Z"));
    incident = await prisma.productAnalyticsCoverageIncident.findUniqueOrThrow({
      where: { id: incident.id },
    });
    assert.equal(incident.status, "closed");
    assert.equal(incident.endedAt?.toISOString(), "2026-09-28T11:06:00.000Z");
  },
);
