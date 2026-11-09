import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("phase 6 preflight must be read-only and verifies migrations, RLS and history", () => {
  const check = read("scripts/blog-cms-release-preflight.ts");
  for (const marker of ["_prisma_migrations", "relrowsecurity", "article_revisions", "duplicate_slugs", "anonGrants", "NO-GO", "BLOG_CMS_BACKUP_VERIFIED_AT"]) {
    assert.ok(check.includes(marker), marker);
  }
  assert.doesNotMatch(check, /prisma migrate deploy|\bexecuteRaw\b|\bUPDATE\s+articles\b|\bDELETE\s+FROM\b/);
});
test("phase 6 browsers exercise public, mobile, security and XML routes in CI", () => {
  const pack = JSON.parse(read("package.json"));
  assert.match(pack.scripts["ci:e2e"], /test:blog-e2e/);
  assert.match(pack.scripts["ci:integration"], /blog:release:preflight/);
  const e2e = read("tests/blog/editorial-cms-phase6.spec.ts");
  for (const route of ["/blog/feed.xml", "/api/admin/blog", "/api/admin/blog/analytics", "/api/admin/blog/media"]) {
    assert.ok(e2e.includes(route), route);
  }
  assert.match(e2e, /width: 390/);
});
test("phase 6 imports late privacy fixes and requires actual backup recovery before production", () => {
  assert.match(read("components/blog/ArticleReadingTracker.tsx"), /navigator\.webdriver/);
  assert.match(read("lib/blog/article-analytics.ts"), /firstSeenAt/);
  assert.match(read("docs/blog-cms-phase6-release-runbook.md"), /pg_dump/);
  assert.match(read("docs/blog-cms-phase6-release-runbook.md"), /NO-GO/);
});
