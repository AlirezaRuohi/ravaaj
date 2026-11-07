import assert from "node:assert/strict";
import test from "node:test";
import {
  DIGITAL_PRODUCT_KINDS,
  INDEXABLE_DIGITAL_PRODUCT_FILTER,
  isIndexableDigitalProduct,
  isNonDigitalProduct,
} from "./digital-products";

test("declared digital kinds are indexable and present in the sitemap SQL filter", () => {
  const filter = JSON.stringify(INDEXABLE_DIGITAL_PRODUCT_FILTER);
  for (const kind of DIGITAL_PRODUCT_KINDS) {
    assert.equal(isIndexableDigitalProduct({ kind }), true, kind);
    assert.ok(filter.includes(`"${kind}"`), `sitemap filter omits ${kind}`);
  }
  for (const kind of ["ai", "plugin", "api", "mvp"]) {
    assert.equal(isIndexableDigitalProduct({ kind: kind.toUpperCase() }), true);
  }
});

test("non-digital kinds override even a digital category", () => {
  for (const kind of ["physical", "hardware", "service", "services"]) {
    const product = { kind, category: "ابزار دیجیتال" };
    assert.equal(isNonDigitalProduct(product), true);
    assert.equal(isIndexableDigitalProduct(product), false);
  }
});

test("unknown kinds remain noindex unless assigned an explicit digital category", () => {
  assert.equal(isIndexableDigitalProduct({ kind: "unknown", category: "نامشخص" }), false);
  assert.equal(isIndexableDigitalProduct({ kind: "unknown", category: "ابزار دیجیتال" }), true);
});
