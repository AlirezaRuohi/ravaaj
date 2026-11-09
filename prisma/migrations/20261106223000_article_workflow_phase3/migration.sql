-- Phase 3: editorial workflow timestamps and scheduled publication lookup.
-- Non-destructive; no existing content is republished during this migration.
ALTER TABLE "articles" ADD COLUMN "scheduledAt" TIMESTAMP(3);
ALTER TABLE "articles" ADD COLUMN "reviewedAt" TIMESTAMP(3);
ALTER TABLE "articles" ADD COLUMN "reviewedByAdminId" TEXT;
ALTER TABLE "articles" DROP CONSTRAINT IF EXISTS "articles_status_check";
ALTER TABLE "articles" ADD CONSTRAINT "articles_status_check"
  CHECK ("status" IN ('draft','in_review','approved','scheduled','published','paused','removed'));
CREATE INDEX "articles_status_scheduledAt_idx" ON "articles"("status","scheduledAt");
