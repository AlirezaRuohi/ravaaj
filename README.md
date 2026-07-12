# رواج (Ravaj)

پلتفرم کشف، بازخورد و همراهی محصول‌های ایرانی — Next.js 16 + PostgreSQL + Redis.

این نسخه از حالت «دموی in-memory» به یک اپ **عملیاتی و ماندگار** تبدیل شده است: همه‌ی کنش‌های
کاربر و ادمین در PostgreSQL ذخیره می‌شوند. **درگاه پرداخت** همچنان آزمایشی است، اما OTP
از طریق SMS.ir برای موبایل و Resend برای ایمیل ارسال می‌شود:

- **OTP موبایل:** قالب SMS.ir با شناسه `115980` و پارامتر `CODE`.
- **OTP ایمیل:** ارسال از دامنه تاییدشده `rawag.ir` با Resend.
- کد OTP در Production نه در پاسخ API و نه در لاگ نمایش داده نمی‌شود.
- **پرداخت:** یک درگاه آزمایشی با دو دکمه «تایید پرداخت» و «پرداخت ناموفق» — هر دو یک رکورد
  پرداخت واقعی در دیتابیس ثبت می‌کنند.
- **سلامت سرویس:** مسیر `/api/health` اتصال PostgreSQL و Redis و آماده‌بودن تنظیمات حیاتی را
  بدون افشای مقدار متغیرها گزارش می‌کند.
- **گزارش خطا:** خطاهای مدیریت‌نشده‌ی Requestهای Next.js و شکست Cron در Webhook عملیاتی
  گزارش می‌شوند؛ مسیر و نوع Route ثبت می‌شود اما بدنه درخواست یا اطلاعات حساس ارسال نمی‌شود.
- **یادآوری لانچ:** Cron چرخه‌ی همراهی، یادآوری‌های موعدرسیده را نیز با SMS.ir ارسال می‌کند و
  Retry، شکست نهایی و تاریخ تحویل را نگه می‌دارد.
- **فهرست محصولات:** جست‌وجو، نوع، وضعیت، مرتب‌سازی و Pagination از دیتابیس اعمال می‌شوند؛
  صفحه عمومی دیگر به اولین ۲۴ محصول محدود نیست.
- **CMS صفحه اصلی:** بنر فعال با جایگاه `landing`/`home`/`hero` از ماژول بنرهای ادمین روی
  Hero صفحه اصلی اعمال می‌شود و در نبود تنظیم معتبر، طراحی پیش‌فرض حفظ خواهد شد.

---

## پیش‌نیازها
- [Node.js](https://nodejs.org) ۲۴
- [Docker Desktop](https://www.docker.com/) (برای PostgreSQL و Redis)

## راه‌اندازی (Windows / macOS / Linux)

```bash
# ۱) متغیرهای محیطی
cp .env.example .env        # روی ویندوز PowerShell: Copy-Item .env.example .env

# ۲) نصب وابستگی‌ها
yarn install --frozen-lockfile

# ۳) بالا آوردن دیتابیس‌ها روی Docker (PostgreSQL + Redis)
yarn db:up

# ۴) ساخت جدول‌ها و ریختن داده‌ی نمونه
yarn db:migrate
yarn db:seed

# ۵) اجرای برنامه
yarn dev
```

سپس [http://localhost:3005](http://localhost:3005) را باز کنید.

> پورت‌ها: PostgreSQL روی `localhost:55433` و Redis روی `localhost:6380` بالا می‌آیند. این‌ها در `docker-compose.yml`
> و `.env` قابل تغییر هستند.

## ورود

- **کاربر:** صفحه‌ی `/auth` → موبایل یا ایمیل → کد OTP ارسال‌شده → ورود → تکمیل پروفایل.
- **ادمین:** صفحه‌ی `/admin/login` با ایمیل و رمز عبور. مقدار پیش‌فرض seed:
  - ایمیل: `admin@ravaj.local`
  - رمز: `Admin@12345`
  - (در `.env` با `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` قابل تغییر است.)
  - چند ادمین نمونه‌ی دیگر هم با همین رمز seed می‌شوند (مثلاً `finance@ravaj.local`).

`/admin` و `/me` با گارد محافظت می‌شوند؛ بدون ورود به صفحه‌ی ورود مربوطه ریدایرکت می‌شوید.

## تست سریعِ «همه‌چیز ذخیره می‌شود»
1. با OTP موبایل یا ایمیل وارد شو و پروفایل را کامل کن → کاربر در جدول `users` می‌ماند.
2. از `/me?view=product-submit` یک محصول ثبت کن → در `/admin/products` دیده می‌شود.
3. در `/admin` با اکانت ادمین وارد شو و وضعیت همان محصول را تغییر بده → در `/admin/audit`
   لاگ می‌خورد و بعد از ری‌استارت سرور هم باقی می‌ماند.
4. سبد خرید → `/payment` → «ادامه به درگاه آزمایشی» → یکی از دو دکمه → رکورد در
   `/admin/payments`.

---

## معماری

- **PostgreSQL (Prisma):** موجودیت‌های اصلیِ سایت عمومی (کاربر، سازنده، محصول، نیاز، کمپین،
  پرداخت، کامنت/گفت‌وگو، واکنش) جدول‌های نرمال هستند. اسکیمای کامل در `prisma/schema.prisma`.
- **`admin_records` (JSONB):** موجودیت‌های عملیاتی پنل ادمین (تسویه، Refund، صف‌ها، Evidence و …)
  به‌صورت عمومی ذخیره می‌شوند تا همه‌ی ادیت‌های ادمین ماندگار باشند. لایه‌ی دسترسی: `lib/admin/store.ts`.
- **Redis (ioredis):** کدهای OTP و session های کاربر/ادمین. کلاینت: `lib/redis.ts`.
- **Auth:** OTP کاربر در `lib/auth/otp.ts`، session در `lib/auth/session.ts`، ورود ادمین در
  `lib/auth/admin-auth.ts`. گاردها در `proxy.ts` (در Next 16 جایگزین `middleware.ts`) + بررسی
  نهایی در `app/admin/layout.tsx`.
- **ایده = نیاز:** ایده و نیاز یک موجودیت‌اند («کاش یکی می‌ساخت»)؛ هر دو فرم در جدول `needs`
  ذخیره می‌شوند و `/admin/ideas` به `/admin/needs` ریدایرکت می‌شود.

## اسکریپت‌ها
| دستور | کار |
| --- | --- |
| `yarn dev` | اجرای توسعه |
| `yarn build` / `yarn start` | بیلد و اجرای پروداکشن (بدون تغییر دیتابیس) |
| `yarn release` | اجرای Migration و اطمینان از وجود ادمین؛ در مرحله Release اجرا شود |
| `yarn typecheck` | بررسی تایپ‌ها (`tsc --noEmit`) |
| `yarn test` | تست‌های Campaign و Payment |
| `yarn db:up` / `yarn db:down` | روشن/خاموش کردن کانتینرهای دیتابیس |
| `yarn db:migrate` | ساخت migration توسعه |
| `yarn db:deploy` | اعمال migration های آماده در Production |
| `yarn db:seed` | ریختن داده‌ی نمونه |
| `yarn db:studio` | Prisma Studio (مرور دیتابیس) |

## مسیر تا پروداکشن واقعی (باقی‌مانده)
- اتصال درگاه پرداخت واقعی و تطبیق دوباره متن قوانین مالی پیش از فعال‌سازی دریافت وجه.

## انتشار روی Vercel

متغیرهای `DATABASE_URL`، `DIRECT_URL`، `REDIS_URL`، `SESSION_SECRET`، `NEXT_PUBLIC_SITE_URL`،
`SMS_IR_API_KEY` و برای ورود ایمیلی `RESEND_API_KEY` را در Vercel تنظیم کنید. مقدار
`NEXT_PUBLIC_SITE_URL` باید `https://rawag.ir` باشد. Migration دیگر هنگام Build اجرا نمی‌شود؛
پیش از انتشار نسخه دارای Migration، `yarn release` را با متغیرهای Production در یک Job امن اجرا کنید.
پیش از انتشار، `SESSION_SECRET` و رمز ادمین را عوض کنید، ایمیل واقعی ادمین‌ها را ثبت کنید و پس از
آزمایش ارسال ایمیل، `ADMIN_REQUIRE_MFA=true` و `NODE_ENV=production` باشد.

`yarn release` دیگر رمز یا نقش ادمین موجود را بازنشانی نمی‌کند. برای چرخش اضطراری رمز، فقط در
یک اجرای کنترل‌شده `ADMIN_ROTATE_PASSWORD=true` قرار دهید و بلافاصله آن را غیرفعال کنید.

برای اجرای Cron، متغیر `CRON_SECRET` را در Vercel ثبت و مسیر
`/api/cron/campaign-lifecycle` را زمان‌بندی کنید. شماره خط SMS.ir با `SMS_IR_LINE_NUMBER` تنظیم
می‌شود. در صورت داشتن سامانه هشدار، آدرس Webhook را در `OPS_ALERT_WEBHOOK_URL` قرار دهید تا
شکست Cron علاوه بر ثبت در دیتابیس، فوراً گزارش شود. پس از استقرار نیز `/api/health` باید پاسخ
`status: ready` بدهد.

ارسال یادآوری‌ها به‌صورت Claim‌شده و هم‌زمان انجام می‌شود تا اجرای موازی Cron پیام تکراری نسازد.
مقادیر پیش‌فرض `LAUNCH_REMINDER_BATCH_SIZE=20` و `LAUNCH_REMINDER_CONCURRENCY=5` برای محدودیت
زمانی Vercel محافظه‌کارانه‌اند و در صورت نیاز قابل تنظیم هستند.
