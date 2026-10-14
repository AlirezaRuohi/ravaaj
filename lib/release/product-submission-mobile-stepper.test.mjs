import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const form = readFileSync(new URL("../../components/creator/ProductSubmitForm.tsx", import.meta.url), "utf8");
const section = form.slice(form.indexOf("function StepBar("), form.indexOf("function FieldLabel(", form.indexOf("function StepBar(")));

test("mobile stepper keeps the previous and current stage visible after progressing", () => {
  assert.match(section, /const visiblePairStart = Math\.max\(0, step - 1\)/);
  assert.match(section, /STEPS\.slice\(visiblePairStart, visiblePairStart \+ 2\)/);
  assert.deepEqual([0, 1, 2, 3].map((step) => [Math.max(0, step - 1), Math.max(0, step - 1) + 1]), [
    [0, 1], [0, 1], [1, 2], [2, 3],
  ]);
  assert.match(section, /max-w-\[256px\] grid-cols-2 gap-0[^"]*sm:hidden/);
  assert.match(section, /<ol className="hidden[^"]*sm:grid sm:grid-cols-2/);
  assert.equal(section.includes("grid gap-y-7 px-1 pt-4 sm:grid-cols-2"), false);
});

test("mobile stepper uses one short continuous dashed connector between the circles", () => {
  assert.match(section, /absolute left-\[calc\(25%\+26px\)\] right-\[calc\(25%\+26px\)\] top-\[42px\]/);
  assert.match(section, /border-t-2 border-dashed border-violet-200/);
  assert.equal((section.match(/border-t-2 border-dashed border-violet-200/g) || []).length, 1);
  assert.doesNotMatch(section, /index > 0 \? <span/);
  assert.doesNotMatch(section, /index < STEPS\.length - 1 \? <span/);
});

test("mobile navigation stays guarded by stage access and validation", () => {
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
