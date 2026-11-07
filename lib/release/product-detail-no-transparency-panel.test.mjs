import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// The public product detail component is shared by all product pages.
const detail = readFileSync(new URL("../../components/products/RavajProductDetailPage.tsx", import.meta.url), "utf8");
const quality = readFileSync(new URL("../../lib/seo/product-content-quality.ts", import.meta.url), "utf8");
const productPage = readFileSync(new URL("../../app/products/[slug]/page.tsx", import.meta.url), "utf8");

test("all product detail pages omit the entire public product-transparency panel", () => {
  for (const forbidden of [
    "ProductTransparencyCard",
    "product-data-transparency",
    "شفافیت اطلاعات محصول",
    "اطلاعاتی که هنوز برای معرفی کامل ثبت نشده‌اند",
    "productContentChecklist",
  ]) {
    assert.equal(detail.includes(forbidden), false, forbidden);
  }
  assert.match(productPage, /RavajProductDetailPage/);
});

test("removing the public panel preserves product content, FAQs, related products and SEO checks", () => {
  assert.match(detail, /<ProductHeroCard/);
  assert.match(detail, /<Tabs /);
  assert.match(detail, /<FaqTab /);
  assert.match(detail, /<SimilarProductsTab /);
  assert.match(quality, /export function productContentChecklist/);
  assert.match(quality, /export function publicProductIndexingDecision/);
});
