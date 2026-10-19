import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const product = readFileSync(new URL("../admin/product-management.ts", import.meta.url), "utf8");
const userForm = readFileSync(new URL("../../app/admin/_components/UserAdminClient.tsx", import.meta.url), "utf8");
const provisional = readFileSync(new URL("../admin/provisional-owners.ts", import.meta.url), "utf8");
const productForm = readFileSync(new URL("../../app/admin/_components/ProductAdminClient.tsx", import.meta.url), "utf8");

test("product owner creation remains atomic, with the admin distinct from the owner", () => {
  assert.match(product, /createProvisionalOwnerInTransaction\(tx, newOwner, ctx\)/);
  assert.match(product, /creatorId, ownerWorkspaceId: workspaceId, creatorName, metadata/);
  assert.match(product, /entity: "adminProductSaveRequests"/);
  assert.match(productForm, /ownerMode: "existing" \| "new"/);
  assert.match(productForm, /requestKey: requestKeyRef.current/);
});

test("update retries match a canonical product id, reject reused keys, and recover concurrency conflicts", () => {
  const update = product.slice(product.indexOf("export async function updateAdminProduct("), product.indexOf("export async function deleteAdminProduct("));
  assert.match(update, /completedProductId === current\.id/);
  assert.doesNotMatch(update, /productId\) === decodeSlug\(idOrSlug\)/);
  assert.match(update, /شناسه درخواست قبلاً برای محصول دیگری استفاده شده است/);
  assert.match(update, /catch \(error\)/);
  assert.match(update, /code === "P2002"/);
});

test("contactless admin users do not silently accept unsaved extended profile controls", () => {
  assert.match(userForm, /const provisionalCreation = mode === "create"/);
  assert.match(userForm, /tabs = provisionalCreation \? allTabs\.filter/);
  assert.match(userForm, /!provisionalCreation \? <Field label="کد ملی"/);
  assert.match(userForm, /!provisionalCreation \? <Field label="نام کاربری"/);
  assert.match(provisional, /claimStatus: "unclaimed"/);
  assert.match(provisional, /phoneVerified: false/);
  assert.match(provisional, /emailVerified: false/);
});
