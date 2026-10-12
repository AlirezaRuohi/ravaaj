import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../../app/rawag-plus-preview/plus-store.module.css", import.meta.url), "utf8");
const page = readFileSync(new URL("../../app/rawag-plus-preview/PlusStoreClient.tsx", import.meta.url), "utf8");
const browser = readFileSync(new URL("../../tests/mobile/rawag-plus-plans-responsive.spec.ts", import.meta.url), "utf8");

test("mobile hero has a single definitive bottom-of-file mobile layout", () => {
  const end = css.slice(css.indexOf("/* Public-landing style, with one predictable responsive override layer. */"));
  assert.ok(end.includes("flex-direction: column;"));
  assert.ok(end.includes("grid-template-columns: repeat(2, minmax(0, 1fr));"));
  assert.ok(end.includes(".heroImage { width: clamp(160px, 46vw, 250px); }"));
  assert.ok(end.includes(".heroCopy { max-width: none; }"));
});

test("mobile four-term pricing control does not require horizontal scrolling", () => {
  const end = css.slice(css.indexOf("/* Public-landing style, with one predictable responsive override layer. */"));
  assert.match(end, /\.periodSwitch\s*\{[\s\S]*?grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(end, /\.period, \.periodActive\s*\{[\s\S]*?min-width: 0/);
  assert.match(page, /aria-label="انتخاب دوره اشتراک"/);
  assert.match(page, /aria-pressed=\{periodMonths === period.months\}/);
});

test("plans, search and modal retain adaptable mobile layout and browser coverage", () => {
  assert.match(css, /@media \(max-width: 350px\)/);
  assert.match(css, /\.planGrid \{ grid-template-columns: minmax\(0, 1fr\); gap: 24px; \}/);
  assert.match(css, /\.categoryBar \{ overscroll-behavior-inline: contain; \}/);
  assert.match(css, /\.detailsDialog \{ max-width: calc\(100vw - 24px\)/);
  for (const width of [320, 375, 390, 768, 1024, 1440])
    assert.ok(browser.includes(`width: ${width}`));
  assert.ok(page.includes('href="#plus-plans"'));
  assert.ok(page.includes('href="#plus-addons"'));
});
