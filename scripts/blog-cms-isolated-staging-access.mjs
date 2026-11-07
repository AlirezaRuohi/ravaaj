import { PrismaClient } from "@prisma/client";

// One-time, isolated Prisma Preview compatibility policy. No production / anon grants.
// Prisma's migration connection may import article rows while the pooled app role is
// RLS-denied. Policy is limited to the actual server role of this disposable database.
const flag = "approved-ravaaj-isolated-seed-20261107";
if (process.env.VERCEL_ENV !== "preview"
  || process.env.VERCEL_GIT_COMMIT_REF !== "feat/blog-cms-phase6-release-gates"
  || process.env.BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP !== flag
  || !process.env.DATABASE_URL || !process.env.DIRECT_URL) {
  throw new Error("NO-GO: isolated staging access provisioning is forbidden outside approved Preview.");
}
const pooled = new PrismaClient();
const direct = new PrismaClient({ datasources: { db: { url: process.env.DIRECT_URL } } });
const tables = [
  "articles", "article_revisions", "article_slug_aliases",
  "article_media", "article_analytics_visits",
];
const policyName = "staging_editorial_server_20261107";
async function main() {
  const [pooledRole, directRole, counts, history, relations, policies] = await Promise.all([
    pooled.$queryRaw`SELECT current_user::text AS role`,
    direct.$queryRaw`SELECT current_user::text AS role`,
    direct.$queryRaw`SELECT
      (SELECT COUNT(*) FROM "users") AS users,
      (SELECT COUNT(*) FROM "admin_users") AS admins,
      (SELECT COUNT(*) FROM "workspaces") AS workspaces,
      (SELECT COUNT(*) FROM "products") AS products,
      (SELECT COUNT(*) FROM "admin_records") AS admin_records,
      (SELECT COUNT(*) FROM "payments") AS payments`,
    direct.$queryRaw`SELECT migration_name AS name, finished_at AS finished,
      rolled_back_at AS rolled FROM "_prisma_migrations"
      WHERE migration_name IN (
      '20261106160000_editorial_articles_phase1',
      '20261106223000_article_workflow_phase3',
      '20261107003000_article_analytics_phase4')`,
    direct.$queryRaw`SELECT relname AS name, relrowsecurity AS rls
      FROM pg_class JOIN pg_namespace ON pg_namespace.oid = pg_class.relnamespace
      WHERE pg_namespace.nspname = 'public'
      AND relname IN ('articles','article_revisions','article_slug_aliases',
        'article_media','article_analytics_visits')`,
    direct.$queryRaw`SELECT tablename AS name, roles, qual, with_check AS "withCheck"
      FROM pg_policies WHERE schemaname = 'public'
      AND policyname = 'staging_editorial_server_20261107'`,
  ]);
  const role = pooledRole[0]?.role ?? "";
  if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(role)
    || ["public", "anon", "authenticated", "guest"].includes(role.toLowerCase())
    || !directRole[0]?.role) {
    throw new Error("NO-GO: an explicit, non-public server DB role is required.");
  }
  if (counts.length !== 1 || Object.values(counts[0]).some(v => BigInt(v) !== 0n)) {
    throw new Error("NO-GO: staging policy refuses any real user, admin, workspace, product or payment data.");
  }
  const required = new Set([
    "20261106160000_editorial_articles_phase1",
    "20261106223000_article_workflow_phase3",
    "20261107003000_article_analytics_phase4",
  ]);
  if (history.length !== required.size
    || history.some(x => !required.has(x.name) || !x.finished || x.rolled)
    || relations.length !== tables.length || relations.some(x => !x.rls)) {
    throw new Error("NO-GO: editorial schema, migrations and row-level security must all be present.");
  }
  if (policies.length && (policies.length !== tables.length
    || policies.some(p => !tables.includes(p.name)
      || !p.roles?.includes(role) || p.qual !== "true"
      || p.withCheck !== "true"))) {
    throw new Error("NO-GO: existing staging policy does not match the reviewed server-only grant.");
  }
  if (!policies.length) {
    // The direct migration role must have authority to create policies.
    // Never disable RLS and never grant permissions to anon/authenticated.
    await direct.$transaction(async tx => {
      for (const table of tables) {
        await tx.$executeRawUnsafe(
          `CREATE POLICY "${policyName}" ON "${table}" FOR ALL TO "${role}" USING (true) WITH CHECK (true)`
        );
      }
    });
    console.log("Isolated staging: created five role-scoped RLS policies for the server DB role.");
  } else {
    console.log("Isolated staging: verified existing role-scoped RLS policies.");
  }
  const visible = await pooled.$queryRaw`SELECT
    (SELECT COUNT(*) FROM "articles") AS articles,
    (SELECT COUNT(*) FROM "article_revisions") AS revisions`;
  console.log(`Isolated staging RLS visibility: articles=${visible[0]?.articles}, revisions=${visible[0]?.revisions}.`);
}
main().catch(error => {
  console.error(error instanceof Error ? error.message : "NO-GO: staging server role provision failed");
  process.exitCode = 1;
}).finally(async () => { await pooled.$disconnect(); await direct.$disconnect(); });
