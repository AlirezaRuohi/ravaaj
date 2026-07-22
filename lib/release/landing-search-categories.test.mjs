import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (path) => fs.readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const expectedCategories = [
  ["apps", "اپ موبایل"],
  ["websites", "وب و SaaS"],
  ["tools", "ابزار دیجیتال"],
  ["physical", "محصول فیزیکی"],
  ["hardware", "سخت‌افزار"],
  ["services", "خدمات"],
  ["content", "محتوا"],
];

test("landing shows one searchable category card for each available artwork", () => {
  const taxonomy = read("lib/search/category-taxonomy.ts");
  const landing = read("components/Sections/DasteBandiSection.tsx");

  const declaredKeys = [...taxonomy.matchAll(/\bkey:\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(declaredKeys, expectedCategories.map(([key]) => key));
  for (const [key, label] of expectedCategories) {
    assert.match(taxonomy, new RegExp(`key:\\s*"${key}"`));
    assert.match(taxonomy, new RegExp(`label:\\s*"${label}"`));
  }

  const landingArtwork = [
    ["ai", "هوش مصنوعی", "ai.png"],
    ["content", "محتوا", "articles.png"],
    ["tools", "ابزار دیجیتال", "tools.png"],
    ["websites", "وب و SaaS", "websites.png"],
    ["apps", "اپ موبایل", "apps.png"],
    ["physical", "محصول فیزیکی", "physical.png"],
  ];

  assert.match(landing, /const LANDING_CATEGORIES[^=]*= \[/);
  for (const [id, label, file] of landingArtwork) {
    assert.match(landing, new RegExp(`id:\\s*"${id}"`));
    assert.match(landing, new RegExp(`imageSrc:\\s*"/images/categories/${file.replace(".", "\\.")}"`));
    if (id === "ai") assert.match(landing, new RegExp(`label:\\s*"${label}"`));
  }
  assert.match(landing, /query:\s*"هوش مصنوعی"/);
  assert.match(landing, /categoryKey:\s*"tools"/);
  assert.match(landing, /lg:grid-cols-6/);
  assert.match(landing, /<Image/);
  assert.match(landing, /\/search\?category=/);
  assert.doesNotMatch(landing, /id:\s*"(?:hardware|services)"/);
  assert.doesNotMatch(landing, /href:\s*"\/guide"/);
  assert.doesNotMatch(landing, /لانچ جدید|رشد امروز|مطلب جدید/);
});

test("search keeps the selected category across every content type", () => {
  const page = read("components/ravaj-search-page.tsx");
  const data = read("lib/data/public-search.ts");
  const route = read("app/api/search/items/route.ts");

  assert.match(page, /const category = isCategoryKey\(params\?\.category\)/);
  assert.match(page, /if \(category !== "all" && item\.category !== category\) return false/);
  assert.match(page, /category: category === "all" \? undefined : category/);
  assert.match(data, /categorySqlCondition/);
  assert.match(data, /campaignCategory = meta\.category/);
  assert.match(route, /normalizeSearchCategoryKey\(value\("category"\)\)/);
});
