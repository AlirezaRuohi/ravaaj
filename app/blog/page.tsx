import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpenText,
  Boxes,
  Compass,
  Lightbulb,
  Megaphone,
  PenLine,
  Rocket,
  Sparkles,
  Target,
  UsersRound,
} from "lucide-react";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { serializeJsonLd } from "@/lib/seo/json-ld";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const HERO_IMAGE = "/images/blog/rawag-blog-hero.webp";

export const metadata: Metadata = {
  title: "مجله رواج | مقاله‌ها، تجربه‌ها و راهنمای ساخت محصول",
  description:
    "مجله رواج؛ مقاله‌ها و راهنماهای کاربردی درباره ساخت محصول، معرفی بهتر، رشد، بازاریابی و تجربه سازنده‌های ایرانی.",
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "مجله رواج | از ساختن تا دیده‌شدن",
    description:
      "راهنماها، تجربه‌ها و ایده‌های کاربردی برای ساخت، عرضه و رشد محصول.",
    url: "/blog",
    type: "website",
    siteName: "رواج",
    locale: "fa_IR",
    images: [
      {
        url: HERO_IMAGE,
        alt: "مجله رواج؛ مقاله‌ها و راهنماهای ساخت و رشد محصول",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "مجله رواج | از ساختن تا دیده‌شدن",
    description: "راهنماها و تجربه‌های کاربردی برای سازنده‌ها و علاقه‌مندان به محصول.",
    images: [HERO_IMAGE],
  },
  robots: { index: true, follow: true },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "مجله رواج",
  url: `${SITE_URL}/blog`,
  inLanguage: "fa-IR",
  description:
    "مقاله‌ها، تجربه‌ها و راهنماهای کاربردی رواج درباره ساخت، عرضه و رشد محصول.",
  isPartOf: {
    "@type": "WebSite",
    name: "رواج",
    url: SITE_URL,
  },
};

const topics = [
  {
    title: "ساخت محصول",
    description: "از پیدا کردن مسئله واقعی تا تصمیم‌های درست در مسیر ساخت.",
    icon: Boxes,
    className: "bg-violet-50 text-violet-700 ring-violet-100",
  },
  {
    title: "رشد و بازاریابی",
    description: "راه‌های عملی برای بهتر دیده‌شدن و رسیدن به کاربرهای درست.",
    icon: Megaphone,
    className: "bg-amber-50 text-amber-700 ring-amber-100",
  },
  {
    title: "تجربه سازنده‌ها",
    description: "داستان تصمیم‌ها، اشتباه‌ها و درس‌هایی که پشت محصول‌ها هستند.",
    icon: UsersRound,
    className: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  },
  {
    title: "ایده و مسئله",
    description: "نگاه دقیق‌تر به نیازهای واقعی و ایده‌هایی که ارزش ساختن دارند.",
    icon: Lightbulb,
    className: "bg-rose-50 text-rose-600 ring-rose-100",
  },
];

const principles = [
  { label: "کاربردی", icon: Target },
  { label: "شفاف و بی‌حاشیه", icon: Compass },
  { label: "بر پایه تجربه", icon: Sparkles },
];

export default function BlogPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <RavajHeader />

      <main
        dir="rtl"
        lang="fa"
        className="relative overflow-hidden bg-[#fdfcff] text-right text-slate-950"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[760px] bg-[radial-gradient(circle_at_82%_12%,rgba(124,58,237,.13),transparent_32%),radial-gradient(circle_at_15%_9%,rgba(251,191,36,.12),transparent_27%)]" />

        <section className="relative px-4 pb-12 pt-14 sm:px-6 sm:pb-16 sm:pt-18 lg:px-8 lg:pb-20 lg:pt-22">
          <div className="mx-auto grid w-full max-w-[1440px] items-center gap-8 lg:grid-cols-[1.02fr_.98fr] lg:gap-12 lg:[direction:ltr] xl:gap-16">
            <div
              dir="rtl"
              className="order-2 mx-auto w-full max-w-[720px] lg:order-1 lg:max-w-none"
            >
              <div className="relative isolate overflow-hidden rounded-[30px] border border-violet-100 bg-white p-2.5 shadow-[0_28px_90px_rgba(76,29,149,.13)] sm:rounded-[38px] sm:p-3">
                <div className="pointer-events-none absolute -left-16 -top-14 z-10 h-40 w-40 rounded-full bg-amber-200/30 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-20 -right-12 z-10 h-48 w-48 rounded-full bg-violet-300/30 blur-3xl" />
                <div className="relative aspect-[16/10] overflow-hidden rounded-[23px] bg-gradient-to-br from-violet-50 via-white to-amber-50 sm:rounded-[30px]">
                  <Image
                    src={HERO_IMAGE}
                    alt="تصویر هیرو مجله رواج"
                    fill
                    priority
                    sizes="(max-width: 1023px) 94vw, 50vw"
                    className="object-cover object-center"
                  />
                </div>
              </div>
            </div>

            <div dir="rtl" className="order-1 min-w-0 text-center lg:order-2 lg:text-right">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/90 px-4 py-2 text-xs font-black text-violet-700 shadow-sm sm:mb-5 sm:text-sm">
                <BookOpenText className="h-4 w-4" aria-hidden="true" />
                مجله رواج
              </div>

              <h1 className="text-[2.15rem] font-black leading-[1.2] tracking-[-0.055em] text-slate-950 sm:text-[2.7rem] md:text-[3.15rem] lg:text-[clamp(3rem,5vw,4.5rem)] lg:leading-[1.16]">
                از <span className="text-violet-700">ساختن</span> تا دیده‌شدن؛ چیزهایی که ارزش دانستن دارند
              </h1>

              <p className="mx-auto mt-5 max-w-[700px] text-sm font-semibold leading-7 text-slate-600 sm:text-base sm:leading-8 md:text-lg md:leading-9 lg:mx-0">
                اینجا درباره محصول، بازار، تجربه سازنده‌ها و مسیر رشد می‌نویسیم؛ کوتاه، روشن و تا جای ممکن قابل استفاده در دنیای واقعی.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
                {principles.map(({ label, icon: Icon }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3.5 py-2 text-xs font-black text-slate-600 shadow-sm backdrop-blur"
                  >
                    <Icon className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
                    {label}
                  </span>
                ))}
              </div>

              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap lg:justify-start">
                <Link
                  href="#latest"
                  className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 py-3 text-sm font-black text-white no-underline shadow-[0_18px_45px_rgba(109,40,217,.24)] transition duration-300 hover:-translate-y-0.5 hover:bg-violet-800 hover:shadow-[0_24px_60px_rgba(109,40,217,.3)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
                >
                  تازه‌ترین مطالب
                  <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" aria-hidden="true" />
                </Link>
                <Link
                  href="/products"
                  className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-white/90 px-6 py-3 text-sm font-black text-amber-700 no-underline shadow-sm transition duration-300 hover:-translate-y-0.5 hover:bg-amber-50 hover:shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-100"
                >
                  کشف محصولات
                  <Rocket className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="relative px-4 pb-12 sm:px-6 sm:pb-16 lg:px-8 lg:pb-20">
          <div className="mx-auto w-full max-w-[1320px]">
            <div className="mb-6 flex flex-col gap-2 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <span className="text-xs font-black text-violet-700 sm:text-sm">موضوعات مجله</span>
                <h2 className="mt-2 text-2xl font-black tracking-[-0.04em] text-slate-950 sm:text-3xl">
                  درباره چه چیزهایی می‌نویسیم؟
                </h2>
              </div>
              <p className="max-w-[520px] text-sm font-semibold leading-7 text-slate-500 sm:text-left">
                محتوای مجله حول مسئله‌های واقعی سازنده‌ها و آدم‌هایی می‌چرخد که دنبال محصول بهتر هستند.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {topics.map(({ title, description, icon: Icon, className }) => (
                <article
                  key={title}
                  className="group rounded-[26px] border border-violet-100 bg-white p-5 shadow-[0_14px_46px_rgba(67,40,116,.06)] transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_22px_58px_rgba(76,29,149,.11)] sm:p-6"
                >
                  <div className={`grid h-12 w-12 place-items-center rounded-2xl ring-1 ${className}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 text-lg font-black text-slate-900">{title}</h3>
                  <p className="mt-2 text-sm font-semibold leading-7 text-slate-500">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="latest" className="scroll-mt-28 px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8 lg:pb-24">
          <div className="mx-auto w-full max-w-[1320px] overflow-hidden rounded-[32px] border border-violet-100 bg-white shadow-[0_24px_80px_rgba(76,29,149,.08)] sm:rounded-[38px]">
            <div className="grid lg:grid-cols-[1.05fr_.95fr]">
              <div className="p-6 sm:p-8 lg:p-10 xl:p-12">
                <div className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-3.5 py-2 text-xs font-black text-violet-700 ring-1 ring-violet-100">
                  <PenLine className="h-4 w-4" aria-hidden="true" />
                  تازه‌ترین مطالب
                </div>
                <h2 className="mt-5 text-2xl font-black tracking-[-0.045em] text-slate-950 sm:text-3xl lg:text-4xl">
                  اولین مقاله‌های مجله در حال آماده‌شدن هستند
                </h2>
                <p className="mt-4 max-w-[680px] text-sm font-semibold leading-8 text-slate-600 sm:text-base">
                  صفحه مجله آماده است و محتوای واقعی از همین‌جا منتشر می‌شود. به‌جای پر کردن صفحه با مقاله‌های نمایشی، اولین نوشته‌ها بعد از آماده‌شدن مستقیم در همین بخش قرار می‌گیرند.
                </p>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <Link
                    href="/guide"
                    className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 py-3 text-sm font-black text-white no-underline transition duration-300 hover:-translate-y-0.5 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
                  >
                    راهنمای معرفی محصول
                    <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/weekly-discovery"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700 no-underline transition duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100"
                  >
                    جعبه کشف هفتگی
                    <Compass className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="relative min-h-[280px] overflow-hidden border-t border-violet-100 bg-[linear-gradient(145deg,#F5EFFF_0%,#FFFFFF_48%,#FFF8E6_100%)] p-6 sm:p-8 lg:min-h-full lg:border-r lg:border-t-0 lg:p-10">
                <div className="pointer-events-none absolute -left-16 top-8 h-44 w-44 rounded-full bg-amber-200/45 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-20 -right-14 h-56 w-56 rounded-full bg-violet-300/45 blur-3xl" />
                <div className="relative flex h-full min-h-[220px] flex-col justify-center">
                  <span className="text-xs font-black text-amber-700">تا آن موقع</span>
                  <h3 className="mt-2 text-xl font-black leading-8 text-slate-900 sm:text-2xl">
                    خود رواج را بگرد؛ شاید محصول یا ایده بعدی‌ات همین حالا آنجا باشد.
                  </h3>
                  <Link
                    href="/products"
                    className="group mt-6 inline-flex w-fit items-center gap-2 text-sm font-black text-violet-700 no-underline"
                  >
                    دیدن محصولات تازه
                    <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <RavajFooter />
    </>
  );
}
