-- Idempotent repair for databases that missed the verified-identity migration.
-- Existing email addresses are intentionally NOT marked as verified here.
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "phoneVerifiedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "mergedIntoUserId" TEXT;

UPDATE "users"
SET "phoneVerifiedAt" = COALESCE("phoneVerifiedAt", "createdAt")
WHERE "phone" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "users_mergedIntoUserId_idx"
  ON "users"("mergedIntoUserId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'users_mergedIntoUserId_fkey'
  ) THEN
    ALTER TABLE "users"
      ADD CONSTRAINT "users_mergedIntoUserId_fkey"
      FOREIGN KEY ("mergedIntoUserId") REFERENCES "users"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;
