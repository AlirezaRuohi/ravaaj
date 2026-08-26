-- ============================================================================
-- Hotfix پایگاه‌داده — ۲۰۲۶-۰۸-۲۵
-- هدف: باز کردن «تغییر رمز کاربر از پنل ادمین» (POST /api/admin/users/[id]/password)
--      که با 503 و خطای P2021 «The table public.user_password_credentials does
--      not exist in the current database» شکست می‌خورد.
--
-- این فایل دقیقاً محتوای دو migration زیر است، به‌اضافهٔ ثبت آن‌ها در _prisma_migrations:
--   prisma/migrations/20260820021500_user_password_credentials/migration.sql
--   prisma/migrations/20260821220000_professional_password_reset/migration.sql
--
-- چرا اجرای آن بی‌خطر است:
--   * هر دستور idempotent است (IF NOT EXISTS یا بررسی pg_constraint)؛ اجرای دوباره بی‌اثر است.
--   * فقط جدول و ایندکس تازه می‌سازد. هیچ ستون یا جدول موجودی را تغییر نمی‌دهد و هیچ داده‌ای حذف نمی‌شود.
--   * از جدول‌های موجود فقط users و admin_users را به‌عنوان مقصد foreign key می‌خواند.
--   * ثبت checksum باعث می‌شود اجرای بعدی workflow «Release database» این دو را رد کند،
--     نه اینکه روی «relation already exists» بشکند.
--
-- روش اجرا: کل فایل را در کنسول SQL پایگاه‌دادهٔ پروداکشن (Neon / Vercel Postgres /
--           Supabase) paste کنید و یک‌جا اجرا کنید.
--
-- توجه: این اسکریپت جانشین «Release database» نیست؛ فقط همین یک قابلیت را باز می‌کند.
--       بقیهٔ migration های معلق (از 20260816220000 به بعد، از جمله ستون
--       payments.billingWorkspaceId) هنوز اعمال‌نشده می‌مانند.
-- ============================================================================

BEGIN;

-- ─────────────── ۱/۳ — 20260820021500_user_password_credentials ───────────────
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

-- ─────────────── ۲/۳ — 20260821220000_professional_password_reset ───────────────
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

-- ─────────────── ۳/۳ — ثبت هر دو migration در _prisma_migrations ───────────────
-- checksum ها SHA-256 بایت‌های همان دو فایل migration.sql هستند (تأییدشده در ۲۰۲۶-۰۸-۲۵).
-- اگر آن فایل‌ها روزی تغییر کنند، این دو مقدار باید دوباره حساب شوند، وگرنه
-- «prisma migrate deploy» با خطای checksum mismatch متوقف می‌شود.
DO $$
BEGIN
  IF to_regclass('public._prisma_migrations') IS NULL THEN
    RAISE NOTICE 'رد شد: جدول _prisma_migrations وجود ندارد (این پایگاه‌داده با prisma مدیریت نمی‌شود).';
    RETURN;
  END IF;

  -- applied_steps_count فقط اطلاعاتی است؛ deploy با finished_at و rolled_back_at تصمیم می‌گیرد.
  INSERT INTO "_prisma_migrations"
    (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
  SELECT '20260820-0215-4000-8000-000000000001',
         'f0143bd09cb80e3f8ee2976b6c6e9fd4399f8af10b809bb5b42311bdccdb1cc3',
         now(), '20260820021500_user_password_credentials', NULL, NULL, now(), 1
  WHERE NOT EXISTS (
    SELECT 1 FROM "_prisma_migrations"
     WHERE migration_name = '20260820021500_user_password_credentials'
  );

  INSERT INTO "_prisma_migrations"
    (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
  SELECT '20260821-2200-4000-8000-000000000002',
         '257414e77bfe2a1436d28b1adf36cfaf3380324463c0de77895eabf9c0316fa6',
         now(), '20260821220000_professional_password_reset', NULL, NULL, now(), 1
  WHERE NOT EXISTS (
    SELECT 1 FROM "_prisma_migrations"
     WHERE migration_name = '20260821220000_professional_password_reset'
  );
END $$;

COMMIT;

-- ─────────────── بررسی نتیجه (بعد از COMMIT اجرا کنید) ───────────────
-- هر سه ستون باید نام جدول را برگردانند، نه NULL:
SELECT to_regclass('public.user_password_credentials') AS user_password_credentials,
       to_regclass('public.password_reset_requests')   AS password_reset_requests,
       to_regclass('public.password_history')          AS password_history;

-- هر دو ردیف باید finished_at داشته باشند و rolled_back_at شان NULL باشد:
SELECT migration_name, finished_at, rolled_back_at
  FROM "_prisma_migrations"
 WHERE migration_name IN ('20260820021500_user_password_credentials',
                          '20260821220000_professional_password_reset')
 ORDER BY migration_name;
