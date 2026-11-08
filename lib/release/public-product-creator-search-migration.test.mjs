import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(path, "utf8");

test("public product search generated columns must exclude private creatorName", () => {
  const migration = read("prisma/migrations/20261108013000_remove_private_product_creator_from_search/migration.sql");
  assert.match(migration, /ALTER COLUMN search_document SET EXPRESSION AS/);
  assert.match(migration, /ALTER COLUMN search_text_normalized SET EXPRESSION AS/);
  const ddl = migration.slice(migration.indexOf("ALTER TABLE products"));
  assert.doesNotMatch(ddl, /creatorName/);
  assert.match(ddl, /COALESCE\(title, ''\)/);
  assert.match(ddl, /COALESCE\(tags::text, ''\)/);
  const listings = read("lib/data/products.ts");
  const search = read("lib/data/public-search.ts");
  assert.doesNotMatch(listings, /OR COALESCE\(p\."creatorName"/);
  assert.doesNotMatch(listings, /\{ creatorName: \{ contains: query/);
  assert.doesNotMatch(search, /p\.creatorName/);
});
