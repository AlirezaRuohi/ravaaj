# گزارش اصلاحات امنیتی، مالی و پایداری رواج

تاریخ: 2026-07-13

این نسخه بر پایه پروژه اصلی و اصلاحات قبلی Build/RTL ساخته شده است. هدف این مرحله بستن نقص‌های بحرانی و جدی ممیزی، تثبیت چرخه مالی و سفارش، و افزودن گاردهای دیتابیس و تست‌های رگرسیون بوده است.

## نتیجه اجرایی

تمام نقص‌های **بحرانی** و **جدی** گزارش ممیزی اصلاح شده‌اند. مشکلات متوسطی که مستقیماً روی امنیت، صحت داده، پرداخت، Cron، کارایی API یا پایداری اثر داشتند نیز اصلاح شده‌اند. سه مورد معماری بلندمدت ــ نرمال‌سازی کامل تمام `AdminRecord`ها، شکستن همه فایل‌های UI چند هزارخطی و جایگزینی Cron با صف خارجی ــ به‌صورت ایمن مهار شده‌اند، اما بازنویسی کامل آن‌ها عمداً در یک Patch انجام نشده؛ چون بدون تست مرورگر و برنامه مهاجرت داده می‌تواند Regression یا از دست‌رفتن داده ایجاد کند.

## اصلاحات بحرانی

### C-01 — RBAC ادمین Fail-open

وضعیت: **اصلاح شد**

- موجودیت یا عملیات ناشناخته اکنون به‌صورت پیش‌فرض رد می‌شود.
- آرایه مجوز خالی دیگر دسترسی ایجاد نمی‌کند.
- فقط موجودیت‌های Generic دارای Allowlist صریح قابل تغییرند.
- عملیات حساس Generic مجوز دقیق خود را می‌خواهند.
- موجودیت‌های داخلی و مالی از مسیر عمومی Generic خارج شده‌اند.
- بررسی مجوز در زمان اجرای Approval نیز دوباره انجام می‌شود.
- تست رگرسیون برای موجودیت ناشناخته، مجوز خالی و عملیات حساس اضافه شد.

فایل‌های اصلی:

- `lib/auth/admin-rbac.ts`
- `app/api/admin/[[...route]]/route.ts`
- `lib/admin/store.ts`
- `lib/auth/admin-rbac.test.ts`

### C-02 — دورزدن مجوز Refund/Settlement در توقف همراهی

وضعیت: **اصلاح شد**

- تصمیم `approve` فقط با یکی از `refund_all` یا `settle_collected` پذیرفته می‌شود.
- مقدار `review` برای تأیید نهایی خطای 400 می‌دهد.
- مجوزهای `payments.refund` و `settlements.pay` هم هنگام ساخت درخواست و هم در Executor بررسی می‌شوند.
- شاخه ناشناخته دیگر به Settlement سقوط نمی‌کند و صریحاً خطا می‌دهد.

فایل‌های اصلی:

- `lib/admin/campaign-stop-policy.ts`
- `app/api/campaign-stop-requests/[id]/review/route.ts`
- `lib/admin/campaign-sensitive-actions.ts`
- `lib/admin/campaign-stop-policy.test.ts`

## اصلاحات جدی

### H-01 — Race Condition در Approval، توقف و تسویه

وضعیت: **اصلاح شد**

- Advisory Lock بر اساس Target اضافه شد.
- تغییر وضعیت با Compare-and-Set انجام می‌شود.
- Retry دقیق با Fingerprint یکسان به یک Approval واحد Collapse می‌شود.
- Approvalهای متفاوت برای یک هدف هم‌زمان اجرا نمی‌شوند.
- Approvalهای خواهر پس از اجرای موفق Expire می‌شوند.
- اجرای stale به وضعیت قابل بررسی منتقل می‌شود.
- Audit و تغییر مالی در یک تراکنش ثبت می‌شوند.
- تراکنش‌های lock-based عمداً `READ COMMITTED` شده‌اند تا پس از انتظار روی Lock آخرین داده Commit‌شده دیده شود؛ `SERIALIZABLE` در این الگو می‌توانست Snapshot قدیمی نگه دارد و زنجیره Audit را Fork کند.

### H-02 — نبود State Machine سفارش

وضعیت: **اصلاح شد**

- Transitionهای مجاز بر اساس نوع هدیه تعریف شدند.
- وضعیت‌های نهایی قابل احیا نیستند.
- سفارش بدون پرداخت موفق قابل ارسال/تحویل نیست.
- Tracking Code برای ارسال فیزیکی اجباری است.
- ظرفیت هدیه از منبع حقیقت بازسازی می‌شود و افزایش کور حذف شد.
- Update سفارش با CAS و Lock مالی انجام می‌شود.

### H-03 و H-04 — Merge حساب

وضعیت: **اصلاح شد**

- Reactionهای تکراری قبل از انتقال Deduplicate می‌شوند.
- دسترسی‌های Allowlist درگاه پرداخت منتقل و Deduplicate می‌شوند.
- Merge با Advisory Lock از اجرای هم‌زمان محافظت می‌شود.
- تست Integration برای Reaction و Gateway Access اضافه شد.

### H-05 و M-09 — Cursorهای ناسازگار

وضعیت: **اصلاح شد**

- Cursor استاندارد `createdAt/endAt + id` اضافه شد.
- ترتیب Query و Cursor در اعلان پایان نزدیک، حامیان، گفتگوها، سفارش‌ها و پاسخ‌ها هماهنگ شد.
- Cursor نامعتبر به‌جای تغییر خاموش Pagination رد می‌شود.

### H-06 و H-07 — Refund و Reconciliation ناقص

وضعیت: **اصلاح شد**

- Refund تکی و گروهی از سرویس مشترک استفاده می‌کنند.
- Interaction ایجادشده توسط پرداخت، فقط وقتی پرداخت موفق دیگری باقی نمانده باشد حذف می‌شود.
- مبلغ، تعداد حامی، Fee، Net، Refunded Amount، Fund Status، Settlement و ظرفیت هدیه بازسازی می‌شوند.
- Lock order مالی یکسان شده است.
- Cron روزانه از Reconciliation کامل استفاده می‌کند.

### H-08 و H-11 — درخواست توقف

وضعیت: **اصلاح شد**

- وضعیت قبلی Lifecycle و Payment هنگام ایجاد درخواست ذخیره می‌شود.
- Reject دقیقاً همان وضعیت قبلی را Restore می‌کند.
- Unique Partial Index فقط یک Stop Request در وضعیت Pending را اجازه می‌دهد.
- ایجاد و بررسی درخواست با Advisory Lock و CAS انجام می‌شود.

### H-09 — تناقض Environment، Readiness و Cron

وضعیت: **اصلاح شد**

- `CRON_SECRET` در Production اجباری است.
- Resend فقط وقتی Feature Flag ایمیل فعال باشد اجباری است.
- ورود ایمیلی در نبود Resend در UI مخفی می‌شود و ورود SMS فعال می‌ماند.
- Contact/Newsletter نیز Feature Flag مستقل دارند.
- Readiness همان قرارداد Validator را استفاده می‌کند.
- Cron checkpoint و سلامت اجرای اخیر بررسی می‌شود.

Feature Flagها:

- `EMAIL_LOGIN_ENABLED`
- `CONTACT_EMAIL_ENABLED`
- `NEWSLETTER_EMAIL_ENABLED`

### H-10 — Idempotency پرداخت آزمایشی

وضعیت: **اصلاح شد**

- هر تصمیم جدید کاربر Key تازه می‌گیرد.
- فقط Retry شبکه‌ای همان Attempt از Key قبلی استفاده می‌کند.
- سرور Fingerprint درخواست را با رکورد قبلی تطبیق می‌دهد.
- Key استفاده‌شده برای Payload متفاوت خطای 409 می‌دهد.
- وضعیت همراهی/نیاز/هدیه پس از گرفتن Lock دوباره خوانده می‌شود.
- پرداخت بعد از پایان همراهی یا تغییر هدیه نمی‌تواند از Check اولیه عبور کند.

## اصلاحات مالی تکمیلی

### ثبت دستی پرداخت واقعی

- هر پرداخت باید دقیقاً یک هدف داشته باشد.
- Reference بانکی به شکل Canonical نرمال و Hash می‌شود.
- Advisory Lock و Unique Expression Index جلوی ثبت دوباره Reference را می‌گیرند.
- Retry همان درخواست Idempotent است؛ Reference یکسان با مبلغ/کاربر متفاوت Conflict می‌دهد.
- وضعیت هدف داخل تراکنش دوباره بررسی می‌شود.
- Payment، Interaction، Reconciliation و Audit در یک تراکنش ثبت می‌شوند.
- Notification خارج از تراکنش و به‌صورت best-effort ارسال می‌شود.

### ثبت Refund واقعی

- Reference Refund برای Retry بررسی می‌شود.
- Refund یکسان Idempotent و Reference متفاوت Conflict است.
- Refund، Reconciliation و Audit اتمیک هستند.
- Notification نمی‌تواند عملیات مالی Commit‌شده را شکست‌خورده نمایش دهد.

## اصلاحات متوسط

| شناسه | وضعیت | اقدام |
|---|---|---|
| M-01 | اصلاح شد | Soft delete همراهی از `archived` استفاده می‌کند. |
| M-02 | مهار شد | عملیات Generic پرخطر بسته شد، Approval shape و مالی Constraint دارد؛ نرمال‌سازی کامل long-tail نیازمند پروژه مهاجرت جداست. |
| M-03 | اصلاح عملی | State Machine مرکزی و Check Constraint برای وضعیت‌های اصلی اضافه شد. |
| M-04 | اصلاح شد | هر Payment دقیقاً یک Campaign یا Need دارد؛ Constraint به‌صورت `NOT VALID` برای مهاجرت امن اضافه شد. |
| M-05 | اصلاح شد | Reaction دیگر Nullable نیست و حذف User به‌صورت Cascade انجام می‌شود. |
| M-06 | اصلاح شد | TTL پیش‌فرض OTP به 300 ثانیه افزایش یافت. |
| M-07 | اصلاح شد | Settlement نهایی بدون Reference و `settledAt` رد می‌شود. |
| M-08 | اصلاح شد | Payment ناموفق دیگر CampaignOrder ایجاد نمی‌کند. |
| M-10 | اصلاح عملی | لیست‌های ادمین Query و Pagination سمت DB دارند و Hydration قدیمی سقف دارد. |
| M-11 | کاهش ریسک | Helper مشترک تصمیم ادمین استخراج شد؛ شکستن کامل همه فایل‌های UI به تست بصری مستقل نیاز دارد. |
| M-12 | کاهش ریسک | Worker batch، checkpoint، deadline و Reconciliation مشترک دارد؛ صف خارجی هنوز اضافه نشده است. |
| M-13 | اصلاح شد | CSP برای Script از Nonce استفاده می‌کند؛ `unsafe-inline` فقط برای Style باقی مانده است. |
| M-14 | اصلاح شد | تست‌های RBAC، State Machine، Cursor، Approval، Merge و Idempotency اضافه شدند. |
| M-15 | اصلاح شد | `tsconfig.tests.json` و Typecheck تست‌ها به Pipeline اضافه شد. |
| M-16 | اصلاح شد | Session lookup در محدوده Request memoize می‌شود. |
| M-17 | اصلاح شد | URLهای `example.com` و Fallback نمایشی از Dataset محصول حذف شدند. |
| M-18 | اصلاح شد | گزارش خطای رسانه Dedupe زمانی Redis دارد. |

## Migration دیتابیس

Migration جدید:

`prisma/migrations/20260713213000_close_campaign_financial_and_state_invariants/migration.sql`

موارد اصلی:

- Snapshot وضعیت قبل از Stop Request
- Unique Pending Stop Request
- Reaction non-null + Cascade
- Payment target exact-one و FKهای Restrict
- Check Constraint وضعیت‌های Campaign/Order/Settlement/Stop
- Reference اجباری برای Settlement نهایی
- Shape Constraint برای Approvalها
- Unique Fingerprint برای Approvalهای زنده
- Unique Fingerprint برای پرداخت واقعی ثبت‌شده با Reference خارجی
- Cleanup کنترل‌شده داده‌های تکراری قدیمی قبل از ساخت Index

Constraintهای حساس ابتدا `NOT VALID` هستند؛ یعنی Writeهای جدید را فوراً محافظت می‌کنند ولی Deployment را به‌خاطر داده قدیمی متوقف نمی‌کنند. بعد از پاک‌سازی خروجی Preflight باید فایل Validate اجرا شود.

## ترتیب امن استقرار

1. از دیتابیس Production بکاپ قابل Restore بگیر.
2. فایل `docs/ops/predeploy-audit.sql` را اجرا کن و موارد غیرصفر را بررسی/اصلاح کن.
3. Environment Variableهای Production، خصوصاً `CRON_SECRET`، را تنظیم کن.
4. در CI یا سیستم دارای اینترنت `yarn install --frozen-lockfile` و سپس `yarn ci:quality` را اجرا کن.
5. Migration را با `yarn db:deploy` یا `prisma migrate deploy` اجرا کن.
6. نسخه جدید را Deploy کن و `/api/health/ready` را بررسی کن.
7. پس از پاک‌بودن داده قدیمی، `docs/ops/postdeploy-validate-constraints.sql` را در Maintenance Window اجرا کن.
8. Cron روزانه، پرداخت Demo موفق/ناموفق، Stop Request، Refund و Settlement را Smoke Test کن.

## اعتبارسنجی انجام‌شده در محیط اصلاح

- Parse استاتیک فایل‌های تغییرکرده: بدون خطای Syntax
- بررسی Importهای داخلی: بدون مسیر شکسته
- `git diff --check`: بدون Whitespace Error
- Syntax اسکریپت‌های Build: بدون خطا
- 23 تست خالص State/Policy/Cursor/RBAC/Idempotency: همگی موفق
- Validator محیط با تنظیم معتبر: موفق با Warningهای مورد انتظار برای Email غیرفعال
- Validator بدون `CRON_SECRET`: شکست صحیح با Exit Code 1

### محدودیت محیط

نصب کامل وابستگی‌ها و اجرای `next build`، ESLint، Prisma Client، تست‌های Integration و Playwright در این محیط ممکن نشد، چون DNS رجیستری Yarn با خطای `EAI_AGAIN registry.yarnpkg.com` در دسترس نبود و پروژه `node_modules` نداشت. بنابراین اجرای کامل CI قبل از Production همچنان الزامی است.

## بدهی معماری باقی‌مانده

این سه مورد باگ باز امنیتی/مالی نیستند، اما پروژه‌های Refactor مستقل‌اند:

1. انتقال تمام موجودیت‌های long-tail از `AdminRecord` به جدول‌های نرمال‌شده با Migration داده.
2. شکستن کامل فایل‌های UI چند هزارخطی همراه با Visual Regression Test.
3. انتقال Cron سنگین به Queue/Worker خارجی با Retry، Dead-letter و Metric backlog.

تا زمان اجرای آن‌ها، Allowlist/Constraint، Pagination/Cap و Worker checkpoint ریسک عملیاتی را کنترل می‌کنند.
