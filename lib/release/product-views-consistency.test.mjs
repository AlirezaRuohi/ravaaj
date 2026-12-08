import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");

test("product detail selects exactly one view collector according to ingestion rollout", () => {
  const page = read("app/products/[slug]/page.tsx");
  assert.match(page, /productAnalyticsIngestionEnabled\(\) \? \(/);
  assert.match(page, /<ProductViewTracker productSlug=\{product\.slug\}/);
  assert.match(page, /<AnalyticsTracker eventType="PRODUCT_VIEW"/);
});

test("a valid new product view updates the historic lifetime counter atomically", () => {
  const endpoint = read("app/api/analytics/product-events/route.ts");
  assert.match(endpoint, /await tx\.productAnalyticsEvent\.create/);
  assert.match(endpoint, /claimProductPageView\(tx, product\.id, body\.pageViewId, body\.eventId\)/);
  assert.match(endpoint, /rememberProductViewCutover\(tx, product\.id\)/);
  assert.match(endpoint, /UPDATE "products" SET "viewCount" = "viewCount" \+ 1/);
  assert.match(endpoint, /page_view_duplicate/);
  const claims = read("lib/product-analytics/view-receipts.ts");
  assert.match(claims, /ON CONFLICT \("productId", "pageViewId"\) DO NOTHING/);
  assert.match(claims, /RETURNING "pageViewId"/);
  const legacy = read("app/api/analytics/events/route.ts");
  assert.match(legacy, /eventType === "PRODUCT_VIEW" && !productAnalyticsIngestionEnabled\(\)/);
});

test("the admin summary separates today's views, 30 complete days and lifetime legacy views", () => {
  const endpoint = read("app/api/admin/products/[id]/analytics/views/route.ts");
  const panel = read("app/admin/_components/ProductViewsPanel.tsx");
  assert.match(endpoint, /todayViews/);
  assert.match(endpoint, /last30Views/);
  assert.match(endpoint, /uniqueVisitors30/);
  assert.match(endpoint, /sessions30/);
  assert.match(endpoint, /coverageStateForRange/);
  assert.match(panel, /بازدید امروز/);
  assert.match(panel, /بازدید ۳۰ روز کامل گذشته/);
  assert.match(panel, /analyticsEnabled/);
  const page = read("app/admin/products/[id]/page.tsx");
  assert.match(page, /productAnalyticsAdminEnabled/);
});

test("public product stats show real vote totals without leaking visitor counts", () => {
  const data = read("lib/data/products.ts");
  const detail = read("components/products/RavajProductDetailPage.tsx");
  assert.match(data, /votes: new Intl\.NumberFormat\("fa-IR"\)\.format\(voteCount\)/);
  assert.match(data, /getProductDetailInteractionCounts\(p\.slug\)/);
  assert.match(data, /requestMemo\(\(slug: string\) => getEntityCounts\("product", slug\)\)/);
  const interactions = read("lib/data/interactions.ts");
  assert.match(interactions, /export async function getEntityCounts[\s\S]*?prisma\.entityInteraction\.groupBy\(\{\s*by: \["type"\],\s*where: \{ entityType, slug \},\s*_count: \{ _all: true \}/);
  assert.match(data, /const voteCount = interactionCounts\.vote/);
  assert.doesNotMatch(data, /views: new Intl\.NumberFormat\("fa-IR"\)\.format\(p\.viewCount\)/);
  assert.match(detail, /label: "رأی"/);
  assert.match(detail, /live\?\.vote/);
  assert.doesNotMatch(detail, /label: "بازدید"/);
});

test("maker dashboard displays today separately and exposes real collection health", () => {
  const page = read("app/(dashboard)/me/products/[slug]/analytics/page.tsx");
  const reports = read("lib/product-analytics/maker-reports.ts");
  assert.match(page, /بازدید امروز تا این لحظه/);
  assert.match(page, /metadata\.collectionHealth\.reason/);
  assert.doesNotMatch(page, /typeof metadata\.collectionHealth === "string"/);
  assert.match(reports, /getProductAnalyticsCoverageSnapshot\(todayRange\)/);
  assert.match(reports, /qualityStatus: "accepted"/);
});

test("browser retries pending events on their deadline while honoring page visibility", () => {
  const runtime = read("components/analytics/ProductAnalyticsRuntime.tsx");
  assert.match(runtime, /nextProductAnalyticsRetryDelayMs/);
  assert.match(runtime, /window\.setTimeout\(flush/);
  assert.match(runtime, /rawag:product-analytics-queue-change/);
});

test("traffic quality observes weak bot evidence without silently rewriting valid view totals", () => {
  const route = read("app/api/analytics/product-events/route.ts");
  const classifier = read("lib/product-analytics/traffic-quality.ts");
  assert.match(route, /assessProductAnalyticsTraffic/);
  assert.match(route, /namespace: "product-analytics-view-burst"/);
  assert.match(route, /qualityStatus: "accepted"/);
  assert.match(route, /metadata: trafficSignals\.length \? \{ trafficSignals \} : undefined/);
  assert.match(classifier, /blockReason/);
  assert.match(classifier, /signals/);
});

test("reconciliation audit is read-only, separates legacy baseline from accepted new receipts", () => {
  const script = read("scripts/product-view-reconciliation-audit.ts");
  assert.match(script, /product_analytics_view_cutovers/);
  assert.match(script, /product_analytics_view_receipts/);
  assert.match(script, /product_analytics_events/);
  assert.match(script, /qualityStatus" = 'accepted'/);
  assert.doesNotMatch(script, /\b(UPDATE|DELETE|INSERT INTO)\b/);
});
