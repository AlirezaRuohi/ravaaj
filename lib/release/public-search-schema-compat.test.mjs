import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const publicSearch = readFileSync(new URL("../data/public-search.ts", import.meta.url), "utf8");
const makerRoute = readFileSync(new URL("../../app/api/search/makers/route.ts", import.meta.url), "utf8");

test("public search hydration does not implicitly select workspace-era scalar columns", () => {
  assert.match(publicSearch, /const publicSearchProductSelect = \{/);
  assert.match(publicSearch, /const publicSearchNeedSelect = \{/);
  assert.match(publicSearch, /const publicSearchCampaignSelect = \{/);
  assert.match(publicSearch, /select: publicSearchProductSelect/);
  assert.match(publicSearch, /select: publicSearchNeedSelect/);
  assert.match(publicSearch, /select: publicSearchCampaignSelect/);
  assert.doesNotMatch(publicSearch, /prisma\.product\.findMany\(\{[\s\S]{0,180}include:/);
  assert.doesNotMatch(publicSearch, /prisma\.need\.findMany\(\{[\s\S]{0,180}include:/);
  assert.doesNotMatch(publicSearch, /prisma\.campaign\.findMany\(\{[\s\S]{0,180}include:/);
});

test("maker enrichment degrades cleanly while workspace tables are pending", () => {
  assert.match(makerRoute, /isDatabaseSchemaDriftError/);
  assert.match(makerRoute, /workspace schema unavailable; omitting maker matches/);
  assert.match(makerRoute, /code: "WORKSPACE_SCHEMA_PENDING"/);
  assert.match(makerRoute, /items: \[\]/);
});
