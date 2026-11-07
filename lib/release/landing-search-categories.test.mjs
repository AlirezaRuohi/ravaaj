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
    ["هوش مصنوعی", "ai.png", "/categories"],
    ["ابزار و SaaS", "tools.png", "/categories"],
    ["وب‌سایت‌ها", "websites.png", "/categories"],
    ["اپلیکیشن‌ها", "apps.png", "/categories"],
    ["آموزش و یادگیری", "apps.png", "/categories"],
  ];

  assert.match(landing, /const categories: CategoryItem\[\] = \[/);
  for (const [title, file, href] of originalCards) {
    assert.match(landing, new RegExp(`title:\\s*"${title}"`));
    assert.match(landing, new RegExp(`imageSrc:\\s*"/images/categories/${file.replace(".", "\\.")}"`));
    assert.match(landing, new RegExp(`href:\\s*"${href.replace(/[?]/g, "\\?")}"`));
  }

  // Every category card goes to the actual category directory, including when
  // the landing CMS config supplies a different href for its display content.
  assert.equal((landing.match(/href: "\/categories"/g) ?? []).length, originalCards.length);
  assert.match(landing, /href="\/categories"\s+aria-label="مشاهده همه دسته‌بندی‌های رواج"/);
  assert.doesNotMatch(landing, /href: item\.href|href: item\.href \|\| fallback\.href/);
  assert.doesNotMatch(landing, /href: "\/(?:search|products)\?category=/);

  assert.match(landing, /lg:grid-cols-5/);
  assert.match(landing, /lg:min-h-\[214px\]/);
  assert.match(landing, /<TrendPill/);
  assert.match(landing, /popularFlameLean/);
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
  assert.match(route, /cleanPublicSearchParams\(url\.searchParams\)/);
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

test("home recommendations use actual digital product types and request each tab from the backend", () => {
  const recommendations = read("components/Sections/RecommendedProductsSection.tsx");
  const api = read("app/api/products/route.ts");
  const data = read("lib/data/products.ts");
  assert.match(recommendations, /key: "website", label: "وب‌سایت"/);
  assert.match(recommendations, /key: "app", label: "اپلیکیشن"/);
  for (const kind of ["digital", "automation", "agent", "bot"]) {
    assert.match(recommendations, new RegExp('key: "' + kind + '"'));
  }
  assert.doesNotMatch(recommendations.slice(recommendations.indexOf("const tabs:"), recommendations.indexOf("const products:")), /محصول فیزیکی/);
  assert.match(recommendations, /primaryKind=\$\{encodeURIComponent\(activeTab\)\}/);
  assert.match(api, /primaryKind, statusGroups, sort/);
  assert.match(data, /PRODUCT_LANDING_KIND_DB_VALUES\[options\.primaryKind\]/);
});
