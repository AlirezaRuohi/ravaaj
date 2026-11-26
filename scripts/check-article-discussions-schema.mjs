import { PrismaClient } from "@prisma/client";
import { pathToFileURL } from "node:url";

const migration = "20261126100000_article_discussions";

// Read-only deployment gate; never apply or resolve migrations here.
export async function checkArticleDiscussionsSchema(prisma) {
  const [schema] = await prisma.$queryRaw`
    SELECT
      to_regclass(format('%I._prisma_migrations', current_schema())) IS NOT NULL AS "history",
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'discussions' AND column_name = 'articleId'
          AND data_type = 'text' AND is_nullable = 'YES'
      ) AS "articleColumn",
      EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = to_regclass(format('%I.discussions', current_schema()))
          AND confrelid = to_regclass(format('%I.articles', current_schema()))
          AND conname = 'discussions_articleId_fkey' AND contype = 'f' AND convalidated
      ) AS "articleForeignKey",
      to_regclass(format('%I.%I', current_schema(), 'discussions_articleId_moderationStatus_createdAt_id_idx')) IS NOT NULL AS "articleIndex"
  `;
  if (!schema?.history || !schema.articleColumn || !schema.articleForeignKey || !schema.articleIndex) {
    return { ready: false, reason: "article-discussion-schema-incomplete" };
  }
  const [history] = await prisma.$queryRaw`
    SELECT EXISTS (
      SELECT 1 FROM "_prisma_migrations"
      WHERE migration_name = ${migration}
        AND finished_at IS NOT NULL AND rolled_back_at IS NULL
    ) AS "applied"
  `;
  return history?.applied
    ? { ready: true }
    : { ready: false, reason: "article-discussion-migration-not-applied" };
}

async function main() {
  if (!process.env.DATABASE_URL?.trim()) {
    console.error("[article discussions schema] DATABASE_URL is missing.");
    process.exitCode = 1;
    return;
  }
  const prisma = new PrismaClient();
  const timeout = setTimeout(() => {
    console.error("[article discussions schema] Readiness check timed out.");
    process.exit(1);
  }, 15_000);
  try {
    const result = await checkArticleDiscussionsSchema(prisma);
    if (result.ready) console.log("[article discussions schema] Ready.");
    else {
      console.error("[article discussions schema] " + result.reason + ". Complete the approved database release before deployment.");
      process.exitCode = 1;
    }
  } catch {
    console.error("[article discussions schema] Unable to verify runtime database.");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
    clearTimeout(timeout);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
