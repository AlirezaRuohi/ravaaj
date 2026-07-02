# Rawag - Vercel Upload Ready

این نسخه برای رفع خطای نصب Vercel آماده شده است.

## تغییر مهم

Vercel قبلاً در مرحله نصب با `npm install` کرش می‌کرد. این نسخه با `vercel.json` نصب را به دستور پایدار زیر تغییر می‌دهد:

```bash
npm ci --no-audit --no-fund
```

همچنین `prisma generate` داخل build اجرا می‌شود.

## بعد از Import در Vercel

Environment Variables دیتابیس و سشن را تنظیم کنید، سپس migration را روی دیتابیس production اجرا کنید:

```bash
npx prisma migrate deploy
```

## نکته

وابستگی سنگین Playwright از runtime حذف شده تا نصب مرورگر headless در Vercel باعث crash/timeout نشود. مسیر کارت هفتگی اکنون خروجی سبک SVG/PNG تولید می‌کند.
