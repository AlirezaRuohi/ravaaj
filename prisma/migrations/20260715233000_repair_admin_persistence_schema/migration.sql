-- Repair the durable admin storage used by settings, operational records and
-- the mandatory audit chain. This migration is intentionally idempotent so it
-- can repair a production database whose migration history says "applied"
-- while one or both physical tables are missing.

CREATE TABLE IF NOT EXISTS "admin_records" (
  "id" TEXT NOT NULL,
  "entity" TEXT NOT NULL,
  "recordId" TEXT NOT NULL,
  "data" JSONB NOT NULL,
  "status" TEXT,
  "riskLevel" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "admin_records_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "admin_records" ADD COLUMN IF NOT EXISTS "entity" TEXT;
ALTER TABLE "admin_records" ADD COLUMN IF NOT EXISTS "recordId" TEXT;
ALTER TABLE "admin_records" ADD COLUMN IF NOT EXISTS "data" JSONB DEFAULT '{}'::jsonb;
ALTER TABLE "admin_records" ADD COLUMN IF NOT EXISTS "status" TEXT;
ALTER TABLE "admin_records" ADD COLUMN IF NOT EXISTS "riskLevel" TEXT;
ALTER TABLE "admin_records" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "admin_records" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;

UPDATE "admin_records" SET "data" = '{}'::jsonb WHERE "data" IS NULL;
UPDATE "admin_records" SET "createdAt" = CURRENT_TIMESTAMP WHERE "createdAt" IS NULL;
UPDATE "admin_records" SET "updatedAt" = CURRENT_TIMESTAMP WHERE "updatedAt" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "admin_records_entity_recordId_key"
  ON "admin_records"("entity", "recordId");
CREATE INDEX IF NOT EXISTS "admin_records_entity_idx"
  ON "admin_records"("entity");
CREATE INDEX IF NOT EXISTS "admin_records_entity_updatedAt_idx"
  ON "admin_records"("entity", "updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "admin_records_entity_status_updatedAt_idx"
  ON "admin_records"("entity", "status", "updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "admin_records_entity_riskLevel_updatedAt_idx"
  ON "admin_records"("entity", "riskLevel", "updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "admin_records_data_gin_idx"
  ON "admin_records" USING GIN ("data");

CREATE TABLE IF NOT EXISTS "admin_audit_logs" (
  "id" TEXT NOT NULL,
  "actorAdminId" TEXT,
  "actorEmail" TEXT,
  "actionType" TEXT NOT NULL,
  "targetEntity" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "beforeValue" JSONB,
  "afterValue" JSONB,
  "reason" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "hash" TEXT,
  "previousHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "actorAdminId" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "actorEmail" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "actionType" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "targetEntity" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "targetId" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "beforeValue" JSONB;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "afterValue" JSONB;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "reason" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "ipAddress" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "userAgent" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "hash" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "previousHash" TEXT;
ALTER TABLE "admin_audit_logs" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;

UPDATE "admin_audit_logs" SET "createdAt" = CURRENT_TIMESTAMP WHERE "createdAt" IS NULL;

CREATE INDEX IF NOT EXISTS "admin_audit_logs_targetEntity_targetId_idx"
  ON "admin_audit_logs"("targetEntity", "targetId");
CREATE INDEX IF NOT EXISTS "admin_audit_logs_createdAt_idx"
  ON "admin_audit_logs"("createdAt" DESC);

DO $$
BEGIN
  IF to_regclass('public.admin_users') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM pg_constraint
       WHERE conname = 'admin_audit_logs_actorAdminId_fkey'
         AND conrelid = 'public.admin_audit_logs'::regclass
     ) THEN
    ALTER TABLE "admin_audit_logs"
      ADD CONSTRAINT "admin_audit_logs_actorAdminId_fkey"
      FOREIGN KEY ("actorAdminId") REFERENCES "admin_users"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
