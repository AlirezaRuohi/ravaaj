import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../../components/forms/RawagSelect.tsx", import.meta.url), "utf8");

test("RawagSelect portal separates selectable rows without changing option dimensions", () => {
  assert.match(source, /ravaj-connection-scroll fixed z-\[150\] flex flex-col gap-2/);
  assert.match(source, /overflow-y-auto overscroll-contain/);
  assert.match(source, /min-h-11 w-full shrink-0 cursor-pointer/);
  assert.match(source, /rounded-\[13px\] border px-3 py-2/);
});

test("RawagSelect gives selected and hovered options different, stable appearances", () => {
  assert.match(source, /border-violet-200 bg-violet-100 text-violet-800/);
  assert.match(source, /border-transparent text-slate-700 hover:border-violet-100 hover:bg-violet-50/);
  assert.match(source, /transition-\[background-color,border-color,color\] duration-300/);
  assert.match(source, /motion-reduce:transition-none/);
  assert.doesNotMatch(source, /hover:(?:font-|scale-|translate-|tracking-)/);
});

test("RawagSelect preserves keyboard navigation and focus cues", () => {
  assert.match(source, /case "ArrowDown"/);
  assert.match(source, /case "ArrowUp"/);
  assert.match(source, /case "Home"/);
  assert.match(source, /case "End"/);
  assert.match(source, /case "Enter"/);
  assert.match(source, /focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500/);
  assert.match(source, /aria-selected=\{active\}/);
});
