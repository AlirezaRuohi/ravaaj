import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => readFileSync(new URL("../../" + file, import.meta.url), "utf8");

test("personal product list and management have capped viewport width and zero-minimum columns", () => {
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx") + read("app/(dashboard)/me/_components/ProductManagementPanel.tsx") + read("app/(dashboard)/me/_components/DashboardShared.tsx");
  const css = read("app/globals.css");
  const shell = read("app/(dashboard)/me/_components/DashboardSectionShell.tsx");
  assert.equal((dashboard.match(/data-product-dashboard/g) ?? []).length, 2);
  assert.equal((dashboard.match(/max-w-\[calc\(100vw-24px\)\]/g) ?? []).length, 2);
  assert.equal((dashboard.match(/sm:max-w-\[1280px\]/g) ?? []).length, 2);
  assert.match(dashboard, /grid w-full min-w-0 max-w-full grid-cols-\[minmax\(0,1fr\)\] items-start/);
  assert.match(dashboard, /grid min-w-0 max-w-full grid-cols-\[minmax\(0,1fr\)\] gap-3 md:grid-cols-2/);
  assert.match(dashboard, /productView === "grid" \? "grid min-w-0 max-w-full grid-cols-/);
  assert.match(dashboard, /max-w-full flex-1 truncate/);
  assert.match(css, /\.dashboard-product-layout \.grid > \*/);
  assert.match(css, /max-width: calc\(100vw - 24px\)/);
  assert.match(shell, /dashboard-card w-full min-w-0 max-w-full/);
});

test("product editing form fields and media editor do not enforce intrinsic mobile widths", () => {
  const dashboard = read("app/(dashboard)/me/_components/ProductManagementPanel.tsx") + read("app/(dashboard)/me/_components/DashboardShared.tsx");
  const cropper = read("components/forms/SquareImageCropper.tsx");
  assert.match(dashboard, /className="block min-w-0 max-w-full"/);
  assert.match(dashboard, /className="h-11 w-full min-w-0 max-w-full rounded-2xl/);
  assert.match(dashboard, /className="w-full min-w-0 max-w-full resize-none rounded-2xl/);
  assert.match(dashboard, /max-w-full flex-wrap items-end gap-2 sm:flex-nowrap/);
  assert.match(cropper, /w-full min-w-0 max-w-full rounded-3xl/);
  assert.match(cropper, /sm:p-4/);
});

test("admin product list, detail and edit screens respect the mobile viewport width cap", () => {
  const admin = read("app/admin/_components/ProductAdminClient.tsx");
  const css = read("app/admin/admin.css");
  assert.equal((admin.match(/admin-product-layout mx-auto/g) ?? []).length, 3);
  assert.match(admin, /max-w-\[1280px\]/);
  assert.match(admin, /grid min-w-0 max-w-full grid-cols-\[minmax\(0,1fr\)\] gap-3/);
  assert.match(admin, /xl:grid-cols-\[minmax\(0,1fr\)_auto\]/);
  assert.match(css, /\.admin-product-layout \.grid > \*/);
  assert.match(css, /max-width: calc\(100vw - 24px\)/);
});

test("analytics product cards fit narrow screens and desktop scroll stays inside the results", () => {
  const client = read("app/admin/products/_components/ProductAnalyticsAdminClient.tsx");
  const styles = read("app/admin/products/_components/ProductAnalyticsAdmin.module.css");
  assert.match(client, /admin-scrollbar overflow-x-auto/);
  assert.match(client, /data-product-identity/);
  assert.match(client, /data-product-actions/);
  assert.match(styles, /@media \(max-width: 767px\)/);
  assert.match(styles, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(styles, /overflow-wrap: anywhere/);
});
