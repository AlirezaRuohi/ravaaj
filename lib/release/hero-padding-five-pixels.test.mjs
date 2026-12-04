import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("the homepage hero and its skeleton share the header-relative layout", () => {
  const banner = readFileSync("components/Banner/banner.tsx", "utf8");
  const skeleton = readFileSync("components/navigation/PublicRouteSkeletons.tsx", "utf8");
  const layout = readFileSync("components/Banner/HomeHeroColumns.tsx", "utf8");

  assert.match(banner, /id="ravaj-hero"/);
  for (const source of [banner, skeleton]) {
    assert.match(source, /className=\{[^\n]*\bhomeHeroSpacing\b/);
    assert.match(source, /<HomeHeroColumns\b/);
  }
  for (const offset of [20, 24, 28]) {
    assert.ok(layout.includes(`calc(var(--site-header-height)_+_${offset}px)`));
  }
  for (const utility of ["pb-10", "sm:pb-12", "lg:pb-14"]) {
    assert.ok(layout.includes(utility));
  }
});
