import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const audience = readFileSync(new URL("../../app/admin/_components/AdminProductAudience.tsx", import.meta.url), "utf8");
const users = readFileSync(new URL("../../app/admin/_components/UserAdminClient.tsx", import.meta.url), "utf8");
const dropdown = readFileSync(new URL("../../components/forms/RawagSelect.tsx", import.meta.url), "utf8");
const product = readFileSync(new URL("../admin/product-management.ts", import.meta.url), "utf8");

test("phase 6: compact mobile audience retains names, links, interaction, date and status", () => {
  for (const expected of ["md:hidden", "md:block", "encodeURIComponent(item.user.id)", "formatDate(item.occurredAt)", "statusLabel(state, item.transition)", "admin-scrollbar"]) {
    assert.ok(audience.includes(expected), `Missing audience contract: ${expected}`);
  }
});

test("phase 6: audience request state, empty state and errors are actionable", () => {
  for (const expected of ["پاک‌کردن فیلترها", "تلاش دوباره", 'role="alert"', "new AbortController()", 'credentials: "same-origin"', "PAGE_SIZE"]) {
    assert.ok(audience.includes(expected), `Missing request contract: ${expected}`);
  }
});

test("phase 6: admin forms use branded portal dropdowns with accessible safe closing", () => {
  for (const expected of ["RawagSelect as FilterSelect", 'aria-labelledby="admin-user-drawer-title"', "event.defaultPrevented || saving", 'disabled={saving} aria-label="بستن فرم کاربر"', 'grid grid-cols-2 gap-2 xl:grid-cols-4']) {
    assert.ok(users.includes(expected), `Missing form contract: ${expected}`);
  }
  assert.ok(dropdown.includes("createPortal("));
  assert.ok(dropdown.includes("ravaj-connection-scroll"));
});

test("phase 6: preserve atomic provisional owner creation and canonical product retry", () => {
  assert.ok(product.includes("completedProductId === current.id"));
  assert.ok(product.includes("createProvisionalOwnerInTransaction(tx, newOwner, ctx)"));
  assert.ok(product.includes('entity: "adminProductSaveRequests"'));
  assert.ok(users.includes("provisionalCreation ? allTabs.filter"));
});
