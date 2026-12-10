import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  FlaskConical,
  MessageSquareText,
  Rocket,
  Search,
  Sparkles,
  UsersRound,
} from "lucide-react";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getPublicSiteUrl } from "@/lib/site-url";
import { listPublicBlogSlugs } from "@/lib/blog/article-store";
import { resolvePublicLaunchLinks } from "@/lib/seo/blog-links";

export const dynamic = "force-dynamic";

const SITE_URL = getPublicSiteUrl();
const PAGE_PATH = "/launch";
const PAGE_URL = `${SITE_URL}${PAGE_PATH}`;
const TITLE = "لانچ و رشد محصول در ایران | MVP، معرفی و جذب کاربر — رواج";
const DESCRIPTION =
  "راهنمای رواج برای اعتبارسنجی ایده، ساخت MVP، پیش‌لانچ، معرفی و لانچ محصول، گرفتن بازخورد واقعی، جذب کاربران اولیه و پیدا کردن مسیر رشد.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: PAGE_PATH },
  keywords: [
    "لانچ محصول",
    "رشد محصول",
    "معرفی محصول",
    "محصول دیجیتال",
    "محصولات دیجیتال ایران",
    "MVP",
    "اعتبارسنجی ایده",
    "پیش لانچ",
    "کاربران اولیه",
    "جذب کاربر",
    "بازخورد واقعی",
    "تناسب محصول با بازار",
    "رشد استارتاپ",
    "دیده شدن محصول",
  ],
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: PAGE_PATH,
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    images: [{
      url: "/images/rawag-og.webp",
      width: 1200,
      height: 630,
      alt: "لانچ و رشد محصول در رواج",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/images/rawag-og.webp"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

const stages = [
  {
    title: "۱. مسئله را قبل از محصول اعتبارسنجی کن",
    description:
      "قبل از ساخت MVP مطمئن شو مسئله واقعی، تکرارشونده و برای گروه مشخصی از کاربران مهم است. بخش نیازهای رواج کمک می‌کند مسئله را از زاویه تقاضای واقعی ببینی.",
    href: "/needs",
    cta: "دیدن نیازهای واقعی",
    icon: Search,
  },
  {
    title: "۲. MVP را برای یادگیری بساز",
    description:
      "نسخه اولیه قرار نیست همه قابلیت‌ها را داشته باشد. MVP باید یک فرضیه مهم را با کمترین هزینه آزمایش کند و سریع تو را به رفتار واقعی کاربر برساند.",
    href: "/blog/validate-problem-before-mvp",
    cta: "راهنمای MVP و اعتبارسنجی",
    icon: FlaskConical,
  },
  {
    title: "۳. برای پیش‌لانچ آماده شو",
    description:
      "پیام محصول، مسیر اصلی کاربر، CTA، اندازه‌گیری و کانال دریافت بازخورد را قبل از انتشار آماده کن تا روز لانچ فقط یک انتشار لینک نباشد.",
    href: "/blog/pre-launch-product-checklist",
    cta: "چک‌لیست پیش‌لانچ",
    icon: CheckCircle2,
  },
  {
    title: "۴. محصول را روشن و قابل‌فهم معرفی کن",
    description:
      "کاربر باید سریع بفهمد محصول برای چه کسی است، چه مسئله‌ای را حل می‌کند و چرا ارزش امتحان کردن دارد. معرفی خوب نقطه شروع دیده‌شدن است.",
    href: "/blog/introduce-your-product-clearly",
    cta: "راهنمای معرفی محصول",
    icon: Rocket,
  },
  {
    title: "۵. بازخورد واقعی و کاربران اولیه بگیر",
    description:
      "بعد از لانچ، تعریف و تعداد ثبت‌نام کافی نیست. دنبال گفت‌وگو، استفاده واقعی، بازگشت کاربر و بازخوردی باش که به تصمیم محصول کمک کند.",
    href: "/blog/get-useful-user-feedback",
    cta: "گرفتن بازخورد مفید",
    icon: MessageSquareText,
  },
  {
    title: "۶. رشد را با رفتار واقعی بسنج",
    description:
      "رشد محصول یعنی پیدا کردن کانال و رفتاری که کاربران مناسب را برمی‌گرداند. متریک‌های فعال‌شدن، بازگشت و اقدام اصلی از بازدید خام مهم‌ترند.",
    href: "/blog/metrics-that-matter-for-early-products",
    cta: "متریک‌های رشد محصول",
    icon: BarChart3,
  },
];

const faq = [
  {
    question: "محصول دیجیتال ایرانی را کجا معرفی کنیم؟",
    answer:
      "برای معرفی اپلیکیشن، وب‌سایت، SaaS یا ابزار آنلاین ایرانی می‌توان از رواج استفاده کرد. سازنده اطلاعات محصول، کاربرد، مرحله ساخت و راه ارتباطی را ثبت می‌کند و پس از بررسی و انتشار، صفحه عمومی محصول قابل مشاهده و اشتراک‌گذاری است. برای جذب کاربران اولیه، معرفی در جامعه‌های مرتبط با مسئله محصول را نیز دنبال کنید.",
  },
  {
    question: "لانچ محصول چیست؟",
    answer:
      "لانچ محصول فقط انتشار لینک نیست؛ فرایندی است که از آماده‌سازی پیام و جامعه اولیه شروع می‌شود، با معرفی رسمی و دریافت بازخورد ادامه پیدا می‌کند و با تحلیل رفتار کاربران و اصلاح محصول وارد مرحله رشد می‌شود.",
  },
  {
    question: "قبل از لانچ MVP چه کاری مهم‌تر است؟",
    answer:
      "مهم‌ترین کار، اعتبارسنجی مسئله و شناخت کاربر هدف است. اگر مسئله واقعی نباشد، کامل‌تر کردن MVP معمولاً مشکل اصلی را حل نمی‌کند.",
  },
  {
    question: "چطور کاربران اولیه محصول را پیدا کنیم؟",
    answer:
      "از جامعه‌های نزدیک به مسئله، کاربران بالقوه‌ای که درد را جدی تجربه می‌کنند و کانال‌هایی که امکان گفت‌وگوی مستقیم دارند شروع کنید. کیفیت کاربران اولیه از تعداد ثبت‌نام مهم‌تر است.",
  },
  {
    question: "رواج در لانچ و رشد محصول چه نقشی دارد؟",
    answer:
      "رواج به سازنده کمک می‌کند نیازهای واقعی را ببیند، محصول را معرفی کند، بازخورد و سیگنال تعامل بگیرد، در جعبه کشف دیده شود و برای ساخت، تکمیل یا عرضه محصول همراه پیدا کند.",
  },
  {
    question: "لانچ نرم یا Soft Launch چیست و چه زمانی به درد MVP می‌خورد؟",
    answer:
      "لانچ نرم یعنی محصول را قبل از عرضه گسترده، برای یک گروه محدود اما مرتبط منتشر کنی تا اصطکاک‌های تجربه، پیام محصول و رفتار واقعی کاربران را بسنجی. برای MVP این مرحله کمک می‌کند قبل از هزینه‌کردن روی جذب گسترده، فرضیه‌های مهم را با داده و بازخورد واقعی اصلاح کنی.",
  },
  {
    question: "اگر بعد از لانچ محصول بازخورد نگرفتیم چه چیزی را بررسی کنیم؟",
    answer:
      "اول بررسی کن آیا محصول به کاربران درست رسیده، ارزش پیشنهادی در چند ثانیه قابل فهم است و یک مسیر ساده برای اقدام یا گفت‌وگو وجود دارد. سکوت بازار همیشه به معنی بد بودن محصول نیست؛ ممکن است مسئله از پیام، کانال انتشار، اعتماد اولیه یا انتخاب مخاطب باشد.",
  },
];

const relatedLinks = [
  { href: "/blog/get-first-100-users", label: "اولین ۱۰۰ کاربر را از کجا پیدا کنیم؟" },
  { href: "/weekly-discovery", label: "کشف محصولات و لانچ‌های تازه این هفته" },
  { href: "/hamrahi", label: "همراهی‌ها؛ بازخورد و کاربران اولیه" },
  { href: "/products", label: "کشف محصولات تازه در رواج" },
  { href: "/guide/discover-iranian-digital-tools", label: "راهنمای کشف و مقایسه محصولات دیجیتال ایرانی" },
  { href: "/blog", label: "مجله رواج؛ راهنماهای ساخت، لانچ و رشد" },
];

function launchStructuredData(publicStages: typeof stages) {
  return {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: TITLE,
      description: DESCRIPTION,
      inLanguage: "fa-IR",
      isPartOf: { "@id": `${SITE_URL}#website` },
      about: { "@id": `${SITE_URL}#organization` },
      breadcrumb: { "@id": `${PAGE_URL}#breadcrumb` },
      mainEntity: { "@id": `${PAGE_URL}#launch-process` },
      keywords: [
        "لانچ محصول",
        "رشد محصول",
        "MVP",
        "اعتبارسنجی ایده",
        "معرفی محصول",
        "کاربران اولیه",
        "بازخورد واقعی",
        "تناسب محصول با بازار",
      ],
    },
    {
      "@type": "ItemList",
      "@id": `${PAGE_URL}#launch-process`,
      name: "مسیر لانچ و رشد محصول",
      numberOfItems: publicStages.length,
      itemListElement: publicStages.map((stage, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: stage.title,
        description: stage.description,
        url: `${SITE_URL}${stage.href}`,
      })),
    },
    {
      "@type": "FAQPage",
      "@id": `${PAGE_URL}#faq`,
      mainEntity: faq.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${PAGE_URL}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "لانچ و رشد محصول", item: PAGE_URL },
      ],
    },
  ],
};
}

export default async function LaunchGrowthPage() {
  const articleSlugs = [...stages, ...relatedLinks].filter(item => item.href.startsWith("/blog/")).map(item => item.href.slice(6));
  const publicSlugs = await listPublicBlogSlugs(articleSlugs).catch(() => []);
  const publicStages = resolvePublicLaunchLinks(stages, publicSlugs, true);
  const publicRelatedLinks = resolvePublicLaunchLinks(relatedLinks, publicSlugs);
  const structuredData = launchStructuredData(publicStages);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <RavajHeader />
      <main dir="rtl" lang="fa" className="bg-[#fbfaff] text-slate-950">
        <section className="border-b border-violet-100 bg-[radial-gradient(circle_at_80%_20%,rgba(124,58,237,.14),transparent_30%),radial-gradient(circle_at_15%_85%,rgba(251,191,36,.16),transparent_28%)] px-5 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-6xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/90 px-4 py-2 text-sm font-black text-violet-700 shadow-sm">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>راهنمای لانچ و رشد محصول در رواج</span>
            </div>
            <h1 className="mt-6 max-w-4xl text-4xl font-black leading-[1.25] tracking-[-0.04em] sm:text-5xl lg:text-6xl">
              لانچ و رشد محصول؛ از اعتبارسنجی ایده تا اولین کاربران واقعی
            </h1>
            <p className="mt-6 max-w-4xl text-base font-medium leading-8 text-slate-600 sm:text-lg sm:leading-9">
              ساخت محصول فقط شروع کار است. برای دیده‌شدن و رشد، باید مسئله را اعتبارسنجی کنی، MVP را با هدف یادگیری بسازی، محصول را شفاف معرفی کنی، بازخورد واقعی بگیری و کاربران اولیه‌ای پیدا کنی که واقعاً مسئله را تجربه می‌کنند.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/me?view=product-submit"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 text-sm font-black text-white shadow-[0_18px_44px_rgba(109,40,217,.22)] transition hover:-translate-y-0.5 hover:bg-violet-800"
              >
                معرفی و لانچ محصول در رواج
                <Rocket className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/needs"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-6 text-sm font-black text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-50"
              >
                کشف نیازهای واقعی بازار
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section className="px-5 py-14 sm:px-6 lg:px-8 lg:py-20" aria-labelledby="launch-process-title">
          <div className="mx-auto max-w-6xl">
            <div className="max-w-3xl">
              <span className="text-sm font-black text-violet-700">مسیر عملی</span>
              <h2 id="launch-process-title" className="mt-2 text-3xl font-black tracking-[-0.03em] sm:text-4xl">
                لانچ موفق یک روز نیست؛ یک فرایند یادگیری است
              </h2>
              <p className="mt-4 leading-8 text-slate-600">
                این مسیر خوشه‌های اصلی‌ای را پوشش می‌دهد که سازنده‌ها در مرحله ساخت، پیش‌لانچ، معرفی، جذب کاربر و رشد محصول به آن نیاز دارند.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-2">
              {publicStages.map((stage) => {
                const Icon = stage.icon;
                return (
                  <article
                    key={stage.title}
                    className="rounded-[28px] border border-violet-100 bg-white p-6 shadow-[0_18px_55px_rgba(76,29,149,.06)]"
                  >
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 text-xl font-black leading-8">{stage.title}</h3>
                    <p className="mt-3 text-sm font-medium leading-7 text-slate-600">{stage.description}</p>
                    <Link
                      href={stage.href}
                      className="mt-5 inline-flex items-center gap-2 text-sm font-black text-violet-700 hover:text-violet-900"
                    >
                      {stage.cta}
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="border-y border-violet-100 bg-white px-5 py-14 sm:px-6 lg:px-8 lg:py-20" aria-labelledby="iran-digital-products-title">
          <div className="mx-auto max-w-6xl"><div className="max-w-4xl">
            <span className="text-sm font-black text-violet-700">محصولات دیجیتال ایران</span>
            <h2 id="iran-digital-products-title" className="mt-2 text-3xl font-black tracking-[-0.03em] sm:text-4xl">از کشف نیاز واقعی تا دیده‌شدن محصول دیجیتال</h2>
            <p className="mt-4 leading-8 text-slate-600">برای رشد محصولات دیجیتال ایران، صرفاً انتشار یک صفحه کافی نیست. سازنده باید نیاز واقعی بازار را بسنجد، محصول یا MVP را در معرض کاربران مناسب قرار دهد، بازخورد واقعی جمع کند و با مشاهده رفتار کاربران به تناسب محصول با بازار نزدیک شود. رواج این مسیر را با کنار هم قرار دادن نیازها، معرفی محصول، کشف هفتگی و همراهی با سازنده‌ها قابل مشاهده‌تر می‌کند.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/products" className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-black text-violet-700 hover:bg-violet-100">کشف محصولات دیجیتال و تازه</Link>
              <Link href="/weekly-discovery" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-800 hover:bg-slate-50">ترندها و کشف هفتگی</Link>
              <Link href="/needs" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-800 hover:bg-slate-50">نیازهای واقعی بازار</Link>
            </div>
          </div></div>
        </section>

        <section className="border-y border-violet-100 bg-white px-5 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[.9fr_1.1fr] lg:items-start">
            <div>
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-amber-100 text-amber-700">
                <UsersRound className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2 className="mt-5 text-3xl font-black tracking-[-0.03em]">رواج در این مسیر چه کمکی می‌کند؟</h2>
              <p className="mt-4 leading-8 text-slate-600">
                رواج قرار نیست فقط یک فهرست محصول باشد. هدف این است که نیاز واقعی، سازنده، محصول و کاربر اولیه در یک مسیر قابل مشاهده به هم نزدیک شوند.
              </p>
            </div>
            <div className="grid gap-4">
              {[
                ["نیازهای واقعی", "قبل از ساخت، مسئله‌ها و تقاضاهای واقعی کاربران را ببین و ایده را با بازار مقایسه کن.", "/needs"],
                ["معرفی محصول", "محصول آماده یا MVP را معرفی کن تا صفحه‌ای قابل کشف و قابل اشتراک برای دریافت واکنش واقعی داشته باشد.", "/me?view=product-submit"],
                ["کشف هفتگی", "محصول‌ها، نیازها و همراهی‌هایی که تعامل واقعی گرفته‌اند در جعبه کشف هفتگی دیده می‌شوند.", "/weekly-discovery"],
                ["همراهی و بازخورد", "برای ساخت، تکمیل یا عرضه محصول همراه بگیر و سیگنال‌های علاقه و بازخورد کاربران را زودتر جمع کن.", "/hamrahi"],
              ].map(([title, body, href]) => (
                <Link
                  key={title}
                  href={href}
                  className="group rounded-2xl border border-slate-200 bg-slate-50 p-5 transition hover:border-violet-200 hover:bg-violet-50/60"
                >
                  <h3 className="font-black">{title}</h3>
                  <p className="mt-2 text-sm leading-7 text-slate-600">{body}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-black text-violet-700">
                    بیشتر
                    <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-1" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="px-5 py-14 sm:px-6 lg:px-8 lg:py-20" aria-labelledby="launch-faq-title">
          <div className="mx-auto max-w-5xl">
            <h2 id="launch-faq-title" className="text-3xl font-black tracking-[-0.03em]">
              پرسش‌های رایج درباره لانچ و رشد محصول
            </h2>
            <div className="mt-8 grid gap-4">
              {faq.map((item) => (
                <article key={item.question} className="rounded-2xl border border-violet-100 bg-white p-5">
                  <h3 className="font-black">{item.question}</h3>
                  <p className="mt-2 text-sm leading-7 text-slate-600">{item.answer}</p>
                </article>
              ))}
            </div>

            <div className="mt-12 rounded-[28px] bg-slate-950 p-6 text-white sm:p-8">
              <h2 className="text-2xl font-black">مطالعه بیشتر برای سازنده‌ها</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {publicRelatedLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-4 text-sm font-bold transition hover:bg-white/10"
                  >
                    <span>{item.label}</span>
                    <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
      <RavajFooter />
    </>
  );
}
