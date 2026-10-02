-- Phase 8 hardening: make final need submission retry-safe.
ALTER TABLE "needs"
  ADD COLUMN IF NOT EXISTS "submissionKey" TEXT,
  ADD COLUMN IF NOT EXISTS "submissionPayloadHash" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "needs_submissionKey_key"
  ON "needs"("submissionKey")
  WHERE "submissionKey" IS NOT NULL;
