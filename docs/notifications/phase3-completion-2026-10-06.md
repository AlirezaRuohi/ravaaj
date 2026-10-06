# سامانه اعلان‌های رواج — خروجی فاز ۳

تاریخ: ۶ اکتبر ۲۰۲۶

## دامنه
Web Push واقعی روی Service Worker موجود رواج، VAPID، subscription lifecycle، مدیریت دستگاه، revoke/test و رفتار iOS/PWA برای USER و ADMIN.

## تکمیل‌شده
- VAPID P-256 بدون dependency ثالث و با ES256 JWT.
- رمزگذاری payload مطابق aes128gcm / RFC 8291 و تحویل مستقیم به Push Service.
- endpoint، p256dh و auth در DB فقط به‌صورت AES-256-GCM encrypted ذخیره می‌شوند؛ کلید storage از VAPID private key مشتق می‌شود.
- PushSubscription برای USER و ADMIN recipient-scoped شده تا یک مرورگر بتواند هر دو هویت را بدون تداخل سراسری نگه دارد.
- تغییر حساب در همان recipient type، subscription قبلی همان مرورگر را revoke می‌کند تا اعلان خصوصی حساب قبلی نشت نکند.
- fan-out از delivery unresolved به delivery مجزای هر دستگاه با generation و idempotent destinationKey.
- 404/410 سرویس Push دستگاه را خودکار revoke می‌کند؛ 429/5xx retry می‌شوند.
- حریم خصوصی Push از pushDetailMode و pushSensitivity کاتالوگ پیروی می‌کند.
- Service Worker موجود /sw.js توسعه یافته و Service Worker موازی ساخته نشده: push + notificationclick + same-origin navigation.
- مدیریت دستگاه در تنظیمات اعلان کاربر و حساب ادمین: فعال‌سازی، لیست، revoke و ارسال تست.
- iOS/iPadOS به‌صورت صریح Home Screen requirement را توضیح می‌دهد.
- ثبت دستگاه Push master channel را opt-in می‌کند؛ خاموش‌کردن بعدی از تنظیمات v2 همچنان محترم است.
- UI قدیمی toggleهای اعلان حساب کاربر با NotificationSettingsV2Panel واقعی جایگزین شد تا ETag/patch قرارداد فاز ۱ واقعاً در UI مصرف شود.
- VAPID برای Preview و Production در Vercel تنظیم شده است؛ private key در repo یا client bundle قرار ندارد.

## SMS.ir
هیچ مسیر SMS notification، template ID یا تماس آزمایشی SMS.ir اضافه نشده است. OTP SMS مستقل باقی مانده است.

## خارج از فاز ۳
quiet hours dispatch، producerهای تکمیلی مالی/پشتیبانی/امنیت/Plus و admin control plane کامل فاز ۴؛ webhook Resend، delivery observability و acceptance نهایی کانال‌ها فاز ۵ هستند.
