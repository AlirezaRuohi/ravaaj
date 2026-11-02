import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = async (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("product detail is read-only and routes editing to the dedicated edit page", async () => {
  const source = await read("app/admin/_components/ProductAdminClient.tsx");
  const detailStart = source.indexOf('if (mode === "detail")');
  const editStart = source.indexOf('if (mode === "edit" || mode === "new")', detailStart);
  const detailBranch = source.slice(detailStart, editStart);

  assert.ok(detailStart >= 0 && editStart > detailStart);
  assert.doesNotMatch(detailBranch, /<ProductEditor/);
  assert.match(source, /\/admin\/products\/\$\{encodeURIComponent\(product\.id\)\}\/edit/);
  assert.match(source, /role="tablist" aria-label="بخش‌های جزئیات محصول"/);
  assert.match(source, /admin-product-tab-active/);
});

test("product editor is task-based, non-linear and protects unsaved changes", async () => {
  const source = await read("app/admin/_components/ProductAdminClient.tsx");

  assert.match(source, /type ProductEditorWorkspace = "content" \| "media" \| "specs" \| "contact" \| "supplemental" \| "governance" \| "advanced"/);
  assert.match(source, /aria-label="بخش‌های ویرایش محصول"/);
  assert.match(source, /activeWorkspace === "governance"/);
  assert.match(source, /activeWorkspace === "supplemental"/);
  assert.match(source, /تغییرات این نوبت/);
  assert.match(source, /ویرایش محتوا و تصمیم انتشار دو کار جدا هستند/);
  assert.match(source, /تغییر از صفحه بررسی/);
  assert.match(source, /ذخیره فرم، وضعیت محصول را تغییر نمی‌دهد/);
  assert.match(source, /window\.addEventListener\("beforeunload"/);
  assert.match(source, /validationErrorCount/);
  assert.match(source, /aria-haspopup="listbox"/);
  assert.match(source, /role="option"/);
  assert.doesNotMatch(source, /window\.confirm/);
});

test("product review exposes actionable quality issues and correction reasons", async () => {
  const source = await read("app/admin/_components/ProductAdminClient.tsx");

  assert.match(source, /موارد نیازمند توجه/);
  assert.match(source, /ثبت درخواست اصلاح/);
  assert.match(source, /PRODUCT_CORRECTION_REASONS/);
  assert.match(source, /const reason = auditReason\?\.trim\(\)/);
  assert.match(source, /reason,/);
});

test("admin product updates preserve purchaseUrl instead of blanking contact data", async () => {
  const client = await read("app/admin/_components/ProductAdminClient.tsx");
  const management = await read("lib/admin/product-management.ts");

  assert.match(client, /purchaseUrl: draft\.purchaseUrl/);
  assert.match(management, /purchaseUrl: nullable\(payload\.purchaseUrl \?\? fromPayload\.purchaseUrl \?\? currentRecord\.purchaseUrl\)/);
  assert.doesNotMatch(management, /purchaseUrl: null,\n\s*};/);
});

test("shared content detail pages no longer embed the full editor", async () => {
  const source = await read("app/admin/_components/ContentAdminClient.tsx");
  const detailStart = source.indexOf("if (isDetailMode)");
  const nextReturn = source.indexOf("\n  return (", detailStart + 1);
  const detailBranch = source.slice(detailStart, nextReturn);

  assert.ok(detailStart >= 0 && nextReturn > detailStart);
  assert.doesNotMatch(detailBranch, /<Editor/);
  assert.match(detailBranch, /\/edit`}/);
  assert.match(detailBranch, /نمای خواندنی محتوا/);
});
