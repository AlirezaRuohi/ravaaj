# سامانه اعلان‌های رواج — خروجی فاز ۰ (تطبیق)

تاریخ بررسی: ۵ اکتبر ۲۰۲۶

## نسخه‌ها و محیط

- Production / master: `7d8415be6c181d14d1a9a17e0fc71c52a3dcd9b7`
- شاخه اجرای سامانه اعلان: `941235ebc0ad19f85175e0d3c9e30621e055f210`
- پروژه Vercel: `rawag`
- دامنه‌های تأییدشده: `rawag.ir`، `www.rawag.ir` و `mah.rawag.ir`
- `NEXT_PUBLIC_SITE_URL` در Preview و Production تعریف شده است.
- `DATABASE_URL` فقط برای Production تعریف شده؛ بنابراین Preview نباید برای آزمون‌های دیتابیسی به Production متصل شود.
- Service Worker موجود همان `/sw.js` با scope ریشه است و فعلاً فقط install/activate/fetch و offline fallback را دارد؛ Web Push در فاز ۳ روی همین Service Worker توسعه داده می‌شود و Service Worker موازی ساخته نمی‌شود.
- Vercel فقط cron روزانه `/api/cron/daily-maintenance` را اجرا می‌کند. برای latency هدف اعلان سریع، این محدودیت در فازهای بعدی باید جداگانه حل شود.

## زیرساخت موجود که باید reuse شود

| حوزه | مسیر اصلی | تصمیم |
| --- | --- | --- |
| اعلان داخلی | `lib/data/notifications.ts` | به event/outbox جدید متصل شود؛ storage موازی نسازیم |
| ایمیل | `lib/communications/email.ts` + Resend | adapter موجود تکمیل شود |
| SMS OTP | `lib/communications/sms.ts` و SMS.ir | از اعلان تراکنشی جدا بماند |
| صف | `lib/jobs/background-queue.ts` | برای notification dispatch استفاده شود |
| نگهداری | `lib/maintenance/daily-maintenance.ts` | fallback/recovery برای صف؛ نه تنها worker فوری |
| ترجیحات قدیمی | `lib/account/preferences.ts` | به v2 محافظه‌کارانه migrate شوند |
| PWA | `app/sw.js/route.ts` + `components/PwaRegistrar.tsx` | در فاز Push توسعه یابد |

## مدل رویداد و گیرنده

### کاربر

- نتیجه بررسی product/need/campaign → مالک/مسئول معتبر USER
- ارسال برای بررسی → مالک USER برای رسید داخلی؛ مدیران انتخاب‌شده برای بررسی
- payment/support/reward/security/subscription → فقط وقتی producer واقعی همان گردش کسب‌وکار متصل شود
- خاموشی یک کانال نباید رویداد کسب‌وکار یا کانال دیگر را حذف کند.

### مدیر

- `AdminUser` گیرنده مستقل از `User` است.
- گیرنده مدیریتی باید active، انتخاب‌شده و دارای permission مرتبط باشد.
- هیچ email مدیریتی hardcode نمی‌شود و User مصنوعی برای AdminUser ساخته نمی‌شود.

## کاتالوگ هدف فاز ۱

کانال‌ها: `in_app`، `email`، `push`، `sms`.

دسته‌ها:
- `content_review`
- `payments_rewards`
- `support`
- `subscription_access`
- `account_security`
- `activity_digest`
- `admin_operations`

نام‌های legacy از مسیر واحد به type canonical نگاشت می‌شوند تا producer قدیمی و جدید دو taxonomy جدا نسازند.

## سیاست مهاجرت ترجیحات قدیمی

برای حساب قدیمی، هیچ false قبلی به true تبدیل نمی‌شود.

- `emailAlerts` → master ایمیل
- `productUpdates` → override اعلان داخلی eventهای product/need
- `launchStatus` → override اعلان داخلی eventهای campaign/reward
- `weeklyDigest` → override اعلان داخلی digest
- برای حساب‌های migrateشده، ایمیل eventهای تازه content-review و weekly-digest به‌طور محافظه‌کارانه `off` می‌ماند تا قابلیت جدید بدون opt-in قبلی ایمیل تازه ایجاد نکند.
- Push و SMS برای حساب‌های قدیمی و جدید تا شرایط فازهای خودشان خاموش/بدون subscription هستند.
- کلیدهای نامرتبط مثل `publicProfile` و `makerFollowNotifications` دست‌نخورده می‌مانند.

## وضعیت کانال‌ها در پایان فاز ۰

- In-app: زیرساخت واقعی موجود است.
- Email: Resend و sender قدیمی موجود است؛ delivery تراکنشی باید از outbox عبور کند.
- Push: فقط مدل/برنامه؛ ارسال واقعی در فاز ۳.
- SMS notification: کاملاً قفل. وجود `SMS_IR_API_KEY` به معنی اجازه ارسال اعلان نیست.
- OTP SMS: خارج از این سامانه و بدون تغییر.

## تصمیم درباره قالب‌های SMS.ir

در فازهای فعلی هیچ template ID جدید برای اعلان ساخته یا مصرف نمی‌شود و هیچ تماس شبکه‌ای از مسیر notification SMS مجاز نیست.
فهرست نهایی متن‌های پیشنهادی SMS فقط پس از تکمیل همه فازها تحویل می‌شود تا قالب‌های SMS.ir یک‌بار و بر اساس taxonomy نهایی ساخته شوند.

## شرط عبور فاز ۰

- baseline و branch مشخص است.
- مسیرهای reuse و نقاط اتصال مشخص‌اند.
- recipient model USER/ADMIN تفکیک شده است.
- محدودیت cron و origin برای Push ثبت شده است.
- سیاست migration و SMS قبل از توسعه قفل شده است.
- فاصله فازهای بعدی مستند است.

نتیجه: فاز ۰ از نظر تطبیق و تصمیم معماری بسته است؛ deploy مستقلی برای این فاز لازم نیست.
