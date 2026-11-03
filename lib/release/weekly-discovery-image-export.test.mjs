import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("app/weekly-discovery/WeeklyDiscoveryClient.tsx", "utf8");
const deps = JSON.parse(readFileSync("package.json", "utf8")).dependencies;
const lock = readFileSync("yarn.lock", "utf8");

test("weekly card export captures the actual rich preview, not the legacy fallback canvas", () => {
  assert.match(source, /await import\("html-to-image"\)/);
  assert.match(source, /toBlob\(target, \{/);
  assert.match(source, /getElementById\("weekly-card-export-target"\)/);
  assert.match(source, /<SharePreview[\s\S]+?forExport\s*\/>/);
  assert.match(source, /const WEEKLY_CARD_PIXEL_RATIO = 1\.25/);
  assert.match(source, /pixelRatio: WEEKLY_CARD_PIXEL_RATIO/);
  assert.match(source, /height: cardHeight/);
  assert.match(source, /Math\.ceil\(target\.scrollHeight\)/);
  assert.doesNotMatch(source, /WEEKLY_CARD_FONT|drawWeeklyWinner|drawWeeklyStat|createElement\("canvas"\)/);
});

test("weekly image uses live images, Persian font, current dates and new domain", () => {
  assert.match(source, /loading="eager"/);
  assert.match(source, /document\.fonts\.load\('700 20px "Vazirmatn"'\)/);
  assert.match(source, /ravaaj\.ir\/weekly-discovery/);
  assert.doesNotMatch(source, /rawag\.ir\/weekly-discovery/);
  assert.match(source, /\{period\.label\} • \{period\.dateRange\}/);
  assert.match(source, /forExport && "grid-cols-4 gap-3"/);
  assert.match(source, /forExport && "grid-cols-2"/);
  assert.equal(deps["html-to-image"], "1.11.13");
  assert.match(lock, /html-to-image@1\.11\.13:/);
});

test("export is clipped from page layout, compact, and never stretches while downloading", () => {
  assert.match(source, /data-weekly-export-mount[^>]*className="[^"]*left-0 top-0[^"]*h-0 w-0 overflow-hidden"/);
  assert.match(source, /id="weekly-card-export-target" className="w-\[960px\]"/);
  assert.doesNotMatch(source, /-left-\[30000px\]|mt-auto rounded-\[26px\]|h-\[1024px\] w-\[1024px\]/);
  assert.match(source, /forExport && "rounded-\[24px\] px-5 py-4"/);
  assert.match(source, /h-12 w-full min-w-0 shrink-0/g);
  assert.match(source, /isDownloading \? "در حال ساخت\.\.\."/);
});
