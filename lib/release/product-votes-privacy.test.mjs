import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (name) => readFileSync(name, "utf8");

test("product detail exposes real vote totals rather than visitor views", () => {
  const data = read("lib/data/products.ts");
  const page = read("components/products/RavajProductDetailPage.tsx");
  assert.match(data, /getProductDetailInteractionCounts\(p\.slug\)/);
  assert.match(data, /requestMemo\(\(slug: string\) => getEntityCounts\("product", slug\)\)/);
  const interactions = read("lib/data/interactions.ts");
  assert.match(interactions, /export async function getEntityCounts[\s\S]*?prisma\.entityInteraction\.groupBy\(\{\s*by: \["type"\],\s*where: \{ entityType, slug \},\s*_count: \{ _all: true \}/);
  assert.match(data, /const voteCount = interactionCounts\.vote/);
  assert.match(data, /votes: new Intl\.NumberFormat\("fa-IR"\)\.format\(voteCount\)/);
  assert.doesNotMatch(data, /views: new Intl\.NumberFormat\("fa-IR"\)\.format\(p\.viewCount\)/);
  assert.match(page, /label: "رأی"/);
  assert.match(page, /live\?\.vote/);
  assert.doesNotMatch(page, /label: "بازدید"/);
});

test("owner product list API and UI expose votes, not viewCount", () => {
  const api = read("app/api/me/products/route.ts");
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");
  const editor = read("app/(dashboard)/me/_components/ProductManagementPanel.tsx");
  assert.doesNotMatch(api, /viewCount: true/);
  assert.doesNotMatch(api, /viewCount: p\.viewCount/);
  assert.match(api, /voteCount: voteMap\.get\(p\.slug\) \?\? 0/);
  assert.match(editor, /label: "رأی", value: toFa\(item\.votes\)/);
  assert.match(dashboard, /meta:.*p\.voteCount/);
  assert.doesNotMatch(dashboard, /p\.viewCount/);
  assert.doesNotMatch(dashboard, /item\.views/);
});

test("maker-facing visitor reports are unavailable until the dashboard is planned", () => {
  const visibility = read("lib/product-analytics/owner-visibility.ts");
  const page = read("app/(dashboard)/me/products/[slug]/analytics/page.tsx");
  const exportRoute = read("app/api/me/products/[slug]/analytics/export/route.ts");
  assert.match(visibility, /MAKER_PRODUCT_ANALYTICS_ENABLED: boolean = false/);
  assert.match(page, /if \(!MAKER_PRODUCT_ANALYTICS_ENABLED\) notFound\(\)/);
  assert.match(exportRoute, /if \(!MAKER_PRODUCT_ANALYTICS_ENABLED\).*status: 404/);
  assert.doesNotMatch(read("components/dashboard/DashboardOverview.tsx"), /href=\{product\.analyticsHref\}/);
});

test("internal view collection and admin diagnostics remain intact", () => {
  assert.match(read("app/products/[slug]/page.tsx"), /<ProductViewTracker productSlug=/);
  assert.match(read("app/api/analytics/product-events/route.ts"), /UPDATE "products" SET "viewCount" = "viewCount" \+ 1/);
  assert.match(read("app/api/admin/products/[id]/analytics/views/route.ts"), /todayViews/);
});
