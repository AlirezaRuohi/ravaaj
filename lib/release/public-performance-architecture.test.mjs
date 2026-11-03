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

test("homepage streams below-fold DB work without blocking the hero", () => {
  const home = read("app/page.tsx");
  const cms = read("lib/data/homepage-cms.ts");
  const shell = home.split("export default async function Home() {")[1] ?? "";

  assert.match(home, /async function HomeBelowFold\(\)/);
  assert.match(home, /<Suspense fallback=\{[\s\S]*?<HomeBelowFold \/>/);
  assert.match(shell, /const hero = await getHomeHeroConfig\(\)/);
  assert.match(shell, /<RavajHeroBanner visualSrc=\{hero\?\.visualSrc\} \/>/);
  assert.doesNotMatch(shell, /getHomeLandingConfig\(|getInitialHomeNeeds\(|getInitialHomeHamrahi\(/);

  assert.match(cms, /export const getHomeHeroConfig = unstable_cache\(/);
  assert.match(cms, /select: \{ status: true, data: true \}/);
  assert.match(cms, /return heroFromRows\(rows\.filter\(\(row\) => isCmsRowCurrentlyVisible\(row\)\)\)/);
  assert.match(cms, /\{ revalidate: 120, tags: \["homepage-cms"\] \}/);
  assert.match(cms, /\["home-hero-config-v1"\]/);
  assert.match(cms, /tags: \["homepage-cms"\]/);
});

test("global tooltip does not observe streamed DOM subtrees during hydration", () => {
  const tooltip = read("components/GlobalTooltip.tsx");
  assert.doesNotMatch(tooltip, /new MutationObserver\(/);
  assert.doesNotMatch(tooltip, /querySelectorAll\("\[title\]"\)/);
  assert.match(tooltip, /document\.addEventListener\("pointerover", onPointerOver, true\)/);
  assert.match(tooltip, /document\.addEventListener\("focusin", onFocusIn, true\)/);
  assert.match(tooltip, /target\.closest\?\.\("\[data-tooltip\], \[title\]"\)/);
});

test("touch-first devices skip synthetic wheel and animation frame scroll setup", () => {
  const smooth = read("components/SmoothScroll.tsx");
  assert.match(smooth, /window\.matchMedia\("\(hover: none\) and \(pointer: coarse\)"\)\.matches/);
  assert.match(smooth, /if \(usesNativeDocumentScroll \|\| touchFirstDevice\) \{/);
  assert.match(smooth, /window\.scrollTo\(\{ top, left: 0, behavior: "auto" \}\)/);
  assert.match(smooth, /window\.addEventListener\("wheel", onWheel, \{ passive: false \}\)/);
});

test("homepage uses one React preload hint per critical font and caches CSS externally", () => {
  const config = read("next.config.ts");
  const home = read("app/page.tsx");
  const globalCss = read("app/globals.css");

  assert.match(config, /inlineCss: false/);
  assert.match(config, /cssChunking: \{/);
  assert.match(home, /import \{ preload \} from "react-dom"/);
  assert.match(home, /preload\("\/font\/Vazir-Bold\.woff2"/);
  assert.match(home, /preload\("\/font\/Vazir\.woff2"[\s\S]*media: "\(min-width: 1280px\)"/);
  assert.doesNotMatch(home, /<link rel="preload" as="font"/);
  assert.match(globalCss, /font-display: swap/);
});
