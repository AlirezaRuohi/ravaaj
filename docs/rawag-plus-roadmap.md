# نقشهٔ اجرای رواج پلاس

این roadmap از وضعیت واقعی کد در ۳۰ سپتامبر ۲۰۲۶ ساخته شده و برای جلوگیری از rollout بزرگ و پرریسک، به ۷ فاز (۰ تا ۶) تقسیم می‌شود.

## فاز ۰ — تطبیق و قرارداد
وضعیت: انجام‌شده.

Baseline، schema، migrationها، نقش‌ها، payment/subscription flow، قرارداد Free/Plus، policy فروش و rollback بررسی و تثبیت شدند.

## فاز ۱ — هستهٔ پلاس و quotaهای پایه
وضعیت: انجام‌شده.

اشتراک، هدیه، timeline خرید، منشأ access، فروش ماهانه، سقف اعضا، گالری محصول و فضای Workspace در این فاز قرار دارند. downgrade نباید داده را حذف کند.

## فاز ۲ — تحلیل سازنده و history پلن
وضعیت: انجام‌شده.

تاریخچهٔ تحلیل ۳۰ روز برای رایگان و تا ۳۶۵ روز دادهٔ موجود برای پلاس، maker-facing analytics، range guard، usage/coverage UX و exportهای مجاز. روز جاری ناقص از گزارش حذف می‌شود و comparison فقط داخل history همان پلن اجرا می‌شود.

## فاز ۳ — ابزارهای رشد پلاس
وضعیت: انجام‌شده.

فرم بازخورد، هشدارهای عملکرد و پیشنهادهای ویژه با quotaهای پلن، mutationهای Serializable، advisory lock و audit event پیاده‌سازی شدند. پیشنهادها روی صفحه عمومی محصول نمایش داده می‌شوند، بازخوردها داخل داشبورد سازنده قابل مشاهده‌اند و هشدارها از daily-maintenance ارزیابی و به اعضای مدیریتی Workspace اعلان می‌شوند.

## فاز ۴ — تجربهٔ خرید، مدیریت و عملیات
وضعیت: انجام‌شده.

Usage Meter و سقف‌های پلن در Revenue Center، تاریخچه پرداخت و دوره‌های Workspace، UX خرید/تمدید دستی، پنل عملیاتی Admin برای قیمت Plus، وضعیت read-only Feature Flagها و کمپین هدیه، observability پرداخت/اشتراک و صف پرونده‌های Gift Review اضافه شده‌اند. تغییر Environment از داخل اپ عمداً مجاز نیست.

## فاز ۵ — hardening و Production gates
وضعیت: انجام‌شده در سطح کد و Preview.

Release gate دیتابیس، preflight قرارداد Plus، integration testهای concurrency/idempotency و downgrade، retry تراکنش هدیه، backup/restore migration rehearsal، validation تنظیمات Production، security smoke و runbook rollback/rollout در این فاز قرار دارند. Preview نهایی این فاز روی commit `81ddf1421ced45ad941fc37306da99d0731a3892` با وضعیت READY بسته شد و runtime error/fatal نداشت.

GitHub Actions برای همان SHA به‌دلیل نگرفتن runner هیچ stepی اجرا نکرد (`steps=[]` و `runner_id=0`). این مورد failure کد محسوب نمی‌شود، اما rerun موفق CI همچنان یکی از gateهای عملیاتی قبل از Production است.

## فاز ۶ — Final Release Closure
وضعیت: انجام‌شده روی شاخهٔ feature؛ Production هنوز منتشر/فعال نشده است.

- وضعیت همهٔ فازهای ۰ تا ۵ و شواهد Preview نهایی تثبیت شد.
- Release Closure و تفکیک «آمادهٔ انتشار بودن کد» از «انتشار Production» مستند شد.
- `master`، دیتابیس Production، migrationهای Production و Feature Flagهای Sales/Gift در این فاز تغییر نمی‌کنند.
- gateهای باقی‌مانده فقط عملیاتی هستند: rerun موفق CI، backup/restore migration rehearsal، Production preflight، deploy/migrate با SHA تأییدشده و post-deploy smoke.
- فعال‌کردن Sales/Gift فقط بعد از عبور همین gateها و با تصمیم صریح انتشار انجام می‌شود.

## تعریف Done
«تکمیل فنی فازها» یعنی کد، تست‌ها، migrationهای لازم، rollback/runbook و Preview سبز روی شاخهٔ release آماده‌اند. «انتشار Production» یک مرحلهٔ عملیاتی جداست و تا عبور CI، migration rehearsal، production preflight و smoke نباید انجام‌شده تلقی شود. Preview موفق به‌تنهایی جای تست دیتابیس Production را نمی‌گیرد.
