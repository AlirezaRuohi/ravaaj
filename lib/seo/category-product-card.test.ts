import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(path, "utf8");

test("category detail uses the directory product card with real public summaries", () => {
  const page = read("app/categories/products/[slug]/page.tsx");
  const grid = read("app/categories/products/[slug]/CategoryProductGrid.tsx");
  assert.ok(page.includes("dbListProductsBySlugs(qualified.products.map((product) => product.slug))"));
  assert.ok(page.includes("<CategoryProductGrid products={products} categorySlug={hub.slug} />"));
  assert.ok(page.includes("hasEnoughCategoryContent(products)"));
  assert.ok(grid.includes('from "@/app/products/ProductListClient"'));
  assert.ok(grid.includes("product={apiToProduct(product, index)}"));
  assert.ok(grid.includes('placement="category"'));
  assert.ok(grid.includes("key={product.slug}"));
  assert.ok(!page.includes("min-h-[248px]"));
});

test("exact-slug card hydration shares public visibility, covers and publisher data", () => {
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
  const card = read("app/products/ProductListClient.tsx");
  assert.ok(card.includes('placementId = "products-grid"'));
  assert.ok(card.includes("data-product-placement-id={placementId}"));
});
