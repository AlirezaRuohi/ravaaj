import test from "node:test";
import assert from "node:assert/strict";
import {
  MIN_CATEGORY_HUB_PRODUCTS, PRODUCT_CATEGORY_HUBS, blogCategoryHubSlug,
  filterEligibleCategoryProducts, getProductCategoryHub, getRelatedArticlesForProductCategoryHub, hasEnoughCategoryContent,
  productCategoryHubForLabel,
  type CategoryProductCandidate,
} from "./product-category-hubs";

const valid = (slug: string, title = "محصول واقعی"): CategoryProductCandidate => ({
  slug,
  title,
  kind: "website",
  category: "بازاریابی و فروش",
  description: "ابزاری برای معرفی محصول و مدیریت سرنخ‌های فروش با امکانات مستند و توضیحات دقیق دربارهٔ نحوه استفاده.",
  tagline: "معرفی و مدیریت بازاریابی",
  metadata: {},
  updatedAt: new Date("2026-11-01"),
});

test("exactly six curated stable category URLs, no dynamic query combinations", () => {
  assert.equal(PRODUCT_CATEGORY_HUBS.length, 6);
  assert.equal(new Set(PRODUCT_CATEGORY_HUBS.map((hub) => hub.href)).size, 6);
  assert.ok(PRODUCT_CATEGORY_HUBS.every((hub) => hub.href.startsWith("/categories/products/") && !hub.href.includes("?")));
  assert.equal(getProductCategoryHub("../invalid"), null);
  assert.equal(getProductCategoryHub("marketing-sales")?.title, "بازاریابی و فروش");
});

test("legacy primary labels resolve to canonical hub without merging unrelated categories", () => {
  assert.equal(productCategoryHubForLabel("کسب‌وکار و بهره‌وری")?.slug, "productivity-business");
  assert.equal(productCategoryHubForLabel("فروش و بازاریابی")?.slug, "marketing-sales");
  assert.equal(productCategoryHubForLabel("برنامه‌نویسی و فناوری")?.slug, "development-product");
  assert.equal(productCategoryHubForLabel("بازی و سرگرمی"), null);
  assert.equal(productCategoryHubForLabel("هوش مصنوعی"), null);
  assert.equal(blogCategoryHubSlug("operations"), "productivity-business");
  assert.equal(blogCategoryHubSlug("made-up"), null);
});

test("category page and sitemap require two distinct approved, genuinely indexable products", () => {
  const hub = getProductCategoryHub("marketing-sales")!;
  const eligible = filterEligibleCategoryProducts(hub, [
    valid("real-1"), valid("real-1"), valid("real-2"),
    valid("fixture", "نمونه محصول — نمونه آزمایشی"),
    { ...valid("optout"), metadata: { seoNoIndex: true } },
    { ...valid("thin"), description: "کم", tagline: "کوتاه" },
    { ...valid("wrong-category"), category: "مالی و حسابداری" },
    { ...valid("physical"), kind: "physical" },
  ]);
  assert.deepEqual(eligible.map((p) => p.slug), ["real-1", "real-2"]);
  assert.equal(MIN_CATEGORY_HUB_PRODUCTS, 2);
  assert.ok(hasEnoughCategoryContent(eligible));
  assert.equal(hasEnoughCategoryContent([valid("real-1")]), false);
  assert.equal(hasEnoughCategoryContent([]), false);
});


test("category hubs link to articles from their own editorial topics", () => {
  const development = getProductCategoryHub("development-product")!;
  const business = getProductCategoryHub("productivity-business")!;
  const articles = [
    { slug: "growth-guide", categoryKey: "growth" },
    { slug: "product-guide", categoryKey: "product" },
    { slug: "operations-guide", categoryKey: "operations" },
    { slug: "marketing-guide", categoryKey: "marketing" },
  ];

  assert.deepEqual(
    getRelatedArticlesForProductCategoryHub(development, articles).map((article) => article.slug),
    ["product-guide", "operations-guide"],
  );
  assert.deepEqual(
    getRelatedArticlesForProductCategoryHub(business, articles).map((article) => article.slug),
    ["growth-guide", "operations-guide"],
  );
  assert.equal(getRelatedArticlesForProductCategoryHub(development, articles, 1).length, 1);
});
