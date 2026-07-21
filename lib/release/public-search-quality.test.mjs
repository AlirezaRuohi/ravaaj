import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (path) => fs.readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("public search exposes real media and bounded card copy", () => {
  const data = read("lib/data/public-search.ts");
  const cards = read("components/ravaj-search/cards.tsx");
  const types = read("lib/search-types.ts");

  assert.match(types, /imageUrl\?:\s*string\s*\|\s*null/);
  assert.match(data, /firstMediaUrl\(p\.coverImage\)/);
  assert.match(data, /c\.mediaItems\.find\(\(item\) => item\.role === "cover"/);
  assert.match(data, /compactLabel\(c\.type, "همراهی رواج"\)/);
  assert.match(data, /description:\s*searchExcerpt\(c\.summary, c\.description/);
  assert.match(cards, /<ResilientImage/);
  assert.match(cards, /line-clamp-2/);
  assert.match(cards, /line-clamp-3/);
});

test("public search normalizes Persian text and uses indexed fuzzy ranking", () => {
  const search = read("lib/data/public-search.ts");
  const normalization = read("lib/search/normalization.ts");
  const migration = read("prisma/migrations/20260721180000_improve_public_search_relevance/migration.sql");

  assert.match(normalization, /replace\(\/\[يى\]\/g, "ی"\)/);
  assert.match(normalization, /replace\(\/ك\/g, "ک"\)/);
  assert.match(normalization, /searchTextSimilarity/);
  assert.match(search, /search_title_normalized/);
  assert.match(search, /word_similarity/);
  assert.match(search, /similarity\(/);
  assert.match(migration, /CREATE EXTENSION IF NOT EXISTS pg_trgm/);
  assert.match(migration, /gin_trgm_ops/);
  assert.match(migration, /GENERATED ALWAYS AS/);
});
