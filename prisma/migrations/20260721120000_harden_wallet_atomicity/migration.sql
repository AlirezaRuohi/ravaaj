-- Harden mixed wallet/gateway payments, make legacy credit read-only, and add
-- durable callback idempotency/audit data.

ALTER TABLE "wallet_transactions"
  ADD COLUMN IF NOT EXISTS "reservedCashAfter" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "reservedBonusAfter" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "affectsBalance" BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS "payment_gateway_events" (
  "id" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "eventKey" TEXT NOT NULL,
  "outcome" TEXT NOT NULL,
  "payloadHash" TEXT NOT NULL,
  "clientIp" TEXT,
  "deviceFingerprint" TEXT,
  "processedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_gateway_events_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "payment_gateway_events_provider_eventKey_key"
  ON "payment_gateway_events"("provider", "eventKey");
CREATE INDEX IF NOT EXISTS "payment_gateway_events_paymentId_createdAt_idx"
  ON "payment_gateway_events"("paymentId", "createdAt");
DO $$ BEGIN
  ALTER TABLE "payment_gateway_events"
    ADD CONSTRAINT "payment_gateway_events_paymentId_fkey"
    FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- credit was the legacy "pay from user credit" path. Preserve that
-- provenance explicitly before rebuilding the enum: old backfill logic had
-- conservatively classified every historical payment as gateway-funded.
UPDATE "payments"
SET "metadata" = COALESCE("metadata", '{}'::jsonb) || '{"legacyPaymentMethod":"credit"}'::jsonb
WHERE "method"::text = 'credit';

DELETE FROM "payment_allocations" gateway_allocation
USING "payments" payment
WHERE gateway_allocation."paymentId" = payment."id"
  AND gateway_allocation."source" = 'gateway'
  AND payment."method"::text = 'credit'
  AND EXISTS (
    SELECT 1 FROM "payment_allocations" bonus_allocation
    WHERE bonus_allocation."paymentId" = payment."id"
      AND bonus_allocation."source" = 'wallet_bonus'
  );

UPDATE "payment_allocations" allocation
SET "source" = 'wallet_bonus'
FROM "payments" payment
WHERE allocation."paymentId" = payment."id"
  AND allocation."source" = 'gateway'
  AND payment."method"::text = 'credit';

UPDATE "payments" SET "method" = 'wallet' WHERE "method"::text = 'credit';
ALTER TABLE "payments" ALTER COLUMN "method" DROP DEFAULT;
ALTER TYPE "PaymentMethod" RENAME TO "PaymentMethod_legacy";
CREATE TYPE "PaymentMethod" AS ENUM ('mock_gateway', 'gateway', 'manual_card_to_card', 'wallet', 'mixed');
ALTER TABLE "payments" ALTER COLUMN "method" TYPE "PaymentMethod"
  USING ("method"::text::"PaymentMethod");
ALTER TABLE "payments" ALTER COLUMN "method" SET DEFAULT 'mock_gateway';
DROP TYPE "PaymentMethod_legacy";

-- User.credit remains only as the one-time migration input for old databases.
-- Any old application path that tries to mutate it now fails loudly instead of
-- silently diverging from WalletAccount.bonusBalance.
CREATE OR REPLACE FUNCTION prevent_legacy_user_credit_write()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW."credit", 0) <> 0 THEN
      RAISE EXCEPTION 'users.credit is read-only; use WalletLedgerService'
        USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW."credit" IS DISTINCT FROM OLD."credit" THEN
    RAISE EXCEPTION 'users.credit is read-only; use WalletLedgerService'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "users_credit_read_only" ON "users";
CREATE TRIGGER "users_credit_read_only"
BEFORE UPDATE OF "credit" ON "users"
FOR EACH ROW EXECUTE FUNCTION prevent_legacy_user_credit_write();

DROP TRIGGER IF EXISTS "users_credit_insert_zero" ON "users";
CREATE TRIGGER "users_credit_insert_zero"
BEFORE INSERT ON "users"
FOR EACH ROW EXECUTE FUNCTION prevent_legacy_user_credit_write();

-- Financial ledger rows are append-only. Reversals are new rows linked through
-- reversalOfId/idempotencyKey; existing entries can never be edited or deleted.
CREATE OR REPLACE FUNCTION prevent_wallet_transaction_mutation()
RETURNS trigger AS $$
BEGIN
  IF current_setting('app.wallet_ledger_maintenance', true) = 'on' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'wallet_transactions is append-only'
    USING ERRCODE = '23514';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "wallet_transactions_append_only_update" ON "wallet_transactions";
CREATE TRIGGER "wallet_transactions_append_only_update"
BEFORE UPDATE ON "wallet_transactions"
FOR EACH ROW EXECUTE FUNCTION prevent_wallet_transaction_mutation();

DROP TRIGGER IF EXISTS "wallet_transactions_append_only_delete" ON "wallet_transactions";
CREATE TRIGGER "wallet_transactions_append_only_delete"
BEFORE DELETE ON "wallet_transactions"
FOR EACH ROW EXECUTE FUNCTION prevent_wallet_transaction_mutation();

-- Wallet top-ups have no campaign/need target; ordinary payments still require
-- exactly one payable target.
ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payments_single_payable_target";
ALTER TABLE "payments"
  ADD CONSTRAINT "payments_single_payable_target"
  CHECK (
    ("purpose" = 'wallet_topup' AND num_nonnulls("campaignId", "needId") = 0)
    OR
    ("purpose" <> 'wallet_topup' AND num_nonnulls("campaignId", "needId") = 1)
  ) NOT VALID;

DO $$ BEGIN
  ALTER TABLE "payment_gateway_events" ADD CONSTRAINT "payment_gateway_events_outcome_check"
  CHECK ("outcome" IN ('success', 'failed'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_direction_check"
  CHECK ("direction" IN ('credit', 'debit', 'reserve', 'release')) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_snapshot_nonnegative_check"
  CHECK ("cashBalanceAfter" >= 0 AND "bonusBalanceAfter" >= 0 AND "reservedCashAfter" >= 0 AND "reservedBonusAfter" >= 0) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "wallet_reservations" ADD CONSTRAINT "wallet_reservations_positive_amount_check"
  CHECK ("cashAmount" >= 0 AND "bonusAmount" >= 0 AND ("cashAmount" + "bonusAmount") > 0) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Balance invariants are enforced for every new write without making deploys
-- depend on the cleanliness of all historical rows. Existing rows can be
-- validated later after reconciliation.
DO $$ BEGIN
  ALTER TABLE "wallet_accounts" ADD CONSTRAINT "wallet_accounts_balance_invariants_check"
  CHECK (
    "cashBalance" >= 0
    AND "bonusBalance" >= 0
    AND "reservedCash" >= 0
    AND "reservedBonus" >= 0
    AND "reservedCash" <= "cashBalance"
    AND "reservedBonus" <= "bonusBalance"
  ) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_positive_amount_check"
  CHECK ("amount" > 0) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_positive_amount_check"
  CHECK ("amount" > 0) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Payment provenance is also immutable. Refunds create wallet reversal ledger
-- rows and external refund metadata; they never rewrite the original sources.
CREATE OR REPLACE FUNCTION prevent_payment_allocation_mutation()
RETURNS trigger AS $$
BEGIN
  IF current_setting('app.wallet_ledger_maintenance', true) = 'on' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'payment_allocations is append-only'
    USING ERRCODE = '23514';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "payment_allocations_append_only_update" ON "payment_allocations";
CREATE TRIGGER "payment_allocations_append_only_update"
BEFORE UPDATE ON "payment_allocations"
FOR EACH ROW EXECUTE FUNCTION prevent_payment_allocation_mutation();

DROP TRIGGER IF EXISTS "payment_allocations_append_only_delete" ON "payment_allocations";
CREATE TRIGGER "payment_allocations_append_only_delete"
BEFORE DELETE ON "payment_allocations"
FOR EACH ROW EXECUTE FUNCTION prevent_payment_allocation_mutation();

