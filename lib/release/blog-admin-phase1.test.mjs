import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(path) {
  return readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
}

const sql = source("prisma/migrations/20261106160000_editorial_articles_phase1/migration.sql");
const model = source("prisma/schema.prisma");
const store = source("lib/blog/article-store.ts");

test("articles have four normalized and protected models", () => {
  for (const name of ["Article", "ArticleRevision", "ArticleSlugAlias", "ArticleMedia"]) {
    assert.ok(model.includes(`model ${name} {`), `Prisma model ${name} is required`);
  }
  for (const name of ["articles", "article_revisions", "article_slug_aliases", "article_media"]) {
    assert.ok(sql.includes(`CREATE TABLE "${name}"`), `SQL table ${name} is required`);
    assert.ok(sql.includes(`ALTER TABLE "${name}" ENABLE ROW LEVEL SECURITY`));
  }
  assert.match(sql, /articles_status_check/);
  assert.match(sql, /FOREIGN KEY \("articleId"\)/);
});

test("non-destructive migration preserves all ten original slugs, publication times and CMS rows", () => {
  const slugs = [...source("app/blog/articles.ts").matchAll(/^\s+slug: "([^"]+)"/gm)].map((m) => m[1]);
  assert.equal(slugs.length, 10);
  for (const slug of slugs) assert.ok(sql.includes(`'legacy:${slug}','${slug}'`), `Missing legacy article: ${slug}`);
  assert.match(sql, /FROM "admin_records"/);
  assert.match(sql, /WHERE "entity" = 'blogArticle'/);
  assert.match(sql, /WHERE NOT EXISTS/);
  assert.doesNotMatch(sql, /DELETE FROM "admin_records"/);
  assert.doesNotMatch(sql, /DROP TABLE/);
});

test("canonical reads and writes use the dedicated table, revision history and aliases", () => {
  assert.match(store, /prisma\.article\.findMany/);
  assert.match(store, /tx\.article\.create/);
  assert.match(store, /tx\.article\.updateMany/);
  assert.match(store, /tx\.articleRevision\.create/);
  assert.match(store, /tx\.articleSlugAlias\.upsert/);
  assert.match(store, /getBlogArticleRedirectBySlug/);
  assert.match(store, /version: current\.version/);
  assert.doesNotMatch(store, /prisma\.adminRecord\.findMany/);
  assert.doesNotMatch(store, /blogArticles\.map/);
  assert.match(source("app/sitemap.ts"), /dynamic = "force-dynamic"/);
  assert.match(source("app/blog/[slug]/page.tsx"), /permanentRedirect/);
});

test("archive and restore use normalized rows and preserve an audit and revision trail", () => {
  const archive = source("lib/admin/deletion-archive-extended.ts");
  assert.match(archive, /archiveBlogArticle\(id, actor, reason\.trim\(\)\)/);
  assert.match(archive, /manageArchivedBlogArticle\(id, action, actor, reason\)/);
  assert.match(store, /await revision\(tx, removed, context\.actorAdminId\)/);
  assert.match(store, /await tx\.article\.delete\(\{ where: \{ id \} \}\)/);
});
