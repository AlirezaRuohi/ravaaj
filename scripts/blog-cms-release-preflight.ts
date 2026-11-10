import { PrismaClient } from "@prisma/client";

/** Read-only editorial release gate. Never applies migrations or edits data. */
const requiredMigrations = [
  "20261106160000_editorial_articles_phase1",
  "20261106223000_article_workflow_phase3",
  "20261107003000_article_analytics_phase4",
] as const;
const protectedTables = [
  "articles", "article_revisions", "article_slug_aliases", "article_media", "article_analytics_visits",
] as const;
const production = process.argv.includes("--production");
const db = new PrismaClient();

function checkOperatorEvidence() {
  if (!production) return;
  const backup = process.env.BLOG_CMS_BACKUP_VERIFIED_AT ?? "";
  const restore = process.env.BLOG_CMS_RESTORE_VERIFIED_AT ?? "";
  const commit = process.env.BLOG_CMS_RELEASE_COMMIT ?? "";
  const approval = process.env.BLOG_CMS_RELEASE_APPROVAL ?? "";
  const now = Date.now();
  for (const [name, value] of [["backup", backup], ["restore", restore]]) {
    const at = Date.parse(value);
    if (!Number.isFinite(at) || at > now || now - at > 86_400_000)
      throw new Error(`NO-GO: ${name} verification must have occurred within 24 hours.`);
  }
  if (!/^[a-f0-9]{40}$/.test(commit) || approval !== "GO:EDITORIAL-CMS")
    throw new Error("NO-GO: exact release commit and explicit editorial approval are required.");
  if (!(process.env.BLOG_CMS_BACKUP_REFERENCE ?? "").trim()
    || !(process.env.BLOG_CMS_RESTORE_REFERENCE ?? "").trim())
    throw new Error("NO-GO: external backup and restore evidence references are required.");
  // These are operator attestations, not proof that the backup is restorable.
  console.log(`Operator-supplied evidence exists for release ${commit.slice(0, 12)}; independently verify it before promotion.`);
}

async function main() {
  checkOperatorEvidence();
  const [migrations, tables, summary, duplicateSlugs, missingRevisions, anonGrants] = await Promise.all([
    db.$queryRaw<Array<{ migration_name: string; finished_at: Date | null; rolled_back_at: Date | null }>>`
      SELECT migration_name, finished_at, rolled_back_at
      FROM "_prisma_migrations"
      WHERE migration_name IN (
        '20261106160000_editorial_articles_phase1',
        '20261106223000_article_workflow_phase3',
        '20261107003000_article_analytics_phase4'
      )`,
    db.$queryRaw<Array<{ relname: string; relrowsecurity: boolean }>>`
      SELECT c.relname, c.relrowsecurity
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname IN ('articles','article_revisions','article_slug_aliases','article_media','article_analytics_visits')`,
    db.$queryRaw<Array<{ articles: bigint; revisions: bigint; visits: bigint; published: bigint }>>`
      SELECT (SELECT COUNT(*) FROM "articles") AS articles,
             (SELECT COUNT(*) FROM "article_revisions") AS revisions,
             (SELECT COUNT(*) FROM "article_analytics_visits") AS visits,
             (SELECT COUNT(*) FROM "articles" WHERE status = 'published') AS published`,
    db.$queryRaw<Array<{ total: bigint }>>`
      SELECT COUNT(*) AS total FROM (
        SELECT slug FROM "articles" GROUP BY slug HAVING COUNT(*) > 1
      ) duplicate_slugs`,
    db.$queryRaw<Array<{ total: bigint }>>`
      SELECT COUNT(*) AS total FROM "articles" a
      WHERE NOT EXISTS (SELECT 1 FROM "article_revisions" r WHERE r."articleId" = a.id)`,
    db.$queryRaw<Array<{ total: bigint }>>`
      SELECT COUNT(*) AS total FROM information_schema.table_privileges
      WHERE table_schema = 'public'
        AND table_name IN ('articles','article_revisions','article_slug_aliases','article_media','article_analytics_visits')
        AND grantee IN ('anon','authenticated')`,
  ]);
  const applied = new Set(migrations.filter(m => m.finished_at && !m.rolled_back_at).map(m => m.migration_name));
  const absent = requiredMigrations.filter(name => !applied.has(name));
  if (absent.length) throw new Error(`NO-GO: unapplied editorial migrations: ${absent.join(", ")}`);
  const rls = new Map(tables.map(table => [table.relname, table.relrowsecurity]));
  const unprotected = protectedTables.filter(table => rls.get(table) !== true);
  if (unprotected.length) throw new Error(`NO-GO: missing table or RLS: ${unprotected.join(", ")}`);
  if (Number(duplicateSlugs[0]?.total ?? -1) !== 0) throw new Error("NO-GO: duplicate editorial slugs");
  if (Number(missingRevisions[0]?.total ?? -1) !== 0) throw new Error("NO-GO: articles without revision history");
  if (Number(anonGrants[0]?.total ?? -1) !== 0) throw new Error("NO-GO: direct article table grants to web roles");
  const totals = summary[0];
  if (!totals || Number(totals.articles) < 1 || Number(totals.revisions) < 1)
    throw new Error("NO-GO: editorial tables have no validated content");
  console.log(JSON.stringify({
    status: "READ_ONLY_PREFLIGHT_PASS", production, migrated: applied.size,
    articles: Number(totals.articles), revisions: Number(totals.revisions),
    published: Number(totals.published), deduplicatedVisits: Number(totals.visits),
    rlsTables: protectedTables.length,
    note: "This does not certify an external backup, an authenticated editor smoke test, or production GO.",
  }));
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "NO-GO: editorial preflight failed");
  process.exitCode = 1;
}).finally(async () => { await db.$disconnect(); });
