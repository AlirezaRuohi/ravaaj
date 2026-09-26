import assert from "node:assert/strict";
import test from "node:test";
import { inferDiscoveryPlacement } from "./browser";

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
