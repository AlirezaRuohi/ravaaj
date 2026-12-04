import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = (file) => readFileSync(file, "utf8");

test("active admin product route switches between classic and analytics UIs", () => {
  const page = read("app/admin/products/page.tsx");
  assert.match(page, /showAnalyticsList \? <ProductAnalyticsAdminClient/);
  assert.match(page, /productAnalyticsAdminEnabled\(\)/);
  assert.match(page, /hasPermission\(admin, "view.analytics.products"\) && hasPermission\(admin, "products.view"\)/);
});

test("analytics UI exposes role-gated delete among product actions and links archive", () => {
  const client = read("app/admin/products/_components/ProductAnalyticsAdminClient.tsx");
  const api = read("app/api/admin/products/analytics/route.ts");
  assert.match(api, /checkSlugAccess\(session, "products", "delete"\) === true/);
  assert.match(client, /data\?\.capabilities\.deleteProduct/);
  assert.match(client, /data-product-actions/);
  assert.match(client, /حذف محصول/);
  assert.match(client, /\/admin\/deletion-archive/);
});

test("product delete is reversible staged DELETE, confirmation required, errors visible", () => {
  const ui = read("app/admin/products/_components/ProductAnalyticsAdminClient.tsx");
  assert.match(ui, /method: "DELETE"/);
  assert.match(ui, /reason: deleteReason\.trim\(\), mode: "soft"/);
  assert.match(ui, /deleteReason\.trim\(\)\.length < 5/);
  assert.match(ui, /setDeleteError\(/);
  assert.match(ui, /role="dialog"/);
  assert.match(ui, /setReloadKey\(\(value\) => value \+ 1\)/);
});

test("removed products never appear in analytics management result queries", () => {
  const source = read("lib/product-analytics/reports.ts");
  assert.equal(source.match(/p\."status"::text <> 'removed'/g)?.length, 2);
});
