CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE "plus_v2_subscriptions" (
  "id" TEXT NOT NULL,
  "ownerUserId" TEXT NOT NULL,
  "workspaceId" TEXT,
  "planKey" TEXT NOT NULL,
  "status" "SubscriptionStatus" NOT NULL DEFAULT 'active',
  "billingCycle" "BillingCycle" NOT NULL DEFAULT 'monthly',
  "currentPeriodStart" TIMESTAMP(3) NOT NULL,
  "currentPeriodEnd" TIMESTAMP(3) NOT NULL,
  "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
  "accessSource" TEXT NOT NULL DEFAULT 'paid',
  "sourcePaymentId" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_subscriptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "plus_v2_plan_key_check" CHECK ("planKey" IN ('discover', 'growth', 'peak')),
  CONSTRAINT "plus_v2_period_check" CHECK ("currentPeriodEnd" > "currentPeriodStart"),
  CONSTRAINT "plus_v2_scope_check" CHECK (
    ("planKey" = 'discover' AND "workspaceId" IS NULL)
    OR ("planKey" IN ('growth', 'peak') AND "workspaceId" IS NOT NULL)
  )
);

CREATE UNIQUE INDEX "plus_v2_subscriptions_sourcePaymentId_key" ON "plus_v2_subscriptions"("sourcePaymentId");
CREATE INDEX "plus_v2_subscriptions_ownerUserId_status_currentPeriodEnd_idx" ON "plus_v2_subscriptions"("ownerUserId", "status", "currentPeriodEnd");
CREATE INDEX "plus_v2_subscriptions_workspaceId_status_currentPeriodEnd_idx" ON "plus_v2_subscriptions"("workspaceId", "status", "currentPeriodEnd");
CREATE INDEX "plus_v2_subscriptions_planKey_status_createdAt_idx" ON "plus_v2_subscriptions"("planKey", "status", "createdAt");

ALTER TABLE "plus_v2_subscriptions"
  ADD CONSTRAINT "plus_v2_subscriptions_ownerUserId_fkey"
  FOREIGN KEY ("ownerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "plus_v2_subscriptions"
  ADD CONSTRAINT "plus_v2_subscriptions_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "plus_v2_subscriptions"
  ADD CONSTRAINT "plus_v2_subscriptions_sourcePaymentId_fkey"
  FOREIGN KEY ("sourcePaymentId") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "plus_v2_subscriptions"
  ADD CONSTRAINT "plus_v2_account_period_excl"
  EXCLUDE USING gist (
    "ownerUserId" WITH =,
    tsrange("currentPeriodStart", "currentPeriodEnd", '[)') WITH &&
  )
  WHERE ("planKey" IN ('discover', 'peak') AND "status" IN ('active', 'trialing'));

ALTER TABLE "plus_v2_subscriptions"
  ADD CONSTRAINT "plus_v2_workspace_period_excl"
  EXCLUDE USING gist (
    "workspaceId" WITH =,
    tsrange("currentPeriodStart", "currentPeriodEnd", '[)') WITH &&
  )
  WHERE ("planKey" IN ('growth', 'peak') AND "status" IN ('active', 'trialing'));

CREATE TABLE "plus_v2_subscription_audit" (
  "id" TEXT NOT NULL,
  "subscriptionId" TEXT NOT NULL,
  "actorUserId" TEXT,
  "eventType" TEXT NOT NULL,
  "paymentId" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_subscription_audit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "plus_v2_subscription_audit_subscriptionId_createdAt_idx" ON "plus_v2_subscription_audit"("subscriptionId", "createdAt");
CREATE INDEX "plus_v2_subscription_audit_eventType_createdAt_idx" ON "plus_v2_subscription_audit"("eventType", "createdAt");
ALTER TABLE "plus_v2_subscription_audit"
  ADD CONSTRAINT "plus_v2_subscription_audit_subscriptionId_fkey"
  FOREIGN KEY ("subscriptionId") REFERENCES "plus_v2_subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
