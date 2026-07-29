# راه‌اندازی و عملیات آپلود رسانه رواج

این Runbook مرجع Production برای Storeها، OIDC، Worker، Sweep، محدودیت‌ها،
Moderation، بازیابی و Incident است. دیتابیس منبع اصلی حقیقت است؛ Redis فقط
برای Lock، Rate Limit و Cache استفاده می‌شود.

## ۱. ترتیب Release بدون ناسازگاری Schema

1. Commit یا Tag موردنظر را مشخص کنید.
2. Workflow دستی `.github/workflows/release-database.yml` را اجرا کنید.
3. Job اول تمام Quality Gateها و Build برنامه را کامل می‌کند.
4. GitHub Environment با نام `production-database` باید Required Reviewer
   داشته باشد. Migration فقط پس از تأیید Reviewer اجرا می‌شود.
5. Job دوم `prisma migrate deploy` و سپس `database-doctor` را اجرا می‌کند.
6. فقط بعد از موفقیت Release دیتابیس، همان Commit را در Vercel Promote کنید.

`vercel-build` هیچ Migration، `db push`، Seed یا Database Doctor اجرا نمی‌کند.
در صورت شکست Build، Schema دیتابیس تغییر نکرده است.

## ۲. ساخت دو Blob Store

### Public Store

برای خروجی‌های نهایی عمومی یک Store جدا بسازید. یکی از این دو اتصال کافی است:

- OIDC: `BLOB_PUBLIC_STORE_ID`
- Legacy: `BLOB_PUBLIC_READ_WRITE_TOKEN`؛
  `BLOB_READ_WRITE_TOKEN` فقط fallback قدیمی است.

### Private Store

برای `uploads/media/incoming/` و Evidence یک Store خصوصی مستقل بسازید. اتصال
پیشنهادی OIDC است:

- `BLOB_PRIVATE_STORE_ID`
- `BLOB_PRIVATE_WEBHOOK_PUBLIC_KEY`

در اتصال OIDC، `BLOB_PRIVATE_READ_WRITE_TOKEN` باید خالی بماند. این Token فقط
برای Store قدیمی است. Readiness چهار وضعیت مستقل برمی‌گرداند:

- `publicBlob`
- `privateBlob`
- `privateBlobSigning`
- `incomingSweep`

تست Signing فقط Signed Token کوتاه‌عمر صادر می‌کند و فایل دائمی ایجاد نمی‌کند.

## ۳. متغیرهای ضروری

```dotenv
MEDIA_STORAGE_PROVIDER=vercel-blob
MEDIA_UPLOADS_ENABLED=true
MEDIA_IMAGE_UPLOADS_ENABLED=true
MEDIA_VIDEO_UPLOADS_ENABLED=false
MEDIA_VIDEO_WORKER_ENABLED=false
MEDIA_INCOMING_MAX_AGE_MINUTES=120
CRON_SECRET=<long-random-secret>
HEALTHCHECK_SECRET=<different-long-random-secret>
```

مقادیر کامل سقف‌ها در `.env.example` آمده‌اند. PDF و GIF با Environment یا
تنظیم دیتابیس قابل فعال‌شدن نیستند؛ فعال‌سازی آن‌ها به Pipelineهای بند ۱۲
نیاز دارد.

## ۴. Worker پردازش

Worker باید خارج از Vercel Function اجرا شود. تصویر و ویدیو روی دیسک موقت
Stream می‌شوند و فایل کامل ورودی داخل RAM قرار نمی‌گیرد.

```bash
docker build -f Dockerfile.media-worker -t rawag-media-worker .
docker run --rm \
  --env-file .env.production \
  --memory=2g --cpus=2 \
  rawag-media-worker
```

حدود پیشنهادی شروع:

- `MEDIA_WORKER_CONCURRENCY=2`؛ حداکثر نرم‌افزاری ۴ است.
- Memory: دو گیگابایت
- CPU: دو هسته
- `MEDIA_PROCESSING_TIMEOUT_SECONDS=300`
- `MEDIA_PROCESSING_MAX_ATTEMPTS=3`

Worker از FFprobe برای Duration/Resolution/Codec استفاده می‌کند، ویدیو را با
FFmpeg به H.264/AAC تبدیل می‌کند و Poster و Thumbnail می‌سازد. شکست نهایی به
`dead_letter` می‌رود. Heartbeat هر ۳۰ ثانیه ثبت می‌شود؛ تا Heartbeat سالم،
`MEDIA_VIDEO_UPLOADS_ENABLED` را `false` نگه دارید.

## ۵. جریان آپلود و Retry

```text
create durable session + reserve durable quota
→ issue short-lived signed token
→ private presigned upload
→ verified callback
→ finalize metadata check
→ 202 queued
→ worker processing
→ save final asset
→ commit quota
→ delete incoming
```

وضعیت از `GET /api/upload/status/:sessionId` خوانده می‌شود. UI وضعیت‌های
`reserved`, `uploading`, `uploaded`, `queued`, `processing`, `completed`,
`rejected`, `failed` را نشان می‌دهد. Session در Local Storage حفظ می‌شود؛ Retry
با همان Session انجام می‌شود و سهمیه دوباره رزرو نمی‌شود. Cancel ابتدا درخواست
را Abort و سپس Blob و رزرو را با Lock مشترک حذف می‌کند.

Multipart برای فایل‌های بزرگ فعال است. Resume بین دو دستگاه یا پس از حذف File
Handle مرورگر هنوز فعال نیست و باید در فاز بعد با شناسه Partهای Provider اضافه
شود.

## ۶. تست

```bash
yarn db:generate
yarn test:media
yarn typecheck
yarn build
```

تست Integration از Adapter شبیه‌سازی‌شده Blob استفاده می‌کند و زنجیره Session،
Signed Token، Upload، Callback، Queue، Save و Delete را رفتاری اجرا می‌کند.

برای Staging، Secrets زیر را در GitHub تنظیم کنید:

- `STAGING_APP_URL`
- `CRON_SECRET`

Workflow `staging-media-oidc-smoke.yml` یک فایل یک‌بایتی کنترل‌شده در Private
Blob می‌نویسد، Head/Get را بررسی می‌کند و در `finally` آن را حذف می‌کند.

## ۷. Sweep و هشدار

Secrets لازم برای Workflow ساعتی:

- `PRODUCTION_APP_URL`
- `CRON_SECRET`

Workflow `media-incoming-sweep.yml` باید فعال باشد. هر اجرا این مقادیر را ثبت
می‌کند:

- تعداد Blob بررسی و حذف‌شده
- تعداد خطای حذف
- Sessionهای آزادشده
- حجم مشاهده‌شده incoming
- رشد دوبرابری غیرعادی
- رسیدن به ۸۰٪ سقف

اگر دو ساعت اجرای موفق ثبت نشود، `incomingSweep` در Readiness خراب می‌شود.
`OPS_ALERT_WEBHOOK_URL` را برای هشدار Incident تنظیم کنید. GitHub Actions failure
notification نیز باید برای Repository فعال باشد.

## ۸. Kill Switch و سقف‌ها

خاموش‌کردن فوری در Vercel:

```dotenv
MEDIA_UPLOADS_ENABLED=false
MEDIA_IMAGE_UPLOADS_ENABLED=false
MEDIA_VIDEO_UPLOADS_ENABLED=false
```

بدون Deploy، ادمین دارای `settings.manage` می‌تواند
`PATCH /api/admin/media-settings` را اجرا کند و کل آپلود، تصویر، ویدیو، سقف حجم،
سقف روزانه فایل/بایت، incoming، Public Storage و حساب تازه را محدود کند. تغییر
Audit می‌شود. Environment همیشه محدودکننده‌تر از تنظیم دیتابیس است و دیتابیس
نمی‌تواند قابلیتی را که Environment بسته فعال کند.

## ۹. ACL و Moderation

Evidence خصوصی فقط برای این افراد قابل مشاهده است:

- آپلودکننده
- صاحب Product، Need یا Campaign
- Manager مشخص‌شده روی رکورد
- Reviewer مشخص‌شده
- Support مشخص‌شده
- ادمین با Permission مرتبط

هر View و Download در Admin Audit ثبت می‌شود. ادمین از
`POST /api/admin/media/:id/moderate` برای Approve، Reject با دلیل، Quarantine یا
Soft Delete استفاده می‌کند. سه گزارش مستقل کاربر، Asset را دوباره مخفی و وارد
صف بررسی می‌کند. Evidence حتی پس از تأیید Public نمی‌شود.

## ۱۰. Retention

- incoming تکمیل‌نشده: ۲ ساعت
- رسانه `pending_review` یا `rejected` غیر Evidence: ۳۰ روز
- Soft Delete: ۳۰ روز تا Purge
- فایل بدون Reference: ۷ روز
- Evidence خصوصی: ۳۶۵ روز، مگر الزام حقوقی بیشتر

Daily Maintenance این قواعد را با Batch محدود اجرا می‌کند. حذف Product،
Campaign یا Need فوراً فایل مشترک را حذف نمی‌کند؛ Media Reconcile ابتدا
Referenceها را بررسی می‌کند و فایل بدون Reference وارد Retention می‌شود.

## ۱۱. Metrics و هزینه

`GET /api/admin/media-metrics?days=7` موارد زیر را گزارش می‌دهد:

- Sessionها بر اساس وضعیت
- Reserved و Completed bytes
- Jobهای Queue/Processing/Failed/Dead-letter
- میانگین و حداکثر زمان پردازش
- حجم Public/Private ثبت‌شده
- Sharp و FFmpeg failure
- Quota denial
- پرمصرف‌ترین User و IP Hash

سقف سخت Private incoming، Public Storage، تعداد فایل روزانه، بایت روزانه،
حساب تازه، User و IP پیش از صدور Token بررسی می‌شود. Billing Alert خود Provider
نیز باید در Vercel فعال شود؛ سقف برنامه جای Billing Alert را نمی‌گیرد.

## ۱۲. PDF و GIF

PDF تا زمان MIME sniff، Parser کامل، حذف JavaScript/Attachment، AV Scan و CDR
غیرفعال می‌ماند و خروجی آن فقط Private خواهد بود. GIF تا زمان Decode محدود،
سقف Frame و تبدیل به MP4/WebM غیرفعال می‌ماند. API قابلیت‌ها در هر دو مورد
`false` برمی‌گرداند.

## ۱۳. Inventory، Backup و Disaster Recovery

Workflow هفتگی `media-inventory.yml` فهرست DB/Blob، Size و SHA-256 ثبت‌شده را
مقایسه و Artifact نودروزه تولید می‌کند. اجرای دستی:

```bash
yarn media:inventory --output=media-inventory.json
```

برای Backup واقعی، Versioning/Retention خود Blob Provider یا کپی Store
cross-account لازم است؛ Inventory به‌تنهایی Backup محتوا نیست.

Restore Drill فصلی:

1. Inventory آخر را نگه دارید.
2. یک Store آزمایشی خالی بسازید.
3. Snapshot فایل‌ها را به Store آزمایشی Restore کنید.
4. Inventory را روی DB Restoreشده اجرا کنید.
5. `missingOrMismatchedCount` باید صفر باشد.
6. حداقل یک Public Image و یک Private Evidence را با ACL واقعی باز کنید.
7. زمان بازیابی و خطاها را در Incident ثبت کنید.

## ۱۴. Incident فایل خصوصی

در نشت احتمالی:

1. `MEDIA_UPLOADS_ENABLED=false`
2. Private Store credential/OIDC connection و `CRON_SECRET` را Rotate کنید.
3. Admin Auditهای `private_media_view` و `private_media_download` را استخراج کنید.
4. Inventory و Session/Jobهای باز را Snapshot کنید.
5. فایل درگیر را Quarantine کنید؛ پیش از حفظ Evidence حذف دائمی نکنید.
6. دامنه اثر، کاربران، Pathname و بازه زمانی را ثبت کنید.
7. پس از اصلاح ACL، Smoke و Restore Drill محدود اجرا کنید.
8. فقط بعد از تأیید امنیت و هزینه، Upload را مرحله‌ای فعال کنید.
