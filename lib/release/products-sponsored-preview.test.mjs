import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("products page shows the temporary native sponsored rail between podium and filters", async () => {
  const page = await read("app/products/page.tsx");
  const client = await read("app/products/ProductListClient.tsx");

  assert.match(page, /const SPONSORED_PREVIEW_ENABLED = true/);
  assert.match(page, /const SPONSORED_PREVIEW_LIMIT = 4/);
  assert.match(page, /products\.slice\(3, 3 \+ SPONSORED_PREVIEW_LIMIT\)/);
  assert.match(page, /initialSponsoredProducts=\{initial\.sponsoredProducts\}/);

  const podiumIndex = client.indexOf("<TopProductsPodium products={topProducts} />");
  const sponsoredIndex = client.indexOf("<SponsoredProductsRail products={sponsoredProducts} previewMode />");
  const filtersIndex = client.indexOf("<FiltersSection");

  assert.ok(
    podiumIndex >= 0 && sponsoredIndex > podiumIndex && filtersIndex > sponsoredIndex,
    "sponsored rail must render after the organic podium and before filters",
  );

  assert.match(client, /function SponsoredProductsRail/);
  assert.match(client, /snap-x snap-mandatory/);
  assert.match(client, /lg:grid-cols-4/);
  assert.match(client, /previewMode \? "پیش‌نمایش" : "ویژه پولی"/);
  assert.match(client, /انتخاب خودکار/);
});
