import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../../components/Sections/RecommendedProductsSection.tsx", import.meta.url), "utf8");
const productCard = source.split("function ProductCard(")[1]?.split("function HoverFullText(")[0] ?? "";
const leaders = source.split("function LeadersCard(")[1]?.split("function HeaderBlock(")[0] ?? "";

test("landing product cards use light logo plates in both regular and featured variants", () => {
  assert.ok(productCard, "ProductCard must exist");
  assert.ok(productCard.includes('size={46} fit="contain" className="h-full w-full rounded-[11px]"'));
  assert.ok(productCard.includes('size={72} fit="contain" className="h-full w-full rounded-[12px]"'));
  assert.equal(productCard.split("border-slate-200/90 bg-white").length - 1, 2);
  assert.ok(productCard.includes("ring-[4px] ring-white"), "featured logo must remain visible across cover boundary");
  assert.ok(productCard.includes("h-10 w-10 shrink-0"), "regular logo must not shrink next to long titles");
});

test("no 118 percent oversized logo or purple backing remains in landing product cards", () => {
  assert.ok(!productCard.includes('h-[118%] w-[118%]'));
  assert.ok(!productCard.includes('bg-violet-700 text-white shadow-xl shadow-violet-700/35'));
  assert.ok(!productCard.includes('bg-gradient-to-br from-violet-700 to-violet-600 text-white shadow-lg'));
  assert.ok(productCard.includes("overflow-hidden"), "logo clipping must be contained by the new plate");
});

test("the existing leaderboard keeps the same contrast plate and image fitting", () => {
  assert.ok(leaders.includes('fit="contain"'));
  assert.ok(leaders.includes("border-slate-200/90 bg-white p-1"));
  assert.ok(source.includes('fit === "contain" ? "object-contain" : "object-cover"'));
});
