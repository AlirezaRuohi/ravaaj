# SMS.ir + Production Data Loading Fix

این Patch دو مشکل را برطرف می‌کند:

1. اتصال SMS.ir به‌گونه‌ای تنظیم شده که فقط `SMS_IR_API_KEY` اجباری باشد. شناسه قالب `115980`، خط `30001333001873` و پارامتر `CODE` داخل پروژه مقدار پیش‌فرض دارند و در صورت نیاز با Environment Variable قابل تغییرند.
2. Deploy تولیدی Vercel قبل از Next Build، `prisma migrate deploy` را اجرا می‌کند. API همراهی نیز در خطاهای دیتابیس/Redis همیشه JSON معتبر برمی‌گرداند و صفحه دیگر با `Unexpected end of JSON input` خراب نمی‌شود.

## Environment Variables در Vercel

حداقل موارد زیر را برای Production تنظیم کنید:

```env
SMS_IR_API_KEY=YOUR_REAL_SMS_IR_API_KEY
AUTH_EXPOSE_DEV_OTP=false
DATABASE_URL=YOUR_POOLED_DATABASE_URL
DIRECT_URL=YOUR_DIRECT_DATABASE_URL
RUN_DATABASE_MIGRATIONS_ON_BUILD=true
```

این مقادیر اختیاری‌اند چون Default پروژه را دارند:

```env
SMS_IR_TEMPLATE_ID=115980
SMS_IR_LINE_NUMBER=30001333001873
SMS_IR_CODE_PARAMETER=CODE
SMS_IR_HEALTHCHECK_URL=https://api.sms.ir/v1/credit
```

پس از Extract کردن ZIP در ریشه پروژه:

```bash
node APPLY_PATCH.mjs
```

سپس Commit/Push و Redeploy کنید. در Deploy جدید باید پیش از `prisma generate` عبارت زیر در Log دیده شود:

```text
Applying pending Prisma migrations to the production database...
```

برای تست Credential پیامک، مسیر محافظت‌شده `/api/health/ready` را با هدر `Authorization: Bearer <HEALTHCHECK_SECRET>` فراخوانی کنید و مقدار `checks.smsIr.ok` را ببینید.
