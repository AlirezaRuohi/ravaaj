import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("products page keeps the native featured placement hidden until admin control is connected", async () => {
  const page = await read("app/products/page.tsx");
  const client = await read("app/products/ProductListClient.tsx");

  assert.match(page, /const FEATURED_PLACEMENT_ENABLED = false/);
  assert.match(page, /const FEATURED_PLACEMENT_AUTO_LIMIT = 8/);
  assert.match(page, /merged\.slice\(3, 3 \+ FEATURED_PLACEMENT_AUTO_LIMIT\)/);
  assert.match(page, /const FEATURED_PLACEMENT_ENABLED = false/);
  assert.match(page, /initialSponsoredProducts=\{initial\.sponsoredProducts\}/);

  const podiumIndex = client.indexOf("<TopProductsPodium products={topProducts} />");
  const sponsoredIndex = client.indexOf("<SponsoredProductsRail products={sponsoredProducts} />");
  const filtersIndex = client.indexOf("<FiltersSection");

  assert.ok(
    podiumIndex >= 0 && sponsoredIndex > podiumIndex && filtersIndex > sponsoredIndex,
    "featured placement must render after the organic podium and before filters",
  );

  assert.match(client, /function SponsoredProductsRail/);
  assert.match(client, /ravaj-sponsored-rail/);
  assert.match(client, /snap-x snap-mandatory/);
  assert.match(client, /overflow-x-auto/);
  assert.match(client, /rail\.scrollBy/);
  assert.match(client, /<Megaphone/);
  assert.doesNotMatch(client, /previewMode/);
  assert.doesNotMatch(client, /انتخاب خودکار/);
  assert.doesNotMatch(client, />\s*پیش‌نمایش\s*</);
});
