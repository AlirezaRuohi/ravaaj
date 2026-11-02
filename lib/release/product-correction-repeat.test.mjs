import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("admin can send another correction request while a product remains needs_edit", async () => {
  const admin = await read("app/admin/_components/ProductAdminClient.tsx");
  const start = admin.indexOf("function SmartReviewActions(");
  const end = admin.indexOf("\nfunction ProductDetail(", start);
  assert.ok(start >= 0 && end > start);
  const actions = admin.slice(start, end);
  assert.doesNotMatch(actions, /product\.status !== "needs_edit"/);
  assert.match(actions, /product\.status === "needs_edit" \? "ارسال اصلاحیه مجدد" : "درخواست اصلاح"/);

  const detailStart = admin.indexOf("function ProductDetail(");
  const detailEnd = admin.indexOf("\nfunction ", detailStart + 10);
  const detail = admin.slice(detailStart, detailEnd);
  assert.match(detail, /product\.status === "needs_edit" \? "ارسال درخواست اصلاح مجدد" : "ثبت درخواست اصلاح"/);
  assert.match(detail, /product\.status === "needs_edit" \? "ارسال اصلاحیه مجدد" : "ثبت درخواست اصلاح"/);
});

test("repeat correction requests include a fresh owner notification and its public reason", async () => {
  const admin = await read("app/admin/_components/ProductAdminClient.tsx");
  const quickStart = admin.indexOf("async function quickStatus(");
  const quickEnd = admin.indexOf("\n  function requestDeleteProduct", quickStart);
  assert.ok(quickStart >= 0 && quickEnd > quickStart);
  const quickStatus = admin.slice(quickStart, quickEnd);
  assert.match(quickStatus, /publicReason: publicReason \|\| "درخواست اصلاح محصول"/);
  assert.match(quickStatus, /resendCorrection: true/);

  const events = await read("lib/notifications/business-events.ts");
  assert.match(events, /force\?: boolean/);
  assert.match(events, /input\.beforeStatus === input\.afterStatus && !input\.force/);

  const products = await read("lib/admin/product-management.ts");
  assert.match(products, /force: payload\.resendCorrection === true/);
  assert.match(products, /درخواست اصلاح مجدد برای سازنده ارسال شد/);
  assert.match(products, /await kickNotificationDispatch\(\)/);

  const templates = await read("lib/notifications/templates.ts");
  const needsChangesStart = templates.indexOf('if (eventType.endsWith(".review.needs_changes"))');
  const needsChangesEnd = templates.indexOf('if (eventType.endsWith(".review.rejected"))', needsChangesStart);
  assert.ok(needsChangesStart >= 0 && needsChangesEnd > needsChangesStart);
  assert.match(templates.slice(needsChangesStart, needsChangesEnd), /publicReason/);
});
