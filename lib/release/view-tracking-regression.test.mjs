import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = (path) => readFileSync(path, "utf8");

test("public product, need and hamrahi pages actually mount view trackers", () => {
  const productPage = source("app/products/[slug]/page.tsx");
  assert.match(productPage, /productAnalyticsIngestionEnabled\(\)/);
  assert.match(productPage, /<ProductViewTracker productSlug=\{product\.slug\}/);
  assert.match(productPage, /<AnalyticsTracker eventType="PRODUCT_VIEW" entityType="product" entitySlug=\{product\.slug\}/);
  assert.match(source("app/needs/[slug]/page.tsx"), /<AnalyticsTracker eventType="NEED_VIEW" entityType="need"/);
  assert.match(source("app/hamrahi/[slug]/page.tsx"), /<AnalyticsTracker eventType="CAMPAIGN_VIEW" entityType="campaign"/);
});

test("client throttles a view for five minutes instead of forever per tab", () => {
  const tracker = source("components/analytics/AnalyticsTracker.tsx");
  assert.match(tracker, /const VIEW_WINDOW_MS = 5 \* 60 \* 1000/);
  assert.match(tracker, /Number\(window\.sessionStorage\.getItem\(key\)\) > Date\.now\(\)/);
  assert.match(tracker, /sessionKey: viewSessionKey\(\)/);
  assert.match(tracker, /if \(result\?\.ok !== true\) return/);
});

test("view endpoint counts product visits atomically and excludes the product owner", () => {
  const route = source("app/api/analytics/events/route.ts");
  assert.match(route, /PRODUCT_VIEW: "product"/);
  assert.match(route, /NEED_VIEW: "need"/);
  assert.match(route, /CAMPAIGN_VIEW: "campaign"/);
  assert.match(route, /PRODUCT_VIEW: 5 \* 60/);
  assert.match(route, /CAMPAIGN_VIEW: 5 \* 60/);
  assert.match(route, /NEED_VIEW: 5 \* 60/);
  assert.match(route, /productOwnerId === actorUserId/);
  assert.match(route, /membership\?\.status === "active"/);
  assert.match(route, /await tx\.analyticsEvent\.create/);
  assert.match(route, /await tx\.product\.update\(\{ where: \{ id: resolvedEntityId \}, data: \{ viewCount: \{ increment: 1 \} \} \}\)/);
});
