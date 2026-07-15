-- Repair production databases where the payment-gateway migration was recorded
-- but one or more gateway tables were not actually created.

CREATE TABLE IF NOT EXISTS "payment_gateways" (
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

CREATE UNIQUE INDEX IF NOT EXISTS "payment_gateways_key_key"
  ON "payment_gateways"("key");
CREATE INDEX IF NOT EXISTS "payment_gateways_active_sortOrder_idx"
  ON "payment_gateways"("active", "sortOrder");

CREATE TABLE IF NOT EXISTS "payment_gateway_access" (
  "id" TEXT NOT NULL,
  "gatewayId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_gateway_access_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "payment_gateway_access_gatewayId_userId_key"
  ON "payment_gateway_access"("gatewayId", "userId");
CREATE INDEX IF NOT EXISTS "payment_gateway_access_userId_idx"
  ON "payment_gateway_access"("userId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'payment_gateway_access_gatewayId_fkey'
  ) THEN
    ALTER TABLE "payment_gateway_access"
      ADD CONSTRAINT "payment_gateway_access_gatewayId_fkey"
      FOREIGN KEY ("gatewayId") REFERENCES "payment_gateways"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'payment_gateway_access_userId_fkey'
  ) THEN
    ALTER TABLE "payment_gateway_access"
      ADD CONSTRAINT "payment_gateway_access_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "users"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "payments"
  ADD COLUMN IF NOT EXISTS "gatewayId" TEXT;

CREATE INDEX IF NOT EXISTS "payments_gatewayId_createdAt_idx"
  ON "payments"("gatewayId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'payments_gatewayId_fkey'
  ) THEN
    ALTER TABLE "payments"
      ADD CONSTRAINT "payments_gatewayId_fkey"
      FOREIGN KEY ("gatewayId") REFERENCES "payment_gateways"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

INSERT INTO "payment_gateways" (
  "id",
  "key",
  "displayName",
  "provider",
  "mode",
  "description",
  "active",
  "accessMode",
  "sortOrder",
  "metadata"
)
VALUES (
  'gateway-demo-ravaj',
  'ravaj-demo',
  'درگاه آزمایشی رواج',
  'demo',
  'sandbox',
  'شبیه‌سازی کامل چرخه پرداخت؛ بدون جابه‌جایی بانکی',
  true,
  'allowlist',
  10,
  '{"badge":"آزمایشی"}'::jsonb
)
ON CONFLICT ("key") DO NOTHING;
