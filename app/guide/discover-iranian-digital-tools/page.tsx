import Link from "next/link";
import type { Metadata } from "next";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getPublicSiteUrl } from "@/lib/site-url";
import { productCategories } from "@/lib/product-categories";
import { listQualifiedProductCategoryHubs } from "@/lib/seo/product-category-data";

export const dynamic = "force-dynamic";

const SITE_URL = getPublicSiteUrl();
const ARTICLE_PATH = "/guide/discover-iranian-digital-tools";
const ARTICLE_URL = SITE_URL + ARTICLE_PATH;
const ARTICLE_TITLE = "چطور محصولات دیجیتال ایرانی مناسب نیازمان را پیدا کنیم؟";
const ARTICLE_DESCRIPTION =
  "راهنمای کاربردی انتخاب و مقایسه محصولات دیجیتال ایرانی؛ از وب‌سایت‌ها و سرویس‌های SaaS تا ابزارهای آنلاین و اپلیکیشن‌ها، با معیارهای تناسب، هزینه، امنیت و پشتیبانی.";

export const metadata: Metadata = {
  title: ARTICLE_TITLE,
  description: ARTICLE_DESCRIPTION,
  alternates: { canonical: ARTICLE_URL },
  robots: { index: true, follow: true },
  openGraph: {
    title: ARTICLE_TITLE,
    description: ARTICLE_DESCRIPTION,
    url: ARTICLE_URL,
    siteName: "رواج",
    locale: "fa_IR",
    type: "article",
  },
  twitter: {
    card: "summary",
    title: ARTICLE_TITLE,
    description: ARTICLE_DESCRIPTION,
  },
};

const articleJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Article",
      "@id": ARTICLE_URL + "#article",
      headline: ARTICLE_TITLE,
      description: ARTICLE_DESCRIPTION,
      inLanguage: "fa-IR",
      datePublished: "2026-11-14",
      dateModified: "2026-11-14",
      mainEntityOfPage: { "@type": "WebPage", "@id": ARTICLE_URL },
      author: { "@id": SITE_URL + "#organization" },
      publisher: { "@id": SITE_URL + "#organization" },
      isPartOf: { "@id": SITE_URL + "#website" },
      articleSection: "راهنمای انتخاب و کشف محصولات دیجیتال",
      keywords: [
        "محصولات دیجیتال ایرانی",
        "معرفی محصولات دیجیتال",
        "ابزارهای آنلاین ایرانی",
        "سرویس SaaS ایرانی",
        "اپلیکیشن ایرانی",
        "انتخاب ابزار دیجیتال",
      ],
      about: [
        { "@type": "Thing", name: "محصولات دیجیتال ایرانی" },
        { "@type": "Thing", name: "ابزارهای آنلاین" },
        { "@type": "Thing", name: "نرم‌افزار به‌عنوان سرویس" },
      ],
    },
    {
      "@type": "BreadcrumbList",
      "@id": ARTICLE_URL + "#breadcrumb",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "راهنمای رواج", item: SITE_URL + "/guide" },
        { "@type": "ListItem", position: 3, name: "راهنمای انتخاب محصول دیجیتال", item: ARTICLE_URL },
      ],
    },
  ],
};

const comparisonRows = [
  ["تناسب با نیاز", "آیا محصول همان مسئله مشخص را حل می‌کند؟"],
  ["امکانات و محدودیت‌ها", "چه چیزی در نسخه فعلی وجود دارد و چه چیزی هنوز در راه است؟"],
  ["هزینه و دسترسی", "قیمت، دوره پرداخت، سقف استفاده و امکانات رایگان چیست؟"],
  ["داده و حریم خصوصی", "چه اطلاعاتی دریافت می‌شود و امکان خروجی یا حذف آن وجود دارد؟"],
  ["پشتیبانی و استمرار", "راهنما، راه ارتباطی و نشانه‌های به‌روزرسانی محصول چیست؟"],
];

export default async function DigitalProductDiscoveryGuidePage() {
  const qualifiedHubs = await listQualifiedProductCategoryHubs().catch(() => []);

  return (
    <main lang="fa" dir="rtl" className="min-h-screen bg-white text-right">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(articleJsonLd) }}
      />

      <div className="mx-auto w-full max-w-5xl px-4 pt-[104px] pb-10 sm:px-6 sm:pt-[128px] sm:pb-14 lg:px-8 xl:pt-[140px]">
        <nav aria-label="مسیر صفحه" className="mb-7 text-sm font-semibold text-slate-500">
          <ol className="flex flex-wrap items-center gap-2">
            <li><Link href="/" className="hover:text-violet-700">رواج</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link href="/guide" className="hover:text-violet-700">راهنمای رواج</Link></li>
            <li aria-hidden="true">/</li>
            <li className="text-slate-800" aria-current="page">انتخاب محصول دیجیتال</li>
          </ol>
        </nav>

        <article className="mx-auto max-w-4xl">
          <header className="border-b border-violet-100 pb-8 sm:pb-10">
            <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700">
              راهنمای کاربردی کشف محصولات
            </span>
            <h1 className="mt-5 text-3xl font-black leading-[1.55] tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">
              چطور محصولات دیجیتال ایرانی مناسب نیازمان را پیدا کنیم؟
            </h1>
            <p className="mt-5 text-base font-semibold leading-9 text-slate-600 sm:text-lg">
              برای پیدا کردن یک ابزار آنلاین، اپلیکیشن یا سرویس SaaS مناسب، از فهرست بلند محصولات شروع نکن؛
              از کاری شروع کن که می‌خواهی بهتر، سریع‌تر یا کم‌هزینه‌تر انجامش بدهی. این راهنما کمک می‌کند
              گزینه‌های ایرانی را هدفمند پیدا کنی، با معیارهای یکسان بسنجی و قبل از انتخاب، نکته‌های مهم را بررسی کنی.
            </p>
          </header>

          <div className="my-8 rounded-2xl border border-violet-100 bg-violet-50/70 p-5 sm:p-6">
            <h2 className="text-base font-black text-slate-950">خلاصه سریع</h2>
            <p className="mt-2 text-sm font-semibold leading-8 text-slate-700">
              مسئله‌ات را دقیق تعریف کن، دسته مناسب را پیدا کن، توضیحات و مرحله محصول را بخوان،
              یک کار واقعی را با آن امتحان کن و در پایان هزینه، محدودیت‌ها، امنیت داده و پشتیبانی را با گزینه‌های دیگر مقایسه کن.
            </p>
          </div>

          <section className="mt-10">
            <h2 className="text-2xl font-black text-slate-950 sm:text-3xl">۱. قبل از جست‌وجو، مسئله را دقیق تعریف کن</h2>
            <p className="mt-4 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              عبارت‌هایی مثل «یک ابزار مدیریت می‌خواهم» یا «به یک اپلیکیشن خوب نیاز دارم» برای انتخاب کافی نیستند.
              کاری را که می‌خواهی انجام دهی، مخاطب آن و نتیجه مورد انتظارت را روشن کن.
            </p>
            <ul className="mt-4 list-disc space-y-2 pr-6 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              <li>به‌جای «ابزار بازاریابی»، بنویس «می‌خواهم سرنخ‌های فروش را پیگیری کنم و بدانم هرکدام در چه مرحله‌ای هستند».</li>
              <li>به‌جای «اپلیکیشن طراحی»، مشخص کن «می‌خواهم اطلاعات حساس را پیش از انتشار از تصویر حذف کنم».</li>
              <li>مشخص کن استفاده‌کننده یک نفر است یا یک تیم؛ و آیا ابزار باید با سیستم‌های فعلی‌ات ارتباط داشته باشد.</li>
            </ul>
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-black text-slate-950 sm:text-3xl">۲. از دسته مناسب شروع کن</h2>
            <p className="mt-4 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              محصولات دیجیتال فقط اپلیکیشن موبایل نیستند. ممکن است راه‌حل تو یک وب‌سایت، سرویس SaaS،
              ابزار تخصصی یا نرم‌افزاری برای یک کار مشخص باشد. دسته‌ها کمک می‌کنند جست‌وجو را محدودتر کنی.
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {productCategories.map((category) => (
                <div key={category.slug} className="rounded-xl border border-slate-200 bg-white p-4">
                  <h3 className="font-black text-slate-900">{category.title}</h3>
                  <p className="mt-2 text-sm font-medium leading-7 text-slate-600">{category.description}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href="/categories#categories-hero-title"
                className="inline-flex rounded-xl bg-violet-700 px-4 py-3 text-sm font-black text-white transition hover:bg-violet-800"
              >
                مشاهده دسته‌بندی‌های رواج
              </Link>
              <Link href="/products" className="text-sm font-black text-violet-700 underline underline-offset-4 hover:text-violet-900">
                دیدن همه محصولات دیجیتال
              </Link>
            </div>
            {qualifiedHubs.length > 0 ? (
              <div className="mt-6 rounded-xl border border-slate-200 p-4">
                <h3 className="font-black text-slate-900">دسته‌های دارای صفحه معرفی مستقل</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {qualifiedHubs.map(({ hub, products }) => (
                    <Link
                      key={hub.slug}
                      href={hub.href}
                      className="rounded-full border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-black text-violet-800 hover:bg-violet-100"
                    >
                      {hub.title} ({products.length.toLocaleString("fa-IR")})
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-black text-slate-950 sm:text-3xl">۳. صفحه معرفی محصول را با دقت بررسی کن</h2>
            <p className="mt-4 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              توضیح کوتاه محصول را فقط به‌عنوان نقطه شروع ببین. دنبال پاسخ روشن برای این پرسش‌ها باش:
            </p>
            <ul className="mt-4 list-disc space-y-2 pr-6 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              <li>محصول دقیقاً چه مسئله‌ای را حل می‌کند و برای چه کسی ساخته شده است؟</li>
              <li>امکانات فعلی آن چیست و کدام قابلیت‌ها هنوز در حال توسعه‌اند؟</li>
              <li>محصول در چه مرحله‌ای است: در حال ساخت، آماده استفاده یا عرضه‌شده؟</li>
              <li>آیا وب‌سایت رسمی، راهنما، نمونه خروجی یا راه ارتباط با سازنده در دسترس است؟</li>
              <li>تاریخ به‌روزرسانی، شرایط استفاده و محدودیت‌های اعلام‌شده را می‌توانی پیدا کنی؟</li>
            </ul>
            <p className="mt-4 rounded-xl border-r-4 border-amber-400 bg-amber-50 p-4 text-sm font-semibold leading-8 text-slate-700">
              تعداد رأی، حمایت و گفت‌وگو در یک صفحه می‌تواند نشانه‌ای از توجه جامعه باشد؛ اما به‌تنهایی کیفیت،
              امنیت یا تناسب محصول با نیاز تو را ثابت نمی‌کند.
            </p>
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-black text-slate-950 sm:text-3xl">۴. محصول را با یک کار واقعی امتحان کن</h2>
            <p className="mt-4 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              اگر نسخه آزمایشی، دموی عمومی یا امکان استفاده رایگان وجود دارد، آن را با یک سناریوی واقعی خودت بسنج.
              صرفاً در صفحه‌ها نچرخ؛ یک کار را از ابتدا تا انتها انجام بده و نتیجه را ثبت کن.
            </p>
            <ul className="mt-4 list-disc space-y-2 pr-6 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              <li>آیا بدون راهنمایی طولانی می‌توانی کار اصلی را انجام دهی؟</li>
              <li>آیا خروجی با قالب و کیفیت موردنیازت سازگار است؟</li>
              <li>آیا سرعت، پایداری و تجربه کاربری در استفاده واقعی قابل قبول است؟</li>
              <li>اگر بخشی از کار انجام نشد، راهنما یا پشتیبانی قابل دسترس است؟</li>
            </ul>
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-black text-slate-950 sm:text-3xl">۵. هزینه، محدودیت و امنیت داده را کنار هم ببین</h2>
            <p className="mt-4 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              رایگان‌بودن شروع کار لزوماً به معنی کم‌هزینه‌بودن استفاده بلندمدت نیست. دوره پرداخت،
              سقف استفاده، امکانات پولی، هزینه اعضای تیم و امکان خروجی گرفتن از اطلاعات را بررسی کن.
            </p>
            <p className="mt-3 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              اگر قرار است اطلاعات شخصی، مالی یا داده مشتریان را وارد کنی، مجوزهای درخواستی،
              سیاست حریم خصوصی، محل و شیوه نگهداری داده و امکان حذف یا دریافت نسخه اطلاعات را بخوان.
              برای کارهای حساس، صرفاً به توضیح کوتاه صفحه معرفی اکتفا نکن.
            </p>
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-black text-slate-950 sm:text-3xl">۶. گزینه‌ها را با معیار یکسان مقایسه کن</h2>
            <p className="mt-4 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              دو یا سه گزینه را انتخاب کن و برای همه یک سناریوی یکسان در نظر بگیر. این جدول می‌تواند نقطه شروع مقایسه باشد:
            </p>
            <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[620px] border-collapse text-right text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="p-4 font-black text-slate-900">معیار</th>
                    <th className="p-4 font-black text-slate-900">چه چیزی را بررسی کنم؟</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map(([criterion, question]) => (
                    <tr key={criterion} className="border-t border-slate-200">
                      <th scope="row" className="p-4 font-black text-slate-800">{criterion}</th>
                      <td className="p-4 font-medium leading-7 text-slate-700">{question}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-black text-slate-950 sm:text-3xl">چند نمونه از محصولات منتشرشده در رواج</h2>
            <p className="mt-4 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              این نمونه‌ها کاربردهای متفاوتی را نشان می‌دهند؛ آن‌ها را پیشنهاد قطعی یا رتبه‌بندی کیفیت در نظر نگیر.
              برای تصمیم نهایی، جزئیات و وب‌سایت رسمی هر محصول را بررسی کن.
            </p>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <article className="rounded-2xl border border-slate-200 p-5">
                <span className="text-xs font-black text-violet-700">تور و نمایشگاه مجازی</span>
                <h3 className="mt-2 text-lg font-black text-slate-950">
                  <Link href={SITE_URL + "/products/toranj-virtual-exhibition"} className="hover:text-violet-700">نمایشگاه مجازی ترنج | TPAN</Link>
                </h3>
                <p className="mt-3 text-sm font-medium leading-7 text-slate-600">
                  نمونه‌ای برای بررسی ساخت تور و نمایشگاه مجازی و معرفی آنلاین کسب‌وکارها.
                </p>
              </article>
              <article className="rounded-2xl border border-slate-200 p-5">
                <span className="text-xs font-black text-violet-700">بازی و سرگرمی</span>
                <h3 className="mt-2 text-lg font-black text-slate-950">
                  <Link href={SITE_URL + "/products/کوییز-آف-ترونز-quiz-of-thrones"} className="hover:text-violet-700">کوییز آف ترونز | Quiz of Thrones</Link>
                </h3>
                <p className="mt-3 text-sm font-medium leading-7 text-slate-600">
                  نمونه‌ای از یک بازی آنلاین و رقابتی در سبک بازی‌های دانستنی.
                </p>
              </article>
              <article className="rounded-2xl border border-slate-200 p-5">
                <span className="text-xs font-black text-violet-700">ابزار کار با تصویر</span>
                <h3 className="mt-2 text-lg font-black text-slate-950">
                  <Link href={SITE_URL + "/products/پیکسبان-pixban"} className="hover:text-violet-700">پیکسبان | Pixban</Link>
                </h3>
                <p className="mt-3 text-sm font-medium leading-7 text-slate-600">
                  نمونه‌ای برای بررسی ابزار پنهان‌کردن اطلاعات حساس تصاویر با خروجی آفلاین.
                </p>
              </article>
            </div>
          </section>

          <section className="mt-10 rounded-2xl border border-violet-100 bg-violet-50/60 p-5 sm:p-7">
            <h2 className="text-2xl font-black text-slate-950">اگر هنوز محصول مناسب را پیدا نکرده‌ای</h2>
            <p className="mt-3 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              محصولات تازه را در بخش کشف هفتگی دنبال کن. اگر مسئله‌ای داری که هنوز راه‌حل مناسبی برایش پیدا نکرده‌ای،
              آن را در بخش نیازها ثبت کن تا دیگران هم بتوانند درباره‌اش بازخورد بدهند.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/weekly-discovery" className="rounded-xl bg-violet-700 px-4 py-3 text-sm font-black text-white hover:bg-violet-800">کشف هفتگی محصولات</Link>
              <Link href="/needs" className="rounded-xl border border-violet-200 bg-white px-4 py-3 text-sm font-black text-violet-800 hover:bg-violet-50">مشاهده و ثبت نیازها</Link>
              <Link href="/products" className="rounded-xl border border-violet-200 bg-white px-4 py-3 text-sm font-black text-violet-800 hover:bg-violet-50">همه محصولات</Link>
            </div>
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-black text-slate-950 sm:text-3xl">پرسش‌های رایج درباره انتخاب ابزار دیجیتال</h2>
            <div className="mt-5 space-y-3">
              <details className="rounded-xl border border-slate-200 p-4">
                <summary className="cursor-pointer font-black text-slate-900">آیا محصولی که رأی و حمایت بیشتری دارد، حتماً انتخاب بهتری است؟</summary>
                <p className="mt-3 text-sm font-medium leading-7 text-slate-700">
                  نه. این داده‌ها فقط بخشی از بازخورد جامعه‌اند. تناسب با مسئله، تجربه استفاده، امنیت، هزینه و پشتیبانی را جداگانه بررسی کن.
                </p>
              </details>
              <details className="rounded-xl border border-slate-200 p-4">
                <summary className="cursor-pointer font-black text-slate-900">آیا هر محصول معرفی‌شده در رواج از نظر کیفیت یا امنیت تأیید شده است؟</summary>
                <p className="mt-3 text-sm font-medium leading-7 text-slate-700">
                  معرفی در رواج جای بررسی مستقل را نمی‌گیرد. پیش از ثبت‌نام یا واردکردن اطلاعات حساس، شرایط استفاده، سیاست حریم خصوصی و وب‌سایت رسمی محصول را بخوان.
                </p>
              </details>
              <details className="rounded-xl border border-slate-200 p-4">
                <summary className="cursor-pointer font-black text-slate-900">از کجا محصولات دیجیتال ایرانی تازه را پیدا کنم؟</summary>
                <p className="mt-3 text-sm font-medium leading-7 text-slate-700">
                  از صفحه محصولات و دسته‌بندی‌ها شروع کن و برای دیدن معرفی‌های تازه‌تر، بخش کشف هفتگی رواج را دنبال کن.
                </p>
              </details>
            </div>
          </section>

          <footer className="mt-12 border-t border-slate-200 pt-7 text-sm font-semibold leading-8 text-slate-600">
            رواج مرجع معرفی و کشف محصولات دیجیتال ایران است. اطلاعات صفحه معرفی را با شرایط و مستندات رسمی سازنده تطبیق بده و محصولی را انتخاب کن که با نیاز واقعی تو سازگار است.
          </footer>
        </article>
      </div>
    </main>
  );
}
