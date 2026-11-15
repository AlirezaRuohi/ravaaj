import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const detailSources = [
  ["client detail", readFileSync(new URL("../../app/needs/[slug]/NeedDetailsClient.tsx", import.meta.url), "utf8")],
  ["route detail", readFileSync(new URL("../../app/needs/[slug]/NeedDetailsClient.tsx", import.meta.url), "utf8")],
];
const globalStyles = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

for (const [label, source] of detailSources) {
  test(`${label} centers the related-item modal in the safe viewport area and keeps it compact`, () => {
    assert.match(
      source,
      /fixed inset-0 z-\[1000\] flex items-center justify-center overflow-hidden.*pt-\[5\.75rem\].*sm:pt-\[7\.25rem\].*lg:pt-\[7\.5rem\]/,
      "modal overlay should center the dialog inside the viewport area that remains below the public header",
    );
    assert.match(
      source,
      /flex max-h-\[min\(72dvh,560px\)\].*flex-col overflow-hidden.*sm:max-h-\[min\(68dvh,560px\)\]/,
      "modal should be visibly shorter than the previous full-height treatment",
    );

    assert.match(
      source,
      /connectionKind === "product" \? "افزودن محصول مرتبط" : "راه‌اندازی همراهی"/,
      "products and campaigns should share the same centered modal shell",
    );
    assert.doesNotMatch(
      source,
      /max-h-\[86dvh\]|82dvh,680px/,
      "the previous over-tall modal limits must not return",
    );
  });

  test(`${label} scrolls only the related items with the polished scrollbar hook`, () => {
    assert.match(
      source,
      /<div className="flex min-h-0 flex-1 flex-col p-4 sm:p-5">/,
      "modal body should use a constrained flex column",
    );
    assert.match(
      source,
      /<div className="ravaj-connection-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pl-2 pr-0\.5 \[scrollbar-gutter:stable\]">/,
      "related products/campaigns area should own vertical scrolling and use the custom scrollbar",
    );
    assert.doesNotMatch(
      source,
      /max-h-\[min\(72dvh,680px\)\] overflow-y-auto p-4 sm:p-6/,
      "the entire modal body must not become the scroll container",
    );
  });
}

test("related-item modal scrollbar is thin, rounded, and hides native arrow buttons", () => {
  assert.match(globalStyles, /\.ravaj-connection-scroll \{[\s\S]*scrollbar-width: thin;/);
  assert.match(globalStyles, /\.ravaj-connection-scroll::\-webkit-scrollbar \{[\s\S]*width: 7px;/);
  assert.match(globalStyles, /\.ravaj-connection-scroll::\-webkit-scrollbar-thumb \{[\s\S]*border-radius: 999px;/);
  assert.match(globalStyles, /\.ravaj-connection-scroll::\-webkit-scrollbar-button \{[\s\S]*display: none;/);
});
