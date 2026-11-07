# ممیزی سئوی صفحات محصول رواج — ۶ نوامبر ۲۰۲۶

> پروژه: AlirezaRuohi/rawag (master) | دامنه رسمی: https://www.ravaaj.ir | فاز ۱: تغییر محدود، بدون ادغام یا انتشار Production.

## روش و منابع
- Google: https://developers.google.com/search/docs/fundamentals/ai-optimization-guide (2026)
- Google: https://developers.google.com/search/docs/appearance/ai-features
- Google: https://developers.google.com/search/docs/appearance/structured-data/product-snippet
- Google: https://developers.google.com/search/docs/appearance/structured-data/software-app
- Google: https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- Google: https://developers.google.com/search/docs/monitor-debug/prevent-abuse (به‌روزرسانی اکتبر ۲۰۲۶)
- Product Hunt: https://www.producthunt.com/products/notion — تجربه، بازخورد و جایگزین‌ها.
- Uneed: https://www.uneed.best/changelog — به‌روزرسانی، سازنده، معرفی و شواهد واقعی.
- Launchcube: https://launchcube.ir/categories — دسته‌بندی و فیلتر.
- Launchino: https://www.launchinohub.com/blog — محتواهای لانچ و رشد محصول.

## یافته‌های واقعی در کد
| فایل | وضعیت و شکاف |
| --- | --- |
| app/products/[slug]/page.tsx | عنوان، توضیح، canonical، robots، Open Graph، JSON-LD Product/ItemPage/BreadcrumbList از قبل وجود دارد. |
| components/products/RavajProductDetailPage.tsx | اطلاعات سازنده، مسئله، راه‌حل، امکانات، مخاطب، پرسش‌ها، آپدیت‌ها و محصولات مرتبط موجود است؛ برخی محتواهای تب‌ها فقط پس از انتخاب تب رندر می‌شوند. |
| lib/seo/digital-products.ts | سیاست ایندکس بر اساس نوع و دسته است؛ باید نوع‌های داده موجود با این فیلتر تطبیق داده شود. |
| app/sitemap.ts | URLهای عمومی تأییدشده را پویا معرفی می‌کند؛ ایندکس‌بودن همه صفحات را اثبات نمی‌کند. |
| app/products/seo-data.ts | باگ قطعی: fallback به https://rawag.ir برای JSON-LD در صورت نبود متغیر محیطی. |
| components/products/RavajProductDetailPage.tsx | لینک اشتراک‌گذاری قبلاً از متغیر محیطی بدون نرمال‌سازی دامنه قدیمی و بدون encode اسلاگ ساخته می‌شد. |

## برداشت از مستندات معتبر
۱. گوگل برای AI Overviews/AI Mode بر ایندکس، محتوای اصیل و قابل خواندن، لینک داخلی و همسانی داده ساختاریافته با متن واقعی تأکید دارد؛ llms.txt و ترفندهای GEO ضروری نیستند.
۲. Rich Result نوع Product برای نمایش ویژه به Offer یا Review یا AggregateRating نیاز دارد؛ نوع SoftwareApplication نیز قیمت واقعی و review/rating می‌خواهد. در رواج نباید قیمت صفر، امتیاز یا نقد جعلی درج شود.
۳. راهنمای اکتبر ۲۰۲۶ درباره اسپم تولیدشده توسط کاربران برای یک پلتفرم معرفی محصول مهم است. تأیید صاحب محصول و کیفیت محتوا پیش‌شرط رشد سالم صفحات است.
۴. پرسش و پاسخ همچنان برای کاربر مفید است، اما FAQ rich result برای سایت‌های عمومی گوگل دیگر نمایش داده نمی‌شود؛ نباید این ظاهر را هدف KPI قرار دهیم.
۵. نمونه‌های Product Hunt، Uneed و رقبا بر محتوای کاربردی، شواهد واقعی، پروفایل سازنده، دسته‌بندی و مسیرهای مقایسه تمرکز دارند؛ رواج باید این اطلاعات را بر اساس داده معتبر ارائه کند.

## اصلاحات فاز ۱ در شاخه مستقل
- lib/seo/product-url.ts: منبع واحد لینک canonical محصول با percent-encoding درست اسلاگ فارسی.
- app/products/seo-data.ts: حذف fallback دامنه قدیمی و استفاده از getPublicSiteUrl.
- app/products/[slug]/page.tsx: هماهنگی canonical/OG با JSON-LD محصول.
- components/products/RavajProductDetailPage.tsx: ساخت لینک اشتراک‌گذاری با همان URL رسمی.
- lib/seo/product-url.test.ts و package.json: تست قرارداد مسیرها و اتصال به test:unit.
- هیچ قیمت، امتیاز، Offer یا ادعای ساختگی به Schema اضافه نشد.

## فازهای بعدی
### فاز ۲ — بررسی واقعی HTML و ایندکس
- پاسخ HTTP، canonical، robots، محتوای HTML اولیه، H1، تصویر، Breadcrumb و Rich Results Test برای نمونه محصولات.
- پیگیری مشکل Google-selected canonical صفحه اصلی، قبلاً rawag.ir؛ تا recrawl قطعی حل‌شده تلقی نشود.
- بررسی دلیل Indexed/Not indexed در Search Console و بررسی پوشش ۴۶ URL Sitemap.

### فاز ۳ — کیفیت اطلاعات و کنترل محتوا
- چک‌لیست کیفیت فیلدها: مسئله، راه‌حل، مخاطب، امکانات، مدل دسترسی/قیمت واقعی، محدودیت‌ها، شواهد، نام سازنده و تاریخ به‌روزرسانی.
- ممیزی محتوای تب‌دار: متن FAQ و آپدیت‌ها و مشابه‌ها باید در HTML قابل کشف یا با URL جداگانه قابل پیمایش باشند، اما طرح دقیق پس از تست SSR تعیین می‌شود.
- شفاف‌سازی انتساب و اعتبار داده کاربر؛ جلوگیری از ایندکس محتوای کم‌کیفیت و اسپم.

### فاز ۴ — لینک‌های داخلی و دسته‌های جست‌وجویی
- صفحات دسته ارزشمند با داده اصیل، بدون ساخت انبوه صفحات پارامتری کم‌محتوا؛ لینک از بلاگ و نیازهای مرتبط به محصول.

### فاز ۵ — کیفیت فنی و سنجش
- اندازه‌گیری LCP، INP و CLS با PageSpeed Insights/CrUX در صورت وجود داده.
- مانیتورینگ ۷ و ۲۸ روزه کلیک، نمایش، CTR و جایگاه صفحه‌ها و URL Inspection؛ نمونه فعلی بسیار کوچک است.

## معیار پذیرش و محدودیت‌های بررسی
- schema فهرست، canonical و اشتراک‌گذاری باید به دامنه رسمی اشاره کنند، حتی وقتی env قدیمی rawag.ir باشد.
- اسلاگ فارسی نباید URL متناقض بسازد.
- تست SEO، lint، typecheck و build باید در CI/Preview پاس شوند؛ بدون آن PR پیش‌نویس باقی می‌ماند.
- ابزار بررسی وب نتوانست HTML زنده همه جزئیات محصولات را دریافت کند؛ نتیجه SSR و rich-result هنوز تأیید عملی نشده است.
- بدون اجازه کاربر هیچ ادغام master یا انتشار production انجام نمی‌شود.