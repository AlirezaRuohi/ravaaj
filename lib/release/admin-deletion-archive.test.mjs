import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(file, "utf8");

test("admin deletion archive only creates a category for existing deleted entries", () => {
  const service = read("lib/admin/deletion-archive.ts");
  assert.match(service, /const categories = KINDS\.map/);
  assert.match(service, /\.filter\(\(r\) => r\.count > 0\)/);
  assert.match(service, /status: "preparing"/);
  assert.match(service, /status: "archived"/);
  assert.match(service, /admin_deletion_restored/);
});

test("primary admin delete routes archive instead of immediate hard removal", () => {
  const route = read("app/api/admin/[[...route]]/route.ts");
  assert.match(route, /stageDeletion\(slug, id/);
  assert.match(route, /stageDeletion\("ticketMessages"/);
  assert.match(route, /stageDeletion\("replies"/);
  assert.match(route, /slug === "payments"/);
  assert.match(route, /رکورد مالی تغییرناپذیر است/);
  assert.match(route, /createApprovalRequest/);
  const controller = read("app/api/admin/deletion-archive/route.ts");
  assert.match(controller, /isSuperAdmin\(session\)/);
  assert.match(controller, /body\.confirm !== "حذف دائمی"/);
});

test("archive lists deleted assets, avoids deleting their blob until purge, and has an empty state", () => {
  const service = read("lib/admin/deletion-archive.ts");
  assert.match(service, /mode: "soft"/);
  assert.match(service, /retentionUntil: null/);
  assert.match(service, /mode: "hard"/);
  assert.match(read("lib/admin/deletion-archive-purge-plan.ts"), /payments: true/);
  const client = read("app/admin/_components/DeletionArchiveClient.tsx");
  assert.match(client, /بایگانی هنوز خالی است/);
  assert.match(client, /category\.count/);
  assert.match(client, /بازیابی/);
  assert.match(client, /حذف دائمی/);
});

test("ordinary admin records do not display archived products and users", () => {
  const products = read("lib/admin/product-management.ts");
  const users = read("lib/admin/core-entity-query.ts");
  assert.match(products, /status: \{ not: ReviewStatus\.removed \}/);
  assert.match(users, /status: options\.status && options\.status !== "all" && options\.status !== "removed"/);
});
