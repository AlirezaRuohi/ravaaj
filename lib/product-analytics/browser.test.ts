import assert from "node:assert/strict";
import test from "node:test";
import { inferDiscoveryPlacement, nextProductAnalyticsRetryDelayMs, productAnalyticsRetryDelayMs } from "./browser";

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

test("pending event retries use their stored deadline without generating new ids", () => {
  const originalStorage = globalThis.localStorage;
  const records = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => { records.set(key, value); },
    removeItem: (key: string) => { records.delete(key); },
  } as Storage;
  try {
    assert.equal(nextProductAnalyticsRetryDelayMs(10_000), null);
    records.set("rawag.analytics.pending-events.v1", JSON.stringify([
      { event: { eventId: "same-event" }, attempts: 2, nextAttemptAt: 14_000 },
      { event: { eventId: "other-event" }, attempts: 1, nextAttemptAt: 12_000 },
    ]));
    assert.equal(nextProductAnalyticsRetryDelayMs(10_000), 2_000);
    assert.equal(nextProductAnalyticsRetryDelayMs(15_000), 0);
  } finally {
    if (originalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
    else globalThis.localStorage = originalStorage;
  }
});
