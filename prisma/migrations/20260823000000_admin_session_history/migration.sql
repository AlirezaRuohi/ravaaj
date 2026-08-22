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
  IF to_regclass('public.admin_users') IS NOT NULL
     AND NOT EXISTS (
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
