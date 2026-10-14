import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const form = readFileSync(new URL("../../components/creator/ProductSubmitForm.tsx", import.meta.url), "utf8");
const section = form.slice(form.indexOf("function StepBar("), form.indexOf("function FieldLabel(", form.indexOf("function StepBar(")));

test("mobile product stepper retains all four stages in one horizontally scrollable track", () => {
  assert.match(section, /\{STEPS\.map\(\(item, index\) => \{/);
  assert.doesNotMatch(section, /STEPS\.slice\(/);
  assert.match(section, /product-mobile-steps[^"]*overflow-x-auto/);
  assert.match(section, /relative flex w-max items-start/);
  assert.match(section, /data-step-index=\{index\}/);
  assert.match(section, /w-\[120px\] shrink-0 snap-start/);
  assert.match(section, /<ol className="hidden[^"]*sm:grid sm:grid-cols-2/);
});

test("mobile stage navigation keeps current and previous stages visible without scrolling the page", () => {
  assert.match(section, /useRef<HTMLDivElement>\(null\)/);
  assert.match(section, /Math\.max\(0, step - 1\)/);
  assert.match(section, /getBoundingClientRect\(\)\.right/);
  assert.match(section, /viewport\.scrollBy\(\{ left: offset, behavior: "smooth" \}\)/);
  assert.doesNotMatch(section, /scrollIntoView/);
  assert.match(section, /disabled=\{!accessible\}/);
  assert.match(section, /onClick=\{\(\) => accessible && onStepClick\(index\)\}/);
  assert.match(form, /if \(!validateStepForNavigation\(step\)\) return/);
});

test("mobile stepper has one connected short dotted line and never renders scrollbars", () => {
  assert.match(section, /\{index < STEPS\.length - 1 \? \(/);
  assert.match(section, /right-\[calc\(50%\+31px\)\] top-\[30px\] z-0 w-\[58px\] border-t-2 border-dashed/);
  assert.doesNotMatch(section, /absolute left-\[60px\] right-\[60px\]/);
  assert.equal((section.match(/border-t-2 border-dashed border-violet-200/g) || []).length, 1);
  assert.match(section, /scrollbar-width: none/);
  assert.match(section, /-ms-overflow-style: none/);
  assert.match(section, /\.product-mobile-steps::-webkit-scrollbar \{ display: none/);
  assert.match(section, /overscroll-x-contain/);
});

test("register-product containers do not exceed mobile viewport", () => {
  assert.match(form, /embedded \? "w-full min-w-0 max-w-full pt-4/);
  assert.match(form, /max-w-6xl scroll-mt-24/);
  assert.match(form, /min-w-0 max-w-full rounded-\[2rem\] border border-slate-200 bg-white\/80/);
  assert.match(form, /<Step1 form=\{form\} setForm=\{setForm\} errors=\{fieldErrors\} \/>/);
  assert.match(form, /<Step4 form=\{form\}/);
});
