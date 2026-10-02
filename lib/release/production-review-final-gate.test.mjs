import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("final production-review gate retains every phase contract", () => {
  for (const phase of [1, 2, 3, 4]) {
    const source = read(`lib/release/production-review-phase${phase}.test.mjs`);
    assert.match(source, /test\(/, `phase ${phase} release contract must remain executable`);
  }
});

test("final gate blocks known public regressions from the review", () => {
  const products = read("app/products/ProductListClient.tsx");
  const search = read("components/ravaj-search-page.tsx");
  const stats = read("components/Sections/HomeCommunityStatsSection.tsx");
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");
  assert.doesNotMatch(products, /اگر محصولی در دیتابیس/);
  assert.doesNotMatch(search, /<main\b/);
  assert.doesNotMatch(products, /<main\b/);
  assert.doesNotMatch(stats, /جایگزین اعداد و نظرهای نمایشی/);
  assert.doesNotMatch(dashboard, /درگاه فعلی در محیط غیرعملیاتی اجرا می‌شود/);
});

test("final gate keeps taxonomy, active-campaign and Plus presentation contracts", () => {
  const policy = read("lib/products/submission-policy.ts");
  const homepage = read("lib/data/homepage-cms.ts");
  const avatar = read("components/identity/IdentityAvatar.tsx");
  assert.match(policy, /PRODUCT_MAX_TAGS = 3/);
  assert.match(policy, /PRODUCT_APPLICATION_CATEGORIES/);
  assert.match(homepage, /lifecycleStatus:\s*"active"/);
  assert.match(avatar, /<PlusBadge avatar/);
});

test("final gate explicitly preserves manual acceptance boundaries", () => {
  const acceptance = read("docs/production-review-final-acceptance-2026-10-02.md");
  const contentReview = read("docs/production-content-review-2026-10-02.md");
  assert.match(acceptance, /F12/);
  assert.match(acceptance, /C1/);
  assert.match(acceptance, /C3/);
  assert.match(acceptance, /I01\/I03\/I04\/I06\/I07/);
  assert.match(acceptance, /Preview نهایی باید READY/);
  assert.match(contentReview, /نباید خودکار حذف/);
});
