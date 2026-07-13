-- Keep one quick reaction per authenticated user/product before adding the
-- database-level race-condition guard.
DELETE FROM "reactions"
WHERE "userId" IS NULL
   OR "reactionType" NOT IN ('interesting', 'use', 'want', 'later', 'more');

DELETE FROM "reactions" r
USING "reactions" duplicate
WHERE r."productId" = duplicate."productId"
  AND r."userId" IS NOT NULL
  AND r."userId" = duplicate."userId"
  AND (r."createdAt", r."id") > (duplicate."createdAt", duplicate."id");

CREATE UNIQUE INDEX IF NOT EXISTS "reactions_productId_userId_key"
  ON "reactions"("productId", "userId");

UPDATE "products" p
SET "reactionCount" = counts.total
FROM (SELECT "productId", COUNT(*)::integer AS total FROM "reactions" GROUP BY "productId") counts
WHERE p."id" = counts."productId";
UPDATE "products" SET "reactionCount" = 0 WHERE "id" NOT IN (SELECT DISTINCT "productId" FROM "reactions");

CREATE TABLE "payment_gateways" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'demo',
  "mode" TEXT NOT NULL DEFAULT 'sandbox',
  "description" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT false,
  "accessMode" TEXT NOT NULL DEFAULT 'allowlist',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_gateways_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "payment_gateways_key_key" ON "payment_gateways"("key");
CREATE INDEX "payment_gateways_active_sortOrder_idx" ON "payment_gateways"("active", "sortOrder");
ALTER TABLE "payment_gateways" ADD CONSTRAINT "payment_gateways_provider_valid" CHECK ("provider" IN ('demo', 'zarinpal', 'idpay', 'nextpay', 'custom'));
ALTER TABLE "payment_gateways" ADD CONSTRAINT "payment_gateways_mode_valid" CHECK ("mode" IN ('sandbox', 'live'));
ALTER TABLE "payment_gateways" ADD CONSTRAINT "payment_gateways_access_mode_valid" CHECK ("accessMode" IN ('allowlist', 'authenticated'));
ALTER TABLE "payment_gateways" ADD CONSTRAINT "payment_gateways_sort_order_nonnegative" CHECK ("sortOrder" >= 0);

CREATE TABLE "payment_gateway_access" (
  "id" TEXT NOT NULL,
  "gatewayId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_gateway_access_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "payment_gateway_access_gatewayId_userId_key" ON "payment_gateway_access"("gatewayId", "userId");
CREATE INDEX "payment_gateway_access_userId_idx" ON "payment_gateway_access"("userId");
ALTER TABLE "payment_gateway_access" ADD CONSTRAINT "payment_gateway_access_gatewayId_fkey" FOREIGN KEY ("gatewayId") REFERENCES "payment_gateways"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payment_gateway_access" ADD CONSTRAINT "payment_gateway_access_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "payments" ADD COLUMN "gatewayId" TEXT;
CREATE INDEX "payments_gatewayId_createdAt_idx" ON "payments"("gatewayId", "createdAt");
ALTER TABLE "payments" ADD CONSTRAINT "payments_gatewayId_fkey" FOREIGN KEY ("gatewayId") REFERENCES "payment_gateways"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "payment_gateways" ("id", "key", "displayName", "provider", "mode", "description", "active", "accessMode", "sortOrder", "metadata")
VALUES ('gateway-demo-ravaj', 'ravaj-demo', 'درگاه آزمایشی رواج', 'demo', 'sandbox', 'شبیه‌سازی کامل چرخه پرداخت؛ بدون جابه‌جایی بانکی', true, 'allowlist', 10, '{"badge":"آزمایشی"}'::jsonb)
ON CONFLICT ("key") DO NOTHING;

-- Normalize legacy negative values before enforcing invariants. These checks
-- protect all write paths, including future admin jobs and direct SQL.
UPDATE "payments" SET "amount" = GREATEST(ABS("amount"), 1) WHERE "amount" <= 0;
UPDATE "products" SET "reactionCount" = GREATEST("reactionCount", 0), "viewCount" = GREATEST("viewCount", 0), "saveCount" = GREATEST("saveCount", 0), "followCount" = GREATEST("followCount", 0);
UPDATE "needs" SET "wantsCount" = GREATEST("wantsCount", 0), "testersCount" = GREATEST("testersCount", 0), "willingToPayCount" = GREATEST("willingToPayCount", 0), "followerCount" = GREATEST("followerCount", 0), "commentCount" = GREATEST("commentCount", 0), "collectedAmount" = GREATEST("collectedAmount", 0);
UPDATE "campaigns" SET "targetAmount" = GREATEST(COALESCE("targetAmount", 0), 0), "currentAmount" = GREATEST("currentAmount", 0), "supporterCount" = GREATEST("supporterCount", 0), "platformFeeAmount" = GREATEST("platformFeeAmount", 0), "creatorNetAmount" = GREATEST("creatorNetAmount", 0);
UPDATE "campaign_rewards" SET "amount" = GREATEST("amount", 0), "reservedCount" = GREATEST("reservedCount", 0), "capacity" = CASE WHEN "capacity" IS NULL THEN NULL ELSE GREATEST("capacity", "reservedCount", 0) END;
UPDATE "campaign_settlements" SET "grossAmount" = GREATEST("grossAmount", 0), "feeAmount" = GREATEST("feeAmount", 0), "netAmount" = GREATEST("netAmount", 0), "refundedAmount" = GREATEST("refundedAmount", 0);

ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "products" ADD CONSTRAINT "products_counters_nonnegative" CHECK ("reactionCount" >= 0 AND "viewCount" >= 0 AND "saveCount" >= 0 AND "followCount" >= 0);
ALTER TABLE "needs" ADD CONSTRAINT "needs_counters_nonnegative" CHECK ("wantsCount" >= 0 AND "testersCount" >= 0 AND "willingToPayCount" >= 0 AND "followerCount" >= 0 AND "commentCount" >= 0 AND "collectedAmount" >= 0);
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_financials_nonnegative" CHECK (COALESCE("targetAmount", 0) >= 0 AND "currentAmount" >= 0 AND "supporterCount" >= 0 AND "platformFeeAmount" >= 0 AND "creatorNetAmount" >= 0);
ALTER TABLE "campaign_rewards" ADD CONSTRAINT "campaign_rewards_capacity_valid" CHECK ("amount" >= 0 AND "reservedCount" >= 0 AND ("capacity" IS NULL OR ("capacity" >= 0 AND "reservedCount" <= "capacity")));
ALTER TABLE "campaign_settlements" ADD CONSTRAINT "campaign_settlements_nonnegative" CHECK ("grossAmount" >= 0 AND "feeAmount" >= 0 AND "netAmount" >= 0 AND "refundedAmount" >= 0);
