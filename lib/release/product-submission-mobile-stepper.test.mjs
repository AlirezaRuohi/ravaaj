import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const form = readFileSync(new URL("../../components/creator/ProductSubmitForm.tsx", import.meta.url), "utf8");
const section = form.slice(form.indexOf("function StepBar("), form.indexOf("function FieldLabel(", form.indexOf("function StepBar(")));

test("mobile product stepper shows only current pair and remains two columns", () => {
  assert.match(section, /const visiblePairStart = Math\.floor\(step \/ 2\) \* 2/);
  assert.match(section, /STEPS\.slice\(visiblePairStart, visiblePairStart \+ 2\)/);
  assert.match(section, /grid grid-cols-2 gap-2[^"]*sm:hidden/);
  assert.match(section, /<ol className="hidden[^"]*sm:grid sm:grid-cols-2/);
  assert.equal(section.includes("grid gap-y-7 px-1 pt-4 sm:grid-cols-2"), false);
});

test("mobile product stepper keeps dashed neighbors and guarded navigation", () => {
  assert.match(section, /index > 0 \?/);
  assert.match(section, /index < STEPS\.length - 1 \?/);
  assert.match(section, /border-t-2 border-dashed border-violet-200/);
  assert.match(section, /disabled=\{!accessible\}/);
  assert.match(section, /onClick=\{\(\) => accessible && onStepClick\(index\)\}/);
  assert.match(section, /aria-current=\{active \? "step"/);
  assert.match(section, /index \+ 1/);
  assert.match(form, /if \(!validateStepForNavigation\(step\)\) return/);
});

test("register-product containers do not exceed mobile viewport", () => {
  assert.match(form, /embedded \? "w-full min-w-0 max-w-full pt-4/);
  assert.match(form, /max-w-6xl scroll-mt-24/);
  assert.match(form, /min-w-0 max-w-full rounded-\[2rem\] border border-slate-200 bg-white\/80/);
  assert.match(form, /<Step1 form=\{form\} setForm=\{setForm\} errors=\{fieldErrors\} \/>/);
  assert.match(form, /<Step4 form=\{form\}/);
});
