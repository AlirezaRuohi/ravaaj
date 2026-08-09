import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schemaSource = readFileSync(new URL("../../prisma/schema.prisma", import.meta.url), "utf8");
const formSource = readFileSync(new URL("../../components/needs/NeedSubmitForm.tsx", import.meta.url), "utf8");
const dataSource = readFileSync(new URL("../data/needs.ts", import.meta.url), "utf8");
const detailSource = readFileSync(new URL("../../app/needs/[slug]/NeedDetailsClient.tsx", import.meta.url), "utf8");

test("needs persist problem and solution as first-class fields", () => {
  assert.match(schemaSource, /problem\s+String\?/);
  assert.match(schemaSource, /solution\s+String\?/);
  assert.match(formSource, /problem:\s*problem\.trim\(\)/);
  assert.match(formSource, /solution:\s*solution\.trim\(\)/);
  assert.match(dataSource, /problem,\s*\n\s*solution:\s*str\(input\.solution\) \|\| null/);
  assert.match(dataSource, /problem:\s*n\.problem/);
  assert.match(dataSource, /solution:\s*n\.solution/);
});

test("need detail presents problem and proposed solution as distinct content blocks", () => {
  assert.match(detailSource, /title="مسئله و راه‌حل"/);
  assert.match(detailSource, />مسئله<\/h3>/);
  assert.match(detailSource, /\{need\.problem\}/);
  assert.match(detailSource, />راه‌حل پیشنهادی<\/h3>/);
  assert.match(detailSource, /\{need\.solution\}/);
  assert.doesNotMatch(detailSource, /title="صورت مسئله و مسیر پیشنهادی"/);
});
