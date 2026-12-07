import assert from "node:assert/strict";
import test from "node:test";
import { getProductMetadataOverride } from "./product-metadata-overrides";

const slugs = [
  "آشپزخانه-من",
  "تقویم-هوشمند-برهه",
  "ساخت-نرمافزار-با-هوش-مصنوعی",
  "taskflow",
  "toranj-virtual-exhibition",
] as const;

test("known short product snippets receive accurate, useful descriptions", () => {
  for (const slug of slugs) {
    const item = getProductMetadataOverride(slug);
    assert.ok(item, slug);
    assert.ok(item.description.length >= 90 && item.description.length <= 160, slug);
  }
});

test("Persian zero-width non-joiner differences do not break product metadata lookup", () => {
  assert.deepEqual(
    getProductMetadataOverride("ساخت-نرم‌افزار-با-هوش-مصنوعی"),
    getProductMetadataOverride("ساخت-نرمافزار-با-هوش-مصنوعی"),
  );
});
