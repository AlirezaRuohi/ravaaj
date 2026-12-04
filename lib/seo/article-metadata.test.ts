import assert from "node:assert/strict";
import test from "node:test";
import { getArticleSeoDescription, normalizeArticleSeoTitle } from "./article-metadata";

test("article title template does not repeat the Ravaaj brand", () => {
  assert.equal(
    normalizeArticleSeoTitle("چرا محصولات دیجیتال خوب در ایران دیده نمی‌شوند؟ | رواج"),
    "چرا محصولات دیجیتال خوب در ایران دیده نمی‌شوند؟",
  );
  assert.equal(normalizeArticleSeoTitle("عنوان مقاله | رواج | مجله رواج"), "عنوان مقاله");
  assert.equal(normalizeArticleSeoTitle("عنوان مقاله"), "عنوان مقاله");
});

test("only the known overlong article description receives curated metadata copy", () => {
  const replacement = getArticleSeoDescription("ai-era-product-success", "x".repeat(166), "خلاصه");
  assert.ok(replacement.length >= 70 && replacement.length <= 160);
  assert.match(replacement, /هوش مصنوعی/);
  assert.equal(
    getArticleSeoDescription("ai-era-product-success", "توضیح ویرایش‌شده کوتاه", "خلاصه"),
    "توضیح ویرایش‌شده کوتاه",
  );
  assert.equal(getArticleSeoDescription("other-article", "", "خلاصه مقاله"), "خلاصه مقاله");
});
