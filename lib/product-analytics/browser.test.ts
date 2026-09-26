import assert from "node:assert/strict";
import test from "node:test";
import { inferDiscoveryPlacement, productAnalyticsRetryDelayMs } from "./browser";

test("maps public product discovery surfaces to explicit placements", () => {
  assert.equal(inferDiscoveryPlacement("/"), "home");
  assert.equal(inferDiscoveryPlacement("/products"), "products");
  assert.equal(inferDiscoveryPlacement("/products", "?q=crm"), "search");
  assert.equal(inferDiscoveryPlacement("/search", "?q=crm"), "search");
  assert.equal(inferDiscoveryPlacement("/categories"), "category");
  assert.equal(inferDiscoveryPlacement("/makers/acme"), "maker");
  assert.equal(inferDiscoveryPlacement("/products/a-product"), "related");
  assert.equal(inferDiscoveryPlacement("/about"), "unknown");
});


test("analytics retry backoff is bounded and monotonic", () => {
  assert.equal(productAnalyticsRetryDelayMs(1), 2_000);
  assert.equal(productAnalyticsRetryDelayMs(2), 4_000);
  assert.equal(productAnalyticsRetryDelayMs(3), 8_000);
  assert.ok(productAnalyticsRetryDelayMs(7) > productAnalyticsRetryDelayMs(3));
  assert.equal(productAnalyticsRetryDelayMs(20), 256_000);
  assert.ok(productAnalyticsRetryDelayMs(20) <= 5 * 60 * 1000);
});
