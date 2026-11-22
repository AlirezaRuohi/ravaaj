import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getVerifiedProductSearchSnippet, type SearchIntentProduct } from "./featured-product-intent";

const fixtures: SearchIntentProduct[] = [
  {
    slug: "کوییز-آف-ترونز-quiz-of-thrones",
    name: "کوییز آف ترونز | Quiz of thrones",
    tagline: "یک بازی آنلاین و رقابتی در سبک بازی‌های دانستنی",
    description: "بازیکنان در دوئل یک‌به‌یک و تورنمنت چندنفره به سوالات دانستنی پاسخ می‌دهند.",
  },
  {
    slug: "زرین-چارت",
    name: "زرین چارت",
    tagline: "پلتفرم فارسی نمایش قیمت طلا و دلار با نمودار و تحلیل تکنیکال",
    description: "نمودارهای طلا، ارز و رمزارز و ابزارهای تحلیل بازار",
  },
  {
    slug: "فولیتا",
    name: "فولیتا",
    tagline: "از یک ایده تا یک کسب‌وکار دیجیتال",
    description: "ساخت کتاب و فایل PDF با هوش مصنوعی و فروشگاه اختصاصی",
  },
];

test("only the three verified products receive search-intent titles and snippets", () => {
  const expected = ["کوییز آف ترونز", "زرین چارت", "فولیتا"];
  fixtures.forEach((fixture, index) => {
    const snippet = getVerifiedProductSearchSnippet(fixture);
    assert.ok(snippet, fixture.slug);
    assert.ok(snippet.title.includes(expected[index]));
    assert.ok(snippet.title.endsWith(" | رواج"));
    assert.ok(snippet.description.includes(expected[index]));
    assert.ok(snippet.guideLabel.includes("راهنمای"));
    assert.ok(snippet.title.length <= 75);
    assert.ok(snippet.description.length >= 100 && snippet.description.length <= 175);
  });
});

test("edited, removed or repurposed product names/content cannot retain stale promises", () => {
  for (const fixture of fixtures) {
    assert.equal(getVerifiedProductSearchSnippet({ ...fixture, slug: "other-product" }), null);
    assert.equal(getVerifiedProductSearchSnippet({ ...fixture, name: "محصول نامرتبط" }), null);
    assert.equal(getVerifiedProductSearchSnippet({ ...fixture, description: "", tagline: "" }), null);
  }
  assert.equal(getVerifiedProductSearchSnippet({
    slug: "زرین-چارت", name: "زرین چارت",
    description: "خدمات فروش پوشاک و سفارش آنلاین بدون نمودار بازار",
  }), null);
});

test("metadata retains the dynamic canonical and indexing decisions", () => {
  const source = readFileSync("app/products/[slug]/page.tsx", "utf8");
  assert.match(source, /getCanonicalProductUrl\(product\.slug\)/);
  assert.match(source, /publicProductIndexingDecision\(product\)\.indexable/);
  assert.match(source, /searchSnippet\?\.title/);
  assert.match(source, /searchSnippet\?\.description/);
  assert.match(source, /getVerifiedProductSearchSnippet\(product\)/);
  assert.match(source, /searchSnippet\.guideLabel/);
});

test("evergreen discovery guide links to all three verified products", () => {
  const guide = readFileSync("app/guide/discover-iranian-digital-tools/page.tsx", "utf8");
  for (const fixture of fixtures) {
    assert.ok(guide.includes(`href: "/products/${fixture.slug}"`), fixture.slug);
  }
  assert.match(guide, /dateModified: "2026-11-22"/);
  assert.match(guide, /verified-product-examples/);
});
