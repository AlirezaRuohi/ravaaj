# فاز ۲ سئوی محصولات — ممیزی HTML واقعی، خزیدن و ایندکس (۷ نوامبر ۲۰۲۶)

## محدوده و انتشار
- مبنا: شاخه `seo/product-canonical-consistency-20261106` (PR #209، فاز ۱).
- تغییرات فاز ۲: شاخه `seo/product-crawl-html-phase2-20261107`؛ PR انباشته (stacked) به شاخه فاز ۱.
- این ممیزی برای **Preview** متصل به پایگاه دادهٔ آزمایشی انجام شده است؛ هیچ تغییری در دیتابیس Production و دامنهٔ اصلی اعمال نمی‌کند.
- **ایندکس واقعی گوگل، وضعیت Google-selected canonical و URL Inspection بدون دسترسی به گزارش URL Inspection Search Console اثبات‌پذیر نیستند.**

## شواهد مستقل از hydration
محیط مورد آزمون: Vercel preview READY `dpl_M1wcQwPMA1gQxFNwhcoMSjWcm8Mf`، کد `597c1e35e09f55ad5e09f1d1a4ec2029513cc020`، در تاریخ ۲۰۲۶-۱۱-۰۷.

| مسیر | HTTP | HTML اولیه | Canonical | دادهٔ ساختاریافته | Robots |
| --- | --- | --- | --- | --- | --- |
| `/products/کوییز-آف-ترونز-quiz-of-thrones` (اسلاگ اصلی با نویسه‌های فارسی و فاصله از Sitemap خوانده شود) | 200 | H1، H2، نام، توضیح، ۷ img با alt | `https://www.ravaaj.ir/products/...` | Product / ItemPage / BreadcrumbList | meta `index,follow`؛ هدر Preview `noindex` |
| `/products/promptly-ai-هوش-مصنوعی` | 200 | H1، H2، نام، توضیح، ۷ img با alt | `https://www.ravaaj.ir/products/...` | Product / ItemPage / BreadcrumbList | meta `index,follow`؛ هدر Preview `noindex` |
| `/products` | 200 | محتوای اصلی SSR | دامنهٔ رسمی | CollectionPage/ItemList | هدر Preview `noindex` |
| `/robots.txt` و `/sitemap.xml` | 200 | XML/متن معتبر | میزبان `www.ravaaj.ir` | — | به محیط Production تعمیم داده نشود |

**توضیح هدر:** Vercel روی Preview هدر `X-Robots-Tag: noindex` اعمال کرده است. این رفتار از ایندکس‌شدن URLهای آزمایشی جلوگیری می‌کند و با meta index داخلی صفحه تناقض عملی در Preview ندارد. در Production باید هر دو سطح را جداگانه آزمود.

محتوای نمونهٔ دو محصول فوق **آزمایشی** است (عنوان شامل «نمونه آزمایشی»)؛ از وجود آن‌ها در Preview نمی‌توان وجود یا کیفیت همان رکوردها در Production را نتیجه گرفت.

## Sitemap و Search Console
- `/sitemap.xml` در Preview از پایگاه دادهٔ آزمایشی **۳۸ URL** برگرداند؛ از جمله ۲ محصول نمونه و ۱۰ مقاله.
- کانکتور Search Console / Windsor.ai در خوانش مجزا `46 submitted / 1 warning / 0 errors` برای `https://www.ravaaj.ir/sitemap.xml`، آخرین دانلود ۲۰۲۶-۱۱-۰۵ و آخرین ثبت ۲۰۲۶-۱۰-۲۷ را نشان داد.
- گزارش‌های دوره‌ای دیگر `92/2` و `184/4` داشتند که حاصل تفاوت بازه/تجمیع کانکتور یا وضعیت منابع متفاوت می‌تواند باشد. **نباید این اعداد را معادل تعداد URLهای فعلی Production گرفت.**
- فیلد `indexed` این کانکتور deprecated است؛ مقدار صفر آن اثبات نمی‌کند همه URLها از ایندکس خارج شده‌اند.
- هیچ گزارش جزئی URL Inspection یا صفحهٔ Indexing > Pages دریافت نشد؛ وضع Google-selected canonical صفحه اصلی و دلیل ایندکس‌نشدن URLهای مشخص هنوز نیازمند بازبینی مستقیم GSC است.

## اشکال یافته‌شده و رفع‌شده
نوع‌های `ai`، `plugin`، `api` و `mvp` در مدل صفحه محصول مجاز بودند، اما `DIGITAL_PRODUCT_KINDS` آن‌ها را نداشت. در نتیجه ترکیب‌های بدون دستهٔ جایگزین می‌توانستند:
1. روی صفحهٔ محصول meta robots `noindex` بگیرند؛
2. از فیلتر `INDEXABLE_DIGITAL_PRODUCT_FILTER` در Sitemap جا بمانند.

این نوع‌های دیجیتال به فیلتر واحد اضافه شدند؛ محصولات فیزیکی/سخت‌افزار/خدمات همچنان مستثنی‌اند. قراردادهای تست برای نوع‌ها و SQL Prisma اضافه شدند.

## ابزار بازآزمایی
- `yarn test:product-seo`: بررسی انواع قابل ایندکس، canonical، HTML خام، robots و JSON-LD؛ متصل به `yarn test:unit`.
- `yarn audit:product-crawl --preview https://<deployment>.vercel.app/products/<slug>` برای محیط Preview؛ هدر noindex Preview هشدار است.
- `yarn audit:product-crawl https://www.ravaaj.ir/products/<slug>` پس از انتشار تأییدشده؛ هدر noindex Production شکست محسوب می‌شود.
- ابزار باید URL کامل با اسلاگ percent-encoded را دریافت کند و محتوای **HTTP اولیه** را می‌سنجد؛ منتظر JavaScript یا مرورگر نمی‌ماند.

## معیارهای بسته‌شدن فاز
- [x] نمونه‌های واقعی Preview از نظر HTTP، H1، canonical، توضیح، تصویر/alt و Product JSON-LD بررسی شدند.
- [x] robots.txt و Sitemap محیط Preview قابل دریافت بودند.
- [x] ناسازگاری فیلتر محصول دیجیتال/robots/Sitemap در کد رفع شد و تست رگرسیون اضافه شد.
- [x] ابزار بازآزمایی HTML اولیه در کد ثبت شد.
- [ ] تأیید `CI + build` آخرین کامیت فاز ۲ (در رکورد PR و Vercel ثبت شود).
- [ ] تأیید **Production** و Google-selected canonical از GSC پس از مجوز ادغام/انتشار؛ بدون شواهد مستقیم، «انجام شده» نیست.

**محدودیت فاز:** FAQ، به‌روزرسانی‌ها و محصولات مشابه در بعضی تب‌ها فقط پس از کلیک رندر می‌شوند؛ بازطراحی محتوایی تب‌ها در فاز ۳ طبق برنامه انجام می‌شود و در فاز ۲ به‌اشتباه ادعای خزیده‌شدن همه تب‌ها نشده است.
