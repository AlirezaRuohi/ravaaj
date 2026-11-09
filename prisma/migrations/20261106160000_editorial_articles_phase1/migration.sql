
-- Phase 1: dedicated editorial schema. Non-destructive, transactional DDL and
-- deterministic backfill. Old admin_records and source articles stay untouched.
CREATE TABLE "articles" (
 "id" TEXT NOT NULL, "slug" TEXT NOT NULL, "legacySlug" TEXT,
 "title" TEXT NOT NULL, "excerpt" TEXT NOT NULL, "categoryKey" TEXT NOT NULL,
 "readTimeMinutes" INTEGER NOT NULL DEFAULT 5, "coverImage" TEXT NOT NULL DEFAULT '',
 "content" JSONB NOT NULL, "seoTitle" TEXT NOT NULL DEFAULT '',
 "seoDescription" TEXT NOT NULL DEFAULT '', "seoKeywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
 "status" TEXT NOT NULL DEFAULT 'draft', "publishedAt" TIMESTAMP(3),
 "createdByAdminId" TEXT, "updatedByAdminId" TEXT, "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "articles_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "articles_status_check" CHECK ("status" IN ('draft','published','paused','removed')),
 CONSTRAINT "articles_version_check" CHECK ("version" > 0)
);
CREATE UNIQUE INDEX "articles_slug_key" ON "articles"("slug");
CREATE UNIQUE INDEX "articles_legacySlug_key" ON "articles"("legacySlug");
CREATE INDEX "articles_status_publishedAt_idx" ON "articles"("status","publishedAt");
CREATE INDEX "articles_categoryKey_status_publishedAt_idx" ON "articles"("categoryKey","status","publishedAt");

CREATE TABLE "article_revisions" (
 "id" TEXT NOT NULL, "articleId" TEXT NOT NULL, "version" INTEGER NOT NULL,
 "snapshot" JSONB NOT NULL, "actorAdminId" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "article_revisions_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "article_revisions_articleId_fkey"
   FOREIGN KEY ("articleId") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "article_revisions_articleId_version_key" ON "article_revisions"("articleId","version");
CREATE INDEX "article_revisions_articleId_createdAt_idx" ON "article_revisions"("articleId","createdAt");

CREATE TABLE "article_slug_aliases" (
 "slug" TEXT NOT NULL, "articleId" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "article_slug_aliases_pkey" PRIMARY KEY ("slug"),
 CONSTRAINT "article_slug_aliases_articleId_fkey"
   FOREIGN KEY ("articleId") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "article_slug_aliases_articleId_idx" ON "article_slug_aliases"("articleId");

CREATE TABLE "article_media" (
 "id" TEXT NOT NULL, "articleId" TEXT NOT NULL,
 "url" TEXT NOT NULL, "role" TEXT NOT NULL DEFAULT 'inline',
 "altText" TEXT NOT NULL DEFAULT '', "sortOrder" INTEGER NOT NULL DEFAULT 0,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "article_media_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "article_media_articleId_fkey"
   FOREIGN KEY ("articleId") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "article_media_articleId_url_role_key" ON "article_media"("articleId","url","role");
CREATE INDEX "article_media_articleId_role_idx" ON "article_media"("articleId","role");

-- These public-schema tables are for privileged server-side Prisma access.
-- No anon/authenticated policies or grants; RLS denies unprivileged Data API access.
ALTER TABLE "articles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "article_revisions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "article_slug_aliases" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "article_media" ENABLE ROW LEVEL SECURITY;
DO $article_roles$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "articles", "article_revisions", "article_slug_aliases", "article_media" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "articles", "article_revisions", "article_slug_aliases", "article_media" FROM authenticated;
  END IF;
END $article_roles$;

-- Preserve previous CMS IDs, moderation state, JSON sections, and timestamps.
-- Fail on slug conflicts, rather than silently overwriting content.
INSERT INTO "articles" ("id","slug","legacySlug","title","excerpt","categoryKey",
 "readTimeMinutes","coverImage","content","seoTitle","seoDescription",
 "seoKeywords","status","publishedAt","createdByAdminId","updatedByAdminId","createdAt","updatedAt")
SELECT "recordId",
 lower("data"->>'slug'), NULLIF("data"->>'legacySlug',''),
 "data"->>'title', "data"->>'excerpt', "data"->>'categoryKey',
 COALESCE(("data"->>'readTimeMinutes')::integer,5),
 COALESCE("data"->>'coverImage',''),
 jsonb_build_object('format','sections-v1','sections',COALESCE("data"->'sections','[]'::jsonb)),
 COALESCE("data"->>'seoTitle',''),COALESCE("data"->>'seoDescription',''),
 ARRAY(SELECT jsonb_array_elements_text(COALESCE("data"->'seoKeywords','[]'::jsonb))),
 COALESCE("status",'draft'),
 NULLIF("data"->>'publishedAt','')::timestamp,
 NULL,NULL, -- Legacy updatedBy stored an email/label, not a verified AdminUser ID.
 COALESCE(NULLIF("data"->>'createdAt','')::timestamp,"createdAt"),
 "updatedAt"
FROM "admin_records"
WHERE "entity" = 'blogArticle'
 AND "data" ? 'slug' AND "data" ? 'title' AND "data" ? 'sections'
 AND "status" IN ('draft','published','paused','removed');

-- Seed the ten original code-only articles using immutable original slugs and
-- publication timestamps. Skip a slug if an adopted/removed CMS row shadows it.
INSERT INTO "articles" ("id","slug","title","excerpt","categoryKey",
 "readTimeMinutes","coverImage","content","seoTitle","seoDescription",
 "seoKeywords","status","publishedAt","createdAt","updatedAt")
SELECT v.id,v.slug,v.title,v.excerpt,v.category,v.minutes,'',v.content,v.seoTitle,
 v.excerpt,ARRAY[v.categoryLabel,'مجله رواج','ساخت محصول','رواج'],
 'published',v.publishedAt,v.publishedAt,v.publishedAt
FROM (VALUES
 ('legacy:introduce-your-product-clearly','introduce-your-product-clearly','چطور محصولت را معرفی کنی که مخاطب واقعاً بفهمد چه ساخته‌ای؟','یک معرفی خوب قرار نیست همه قابلیت‌ها را ردیف کند؛ باید خیلی سریع روشن کند محصول برای چه کسی است، چه مسئله‌ای را حل می‌کند و چرا ارزش امتحان کردن دارد.','marketing',6,'{"format":"sections-v1","sections":[{"heading":"","paragraphs":["معرفی محصول فقط نوشتن چند خط درباره قابلیت‌ها نیست. کسی که برای اولین بار محصولت را می‌بیند معمولاً نه وقت دارد حدس بزند دقیقاً چه مشکلی را حل می‌کنی و نه انگیزه دارد همه جزئیات را بخواند. در همان چند ثانیه اول باید سه چیز روشن شود: محصول برای چه کسی است، چه مسئله‌ای را حل می‌کند و چرا ارزش دارد مخاطب کمی بیشتر برای شناختنش وقت بگذارد."],"links":[]},{"heading":"از مسئله شروع کن، نه از تکنولوژی","paragraphs":["جمله‌ای مثل «یک پلتفرم مبتنی بر هوش مصنوعی برای مدیریت جریان کار» شاید از نظر فنی درست باشد، اما برای خیلی از آدم‌ها تصویر روشنی نمی‌سازد. اگر بتوانی همان محصول را با مسئله‌ای که حل می‌کند توضیح بدهی، احتمال فهمیده شدنش خیلی بیشتر می‌شود.","مثلاً بگو: «اگر بین پیام‌ها، فایل‌ها و کارهای پراکنده گم می‌شوی، این ابزار کارهای روزانه تیم را یک‌جا جمع می‌کند.» این جمله هنوز همه‌چیز را نمی‌گوید، اما سریع‌تر مشخص می‌کند محصول به چه درد می‌خورد."],"links":[]},{"heading":"نتیجه را نشان بده، نه فهرست قابلیت‌ها را","paragraphs":["کاربر معمولاً دنبال اسم قابلیت‌ها نیست؛ دنبال نتیجه است. به‌جای اینکه فقط از داشبورد، تگ‌گذاری یا اتوماسیون حرف بزنی، توضیح بده این قابلیت‌ها چه چیزی را سریع‌تر، ساده‌تر یا قابل‌کنترل‌تر می‌کنند.","اگر نتوانی یک قابلیت را به نتیجه‌ای واقعی برای کاربر وصل کنی، احتمالاً لازم نیست در معرفی اولیه جای مهمی داشته باشد."],"links":[]},{"heading":"ادعاهای بزرگ را با جزئیات واقعی عوض کن","paragraphs":["کلماتی مثل «انقلابی»، «بی‌نظیر»، «بهترین» یا «نسل بعدی» وقتی شاهد مشخصی پشتشان نیست، بیشتر از اینکه اعتماد بسازند فاصله ایجاد می‌کنند. اگر محصول مزیت واقعی دارد، همان را دقیق بگو؛ مثلاً «راه‌اندازی کمتر از پنج دقیقه طول می‌کشد» یا «بدون نصب افزونه کار می‌کند»."],"links":[]},{"heading":"معرفی محصول را تست کن","paragraphs":["متن معرفی را به چند نفر که محصولت را نمی‌شناسند نشان بده و بعد بدون توضیح اضافه بپرس: «فهمیدی این محصول برای چه کسی است و چه کاری انجام می‌دهد؟» اگر جواب‌ها پراکنده بود، مشکل از مخاطب نیست؛ پیام هنوز شفاف نشده است.","یک معرفی خوب قرار نیست همه‌چیز را بگوید. باید آن‌قدر روشن باشد که مخاطب درست بفهمد محصول به دردش می‌خورد یا نه و اگر جواب مثبت بود، قدم بعدی را بردارد."],"links":[]}]}'::jsonb,'چطور محصول دیجیتال را شفاف معرفی کنیم؟','معرفی و بازاریابی','2026-09-14T19:17:31Z'::timestamp),
 ('legacy:validate-problem-before-mvp','validate-problem-before-mvp','قبل از ساخت MVP چطور بفهمیم مسئله واقعاً ارزش حل کردن دارد؟','قبل از اینکه وقت و انرژی را صرف ساخت نسخه اولیه کنی، باید بفهمی مشکل واقعاً وجود دارد، برای چه کسانی مهم است و مردم امروز چطور با آن کنار می‌آیند.','product',5,'{"format":"sections-v1","sections":[{"heading":"","paragraphs":["بزرگ‌ترین ریسک یک MVP معمولاً کمبود قابلیت نیست؛ این است که چیزی را بسازیم که مسئله مهمی را حل نمی‌کند. قبل از نوشتن اولین خط کد باید بفهمیم درد واقعی کجاست، چه کسانی آن را تجربه می‌کنند و الان برای حلش چه کاری انجام می‌دهند."],"links":[]},{"heading":"درباره رفتار واقعی سؤال کن","paragraphs":["به‌جای اینکه بپرسی «اگر چنین محصولی بود استفاده می‌کردی؟» سراغ اتفاق‌های واقعی برو: آخرین بار چه زمانی با این مشکل روبه‌رو شدی؟ چه راهی را امتحان کردی؟ چقدر وقت یا پول برایش از دست رفت؟","جوابی مثل «ایده جالبی است» هنوز نشانه کافی نیست. چیزی که اهمیت دارد رفتاری است که نشان بدهد مسئله واقعاً برای آن فرد هزینه دارد."],"links":[]},{"heading":"هزینه فقط پول نیست","paragraphs":["زمان تلف‌شده، استرس، خطای انسانی، عقب افتادن کار یا مجبور شدن به استفاده از چند ابزار هم هزینه‌اند. مسئله‌ای که هیچ هزینه قابل لمس ندارد معمولاً فوریت کمی دارد و قانع کردن کاربر برای تغییر رفتارش سخت‌تر می‌شود."],"links":[]},{"heading":"راه‌حل فعلی کاربر را پیدا کن","paragraphs":["فایل اکسل، گروه تلگرام، یادداشت دستی یا یک فرایند خسته‌کننده ممکن است رقیب واقعی محصول تو باشد. اگر مردم با وجود درد هیچ کاری برای حل مسئله نمی‌کنند، باید بفهمی چرا؛ شاید مسئله آن‌قدر مهم نیست یا هزینه تغییر از درد فعلی بیشتر است."],"links":[]},{"heading":"MVP را برای جواب دادن به یک سؤال بساز","paragraphs":["برای نسخه اولیه یک فرضیه مرکزی انتخاب کن. قرار نیست همه چیز را ثابت کنی. کافی است بفهمی آیا گروه مشخصی از کاربران حاضرند برای حل یک مسئله مشخص رفتارشان را تغییر دهند یا نه.","هدف MVP ساخت نسخه ناقص محصول نهایی نیست؛ ساخت کوچک‌ترین چیزی است که یک سؤال مهم را با کمترین هزینه جواب بدهد."],"links":[]}]}'::jsonb,'اعتبارسنجی مسئله پیش از ساخت MVP','ساخت محصول','2026-09-14T19:17:31Z'::timestamp),
 ('legacy:get-useful-user-feedback','get-useful-user-feedback','بازخورد خوب چه شکلی است و چطور از تعریف‌های مودبانه عبور کنیم؟','اگر سؤال اشتباه بپرسی، احتمالاً جواب‌های دلگرم‌کننده می‌گیری نه اطلاعاتی که بتوان با آن تصمیم ساخت. بازخورد مفید باید به رفتار و تجربه واقعی نزدیک باشد.','users',5,'{"format":"sections-v1","sections":[{"heading":"","paragraphs":["بازخورد گرفتن ساده به نظر می‌رسد، اما اگر سؤال اشتباه بپرسیم جواب‌هایی می‌گیریم که بیشتر برای دلگرمی خوب‌اند تا تصمیم‌گیری. «به نظرت خوبه؟» معمولاً جواب «آره، جالبه» تولید می‌کند و چیز زیادی درباره محصول نمی‌گوید."],"links":[]},{"heading":"به‌جای نظر کلی، درباره تجربه مشخص بپرس","paragraphs":["کجای کار گیج‌کننده بود؟ برای انجام این کار انتظار داشتی چه اتفاقی بیفتد؟ اگر این قابلیت نبود چه می‌کردی؟ آیا حاضر بودی دوباره از محصول استفاده کنی؟ سؤال‌هایی که به رفتار و انتخاب واقعی نزدیک‌اند اطلاعات خیلی بیشتری می‌دهند."],"links":[]},{"heading":"تعریف را با تقاضا اشتباه نگیر","paragraphs":["اینکه کسی از ظاهر محصول تعریف کند به معنی نیاز داشتن به آن نیست. بازخورد مهم‌تر جایی است که کاربر حاضر باشد برای ادامه استفاده زمان بگذارد، اطلاعات وارد کند، همکارش را دعوت کند یا حتی پول پرداخت کند."],"links":[]},{"heading":"بازخوردهای تکرارشونده را جدی‌تر بگیر","paragraphs":["یک نظر عجیب می‌تواند فقط سلیقه یک نفر باشد. وقتی چند کاربر مستقل در یک نقطه گیر می‌کنند یا یک خواسته را با زبان‌های مختلف تکرار می‌کنند، آنجا احتمالاً چیزی در تجربه یا پیام محصول نیاز به اصلاح دارد."],"links":[]},{"heading":"همه بازخوردها را اجرا نکن","paragraphs":["کاربر بهترین منبع برای فهم مشکل است، اما همیشه بهترین طراح راه‌حل نیست. اول ریشه بازخورد را پیدا کن؛ بعد تصمیم بگیر چه تغییری با جهت محصول هم‌خوان است."],"links":[]}]}'::jsonb,'چطور بازخورد مفید کاربران بگیریم؟','کاربر و بازخورد','2026-09-14T19:17:31Z'::timestamp),
 ('legacy:pre-launch-product-checklist','pre-launch-product-checklist','قبل از انتشار محصول چه چیزهایی را واقعاً باید چک کنیم؟','انتشار خوب فقط فشار دادن دکمه Deploy نیست. چند بررسی ساده روی پیام، مسیر کاربر، اندازه‌گیری و پشتیبانی می‌تواند شروع محصول را بسیار قابل‌فهم‌تر کند.','operations',6,'{"format":"sections-v1","sections":[{"heading":"","paragraphs":["قبل از انتشار، وسوسه اصلی این است که چند قابلیت دیگر هم اضافه کنیم. اما بیشتر دردسرهای روز اول از کمبود قابلیت نمی‌آیند؛ از نامشخص بودن مسیر کاربر، پیام محصول و آماده نبودن تیم برای دیدن و فهمیدن رفتار واقعی کاربران می‌آیند."],"links":[]},{"heading":"قول اصلی محصول را دوباره بخوان","paragraphs":["صفحه اول باید در چند ثانیه بگوید محصول برای چه کسی است و چه کاری را ساده‌تر می‌کند. اگر هنوز برای توضیح محصول به یک پاراگراف طولانی نیاز داری، قبل از انتشار روی پیام کار کن؛ نه روی یک قابلیت تازه."],"links":[]},{"heading":"مسیر اصلی را از اول تا آخر برو","paragraphs":["ثبت‌نام، اولین کار مهم، خطاها، ایمیل‌ها و خروجی نهایی را مثل یک کاربر تازه امتحان کن. لازم نیست همه حالت‌های عجیب را پوشش بدهی؛ اول مطمئن شو مسیر اصلی سالم، سریع و قابل فهم است."],"links":[]},{"heading":"بدان چه چیزی را اندازه می‌گیری","paragraphs":["از قبل مشخص کن موفقیت هفته اول را با چه سیگنالی می‌سنجی. تعداد ثبت‌نام به‌تنهایی کافی نیست. فعال شدن، انجام کار اصلی، بازگشت دوباره یا درخواست پشتیبانی معمولاً اطلاعات مفیدتری می‌دهند."],"links":[]},{"heading":"انتشار را شروع یادگیری ببین","paragraphs":["راه دریافت بازخورد را باز بگذار و یک کانال مشخص برای گفت‌وگو با کاربران داشته باش. انتشار پایان ساخت نیست؛ لحظه‌ای است که حدس‌ها برای اولین بار با رفتار واقعی روبه‌رو می‌شوند. هدف هفته اول جمع کردن پاسخ است، نه ثابت کردن اینکه از اول همه‌چیز درست بوده."],"links":[]}]}'::jsonb,'چک‌لیست پیش از انتشار محصول','کار تیم و اجرا','2026-09-14T20:18:21Z'::timestamp),
 ('legacy:pricing-an-early-product','pricing-an-early-product','قیمت‌گذاری محصول تازه را از کجا شروع کنیم؟','برای محصول تازه معمولاً قیمت کاملاً درست وجود ندارد. بهتر است با یک نقطه شروع منطقی وارد بازار شوی و قیمت را با رفتار واقعی مشتری اصلاح کنی.','growth',6,'{"format":"sections-v1","sections":[{"heading":"","paragraphs":["قیمت‌گذاری در شروع سخت است چون هنوز داده زیادی نداری. اگر خیلی پایین شروع کنی ممکن است ارزش محصول را کم نشان بدهی و اگر خیلی بالا بروی شاید فرصت یادگیری را از دست بدهی. بنابراین بهتر است قیمت اولیه را یک فرضیه ببینی، نه حکم نهایی."],"links":[]},{"heading":"ارزش را قبل از هزینه ببین","paragraphs":["هزینه ساخت معیار خوبی برای قیمت نیست. مهم‌تر این است که محصول چقدر زمان، پول، ریسک یا دردسر برای مشتری کم می‌کند. مشتری برای ساعت‌های برنامه‌نویسی تو پول نمی‌دهد؛ برای تغییری که در کارش ایجاد می‌شود پول می‌دهد."],"links":[]},{"heading":"همه مشتری‌ها را یکی نبین","paragraphs":["یک ابزار ممکن است برای فریلنسر ارزش محدودی داشته باشد اما برای یک تیم ده‌نفره هزینه واقعی را کم کند. اگر ارزش بین گروه‌ها فرق دارد، بسته‌ها و محدودیت‌های هر پلن هم می‌توانند فرق داشته باشند."],"links":[]},{"heading":"با انتخاب‌های ساده شروع کن","paragraphs":["در بسیاری از محصولات، یک پلن ورودی، یک پلن اصلی و یک گزینه حرفه‌ای برای شروع کافی است. پیچیدگی زیاد در قیمت‌گذاری، مخصوصاً وقتی داده نداری، فقط فهم رفتار مشتری را سخت‌تر می‌کند."],"links":[]},{"heading":"قیمت را با شواهد اصلاح کن","paragraphs":["اعتراض‌ها، نرخ تبدیل و نوع مشتریانی که می‌خرند را ثبت کن. تخفیف می‌تواند برای آزمایش مفید باشد، اما نباید تنها دلیل خرید شود. قیمت باید با داده واقعی بهتر شود، نه با اضطراب قبل از هر فروش."],"links":[]}]}'::jsonb,'قیمت‌گذاری محصول تازه را از کجا شروع کنیم؟','رشد و عرضه','2026-09-14T20:18:21Z'::timestamp),
 ('legacy:find-first-100-users','find-first-100-users','اولین ۱۰۰ کاربر را از کجا پیدا کنیم؟','اولین کاربران معمولاً از یک کمپین بزرگ نمی‌آیند؛ از جایی می‌آیند که مسئله‌شان را می‌شناسی، می‌توانی مستقیم با آن‌ها حرف بزنی و سریع یاد بگیری.','growth',6,'{"format":"sections-v1","sections":[{"heading":"","paragraphs":["در شروع، هدف اصلی رسیدن به بیشترین آدم ممکن نیست. باید به آدم‌هایی برسی که مسئله را جدی‌تر حس می‌کنند و حاضرند تجربه‌شان را با تو در میان بگذارند. همین کاربران اولیه بیشترین کمک را برای پیدا کردن پیام، محصول و کانال جذب مناسب می‌کنند."],"links":[]},{"heading":"از نزدیک‌ترین جامعه مرتبط شروع کن","paragraphs":["گروه‌ها، انجمن‌ها، مشتری‌های قبلی، همکارها و جامعه‌های تخصصی معمولاً از تبلیغ عمومی برای شروع بهترند، چون زمینه گفت‌وگو از قبل وجود دارد و مسئله برای اعضای آن جمع آشناست."],"links":[]},{"heading":"پیام را شخصی اما کوتاه نگه دار","paragraphs":["توضیح بده چرا فکر کردی محصول ممکن است برای آن فرد مفید باشد. پیام بلند و عمومی شبیه تبلیغ دیده می‌شود؛ اشاره مشخص به مسئله احتمال پاسخ را بیشتر می‌کند."],"links":[]},{"heading":"کاربر اولیه را فقط عدد نبین","paragraphs":["ده کاربری که چند بار برمی‌گردند و درباره محصول حرف می‌زنند از صد ثبت‌نام بی‌تعامل ارزشمندترند. در این مرحله کیفیت رابطه با کاربر از اندازه نمودار مهم‌تر است."],"links":[]},{"heading":"از هر کاربر یک مسیر یادگیری بساز","paragraphs":["بفهم از کجا آمده، چرا امتحان کرده، کجا گیر کرده و چه چیزی باعث شده دوباره برگردد. اگر این اطلاعات را منظم ثبت کنی، الگوها کم‌کم نشان می‌دهند کدام کانال و کدام پیام برای جذب کاربر بعدی ارزش بیشتری دارد."],"links":[]}]}'::jsonb,'اولین ۱۰۰ کاربر را از کجا پیدا کنیم؟','رشد و عرضه','2026-09-14T20:18:21Z'::timestamp),
 ('legacy:landing-page-traffic-no-signups','landing-page-traffic-no-signups','صفحه معرفی محصول چرا بازدید دارد ولی ثبت‌نام نه؟','وقتی صفحه بازدید می‌گیرد اما کسی قدم بعدی را برنمی‌دارد، مشکل همیشه ترافیک نیست. پیام نامشخص، اعتماد کم یا CTA ضعیف می‌تواند کاربر را متوقف کند.','marketing',5,'{"format":"sections-v1","sections":[{"heading":"","paragraphs":["اولین واکنش به تبدیل پایین معمولاً آوردن بازدید بیشتر است. اما اگر صفحه برای مخاطب فعلی روشن و قانع‌کننده نباشد، ترافیک بیشتر فقط مشکل را بزرگ‌تر می‌کند. قبل از هزینه کردن برای جذب، ببین صفحه واقعاً به سؤال‌های کاربر جواب می‌دهد یا نه."],"links":[]},{"heading":"تیتر را از زاویه کاربر بخوان","paragraphs":["تیتر باید نتیجه یا مسئله را روشن کند. اسم فناوری، شعار برند یا عبارت‌های کلی معمولاً برای کسی که تازه رسیده کافی نیست. مخاطب باید بفهمد این صفحه چرا به او مربوط است."],"links":[]},{"heading":"یک اقدام اصلی داشته باش","paragraphs":["وقتی صفحه هم‌زمان پنج دکمه مهم دارد، کاربر نمی‌داند قدم بعدی چیست. یک اقدام اصلی را برجسته کن و بقیه مسیرها را از نظر بصری عقب‌تر ببر."],"links":[]},{"heading":"اعتماد را قبل از درخواست بساز","paragraphs":["نمونه خروجی، توضیح فرایند، پاسخ به نگرانی‌های رایج یا تجربه کاربران واقعی می‌تواند فاصله بین علاقه و اقدام را کم کند. کاربر قبل از دادن ایمیل یا پول دنبال نشانه‌ای است که ریسک تصمیمش را کمتر کند."],"links":[]},{"heading":"تغییرها را یکی‌یکی آزمایش کن","paragraphs":["فرم طولانی و مبهم بودن مرحله بعد را هم بررسی کن. اگر هم‌زمان تیتر، قیمت، فرم و CTA را عوض کنی نمی‌فهمی چه چیزی اثر داشته. از مهم‌ترین فرضیه شروع کن و نتیجه را ثبت کن."],"links":[]}]}'::jsonb,'صفحه معرفی محصول چرا بازدید دارد ولی ثبت‌نام نه؟','معرفی و بازاریابی','2026-09-14T20:18:21Z'::timestamp),
 ('legacy:why-users-drop-during-onboarding','why-users-drop-during-onboarding','چرا کاربران در همان شروع محصول رها می‌کنند؟','آنبوردینگ خوب تور کامل قابلیت‌ها نیست. باید کاربر را با کمترین اصطکاک به اولین نتیجه قابل لمس برساند؛ جایی که بفهمد چرا باید ادامه بدهد.','users',5,'{"format":"sections-v1","sections":[{"heading":"","paragraphs":["خیلی از محصولات در اولین ورود همه چیز را توضیح می‌دهند، اما کاربر هنوز نمی‌داند از کجا شروع کند. مشکل کمبود آموزش نیست؛ فاصله زیاد تا اولین نتیجه است. هر مرحله اضافه قبل از رسیدن به ارزش، احتمال رها کردن را بیشتر می‌کند."],"links":[]},{"heading":"اولین نتیجه را تعریف کن","paragraphs":["مشخص کن کاربر بعد از چند دقیقه باید چه چیزی ببیند یا انجام دهد تا ارزش محصول را حس کند. آنبوردینگ را حول همان نقطه طراحی کن، نه حول فهرست قابلیت‌هایی که ساخته‌ای."],"links":[]},{"heading":"اطلاعات را وقتی لازم است بده","paragraphs":["آموزش هر قابلیت در شروع حافظه کاربر را پر می‌کند. توضیح را نزدیک همان لحظه‌ای بده که کاربر به آن نیاز دارد. راهنمای درست در زمان درست از ده اسلاید آموزشی مؤثرتر است."],"links":[]},{"heading":"ورودی‌های غیرضروری را عقب بینداز","paragraphs":["هر سؤال یا تنظیمی که برای رسیدن به نتیجه اول ضروری نیست می‌تواند بعداً تکمیل شود. سرعت تجربه اولیه معمولاً مهم‌تر از کامل بودن پروفایل است."],"links":[]},{"heading":"نقطه رها کردن را اندازه بگیر","paragraphs":["صفحه خالی بدون راهنما را هم جدی بگیر؛ نمونه، پیشنهاد قدم بعدی یا داده آزمایشی می‌تواند شروع را قابل فهم کند. فقط نرخ تکمیل آنبوردینگ را نبین؛ ببین کاربران دقیقاً در کدام مرحله خارج می‌شوند و قبل از خروج چه کاری انجام داده‌اند."],"links":[]}]}'::jsonb,'چرا کاربران در همان شروع محصول رها می‌کنند؟','کاربر و بازخورد','2026-09-14T20:18:21Z'::timestamp),
 ('legacy:metrics-that-matter-for-early-products','metrics-that-matter-for-early-products','برای محصول تازه چه متریک‌هایی واقعاً مهم‌اند؟','داشبورد پر از عدد لزوماً تصمیم بهتر نمی‌سازد. در شروع چند متریک نزدیک به ارزش واقعی محصول، از ده‌ها شاخص سطحی مفیدترند.','growth',6,'{"format":"sections-v1","sections":[{"heading":"","paragraphs":["وقتی ابزارهای تحلیل را وصل می‌کنی خیلی سریع ده‌ها عدد در دسترس قرار می‌گیرد. خطر این است که رشد هر عددی را پیشرفت فرض کنیم، حتی وقتی ربطی به ارزش واقعی محصول ندارد. متریک خوب باید به یک تصمیم کمک کند."],"links":[]},{"heading":"یک رفتار مرکزی پیدا کن","paragraphs":["مشخص کن کاربری که ارزش محصول را می‌گیرد چه کاری انجام می‌دهد. ارسال اولین فاکتور، ساخت اولین پروژه یا دعوت اولین هم‌تیمی می‌تواند نمونه باشد. این رفتار از بازدید یا ثبت‌نام خام معنی بیشتری دارد."],"links":[]},{"heading":"فعال شدن را از ثبت‌نام جدا کن","paragraphs":["ثبت‌نام فقط ورود به قیف است. مهم این است چند نفر به رفتار اصلی می‌رسند و چقدر سریع به آن می‌رسند. اگر فاصله زیاد است، احتمالاً تجربه اولیه نیاز به اصلاح دارد."],"links":[]},{"heading":"بازگشت را کنار جذب ببین","paragraphs":["اگر هر هفته کاربر جدید می‌آوری اما قبلی‌ها برنمی‌گردند، مشکل را با تبلیغ بیشتر حل نمی‌کنی. نرخ بازگشت معمولاً یکی از شفاف‌ترین نشانه‌ها برای فهمیدن ارزش واقعی محصول است."],"links":[]},{"heading":"متریک را به تصمیم وصل کن","paragraphs":["قبل از دنبال کردن یک عدد بپرس اگر بالا یا پایین رفت چه کاری متفاوت انجام می‌دهی. اگر هیچ تصمیمی تغییر نمی‌کند، احتمالاً آن عدد فعلاً اولویت ندارد. تعریف متریک‌ها را هم ثابت نگه دار تا بتوانی هفته‌ها را با هم مقایسه کنی."],"links":[]}]}'::jsonb,'برای محصول تازه چه متریک‌هایی واقعاً مهم‌اند؟','رشد و عرضه','2026-09-14T20:18:21Z'::timestamp),
 ('legacy:ship-consistently-with-a-small-team','ship-consistently-with-a-small-team','چطور با تیم کوچک منظم منتشر کنیم بدون اینکه فرسوده شویم؟','سرعت انتشار از فشار دائمی نمی‌آید. تیم‌های کوچک وقتی بهتر پیش می‌روند که دامنه کار را محدود کنند و ریتمی بسازند که واقعاً قابل تکرار باشد.','operations',6,'{"format":"sections-v1","sections":[{"heading":"","paragraphs":["برای تیم کوچک، هر قابلیت بزرگ می‌تواند چند هفته تمرکز را بگیرد. اگر هم‌زمان چند مسیر باز باشد، زمان زیادی بین جابه‌جایی کارها، بازبینی و تصمیم‌های نیمه‌کاره از بین می‌رود. سرعت واقعی بیشتر از تمرکز می‌آید تا از شلوغ بودن تقویم."],"links":[]},{"heading":"اندازه انتشار را کوچک کن","paragraphs":["به‌جای اینکه چند هفته منتظر نسخه کامل بمانی، بخش مستقلی را پیدا کن که بتواند زودتر ارزش ایجاد کند و بازخورد بگیرد. انتشار کوچک‌تر هم ریسک را کم می‌کند و هم یادگیری را جلو می‌اندازد."],"links":[]},{"heading":"کارهای باز را محدود کن","paragraphs":["شروع کردن آسان است، تمام کردن سخت‌تر. تعداد کم کارهای هم‌زمان تمرکز را بیشتر و زمان تحویل را کوتاه‌تر می‌کند. لازم نیست همه ایده‌ها همین هفته وارد اجرا شوند."],"links":[]},{"heading":"تصمیم‌های تکراری را استاندارد کن","paragraphs":["چک‌لیست انتشار، الگوی PR، تعریف Done و چند قاعده ساده طراحی، انرژی ذهنی تیم را برای مسئله‌های مهم‌تر نگه می‌دارند. هر تصمیمی که مرتب تکرار می‌شود نامزد خوبی برای استاندارد شدن است."],"links":[]},{"heading":"ریتمی انتخاب کن که دوام بیاورد","paragraphs":["زمان مشخصی برای خواندن بازخورد و داده بعد از انتشار بگذار. اگر هر نسخه با اضافه‌کاری تمام شود، سرعت فعلی واقعی نیست. ریتم خوب ریتمی است که بتوانی ماه‌ها تکرارش کنی بدون اینکه کیفیت یا انرژی تیم فرو بریزد."],"links":[]}]}'::jsonb,'انتشار منظم محصول با تیم کوچک','کار تیم و اجرا','2026-09-14T20:18:21Z'::timestamp)
) AS v(id,slug,title,excerpt,category,minutes,content,seoTitle,categoryLabel,publishedAt)
WHERE NOT EXISTS (
 SELECT 1 FROM "articles" a WHERE a."slug"=v.slug OR a."legacySlug"=v.slug
);

-- Preserve the existing cover/asset association independently of the article JSON.
INSERT INTO "article_media" ("id","articleId","url","role","altText","sortOrder")
SELECT 'article-cover-' || md5("id" || "coverImage"), "id", "coverImage",
 'cover', "title", 0
FROM "articles" WHERE "coverImage" <> '';

-- Migrate prior legacy slugs to permanent redirects (never rewrite canonical URLs).
INSERT INTO "article_slug_aliases" ("slug","articleId")
SELECT "legacySlug","id" FROM "articles"
WHERE "legacySlug" IS NOT NULL AND "legacySlug" <> "slug";

-- The first revision is a complete baseline for imported/seeded content.
INSERT INTO "article_revisions" ("id","articleId","version","snapshot","actorAdminId","createdAt")
SELECT 'article-migration-' || md5("id"), "id", 1,
 jsonb_build_object('title',"title",'slug',"slug",'legacySlug',"legacySlug",
 'excerpt',"excerpt",'categoryKey',"categoryKey",'readTimeMinutes',"readTimeMinutes",
 'coverImage',"coverImage",'sections',"content"->'sections',
 'seoTitle',"seoTitle",'seoDescription',"seoDescription",'seoKeywords',"seoKeywords",
 'status',"status",'publishedAt',"publishedAt"),
 "updatedByAdminId","createdAt"
FROM "articles";
