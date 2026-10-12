ALTER TABLE "media_assets"
ADD COLUMN "variantBytes" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "media_assets"
ADD CONSTRAINT "media_assets_variant_bytes_nonnegative_check"
CHECK ("variantBytes" >= 0);

-- Historical media rows retain variantBytes=0 until actual sidecar sizes
-- are reconciled from provider records. Never invent historical byte counts.
