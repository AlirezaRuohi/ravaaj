import test from "node:test";
import assert from "node:assert/strict";
import { buildSearchPerformanceReport, renderSearchPerformanceMarkdown } from "./search-performance.mjs";

const row = (date, path, clicks, impressions, position) => ({
  date, page: `https://www.ravaaj.ir${path}`, clicks, impressions, position,
});

test("7/28-day windows do not overlap and weighted position uses impressions", () => {
  const r = buildSearchPerformanceReport([
    row("2026-11-04", "/products/a", 1, 10, 10),
    row("2026-11-02", "/products/b", 0, 30, 2),
    row("2026-10-28", "/categories", 0, 6, 4),
    row("2026-10-06", "/products/a", 1, 2, 2),
  ], "2026-11-04");
  assert.equal(r.windows.products[7].current.impressions, 40);
  assert.equal(r.windows.products[7].current.averagePosition, 4);
  assert.equal(r.windows.site[7].previous.impressions, 6);
  assert.equal(r.windows.site[7].current.impressions, 40);
  assert.equal(r.windows.site[28].previous.impressions, 2);
  assert.equal(r.windows.products[28].previous.impressions, 2);
  assert.equal(r.windows.site[28].current.ctr, 1 / 46);
});

test("no prior impressions means no comparable growth value, not an invented percentage", () => {
  const r = buildSearchPerformanceReport([row("2026-11-04", "/products/a", 0, 1, 3)], "2026-11-04");
  assert.equal(r.windows.products[7].comparisonAvailable, false);
  assert.equal(r.windows.products[28].clicksDelta, null);
  assert.equal(r.windows.products[7].previous.ctr, null);
  assert.ok(renderSearchPerformanceMarkdown(r).includes("نامعتبر/بدون نمایش"));
});

test("only official property HTTPS pages are counted, query variants stay under the same pathname", () => {
  const r = buildSearchPerformanceReport([
    row("2026-11-04", "/products/a?sort=hot", 1, 2, 1),
    { ...row("2026-11-04", "/products/a", 1, 100, 1), page: "https://rawag.ir/products/a" },
    { ...row("2026-11-04", "/products/a", 1, 100, 1), page: "http://www.ravaaj.ir/products/a" },
    row("2026-11-04", "/products", 0, 3, 7),
  ], "2026-11-04");
  assert.equal(r.windows.products[7].current.impressions, 2);
  assert.equal(r.windows.site[7].current.impressions, 5);
  assert.throws(() => buildSearchPerformanceReport([], "2026-02-30"), /Invalid/);
});
