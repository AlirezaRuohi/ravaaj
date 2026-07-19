ALTER TABLE "campaign_settlements"
  ADD COLUMN IF NOT EXISTS "shippingAmount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "payoutAmount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "refundedShippingAmount" INTEGER NOT NULL DEFAULT 0;

UPDATE "campaign_settlements"
SET "payoutAmount" = GREATEST(0, "netAmount")
WHERE "payoutAmount" = 0 AND "netAmount" > 0;

UPDATE "campaign_settlements" s
SET "shippingAmount" = rollup.shipping_success,
    "refundedShippingAmount" = rollup.shipping_refunded,
    "payoutAmount" = GREATEST(0, s."netAmount") + rollup.shipping_success
FROM (
  SELECT p."campaignId",
         COALESCE(SUM(CASE WHEN p."status"::text = 'success' THEN COALESCE(o."rewardShippingCost", 0) ELSE 0 END), 0)::integer AS shipping_success,
         COALESCE(SUM(CASE WHEN p."status"::text = 'refunded' THEN COALESCE(o."rewardShippingCost", 0) ELSE 0 END), 0)::integer AS shipping_refunded
  FROM "payments" p
  LEFT JOIN "campaign_orders" o ON o."paymentId" = p."id"
  WHERE p."campaignId" IS NOT NULL
  GROUP BY p."campaignId"
) rollup
WHERE s."campaignId" = rollup."campaignId";

-- Keep the address book deterministic before adding database-level guards.
WITH ranked_addresses AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "userId", "province", "city", "address", "postalCode"
    ORDER BY "isDefault" DESC, "updatedAt" DESC, "id" DESC
  ) AS rn
  FROM "user_addresses"
)
DELETE FROM "user_addresses"
WHERE "id" IN (SELECT "id" FROM ranked_addresses WHERE rn > 1);

WITH ranked_defaults AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "userId"
    ORDER BY "updatedAt" DESC, "id" DESC
  ) AS rn
  FROM "user_addresses"
  WHERE "isDefault" = TRUE
)
UPDATE "user_addresses"
SET "isDefault" = FALSE
WHERE "id" IN (SELECT "id" FROM ranked_defaults WHERE rn > 1);

CREATE UNIQUE INDEX IF NOT EXISTS "user_addresses_unique_location"
  ON "user_addresses" ("userId", "province", "city", "address", "postalCode");

CREATE UNIQUE INDEX IF NOT EXISTS "user_addresses_one_default_per_user"
  ON "user_addresses" ("userId")
  WHERE "isDefault" = TRUE;
