# فاز ۶ سیستم مقالات رواج — راهنمای Go / No-Go

## دامنه و ترتیب انتشار
این فاز آخرین مرحله از برنامه ۰ تا ۶ است. فاز ۶ قابلیت جدیدی به محصول نمی‌افزاید و هدف آن تأیید یکپارچگی، امنیت، داده و انتشار امن سامانه مقالات است.

توالی وابستگی‌های GitHub: PR #208 (فاز ۰) ← #210 (فاز ۱) ← #211 (فاز ۲) ← #213 (فاز ۳) ← #214 (فاز ۴) ← #215 (فاز ۵) ← PR فاز ۶.
تا زمانی که CI همه شاخه‌ها، Preview دقیق Commit نهایی، آزمون واقعی ادمین با دیتابیس جدا و نسخه پشتیبان بازگردانی‌شده تأیید نشده باشد، هیچ PR نباید به شکل مستقل در Production ادغام شود.

## آزمون‌های خودکار
- **CI دیتابیس ایزوله**: نصب و اجرای Migrationها روی PostgreSQL 16 واقعی، تست create/edit/version, review/approve/schedule/publish/pause, archive/restore, redirection و analytics.
- **Preflight خواندنی**: `yarn blog:release:preflight` وجود و موفقیت سه Migration، RLS پنج جدول، تکراری نبودن slug، نسخه داشتن مقالات و نداشتن مجوز مستقیم anon/authenticated را بررسی می‌کند. این دستور هیچ جدولی تغییر نمی‌دهد.
- **Playwright**: `yarn test:blog-e2e` بارگذاری مقاله فارسی و RTL، canonical، RSS، موبایل و محرمانگی APIهای مدیریت بدون نشست را با سرور و دیتابیس ایزوله بررسی می‌کند.
- **تست رگرسیون**: اصلاحات جدیدتر فاز ۴ درباره شمارش نکردن Playwright و محدودشدن مدت مطالعه به زمان واقعی در بستهٔ نهایی قرار دارند.

## دروازه الزامی پیش از Production
۱. آخرین Commit فاز ۶، GitHub CI، و Vercel Preview **همگی با همان SHA** و وضعیت SUCCESS/READY باشند. هر Build شکست‌خورده ابتدا با لاگ ریشه‌یابی و اصلاح شود؛ هم‌زمان دیپلوی جدید نسازید.

۲. مقصد Production و نام پروژه Vercel `rawag` در تیم `alirezas-projects-891f95ca`، شاخهٔ `master` و دیتابیس Production را پیش از هر دستور تغییر‌دهنده دو بار کنترل کنید. دیتابیس `ravaaj-seo-preview` **دیتابیس Production نیست**.

۳. Backup معتبر Production را با `pg_dump --format=custom` در محل **امن و پایدار** نگه دارید. دستور فعلی `yarn db:backup:verify --migrate` برای آزمون restore یک DB موقت می‌سازد، اما فایل dump موقت خود را در پایان حذف می‌کند؛ بنابراین **جانشین نگهداری یک Snapshot/Backup واقعی نیست**. آزمون restore و اجرای Migration را روی دیتابیس مستقل انجام دهید؛ شمارش داده‌ها و وضعیت فرآیند را ثبت کنید. از اطلاعات حساس در گزارش عمومی استفاده نکنید.

۴. در یک محیط دارای DATABASE_URL آزمایشیِ مستقل، بعد از Migration: با نشست مدیر واقعی، مقاله جدید فارسی بسازید، ذخیره و بازگشایی کنید، ویرایش RTL/LTR، paste، جدول، تصویر و ALT را تست کنید؛ review، تأیید، انتشار با زمان آینده و باز شدن آن در موعد، توقف، نسخه‌ها، بایگانی و بازیابی را بررسی کنید؛ گزارش ۲۴ساعت/۷روز/۳۰روز، RSS، sitemap، SEO و عدم نمایش پیش‌نویس را بررسی کنید. آزمون موبایل و دسکتاپ و دسترسی نقش فاقد مجوز را ثبت کنید.

۵. `yarn blog:release:preflight:production` **فقط بررسی خواندنی** می‌کند. علاوه بر تنظیم DATABASE_URL/DIRECT_URL توسط محیط اجرا، به مستندات خارجی Backup و Restore و تأیید دستی اپراتور نیاز دارد: `BLOG_CMS_BACKUP_VERIFIED_AT`، `BLOG_CMS_RESTORE_VERIFIED_AT`، `BLOG_CMS_BACKUP_REFERENCE`، `BLOG_CMS_RESTORE_REFERENCE`، `BLOG_CMS_RELEASE_COMMIT` (SHA چهل‌حرفی) و `BLOG_CMS_RELEASE_APPROVAL=GO:EDITORIAL-CMS`. وجود این متغیرها **صحت Backup یا مجوز انتشار را اثبات نمی‌کند**؛ شواهد باید توسط اپراتور بازبینی شوند. از ذخیره credential یا جزئیات خصوصی در GitHub خودداری کنید.

۶. فقط پس از ثبت Go و Backup و اجرای آزمایشی Migration، Migration روی Production با ابزار رسمی `prisma migrate deploy` انجام شود و وضعیت دیتابیس قبل و بعد مقایسه گردد. سپس نسخهٔ Production مربوط به SHA تست‌شده منتشر، smoke HTTP و کنترل خطاهای Runtime انجام شود. تست مقاله جدید را در Production فقط با محتوای آزمایشی مجاز و قابل پاکسازی اجرا کنید.

## برنامه بازگشت (Rollback)
- در صورت Build یا Runtime خراب: Vercel را به آخرین Deployment سالم برگردانید. توجه: rollback کد، Migration دیتابیس را باز نمی‌گرداند.
- Migrationهای فعلی افزایشی‌اند؛ بعد از Rollback کد، جدول‌های افزوده‌شده را **خودکار drop نکنید**. ارزیابی سازگاری نسخهٔ پیشین ضروری است.
- در صورت خرابی داده: انتشار و نوشتن داده‌های جدید را متوقف کنید؛ تنها بعد از تأیید زمان/دامنه آسیب، بازگردانی از Backup تست‌شده توسط اپراتور مجاز است. بازیابی Backup ممکن است داده‌های ثبت‌شده بعد از لحظه Backup را حذف کند؛ برنامهٔ حفاظت از این داده‌ها لازم است.
- هر نتیجهٔ UNKNOWN، فقدان Backup یا دسترسی ادمین، اختلاف schema، CI ناقص یا Preview خطادار = **NO-GO**. هیچ Migration/ادغام به Production انجام نشود.

## وضعیت شواهد
- این runbook و تست‌های فاز ۶ مرحلهٔ مهندسی را آماده می‌کنند.
- بدون تأیید مستقل Backup/Restore و آزمایش authenticated با دیتابیس مستقل، وضعیت عملیاتی **NO-GO** باقی می‌ماند؛ READY بودن Preview کافی نیست.

## آزمون پذیرش ادمین با نشست واقعی (تکمیل گیت CI)
- تست `tests/blog/editorial-cms-authenticated-acceptance.spec.ts` صرفاً وقتی `CI=true`، `RUN_DB_INTEGRATION_TESTS=1` و `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3005` باشد اجرا می‌شود؛ با fixtureهای موقت PostgreSQL و Redis.
- در حین تست، دو حساب تصادفی فقط در دیتابیس CI ساخته می‌شود: مدیر مجاز و مدیر محدود. رمز عبور تصادفی فقط در حافظه آزمون نگهداری می‌شود؛ هیچ نام کاربری/رمز Production در تست قرار ندارد.
- ورود از endpoint واقعی و کوکی واقعی ادمین، نمایش پنل مدیریت، API ایجاد پیش‌نویس، تغییر متن، گردش‌کار بررسی/تأیید/انتشار، RSS، سئو، آمار، بایگانی، تاریخچه و منع دسترسی نقش نامجاز بررسی می‌شوند.
- این تست مستقل از شبیه‌سازی API و فراتر از تست‌های قرارداد قبلی است، اما هنوز **آزمون اپراتور در محیط Preview متصل به دیتابیس Migrationشده، بازگردانی Backup، یا GO برای Production نیست**.


## مرحله ایزوله‌سازی Preview — ۷ نوامبر ۲۰۲۶
- دیتابیس جدید `ravaaj-blog-cms-isolated-staging` جدا از `ravaaj-seo-preview` در Prisma ساخته شد و دو متغیر محرمانهٔ `DATABASE_URL` و `DIRECT_URL` فقط روی Preview شاخهٔ `feat/blog-cms-phase6-release-gates` جایگزین شدند.
- `BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP` فقط روی همین Preview فعال است؛ `scripts/vercel-build.mjs` بعد از **موفقیت کامل کامپایل/تست**، شرط `VERCEL_ENV=preview` و نام دقیق شاخه و خالی‌بودن `public` را بررسی می‌کند. تنها در این حالت `prisma migrate deploy`، `prisma migrate status` و preflight خواندنی مقالات اجرا می‌شوند.
- پس از موفقیت اولین Deployment و صحت Migration باید **متغیر یک‌بارهٔ Bootstrap حذف شود**؛ در Deployهای بعدی با پایگاه دادهٔ دارای جدول، این روش یک‌باره عمدی است و نباید تکرار شود.
- تا زمانی که خروجی Migrationها، وضعیت نهایی Vercel و تست HTTP واقعی Preview تأیید نشده باشد، Production **NO-GO** است.


### بازیابی Migration وابسته به داده در دیتابیس ایزوله
- اجرای آزمایشی `prisma migrate deploy` روی دیتابیس کاملاً جدید در تاریخ ۷ نوامبر پس از Migrationهای اولیه به `20261023170000_rename_ferjad_creator_slug` رسید؛ این Migration نامک یک فضای کاری واقعی، با شناسه ثابت و اختصاصی رواج را تغییر می‌دهد، و روی دیتابیس بدون کاربر `P3018/P0001` می‌دهد.
- فایل تاریخی این Migration تغییر نکرد. در اجرای بعدی **فقط در Preview** و با فعال‌سازی صریح recovery، ابتدا در زمان Build بررسی می‌شود که آخرین Migration شکست‌خورده دقیقاً همین نام باشد و تعداد کاربران، مدیران، فضاهای کاری، محصولات و جدول مقالات صفر باشد. فقط آن‌وقت `prisma migrate resolve --applied 20261023170000_rename_ferjad_creator_slug` اجرا شده و سایر Migrationها با `prisma migrate deploy` ادامه می‌یابند.
- این ثبت `resolve --applied` **تنها برای دیتابیس تستی فاقد محتوای واقعی** مجاز است؛ هرگز به‌عنوان روش اصلاح Migration شکست‌خوردهٔ Production استفاده نشود. در Production مسیر معتبر Backup/Restore و رفع علت واقعی ضروری است.
