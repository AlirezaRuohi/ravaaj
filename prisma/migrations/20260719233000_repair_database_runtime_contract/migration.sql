-- Final idempotent repair for production databases that were deployed while
-- one or more additive migrations were still pending. The migration restores
-- the full runtime contract of the needs table without deleting user data.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ReviewStatus') THEN
    CREATE TYPE "ReviewStatus" AS ENUM ('draft', 'pending_review', 'needs_edit', 'approved', 'published', 'paused', 'rejected', 'removed');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'RiskLevel') THEN
    CREATE TYPE "RiskLevel" AS ENUM ('low', 'medium', 'high', 'critical');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "needs" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "category" TEXT,
  "audience" TEXT,
  "currentSolution" TEXT,
  "status" "ReviewStatus" NOT NULL DEFAULT 'pending_review',
  "riskLevel" "RiskLevel" NOT NULL DEFAULT 'low',
  "contentKind" TEXT NOT NULL DEFAULT 'need',
  "stage" TEXT,
  "problem" TEXT,
  "solution" TEXT,
  "demoUrl" TEXT,
  "readinessScore" INTEGER,
  "authorUserId" TEXT,
  "wantsCount" INTEGER NOT NULL DEFAULT 0,
  "testersCount" INTEGER NOT NULL DEFAULT 0,
  "willingToPayCount" INTEGER NOT NULL DEFAULT 0,
  "followerCount" INTEGER NOT NULL DEFAULT 0,
  "commentCount" INTEGER NOT NULL DEFAULT 0,
  "collectedAmount" INTEGER NOT NULL DEFAULT 0,
  "metadata" JSONB,
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "id" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "slug" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "title" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "category" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "audience" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "currentSolution" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "status" "ReviewStatus" DEFAULT 'pending_review';
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "riskLevel" "RiskLevel" DEFAULT 'low';
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "contentKind" TEXT DEFAULT 'need';
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "stage" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "problem" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "solution" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "demoUrl" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "readinessScore" INTEGER;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "authorUserId" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "wantsCount" INTEGER DEFAULT 0;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "testersCount" INTEGER DEFAULT 0;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "willingToPayCount" INTEGER DEFAULT 0;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "followerCount" INTEGER DEFAULT 0;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "commentCount" INTEGER DEFAULT 0;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "collectedAmount" INTEGER DEFAULT 0;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "publishedAt" TIMESTAMP(3);
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;

UPDATE "needs"
SET
  "id" = COALESCE(NULLIF("id", ''), 'need_repair_' || md5(ctid::text || clock_timestamp()::text)),
  "title" = COALESCE(NULLIF("title", ''), NULLIF("metadata"->>'title', ''), 'نیاز بدون عنوان'),
  "description" = COALESCE(NULLIF("description", ''), NULLIF("metadata"->>'description', ''), NULLIF("metadata"->>'summary', ''), 'توضیحی برای این نیاز ثبت نشده است.'),
  "status" = COALESCE("status", 'pending_review'::"ReviewStatus"),
  "riskLevel" = COALESCE("riskLevel", 'low'::"RiskLevel"),
  "contentKind" = CASE
    WHEN lower(COALESCE("metadata"->>'contentKind', "metadata"->>'sourceKind', '')) = 'idea'
      OR COALESCE("stage", '') ILIKE '%ایده%'
      THEN 'idea'
    ELSE 'need'
  END,
  "wantsCount" = GREATEST(COALESCE("wantsCount", 0), 0),
  "testersCount" = GREATEST(COALESCE("testersCount", 0), 0),
  "willingToPayCount" = GREATEST(COALESCE("willingToPayCount", 0), 0),
  "followerCount" = GREATEST(COALESCE("followerCount", 0), 0),
  "commentCount" = GREATEST(COALESCE("commentCount", 0), 0),
  "collectedAmount" = GREATEST(COALESCE("collectedAmount", 0), 0),
  "createdAt" = COALESCE("createdAt", CURRENT_TIMESTAMP),
  "updatedAt" = COALESCE("updatedAt", "createdAt", CURRENT_TIMESTAMP);

-- A partially restored table may have duplicate ids when no primary key was
-- present. Preserve the first row and deterministically rename later copies.
WITH duplicate_ids AS (
  SELECT ctid AS row_ctid, "id", row_number() OVER (PARTITION BY "id" ORDER BY "createdAt", ctid) AS position
  FROM "needs"
)
UPDATE "needs" n
SET "id" = n."id" || '-' || substr(md5(d.row_ctid::text || COALESCE(n."slug", '')), 1, 8)
FROM duplicate_ids d
WHERE n.ctid = d.row_ctid AND d.position > 1;

UPDATE "needs"
SET "slug" = COALESCE(
  NULLIF("slug", ''),
  'repair-need-' || substr(md5("id" || "createdAt"::text), 1, 20)
);

-- Make duplicate/blank slugs deterministic before restoring the unique index.
WITH duplicates AS (
  SELECT "id", "slug", row_number() OVER (PARTITION BY "slug" ORDER BY "createdAt", "id") AS position
  FROM "needs"
)
UPDATE "needs" n
SET "slug" = n."slug" || '-' || substr(md5(n."id"), 1, 8)
FROM duplicates d
WHERE n."id" = d."id" AND d.position > 1;

UPDATE "needs"
SET "publishedAt" = COALESCE("publishedAt", "updatedAt", "createdAt")
WHERE "status" IN ('approved'::"ReviewStatus", 'published'::"ReviewStatus")
  AND "publishedAt" IS NULL;

ALTER TABLE "needs" ALTER COLUMN "id" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "slug" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "title" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "description" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "status" SET DEFAULT 'pending_review';
ALTER TABLE "needs" ALTER COLUMN "status" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "riskLevel" SET DEFAULT 'low';
ALTER TABLE "needs" ALTER COLUMN "riskLevel" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "contentKind" SET DEFAULT 'need';
ALTER TABLE "needs" ALTER COLUMN "contentKind" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "wantsCount" SET DEFAULT 0;
ALTER TABLE "needs" ALTER COLUMN "wantsCount" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "testersCount" SET DEFAULT 0;
ALTER TABLE "needs" ALTER COLUMN "testersCount" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "willingToPayCount" SET DEFAULT 0;
ALTER TABLE "needs" ALTER COLUMN "willingToPayCount" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "followerCount" SET DEFAULT 0;
ALTER TABLE "needs" ALTER COLUMN "followerCount" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "commentCount" SET DEFAULT 0;
ALTER TABLE "needs" ALTER COLUMN "commentCount" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "collectedAmount" SET DEFAULT 0;
ALTER TABLE "needs" ALTER COLUMN "collectedAmount" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "createdAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "needs" ALTER COLUMN "createdAt" SET NOT NULL;
ALTER TABLE "needs" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "needs" ALTER COLUMN "updatedAt" SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"needs"'::regclass AND contype = 'p'
  ) THEN
    ALTER TABLE "needs" ADD CONSTRAINT "needs_pkey" PRIMARY KEY ("id");
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "needs_slug_key" ON "needs" ("slug");
CREATE INDEX IF NOT EXISTS "needs_status_idx" ON "needs" ("status");
CREATE INDEX IF NOT EXISTS "needs_contentKind_status_updatedAt_idx" ON "needs" ("contentKind", "status", "updatedAt" DESC);

ALTER TABLE "needs" DROP CONSTRAINT IF EXISTS "needs_contentKind_check";
ALTER TABLE "needs" ADD CONSTRAINT "needs_contentKind_check" CHECK ("contentKind" IN ('need', 'idea')) NOT VALID;
ALTER TABLE "needs" DROP CONSTRAINT IF EXISTS "needs_counters_nonnegative";
ALTER TABLE "needs" ADD CONSTRAINT "needs_counters_nonnegative" CHECK (
  "wantsCount" >= 0 AND
  "testersCount" >= 0 AND
  "willingToPayCount" >= 0 AND
  "followerCount" >= 0 AND
  "commentCount" >= 0 AND
  "collectedAmount" >= 0
) NOT VALID;

-- Restore the optional ownership relation only when the users table exists.
DO $$
BEGIN
  IF to_regclass(current_schema() || '.users') IS NOT NULL THEN
    UPDATE "needs" n
    SET "authorUserId" = NULL
    WHERE "authorUserId" IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM "users" u WHERE u."id" = n."authorUserId");

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conrelid = '"needs"'::regclass
        AND conname = 'needs_authorUserId_fkey'
    ) THEN
      ALTER TABLE "needs"
        ADD CONSTRAINT "needs_authorUserId_fkey"
        FOREIGN KEY ("authorUserId") REFERENCES "users"("id")
        ON DELETE SET NULL ON UPDATE CASCADE NOT VALID;
    END IF;
  END IF;
END $$;
