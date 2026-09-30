# وضعیت تکمیل فنی رواج

## Baseline

- base: `master@c2b830ecddda8a9415d226e6c39cfdf91e561e57`
- بررسی ۳۰ سپتامبر ۲۰۲۶: `master` با commit مبنا identical بود.
- نسخه‌های package.json: Next.js 16.2.6، React 19.2.4، Prisma 6.19.3، PostgreSQL.

## فاز ۰ — تطبیق

یافته‌های تأییدشده:

1. entitlement فعلی پایان دوره را بررسی می‌کند اما شروع دوره را نه.
2. API اشتراک با بیشترین `currentPeriodEnd` رکورد را انتخاب می‌کند و دورهٔ آینده را از جاری تفکیک نمی‌کند.
3. خرید اشتراکِ همان پلن در زمان اعتبار باقی‌مانده رد می‌شود.
4. fulfillment فعلی اشتراک‌های active/trialing را cancel کرده و دورهٔ تازه را از لحظهٔ پرداخت شروع می‌کند؛ اعتبار باقی‌مانده از بین می‌رود.
5. checkout جدید هنوز cycle سالانه و B2B را می‌پذیرد.
6. seed اصلی destructive است و برای production نباید جهت تنظیم catalog اجرا شود.

## تصمیم‌ها

- کلید داخلی `pro` برای سازگاری نگه داشته می‌شود؛ نام نمایشی «رواج پلاس» است.
- فروش جدید fail-closed و فقط monthly است.
- دوره‌های خرید بعدی به انتهای timeline قابل استفاده صف می‌شوند؛ دورهٔ جاری cancel نمی‌شود.
- محاسبهٔ billing calendar در UTC و clamp انتهای ماه انجام می‌شود.
- مهاجرت gift/source/quota در PR جدا و افزایشی انجام می‌شود؛ هیچ seed/reset روی production اجرا نمی‌شود.

## اجرا و تست

در این شاخه ابتدا pure contract و regression testها اضافه می‌شوند. اجرای gate کامل نیازمند checkout محلی repository و env تست است. از GitHub connector امکان اجرای runtime/DB test وجود ندارد؛ نتیجهٔ تست اجرا‌نشده به‌عنوان pass گزارش نمی‌شود.

## rollout / rollback

تا قبل از migration هدیه:
- `RAWAG_PLUS_GIFT_ENABLED=false`
- `RAWAG_PLUS_SALES_ENABLED=false` مگر بعد از تعیین قیمت معتبر و تأیید عرضه.

rollback این مرحله با خاموش‌کردن flag فروش و بازگرداندن کد ممکن است و دادهٔ مالی حذف نمی‌شود.


## فاز ۱ — هستهٔ رواج پلاس و quotaهای پایه

وضعیت: پیاده‌سازی‌شده روی شاخهٔ `feat/rawag-plus-phase1-core-20260930`.

- entitlement فقط برای دورهٔ واقعاً جاری محاسبه می‌شود.
- خرید ماهانهٔ جدید اعتبار باقی‌مانده را حذف نمی‌کند و دورهٔ بعدی در timeline صف می‌شود.
- هدیهٔ ثبت‌نام provenance مستقل، idempotency و merge-safety دارد.
- فروش جدید سالانه و B2B در دورهٔ فعلی بسته است.
- سقف اعضای مدیریتی Workspace در invite و accept به‌صورت تراکنشی enforce می‌شود.
- سقف گالری محصول در create/edit و اتصال مستقیم رسانه enforce می‌شود.
- سقف فضای Workspace روی MediaAsset با advisory lock enforce می‌شود؛ downgrade دادهٔ موجود را حذف نمی‌کند و فقط افزایش over-quota را می‌بندد.
- API entitlement اکنون usage اعضا و storage را همراه limits برمی‌گرداند.

فاز ۱ هنوز به معنی اجرای migration روی Production نیست؛ migration فقط در release production و پس از gateهای build اجرا می‌شود.


## فاز ۲ — Analytics سازندگان

وضعیت: پیاده‌سازی‌شده.

- صفحهٔ تحلیل اختصاصی برای محصولِ قابل مدیریت سازنده اضافه شد.
- دسترسی به محصول قبل از خواندن گزارش با ownership/workspace membership بررسی می‌شود.
- Free حداکثر ۳۰ روز و Plus حداکثر ۳۶۵ روز تاریخچه دارد.
- سقف عمومی parser ادمین همچنان ۱۸۰ روز است و فقط Maker Plus به‌طور صریح ۳۶۵ روز می‌گیرد.
- range guard در سرویس مشترک اعمال می‌شود؛ Export نمی‌تواند سقف پلن را دور بزند.
- گزارش Maker فقط روزهای کامل تهران را می‌خواند و comparison فقط وقتی اجرا می‌شود که خود دورهٔ قبل نیز داخل history پلن باشد؛ در نتیجه Plus 365 به روزهای 366 تا 730 دسترسی مقایسه‌ای ندارد.
- آمار پایه برای Free حفظ شده و شاخص‌های پیشرفته/Attribution با entitlementهای Plus باز می‌شوند.
- Coverage، شروع دادهٔ قابل اتکا و lag تجمیع در UI نمایش داده می‌شوند.
- خروجی CSV فقط برای data_export + advanced_analytics فعال است و فقط دادهٔ تجمیعی بدون PII صادر می‌کند.
- منابع ورودی با first valid product-view per session محاسبه می‌شوند.


## فاز ۳ — ابزارهای رشد

وضعیت: پیاده‌سازی‌شده.

- Feedback Form: فعال‌سازی اتمیک بر اساس quota پلن، پاسخ عمومی rate-limited و نمایش پاسخ‌های اخیر برای مدیر محصول.
- Performance Alerts: بازدید معتبر، کلیک خروجی و نشست با آستانه >= / <=، بازه‌های ۱/۷/۳۰ روز و cooldown قابل تنظیم.
- Daily maintenance پیشنهادهای منقضی را expire و هشدارهای فعال را ارزیابی می‌کند.
- اعلان هشدار به اعضای owner/admin/content Workspace ارسال می‌شود و dedupe/cooldown دارد.
- Special Offers: Free تا ۱ پیشنهاد فعال و Plus تا ۵ پیشنهاد فعال برای هر محصول؛ بازه زمانی و CTA امن HTTP(S).
- همهٔ create/update/archiveها audit event ثبت می‌کنند و activation quota زیر advisory lock + Serializable transaction enforce می‌شود.
- downgrade هیچ فرم، هشدار، پاسخ یا پیشنهاد قبلی را حذف نمی‌کند؛ فقط activation جدیدِ بالاتر از سقف را می‌بندد.
- Preview بدون migration جدید با graceful fallback صفحه عمومی محصول را نمی‌شکند؛ Production migration در release pipeline اجرا می‌شود.


## فاز ۴ — تجربه خرید، مدیریت و عملیات

وضعیت: انجام‌شده.

- Revenue Center اکنون usage واقعی اعضای مدیریتی و فضای Workspace را کنار سقف پلن نمایش می‌دهد و سقف گالری، تاریخچه Analytics و Growth Tools را شفاف می‌کند.
- تاریخچهٔ پرداخت و دوره‌های Plus از SubscriptionPayment در سطح Workspace خوانده می‌شود؛ بنابراین پرداخت یک عضو برای اعضای مالی مجاز Workspace قابل مشاهده است.
- UX تمدید همچنان دستی است و دورهٔ آینده جدا از دورهٔ جاری نمایش داده می‌شود.
- پنل /admin/rawag-plus فقط با settings.manage قابل دسترسی است و قیمت ماهانه و active بودن Plan را با Audit تغییر می‌دهد.
- RAWAG_PLUS_SALES_ENABLED و تنظیمات کمپین هدیه از پنل فقط خواندنی هستند؛ Feature Flagهای Production همچنان در Environment مدیریت می‌شوند.
- پنل Admin تعداد اشتراک‌های paid/gift، دوره‌های آینده، درآمد و خطای پرداخت ۳۰ روز اخیر، پرداخت‌های اخیر و Gift Reviewهای باز را نمایش می‌دهد.
- تعارض PAID_TIMELINE_EXISTS اکنون به‌صورت PlusGiftGrant با status=needs_review persist می‌شود تا از بین نرود و در صف عملیات دیده شود.
- ثبت رسیدگی Admin فقط پرونده را acknowledge می‌کند و اشتراک یا پرداخت را خودکار تغییر نمی‌دهد.
- همهٔ تغییرهای Admin مرتبط با Plan و Review در Admin Audit ثبت می‌شوند.


## فاز ۵ — Hardening و Production gates

وضعیت: پیاده‌سازی‌شده؛ release فقط پس از عبور gateهای نهایی مجاز است.

- grant هدیه روی P2034/P2002 تا سه تلاش retry می‌شود تا concurrency ثبت‌نام به 500 یا grant تکراری تبدیل نشود.
- integration test واقعی PostgreSQL همزمانی gift، conflict با paid timeline، future entitlement و downgrade over-quota را پوشش می‌دهد.
- `rawag-plus:preflight` migration/column contract را بعد از migrate deploy بررسی می‌کند.
- حالت `rawag-plus:preflight:production` علاوه بر schema، catalog، currency، قیمت فروش، campaign config و overlap دوره‌ها را کنترل می‌کند.
- backup verification قابلیت migration rehearsal روی دیتابیس restoreشده و اجرای production preflight را دارد.
- workflowهای CI، backup و Release database به gateهای Plus متصل شده‌اند.
- Production env validation کمپین هدیه ناقص را fail می‌کند.
- post-deploy smoke دسترسی بدون session به endpointهای مالی و Admin Plus را نیز کنترل می‌کند.
- راهنمای کامل rollout، rollback و معیار Done در `docs/rawag-plus-production-runbook.md` ثبت شده است.


## فاز ۶ — Final Release Closure

وضعیت: انجام‌شده روی شاخهٔ `feat/rawag-plus-phase1-core-20260930`.

شواهد بسته‌شدن فنی:

- آخرین Preview تأییدشده پیش از closure: `dpl_BsHP8nKsUZk4mgq9aFzrGE7fXccA`.
- SHA تأییدشدهٔ قابلیت‌ها و hardening: `81ddf1421ced45ad941fc37306da99d0731a3892`.
- Vercel Preview در وضعیت READY قرار گرفت و runtime log در سطح error/fatal خالی بود.
- pipeline Preview شامل lint، typecheck، unit tests، quality guards و Next build است؛ در نتیجه همان SHA از gateهای build خود Vercel عبور کرده است.
- GitHub Actions برای همان SHA قبل از اجرای هر step و بدون تخصیص runner fail شد (`steps=[]`، `runner_id=0`)؛ این failure به‌عنوان failure برنامه ثبت نمی‌شود، اما CI سبز قبل از Production همچنان الزامی است.
- `master` در زمان closure روی `a7bc99fdf4acb30b6d8d47f62bb04f3b7f3705bb` بود و هیچ commit رواج پلاس به آن merge نشد.
- migrationهای رواج پلاس روی Production اجرا نشده‌اند و Production DB در این closure تغییر نکرده است.
- Sales/Gift flags از این closure فعال یا تغییر داده نمی‌شوند.

### Gateهای باقی‌مانده برای Production

1. rerun موفق GitHub CI برای SHA نهایی release.
2. اجرای backup/restore migration rehearsal.
3. اجرای `rawag-plus:preflight:production` روی دیتابیس release.
4. اجرای workflow دیتابیس با SHA دقیق و بدون seed/reset.
5. deploy application و اجرای post-deploy smoke.
6. بررسی `/admin/rawag-plus` و سپس تصمیم مستقل برای فعال‌کردن Gift/Sales.

با این closure، فازهای ۰ تا ۶ از نظر توسعه و آماده‌سازی release بسته‌اند؛ انتشار Production هنوز یک اقدام جدا و نیازمند مجوز و gateهای بالا است.
