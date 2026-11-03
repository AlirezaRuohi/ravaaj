import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const layout = readFileSync(new URL("../../app/hamrahi/[slug]/layout.tsx", import.meta.url), "utf8");

test("every campaign detail has a consistent brand-first SEO title", () => {
  assert.match(layout, /const seoTitle = `رواج \| \$\{item\.title\}`/);
  assert.match(layout, /title: \{ absolute: seoTitle \}/);
  assert.equal((layout.match(/title: seoTitle,/g) ?? []).length, 2);
  assert.doesNotMatch(layout, /title: item\.title,/);
});

test("campaign SEO preserves canonical, descriptions and test-campaign noindex", () => {
  assert.match(layout, /alternates: \{ canonical \}/);
  assert.match(layout, /description,/);
  assert.match(layout, /isTestCampaignSlug\(item\.slug\)/);
  assert.match(layout, /absolute: "رواج \| همراهی پیدا نشد"/);
});
