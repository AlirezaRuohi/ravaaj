import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
test("article cards show persisted publication date and reading time", () => {
  assert.match(read("../../app/blog/page.tsx"), /publishedAt: article\.publishedAt/);
  const explorer = read("../../app/blog/BlogExplorer.tsx");
  assert.match(explorer, /dateTime=\{article\.publishedAt\}/);
  assert.match(explorer, /<Clock[^>]*\/>\{article\.readTime\}/);
});
test("rich text has scoped readable typography and an article surface", () => {
  const css = read("../../app/blog/blog.module.css");
  assert.match(css, /\.articleBody\s*\{[^}]*background: #fff;[^}]*font-size: 18px;/);
  assert.match(css, /\.articleBody h2 \{ font-size:/);
});
test("article comments are attached to the article, public only after moderation and authenticated for writes", () => {
  const route = read("../../app/api/blog/[slug]/comments/route.ts");
  assert.match(route, /articleId: article\.id/);
  assert.match(route, /moderationStatus: "published", deletedAt: null/);
  assert.match(route, /articlePublicWhere\(\)/);
  assert.match(route, /await getSessionUserId\(\)/);
  assert.match(route, /moderationStatus: "pending_review"/);
  assert.match(read("../../prisma/schema.prisma"), /article\s+Article\?\s+@relation\(fields: \[articleId\]/);
  assert.match(read("../admin/core-entity-query.ts"), /entityType: "article", entityId: row\.articleId/);
});
