import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { calculateGrowth } from "./metrics";
import { classifyProductAnalyticsCollectionHealth } from "./health";
import type { ProductAnalyticsRange } from "./time";

function source(path: string) {
  return readFileSync(path, "utf8");
}

const range: ProductAnalyticsRange = {
  from: new Date("2026-09-01T00:00:00.000Z"),
  to: new Date("2026-10-01T00:00:00.000Z"),
  previousFrom: new Date("2026-08-02T00:00:00.000Z"),
  previousTo: new Date("2026-09-01T00:00:00.000Z"),
  timezone: "Asia/Tehran",
};

test("phase 4 never fabricates growth for partial historical product lifetime", () => {
  assert.deepEqual(
    calculateGrowth({
      current: 80,
      previous: 20,
      coverageStartAt: new Date("2026-07-01T00:00:00.000Z"),
      publishedAt: new Date("2026-08-20T00:00:00.000Z"),
      range,
    }),
    { state: "insufficient", delta: 60, percent: null },
  );
});

test("phase 4 collection health uses explicit ingestion evidence instead of event silence", () => {
  assert.equal(classifyProductAnalyticsCollectionHealth({}).state, "unknown");
  assert.equal(classifyProductAnalyticsCollectionHealth({ accepted: 10 }).state, "healthy");
  assert.deepEqual(
    classifyProductAnalyticsCollectionHealth({ accepted: 10, error: 2 }),
    {
      state: "degraded",
      reason: "ingestion_errors",
      errorCount: 2,
      observedCount: 12,
    },
  );
});

test("phase 4 list exposes comparison coverage, incomplete data states and server filters", () => {
  const reports = source("lib/product-analytics/reports.ts");
  const client = source("app/admin/products/_components/ProductAnalyticsAdminClient.tsx");
  assert.match(reports, /comparisonCoverage/);
  assert.match(reports, /dataQuality/);
  assert.match(reports, /collectionHealth/);
  assert.match(reports, /coverageFilter[\\s\\S]*partial/);
  assert.match(reports, /coverageFilter[\\s\\S]*no_data/);
  assert.match(client, /داده ناقص/);
  assert.match(client, /پوشش ناکافی برای مقایسه/);
  assert.match(client, /پایان بازه گزارش \(غیرشامل\)/);
});

test("phase 4 detail shows exact current and comparison ranges and refuses fake percentages", () => {
  const client = source("app/admin/products/[id]/analytics/_components/ProductAnalyticsDetailClient.tsx");
  assert.match(client, /بازه فعلی/);
  assert.match(client, /بازه مقایسه/);
  assert.match(client, /خط مبنا صفر است؛ درصد عددی ساخته نمی‌شود/);
  assert.match(client, /بازه قبلی پوشش یا عمر محصول کافی ندارد/);
  assert.match(client, /روزهای قبل از شروع پوشش به‌صورت شکاف باقی می‌مانند/);
});
