-- Rawag Plus phase 1: auditable signup gifts and explicit subscription access source.
-- Additive only. Existing financial history is preserved; only rows with a
-- SubscriptionPayment are evidence-backed as paid. Everything else stays legacy.

CREATE TABLE IF NOT EXISTS "plus_gift_grants" (
  "id" TEXT NOT NULL,
  "campaignKey" TEXT NOT NULL,
  "canonicalUserId" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "eligibleAt" TIMESTAMP(3) NOT NULL,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "source" TEXT NOT NULL DEFAULT 'verified_signup',
  "status" TEXT NOT NULL DEFAULT 'granted',
  "adminReason" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_gift_grants_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "plus_gift_grants_campaignKey_canonicalUserId_key"
  ON "plus_gift_grants"("campaignKey", "canonicalUserId");
CREATE INDEX IF NOT EXISTS "plus_gift_grants_workspaceId_status_endsAt_idx"
  ON "plus_gift_grants"("workspaceId", "status", "endsAt");
CREATE INDEX IF NOT EXISTS "plus_gift_grants_canonicalUserId_createdAt_idx"
  ON "plus_gift_grants"("canonicalUserId", "createdAt");

ALTER TABLE "plus_gift_grants" DROP CONSTRAINT IF EXISTS "plus_gift_grants_canonicalUserId_fkey";
ALTER TABLE "plus_gift_grants" ADD CONSTRAINT "plus_gift_grants_canonicalUserId_fkey"
  FOREIGN KEY ("canonicalUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "plus_gift_grants" DROP CONSTRAINT IF EXISTS "plus_gift_grants_workspaceId_fkey";
ALTER TABLE "plus_gift_grants" ADD CONSTRAINT "plus_gift_grants_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "accessSource" TEXT NOT NULL DEFAULT 'legacy';
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "giftGrantId" TEXT;

-- A linked successful subscription payment is valid evidence for a paid source.
-- Do not infer gift/trial provenance for older rows without evidence.
UPDATE "subscriptions" s
SET "accessSource" = 'paid'
WHERE s."accessSource" = 'legacy'
  AND EXISTS (
    SELECT 1
    FROM "subscription_payments" sp
    WHERE sp."subscriptionId" = s."id"
  );

CREATE UNIQUE INDEX IF NOT EXISTS "subscriptions_giftGrantId_key"
  ON "subscriptions"("giftGrantId");
CREATE INDEX IF NOT EXISTS "subscriptions_workspaceId_accessSource_currentPeriodStart_currentPeriodEnd_idx"
  ON "subscriptions"("workspaceId", "accessSource", "currentPeriodStart", "currentPeriodEnd");

ALTER TABLE "subscriptions" DROP CONSTRAINT IF EXISTS "subscriptions_giftGrantId_fkey";
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_giftGrantId_fkey"
  FOREIGN KEY ("giftGrantId") REFERENCES "plus_gift_grants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
