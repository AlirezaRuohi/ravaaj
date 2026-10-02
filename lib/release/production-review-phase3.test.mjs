import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("phase 3 public integrity removes technical copy and nested main landmarks", () => {
  const products = read("app/products/ProductListClient.tsx");
  const search = read("components/ravaj-search-page.tsx");
  const homeStats = read("components/Sections/HomeCommunityStatsSection.tsx");

  assert.doesNotMatch(products, /<main\b/);
  assert.doesNotMatch(search, /<main\b/);
  assert.doesNotMatch(products, /اگر محصولی در دیتابیس/);
  assert.doesNotMatch(homeStats, /جایگزین اعداد و نظرهای نمایشی/);
  assert.doesNotMatch(search, /در حال دیدن .* هستی/);
  assert.match(search, /numberFa\.format\(resultCount\)/);
});

test("phase 3 counts only operationally active public campaigns", () => {
  const homepage = read("lib/data/homepage-cms.ts");
  assert.match(homepage, /lifecycleStatus:\s*"active"/);
  assert.match(homepage, /endAt:\s*\{\s*gt:\s*new Date\(\)/);
});

test("phase 3 accessibility and Persian-number presentation contracts are explicit", () => {
  const profile = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
  const detail = read("components/products/RavajProductDetailPage.tsx");
  assert.match(profile, /aria-label="بازگشت به حساب من"/);
  assert.match(detail, /\(activeIndex \+ 1\)\.toLocaleString\("fa-IR"\)/);
  assert.match(detail, /totalImages\.toLocaleString\("fa-IR"\)/);
});

test("phase 3 keeps suspicious public content in an owner-review queue instead of guessing replacements", () => {
  const review = read("docs/production-content-review-2026-10-02.md");
  assert.match(review, /شارژ ساختمان/);
  assert.match(review, /کیف چرمی مینیمال/);
  assert.match(review, /نباید خودکار حذف/);
});
