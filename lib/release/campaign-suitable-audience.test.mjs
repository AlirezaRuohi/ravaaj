import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("campaign form replaces why-now with structured suitable-audience editor", async () => {
  const form = await read("components/creator/CampaignSubmitForm.tsx");
  assert.match(form, /مناسب چه کسانی است؟/);
  assert.match(form, /افزودن مخاطب/);
  assert.match(form, /یا فقط توضیح کلی بنویس/);
  assert.match(form, /suitableForDescription/);
  assert.match(form, /suitableFor: form\.suitableFor/);
  assert.doesNotMatch(form, /چرا الان؟/);
  assert.doesNotMatch(form, /form\.whyNow/);
});

test("campaign persistence stores structured suitable audience and removes legacy why-now metadata", async () => {
  const data = await read("lib/data/campaigns.ts");
  assert.match(data, /function normalizeCampaignAudience/);
  assert.match(data, /suitableFor: normalizeCampaignAudience\(input\.suitableFor\)/);
  assert.match(data, /suitableForDescription: cleanText\(input\.suitableForDescription\)/);
  assert.match(data, /delete nextMeta\.whyNow/);
});

test("public campaign overview renders audience section without why-now card", async () => {
  const overview = await read("components/hamrahi/CampaignOverview.tsx");
  assert.match(overview, /مناسب چه کسانی است؟/);
  assert.match(overview, /item\.suitableForDescription/);
  assert.match(overview, /audience\.description/);
  assert.doesNotMatch(overview, /چرا الان؟/);
});
