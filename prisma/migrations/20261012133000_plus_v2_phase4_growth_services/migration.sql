CREATE TABLE "plus_v2_growth_requests" (
  "id" TEXT PRIMARY KEY,
  "workspaceId" TEXT NOT NULL,
  "subscriptionId" TEXT NOT NULL,
  "requestedByUserId" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "brief" TEXT NOT NULL,
  "productId" TEXT,
  "quotaStart" TIMESTAMP(3) NOT NULL,
  "quotaEnd" TIMESTAMP(3) NOT NULL,
  "reservedUnits" INTEGER NOT NULL DEFAULT 1,
  "requestedRecipients" INTEGER NOT NULL DEFAULT 0,
  "deliveredRecipients" INTEGER NOT NULL DEFAULT 0,
  "deliveryCursor" TEXT,
  "consentConfirmed" BOOLEAN NOT NULL DEFAULT false,
  "scheduledStart" TIMESTAMP(3),
  "scheduledEnd" TIMESTAMP(3),
  "proofUrl" TEXT,
  "adminNote" TEXT,
  "reviewedByAdminId" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_growth_request_kind_chk" CHECK ("kind" IN ('boost','linkedin','article','followers','consultation')),
  CONSTRAINT "plus_v2_growth_request_status_chk" CHECK ("status" IN ('pending','approved','scheduled','fulfilled','canceled','rejected')),
  CONSTRAINT "plus_v2_growth_request_brief_chk" CHECK (char_length(btrim("brief")) BETWEEN 1 AND 1500),
  CONSTRAINT "plus_v2_growth_request_usage_chk" CHECK ("reservedUnits" > 0 AND "requestedRecipients" >= 0 AND "deliveredRecipients" >= 0 AND "deliveredRecipients" <= "requestedRecipients"),
  CONSTRAINT "plus_v2_growth_request_window_chk" CHECK ("quotaEnd" > "quotaStart" AND ("scheduledStart" IS NULL OR "scheduledEnd" > "scheduledStart")),
  CONSTRAINT "plus_v2_growth_requests_workspace_fk" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE RESTRICT,
  CONSTRAINT "plus_v2_growth_requests_subscription_fk" FOREIGN KEY ("subscriptionId") REFERENCES "plus_v2_subscriptions"("id") ON DELETE RESTRICT,
  CONSTRAINT "plus_v2_growth_requests_user_fk" FOREIGN KEY ("requestedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT,
  CONSTRAINT "plus_v2_growth_requests_product_fk" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT
);
CREATE UNIQUE INDEX "plus_v2_growth_requests_workspaceId_idempotencyKey_key" ON "plus_v2_growth_requests"("workspaceId","idempotencyKey");
CREATE INDEX "plus_v2_growth_requests_workspaceId_kind_quotaStart_status_idx" ON "plus_v2_growth_requests"("workspaceId","kind","quotaStart","status");
CREATE INDEX "plus_v2_growth_requests_status_kind_createdAt_idx" ON "plus_v2_growth_requests"("status","kind","createdAt");
CREATE INDEX "plus_v2_growth_requests_productId_status_scheduledStart_scheduledEnd_idx" ON "plus_v2_growth_requests"("productId","status","scheduledStart","scheduledEnd");

CREATE TABLE "plus_v2_growth_consents" (
  "workspaceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "optedIn" BOOLEAN NOT NULL DEFAULT false,
  "consentAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("workspaceId","userId"),
  CONSTRAINT "plus_v2_growth_consents_workspace_fk" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_growth_consents_user_fk" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_growth_consents_optin_chk" CHECK (NOT "optedIn" OR "consentAt" IS NOT NULL)
);
CREATE INDEX "plus_v2_growth_consents_workspaceId_optedIn_userId_idx" ON "plus_v2_growth_consents"("workspaceId","optedIn","userId");

CREATE TABLE "plus_v2_growth_deliveries" (
  "id" TEXT PRIMARY KEY,
  "requestId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_growth_deliveries_request_fk" FOREIGN KEY ("requestId") REFERENCES "plus_v2_growth_requests"("id") ON DELETE RESTRICT,
  CONSTRAINT "plus_v2_growth_deliveries_user_fk" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT
);
CREATE UNIQUE INDEX "plus_v2_growth_deliveries_requestId_userId_key" ON "plus_v2_growth_deliveries"("requestId","userId");
CREATE INDEX "plus_v2_growth_deliveries_userId_createdAt_idx" ON "plus_v2_growth_deliveries"("userId","createdAt");

CREATE TABLE "plus_v2_growth_audits" (
  "id" TEXT PRIMARY KEY,
  "requestId" TEXT NOT NULL,
  "actorUserId" TEXT,
  "actorAdminId" TEXT,
  "eventType" TEXT NOT NULL,
  "details" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_growth_audits_request_fk" FOREIGN KEY ("requestId") REFERENCES "plus_v2_growth_requests"("id") ON DELETE RESTRICT
);
CREATE INDEX "plus_v2_growth_audits_requestId_createdAt_idx" ON "plus_v2_growth_audits"("requestId","createdAt");

ALTER TABLE "plus_v2_growth_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plus_v2_growth_consents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plus_v2_growth_deliveries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plus_v2_growth_audits" ENABLE ROW LEVEL SECURITY;

DO $rawag$
DECLARE role_name TEXT;
BEGIN
  FOR role_name IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated')
  LOOP
    EXECUTE format(
      'REVOKE ALL ON TABLE public.plus_v2_growth_requests, public.plus_v2_growth_consents, public.plus_v2_growth_deliveries, public.plus_v2_growth_audits FROM %I',
      role_name
    );
  END LOOP;
END
$rawag$;
