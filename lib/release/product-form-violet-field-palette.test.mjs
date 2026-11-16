import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const form = read("../../components/creator/ProductSubmitForm.tsx");
const related = read("../../components/creator/RelatedProductsEditor.tsx");
const fields = form.slice(form.indexOf("function FieldLabel("), form.indexOf("function SectionCard("));

test("product form inputs, textareas and custom selects share a single violet palette", () => {
  assert.match(form, /const PRODUCT_FIELD_BASE_STYLE =/);
  assert.match(form, /const PRODUCT_FIELD_DEFAULT_STYLE =/);
  assert.match(form, /const PRODUCT_FIELD_ERROR_STYLE =/);
  assert.match(form, /border-violet-200 hover:border-violet-300 focus:border-violet-500/);
  assert.match(fields, /error \? PRODUCT_FIELD_ERROR_STYLE : PRODUCT_FIELD_DEFAULT_STYLE/g);
  assert.match(fields, /value \? "text-slate-900" : "text-slate-500"/);
  assert.match(fields, /border-violet-500 ring-4 ring-violet-100/);
  assert.match(fields, /focus-visible:border-violet-500 focus-visible:ring-4/);
});

test("validation errors and disabled controls retain distinct states", () => {
  assert.match(form, /border-rose-400 hover:border-rose-500 focus:border-rose-500/);
  assert.match(form, /disabled:cursor-not-allowed disabled:bg-slate-50/);
  assert.match(fields, /error\s*\?\s*"border-rose-400 hover:border-rose-500/);
  assert.match(fields, /aria-invalid=\{Boolean\(error\)\}/);
});

test("special form fields and related products follow the same violet contrast", () => {
  assert.match(form, /rounded-3xl border border-violet-200 bg-white p-3 transition/);
  assert.match(form, /inputClass="h-12 w-full cursor-pointer select-none rounded-2xl border border-violet-200/);
  assert.match(form, /border-violet-200 bg-violet-50\/20 p-3 transition focus-within:border-violet-500/);
  assert.match(form, /h-12 w-full rounded-2xl border border-violet-200 bg-white px-4 pr-12/);
  assert.match(form, /rounded-2xl border border-violet-200 bg-violet-50\/20 p-4 text-right/);
  assert.match(related, /border-violet-200 bg-white pr-12 pl-12/);
  assert.match(related, /placeholder:text-slate-500 hover:border-violet-300 focus:border-violet-500/);
});

test("icon and cover state are still independent of the field color changes", () => {
  assert.match(form, /\{form\.iconImageUrl \? \(/);
  assert.match(form, /\{form\.coverImageUrl \? \(/);
  assert.match(form, /title="آپلود آیکون"/);
  assert.match(form, /title="آپلود تصویر کاور"/);
});
