import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { legacyPublicArticleReplacement, resolvePublicLaunchLinks } from "./blog-links";
import { getEditorialSupplement } from "./blog-editorial-supplements";

test("launch links follow the actual public article set and preserve the six-step guide", () => {
  const items = [{ href: "/needs", cta: "نیازها" }, { href: "/blog/get-first-100-users", cta: "کاربران" }, { href: "/blog/removed", cta: "قدیمی" }];
  const stages = resolvePublicLaunchLinks(items, ["get-first-100-users"], true);
  assert.equal(stages.length, items.length);
  assert.deepEqual(stages.map(item => item.href), ["/needs", "/blog/get-first-100-users", "/blog"]);
  assert.deepEqual(resolvePublicLaunchLinks(items, ["get-first-100-users"]).map(item => item.href), ["/needs", "/blog/get-first-100-users"]);
  assert.deepEqual(resolvePublicLaunchLinks(items, [], false).map(item => item.href), ["/needs"]);
});
test("legacy article replacement is narrow and unrelated removed articles stay missing", () => {
  assert.equal(legacyPublicArticleReplacement("find-first-100-users"), "get-first-100-users");
  assert.equal(legacyPublicArticleReplacement("metrics-that-matter-for-early-products"), undefined);
  assert.equal(legacyPublicArticleReplacement("toString"), undefined);
  const page = readFileSync("app/blog/[slug]/page.tsx", "utf8");
  assert.match(page, /replacement && await getPublicBlogArticleBySlug\(replacement\)/);
  assert.match(page, /permanentRedirect/);
  assert.match(page, /notFound\(\)/);
});
test("editorial supplements are scoped, sourced, and visible before original article body", () => {
  assert.ok(getEditorialSupplement("get-first-100-users")?.answer);
  assert.ok(getEditorialSupplement("why-iranian-digital-products-go-unnoticed")?.answer.includes("احتمالی"));
  assert.equal(getEditorialSupplement("validate-problem-before-mvp")?.steps?.length, 4);
  assert.equal(getEditorialSupplement("validate-problem-before-mvp")?.sources?.length, 2);
  assert.equal(getEditorialSupplement("ai-era-product-success"), undefined);
  assert.equal(getEditorialSupplement("unknown"), undefined);
  const page = readFileSync("app/blog/[slug]/page.tsx", "utf8");
  assert.ok(page.indexOf("{supplement.answer}") < page.indexOf("<ArticleRichContent document="));
  assert.match(page, /"@type": "BlogPosting"/);
  assert.match(page, /ناشر: رواج/);
  assert.match(page, /listRelatedPublicBlogCards\(article.slug, article.categoryKey\)/);
});
