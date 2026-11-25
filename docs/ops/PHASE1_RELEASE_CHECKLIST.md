# انتشار مرحلهٔ اول رواج

## گیت دیتابیس خدمات

فرمان زیر از متغیر runtime یعنی `DATABASE_URL` استفاده می‌کند. فقط SELECT اجرا می‌کند و اگر هر دو migration خدمات و RLS ثبت نشده باشند یا جدول‌ها، RLS و قید تداخل حاضر نباشند، با خروجی ناموفق پایان می‌یابد.

```sh
node scripts/check-service-consultation-schema.mjs
```

در Railway این فرمان pre-deploy است. در مسیرهای موجود انتشار دیتابیس، پس از گام migration تأییدشده اجرا می‌شود. پیش از اجرای migration تولید، نسخهٔ دقیق، مقصد، پشتیبانِ بازیابی‌شده در محیط ایزوله و تأیید صاحب پروژه باید مشخص باشند. در صورت شکست گیت Railway، نسخهٔ فعلی را سرو کنید و گیت را بعد از آماده شدن schema تکرار کنید.

## مالک نگهداری روزانه

در هر محیط فقط یک scheduler را به origin همان محیط متصل کنید. برای Railway، کار زمان‌بندی‌شدهٔ مجزا باید یک بار فرمان زیر را اجرا کند و سپس خارج شود. همان secret تعریف‌شده برای handler را به عنوان متغیر محرمانه قرار دهید. اگر این مقصد از Vercel Cron فراخوانی می‌شود، scheduler دوم فعال نکنید.

```sh
node scripts/run-daily-maintenance-job.mjs
```

`RAVAAJ_CRON_ORIGIN` آدرس HTTPS مستقیم محیط است و `CRON_SECRET` کلید همان محیط است. origin باید بدون مسیر و redirect باشد. تناوب پیشنهادی هماهنگ با تنظیم فعلی، روزانه ساعت `02:23 UTC` است. پاسخ 202، کار ناقص و پایان بودجه باید در لاگ scheduler دیده شوند. برای تأیید بازیابی، وضعیت checkpoint و آخرین اجرای سالم را در دو چرخهٔ متوالی مشاهده کنید. فراخوانی endpoint کارهای واقعی انجام می‌دهد و برای آزمون از staging استفاده کنید.

## پشتیبان خصوصی

فرمان زیر فقط metadata اشیای موجود در prefix پشتیبان را با rclone می‌خواند.

```sh
node scripts/backup/check-backblaze-b2-freshness.mjs
```

`BACKBLAZE_B2_BUCKET`، `BACKBLAZE_B2_READ_KEY_ID` و `BACKBLAZE_B2_READ_APPLICATION_KEY` را با دسترسی فقط‌خواندنی به همان bucket/prefix تنظیم کنید. `BACKUP_MAX_AGE_HOURS` پیش‌فرض ۳۶ است. نتیجهٔ تازه بودن شیء رمز‌شده فقط از metadata به دست می‌آید. معیار آمادگی انتشار شامل بازیابی همان شیء در مقصد ایزوله و تأیید checksum و صحت schema نیز هست. جریان upload و شرط‌های opt-in موجود را حفظ کنید.

## کیفیت انتشار

گیت‌های lint، typecheck و unit در build Railway هم اجرا می‌شوند. گیت‌های integration و Playwright با fixture آزمایشی در GitHub Actions اجرا می‌شوند. اگر job بدون runner بماند، وضعیت build بالا نمی‌تواند اجرای آن را تأیید کند.
