import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("public landing keeps request-time auth and database waterfalls off the critical path", () => {
  const publicHeader = read("components/layout/PublicHeader.tsx");
  const home = read("app/page.tsx");
  const productsSection = read("components/Sections/RecommendedProductsSection.tsx");
  const sponsoredSection = read("components/promotions/SponsoredProductsSection.tsx");
  const statusBadge = read("components/status/ServiceStatusBadge.tsx");

  assert.match(publicHeader, /<RavajHeader \/>/);
  assert.doesNotMatch(publicHeader, /next\/headers|cookies\(|getCurrentUser|USER_SESSION_COOKIE/);

  assert.match(home, /export const revalidate = 60/);
  assert.doesNotMatch(home, /dynamic\s*=\s*["']force-dynamic["']/);

  assert.match(productsSection, /fetch\("\/api\/products"\)/);
  assert.doesNotMatch(productsSection, /fetch\("\/api\/products"[^\n]*cache:\s*["']no-store["']/);
  assert.match(sponsoredSection, /fetch\("\/api\/promotions\/active"\)/);
  assert.doesNotMatch(sponsoredSection, /fetch\("\/api\/promotions\/active"[^\n]*cache:\s*["']no-store["']/);
  assert.match(statusBadge, /fetch\("\/api\/status\/summary"\)/);
  assert.doesNotMatch(statusBadge, /fetch\("\/api\/status\/summary"[^\n]*cache:\s*["']no-store["']/);
  assert.match(statusBadge, /1_200/);
});

test("public landing feeds are shared at the Vercel CDN instead of querying the origin per visitor", () => {
  const productsRoute = read("app/api/products/route.ts");
  const promotionsRoute = read("app/api/promotions/active/route.ts");
  const launchesRoute = read("app/api/launches/route.ts");

  for (const source of [productsRoute, promotionsRoute, launchesRoute]) {
    assert.match(source, /s-maxage=/);
    assert.match(source, /stale-while-revalidate=/);
  }

  assert.match(productsRoute, /public, s-maxage=60, stale-while-revalidate=300/);
  assert.match(promotionsRoute, /public, s-maxage=60, stale-while-revalidate=300/);
  assert.match(launchesRoute, /public, s-maxage=60, stale-while-revalidate=300/);
});
