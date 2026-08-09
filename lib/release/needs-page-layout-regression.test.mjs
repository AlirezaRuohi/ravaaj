import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const listSource = readFileSync(new URL("../../app/needs/NeedsListClient.tsx", import.meta.url), "utf8");
const detailSource = readFileSync(new URL("../../app/needs/[slug]/page.tsx", import.meta.url), "utf8");
const needsLayoutSource = readFileSync(new URL("../../app/needs/layout.tsx", import.meta.url), "utf8");

test("needs overview sits below the hero and above search and filters", () => {
  const heroCall = listSource.indexOf("<HeroBanner />");
  const overviewCall = listSource.indexOf("<WhyImportantSection />");
  const filterCall = listSource.indexOf("<FilterPanel");
  const needsList = listSource.indexOf('<section id="needs-list"');
  assert.ok(heroCall >= 0, "needs hero should be rendered");
  assert.ok(overviewCall >= 0, "needs overview should be rendered");
  assert.ok(filterCall >= 0, "needs search and filters should be rendered");
  assert.ok(needsList >= 0, "needs list should be rendered");
  assert.ok(heroCall < overviewCall, "needs overview must render below the hero");
  assert.ok(overviewCall < filterCall, "needs overview must render above search and filters");
  assert.ok(filterCall < needsList, "search and filters must remain above the needs list");
  assert.equal(listSource.match(/<WhyImportantSection \/>/g)?.length, 1, "overview should render exactly once");
});

test("need detail breadcrumb compensates for the needs layout top padding", () => {
  assert.match(needsLayoutSource, /<main className="relative z-10 pt-10">/);
  assert.match(detailSource, /mx-auto mt-7 w-full max-w-\[1560px\]/);
  assert.doesNotMatch(detailSource, /mx-auto mt-17 w-full max-w-\[1560px\]/);
});
