import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("the internal search page is crawlable but not eligible for search indexing", () => {
  const page = readFileSync("app/search/page.tsx", "utf8");
  assert.match(page, /robots:\s*\{\s*index:\s*false,\s*follow:\s*true\s*\}/);
});

test("the operational status page is not eligible for search indexing", () => {
  const layout = readFileSync("app/status/layout.tsx", "utf8");
  assert.match(layout, /robots:\s*\{\s*index:\s*false,\s*follow:\s*true\s*\}/);
});

test("non-indexable utility pages are excluded from the XML sitemap", () => {
  const sitemap = readFileSync("app/sitemap.ts", "utf8");
  assert.doesNotMatch(sitemap, /url:\s*`\$\{SITE_URL\}\/search`/);
  assert.doesNotMatch(sitemap, /url:\s*`\$\{SITE_URL\}\/status`/);
  assert.match(sitemap, /url:\s*`\$\{SITE_URL\}\/products`/);
});
