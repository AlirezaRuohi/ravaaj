ALTER TABLE "users"
  ADD COLUMN "phoneVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "mergedIntoUserId" TEXT;

-- Existing identities have already passed the OTP login flow in the current system.
UPDATE "users"
SET "phoneVerifiedAt" = COALESCE("phoneVerifiedAt", "createdAt")
WHERE "phone" IS NOT NULL;

UPDATE "users"
SET "emailVerifiedAt" = COALESCE("emailVerifiedAt", "createdAt")
WHERE "email" IS NOT NULL;

CREATE INDEX "users_mergedIntoUserId_idx" ON "users"("mergedIntoUserId");

ALTER TABLE "users"
  ADD CONSTRAINT "users_mergedIntoUserId_fkey"
  FOREIGN KEY ("mergedIntoUserId") REFERENCES "users"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
