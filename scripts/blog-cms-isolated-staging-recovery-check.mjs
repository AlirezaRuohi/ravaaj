import { PrismaClient } from "@prisma/client";

// Narrow recovery for the disposable staging DB after a *data-specific*
// legacy slug migration fails due to the absence of a real user's workspace.
// Never use this routine for a live database or a different migration failure.
const prisma = new PrismaClient();
const expected = "20261023170000_rename_ferjad_creator_slug";
try {
  const history = await prisma.$queryRaw`
    SELECT migration_name AS "migrationName", finished_at AS "finishedAt",
           rolled_back_at AS "rolledBackAt"
    FROM "_prisma_migrations"
    ORDER BY started_at DESC LIMIT 1
  `;
  if (!Array.isArray(history) || history.length !== 1
    || history[0].migrationName !== expected
    || history[0].finishedAt !== null
    || history[0].rolledBackAt !== null) {
    throw new Error("NO-GO: expected failed legacy workspace rename is not the latest migration.");
  }
  const [data, articles] = await Promise.all([
    prisma.$queryRaw`
      SELECT
        (SELECT COUNT(*) FROM "users") AS "userCount",
        (SELECT COUNT(*) FROM "admin_users") AS "adminCount",
        (SELECT COUNT(*) FROM "workspaces") AS "workspaceCount",
        (SELECT COUNT(*) FROM "products") AS "productCount"
    `,
    prisma.$queryRaw`
      SELECT COUNT(*) AS "articleTableCount" FROM pg_catalog.pg_tables
      WHERE schemaname = 'public' AND tablename = 'articles'
    `,
  ]);
  if (data.length !== 1 || articles.length !== 1
    || [data[0].userCount, data[0].adminCount, data[0].workspaceCount,
      data[0].productCount, articles[0].articleTableCount]
      .some(value => BigInt(value) !== 0n)) {
    throw new Error("NO-GO: isolated staging recovery requires zero user, admin, workspace, product and article data.");
  }
  console.log("Staging recovery safety check passed: no application data, exact historical migration failure.");
} finally {
  await prisma.$disconnect();
}
