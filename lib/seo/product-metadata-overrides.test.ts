import assert from "node:assert/strict";
import test from "node:test";
import { getProductMetadataOverride } from "./product-metadata-overrides";

const cases = [
  ["آشپزخانه-من", "برنامه‌ریزی غذایی"],
  ["ساخت-نرم‌افزار-با-هوش-مصنوعی", "طراحی اپلیکیشن با هوش مصنوعی"],
  ["taskflow", "مدیریت پروژه"],
  ["toranj-virtual-exhibition", "تور و معرفی آنلاین کسب‌وکارها"],
] as const;

test("short product taglines receive accurate search descriptions", () => {
  for (const [slug, expectedTerm] of cases) {
    const override = getProductMetadataOverride(slug);
    assert.ok(override, slug);
    assert.ok(override.description.includes(expectedTerm), slug);
    assert.ok(override.description.length >= 70 && override.description.length <= 160, slug);
  }
});

test("unlisted products keep their existing metadata source", () => {
  assert.equal(getProductMetadataOverride("unlisted-product"), undefined);
});
