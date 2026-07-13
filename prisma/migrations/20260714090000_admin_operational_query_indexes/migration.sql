-- Admin operational lists are queried by entity/status/risk and recency on every
-- panel visit. Composite indexes prevent full scans as the long-tail store grows.
CREATE INDEX IF NOT EXISTS "admin_records_entity_updatedAt_idx"
  ON "admin_records" ("entity", "updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "admin_records_entity_status_updatedAt_idx"
  ON "admin_records" ("entity", "status", "updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "admin_records_entity_riskLevel_updatedAt_idx"
  ON "admin_records" ("entity", "riskLevel", "updatedAt" DESC);

-- Keep search available before/after the migration and index the exact
-- expression used by the API. No generated Prisma-managed column is required.
CREATE INDEX IF NOT EXISTS "admin_records_search_document_gin_idx"
  ON "admin_records" USING GIN (
    to_tsvector(
      'simple'::regconfig,
      COALESCE("recordId", '') || ' ' ||
      COALESCE("data"->>'title', '') || ' ' ||
      COALESCE("data"->>'name', '') || ' ' ||
      COALESCE("data"->>'subject', '') || ' ' ||
      COALESCE("data"->>'email', '') || ' ' ||
      COALESCE("data"->>'phone', '') || ' ' ||
      COALESCE("data"->>'description', '') || ' ' ||
      COALESCE("data"->>'body', '')
    )
  );

-- Separate needs from idea submissions with a normalized, indexed column.
-- Metadata remains populated for backwards compatibility, but list endpoints no
-- longer scan JSON or infer the kind from localized stage text.
ALTER TABLE "needs"
  ADD COLUMN IF NOT EXISTS "contentKind" TEXT NOT NULL DEFAULT 'need';

UPDATE "needs"
SET "contentKind" = 'idea'
WHERE lower(COALESCE("metadata"->>'contentKind', "metadata"->>'sourceKind', '')) = 'idea'
   OR COALESCE("stage", '') ILIKE '%ایده%';

ALTER TABLE "needs" DROP CONSTRAINT IF EXISTS "needs_contentKind_check";
ALTER TABLE "needs"
  ADD CONSTRAINT "needs_contentKind_check" CHECK ("contentKind" IN ('need', 'idea'));

CREATE INDEX IF NOT EXISTS "needs_contentKind_status_updatedAt_idx"
  ON "needs" ("contentKind", "status", "updatedAt" DESC);
