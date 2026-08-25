-- Idempotent repair for databases that are behind on the admin-account
-- migrations (20260822120000_link_admin_users_to_users,
-- 20260822200000_admin_first_login_password, 20260823000000_admin_session_history).
--
-- Production migrations run only through the reviewed `Release database`
-- workflow and never from the Vercel build, so an application deployment can
-- reach production while `admin_users.userId`, `admin_users.mustChangePassword`
-- or `admin_sessions` are still missing. Re-running this file on an
-- already-migrated database is a no-op.

ALTER TABLE "admin_users" ADD COLUMN IF NOT EXISTS "mfaEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "admin_users" ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "admin_users" ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS "admin_users_userId_key" ON "admin_users"("userId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'admin_users_userId_fkey'
      AND conrelid = 'public.admin_users'::regclass
  ) THEN
    ALTER TABLE "admin_users"
      ADD CONSTRAINT "admin_users_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "users"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "admin_sessions" (
  "id" TEXT NOT NULL,
  "adminId" TEXT NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "revokedReason" TEXT,
  CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "admin_sessions_adminId_createdAt_idx"
  ON "admin_sessions"("adminId", "createdAt");
CREATE INDEX IF NOT EXISTS "admin_sessions_adminId_revokedAt_expiresAt_idx"
  ON "admin_sessions"("adminId", "revokedAt", "expiresAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'admin_sessions_adminId_fkey'
      AND conrelid = 'public.admin_sessions'::regclass
  ) THEN
    ALTER TABLE "admin_sessions"
      ADD CONSTRAINT "admin_sessions_adminId_fkey"
      FOREIGN KEY ("adminId") REFERENCES "admin_users"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
