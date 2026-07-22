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

test("landing restores the original six-card category design", () => {
  const taxonomy = read("lib/search/category-taxonomy.ts");
  const landing = read("components/Sections/DasteBandiSection.tsx");

  const declaredKeys = [...taxonomy.matchAll(/\bkey:\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(declaredKeys, expectedCategories.map(([key]) => key));

  const originalCards = [
    ["هوش مصنوعی", "ai.png", "/search?category=ai"],
    ["مقاله و محتوا", "articles.png", "/guide"],
    ["ابزار و SaaS", "tools.png", "/search?category=tools"],
    ["وب‌سایت‌ها", "websites.png", "/search?category=websites"],
    ["اپلیکیشن‌ها", "apps.png", "/search?category=apps"],
    ["محصول فیزیکی", "physical.png", "/search?category=physical"],
  ];

  assert.match(landing, /const categories: CategoryItem\[\] = \[/);
  for (const [title, file, href] of originalCards) {
    assert.match(landing, new RegExp(`title:\\s*"${title}"`));
    assert.match(landing, new RegExp(`imageSrc:\\s*"/images/categories/${file.replace(".", "\\.")}"`));
    assert.match(landing, new RegExp(`href:\\s*"${href.replace(/[?]/g, "\\?")}"`));
  }

  assert.match(landing, /lg:grid-cols-6/);
  assert.match(landing, /lg:min-h-\[214px\]/);
  assert.match(landing, /<TrendPill/);
  assert.match(landing, /popularFlameLean/);
  assert.match(landing, /category\.featured/);
  assert.match(landing, /<Image/);
  assert.doesNotMatch(landing, /const LANDING_CATEGORIES/);
  assert.doesNotMatch(landing, /مشاهده نتایج/);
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
