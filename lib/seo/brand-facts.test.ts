import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { RAVAAJ_BRAND_NAME, RAVAAJ_BRAND_ALIASES, RAVAAJ_BRAND_DEFINITION, RAVAAJ_SOURCE_LIMITS } from "./brand-facts";
import { faqItems } from "../../data/faq-data";

test("brand identity is consistent with public FAQ and entity metadata", () => {
  assert.equal(RAVAAJ_BRAND_NAME, "رواج");
  assert.deepEqual(RAVAAJ_BRAND_ALIASES, ["Rawag", "Ravaaj"]);
  assert.ok(faqItems.find(item => item.id === 1)?.answer.startsWith(RAVAAJ_BRAND_DEFINITION));
  assert.ok(faqItems.find(item => item.id === 3)?.answer.includes(RAVAAJ_SOURCE_LIMITS));
  const layout = readFileSync("app/layout.tsx", "utf8");
  const about = readFileSync("app/about/page.tsx", "utf8");
  assert.match(layout, /description: RAVAAJ_BRAND_DEFINITION/);
  assert.match(about, /\{RAVAAJ_BRAND_DEFINITION\}/);
});
test("discovery guide exposes evidence boundaries and direct links without retired comparison", () => {
  const guide = readFileSync("app/guide/discover-iranian-digital-tools/page.tsx", "utf8");
  assert.match(guide, /answer: RAVAAJ_SOURCE_LIMITS/);
  assert.match(guide, /\{RAVAAJ_SOURCE_LIMITS\}/);
  assert.match(guide, /mainEntity: faqItems\.map/);
  assert.doesNotMatch(guide, /tameshk-flow-vs-n8n/);
  assert.ok(RAVAAJ_SOURCE_LIMITS.includes("تأیید مستقل"));
});
