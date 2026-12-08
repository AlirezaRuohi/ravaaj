import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createBreadcrumbList,
  createDirectoryEntity,
  createDirectoryItemList,
} from "./directory-structured-data";

test("directory listings use Thing entities rather than Product rich-result markup", () => {
  const list = createDirectoryItemList([
    { name: "کوییز آف ترونز", url: "https://ravaaj.ir/products/quiz-of-thrones" },
    { name: "زرین‌چارت", url: "https://ravaaj.ir/products/zarin-chart" },
  ]);

  assert.equal(list["@type"], "ItemList");
  assert.equal(list.itemListElement.length, 2);
  assert.deepEqual(list.itemListElement.map((entry) => entry.position), [1, 2]);
  for (const entry of list.itemListElement) {
    assert.equal(entry.item["@type"], "Thing");
    assert.equal(entry.item["@id"], `${entry.item.url}#entity`);
    assert.ok(entry.item.name);
  }
  assert.doesNotMatch(JSON.stringify(list), /"Product"/);
});

test("product detail entity contains only verified directory facts and no fabricated commerce data", () => {
  const entity = createDirectoryEntity({
    name: "کوییز آف ترونز",
    url: "https://ravaaj.ir/products/quiz-of-thrones",
    identifier: "quiz-of-thrones",
    description: "یک بازی آنلاین دانستنی",
    images: ["https://cdn.example.test/quiz.webp"],
    category: "اپلیکیشن موبایل",
    kind: "app",
  });
  const serialized = JSON.parse(JSON.stringify(entity));

  assert.equal(serialized["@type"], "Thing");
  assert.equal(serialized["@id"], "https://ravaaj.ir/products/quiz-of-thrones#entity");
  assert.equal(serialized.name, "کوییز آف ترونز");
  assert.equal(serialized.identifier, "quiz-of-thrones");
  assert.equal(serialized.disambiguatingDescription, "اپلیکیشن موبایل — app");
  for (const unsupported of ["offers", "review", "aggregateRating", "price", "priceCurrency"]) {
    assert.equal(Object.hasOwn(serialized, unsupported), false, unsupported);
  }
});

test("breadcrumb list has named entries and omits item from the final crumb", () => {
  const breadcrumb = createBreadcrumbList({
    id: "https://ravaaj.ir/products/quiz-of-thrones#breadcrumb",
    name: "مسیر صفحه کوییز آف ترونز",
    items: [
      { name: "رواج", url: "https://ravaaj.ir" },
      { name: "محصولات", url: "https://ravaaj.ir/products" },
      { name: "کوییز آف ترونز", url: "https://ravaaj.ir/products/quiz-of-thrones" },
    ],
  });

  assert.equal(breadcrumb["@type"], "BreadcrumbList");
  assert.equal(breadcrumb.name, "مسیر صفحه کوییز آف ترونز");
  assert.deepEqual(breadcrumb.itemListElement.map((entry) => entry.name), [
    "رواج",
    "محصولات",
    "کوییز آف ترونز",
  ]);
  assert.deepEqual(breadcrumb.itemListElement.map((entry) => entry.position), [1, 2, 3]);
  assert.equal(breadcrumb.itemListElement[0].item, "https://ravaaj.ir");
  assert.equal(breadcrumb.itemListElement[1].item, "https://ravaaj.ir/products");
  assert.equal(Object.hasOwn(breadcrumb.itemListElement[2], "item"), false);
});

test("product listing and detail routes consume the directory structured-data helpers", () => {
  const listing = readFileSync("app/products/seo-data.ts", "utf8");
  const detail = readFileSync("app/products/[slug]/page.tsx", "utf8");

  assert.match(listing, /createDirectoryItemList/);
  assert.match(listing, /createBreadcrumbList/);
  assert.match(detail, /createDirectoryEntity/);
  assert.match(detail, /createBreadcrumbList/);
  assert.doesNotMatch(listing, /"@type":\s*"Product"/);
  assert.doesNotMatch(detail, /"@type":\s*"Product"/);
});

test("landing product cards use directory entities in all variants without commerce claims", () => {
  const landing = readFileSync("components/Sections/RecommendedProductsSection.tsx", "utf8");
  assert.doesNotMatch(landing, /schema\.org\/Product\b/);
  assert.equal((landing.match(/itemType="https:\/\/schema\.org\/Thing"/g) ?? []).length, 2);
  assert.equal((landing.match(/itemProp="disambiguatingDescription"/g) ?? []).length, 2);
  assert.doesNotMatch(landing, /itemProp="(?:category|offers|review|aggregateRating|price|priceCurrency)"/);
});
