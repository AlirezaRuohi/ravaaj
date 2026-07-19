CREATE TABLE IF NOT EXISTS "user_addresses" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "label" TEXT NOT NULL DEFAULT 'آدرس ارسال',
  "recipientName" TEXT NOT NULL,
  "recipientPhone" TEXT NOT NULL,
  "province" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "address" TEXT NOT NULL,
  "postalCode" TEXT NOT NULL,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "user_addresses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_addresses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "user_addresses_userId_isDefault_updatedAt_idx"
  ON "user_addresses"("userId", "isDefault", "updatedAt");

ALTER TABLE "campaign_rewards"
  ADD COLUMN IF NOT EXISTS "perUserLimit" INTEGER,
  ADD COLUMN IF NOT EXISTS "shippingCost" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "pickupInstructions" TEXT;

ALTER TABLE "campaign_orders"
  ADD COLUMN IF NOT EXISTS "rewardPerUserLimit" INTEGER,
  ADD COLUMN IF NOT EXISTS "rewardShippingCost" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "rewardPickupInstructions" TEXT;

-- Keep the existing single profile address usable as the first default address.
INSERT INTO "user_addresses" (
  "id", "userId", "label", "recipientName", "recipientPhone", "province", "city", "address", "postalCode", "isDefault", "createdAt", "updatedAt"
)
SELECT
  CONCAT('legacy-', u."id"),
  u."id",
  'آدرس پیش‌فرض',
  COALESCE(NULLIF(u."name", ''), 'گیرنده'),
  COALESCE(NULLIF(u."phone", ''), 'ثبت نشده'),
  CASE WHEN POSITION('،' IN COALESCE(u."city", '')) > 0 THEN TRIM(SPLIT_PART(u."city", '،', 1)) ELSE TRIM(COALESCE(u."city", '')) END,
  CASE WHEN POSITION('،' IN COALESCE(u."city", '')) > 0 THEN TRIM(SPLIT_PART(u."city", '،', 2)) ELSE TRIM(COALESCE(u."city", '')) END,
  u."address",
  COALESCE(u."postalCode", ''),
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "users" u
WHERE u."address" IS NOT NULL
  AND LENGTH(TRIM(u."address")) >= 10
  AND u."city" IS NOT NULL
  AND u."phone" IS NOT NULL
  AND LENGTH(REGEXP_REPLACE(u."phone", '[^0-9]', '', 'g')) BETWEEN 10 AND 12
  AND u."postalCode" IS NOT NULL
  AND LENGTH(REGEXP_REPLACE(u."postalCode", '[^0-9]', '', 'g')) = 10
  AND NOT EXISTS (SELECT 1 FROM "user_addresses" a WHERE a."userId" = u."id");
