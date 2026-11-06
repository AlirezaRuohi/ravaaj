import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("editorial SEO audit is permission gated and only reads admin content", () => {
  const page = read("app/admin/articles/seo/page.tsx");
  const dashboard = read("components/blog/ArticleSeoAuditDashboard.tsx");
  const audit = read("lib/blog/article-seo-audit.ts");
  assert.match(page, /getAdminSession/);
  assert.match(page, /articles\.view/);
  assert.match(dashboard, /\/api\/admin\/blog/);
  for (const token of ["seoTitle", "seoDescription", "missingImageAlts", "internalLinks", "headings"]) assert.match(audit, new RegExp(token));
  assert.match(dashboard, /رتبه یا ایندکس گوگل نیست/);
});
test("RSS excludes nonpublic articles by sourcing published-only store", () => {
  const rss = read("app/blog/feed.xml/route.ts");
  assert.match(rss, /listPublishedBlogArticles/);
  assert.match(rss, /escapeXml/);
  assert.match(rss, /encodeURIComponent\(article.slug\)/);
  assert.match(rss, /503/);
});
test("article canonical and article internal links are indexable", () => {
  const page = read("app/blog/[slug]/page.tsx");
  const rich = read("components/blog/ArticleRichContent.tsx");
  assert.match(page, /encodeURIComponent\(article.slug\)/);
  assert.match(page, /getPublicSiteUrl/);
  assert.doesNotMatch(rich, /noreferrer nofollow/);
});
