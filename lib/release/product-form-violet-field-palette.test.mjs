import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const form = read("../../components/creator/ProductSubmitForm.tsx");
const related = read("../../components/creator/RelatedProductsEditor.tsx");
const styles = read("../../components/creator/product-form-field-styles.ts");
const fields = form.slice(form.indexOf("function FieldLabel("), form.indexOf("function SectionCard("));

test("all product text and search inputs use the same reference geometry and violet palette", () => {
  assert.match(styles, /const PRODUCT_FIELD_BASE_STYLE =/);
  assert.match(styles, /const PRODUCT_FIELD_DEFAULT_STYLE =/);
  assert.match(styles, /const PRODUCT_FIELD_ERROR_STYLE =/);
  assert.match(styles, /const PRODUCT_FIELD_INPUT_STYLE =/);
  assert.match(styles, /const PRODUCT_FIELD_SELECT_STYLE =/);
  assert.match(styles, /const PRODUCT_FIELD_TEXTAREA_STYLE =/);
  assert.match(styles, /w-full min-w-0 rounded-2xl border bg-white outline-none transition/);
  assert.match(styles, /h-12 sm:h-14 text-sm font-bold text-slate-900/);
  assert.match(styles, /border-violet-200 hover:border-violet-300 focus:border-violet-500/);
  assert.match(styles, /placeholder:text-slate-500/);

  assert.match(form, /from "@\/components\/creator\/product-form-field-styles"/);
  assert.match(fields, /PRODUCT_FIELD_BASE_STYLE/);
  assert.match(fields, /PRODUCT_FIELD_DEFAULT_STYLE/);
  assert.match(fields, /PRODUCT_FIELD_INPUT_STYLE/);
  assert.match(fields, /PRODUCT_FIELD_SELECT_STYLE/);
  assert.match(fields, /PRODUCT_FIELD_TEXTAREA_STYLE/);
  assert.match(related, /from "@\/components\/creator\/product-form-field-styles"/);
  assert.match(related, /className=\{\[PRODUCT_FIELD_BASE_STYLE, PRODUCT_FIELD_DEFAULT_STYLE, PRODUCT_FIELD_INPUT_STYLE, "pr-12 pl-12 text-right"\]\.join\(" "\)\}/);
});

test("product submission form keeps validation and disabled states distinct", () => {
  assert.match(styles, /border-rose-400 hover:border-rose-500 focus:border-rose-500/);
  assert.match(styles, /disabled:cursor-not-allowed disabled:bg-slate-50/);
  assert.match(fields, /error \? PRODUCT_FIELD_ERROR_STYLE : PRODUCT_FIELD_DEFAULT_STYLE/g);
  assert.match(fields, /error\s*\?\s*"border-rose-400 hover:border-rose-500/);
  assert.match(fields, /aria-invalid=\{Boolean\(error\)\}/);
});

test("tags, date, time, select and textareas keep the reference field treatment", () => {
  assert.match(form, /min-h-12 rounded-2xl border border-violet-200 bg-white p-3 transition/);
  assert.match(form, /inputClass=\{\[PRODUCT_FIELD_BASE_STYLE, PRODUCT_FIELD_DEFAULT_STYLE, PRODUCT_FIELD_INPUT_STYLE,/);
  assert.match(form, /className=\{classNames\(\s*PRODUCT_FIELD_BASE_STYLE,\s*PRODUCT_FIELD_DEFAULT_STYLE,\s*PRODUCT_FIELD_INPUT_STYLE,\s*"pl-4 pr-12 text-center font-mono/);
  assert.match(form, /border-violet-200 bg-violet-50\/20 p-3 transition focus-within:border-violet-500/);
  assert.match(form, /rounded-2xl border border-violet-200 bg-violet-50\/20 p-4 text-right/);
  assert.match(fields, /value \? "text-slate-900" : "text-slate-500"/);
  assert.match(fields, /border-violet-500 ring-4 ring-violet-100/);
});

test("media and image state remain independent from field styling", () => {
  assert.match(form, /\{form\.iconImageUrl \? \(/);
  assert.match(form, /\{form\.coverImageUrl \? \(/);
  assert.match(form, /title="آپلود آیکون"/);
  assert.match(form, /title="آپلود تصویر کاور"/);
  assert.match(form, /<SectionCard title="گالری تصاویر \(الزامی\)"/);
});
