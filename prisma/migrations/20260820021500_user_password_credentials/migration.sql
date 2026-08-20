-- Optional password credentials for users. OTP login remains supported.
-- Stored in a separate table so adding password auth does not make legacy
-- reads of the users table depend on a new scalar column during rollout.
CREATE TABLE IF NOT EXISTS "user_password_credentials" (
  "userId" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_password_credentials_pkey" PRIMARY KEY ("userId")
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_password_credentials_userId_fkey'
  ) THEN
    ALTER TABLE "user_password_credentials"
      ADD CONSTRAINT "user_password_credentials_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
