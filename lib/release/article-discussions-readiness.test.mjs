import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { checkArticleDiscussionsSchema } from "../../scripts/check-article-discussions-schema.mjs";

const complete = { history: true, articleColumn: true, articleForeignKey: true, articleIndex: true };
function fixture(...rows) {
  const calls = [];
  return {
    calls,
    async $queryRaw(parts, ...args) {
      assert.match(parts[0].trim(), /^SELECT\b/);
      calls.push({ sql: parts.join("?"), args });
      return [rows.shift()];
    },
  };
}
test("read-only gate checks physical column, relation, index and successful migration history", async () => {
  const prisma = fixture(complete, { applied: true });
  assert.deepEqual(await checkArticleDiscussionsSchema(prisma), { ready: true });
  assert.match(prisma.calls[0].sql, /discussions_articleId_fkey/);
  assert.match(prisma.calls[1].sql, /finished_at IS NOT NULL AND rolled_back_at IS NULL/);
  assert.deepEqual(prisma.calls[1].args, ["20261126100000_article_discussions"]);
});
test("missing article schema and incomplete migrations fail closed", async () => {
  for (const key of Object.keys(complete)) {
    const prisma = fixture({ ...complete, [key]: false });
    assert.deepEqual(await checkArticleDiscussionsSchema(prisma), { ready: false, reason: "article-discussion-schema-incomplete" });
    assert.equal(prisma.calls.length, 1);
  }
  assert.deepEqual(await checkArticleDiscussionsSchema(fixture(complete, { applied: false })), { ready: false, reason: "article-discussion-migration-not-applied" });
  await assert.rejects(checkArticleDiscussionsSchema({ async $queryRaw() { throw new Error("offline"); } }), /offline/);
});
test("deployment verifies comment schema without bypassing the approved migration workflow", () => {
  if (existsSync("railway.json")) {
    const config = JSON.parse(readFileSync("railway.json", "utf8"));
    assert.ok(config.deploy.preDeployCommand.includes("node scripts/check-article-discussions-schema.mjs"));
  }
  const workflow = readFileSync(".github/workflows/release-database.yml", "utf8");
  assert.match(workflow, /run: yarn db:release[\s\S]*run: node scripts\/check-article-discussions-schema\.mjs/);
  const route = readFileSync("app/api/blog/[slug]/comments/route.ts", "utf8");
  assert.match(route, /ARTICLE_COMMENTS_SCHEMA_PENDING/);
  assert.match(route, /status: 503/);
});
