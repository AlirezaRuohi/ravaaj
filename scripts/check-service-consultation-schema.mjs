import { PrismaClient } from "@prisma/client";
import { pathToFileURL } from "node:url";

const consultationMigration = "20261122100000_service_consultation_requests";
const accessMigration = "20261122110000_lock_service_consultation_data_api";

export async function checkServiceConsultationSchema(prisma) {
  const [schema] = await prisma.$queryRaw`
    SELECT
      to_regclass(format('%I.service_requests', current_schema())) IS NOT NULL AS "requests",
      to_regclass(format('%I.service_consultation_slots', current_schema())) IS NOT NULL AS "slots",
      to_regclass(format('%I._prisma_migrations', current_schema())) IS NOT NULL AS "history",
      EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = to_regclass(format('%I.service_consultation_slots', current_schema()))
          AND conname = 'service_slots_no_overlap'
          AND contype = 'x' AND convalidated
      ) AS "noOverlap",
      (
        SELECT count(*) = 2 FROM pg_class
        WHERE oid IN (
          to_regclass(format('%I.service_requests', current_schema())),
          to_regclass(format('%I.service_consultation_slots', current_schema()))
        ) AND relrowsecurity AND NOT relforcerowsecurity
      ) AS "rls"
  `;
  if (!schema?.requests || !schema.slots || !schema.noOverlap || !schema.rls || !schema.history) {
    return { ready: false, reason: "schema-incomplete" };
  }

  const [history] = await prisma.$queryRaw`
    SELECT count(DISTINCT migration_name) = 2 AS "applied"
    FROM "_prisma_migrations"
    WHERE migration_name IN (${consultationMigration}, ${accessMigration})
      AND finished_at IS NOT NULL
      AND rolled_back_at IS NULL
  `;
  return history?.applied
    ? { ready: true }
    : { ready: false, reason: "migration-not-applied" };
}

async function main() {
  if (!process.env.DATABASE_URL?.trim()) {
    console.error("[service schema] DATABASE_URL is missing.");
    process.exitCode = 1;
    return;
  }
  const prisma = new PrismaClient();
  // Railway should never wait on an unavailable data source indefinitely.
  const timeout = setTimeout(() => {
    console.error("[service schema] Database readiness check timed out.");
    process.exit(1);
  }, 15_000);
  try {
    const result = await checkServiceConsultationSchema(prisma);
    if (result.ready) {
      console.log("[service schema] Consultation tables and migrations are ready.");
    } else {
      console.error(`[service schema] ${result.reason}. Review the approved database release before retrying.`);
      process.exitCode = 1;
    }
  } catch {
    console.error("[service schema] Could not verify the runtime database or read migration history.");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
    clearTimeout(timeout);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
