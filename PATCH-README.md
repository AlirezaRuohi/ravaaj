# Rawag patch instructions

این بسته فقط فایل‌های اضافه/تغییرکرده را نگه می‌دارد. فایل `package-lock.json` باید حذف شود تا فقط `yarn.lock` منبع نصب وابستگی‌ها باشد.

## اعمال تغییرات

1. محتوای ZIP را در ریشه پروژه Extract و فایل‌های موجود را Replace کنید.
2. از ریشه پروژه اجرا کنید:

```bash
node APPLY_PATCH.mjs
corepack enable
corepack prepare yarn@1.22.22 --activate
yarn install --frozen-lockfile
yarn prisma migrate deploy
yarn ci:quality
yarn ci:integration
```

برای تست E2E احراز هویت، پس از آماده‌کردن Environment تست:

```bash
yarn ci:e2e
```

## نکات مهم

- مسیر پرداخت آزمایشی `app/api/payments/route.ts` عمداً تغییر نکرده است.
- Vercel فقط یک Cron روزانه در `/api/cron/daily-maintenance` دارد.
- Environmentهای جدید/اصلاح‌شده را با `.env.example` تطبیق دهید.
- جزئیات فایل‌ها، حذف‌ها و Hashها در `PATCH-MANIFEST.json` ثبت شده‌اند.
