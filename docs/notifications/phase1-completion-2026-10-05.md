# سامانه اعلان‌های رواج — خروجی فاز ۱

تاریخ: ۵ اکتبر ۲۰۲۶

## معیار فاز

فاز ۱ فقط وقتی بسته است که کاتالوگ، event/outbox، صف، policy، delivery و ترجیحات نسخه‌دار پایدار باشند، انتخاب قبلی کاربر حفظ شود، کانال‌ها مستقل بمانند و SMS اعلان‌ها هیچ مسیر ارسال واقعی نداشته باشد.

## موارد تکمیل‌شده

- کاتالوگ واحد event و legacy mapping
- NotificationEvent پایدار با eventKey یکتا
- NotificationDelivery مستقل برای گیرنده/کانال با TTL، attempt، skip reason و provider id
- BackgroundJob با dedupe، lock، stale-lock recovery و retry
- ثبت event + delivery + job در transaction واحد
- تولید business event مستقل از ترجیح delivery؛ weekly digest دیگر قبل از outbox با preference legacy حذف نمی‌شود
- policy سراسری و per-event
- ترجیحات v2 برای USER/ADMIN با ETag
- master channel، category override و event override
- deep merge تنظیمات؛ تغییر یک کانال override کانال دیگر را پاک نمی‌کند
- migration محافظه‌کارانه legacy:
  - emailAlerts → master email
  - productUpdates → in-app product/need
  - launchStatus → in-app campaign/reward
  - weeklyDigest → in-app weekly digest
  - emailهای جدید content-review/subscription/digest برای حساب قدیمی بدون opt-in قبلی خاموش می‌مانند
- ایمیل تراکنشی از Resend موجود با idempotency key داخلی عبور می‌کند
- SMS notification هم در migration/policy، هم preference و هم پایین‌ترین dispatch layer مسدود است
- OTP/SMS احراز هویت مستقل و بدون تغییر باقی مانده است
- unit test برای migration semantics، deep merge و master-channel precedence
- release contract برای صفر بودن مسیر شبکه SMS notification

## عمداً خارج از فاز ۱

- producerهای اصلی review/registration در فاز ۲ تکمیل و acceptance می‌شوند.
- Web Push واقعی، subscription و device management در فاز ۳ است.
- quiet-hours dispatch، رویدادهای مالی/پشتیبانی/امنیت تکمیلی و admin control plane در فاز ۴ است.
- Resend webhook، delivered/bounced/complained، observability نهایی و real-channel acceptance در فاز ۵ است.
- متن و template IDهای SMS.ir تا پایان همه فازها نهایی نمی‌شوند.

## SMS.ir

وجود API key فعلی به هیچ عنوان ارسال اعلان را فعال نمی‌کند. template ID اعلان جدید در این فاز تعریف نشده است. پس از بسته‌شدن همه فازها، فهرست eventهای واقعاً پشتیبانی‌شده به متن‌های کوتاه SMS تبدیل و برای ساخت template در پنل SMS.ir تحویل می‌شود؛ تا آن زمان network call اعلان SMS باید صفر بماند.

## محدودیت عملیاتی ثبت‌شده

Vercel فعلی فقط cron روزانه دارد. dispatch inline در درخواست، latency معمول را پایین می‌آورد و BackgroundJob بازیابی را تضمین می‌کند، اما worker زمان‌بندی‌شده زیر یک دقیقه هنوز مسئله فاز عملیاتی بعدی است و در این سند به‌عنوان «حل‌شده» معرفی نمی‌شود.

## نتیجه

با عبور test/build این commit، فاز ۱ از نظر زیرساخت و ترجیحات بسته است. این نتیجه به معنی تکمیل فازهای ۲ تا ۵ یا فعال‌بودن Push/SMS نیست.
