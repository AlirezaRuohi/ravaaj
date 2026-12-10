import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { publicListingIndexMetadata, shouldNoindexPublicUrl } from "./indexing-policy";

test("internal search and status always noindex including empty and invalid search", () => {
  for (const path of ["/search", "/search/", "/status"]) {
    for (const keys of [[], ["q"], ["q", "category", "view", "sort"], ["unknown"], ["utm_source"]]) {
      assert.equal(shouldNoindexPublicUrl(path, keys), true);
    }
  }
});
test("interactive list variants are noindex, clean lists and tracking-only variants remain indexable", () => {
  for (const path of ["/products", "/needs", "/hamrahi", "/categories", "/ranking", "/weekly-discovery", "/blog"]) {
    assert.equal(shouldNoindexPublicUrl(path), false);
    assert.equal(shouldNoindexPublicUrl(path, ["utm_source", "gclid", "_rsc"]), false);
    for (const keys of [["category"], ["page"], ["sort"], ["view"], ["q", "utm_source"], ["unknown"], ["page", "page"]]) {
      assert.equal(shouldNoindexPublicUrl(path, keys), true);
    }
  }
});
test("detail routes, curated categories, home, APIs and private security policies are untouched", () => {
  for (const path of ["/", "/products/pixban", "/needs/real-need", "/hamrahi/example", "/categories/products/design-content", "/blog/article", "/guide", "/api/search/items", "/admin", "/search-other", "/search/path"]) {
    assert.equal(shouldNoindexPublicUrl(path, ["q", "page"]), false);
  }
});
test("list metadata and HTTP header share the same decision; sitemap and crawler access preserved", () => {
  assert.deepEqual(publicListingIndexMetadata("/products", { utm_source: "newsletter" }), {});
  assert.deepEqual(publicListingIndexMetadata("/needs", { sort: "newest" }), { robots: { index: false, follow: true, googleBot: { index: false, follow: true } }, alternates: { canonical: "/needs" } });
  const proxy = readFileSync("proxy.ts", "utf8");
  assert.match(proxy, /shouldNoindexPublicUrl\(normalizedPath, request\.nextUrl\.searchParams\.keys\(\)\)/);
  assert.match(proxy, /"X-Robots-Tag", "noindex, follow"/);
  assert.doesNotMatch(readFileSync("app/robots.ts", "utf8"), /"\/search\/?"/);
  assert.doesNotMatch(readFileSync("app/sitemap.ts", "utf8"), /\/search(?:\?|\x60|")/);
});
