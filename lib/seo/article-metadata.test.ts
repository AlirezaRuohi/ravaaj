import assert from "node:assert/strict";
import test from "node:test";
import { getArticleSeoDescription, normalizeArticleSeoTitle } from "./article-metadata";

test("article SEO titles do not repeat the Ravaaj brand suffix", () => {
  assert.equal(normalizeArticleSeoTitle("چرا محصولات دیجیتال خوب در ایران دیده نمی‌شوند؟ | رواج"), "چرا محصولات دیجیتال خوب در ایران دیده نمی‌شوند؟");
  assert.equal(normalizeArticleSeoTitle("راهنمای رشد محصول | مجله رواج"), "راهنمای رشد محصول");
  assert.equal(normalizeArticleSeoTitle("عنوان | رواج | مجله رواج"), "عنوان");
});

test("long AI-era article descriptions use a concise, intent-matched summary", () => {
  const description = getArticleSeoDescription("ai-era-product-success", "توضیح طولانی ".repeat(30), "خلاصه");
  assert.ok(description.length >= 90 && description.length <= 160);
  assert.match(description, /هوش مصنوعی/);
});

test("short article descriptions are preserved", () => {
  assert.equal(getArticleSeoDescription("other", "توضیح کوتاه و روشن", "خلاصه"), "توضیح کوتاه و روشن");
});
