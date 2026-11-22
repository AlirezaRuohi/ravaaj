import assert from "node:assert/strict";
import test from "node:test";
import { getFeaturedProductSeo } from "./featured-product-seo";

const cases = [
  ["کوییز-آف-ترونز-quiz-of-thrones", "کوییز آف ترونز | Quiz of thrones", "دانستنی"],
  ["زرین-چارت", "زرین چارت", "طلا"],
  ["فولیتا", "فولیتا", "هوش مصنوعی"],
] as const;

test("each verified product gets distinct search-intent metadata and meaningful copy", () => {
  const titles = new Set<string>();
  for (const [slug, name, term] of cases) {
    const item = getFeaturedProductSeo(slug, name);
    assert.ok(item, slug);
    assert.ok(item.title.includes(term), slug);
    assert.ok(item.description.length >= 90 && item.description.length <= 170, slug);
    assert.ok(item.heading.length > 20, slug);
    assert.equal(item.benefits.length, 3, slug);
    assert.ok(item.evaluation.length > 30, slug);
    titles.add(item.title);
  }
  assert.equal(titles.size, cases.length);
});

test("exact slug AND verified product identity are both required", () => {
  assert.equal(getFeaturedProductSeo("فولیتا", "یک محصول دیگر"), undefined);
  assert.equal(getFeaturedProductSeo("فولیتا-آزمایشی", "فولیتا"), undefined);
  assert.equal(getFeaturedProductSeo("زرین-چارت", "زرین چارت تست"), undefined === getFeaturedProductSeo("زرین-چارت", "زرین چارت تست"), true);
  assert.equal(getFeaturedProductSeo("unknown", "محصول جدید"), undefined);
  assert.ok(getFeaturedProductSeo("زرین-چارت", "زرین‌چارت"));
});
