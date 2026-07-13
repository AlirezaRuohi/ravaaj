-- Product pages are discovery/contact surfaces and must never be a payment
-- target. Preserve legacy payment rows, but remove their product relation.
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "needId" TEXT;

-- Backfill need targets from the previously normalized metadata contract.
UPDATE "payments" p
SET "needId" = n."id"
FROM "needs" n
WHERE p."needId" IS NULL
  AND p."campaignId" IS NULL
  AND p."metadata"->>'entityKind' = 'need'
  AND p."metadata"->>'entitySlug' = n."slug";

-- A payment belongs to at most one payable entity.
UPDATE "payments" SET "needId" = NULL WHERE "campaignId" IS NOT NULL AND "needId" IS NOT NULL;

ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payments_productId_fkey";
ALTER TABLE "payments" DROP COLUMN IF EXISTS "productId";

CREATE INDEX IF NOT EXISTS "payments_needId_status_idx" ON "payments"("needId", "status");
ALTER TABLE "payments"
  ADD CONSTRAINT "payments_needId_fkey"
  FOREIGN KEY ("needId") REFERENCES "needs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "payments"
  ADD CONSTRAINT "payments_single_payable_target"
  CHECK (num_nonnulls("campaignId", "needId") <= 1);
