# Runbook انتشار Production رواج پلاس

این سند آخرین gate عملیاتی رواج پلاس است. هیچ‌کدام از مراحل زیر نباید با `prisma migrate reset` یا seed اصلی اجرا شوند.

## ۱. پیش‌شرط‌های انتشار

- commit نهایی باید روی Pull Request بررسی شده و Preview همان commit سبز باشد.
- GitHub CI باید quality، integration و E2E را برای همان SHA پاس کند.
- پیش از migration، `RAWAG_PLUS_SALES_ENABLED=false` و در صورت عدم شروع کمپین، `RAWAG_PLUS_GIFT_ENABLED=false` باقی بمانند.
- قیمت ماهانه از Plan دیتابیس می‌آید؛ هیچ مبلغ fallback در کد وجود ندارد.
- release با SHA دقیق انجام شود، نه با branch متحرک.

## ۲. Backup و migration rehearsal

قبل از دست‌زدن به Production:

```bash
yarn rawag-plus:migration-rehearsal
```

این دستور از دیتابیس مبدا backup می‌گیرد، آن را در دیتابیس موقت restore می‌کند، migrationهای فعلی را روی restore اجرا می‌کند و سپس `rawag-plus:preflight:production` را روی همان restore اجرا می‌کند. دیتابیس موقت در پایان حذف می‌شود.

در GitHub، workflow «Backup restore verification» همین مسیر را به‌صورت زمان‌بندی‌شده و دستی اجرا می‌کند.

## ۳. Release دیتابیس

workflow «Release database» را با `release_ref` برابر SHA تأییدشده اجرا کن. این workflow:

1. quality gate و build را دوباره اجرا می‌کند.
2. `prisma migrate deploy` و database doctor را اجرا می‌کند.
3. `rawag-plus:preflight:production` را اجرا می‌کند.
4. وضعیت migration را با `prisma migrate status` تأیید می‌کند.

Preflight در حالت Production موارد زیر را fail می‌کند:

- migrationهای Plus اعمال نشده باشند؛
- جدول/ستون‌های قرارداد Plus وجود نداشته باشند؛
- migration نیمه‌تمام وجود داشته باشد؛
- فروش روشن باشد ولی قیمت ماهانه معتبر نباشد؛
- currency پلن Plus غیر از IRT باشد؛
- دوره‌های active/trialing Plus برای یک Workspace با هم overlap داشته باشند؛
- کمپین هدیه روشن باشد ولی key/window معتبر نباشد.

Gift reviewهای باز به‌عنوان warning گزارش می‌شوند و باید در `/admin/rawag-plus` بررسی شوند.

## ۴. Rollout مرحله‌ای

ترتیب امن انتشار:

1. migration و application deploy در حالی که Sales و Gift خاموش‌اند.
2. اجرای smoke:
   ```bash
   SMOKE_BASE_URL=https://rawag.ir yarn postdeploy:smoke
   ```
3. بررسی `/admin/rawag-plus`: قیمت، تعداد paid/gift، دوره‌های آینده، payment failure و Gift Review.
4. تنظیم قیمت واقعی Plan در Admin؛ این تغییر Audit می‌شود.
5. اجرای دوباره:
   ```bash
   yarn rawag-plus:preflight:production
   ```
6. در صورت شروع کمپین هدیه، ابتدا متغیرهای campaign و سپس `RAWAG_PLUS_GIFT_ENABLED=true`.
7. فروش فقط بعد از تأیید قیمت و درگاه با `RAWAG_PLUS_SALES_ENABLED=true` باز شود.
8. بعد از هر تغییر flag، smoke و پنل عملیات دوباره بررسی شود.

## ۵. Smoke و مشاهده‌پذیری

Smoke عمومی علاوه بر health/pages بررسی می‌کند endpointهای مالی بدون session بسته بمانند:

- `/api/me/revenue/subscriptions` → 401
- `/api/me/revenue/entitlements` → 401
- `/api/admin/rawag-plus` → 403

در پنل Admin این شاخص‌ها را بررسی کن:

- paid/gift active subscriptions؛
- queued future periods؛
- درآمد و failure پرداخت اشتراک در ۳۰ روز؛
- Gift Reviewهای باز؛
- آخرین SubscriptionPaymentها.

## ۶. Rollback

در رخداد تجاری یا runtime:

1. فوراً `RAWAG_PLUS_SALES_ENABLED=false`.
2. اگر مشکل مربوط به هدیه است، `RAWAG_PLUS_GIFT_ENABLED=false`.
3. application را به release قبلی rollback کن.
4. migration افزایشی Plus را به‌صورت destructive down نکن؛ داده‌های Subscription، Payment و GiftGrant حفظ شوند.
5. اگر فقط quota/UX مشکل دارد، downgrade یا rollback کد نباید داده کاربر را حذف کند.
6. restore دیتابیس فقط برای خرابی واقعی داده و بعد از تصمیم incident response انجام شود، نه برای rollback معمول application.

## ۷. معیار Done برای انتشار Production

فاز ۶ می‌تواند closure فنی شاخه را ثبت کند، اما انتشار Production فقط وقتی Done است که برای SHA نهایی:

- Preview سبز باشد؛
- GitHub CI کامل سبز باشد؛
- migration rehearsal روی backup موفق باشد؛
- production preflight قبل از روشن‌شدن Sales/Gift موفق باشد؛
- smoke بعد از deploy موفق باشد.

تا عبور همهٔ موارد بالا، وضعیت صحیح «کد و release package آمادهٔ انتشار» است، نه «انتشار Production انجام‌شده».
