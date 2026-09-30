# نقشهٔ اجرای رواج پلاس

این roadmap از وضعیت واقعی کد در ۳۰ سپتامبر ۲۰۲۶ ساخته شده و برای جلوگیری از rollout بزرگ و پرریسک، به ۶ فاز (۰ تا ۵) تقسیم می‌شود.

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

## فاز ۵ — hardening و انتشار Production
وضعیت: پیاده‌سازی‌شده؛ Preview، CI کامل، migration rehearsal و smoke نهایی شرط بسته‌شدن فاز هستند.

Release gate دیتابیس، preflight قرارداد Plus، integration testهای concurrency/idempotency و downgrade، retry تراکنش هدیه، backup/restore migration rehearsal، validation تنظیمات Production، security smoke و runbook rollback/rollout در این فاز قرار دارند.

## تعریف Done
هر فاز فقط وقتی Done است که کد، migration لازم، تست‌های regression، مستندات rollout/rollback و build سبز داشته باشد. Preview موفق به‌تنهایی جای تست دیتابیس Production را نمی‌گیرد.
