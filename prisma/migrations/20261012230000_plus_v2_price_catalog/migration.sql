-- Additive V2 price registry. No rows or live plan prices are seeded.
-- The release process must approve every price before payment orders can reference it.
CREATE TABLE "plus_v2_prices" (
  "planKey" TEXT NOT NULL,
  "termMonths" INTEGER NOT NULL,
  "amount" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'IRT',
  "priceVersion" INTEGER NOT NULL DEFAULT 1,
  "active" BOOLEAN NOT NULL DEFAULT false,
  "approvedAt" TIMESTAMP(3),
  "approvedByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_prices_pkey" PRIMARY KEY ("planKey","termMonths"),
  CONSTRAINT "plus_v2_prices_plan_key_check" CHECK ("planKey" IN ('discover','growth','peak')),
  CONSTRAINT "plus_v2_prices_term_check" CHECK ("termMonths" IN (1,3,6,12)),
  CONSTRAINT "plus_v2_prices_amount_check" CHECK ("amount" > 0),
  CONSTRAINT "plus_v2_prices_version_check" CHECK ("priceVersion" > 0),
  CONSTRAINT "plus_v2_prices_currency_check" CHECK ("currency" = 'IRT'),
  CONSTRAINT "plus_v2_prices_approval_check" CHECK (NOT "active" OR "approvedAt" IS NOT NULL)
);
CREATE INDEX "plus_v2_prices_active_approvedAt_idx" ON "plus_v2_prices"("active","approvedAt");
