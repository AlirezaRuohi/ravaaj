-- Preserve historical reward/order details, make campaign media roles explicit,
-- and support idempotent lifecycle notifications.
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "dedupeKey" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "notifications_dedupeKey_key" ON "notifications"("dedupeKey");

ALTER TABLE "campaign_orders"
  ADD COLUMN IF NOT EXISTS "rewardLegacyId" TEXT,
  ADD COLUMN IF NOT EXISTS "rewardTitle" TEXT,
  ADD COLUMN IF NOT EXISTS "rewardDescription" TEXT,
  ADD COLUMN IF NOT EXISTS "rewardKind" TEXT,
  ADD COLUMN IF NOT EXISTS "rewardAmount" INTEGER,
  ADD COLUMN IF NOT EXISTS "rewardDeliveryEstimate" TEXT,
  ADD COLUMN IF NOT EXISTS "rewardRequiresShipping" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "rewardAddressRequired" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "rewardCapacity" INTEGER;

UPDATE "campaign_orders" orders
SET
  "rewardLegacyId" = COALESCE(orders."rewardLegacyId", rewards."legacyId"),
  "rewardTitle" = COALESCE(orders."rewardTitle", rewards."title"),
  "rewardDescription" = COALESCE(orders."rewardDescription", rewards."description"),
  "rewardKind" = COALESCE(orders."rewardKind", rewards."kind"),
  "rewardAmount" = COALESCE(orders."rewardAmount", rewards."amount"),
  "rewardDeliveryEstimate" = COALESCE(orders."rewardDeliveryEstimate", rewards."deliveryEstimate"),
  "rewardRequiresShipping" = rewards."requiresShipping",
  "rewardAddressRequired" = rewards."addressRequired",
  "rewardCapacity" = COALESCE(orders."rewardCapacity", rewards."capacity")
FROM "campaign_rewards" rewards
WHERE orders."rewardId" = rewards."id";

ALTER TABLE "campaign_media" ADD COLUMN IF NOT EXISTS "role" TEXT NOT NULL DEFAULT 'gallery';

-- Backfill a real cover row for campaigns that previously kept it only in metadata.
INSERT INTO "campaign_media" (
  "id", "campaignId", "type", "role", "url", "posterUrl", "title", "alt",
  "sortOrder", "createdAt", "updatedAt"
)
SELECT
  'cmd_' || md5(c."id" || ':cover'),
  c."id",
  'image',
  'cover',
  COALESCE(NULLIF(c."metadata"->>'coverImage', ''), NULLIF(c."metadata"->>'image', '')),
  NULL,
  'تصویر کاور',
  'تصویر کاور همراهی',
  -1,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "campaigns" c
WHERE COALESCE(NULLIF(c."metadata"->>'coverImage', ''), NULLIF(c."metadata"->>'image', '')) IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "campaign_media" media
    WHERE media."campaignId" = c."id"
      AND media."url" = COALESCE(NULLIF(c."metadata"->>'coverImage', ''), NULLIF(c."metadata"->>'image', ''))
  );

UPDATE "campaign_media" SET "role" = 'intro_video'
WHERE "type" = 'video' AND COALESCE("title", '') LIKE '%معرفی%';

WITH first_image AS (
  SELECT DISTINCT ON ("campaignId") "id"
  FROM "campaign_media"
  WHERE "type" = 'image'
  ORDER BY "campaignId", "sortOrder", "createdAt"
)
UPDATE "campaign_media" media SET "role" = 'cover'
FROM first_image WHERE media."id" = first_image."id"
  AND NOT EXISTS (
    SELECT 1 FROM "campaign_media" already_cover
    WHERE already_cover."campaignId" = media."campaignId" AND already_cover."role" = 'cover'
  );

CREATE INDEX IF NOT EXISTS "campaign_media_campaignId_role_idx" ON "campaign_media"("campaignId", "role");
