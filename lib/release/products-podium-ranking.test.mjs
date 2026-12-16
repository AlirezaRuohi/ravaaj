import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("products page renders a database-backed responsive top-three podium before filters", async () => {
  const page = await read("app/products/page.tsx");
  const client = await read("app/products/ProductListClient.tsx");

  assert.match(page, /sort:\s*"popular"/);
  assert.match(page, /dbListProducts\(\{ page: 1, pageSize: PODIUM_SIZE, sort: "popular" \}\)/);
  assert.match(page, /category \|\| kindGroup \? getGlobalTopProducts\(\)/);
  assert.match(page, /globalTopProducts \?\? initial\.products\.slice\(0, PODIUM_SIZE\)/);
  assert.match(page, /initialTopProducts=\{topProducts\}/);

  const podiumIndex = client.indexOf("<TopProductsPodium products={topProducts} />");
  const filtersIndex = client.indexOf("<FiltersSection");
  assert.ok(podiumIndex >= 0 && filtersIndex >= 0 && podiumIndex < filtersIndex, "podium must appear before the filters/product list");

  assert.match(client, /function TopProductsPodium/);
  assert.match(client, /sm:grid-cols-2/);
  assert.match(client, /lg:grid-cols-3/);
  assert.match(client, /lg:order-2 lg:-translate-y-5/);
  assert.doesNotMatch(client, /function HotProducts/);
});

test("podium ranking stays global and refreshes after support changes", async () => {
  const client = await read("app/products/ProductListClient.tsx");

  assert.match(client, /\/api\/products\?page=1&pageSize=3&sort=popular&includeTotal=false"[^}]*referrerPolicy: "no-referrer"/);
  assert.match(client, /if \(initialCategory\) params\.set\("category", initialCategory\)/);
  assert.match(client, /href="\/categories"[^>]*>همه دسته‌بندی‌ها/);
  assert.match(client, /href="\/products#products-list"[^>]*>حذف فیلتر دسته‌بندی/);
  assert.match(client, /setTopProducts\(payload\.products\.map\(apiToProduct\)\.sort\(\(a, b\) => a\.rank - b\.rank\)\.slice\(0, 3\)\)/);
  assert.match(client, /if \(type === "support" && typeof active === "boolean"\) void onRankingSignalChange\?\.\(\)/);
  assert.doesNotMatch(client, /growthRank - b\.growthRank/);
});

test("displayed product rank uses the same public discussion and publication tie-break rules as popular ordering", async () => {
  const ranking = await read("lib/data/ranking.ts");
  const products = await read("lib/data/products.ts");

  assert.match(ranking, /deletedAt:\s*null, moderationStatus:\s*"published"/);
  assert.match(ranking, /createdAt:\s*p\.publishedAt \?\? p\.createdAt/);
  assert.match(products, /COALESCE\(p\."publishedAt", p\."createdAt"\) DESC/);
  assert.match(products, /COALESCE\(i\.votes, 0\) \* 5/);
  assert.match(products, /COALESCE\(i\.supports, 0\) \* 4/);
  assert.match(products, /COALESCE\(d\.discussions, 0\) \* 3/);
});
