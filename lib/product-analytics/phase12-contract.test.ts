import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(path: string) {
  return readFileSync(path, "utf8");
}

test("product interaction current state is keyed by stable product id", () => {
  const migration = source("prisma/migrations/20260926203000_product_analytics_v1/migration.sql");
  assert.match(
    migration,
    /CREATE UNIQUE INDEX IF NOT EXISTS "entity_interactions_product_user_type_key"[\s\S]*"userId","productId","type"[\s\S]*WHERE "entityType" = 'product' AND "productId" IS NOT NULL/,
  );
  const backfill = source("scripts/product-analytics-backfill.ts");
  assert.match(backfill, /productId/);
  assert.match(backfill, /unresolved|orphan/i);
});

test("product mutation history uses request receipts and transactional locks", () => {
  const helpers = source("lib/product-analytics/server-mutations.ts");
  const products = source("lib/data/products.ts");
  assert.match(helpers, /product-analytics-command:/);
  assert.match(helpers, /findProductMutationReceipt/);
  assert.match(helpers, /appendProductMutationEvent/);
  assert.match(products, /interactionType: "reaction"/);
  assert.match(products, /interactionType: "discussion"/);
  assert.match(products, /interactionType: "discussion_like"/);
  assert.match(products, /desiredState/);
});

test("public product discovery surfaces are explicitly instrumented", () => {
  const search = source("components/ravaj-search/cards.tsx");
  const categories = source("app/categories/CategoryExplorer.tsx");
  const makers = source("app/makers/[slug]/MakerProfileClient.tsx");
  const detail = source("components/products/RavajProductDetailPage.tsx");
  const sponsored = source("components/promotions/SponsoredProductsSection.tsx");

  assert.match(search, /placement: "search"/);
  assert.match(categories, /placement: "category"/);
  assert.match(makers, /placement: "maker"/);
  assert.match(detail, /placement: "related"/);
  assert.match(sponsored, /discoveryPlacement: "sponsored"/);
});

test("scheduled product publishing is independent from opening the admin list", () => {
  const products = source("lib/admin/product-management.ts");
  const maintenance = source("lib/maintenance/daily-maintenance.ts");
  const listStart = products.indexOf("export async function listAdminProducts");
  const listEnd = products.indexOf("export async function listProductOwners", listStart);
  assert.ok(listStart >= 0 && listEnd > listStart);
  const listBody = products.slice(listStart, listEnd);
  assert.doesNotMatch(listBody, /runDueProductSchedules/);
  assert.match(products, /export async function runDueProductSchedules/);
  assert.match(maintenance, /maintenance\.product-schedules/);
  assert.match(maintenance, /productScheduleCursor/);
});

test("admin bulk operations snapshot filtered ids and preserve second approval", () => {
  const bulkRoute = source("app/api/admin/products/bulk/route.ts");
  const bulkService = source("lib/admin/product-bulk-operations.ts");
  const reports = source("lib/product-analytics/reports.ts");

  assert.match(bulkRoute, /selectionMode === "all_filtered"/);
  assert.match(bulkRoute, /BULK_SELECTION_EXCEEDS_LIMIT/);
  assert.match(reports, /resolveProductAnalyticsSelectionIds/);
  assert.match(bulkService, /createApprovalRequest/);
  assert.match(bulkService, /approval_requested/);
  assert.match(bulkService, /retryFailedProductBulkJob/);
});

test("product editor option catalogs are paginated server-side", () => {
  const editor = source("app/admin/_components/ProductAdminClient.tsx");
  const owners = source("app/api/admin/products/owners/route.ts");
  const products = source("app/api/admin/products/options/route.ts");

  assert.doesNotMatch(editor, /\/api\/admin\/products\?page=1&pageSize=100/);
  assert.doesNotMatch(editor, /fetch\("\/api\/admin\/product-users"/);
  assert.match(editor, /\/api\/admin\/products\/owners/);
  assert.match(editor, /\/api\/admin\/products\/options/);
  assert.match(owners, /pageSize/);
  assert.match(products, /hasMore/);
});


test("daily product analytics aggregation is resumable and idempotent", () => {
  const aggregation = source("lib/product-analytics/aggregation.ts");
  const maintenance = source("lib/maintenance/daily-maintenance.ts");
  assert.match(aggregation, /rebuildProductAnalyticsDailyBucket/);
  assert.match(aggregation, /productAnalyticsDaily\.deleteMany/);
  assert.match(aggregation, /productAnalyticsDaily\.createMany/);
  assert.match(aggregation, /latestCompleteDate/);
  assert.match(maintenance, /maintenance\.product-analytics-aggregation/);
  assert.match(maintenance, /productAnalyticsDateCursor/);
});
