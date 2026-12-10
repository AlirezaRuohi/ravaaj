// Read-only deployment verification: node scripts/check-public-indexing.mjs https://ravaaj.ir
import assert from "node:assert/strict";

const origin = new URL(process.argv[2] || "https://ravaaj.ir").origin;
const variants = [
  "/search", "/search?q=SaaS", "/search?q=zzzz-no-results-test-123",
  "/search?q=SaaS&category=websites&view=list&sort=newest",
  "/search?q=one&q=two&unknown=1", "/status",
  "/products?category=websites", "/products?page=2", "/products?view=list",
  "/needs?sort=newest", "/hamrahi?q=test", "/categories?unknown=1",
  "/ranking?sort=newest", "/weekly-discovery?view=list", "/blog?page=2",
];
const clean = ["/", "/products", "/needs", "/hamrahi", "/categories", "/ranking", "/weekly-discovery", "/blog", "/products?utm_source=seo-smoke"];
async function read(path) {
  const response = await fetch(origin + path, { redirect: "follow", signal: AbortSignal.timeout(30000), headers: { "User-Agent": "Ravaaj-SEO-Smoke/1.0", Accept: "text/html,application/xml,text/plain" } });
  return { response, html: await response.text() };
}
function hasNoindex(html) {
  return (html.match(/<meta\b[^>]*>/gi) || []).some(tag => /\bname\s*=\s*["'](?:robots|googlebot)["']/i.test(tag) && /\bnoindex\b/i.test(tag));
}
let failed = 0;
for (const [paths, blocked] of [[variants, true], [clean, false]]) {
  for (const path of paths) {
    try {
      const { response, html } = await read(path);
      assert.equal(response.status, 200, "unexpected status");
      const header = /\bnoindex\b/i.test(response.headers.get("x-robots-tag") || "");
      assert.equal(header, blocked, "X-Robots-Tag mismatch");
      if (!blocked) assert.equal(hasNoindex(html), false, "unexpected noindex meta");
      if (blocked && /^\/(search|products|needs|hamrahi)(?:\?|$)/.test(path)) assert.equal(hasNoindex(html), true, "missing robots meta");
      console.log("PASS", path);
    } catch (error) {
      failed++; console.error("FAIL", path, error.message);
    }
  }
}
try {
  const { response, html } = await read("/sitemap.xml");
  assert.equal(response.status, 200);
  const urls = [...html.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => new URL(match[1]));
  assert.ok(urls.length > 0, "empty sitemap");
  assert.ok(urls.every(url => !["/search", "/status"].includes(url.pathname) && !url.search), "noncanonical sitemap URL");
  const { response: robotsResponse, html: robots } = await read("/robots.txt");
  assert.equal(robotsResponse.status, 200);
  assert.doesNotMatch(robots, /^\s*Disallow:\s*\/search(?:[\s/?*]|$)/im, "search noindex must be crawlable during removal");
  console.log("PASS sitemap and robots");
} catch (error) { failed++; console.error("FAIL sitemap/robots", error.message); }
process.exitCode = failed ? 1 : 0;
