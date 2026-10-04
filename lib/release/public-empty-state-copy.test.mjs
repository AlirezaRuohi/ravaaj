import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const need = readFileSync(new URL("../../app/needs/[slug]/NeedDetailsClient.tsx", import.meta.url), "utf8");
const product = readFileSync(new URL("../../components/products/RavajProductDetailPage.tsx", import.meta.url), "utf8");

test("public empty states do not expose authoring or admin instructions", () => {
  assert.doesNotMatch(product, /تصویر محصول را اینجا قرار بده/);
  assert.doesNotMatch(need, /مالک نیاز یا ادمین می‌تواند مرحله‌های مسیر/);
  assert.match(need, /برای این نیاز هنوز مسیر پیشرفت منتشر نشده/);
  assert.match(need, /روند تبدیل این نیاز به محصول همین‌جا به‌روز می‌شود/);
});
