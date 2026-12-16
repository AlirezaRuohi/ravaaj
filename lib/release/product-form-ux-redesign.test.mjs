import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const form = read("../../components/creator/ProductSubmitForm.tsx");
const related = read("../../components/creator/RelatedProductsEditor.tsx");
const data = read("../data/products.ts");
const dashboard = read("../../app/(dashboard)/me/MeDashboardClient.tsx");

test("badge creation is optional but requires a title and uploaded image", () => {
  const editor = form.split('title="نشان‌ها و مجوزها"')[1]?.split("<RelatedProductsEditor")[0];
  assert.ok(editor, "badge editor not found");
  assert.match(editor, /<FieldLabel>عنوان نشان<\/FieldLabel>/);
  assert.doesNotMatch(editor, /<FieldLabel required>عنوان نشان<\/FieldLabel>/);
  assert.match(editor, /<FieldLabel>تصویر نشان<\/FieldLabel>/);
  assert.match(form, /badgeSubmitDisabled = badgeUploading \|\| !normalizeText\(badgeTitleInput\) \|\| !activeBadgeImageUrl\.trim\(\)/);
  assert.match(form, /if \(!title \|\| !type \|\| !activeBadgeImageUrl\.trim\(\)\)/);
  assert.match(editor, /<span aria-hidden="true" className="mr-0\.5 text-rose-200">\*<\/span>/);
  assert.match(editor, /ثبت نشان اختیاری است/);
});

test("related products are searched from published product data instead of fake cards", () => {
  assert.match(form, /<RelatedProductsEditor[\s\S]*?value=\{form\.relatedProducts\}/);
  assert.doesNotMatch(form, /function addRelatedProduct\(/);
  assert.match(related, /fetch\("\/api\/products\?q="/);
  assert.match(related, /encodeURIComponent\(term\)/);
  assert.match(related, /AbortController/);
  assert.match(related, /const MAX_RELATED_PRODUCTS = 8/);
  assert.match(related, /onChange\(\[\.\.\.value, item\.slug\]\)/);
  const searchMigration = read("../../prisma/migrations/20260721180000_improve_public_search_relevance/migration.sql");
  assert.match(data, /p\.search_text_normalized LIKE/);
  assert.match(searchMigration, /COALESCE\(slug, ''\)/);
  assert.match(data, /\{ slug: \{ contains: query, mode: "insensitive" \} \}/);
});

test("related products layout retains search suggestions without AI icon or bottom hint", () => {
  assert.match(related, /<ListPlus/);
  assert.match(related, /SEARCH_SUGGESTIONS\.map/);
  assert.match(related, /<Trash2/);
  assert.match(related, /\{value\.length > 0 \? \(/);
  assert.doesNotMatch(related, /<Sparkles|<Wand/);
  assert.doesNotMatch(related, /اگر هنوز محصولی انتخاب نشده|هنوز محصول مرتبطی اضافه نشده است/);
});

test("dashboard container uses stable 30px corner utilities rather than generated jsx hashes", () => {
  assert.match(dashboard, /<main dir="rtl" className="min-h-screen overflow-x-hidden rounded-\[30px\]/);
  assert.match(dashboard, /embedded \? "rounded-\[30px\]" : "rounded-\[30px\] lg:pr-/);
  assert.doesNotMatch(dashboard, /\.jsx-ab8e73eda8ed28b0/);
});
