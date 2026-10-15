import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("phase 9 public catalog shows only known digital kinds without deleting legacy rows", () => {
  const policy = read("lib/seo/digital-products.ts");
  const products = read("lib/data/products.ts");
  assert.match(policy, /INDEXABLE_DIGITAL_PRODUCT_FILTER/);
  assert.match(policy, /DIGITAL_PRODUCT_KINDS/);
  assert.match(policy, /NON_DIGITAL_PRODUCT_KINDS/);
  assert.match(policy, /isIndexableDigitalProduct/);
  assert.match(products, /INDEXABLE_DIGITAL_PRODUCT_FILTER, \.\.\.and/);
  assert.match(products, /Prisma\.sql`p\.status::text IN/);
  assert.match(products, /NOT IN \(\$\{Prisma\.join\(\[\.\.\.NON_DIGITAL_PRODUCT_KINDS\]\)\}\)/);
  assert.match(products, /IN \(\$\{Prisma\.join\(\[\.\.\.DIGITAL_PRODUCT_KINDS\]\)\}\)/);
  assert.match(products, /dbCountProducts\(options/);
  assert.match(products, /orderedProductIds\(options/);
  const listScope = products.slice(
    products.indexOf("function productListSqlConditions"),
    products.indexOf("const publicProductListSelect"),
  );
  assert.ok(listScope.length > 0);
  assert.doesNotMatch(listScope, /deleteMany\(\{|updateMany\(\{\s*where:\s*\{\s*kind:/);
});

test("phase 9 sitemap and product metadata agree with public digital listing", () => {
  const sitemap = read("app/sitemap.ts");
  const detail = read("app/products/[slug]/page.tsx");
  const robots = read("app/robots.ts");
  const pricing = read("app/pricing/page.tsx");
  const collection = read("app/products/seo-data.ts");
  const list = read("app/products/page.tsx");
  assert.match(sitemap, /AND: \[INDEXABLE_DIGITAL_PRODUCT_FILTER\]/);
  assert.match(sitemap, /status: \{ in: \[\.\.\.PUBLIC_REVIEW_STATUSES\] \}/);
  assert.match(detail, /isIndexableDigitalProduct\(product\)/);
  assert.match(detail, /index: indexable/);
  assert.match(detail, /dbGetProductBySlug\(decodeSlug\(slug\)\)/);
  assert.match(detail, /"@type": "Product"/);
  assert.match(detail, /"@type": "BreadcrumbList"/);
  assert.match(list, /withProductsItemList\(initial.products\)/);
  assert.match(collection, /"@type": "ItemList"/);
  assert.match(pricing, /index: false, follow: false/);
  assert.match(robots, /sitemap:/);
  assert.doesNotMatch(robots, /"\/pricing"/);
});

test("phase 9 public category and FAQ copy no longer advertise physical merchandise", () => {
  const home = read("components/Sections/DasteBandiSection.tsx");
  const catalog = read("app/products/ProductListClient.tsx");
  const faq = read("data/faq-data.ts");
  const seo = read("app/products/seo-data.ts");
  assert.match(home, /title: "آموزش و یادگیری"/);
  assert.match(home, /category=\(\?:physical\|hardware\)/);
  assert.match(catalog, /سرویس‌های SaaS/);
  assert.doesNotMatch(catalog, /"محصول فیزیکی"|"سخت‌افزار"/);
  assert.doesNotMatch(seo, /کنار محصولات فیزیکی/);
  assert.match(faq, /محصولات فیزیکی جدید پذیرفته نمی‌شوند/);
  assert.doesNotMatch(faq, /رواج می‌تواند محصولات دیجیتال، فیزیکی/);
});

test("phase 9 homepage LCP hero loads responsive local variants at high priority", () => {
  const hero = read("components/Banner/banner.tsx");
  const image = read("components/media/ResilientImage.tsx");
  const home = read("app/page.tsx");
  assert.match(hero, /fetchPriority="high"/);
  assert.match(hero, /loading="eager"/);
  assert.match(hero, /optimizeManagedMedia/);
  assert.match(hero, /sizes="\(max-width: 1279px\) 100vw, 50vw"/);
  assert.match(image, /const canOptimize = optimizeManagedMedia/);
  assert.match(image, /getImageProps/);
  assert.match(image, /loading: props\.loading \?\? "lazy"/);
  assert.match(home, /revalidate = 60/);
});
