import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const listSource = readFileSync(new URL("../../app/needs/NeedsListClient.tsx", import.meta.url), "utf8");
const detailSource = readFileSync(new URL("../../app/needs/[slug]/page.tsx", import.meta.url), "utf8");
const needsLayoutSource = readFileSync(new URL("../../app/needs/layout.tsx", import.meta.url), "utf8");

test("needs overview appears immediately before the needs list", () => {
  const overviewCall = listSource.indexOf("<WhyImportantSection />");
  const needsList = listSource.indexOf('<section id="needs-list"');
  assert.ok(overviewCall >= 0, "needs overview should be rendered");
  assert.ok(needsList >= 0, "needs list should be rendered");
  assert.ok(overviewCall < needsList, "needs overview must render before the needs list");
  assert.equal(listSource.match(/<WhyImportantSection \/>/g)?.length, 1, "overview should render exactly once");
});

test("need detail breadcrumb compensates for the needs layout top padding", () => {
  assert.match(needsLayoutSource, /<main className="relative z-10 pt-10">/);
  assert.match(detailSource, /mx-auto mt-7 w-full max-w-\[1560px\]/);
  assert.doesNotMatch(detailSource, /mx-auto mt-17 w-full max-w-\[1560px\]/);
});
