import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const detailSources = [
  ["client detail", readFileSync(new URL("../../app/needs/[slug]/NeedDetailsClient.tsx", import.meta.url), "utf8")],
  ["route detail", readFileSync(new URL("../../app/needs/[slug]/page.tsx", import.meta.url), "utf8")],
];

for (const [label, source] of detailSources) {
  test(`${label} keeps the related-item modal compact and scrolls the item area`, () => {
    assert.match(
      source,
      /flex max-h-\[86dvh\].*flex-col overflow-hidden.*sm:max-h-\[min\(82dvh,680px\)\]/,
      "modal should have a bounded responsive height",
    );
    assert.match(
      source,
      /<div className="flex min-h-0 flex-1 flex-col p-4 sm:p-6">/,
      "modal body should use a constrained flex column",
    );
    assert.match(
      source,
      /<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain \[scrollbar-gutter:stable\]">/,
      "related products/campaigns area should own vertical scrolling",
    );
    assert.doesNotMatch(
      source,
      /max-h-\[min\(72dvh,680px\)\] overflow-y-auto p-4 sm:p-6/,
      "the entire modal body must not remain the scroll container",
    );
  });
}
