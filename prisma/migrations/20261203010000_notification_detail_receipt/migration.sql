-- Historic read flags do not imply an opened detail. Do not backfill.
ALTER TABLE "notifications" ADD COLUMN "firstDetailOpenedAt" TIMESTAMP(3);
