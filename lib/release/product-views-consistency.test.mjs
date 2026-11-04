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

test("public product stats expose the lifetime count without substituting time-limited analytics", () => {
  assert.match(read("lib/data/products.ts"), /views: new Intl\.NumberFormat\("fa-IR"\)\.format\(p\.viewCount\)/);
  assert.match(read("components/products/RavajProductDetailPage.tsx"), /label: "بازدید"/);
});
