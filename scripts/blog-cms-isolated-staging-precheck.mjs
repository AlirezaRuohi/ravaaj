import { PrismaClient } from "@prisma/client";

// Only the brand-new, isolated testing database may be initialized here.
// The empty-table check provides a second safety barrier beyond Vercel's
// environment and exact Git branch guards.
const prisma = new PrismaClient();
try {
  const tables = await prisma.$queryRaw`
    SELECT tablename AS name
    FROM pg_catalog.pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename
  `;
  if (!Array.isArray(tables) || tables.length !== 0) {
    throw new Error(
      "NO-GO: staging bootstrap refuses non-empty Postgres databases. " +
      "Use an isolated pristine database and the standard migration/backup runbook."
    );
  }
  console.log("Staging bootstrap safety check passed: public schema has no tables.");
} finally {
  await prisma.$disconnect();
}
