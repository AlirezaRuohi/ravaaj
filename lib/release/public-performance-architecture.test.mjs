import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("public landing keeps request-time auth and nonessential status work off the critical path", () => {
  const publicHeader = read("components/layout/PublicHeader.tsx");
  const home = read("app/page.tsx");
  const sponsoredSection = read("components/promotions/SponsoredProductsSection.tsx");
  const statusBadge = read("components/status/ServiceStatusBadge.tsx");

  assert.match(publicHeader, /<RavajHeader \/>/);
  assert.doesNotMatch(publicHeader, /next\/headers|cookies\(|getCurrentUser|USER_SESSION_COOKIE/);

  assert.match(home, /export const revalidate = 60/);
  assert.doesNotMatch(home, /dynamic\s*=\s*["']force-dynamic["']/);

  assert.match(sponsoredSection, /fetch\("\/api\/promotions\/active"\)/);
  assert.doesNotMatch(sponsoredSection, /fetch\("\/api\/promotions\/active"[^\n]*cache:\s*["']no-store["']/);
  assert.match(statusBadge, /fetch\("\/api\/status\/summary"\)/);
  assert.doesNotMatch(statusBadge, /fetch\("\/api\/status\/summary"[^\n]*cache:\s*["']no-store["']/);
  assert.match(statusBadge, /1_200/);
});

test("public feeds reuse cached data while product responses recheck current publication", () => {
  const productsRoute = read("app/api/products/route.ts");
  const promotionsRoute = read("app/api/promotions/active/route.ts");
  const launchesRoute = read("app/api/launches/route.ts");

  for (const source of [promotionsRoute, launchesRoute]) {
    assert.match(source, /s-maxage=/);
    assert.match(source, /stale-while-revalidate=/);
  }

  assert.match(productsRoute, /private, no-store/);
  const products = read("lib/data/products.ts");
  assert.match(products, /cachedPublicProducts = publicReadCache/);
  assert.match(products, /retainPublicDiscovery\("product", rows\)/);
  assert.match(promotionsRoute, /public, s-maxage=60, stale-while-revalidate=300/);
  assert.match(launchesRoute, /public, s-maxage=60, stale-while-revalidate=300/);
});
