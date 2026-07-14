# راهنمای انتشار Production رواج

این راهنما برای انتشار نسخه‌ای است که شامل پرداخت آزمایشی، Cron روزانه، Worker پایدار و Migrationهای Prisma است.

## ۱. پیش از انتشار

1. از دیتابیس Production نسخه پشتیبان بگیر.
2. بازیابی Backup را در دیتابیس موقت بررسی کن:

```bash
yarn db:backup:verify
```

3. Gate کامل انتشار را اجرا کن:

```bash
yarn release:gate
```

4. SQLهای بررسی پیش از استقرار را اجرا کن:

```text
docs/ops/predeploy-audit.sql
```

5. مطمئن شو فقط `yarn.lock` داخل مخزن است. وجود `package-lock.json` انتشار را نامعتبر می‌کند.

## ۲. Migration

Migration را داخل Build ورسل اجرا نکن. Migration باید یک‌بار و در Job محافظت‌شده انجام شود:

```bash
yarn db:deploy
yarn admin:ensure
```

Workflow آماده:

```text
.github/workflows/release-database.yml
```

## ۳. Deployment

پس از موفقیت Migration، Commit را روی Vercel منتشر کن. Build باید این مراحل را پاس کند:

```text
Auth effect normalization
Prisma generate
Phase 5 quality guard
ESLint errors
TypeScript
Unit tests
Phase 6 release gate
Next.js build
```

## ۴. بررسی پس از انتشار

```bash
SMOKE_BASE_URL=https://rawag.ir \
HEALTHCHECK_SECRET=... \
yarn postdeploy:smoke
```

سپس SQLهای زیر را اجرا کن:

```text
docs/ops/postdeploy-validate-constraints.sql
docs/ops/postdeploy-validate-communications.sql
```

## ۵. Load Smoke کنترل‌شده

این تست را فقط در بازه کم‌ترافیک اجرا کن:

```bash
ALLOW_LOAD_SMOKE=true \
LOAD_SMOKE_BASE_URL=https://rawag.ir \
LOAD_SMOKE_CONCURRENCY=5 \
LOAD_SMOKE_DURATION_MS=15000 \
yarn load:smoke
```

سقف سخت اسکریپت ۲۰ اتصال هم‌زمان و ۶۰ ثانیه است.

## ۶. معیار Rollback

در هرکدام از شرایط زیر Release را Rollback کن:

- Readiness کد غیر ۲۰۰ می‌دهد.
- Smoke Test شکست می‌خورد.
- خطای پرداخت یا سفارش در لاگ‌ها دیده می‌شود.
- Cron یا Background Job بیش از یک چرخه عقب افتاده است.
- نرخ خطای Load Smoke بیش از یک درصد است.
- Migration ناقص یا Constraint نامعتبر گزارش می‌شود.

Rollback کد را از Vercel انجام بده؛ Rollback دیتابیس فقط با برنامه و Backup معتبر انجام شود. Migrationهای اعمال‌شده را دستی حذف نکن.
