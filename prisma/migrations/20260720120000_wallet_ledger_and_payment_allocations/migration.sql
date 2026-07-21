-- Production-safe wallet ledger, payment allocations and wallet top-ups.
DO $$ BEGIN
  ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'wallet';
  ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'mixed';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentPurpose" AS ENUM ('need_support', 'campaign_support', 'wallet_topup');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "WalletBucket" AS ENUM ('cash', 'bonus');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "WalletTransactionStatus" AS ENUM ('pending', 'completed', 'reversed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "WalletReservationStatus" AS ENUM ('active', 'committed', 'released', 'expired');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "PaymentAllocationSource" AS ENUM ('wallet_cash', 'wallet_bonus', 'gateway');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "payments"
  ADD COLUMN IF NOT EXISTS "purpose" "PaymentPurpose" NOT NULL DEFAULT 'need_support';
UPDATE "payments" SET "purpose" = 'campaign_support' WHERE "campaignId" IS NOT NULL;
UPDATE "payments" SET "purpose" = 'need_support' WHERE "needId" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "wallet_accounts" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "cashBalance" INTEGER NOT NULL DEFAULT 0,
  "bonusBalance" INTEGER NOT NULL DEFAULT 0,
  "reservedCash" INTEGER NOT NULL DEFAULT 0,
  "reservedBonus" INTEGER NOT NULL DEFAULT 0,
  "legacyCreditMigratedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "wallet_accounts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "wallet_accounts_userId_key" ON "wallet_accounts"("userId");
DO $$ BEGIN
  ALTER TABLE "wallet_accounts" ADD CONSTRAINT "wallet_accounts_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "wallet_transactions" (
  "id" TEXT NOT NULL,
  "walletAccountId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "paymentId" TEXT,
  "type" TEXT NOT NULL,
  "bucket" "WalletBucket" NOT NULL,
  "direction" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "status" "WalletTransactionStatus" NOT NULL DEFAULT 'completed',
  "referenceType" TEXT,
  "referenceId" TEXT,
  "idempotencyKey" TEXT,
  "reversalOfId" TEXT,
  "cashBalanceAfter" INTEGER NOT NULL,
  "bonusBalanceAfter" INTEGER NOT NULL,
  "description" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "wallet_transactions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "wallet_transactions_idempotencyKey_key" ON "wallet_transactions"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "wallet_transactions_userId_createdAt_idx" ON "wallet_transactions"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "wallet_transactions_paymentId_idx" ON "wallet_transactions"("paymentId");
CREATE INDEX IF NOT EXISTS "wallet_transactions_referenceType_referenceId_idx" ON "wallet_transactions"("referenceType", "referenceId");
DO $$ BEGIN ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_walletAccountId_fkey" FOREIGN KEY ("walletAccountId") REFERENCES "wallet_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "wallet_reservations" (
  "id" TEXT NOT NULL,
  "walletAccountId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "paymentId" TEXT,
  "cashAmount" INTEGER NOT NULL DEFAULT 0,
  "bonusAmount" INTEGER NOT NULL DEFAULT 0,
  "status" "WalletReservationStatus" NOT NULL DEFAULT 'active',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "committedAt" TIMESTAMP(3),
  "releasedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "wallet_reservations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "wallet_reservations_paymentId_key" ON "wallet_reservations"("paymentId");
CREATE INDEX IF NOT EXISTS "wallet_reservations_userId_status_expiresAt_idx" ON "wallet_reservations"("userId", "status", "expiresAt");
DO $$ BEGIN ALTER TABLE "wallet_reservations" ADD CONSTRAINT "wallet_reservations_walletAccountId_fkey" FOREIGN KEY ("walletAccountId") REFERENCES "wallet_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "wallet_reservations" ADD CONSTRAINT "wallet_reservations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "wallet_reservations" ADD CONSTRAINT "wallet_reservations_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "payment_allocations" (
  "id" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "source" "PaymentAllocationSource" NOT NULL,
  "amount" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "payment_allocations_paymentId_source_key" ON "payment_allocations"("paymentId", "source");
CREATE INDEX IF NOT EXISTS "payment_allocations_paymentId_idx" ON "payment_allocations"("paymentId");
DO $$ BEGIN ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Migrate the legacy User.credit value as bonus credit. The old column remains
-- a read-only compatibility mirror for older admin screens.
INSERT INTO "wallet_accounts" ("id", "userId", "cashBalance", "bonusBalance", "reservedCash", "reservedBonus", "legacyCreditMigratedAt", "createdAt", "updatedAt")
SELECT 'wallet_' || md5(u."id" || clock_timestamp()::text || random()::text), u."id", 0, GREATEST(u."credit", 0), 0, 0, NOW(), NOW(), NOW()
FROM "users" u
ON CONFLICT ("userId") DO NOTHING;

INSERT INTO "wallet_transactions" ("id", "walletAccountId", "userId", "type", "bucket", "direction", "amount", "status", "referenceType", "referenceId", "idempotencyKey", "cashBalanceAfter", "bonusBalanceAfter", "description", "createdAt")
SELECT 'wtx_' || md5(wa."id" || clock_timestamp()::text || random()::text), wa."id", wa."userId", 'legacy_credit_migration', 'bonus', 'credit', wa."bonusBalance", 'completed', 'user', wa."userId", 'legacy-credit:' || wa."userId", wa."cashBalance", wa."bonusBalance", 'انتقال اعتبار قدیمی به کیف پول', NOW()
FROM "wallet_accounts" wa
WHERE wa."bonusBalance" > 0
ON CONFLICT ("idempotencyKey") DO NOTHING;

-- Existing payments predate allocation rows and are entirely external/demo.
INSERT INTO "payment_allocations" ("id", "paymentId", "source", "amount", "createdAt")
SELECT 'pa_' || md5(p."id" || clock_timestamp()::text || random()::text), p."id", 'gateway', p."amount", p."createdAt"
FROM "payments" p
WHERE p."amount" > 0
ON CONFLICT ("paymentId", "source") DO NOTHING;

DO $$ BEGIN
  ALTER TABLE "wallet_accounts" ADD CONSTRAINT "wallet_accounts_nonnegative_balances_check"
  CHECK ("cashBalance" >= 0 AND "bonusBalance" >= 0 AND "reservedCash" >= 0 AND "reservedBonus" >= 0
    AND "reservedCash" <= "cashBalance" AND "reservedBonus" <= "bonusBalance");
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_positive_amount_check" CHECK ("amount" > 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_positive_amount_check" CHECK ("amount" > 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
