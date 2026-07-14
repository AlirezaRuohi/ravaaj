-- Post-deploy validation for need visibility and admin credit adjustments.
-- Run read-only queries first. The final transaction is a rollback-only smoke
-- check and does not persist any credit change.

SELECT "contentKind", "status", count(*) AS total
FROM "needs"
GROUP BY "contentKind", "status"
ORDER BY "contentKind", "status";

SELECT
  count(*) FILTER (WHERE "status" IN ('approved', 'published')) AS public_needs,
  count(*) FILTER (WHERE "status" NOT IN ('approved', 'published', 'removed')) AS owner_preview_needs,
  count(*) FILTER (WHERE "authorUserId" IS NULL) AS ownerless_needs
FROM "needs"
WHERE "contentKind" = 'need';

SELECT count(*) AS unrecovered_legacy_need_records
FROM "admin_records" ar
WHERE ar."entity" IN ('needs', 'ideas')
  AND NOT EXISTS (
    SELECT 1
    FROM "needs" n
    WHERE n."metadata"->>'legacyAdminRecordId' = ar."id"
       OR n."slug" = ar."data"->>'slug'
  );

SELECT "id", "slug", "title", "status", "contentKind", "authorUserId", "publishedAt", "updatedAt"
FROM "needs"
ORDER BY "updatedAt" DESC
LIMIT 30;

SELECT "id", "name", "phone", "email", "credit", "updatedAt"
FROM "users"
ORDER BY "updatedAt" DESC
LIMIT 20;

SELECT "actionType", "targetId", "beforeValue", "afterValue", "reason", "createdAt"
FROM "admin_audit_logs"
WHERE "actionType" = 'adjust_credit'
ORDER BY "createdAt" DESC
LIMIT 20;

-- Rollback-only smoke test for the atomic credit SQL. Replace the ID with one
-- user from the query above. The transaction intentionally rolls back.
BEGIN;
WITH locked_user AS (
  SELECT "id", "credit"
  FROM "users"
  WHERE "id" = 'REPLACE_WITH_USER_ID'
  FOR UPDATE
)
UPDATE "users" AS target
SET "credit" = GREATEST(0, locked_user."credit" + 1),
    "updatedAt" = NOW()
FROM locked_user
WHERE target."id" = locked_user."id"
RETURNING locked_user."credit" AS before_credit, target."credit" AS after_credit;
ROLLBACK;
