import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { classifyProductAnalyticsCollectionHealth } from "./health";

function source(path: string) {
  return readFileSync(path, "utf8");
}

test("ignored ingestion traffic is not enough to report collection as healthy", () => {
  assert.deepEqual(
    classifyProductAnalyticsCollectionHealth({ ignored: 20, rejected: 3 }),
    {
      state: "unknown",
      reason: "no_recent_accepted_signal",
      errorCount: 0,
      observedCount: 23,
    },
  );
  assert.equal(
    classifyProductAnalyticsCollectionHealth(
      { ignored: 20 },
      { ingestionEnabled: false },
    ).reason,
    "ingestion_disabled",
  );
});

test("accepted ingestion can be healthy while explicit errors degrade it", () => {
  assert.equal(
    classifyProductAnalyticsCollectionHealth({ accepted: 5 }).state,
    "healthy",
  );
  assert.equal(
    classifyProductAnalyticsCollectionHealth({ accepted: 5, error: 1 }).state,
    "degraded",
  );
});

test("site runtime initializes analytics session before product interaction", () => {
  const runtime = source("components/analytics/ProductAnalyticsRuntime.tsx");
  const effect = runtime.indexOf("useEffect(() => {");
  const init = runtime.indexOf("ensureAnalyticsSession();", effect);
  const discovery = runtime.indexOf("captureProductDiscovery", effect);
  assert.ok(effect >= 0 && init > effect && init < discovery);
});

test("daily report converts stored UTC-naive timestamps to Tehran in two steps", () => {
  const reports = source("lib/product-analytics/reports.ts");
  const matches = reports.match(
    /\("occurredAt" AT TIME ZONE 'UTC'\) AT TIME ZONE \$\{range\.timezone\}/g,
  );
  assert.equal(matches?.length, 4);
});

test("card impression qualification listens to document visibility", () => {
  const hook = source("lib/hooks/useProductCardAnalytics.ts");
  assert.match(hook, /document\.addEventListener\("visibilitychange", onVisibilityChange\)/);
  assert.match(hook, /stopVisibleClock\(false\)/);
  assert.match(hook, /document\.visibilityState !== "visible"/);
});

test("no-op product commands persist idempotency receipts", () => {
  const interactions = source("lib/data/interactions.ts");
  assert.match(interactions, /product && \(changed \|\| requestId\)/);
  assert.match(
    interactions,
    /transition: changed \? \(desiredState \? "added" : "removed"\) : "unchanged"/,
  );
  assert.match(interactions, /desiredState,/);
});

test("scale acceptance benchmark measures real admin HTTP APIs", () => {
  const benchmark = source("scripts/product-analytics-phase5-benchmark.mjs");
  assert.match(benchmark, /PRODUCT_ANALYTICS_BENCHMARK_BASE_URL/);
  assert.match(benchmark, /\/api\/admin\/products\/analytics\?[^`]*page=200/);
  assert.match(benchmark, /\/analytics\/sources\?/);
  assert.match(benchmark, /\/analytics\/audience\?/);
  assert.doesNotMatch(benchmark, /EXPLAIN \(ANALYZE/);
});


test("historical coverage is durable and independent from the rolling health window", () => {
  const health = source("lib/product-analytics/health.ts");
  const coverage = source("lib/product-analytics/coverage.ts");
  const migration = source(
    "prisma/migrations/20260928150000_product_analytics_coverage_incidents/migration.sql",
  );
  const reports = source("lib/product-analytics/reports.ts");
  assert.match(health, /applyProductAnalyticsCoverageSignal/);
  assert.match(coverage, /productAnalyticsCoverageIncident/);
  // Five-minute precision belongs to the historical backfill migration.
  // Live coverage signals now preserve their exact signal timestamp.
  assert.match(migration, /'bucket_5m'/);
  assert.match(coverage, /startPrecision: "exact_signal"/);
  assert.match(reports, /getProductAnalyticsCoverageSnapshot/);
  assert.match(reports, /coverageIncidents/);
});

test("admin UI explains disabled and unknown collection states without calling them ingestion errors", () => {
  const list = source("app/admin/products/_components/ProductAnalyticsAdminClient.tsx");
  const detail = source("app/admin/products/[id]/analytics/_components/ProductAnalyticsDetailClient.tsx");
  for (const client of [list, detail]) {
    assert.match(client, /ingestion_disabled/);
    assert.match(client, /no_recent_accepted_signal/);
    assert.match(client, /collectionHealthMessage/);
  }
});
