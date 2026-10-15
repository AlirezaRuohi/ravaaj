# راهنمای انتشار Production رواج

> **فاز ۱۱:** انتشار نهایی فقط طبق [چک‌لیست Go/No-Go و بازگشت نسخه](./RAWAG_PHASE11_GO_LIVE.md) مجاز است. PRهای زنجیره ۷ تا ۱۰ تا زمان تأیید مستقل Draft می‌مانند. وجود Preview موفق به معنی مجوز انتشار یا اجرای Migration نیست.


این راهنما برای انتشار نسخه‌ای است که شامل پرداخت آزمایشی، Cron روزانه، Worker پایدار و Migrationهای Prisma است.

## ۱. پیش از انتشار

1. از دیتابیس Production نسخه پشتیبان بگیر.
2. بازیابی Backup را در دیتابیس موقت بررسی کن:

```bash
yarn db:backup:verify
```

3. پس از تأیید مدارک عملیاتی، Gate کامل انتشار را اجرا کن (در محیطی که مقدارهای تأییدشده Production امن و در دسترس باشند):

```bash
yarn release:gate
yarn release:phase11:check
```

4. SQLهای بررسی پیش از استقرار را اجرا کن:

```text
docs/ops/predeploy-audit.sql
```

5. مطمئن شو فقط `yarn.lock` داخل مخزن است. وجود `package-lock.json` انتشار را نامعتبر می‌کند.

## ۲. Migration

مسیر فعلی Production در `scripts/vercel-build.mjs` بعد از عبور کامل build، تست‌ها و release gate، migration را یک‌بار داخل Vercel Production اجرا و سپس database doctor و `prisma migrate status` را بررسی می‌کند. بنابراین هم‌زمان workflow دستی دیتابیس را برای همان release اجرا نکن.

Workflow `.github/workflows/release-database.yml` فقط مسیر fallback کنترل‌شده است؛ اگر از آن استفاده شد، migration نباید دوباره در یک deployment هم‌زمان اجرا شود.

برای Product Analytics، قبل از هر migration تولیدی باید runbook فاز پنج اجرا شده باشد:

```text
docs/ops/PRODUCT_ANALYTICS_PHASE5_RUNBOOK.md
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
