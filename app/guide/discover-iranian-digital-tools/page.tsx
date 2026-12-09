import Link from "next/link";
import type { Metadata } from "next";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getPublicSiteUrl } from "@/lib/site-url";
import { productCategories } from "@/lib/product-categories";
import { listQualifiedProductCategoryHubs } from "@/lib/seo/product-category-data";
import { DISCOVERY_GUIDE_SEO_TITLE, DISCOVERY_GUIDE_SEO_DESCRIPTION } from "@/lib/seo/p2-page-metadata";
import { RAVAAJ_SOURCE_LIMITS } from "@/lib/seo/brand-facts";

export const dynamic = "force-dynamic";

const SITE_URL = getPublicSiteUrl();
const ARTICLE_PATH = "/guide/discover-iranian-digital-tools";
const ARTICLE_URL = SITE_URL + ARTICLE_PATH;
const ARTICLE_HEADLINE = "چطور محصولات دیجیتال ایرانی مناسب نیازمان را پیدا کنیم؟";
const ARTICLE_TITLE = DISCOVERY_GUIDE_SEO_TITLE;
const ARTICLE_DESCRIPTION = DISCOVERY_GUIDE_SEO_DESCRIPTION;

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

const productExamples = [
  {
    name: "نمایشگاه مجازی ترنج | TPAN",
    href: "/products/toranj-virtual-exhibition",
    category: "وب‌سایت و SaaS",
    need: "معرفی آنلاین فضا، محصولات یا غرفه‌های یک کسب‌وکار در قالب تور و نمایشگاه مجازی.",
    facts: [
      "ساخت تور و غرفه با آدرس اختصاصی",
      "نمایش تصاویر پانوراما، گالری عکس، متن، ویدیو و فایل PDF",
      "لینک‌های ارتباطی، آمار تفکیکی و نمایش سازگار با موبایل",
    ],
    check: "پیش از انتخاب، یک نمونه تور را روی موبایل و دسکتاپ ببین و کیفیت نمایش، روش ساخت غرفه، جزئیات آمار و شرایط استفاده را از وب‌سایت رسمی بررسی کن.",
    access: "هزینه و شرایط استفاده در معرفی رواج مشخص نشده است.",
    caveat: "شرایط ساخت غرفه، خروجی و امکانات هر طرح را از سازنده بپرس.",
  },
  {
    name: "کوییز آف ترونز | Quiz of Thrones",
    href: "/products/کوییز-آف-ترونز-quiz-of-thrones",
    category: "اپلیکیشن موبایل",
    need: "سرگرمی دانستنی و رقابت زمان‌دار با بازیکنان دیگر، به‌صورت دونفره یا گروهی.",
    facts: [
      "رقابت یک‌به‌یک و تورنمنت چندنفره",
      "دوئل و تورنمنت موضوعی و رقابت اختصاصی با دوستان",
      "پاسخ‌گویی زمان‌دار، امتیازدهی و نمایش آمار عملکرد",
    ],
    check: "پیش از انتخاب، تنوع موضوع‌ها، امکان پیدا کردن حریف در زمان استفاده، کیفیت اجرای مسابقه و شرایط دسترسی را با استفاده واقعی بررسی کن.",
    access: "قیمت و شرایط دسترسی در معرفی رواج مشخص نشده است.",
    caveat: "کیفیت رقابت آنلاین، روش ورود و محدودیت‌های دسترسی را تجربه کن.",
  },
  {
    name: "زرین‌چارت | ZarinChart",
    href: "/products/زرین-چارت",
    category: "ابزارها و خدمات آنلاین",
    need: "دیدن قیمت و نمودار طلا، دلار، تتر و سایر بازارهای پشتیبانی‌شده در یک محیط فارسی.",
    facts: [
      "نمودار تعاملی و تایم‌فریم‌های متنوع",
      "ابزارهای رسم و تحلیل تکنیکال",
      "دیدبان بازار و نسخه تحت وب سازگار با موبایل",
    ],
    check: "کیفیت و تازگی داده‌های قیمت، بازارهای پشتیبانی‌شده و امکانات رایگان و اشتراکی را در نسخه واقعی محصول بررسی کن.",
    access: "طبق معرفی رواج، مشاهده قیمت‌ها و نمودارهای اصلی رایگان است و بعضی امکانات به اشتراک نیاز دارند.",
    caveat: "نمایش داده بازار جایگزین بررسی مستقل و توصیه سرمایه‌گذاری نیست.",
  },
  {
    name: "فولیتا",
    href: "/products/فولیتا",
    category: "طراحی و تولید محتوا",
    need: "تبدیل ایده و موضوع به کتاب دیجیتال و عرضه آن در فروشگاه اختصاصی.",
    facts: [
      "تولید عنوان، فصل‌بندی و متن با هوش مصنوعی",
      "آماده‌سازی جلد و خروجی PDF",
      "ساخت فروشگاه اختصاصی و زمان‌بندی تولید کتاب",
    ],
    check: "پیش از انتخاب، کیفیت و صحت متن تولیدی، حقوق استفاده و محدودیت‌های پلن رایگان یا پولی را بررسی کن.",
    access: "طبق معرفی رواج، پلن رایگان خروجی PDF آزمایشی با واترمارک ارائه می‌دهد؛ شرایط کامل را در سایت رسمی بررسی کن.",
    caveat: "محتوای تولیدی با هوش مصنوعی نیازمند بازبینی انسانی است.",
  },
  {
    name: "پیکسبان | Pixban",
    href: "/products/پیکسبان-pixban",
    category: "اپلیکیشن موبایل",
    need: "پنهان‌کردن اطلاعات حساس در تصویر و اسکرین‌شات پیش از انتشار.",
    facts: [
      "تشخیص خودکار متن‌های تصویر",
      "پنهان‌سازی با کاور، پیکسل یا محو و امکان اصلاح دستی",
      "پردازش آفلاین روی دستگاه؛ نسخه معرفی‌شده رایگان برای Android",
    ],
    check: "روی چند تصویر واقعی خودت دقت تشخیص فارسی، پوشش کامل اطلاعات، خوانایی خروجی و سازگاری با دستگاه را آزمایش کن.",
    access: "طبق معرفی رواج، رایگان و قابل دریافت برای اندروید است.",
    caveat: "دقت تشخیص و کیفیت خروجی را روی نمونه‌های واقعی خودت بررسی کن.",
  },
];

const faqItems = [
  {
    question: "محصول دیجیتال چیست و SaaS چه تفاوتی با اپلیکیشن دارد؟",
    answer: "محصول دیجیتال نرم‌افزار یا خدمتی است که ارزش آن عمدتاً از طریق فناوری دیجیتال ارائه می‌شود. SaaS نرم‌افزاری است که به شکل سرویس آنلاین ارائه می‌شود؛ اپلیکیشن به برنامه کاربردی اشاره دارد و ممکن است نصب‌شدنی یا تحت وب باشد. این دو مفهوم می‌توانند هم‌پوشانی داشته باشند.",
  },
  {
    question: "برای پیدا کردن ابزار SaaS ایرانی چه اطلاعاتی را بررسی کنیم؟",
    answer: "ابتدا کاربرد موردنیاز را مشخص کنید و محصولات مرتبط را در فهرست رواج ببینید. سپس دسترسی تحت وب، مدل قیمت‌گذاری، تعداد کاربران مجاز، خروجی داده، حریم خصوصی، مستندات و پشتیبانی را در سایت رسمی هر ابزار بررسی کنید. وجود یک محصول در فهرست به معنی آزمون مستقل آن نیست.",
  },
  {
    question: "چطور دو محصول دیجیتال ایرانی را منصفانه مقایسه کنم؟",
    answer:
      "برای هر دو محصول یک کار واقعی و یکسان انتخاب کن. نتیجه، زمان انجام کار، محدودیت‌ها، هزینه، سازگاری و کیفیت پشتیبانی را با یک معیار ثابت بسنج و کنار هر نتیجه، منبع یا تجربه‌ای را که به آن تکیه کرده‌ای ثبت کن.",
  },
  {
    question: "اگر قیمت یا سیاست حریم خصوصی محصول منتشر نشده باشد چه کنم؟",
    answer:
      "آن مورد را نامشخص ثبت کن و از وب‌سایت رسمی یا سازنده سؤال کن. منتشرنشدن قیمت به معنی رایگان‌بودن و نبود توضیح حریم خصوصی به معنی امن‌بودن یا ناامن‌بودن محصول نیست.",
  },
  {
    question: "آیا رأی، حمایت یا رتبه محصول در رواج کیفیت آن را ثابت می‌کند؟",
    answer:
      "خیر. رأی، حمایت و گفت‌وگو نشانه‌هایی از توجه و تعامل جامعه‌اند، نه آزمون مستقل کیفیت، امنیت یا تناسب محصول با نیاز تو. پیش از انتخاب، محصول را در سناریوی واقعی خودت امتحان کن.",
  },
  {
    question: "از کجا محصولات دیجیتال ایرانی مناسب نیازم را پیدا کنم؟",
    answer:
      "برای پیدا کردن اپلیکیشن، وب‌سایت، SaaS یا ابزار آنلاین ایرانی، از فهرست محصولات رواج و دسته‌بندی‌های مرتبط شروع کن. گزینه‌ها را بر اساس کاربرد، امکانات و هزینه مقایسه کن. اگر راه‌حل مناسبی پیدا نکردی، نیازت را ثبت کن.",
  },
  {
    question: "اطلاعات معرفی محصولات رواج از کجا می‌آید؟",
    answer: RAVAAJ_SOURCE_LIMITS,
  },
];

const articleJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Article",
      "@id": ARTICLE_URL + "#article",
      headline: ARTICLE_HEADLINE,
      description: ARTICLE_DESCRIPTION,
      inLanguage: "fa-IR",
      datePublished: "2026-11-14",
      dateModified: "2026-11-22",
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
        "مقایسه محصولات دیجیتال ایرانی",
        "راهنمای انتخاب نرم‌افزار",
        "ابزارهای ایرانی",
      ],
      about: [
        { "@type": "Thing", name: "محصولات دیجیتال ایرانی" },
        { "@type": "Thing", name: "ابزارهای آنلاین" },
        { "@type": "Thing", name: "نرم‌افزار به‌عنوان سرویس" },
      ],
    },
    {
      "@type": "ItemList",
      "@id": ARTICLE_URL + "#product-examples",
      name: "نمونه‌های واقعی محصولات دیجیتال معرفی‌شده در رواج",
      numberOfItems: productExamples.length,
      itemListOrder: "https://schema.org/ItemListOrderUnordered",
      itemListElement: productExamples.map((example, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "Thing",
          name: example.name,
          url: SITE_URL + example.href,
        },
      })),
    },
    {
      "@type": "FAQPage",
      "@id": ARTICLE_URL + "#faq",
      mainEntity: faqItems.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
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
  ["تناسب با نیاز", "آیا محصول همان مسئله مشخص را برای کاربر موردنظر حل می‌کند؟"],
  ["امکانات و محدودیت‌ها", "کدام قابلیت‌ها اکنون در دسترس‌اند و کدام موارد هنوز وعده یا برنامه آینده‌اند؟"],
  ["هزینه و دسترسی", "قیمت، دوره پرداخت، سقف استفاده، امکانات رایگان و هزینه‌های جانبی چیست؟"],
  ["داده و حریم خصوصی", "چه داده‌ای دریافت می‌شود، کجا پردازش می‌شود و امکان حذف یا دریافت نسخه داده وجود دارد؟"],
  ["سازگاری و خروجی", "با دستگاه‌ها و ابزارهای فعلی سازگار است و می‌توانی فایل یا داده را خارج کنی؟"],
  ["پشتیبانی و استمرار", "راهنما، راه ارتباطی، سابقه به‌روزرسانی و مسیر گزارش مشکل چیست؟"],
  ["شواهد و تازگی اطلاعات", "آیا ادعاها در دموی واقعی، مستندات رسمی یا صفحه به‌روز محصول قابل بررسی‌اند؟"],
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
              برای کشف محصولات دیجیتال ایرانی از <Link href="/products" className="font-black text-violet-700 underline underline-offset-4">فهرست محصولات رواج</Link> و <Link href="/categories" className="font-black text-violet-700 underline underline-offset-4">دسته‌بندی‌ها</Link> شروع کن. مسئله‌ات را دقیق تعریف کن، توضیحات و مرحله محصول را بخوان،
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
              {productCategories.map((category) => {
                const qualifiedHub = qualifiedHubs.find(({ hub }) => hub.slug === category.slug)?.hub;
                return (
                  <Link
                    key={category.slug}
                    href={qualifiedHub?.href ?? "/categories"}
                    className="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-violet-300 hover:shadow-sm"
                  >
                    <h3 className="font-black text-slate-900 group-hover:text-violet-800">{category.title}</h3>
                    <p className="mt-2 text-sm font-medium leading-7 text-slate-600">{category.description}</p>
                    <span className="mt-3 inline-flex text-xs font-black text-violet-700">
                      {qualifiedHub ? "مشاهده محصولات این دسته" : "مشاهده همه دسته‌بندی‌ها"}
                    </span>
                  </Link>
                );
              })}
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

          <section className="mt-10" aria-labelledby="verified-product-examples">
            <h2 id="verified-product-examples" className="text-2xl font-black text-slate-950 sm:text-3xl">
              مقایسه سه نمونه واقعی از محصولات منتشرشده در رواج
            </h2>
            <p className="mt-4 text-sm font-medium leading-8 text-slate-700 sm:text-base">
              این سه محصول مسئله‌ها و دسته‌های متفاوتی دارند؛ بنابراین رقیب مستقیم یکدیگر یا رتبه‌بندی کیفیت نیستند.
              اطلاعات زیر از صفحه عمومی هر محصول در رواج بازبینی شده است. این معرفی‌ها آزمون مستقل کیفیت یا امنیت محسوب نمی‌شوند.
            </p>
            <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200" aria-label="جدول مقایسه کاربرد، دسترسی و موارد نیازمند بررسی">
              <table className="w-full min-w-[760px] border-collapse text-right text-sm">
                <caption className="p-4 text-right text-xs font-semibold leading-6 text-slate-600">
                  مقایسه بر اساس اطلاعات ثبت‌شده در رواج؛ این محصولات جایگزین مستقیم یکدیگر نیستند.
                  «نامشخص» به معنی رایگان یا فاقد محدودیت بودن نیست.
                </caption>
                <thead className="bg-slate-50">
                  <tr>
                    <th scope="col" className="p-3 font-black text-slate-900">محصول و منبع</th>
                    <th scope="col" className="p-3 font-black text-slate-900">مناسب چه کاری؟</th>
                    <th scope="col" className="p-3 font-black text-slate-900">هزینه و دسترسی اعلام‌شده</th>
                    <th scope="col" className="p-3 font-black text-slate-900">پیش از استفاده چه چیزی را بررسی کنیم؟</th>
                  </tr>
                </thead>
                <tbody>
                  {productExamples.map((example) => (
                    <tr key={example.href} className="border-t border-slate-200 align-top">
                      <th scope="row" className="p-3 font-black leading-7 text-violet-800">
                        <Link href={example.href} className="underline underline-offset-4 hover:text-violet-600">{example.name}</Link>
                      </th>
                      <td className="p-3 font-medium leading-7 text-slate-700">{example.need}</td>
                      <td className="p-3 font-medium leading-7 text-slate-700">{example.access}</td>
                      <td className="p-3 font-medium leading-7 text-slate-700">{example.caveat}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {productExamples.map((example) => (
                <article key={example.href} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <span className="inline-flex rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700">
                    {example.category}
                  </span>
                  <h3 className="mt-3 text-lg font-black text-slate-950">
                    <Link href={example.href} className="hover:text-violet-700">{example.name}</Link>
                  </h3>
                  <div className="mt-4">
                    <h4 className="text-sm font-black text-slate-900">برای چه نیازی؟</h4>
                    <p className="mt-2 text-sm font-medium leading-7 text-slate-600">{example.need}</p>
                  </div>
                  <div className="mt-4">
                    <h4 className="text-sm font-black text-slate-900">اطلاعات و قابلیت‌های درج‌شده در صفحه محصول</h4>
                    <ul className="mt-2 list-disc space-y-1 pr-5 text-sm font-medium leading-7 text-slate-600">
                      {example.facts.map((fact) => <li key={fact}>{fact}</li>)}
                    </ul>
                  </div>
                  <div className="mt-4 rounded-xl bg-slate-50 p-4">
                    <h4 className="text-sm font-black text-slate-900">پیش از انتخاب چه چیزی را بررسی کنی؟</h4>
                    <p className="mt-2 text-sm font-medium leading-7 text-slate-600">{example.check}</p>
                  </div>
                  <Link
                    href={example.href}
                    className="mt-4 inline-flex text-sm font-black text-violet-700 underline decoration-violet-200 underline-offset-4 hover:text-violet-900"
                  >
                    مشاهده جزئیات و منبع اطلاعات محصول
                  </Link>
                </article>
              ))}
            </div>
            <p className="mt-4 rounded-xl border-r-4 border-amber-400 bg-amber-50 p-4 text-sm font-semibold leading-8 text-slate-700">
              قیمت، شرایط استفاده و سیاست حریم خصوصی را فقط از منبع رسمی و به‌روز محصول بررسی کن.
              اگر اطلاعاتی منتشر نشده، آن را «نامشخص» در نظر بگیر؛ از نبود اطلاعات، رایگان‌بودن یا امنیت محصول را نتیجه نگیر.
            </p>
            <p className="mt-3 text-xs font-semibold text-slate-500">
              تاریخ بازبینی اطلاعات این نمونه‌ها در صفحه‌های عمومی رواج: ۱۷ نوامبر ۲۰۲۶.
            </p>
          </section>

          <section className="mt-10 rounded-2xl border border-slate-200 p-5 sm:p-7" aria-labelledby="evidence-checklist">
            <h2 id="evidence-checklist" className="text-xl font-black text-slate-950 sm:text-2xl">
              چه چیزی را برای تصمیم‌گیری، شاهد قابل اتکا بدانیم؟
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4">
                <h3 className="font-black text-slate-900">قابلیت‌ها</h3>
                <p className="mt-2 text-sm font-medium leading-7 text-slate-600">دموی قابل اجرا، مستندات یا توضیح دقیق و به‌روز سازنده را بررسی کن؛ فهرست قابلیت‌ها به‌تنهایی اثبات عملکرد نیست.</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <h3 className="font-black text-slate-900">قیمت و محدودیت‌ها</h3>
                <p className="mt-2 text-sm font-medium leading-7 text-slate-600">صفحه قیمت و شرایط استفاده را ببین و سقف‌ها، دوره پرداخت و هزینه‌های جانبی را ثبت کن.</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <h3 className="font-black text-slate-900">حریم خصوصی و امنیت</h3>
                <p className="mt-2 text-sm font-medium leading-7 text-slate-600">سیاست حریم خصوصی، مجوزهای درخواستی و توضیح فنی شیوه پردازش و نگهداری داده را بخوان؛ به یک عبارت تبلیغاتی اکتفا نکن.</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <h3 className="font-black text-slate-900">پشتیبانی و تازگی</h3>
                <p className="mt-2 text-sm font-medium leading-7 text-slate-600">راه تماس رسمی، مستندات راهنما و تاریخ آخرین به‌روزرسانی یا تغییرات محصول را بررسی کن.</p>
              </div>
            </div>
          </section>

          <section className="mt-10 rounded-2xl border border-violet-100 bg-violet-50/60 p-5 sm:p-7" aria-labelledby="next-discovery-steps">
            <h2 id="next-discovery-steps" className="text-2xl font-black text-slate-950">
              قدم بعدی را از مسیر مناسب بردار
            </h2>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <div className="rounded-xl border border-violet-100 bg-white p-4">
                <h3 className="font-black text-slate-900">اگر دنبال راه‌حل برای نیاز خودت هستی</h3>
                <p className="mt-2 text-sm font-medium leading-7 text-slate-600">دسته‌ها و محصولات را مرور کن، نمونه‌های تازه را ببین و اگر راه‌حل مناسبی پیدا نکردی، مسئله را ثبت کن.</p>
                <ul className="mt-3 space-y-2 text-sm font-black text-violet-700">
                  <li><Link href="/categories" className="underline underline-offset-4">مرور دسته‌بندی‌های محصولات</Link></li>
                  <li><Link href="/products" className="underline underline-offset-4">همه محصولات دیجیتال</Link></li>
                  <li><Link href="/guide/digital-product-report" className="underline underline-offset-4">آمار محصولات و نیازهای عمومی ثبت‌شده در رواج</Link></li>
                  <li><Link href="/weekly-discovery" className="underline underline-offset-4">کشف هفتگی محصولات تازه</Link></li>
                  <li><Link href="/needs" className="underline underline-offset-4">دیدن یا ثبت نیازهای واقعی</Link></li>
                </ul>
              </div>
              <div className="rounded-xl border border-violet-100 bg-white p-4">
                <h3 className="font-black text-slate-900">اگر خودت سازنده محصول هستی</h3>
                <p className="mt-2 text-sm font-medium leading-7 text-slate-600">برای اعتبارسنجی مسئله، شفاف‌کردن معرفی و آماده‌سازی لانچ، این راهنماهای تکمیلی را دنبال کن.</p>
                <ul className="mt-3 space-y-2 text-sm font-black text-violet-700">
                  <li><Link href="/blog/validate-problem-before-mvp" className="underline underline-offset-4">اعتبارسنجی مسئله پیش از ساخت MVP</Link></li>
                  <li><Link href="/blog/introduce-your-product-clearly" className="underline underline-offset-4">معرفی شفاف محصول دیجیتال</Link></li>
                  <li><Link href="/launch" className="underline underline-offset-4">راهنمای لانچ و رشد محصول</Link></li>
                  <li><Link href="/guide" className="underline underline-offset-4">همه راهنماهای رواج</Link></li>
                </ul>
              </div>
            </div>
          </section>

          <section className="mt-10" aria-labelledby="product-choice-faq">
            <h2 id="product-choice-faq" className="text-2xl font-black text-slate-950 sm:text-3xl">
              پرسش‌های رایج درباره انتخاب ابزار دیجیتال
            </h2>
            <div className="mt-5 space-y-3">
              {faqItems.map((item) => (
                <details key={item.question} className="rounded-xl border border-slate-200 p-4">
                  <summary className="cursor-pointer font-black text-slate-900">{item.question}</summary>
                  <p className="mt-3 text-sm font-medium leading-7 text-slate-700">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>

          <footer className="mt-12 border-t border-slate-200 pt-7 text-sm font-semibold leading-8 text-slate-600">
            {RAVAAJ_SOURCE_LIMITS} برای شناخت رواج، <Link href="/about" className="font-bold text-violet-700 underline underline-offset-4">درباره رواج</Link> و <Link href="/faq" className="font-bold text-violet-700 underline underline-offset-4">پرسش‌های متداول</Link> را ببین.
          </footer>
        </article>
      </div>
    </main>
  );
}
