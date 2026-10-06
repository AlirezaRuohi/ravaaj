# سامانه اعلان‌های رواج — خروجی فاز ۵

تاریخ: ۶ اکتبر ۲۰۲۶

## دامنه فاز ۵

- تکمیل Email delivery observability برای Resend.
- webhook روی بدنه خام با امضای Svix، timestamp tolerance و dedupe پایدار provider event.
- تفکیک accepted از delivered و ثبت bounced / complained / suppressed / failed / unknown.
- جلوگیری از retry خودکار در timeout مبهم Resend؛ reconciliation از webhook انجام می‌شود.
- suppression مقصد ایمیل با hash مقصد؛ ایمیل bounce/complaint شده در ارسال‌های بعدی skip می‌شود.
- تطبیق webhook با providerMessageId و tag داخلی delivery.
- Retry-After برای پاسخ‌های 429/5xx Web Push در backoff لحاظ می‌شود.
- readiness عملیاتی Email / Push / Worker / SMS به پنل ارتباطات اضافه شد.
- توقف dispatch با policy مستقل از خاموش‌کردن کانال‌ها پیاده شد.
- صفحه admin/communications دوباره control-plane فاز ۴، گیرندگان مدیریتی و readiness فاز ۵ را کنار هم نمایش می‌دهد.
- SMS notification همچنان در پایین‌ترین dispatch layer بدون تماس شبکه قفل است.

## وضعیت محیط

در زمان پیاده‌سازی، Vercel برای Preview/Production دارای RESEND_API_KEY و کلیدهای VAPID بود. متغیر NOTIFICATION_RESEND_WEBHOOK_SECRET وجود نداشت. بنابراین endpoint وبهوک تا زمان ثبت signing secret با 503 webhook_not_configured پاسخ می‌دهد و UI آن را آماده اعلام نمی‌کند.

## Acceptance واقعی

Build، TypeScript، release tests و adapter tests فقط صحت کد را می‌سنجند و اثبات Inbox یا نمایش اعلان سیستم‌عامل نیستند.

برای acceptance واقعی:
- Email فقط به گیرنده آزمایشی تأییدشده با اقدام صریح اپراتور ارسال شود؛ accepted و سپس delivered/bounced از webhook جدا ثبت شوند.
- Push فقط روی دستگاهی که خود اپراتور عضو کرده است تست شود و مرورگر/OS/permission/page state ثبت گردد.
- هیچ SMS اعلان واقعی در این فاز مجاز نیست.

در این اجرای خودکار، گیرنده ایمیل آزمایشی یا دستگاه Push مجاز مشخص نشده است؛ بنابراین acceptance واقعی کانال‌ها «آزموده نشده» گزارش می‌شود، نه موفق.

## راهنمای عملیات

1. توقف اضطراری کل صف: policy سراسری dispatch را pause کن. این کار deliveryهای موجود را حذف نمی‌کند.
2. توقف یک کانال: master همان کانال را خاموش کن. event override نمی‌تواند master را دور بزند.
3. Retry دستی: فقط deliveryهای failed/skipped و غیر-SMS؛ worker همه permission/preference/policy/TTL را دوباره بررسی می‌کند.
4. unknown Email: خودکار retry نشود؛ منتظر provider webhook/reconciliation بمان.
5. bounce/complaint: مقصد suppress می‌شود و ارسال آینده با provider_suppressed کنار گذاشته می‌شود.
6. Push 404/410: subscription لغو می‌شود. 429/5xx retry محدود با Retry-After/backoff دارد.
7. چرخش VAPID: نیازمند برنامه مهاجرت و اتصال مجدد دستگاه‌هاست؛ کلید را ناگهانی عوض نکن.
8. webhook secret: فقط server-side؛ بعد از ثبت در Resend/Vercel endpoint /api/webhooks/resend را انتخاب کن.
9. SMS: NOTIFICATION_SMS_ENABLED باید false بماند؛ وجود SMS_IR_API_KEY مجوز ارسال اعلان نیست.
10. rollback: dispatch را pause کن، کد را rollback کن، اما outbox/provider event/delivery history را پاک نکن.

## محدودیت برنامه‌ریزی

emitNotificationEvent یک تلاش inline دارد و BackgroundJob durable باقی می‌ماند؛ Vercel فعلی فقط cron روزانه fallback دارد. بنابراین SLA پیشنهادی «حداکثر حدود یک دقیقه» برای همه jobهای عقب‌افتاده در Hobby تضمین نمی‌شود. برای SLA سخت باید مصرف‌کننده زمان‌بندی‌شده کوتاه‌تر یا worker دائمی اضافه شود.
