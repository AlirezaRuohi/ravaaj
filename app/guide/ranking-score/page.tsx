import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  BarChart3,
  Eye,
  Gauge,
  MessageCircle,
  MousePointerClick,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getPublicSiteUrl } from "@/lib/site-url";

const SITE_URL = getPublicSiteUrl();

export const metadata: Metadata = {
  title: "نحوه محاسبه امتیاز رواج",
  description:
    "راهنمای شفاف محاسبه امتیاز هفتگی رواج؛ وزن بازدید، تعامل، گفت‌وگو، قصد اقدام، مبلغ و روش نهایی رتبه‌بندی.",
  alternates: {
    canonical: "/guide/ranking-score",
  },
  openGraph: {
    title: "نحوه محاسبه امتیاز رواج",
    description:
      "امتیاز هفتگی رواج چطور محاسبه می‌شود و چرا بعضی فعالیت‌ها وزن بیشتری دارند؟",
    type: "article",
    locale: "fa_IR",
  },
};

const scoreSignals = [
  {
    title: "بازدید",
    icon: Eye,
    formula: "۴ × ln(۱ + تعداد بازدید)",
    description:
      "بازدید مهم است، اما اثرش لگاریتمی است؛ یعنی افزایش بازدید امتیاز را بالا می‌برد، ولی بازدید خام نمی‌تواند به‌تنهایی رتبه را قبضه کند.",
    tone: "border-sky-100 bg-sky-50/70 text-sky-700",
  },
  {
    title: "تعامل",
    icon: Users,
    formula: "۶ × تعداد تعامل",
    description:
      "سیگنال‌های تعاملی معنادار کاربران وزن بیشتری از یک بازدید ساده دارند.",
    tone: "border-violet-100 bg-violet-50/70 text-violet-700",
  },
  {
    title: "گفت‌وگو",
    icon: MessageCircle,
    formula: "۸ × تعداد گفت‌وگو",
    description:
      "گفت‌وگو و مشارکت فعال نشان می‌دهد موضوع فقط دیده نشده و کاربر برای آن زمان گذاشته است.",
    tone: "border-emerald-100 bg-emerald-50/70 text-emerald-700",
  },
  {
    title: "قصد اقدام",
    icon: MousePointerClick,
    formula: "۱۴ × تعداد قصد اقدام",
    description:
      "اقدام‌هایی که نشان‌دهنده علاقه جدی‌تر کاربر هستند، بیشترین وزن مستقیم را در امتیاز فعالیت دارند.",
    tone: "border-amber-100 bg-amber-50/70 text-amber-700",
  },
  {
    title: "مبلغ",
    icon: ShoppingBag,
    formula: "حداکثر ۲۰ امتیاز، با اثر لگاریتمی",
    description:
      "در جاهایی که مبلغ معنادار است، مقدار آن وارد مدل می‌شود اما سقف دارد تا مبلغ بالا به‌تنهایی تعیین‌کننده رتبه نباشد.",
    tone: "border-rose-100 bg-rose-50/70 text-rose-700",
  },
] as const;

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "نحوه محاسبه امتیاز رواج",
    description:
      "راهنمای محاسبه امتیاز هفتگی رواج بر پایه فعالیت کاربران و نرمال‌سازی داخل هر نوع محتوا.",
    inLanguage: "fa-IR",
    url: `${SITE_URL}/guide/ranking-score`,
    isPartOf: {
      "@type": "WebSite",
      name: "رواج",
      url: SITE_URL,
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "خانه",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "راهنمای رواج",
        item: `${SITE_URL}/guide`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: "نحوه محاسبه امتیاز",
        item: `${SITE_URL}/guide/ranking-score`,
      },
    ],
  },
];

export default function RankingScoreGuidePage() {
  return (
    <main
      lang="fa"
      dir="rtl"
      className="min-h-screen overflow-hidden bg-[#fbfbff] px-4 pb-16 pt-24 text-right [direction:rtl] sm:px-6 sm:pt-28 lg:px-8"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <article className="mx-auto max-w-6xl">
        <section className="relative overflow-hidden rounded-[28px] border border-violet-100 bg-white px-5 py-8 shadow-[0_24px_80px_rgba(76,29,149,.08)] sm:px-8 sm:py-10 lg:px-12 lg:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_10%_10%,rgba(167,139,250,.16),transparent_30%),radial-gradient(circle_at_90%_0%,rgba(245,158,11,.10),transparent_24%)]"
          />

          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-black text-violet-700 sm:text-sm">
              <Trophy className="h-4 w-4" aria-hidden="true" />
              راهنمای رتبه‌بندی رواج
            </div>

            <h1 className="mt-5 max-w-4xl text-3xl font-black leading-[1.4] tracking-[-0.04em] text-slate-950 sm:text-4xl lg:text-5xl">
              امتیاز رواج چطور محاسبه می‌شود؟
            </h1>

            <p className="mt-4 max-w-4xl text-sm font-medium leading-8 text-slate-600 sm:text-base">
              رتبه‌بندی هفتگی فقط بر اساس تعداد بازدید نیست. چند نوع فعالیت کاربر
              با وزن‌های متفاوت ترکیب می‌شوند و بعد امتیاز هر مورد در مقایسه با
              موارد هم‌نوع خودش نرمال می‌شود.
            </p>

            <div className="mt-7 flex flex-wrap gap-2">
              <span className="rounded-full border border-violet-100 bg-white px-3 py-2 text-xs font-bold text-slate-600">
                بازه محاسبه: هفتگی
              </span>
              <span className="rounded-full border border-violet-100 bg-white px-3 py-2 text-xs font-bold text-slate-600">
                امتیاز نهایی: نزدیک به بازه ۰ تا ۱۰۰
              </span>
              <span className="rounded-full border border-violet-100 bg-white px-3 py-2 text-xs font-bold text-slate-600">
                مقایسه جداگانه برای هر نوع محتوا
              </span>
            </div>
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-5">
            <div className="inline-flex items-center gap-2 text-sm font-black text-violet-700">
              <Gauge className="h-5 w-5" aria-hidden="true" />
              مرحله اول
            </div>
            <h2 className="mt-2 text-2xl font-black text-slate-950 sm:text-3xl">
              امتیاز فعالیت خام
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-500">
              ابتدا فعالیت‌های همین هفته به یک امتیاز خام تبدیل می‌شوند.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {scoreSignals.map((signal) => (
              <div
                key={signal.title}
                className="rounded-[22px] border border-violet-100 bg-white p-4 shadow-[0_12px_38px_rgba(49,31,94,.05)]"
              >
                <span className={`grid h-10 w-10 place-items-center rounded-xl border ${signal.tone}`}>
                  <signal.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-black text-slate-950">
                  {signal.title}
                </h3>
                <div
                  dir="ltr"
                  className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-center text-[11px] font-black text-violet-700"
                >
                  {signal.formula}
                </div>
                <p className="mt-3 text-xs font-medium leading-6 text-slate-500">
                  {signal.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-[22px] border border-violet-100 bg-[linear-gradient(135deg,#fff,#faf7ff)] p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-violet-700" aria-hidden="true" />
              <h3 className="font-black text-slate-950">فرمول امتیاز خام</h3>
            </div>
            <div
              dir="ltr"
              className="mt-4 overflow-x-auto rounded-2xl border border-violet-100 bg-white px-4 py-4 text-center text-sm font-black leading-8 text-slate-700 sm:text-base"
            >
              Raw = 4×ln(1+views) + 6×engagements + 8×comments + 14×intent + amountPoints
            </div>
          </div>
        </section>

        <section className="mt-10 grid gap-4 lg:grid-cols-2">
          <div className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-[0_14px_45px_rgba(49,31,94,.05)] sm:p-6">
            <div className="flex items-center gap-2 text-violet-700">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              <span className="text-sm font-black">مرحله دوم</span>
            </div>
            <h2 className="mt-3 text-xl font-black text-slate-950 sm:text-2xl">
              تبدیل امتیاز خام به امتیاز رواج
            </h2>
            <p className="mt-3 text-sm font-medium leading-8 text-slate-600">
              محصول، نیاز و همراهی جداگانه با موارد هم‌نوع خودشان مقایسه می‌شوند.
              امتیاز نهایی از دو بخش تشکیل می‌شود: ۸۰٪ قدرت مطلق فعالیت و ۲۰٪
              جایگاه نسبی همان مورد در گروه خودش.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-violet-50 p-4 text-center">
                <div className="text-2xl font-black text-violet-700">۸۰٪</div>
                <div className="mt-1 text-xs font-bold text-slate-500">
                  قدرت فعالیت
                </div>
              </div>
              <div className="rounded-2xl bg-amber-50 p-4 text-center">
                <div className="text-2xl font-black text-amber-600">۲۰٪</div>
                <div className="mt-1 text-xs font-bold text-slate-500">
                  جایگاه در گروه
                </div>
              </div>
            </div>

            <p className="mt-4 text-xs font-medium leading-6 text-slate-500">
              مواردی که در هفته هیچ فعالیت معناداری نداشته باشند وارد رتبه‌بندی
              فعال نمی‌شوند.
            </p>
          </div>

          <div className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-[0_14px_45px_rgba(49,31,94,.05)] sm:p-6">
            <div className="flex items-center gap-2 text-violet-700">
              <TrendingUp className="h-5 w-5" aria-hidden="true" />
              <span className="text-sm font-black">رشد هفتگی</span>
            </div>
            <h2 className="mt-3 text-xl font-black text-slate-950 sm:text-2xl">
              «بیشترین رشد» چه چیزی را نشان می‌دهد؟
            </h2>
            <p className="mt-3 text-sm font-medium leading-8 text-slate-600">
              برای رشد، امتیاز خام هفته جاری با بازه هم‌اندازه از هفته قبل مقایسه
              می‌شود. اگر موردی در بازه قبلی فعالیت نداشته و این هفته فعال شده
              باشد، رشد آن ۱۰۰٪ در نظر گرفته می‌شود.
            </p>

            <div className="mt-5 rounded-2xl border border-violet-100 bg-slate-50 p-4">
              <div dir="ltr" className="text-center text-sm font-black text-slate-700">
                Growth = ((current - previous) / previous) × 100
              </div>
              <p className="mt-3 text-center text-xs font-bold leading-6 text-slate-500">
                برای جلوگیری از اعداد افراطی، مقدار رشد در بازه ۹۹٪- تا ۹۹۹٪
                محدود می‌شود.
              </p>
            </div>
          </div>
        </section>

        <section className="mt-10 rounded-[24px] border border-violet-100 bg-white p-5 shadow-[0_14px_45px_rgba(49,31,94,.05)] sm:p-7">
          <div className="flex items-center gap-2 text-violet-700">
            <Trophy className="h-5 w-5" aria-hidden="true" />
            <span className="text-sm font-black">ترتیب نهایی</span>
          </div>
          <h2 className="mt-3 text-xl font-black text-slate-950 sm:text-2xl">
            اگر دو مورد امتیاز یکسان داشته باشند چه می‌شود؟
          </h2>
          <p className="mt-3 text-sm font-medium leading-8 text-slate-600">
            ابتدا امتیاز نهایی مقایسه می‌شود. در صورت برابری، به‌ترتیب قصد اقدام،
            تعامل، گفت‌وگو و بازدید برای شکستن تساوی استفاده می‌شوند؛ در آخر هم
            عنوان مورد معیار مرتب‌سازی پایدار است.
          </p>
        </section>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <Link
            href="/guide"
            className="ravaj-back-link ravaj-back-link--wide w-full"
          >
            <ArrowRight aria-hidden="true" />
            <span>بازگشت به راهنمای رواج</span>
          </Link>

          <Link
            href="/ranking"
            className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 py-3.5 text-sm font-extrabold text-white shadow-xl shadow-violet-200 transition duration-300 hover:-translate-y-1 hover:bg-violet-800"
          >
            مشاهده رتبه‌بندی
            <Trophy
              className="h-5 w-5 transition-transform duration-300 group-hover:scale-110"
              aria-hidden="true"
            />
          </Link>
        </div>
      </article>
    </main>
  );
}
