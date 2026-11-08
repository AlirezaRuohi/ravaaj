import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(
  new URL("../../components/Sections/RecommendedProductsSection.tsx", import.meta.url),
  "utf8",
);
const leaderSection = source.split("function LeadersCard({ products }")[1]?.split("function HeaderBlock(")[0] ?? "";

test("the leader list provides a light contrast plate for every logo", () => {
  assert.ok(leaderSection, "leader section must exist");
  assert.match(leaderSection, /border-slate-200\/90 bg-white p-1/);
  assert.match(leaderSection, /shadow-\[0_6px_18px_rgba\(15,23,42,0\.08\)\]/);
  assert.match(leaderSection, /sm:p-\[5px\]/);
  assert.doesNotMatch(leaderSection, /colors\[index\]|bg-gradient-to-br text-white/);
});

test("leader logos are entirely visible without stretching or overflow", () => {
  assert.match(leaderSection, /fit="contain"/);
  assert.match(leaderSection, /className="h-full w-full rounded-\[11px\]/);
  assert.doesNotMatch(leaderSection, /h-\[118%\]|w-\[118%\]/);
  assert.match(leaderSection, /overflow-hidden rounded-\[16px\]/);
});

test("other product icon placements preserve their original cover behavior", () => {
  assert.match(source, /fit = "cover"/);
  assert.match(source, /fit === "contain" \? "object-contain" : "object-cover"/);
  assert.match(source, /<ProductIcon product=\{product\} size=\{72\}/);
  assert.match(source, /<ProductIcon product=\{product\} size=\{46\}/);
});
