# رفع خطای نصب روی Vercel

خطای `npm error Exit handler never called!` قبل از build پروژه و در مرحله نصب dependency رخ می‌داد. این نسخه برای Vercel اصلاح شده است:

- Vercel به‌جای `npm install` از `npm ci --no-audit --no-fund` استفاده می‌کند.
- نسخه Node/NPM مشخص شده است.
- `prisma generate` داخل build اجرا می‌شود.
- وابستگی سنگین Playwright از runtime حذف شد تا نصب مرورگر headless روی Vercel باعث crash/timeout نشود.
- API کارت هفتگی به تولید سبک SVG/PNG با `sharp` تبدیل شد.

بعد از Deploy، Environment Variables را در Vercel تنظیم کنید و migration را روی دیتابیس production اجرا کنید:

```bash
npx prisma migrate deploy
```
