ALTER TABLE "user_password_credentials"
  ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS "temporaryExpiresAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "password_reset_requests" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "requestedByAdminId" TEXT,
  "method" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'completed',
  "reason" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "password_reset_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "password_history" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "source" TEXT NOT NULL DEFAULT 'user_change',
  "changedByAdminId" TEXT,
  "resetRequestId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "password_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "password_reset_requests_userId_createdAt_idx" ON "password_reset_requests"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "password_reset_requests_requestedByAdminId_createdAt_idx" ON "password_reset_requests"("requestedByAdminId", "createdAt");
CREATE INDEX IF NOT EXISTS "password_history_userId_createdAt_idx" ON "password_history"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "password_history_resetRequestId_idx" ON "password_history"("resetRequestId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'password_reset_requests_userId_fkey') THEN
    ALTER TABLE "password_reset_requests" ADD CONSTRAINT "password_reset_requests_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'password_reset_requests_requestedByAdminId_fkey') THEN
    ALTER TABLE "password_reset_requests" ADD CONSTRAINT "password_reset_requests_requestedByAdminId_fkey"
      FOREIGN KEY ("requestedByAdminId") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'password_history_userId_fkey') THEN
    ALTER TABLE "password_history" ADD CONSTRAINT "password_history_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'password_history_changedByAdminId_fkey') THEN
    ALTER TABLE "password_history" ADD CONSTRAINT "password_history_changedByAdminId_fkey"
      FOREIGN KEY ("changedByAdminId") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'password_history_resetRequestId_fkey') THEN
    ALTER TABLE "password_history" ADD CONSTRAINT "password_history_resetRequestId_fkey"
      FOREIGN KEY ("resetRequestId") REFERENCES "password_reset_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
