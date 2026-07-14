-- Run after prisma migrate deploy. All booleans should be true and the final
-- two result sets should contain the expected needs.

SELECT
  EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'needs' AND column_name = 'contentKind'
  ) AS has_content_kind,
  EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'needs' AND column_name = 'collectedAmount'
  ) AS has_collected_amount;

SELECT "status", "contentKind", count(*) AS total
FROM "needs"
GROUP BY "status", "contentKind"
ORDER BY "contentKind", "status";

SELECT "id", "slug", "title", "status", "contentKind", "authorUserId", "publishedAt", "updatedAt"
FROM "needs"
ORDER BY "createdAt" DESC
LIMIT 30;

SELECT "migration_name", "finished_at", "rolled_back_at", "logs"
FROM "_prisma_migrations"
WHERE "migration_name" IN (
  '20260714090000_admin_operational_query_indexes',
  '20260714235500_restore_legacy_needs_and_fix_visibility',
  '20260715090000_repair_need_runtime_schema'
)
ORDER BY "started_at";
