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
];

test("landing category grid excludes the removed articles/content category", () => {
  const taxonomy = read("lib/search/category-taxonomy.ts");
  const landing = read("components/Sections/DasteBandiSection.tsx");

  const declaredKeys = [...taxonomy.matchAll(/\bkey:\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(declaredKeys, expectedCategories.map(([key]) => key));

  const originalCards = [
    ["هوش مصنوعی", "ai.png", "/search?category=ai"],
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

  assert.match(landing, /lg:grid-cols-5/);
  assert.match(landing, /lg:min-h-\[214px\]/);
  assert.match(landing, /<TrendPill/);
  assert.doesNotMatch(landing, /popularFlameLean|popularFlameGlow|popularDiagonalSparks/);
  assert.match(landing, /category\.featured/);
  assert.match(landing, /<Image/);
  assert.doesNotMatch(landing, /const LANDING_CATEGORIES/);
  assert.doesNotMatch(landing, /مشاهده نتایج/);
  assert.doesNotMatch(landing, /articles\.png/);
  assert.doesNotMatch(taxonomy, /key:\s*"content"|label:\s*"محتوا"/);
});


test("landing suggested topics use the approved discovery set", () => {
  const landing = read("components/Sections/DasteBandiSection.tsx");

  for (const label of ["رشد و بازاریابی", "طراحی و خلاقیت", "ابزارهای تیمی", "نوکد و اتوماسیون"]) {
    assert.match(landing, new RegExp(`label:\\s*"${label}"`));
  }

  for (const oldLabel of ["بهره‌وری", "توسعه‌دهندگان", "فینتک و مالی"]) {
    assert.doesNotMatch(landing, new RegExp(`label:\\s*"${oldLabel}"`));
  }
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


test("removed articles/content category is absent from selectable project taxonomies", () => {
  const files = [
    "components/creator/ProductSubmitForm.tsx",
    "app/creator/products/[id]/edit/ProductEditPageClient.tsx",
    "app/(dashboard)/me/MeDashboardClient.tsx",
    "app/admin/_components/ProductAdminClient.tsx",
    "lib/content-taxonomy.ts",
    "lib/search/category-taxonomy.ts",
    "components/ravaj-search/config.tsx",
    "components/Sections/RecommendedProductsSection.tsx",
    "components/layout/Footer.tsx",
    "data/faq-data.ts",
  ];

  const removedProductCategory = ["آموزش", "و", "محتوا"].join(" ");
  for (const path of files) {
    const source = read(path);
    assert.equal(source.includes(removedProductCategory), false, `${path} still exposes the removed category`);
  }

  const recommendations = read("components/Sections/RecommendedProductsSection.tsx");
  assert.doesNotMatch(recommendations, /label:\s*"مقاله"/);

  const footer = read("components/layout/Footer.tsx");
  assert.doesNotMatch(footer, /label:\s*"محتوا"|label:\s*"مقاله‌ها"/);
});
