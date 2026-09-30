-- Rawag Plus phase 3: growth tools.
CREATE TABLE IF NOT EXISTS "growth_feedback_forms" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "prompt" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'paused',
  "allowAnonymous" BOOLEAN NOT NULL DEFAULT true,
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "growth_feedback_forms_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "growth_feedback_responses" (
  "id" TEXT NOT NULL,
  "formId" TEXT NOT NULL,
  "userId" TEXT,
  "rating" INTEGER,
  "message" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "growth_feedback_responses_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "performance_alert_rules" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "metric" TEXT NOT NULL,
  "operator" TEXT NOT NULL,
  "threshold" DOUBLE PRECISION NOT NULL,
  "windowDays" INTEGER NOT NULL DEFAULT 7,
  "cooldownHours" INTEGER NOT NULL DEFAULT 24,
  "status" TEXT NOT NULL DEFAULT 'paused',
  "lastEvaluatedAt" TIMESTAMP(3),
  "lastTriggeredAt" TIMESTAMP(3),
  "lastValue" DOUBLE PRECISION,
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "performance_alert_rules_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "product_special_offers" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "ctaLabel" TEXT,
  "ctaUrl" TEXT,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'paused',
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_special_offers_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "growth_feedback_forms_workspaceId_status_updatedAt_idx" ON "growth_feedback_forms"("workspaceId","status","updatedAt");
CREATE INDEX IF NOT EXISTS "growth_feedback_forms_productId_status_updatedAt_idx" ON "growth_feedback_forms"("productId","status","updatedAt");
CREATE INDEX IF NOT EXISTS "growth_feedback_responses_formId_createdAt_idx" ON "growth_feedback_responses"("formId","createdAt");
CREATE INDEX IF NOT EXISTS "growth_feedback_responses_userId_createdAt_idx" ON "growth_feedback_responses"("userId","createdAt");
CREATE INDEX IF NOT EXISTS "performance_alert_rules_workspaceId_status_lastEvaluatedAt_idx" ON "performance_alert_rules"("workspaceId","status","lastEvaluatedAt");
CREATE INDEX IF NOT EXISTS "performance_alert_rules_productId_status_updatedAt_idx" ON "performance_alert_rules"("productId","status","updatedAt");
CREATE INDEX IF NOT EXISTS "product_special_offers_workspaceId_status_updatedAt_idx" ON "product_special_offers"("workspaceId","status","updatedAt");
CREATE INDEX IF NOT EXISTS "product_special_offers_productId_status_startsAt_endsAt_idx" ON "product_special_offers"("productId","status","startsAt","endsAt");

ALTER TABLE "growth_feedback_forms" ADD CONSTRAINT "growth_feedback_forms_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "growth_feedback_forms" ADD CONSTRAINT "growth_feedback_forms_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "growth_feedback_forms" ADD CONSTRAINT "growth_feedback_forms_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "growth_feedback_responses" ADD CONSTRAINT "growth_feedback_responses_formId_fkey" FOREIGN KEY ("formId") REFERENCES "growth_feedback_forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "growth_feedback_responses" ADD CONSTRAINT "growth_feedback_responses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "performance_alert_rules" ADD CONSTRAINT "performance_alert_rules_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "performance_alert_rules" ADD CONSTRAINT "performance_alert_rules_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "performance_alert_rules" ADD CONSTRAINT "performance_alert_rules_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product_special_offers" ADD CONSTRAINT "product_special_offers_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_special_offers" ADD CONSTRAINT "product_special_offers_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_special_offers" ADD CONSTRAINT "product_special_offers_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
