ALTER TYPE "PaymentPurpose" ADD VALUE IF NOT EXISTS 'addon_purchase';

CREATE TABLE "plus_v2_addon_prices" (
 "code" TEXT NOT NULL,
 "termMonths" INTEGER NOT NULL,
 "units" INTEGER NOT NULL,
 "amount" INTEGER NOT NULL,
 "currency" TEXT NOT NULL DEFAULT 'IRT',
 "priceVersion" INTEGER NOT NULL DEFAULT 1,
 "active" BOOLEAN NOT NULL DEFAULT false,
 "approvedAt" TIMESTAMP(3),
 "approvedByAdminId" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "plus_v2_addon_prices_pkey" PRIMARY KEY ("code","termMonths","units"),
 CONSTRAINT "plus_v2_addon_prices_validation" CHECK ("termMonths" IN (1,3,6,12) AND "units" > 0 AND "units" <= 2048 AND "amount" > 0 AND "priceVersion" > 0 AND "currency" = 'IRT' AND (NOT "active" OR "approvedAt" IS NOT NULL))
);
CREATE INDEX "plus_v2_addon_prices_active_approvedAt_idx" ON "plus_v2_addon_prices"("active","approvedAt");

CREATE TABLE "plus_v2_addon_orders" (
 "id" TEXT PRIMARY KEY,
 "ownerUserId" TEXT NOT NULL,
 "workspaceId" TEXT,
 "billingWorkspaceId" TEXT NOT NULL,
 "code" TEXT NOT NULL,
 "units" INTEGER NOT NULL,
 "termMonths" INTEGER NOT NULL,
 "priceAmount" INTEGER NOT NULL,
 "currency" TEXT NOT NULL DEFAULT 'IRT',
 "priceVersion" INTEGER NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'pending_payment',
 "idempotencyKey" TEXT NOT NULL UNIQUE,
 "paymentId" TEXT UNIQUE,
 "startsAt" TIMESTAMP(3),
 "expiresAt" TIMESTAMP(3),
 "remainingUnits" INTEGER NOT NULL,
 "refundedAt" TIMESTAMP(3),
 "canceledAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "plus_v2_addon_orders_user_fk" FOREIGN KEY ("ownerUserId") REFERENCES "users"("id") ON DELETE RESTRICT,
 CONSTRAINT "plus_v2_addon_orders_workspace_fk" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE RESTRICT,
 CONSTRAINT "plus_v2_addon_orders_billing_fk" FOREIGN KEY ("billingWorkspaceId") REFERENCES "workspaces"("id") ON DELETE RESTRICT,
 CONSTRAINT "plus_v2_addon_orders_payment_fk" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE RESTRICT,
 CONSTRAINT "plus_v2_addon_orders_period_check" CHECK ("termMonths" IN (1,3,6,12) AND "units" > 0 AND "units" <= 2048 AND "remainingUnits" >= 0 AND "remainingUnits" <= "units" AND "priceAmount" > 0 AND "currency" = 'IRT' AND "priceVersion" > 0),
 CONSTRAINT "plus_v2_addon_orders_status_check" CHECK ("status" IN ('pending_payment','active','consumed','canceled','refunded')),
 CONSTRAINT "plus_v2_addon_orders_scope_check" CHECK ("workspaceId" IS NULL OR "workspaceId" = "billingWorkspaceId"),
 CONSTRAINT "plus_v2_addon_orders_dates_check" CHECK ("startsAt" IS NULL OR ("expiresAt" IS NOT NULL AND "expiresAt" > "startsAt")),
 CONSTRAINT "plus_v2_addon_orders_activation_check" CHECK (("status" NOT IN ('active','consumed')) OR ("paymentId" IS NOT NULL AND "startsAt" IS NOT NULL AND "expiresAt" IS NOT NULL))
);
CREATE INDEX "plus_v2_addon_orders_ownerUserId_createdAt_idx" ON "plus_v2_addon_orders"("ownerUserId","createdAt");
CREATE INDEX "plus_v2_addon_orders_workspaceId_status_expiresAt_idx" ON "plus_v2_addon_orders"("workspaceId","status","expiresAt");
CREATE INDEX "plus_v2_addon_orders_status_createdAt_idx" ON "plus_v2_addon_orders"("status","createdAt");

CREATE TABLE "plus_v2_addon_usages" (
 "id" TEXT PRIMARY KEY,
 "orderId" TEXT NOT NULL,
 "idempotencyKey" TEXT NOT NULL,
 "actorUserId" TEXT NOT NULL,
 "units" INTEGER NOT NULL,
 "reason" TEXT NOT NULL,
 "resourceId" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "plus_v2_addon_usages_order_fk" FOREIGN KEY ("orderId") REFERENCES "plus_v2_addon_orders"("id") ON DELETE RESTRICT,
 CONSTRAINT "plus_v2_addon_usages_actor_fk" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT,
 CONSTRAINT "plus_v2_addon_usages_units_check" CHECK ("units" > 0)
);
CREATE UNIQUE INDEX "plus_v2_addon_usages_orderId_idempotencyKey_key" ON "plus_v2_addon_usages"("orderId","idempotencyKey");
CREATE INDEX "plus_v2_addon_usages_orderId_createdAt_idx" ON "plus_v2_addon_usages"("orderId","createdAt");

CREATE TABLE "plus_v2_addon_audits" (
 "id" TEXT PRIMARY KEY,
 "orderId" TEXT NOT NULL,
 "actorUserId" TEXT,
 "actorAdminId" TEXT,
 "eventType" TEXT NOT NULL,
 "details" JSONB,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "plus_v2_addon_audits_order_fk" FOREIGN KEY ("orderId") REFERENCES "plus_v2_addon_orders"("id") ON DELETE RESTRICT
);
CREATE INDEX "plus_v2_addon_audits_orderId_createdAt_idx" ON "plus_v2_addon_audits"("orderId","createdAt");
CREATE INDEX "plus_v2_addon_audits_eventType_createdAt_idx" ON "plus_v2_addon_audits"("eventType","createdAt");

ALTER TABLE "plus_v2_addon_prices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plus_v2_addon_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plus_v2_addon_usages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plus_v2_addon_audits" ENABLE ROW LEVEL SECURITY;
DO $rawag$
DECLARE role_name TEXT;
BEGIN
 FOR role_name IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
   EXECUTE format('REVOKE ALL ON TABLE public.plus_v2_addon_prices, public.plus_v2_addon_orders, public.plus_v2_addon_usages, public.plus_v2_addon_audits FROM %I', role_name);
 END LOOP;
END
$rawag$;
