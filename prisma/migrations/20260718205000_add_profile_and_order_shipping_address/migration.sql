ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "address" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "postalCode" TEXT;
ALTER TABLE "campaign_orders" ADD COLUMN IF NOT EXISTS "shippingProvince" TEXT;
ALTER TABLE "campaign_orders" ADD COLUMN IF NOT EXISTS "shippingCity" TEXT;
