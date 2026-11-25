import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("admin can send another correction request from the list or product detail", async () => {
  const admin = await read("app/admin/_components/ProductAdminClient.tsx");
  const actionsStart = admin.indexOf("function SmartReviewActions(");
  const actionsEnd = admin.indexOf("\nfunction ProductDetail(", actionsStart);
  assert.ok(actionsStart >= 0 && actionsEnd > actionsStart);
  const actions = admin.slice(actionsStart, actionsEnd);
  assert.doesNotMatch(actions, /product\.status !== "needs_edit"/);
  assert.match(actions, /product\.status === "needs_edit" \? "ارسال اصلاحیه مجدد" : "درخواست اصلاح"/);

  const listStart = admin.indexOf("function ProductListCard(");
  const listEnd = admin.indexOf("\nfunction SmartReviewActions(", listStart);
  assert.ok(listStart >= 0 && listEnd > listStart);
  assert.match(admin.slice(listStart, listEnd), /onRequestCorrection\(product\)/);

  const detailStart = admin.indexOf("function ProductDetail(");
  const detailEnd = admin.indexOf("\nfunction ", detailStart + 10);
  assert.ok(detailStart >= 0 && detailEnd > detailStart);
  assert.match(admin.slice(detailStart, detailEnd), /onRequestCorrection\(product\)/);

  const dialogStart = admin.indexOf("function ProductCorrectionDialog(");
  const dialogEnd = admin.indexOf("\nfunction ToastNotice(", dialogStart);
  assert.ok(dialogStart >= 0 && dialogEnd > dialogStart);
  const dialog = admin.slice(dialogStart, dialogEnd);
  assert.match(dialog, /product\.status === "needs_edit" \? "ارسال درخواست اصلاح مجدد" : "ثبت درخواست اصلاح"/);
  assert.match(dialog, /در حال ارسال\.\.\./);
});

test("a failed correction request keeps the reason and dialog available for retry", async () => {
  const admin = await read("app/admin/_components/ProductAdminClient.tsx");
  const submitStart = admin.indexOf("async function submitCorrection()");
  const submitEnd = admin.indexOf("\n  function requestDeleteProduct", submitStart);
  assert.ok(submitStart >= 0 && submitEnd > submitStart);
  const submit = admin.slice(submitStart, submitEnd);
  assert.match(submit, /const submitted = await quickStatus/);
  assert.match(submit, /if \(submitted\) \{\s*setCorrectionCandidate\(null\)/);
  assert.match(submit, /setCorrectionSubmitting\(false\)/);
  assert.match(submit, /correctionRequestKey \|\| crypto\.randomUUID\(\)/);

  const quickStart = admin.indexOf("async function quickStatus(");
  const quickEnd = admin.indexOf("\n  function requestCorrection", quickStart);
  assert.ok(quickStart >= 0 && quickEnd > quickStart);
  assert.match(admin.slice(quickStart, quickEnd), /return false/);
});

test("repeat correction requests create a fresh owner notification with the public reason", async () => {
  const admin = await read("app/admin/_components/ProductAdminClient.tsx");
  const quickStart = admin.indexOf("async function quickStatus(");
  const quickEnd = admin.indexOf("\n  function requestCorrection", quickStart);
  assert.ok(quickStart >= 0 && quickEnd > quickStart);
  const quickStatus = admin.slice(quickStart, quickEnd);
  assert.match(quickStatus, /publicReason: publicReason \|\| "درخواست اصلاح محصول"/);
  assert.match(quickStatus, /resendCorrection: true/);
  assert.match(quickStatus, /requestKey,/);
  assert.match(quickStatus, /const body = isRejection[\s\S]*?publicReason: auditReason\?\.trim\(\)[\s\S]*?: isCorrectionRequest\s+\? \{/);
  assert.match(quickStatus, /gallery: product\.gallery/);
  assert.match(quickStatus, /coverImage: product\.coverImage/);

  const events = await read("lib/notifications/business-events.ts");
  assert.match(events, /force\?: boolean/);
  assert.match(events, /input\.beforeStatus === input.afterStatus && !input\.force/);

  const products = await read("lib/admin/product-management.ts");
  assert.match(products, /force: payload\.resendCorrection === true/);
  assert.match(products, /درخواست اصلاح مجدد برای سازنده ارسال شد/);
  assert.match(products, /await kickNotificationDispatch\(\)/);
  assert.match(products, /await kickNotificationDispatch\(\);\s*return \{ ok: true as const, message: "تغییرات این درخواست قبلاً ذخیره شده است\."/);

  const templates = await read("lib/notifications/templates.ts");
  const needsChangesStart = templates.indexOf('if (eventType.endsWith(".review.needs_changes"))');
  const needsChangesEnd = templates.indexOf('if (eventType.endsWith(".review.rejected"))', needsChangesStart);
  assert.ok(needsChangesStart >= 0 && needsChangesEnd > needsChangesStart);
  assert.match(templates.slice(needsChangesStart, needsChangesEnd), /publicReason/);
});
