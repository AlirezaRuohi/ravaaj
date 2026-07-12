-- The previous migration marked every legacy email as verified even though the
-- old login flow only proved ownership of phone numbers. Revoke only the
-- synthetic timestamps created by that migration; identities verified through
-- the new email OTP flow receive a fresh verification timestamp.
UPDATE "users"
SET "emailVerifiedAt" = NULL
WHERE "email" IS NOT NULL
  AND "emailVerifiedAt" = "createdAt";

-- Media-reference and operational queries use exact JSON-path predicates.
-- GIN indexes keep those lookups bounded as public content grows.
CREATE INDEX IF NOT EXISTS "products_gallery_gin_idx"
  ON "products" USING GIN ("gallery");
CREATE INDEX IF NOT EXISTS "products_metadata_gin_idx"
  ON "products" USING GIN ("metadata");
CREATE INDEX IF NOT EXISTS "needs_metadata_gin_idx"
  ON "needs" USING GIN ("metadata");
CREATE INDEX IF NOT EXISTS "campaigns_metadata_gin_idx"
  ON "campaigns" USING GIN ("metadata");
CREATE INDEX IF NOT EXISTS "admin_records_data_gin_idx"
  ON "admin_records" USING GIN ("data");
