ALTER TABLE "campaign_rewards"
  ADD COLUMN IF NOT EXISTS "deliveryDaysAfterEnd" INTEGER;

ALTER TABLE "campaign_orders"
  ADD COLUMN IF NOT EXISTS "rewardDeliveryDaysAfterEnd" INTEGER;

ALTER TABLE "campaign_settlements"
  ADD COLUMN IF NOT EXISTS "paidAmount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "recoveryAmount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "destinationIban" TEXT,
  ADD COLUMN IF NOT EXISTS "destinationAccountHolder" TEXT,
  ADD COLUMN IF NOT EXISTS "payoutReference" TEXT,
  ADD COLUMN IF NOT EXISTS "paidByAdminId" TEXT;

UPDATE "campaign_settlements"
SET "paidAmount" = GREATEST(0, "payoutAmount")
WHERE "status" = 'settled' AND "paidAmount" = 0;

UPDATE "campaign_settlements"
SET "recoveryAmount" = GREATEST(0, "paidAmount" - "payoutAmount");

DROP INDEX IF EXISTS "user_addresses_unique_location";
DROP INDEX IF EXISTS "user_addresses_unique_recipient_location";

WITH ranked_addresses AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "userId", "recipientName", "recipientPhone", "province", "city", "address", "postalCode"
    ORDER BY "isDefault" DESC, "updatedAt" DESC, "id" DESC
  ) AS rn
  FROM "user_addresses"
)
DELETE FROM "user_addresses"
WHERE "id" IN (SELECT "id" FROM ranked_addresses WHERE rn > 1);

CREATE UNIQUE INDEX "user_addresses_unique_recipient_location"
  ON "user_addresses" ("userId", "recipientName", "recipientPhone", "province", "city", "address", "postalCode");

ALTER TABLE "campaign_rewards"
  ADD CONSTRAINT "campaign_rewards_delivery_days_positive"
  CHECK ("deliveryDaysAfterEnd" IS NULL OR ("deliveryDaysAfterEnd" >= 1 AND "deliveryDaysAfterEnd" <= 3650));

ALTER TABLE "campaign_orders"
  ADD CONSTRAINT "campaign_orders_delivery_days_positive"
  CHECK ("rewardDeliveryDaysAfterEnd" IS NULL OR ("rewardDeliveryDaysAfterEnd" >= 1 AND "rewardDeliveryDaysAfterEnd" <= 3650));

ALTER TABLE "campaign_settlements"
  ADD CONSTRAINT "campaign_settlements_paid_nonnegative" CHECK ("paidAmount" >= 0),
  ADD CONSTRAINT "campaign_settlements_recovery_nonnegative" CHECK ("recoveryAmount" >= 0);
