-- Repair production schema drift that can make /api/needs fail even though
-- the application and generated Prisma Client build successfully.
-- This migration is idempotent so it also repairs databases where an older
-- migration was marked as applied while one of these columns was removed.

ALTER TABLE "needs"
  ADD COLUMN IF NOT EXISTS "contentKind" TEXT NOT NULL DEFAULT 'need';

ALTER TABLE "needs"
  ADD COLUMN IF NOT EXISTS "collectedAmount" INTEGER NOT NULL DEFAULT 0;

UPDATE "needs"
SET "contentKind" = CASE
  WHEN lower(COALESCE("metadata"->>'contentKind', "metadata"->>'sourceKind', '')) = 'idea'
       OR COALESCE("stage", '') ILIKE '%ایده%'
    THEN 'idea'
  ELSE 'need'
END
WHERE "contentKind" IS NULL
   OR "contentKind" NOT IN ('need', 'idea')
   OR (
     "contentKind" = 'need'
     AND lower(COALESCE("metadata"->>'contentKind', "metadata"->>'sourceKind', '')) = 'idea'
   );

UPDATE "needs"
SET "collectedAmount" = GREATEST(COALESCE("collectedAmount", 0), 0)
WHERE "collectedAmount" IS NULL OR "collectedAmount" < 0;

ALTER TABLE "needs" DROP CONSTRAINT IF EXISTS "needs_contentKind_check";
ALTER TABLE "needs"
  ADD CONSTRAINT "needs_contentKind_check"
  CHECK ("contentKind" IN ('need', 'idea')) NOT VALID;

ALTER TABLE "needs" DROP CONSTRAINT IF EXISTS "needs_collected_amount_nonnegative";
ALTER TABLE "needs"
  ADD CONSTRAINT "needs_collected_amount_nonnegative"
  CHECK ("collectedAmount" >= 0) NOT VALID;

CREATE INDEX IF NOT EXISTS "needs_contentKind_status_updatedAt_idx"
  ON "needs" ("contentKind", "status", "updatedAt" DESC);

UPDATE "needs"
SET "publishedAt" = COALESCE("publishedAt", "updatedAt", "createdAt")
WHERE "status" IN ('approved', 'published')
  AND "publishedAt" IS NULL;
