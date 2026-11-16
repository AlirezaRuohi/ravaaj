import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const form = readFileSync(new URL("../../components/creator/ProductSubmitForm.tsx", import.meta.url), "utf8");
const related = readFileSync(new URL("../../components/creator/RelatedProductsEditor.tsx", import.meta.url), "utf8");
const shared = readFileSync(new URL("../../components/creator/product-form-field-styles.ts", import.meta.url), "utf8");

const sectionCard = form.split("function SectionCard(")[1]?.split("\nfunction ")[0] ?? "";
const badges = form.split('title="نشان‌ها و مجوزها"')[1]?.split("<RelatedProductsEditor")[0] ?? "";
const faq = form.split('<SectionCard title="پرسش‌های متداول"')[1]?.split('<SectionCard title="نکات تکمیلی"')[0] ?? "";
const tagEditor = form.split("function TagEditorCard(")[1]?.split("\nfunction ")[0] ?? "";
const gallery = form.split('<SectionCard title="گالری تصاویر (الزامی)"')[1]?.split('<SectionCard title="ویدیو معرفی (اختیاری)"')[0] ?? "";

test("every product section uses the same violet-bordered gradient title card as related products", () => {
  assert.match(related, /rounded-\[30px\] border border-violet-200 bg-white/);
  assert.match(related, /bg-gradient-to-l from-violet-50\/80 via-white to-violet-50\/45/);
  assert.match(sectionCard, /rounded-\[30px\] border border-violet-200 bg-white/);
  assert.match(sectionCard, /rounded-t-\[29px\] bg-gradient-to-l from-violet-50\/80 via-white to-violet-50\/45/);
  assert.match(sectionCard, /bg-violet-100\/80 text-violet-700/);
  assert.match(sectionCard, /<div className="min-w-0 p-4 sm:p-6">\{children\}<\/div>/);
  assert.doesNotMatch(sectionCard, /border-slate-200/);
  // Keep overflow visible so menus, calendars, and tooltips are not clipped.
  assert.doesNotMatch(sectionCard, /overflow-hidden/);
});

test("badges, licenses, and FAQs use violet borders in their internal cards too", () => {
  assert.match(badges, /border border-violet-200 bg-white p-4/);
  assert.match(badges, /border border-violet-200 bg-violet-50\/20 p-4/);
  assert.match(badges, /"border-violet-200 hover:border-violet-300"/);
  assert.doesNotMatch(badges, /border-slate-200/);
  assert.match(faq, /rounded-full bg-violet-50 px-3 py-2 text-\[11px\] font-black text-violet-700/);
  assert.match(faq, /rounded-2xl border border-violet-200 bg-violet-50\/20/);
  assert.match(faq, /<TextInput value=\{faqQuestionInput\}/);
  assert.match(faq, /<TextArea value=\{faqAnswerInput\}/);
});

test("all tag editor tones use the same violet palette", () => {
  assert.doesNotMatch(tagEditor, /border-blue-|border-emerald-|bg-blue-|bg-emerald-/);
  assert.match(tagEditor, /shell: "border-violet-200 bg-violet-50\/20"/);
  assert.match(shared, /border-violet-200 hover:border-violet-300 focus:border-violet-500/);
});

test("gallery upload controls and mandatory cover field behavior are preserved", () => {
  assert.match(gallery, /FileDropPasteArea ariaLabel="گالری محصول" multiple/);
  assert.match(gallery, /uploadGallery\(files\)/);
  assert.match(gallery, /حداکثر ۱۰ تصویر — هر تصویر حداکثر ۵MB/);
  assert.match(form, /data-product-field="coverImageUrl"/);
  assert.match(form, /\{form\.iconImageUrl \? \(/);
  assert.match(form, /\{form\.coverImageUrl \? \(/);
});
