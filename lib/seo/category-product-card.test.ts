import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(path, "utf8");

test("category page uses a simple visual product preview with real product data", () => {
  const page = read("app/categories/products/[slug]/page.tsx");
  const grid = read("app/categories/products/[slug]/CategoryProductGrid.tsx");
  assert.ok(page.includes("dbListProductsBySlugs(qualified.products.map((product) => product.slug))"));
  assert.ok(page.includes("<CategoryProductGrid products={products} />"));
  assert.ok(page.includes("hasEnoughCategoryContent(products)"));
  assert.ok(grid.includes('from "@/components/media/ResilientImage"'));
  assert.ok(grid.includes("src={product.cover}"));
  assert.ok(grid.includes("href={`/products/${product.slug}`}"));
  assert.ok(grid.includes("{product.name}"));
  assert.ok(grid.includes("{product.tagline || product.description"));
  assert.ok(grid.includes("مشاهده محصول"));
  assert.doesNotMatch(grid, /supportCount|followerCount|discussionCount|useEntityInteraction|Bookmark|StatItem/);
  assert.ok(!page.includes("min-h-[248px]"));
});

test("exact-slug hydration uses public product data and preserves the curated order", () => {
  const source = read("lib/data/products.ts");
  const start = source.indexOf("export async function dbListProductsBySlugs");
  const end = source.indexOf("async function summarizePublicProductRows", start);
  assert.ok(start >= 0 && end > start);
  const loader = source.slice(start, end);
  assert.ok(loader.includes("...publicProductWhere({})"));
  assert.ok(loader.includes("slug: { in: unique }"));
  assert.ok(loader.includes("select: publicProductListSelect"));
  assert.ok(loader.includes("position.get(a.slug)"));
  assert.ok(loader.includes("return summarizePublicProductRows(rows)"));
  assert.ok(source.includes("cover: resolveProductCover(p.coverImage, p.gallery, meta)"));
});
