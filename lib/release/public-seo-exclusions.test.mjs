import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("known temporary test need is not advertised as a public result", () => {
  const sitemap = read("app/sitemap.ts");
  const needs = read("lib/data/needs.ts");
  const layout = read("app/needs/[slug]/layout.tsx");
  assert.match(sitemap, /item\.slug !== "آزمون-موقت-بررسی-فرم-نیاز"/);
  assert.match(needs, /row\.slug === "آزمون-موقت-بررسی-فرم-نیاز" && !isOwner/);
  assert.match(layout, /need\.slug === "آزمون-موقت-بررسی-فرم-نیاز"/);
  assert.match(layout, /robots: \{ index: false, follow: false \}/);
  assert.match(layout, /need\.slug !== "آزمون-موقت-بررسی-فرم-نیاز"/);
});

test("confirmed test content is excluded from public SEO and listings", () => {
  const sitemap = read("app/sitemap.ts");
  const needs = read("lib/data/needs.ts");
  const campaigns = read("lib/data/campaigns.ts");
  const needLayout = read("app/needs/[slug]/layout.tsx");
  const rootLayout = read("app/layout.tsx");
  assert.ok(sitemap.includes('item.title !== "ابزار ساخت فاکتور آنلاین برای فریلنسرها"'));
  assert.ok(sitemap.includes('item.slug !== "اپ-مدیریت-نوبت"'));
  assert.ok(needs.includes('row.title === "ابزار ساخت فاکتور آنلاین برای فریلنسرها" && !isOwner'));
  assert.ok(campaigns.includes('c."slug" <> ${"اپ-مدیریت-نوبت"}'));
  assert.ok(campaigns.includes('if (slug === "اپ-مدیریت-نوبت") return null'));
  assert.ok(needLayout.includes('notFound()'));
  assert.doesNotMatch(rootLayout, /SearchAction/);
});

test("product page identifies its parent website and publisher without assigning a false product brand", () => {
  const product = read("app/products/[slug]/page.tsx");
  assert.match(product, /isPartOf: \{ "@id": `\$\{siteUrl\}#website` \}/);
  assert.match(product, /publisher: \{ "@id": `\$\{siteUrl\}#organization` \}/);
  assert.doesNotMatch(product, /brand: \{ "@id": `\$\{siteUrl\}#organization` \}/);
});
