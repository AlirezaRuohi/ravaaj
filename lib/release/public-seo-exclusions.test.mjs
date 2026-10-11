import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("test records follow normal publication rules without hard-coded hiding", () => {
  const paths = [
    "lib/data/needs.ts",
    "lib/data/campaigns.ts",
    "app/sitemap.ts",
    "app/needs/[slug]/layout.tsx",
    "lib/data/homepage-cms.ts",
  ];
  for (const path of paths) {
    const source = read(path);
    assert.doesNotMatch(source, /آزمون-موقت-بررسی-فرم-نیاز|ابزار ساخت فاکتور آنلاین برای فریلنسرها|اپ-مدیریت-نوبت/, path);
  }
});

test("website structured data retains the independent AEO cleanup", () => {
  assert.doesNotMatch(read("app/layout.tsx"), /SearchAction/);
});

test("product page identifies its parent website and publisher without assigning a false product brand", () => {
  const product = read("app/products/[slug]/page.tsx");
  assert.match(product, /isPartOf: \{ "@id": `\$\{siteUrl\}#website` \}/);
  assert.match(product, /publisher: \{ "@id": `\$\{siteUrl\}#organization` \}/);
  assert.doesNotMatch(product, /brand: \{ "@id": `\$\{siteUrl\}#organization` \}/);
});
