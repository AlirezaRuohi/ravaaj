import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(path: string) {
  return readFileSync(path, "utf8");
}

test("phase 3 performance tab exposes real selectable time-series with comparison", () => {
  const reports = source("lib/product-analytics/reports.ts");
  const client = source("app/admin/products/[id]/analytics/_components/ProductAnalyticsDetailClient.tsx");
  assert.match(reports, /interactionSeriesRows/);
  assert.match(reports, /previousInteractionSeriesRows/);
  assert.match(reports, /denseSeries/);
  assert.match(client, /MetricChart/);
  assert.match(client, /interactionEvents/);
  assert.match(client, /جدول قابل خواندن نمودار/);
  assert.match(client, /دوره قبل/);
});

test("phase 3 source reporting separates acquisition and discovery and paginates dimensions", () => {
  const route = source("app/api/admin/products/[id]/analytics/sources/route.ts");
  const client = source("app/admin/products/[id]/analytics/_components/ProductAnalyticsDetailClient.tsx");
  assert.match(route, /utmSource/);
  assert.match(route, /utmMedium/);
  assert.match(route, /utmCampaign/);
  assert.match(route, /discoveryPlacement/);
  assert.match(route, /interactionSessions/);
  assert.match(route, /COUNT\(\*\) OVER\(\)/);
  assert.match(client, /ورود به سایت/);
  assert.match(client, /کشف داخل رواج/);
  assert.match(client, /sessionShare/);
  assert.match(client, /conversionRate/);
});

test("phase 3 audience supports active inventory, history, reaction types and pagination with RBAC", () => {
  const route = source("app/api/admin/products/[id]/analytics/audience/route.ts");
  const client = source("app/admin/products/[id]/analytics/_components/ProductAnalyticsDetailClient.tsx");
  assert.match(route, /view\.audience\.products/);
  assert.match(route, /products\.view/);
  assert.doesNotMatch(route, /hasPermission\(session, "users\.view"\)/);
  assert.match(route, /FROM "reactions"/);
  assert.match(route, /productInteractionEvent\.findMany/);
  assert.match(route, /reactionType/);
  assert.match(client, /فعال فعلی/);
  assert.match(client, /تاریخچه بازه/);
  assert.match(client, /REACTION_LABELS/);
  assert.match(client, /Pagination/);
});

test("phase 3 discussion reporting is product-scoped, paginated and exposes discussion likes", () => {
  const reports = source("lib/product-analytics/reports.ts");
  const route = source("app/api/admin/products/[id]/analytics/discussions/route.ts");
  const client = source("app/admin/products/[id]/analytics/_components/ProductAnalyticsDetailClient.tsx");
  assert.match(reports, /discussionLikesRows/);
  assert.match(reports, /published/);
  assert.match(reports, /pending/);
  assert.match(reports, /deleted/);
  assert.match(route, /d\."productId"=\$\{id\}/);
  assert.match(route, /ei\."entityType"='discussion'/);
  assert.match(route, /view\.audience\.products/);
  assert.match(client, /بحث‌ها و لایک بحث/);
  assert.match(client, /discussionStatus/);
});
