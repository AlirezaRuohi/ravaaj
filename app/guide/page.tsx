import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Compass,
  Headphones,
  HelpCircle,
  ImageIcon,
  Lightbulb,
  MessageCircle,
  RefreshCw,
  Rocket,
  ShoppingBag,
  Star,
  UserPlus,
  WalletCards,
} from "lucide-react";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getPublicSiteUrl } from "@/lib/site-url";

export const metadata: Metadata = {
  title: { absolute: "راهنمای رواج | کشف محصول، ثبت نیاز و همراهی با سازنده‌ها" },
  description:
    "راهنمای مرحله‌به‌مرحله استفاده از رواج برای کشف و معرفی محصول، ثبت نیاز، ساخت همراهی، دریافت بازخورد و مدیریت فعالیت‌ها.",
  alternates: {
    canonical: "/guide",
  },
  openGraph: {
    title: "راهنمای رواج",
    description:
      "هر چیزی که برای شروع در رواج نیاز داری، اینجا قدم‌به‌قدم یاد بگیر.",
    type: "website",
    locale: "fa_IR",
    images: [
      {
        url: "/images/guide/og-guide.jpg",
        width: 1200,
        height: 630,
        alt: "راهنمای رواج",
      },
    ],
  },
};

const images = {
  hero: "/images/guide/guide-hero.webp",
};

type GuideCard = {
  title: string;
  description: string;
  icon: LucideIcon;
  href: string;
  steps: string;
  tone: "green" | "violet" | "blue" | "rose" | "orange" | "teal" | "amber";
};

const guideCards: GuideCard[] = [
  {
    title: "آمار محصولات دیجیتال و نیازهای رواج",
    description: "داده‌های عمومی ثبت‌شده در رواج، به تفکیک موضوع و ماه انتشار، با روش محاسبه شفاف.",
    icon: BarChart3,
    href: "/guide/digital-product-report",
    steps: "گزارش داده‌محور",
    tone: "teal",
  },
  {
    title: "ثبت‌نام در رواج",
    description: "به‌راحتی در رواج ثبت‌نام کن و وارد دنیای محصول‌های تازه شو.",
    icon: UserPlus,
    href: "/guide/signup",
    steps: "۱۰ مرحله",
    tone: "green",
  },
  {
    title: "راهنمای کشف محصولات دیجیتال",
    description: "با معیارهای کاربردی، محصولات دیجیتال ایرانی مناسب نیازت را پیدا و مقایسه کن.",
    icon: Compass,
    href: "/guide/discover-iranian-digital-tools",
    steps: "راهنمای کاربردی",
    tone: "teal",
  },
  {
    title: "ثبت نیاز",
    description: "نیازت را ثبت کن تا دیگران درباره آن نظر بدهند و همراه شوند.",
    icon: Lightbulb,
    href: "/guide/needs",
    steps: "۷ مرحله",
    tone: "violet",
  },
  {
    title: "ثبت محصول",
    description: "محصولاتت را معرفی کن تا کاربران آن‌ها را کشف کنند.",
    icon: ShoppingBag,
    href: "/guide/products",
    steps: "۸ مرحله",
    tone: "blue",
  },
  {
    title: "ثبت همراهی",
    description: "همراهی بساز و از همراهی کاربران برای محصول خود بهره‌مند شو.",
    icon: Rocket,
    href: "/guide/hamrahi",
    steps: "۱۰ مرحله",
    tone: "rose",
  },
  {
    title: "مدیریت همراهی",
    description: "همراهی‌های فعال را مدیریت کن و عملکردشان را ببین.",
    icon: BarChart3,
    href: "/guide/campaign-management",
    steps: "۷ مرحله",
    tone: "orange",
  },
  {
    title: "گفت‌وگوها",
    description: "با کاربران و همراهان در ارتباط باش و پیام‌هایت را مدیریت کن.",
    icon: MessageCircle,
    href: "/guide/messages",
    steps: "۵ مرحله",
    tone: "teal",
  },
  {
    title: "همراهی با محصولات",
    description: "محصول‌های مورد علاقه‌ات را دنبال کن و همراهی کن.",
    icon: Star,
    href: "/guide/support-products",
    steps: "۴ مرحله",
    tone: "amber",
  },
  {
    title: "پرداخت‌ها و هدایا",
    description: "سفارش‌ها، پرداخت‌ها و هدیه‌های همراهت را ببین.",
    icon: WalletCards,
    href: "/guide/payments",
    steps: "۶ مرحله",
    tone: "violet",
  },
  {
    title: "امتیاز و رتبه‌بندی رواج",
    description: "ببین امتیاز هفتگی چطور از بازدید، تعامل، گفت‌وگو، قصد اقدام و رشد ساخته می‌شود.",
    icon: BarChart3,
    href: "/guide/ranking-score",
    steps: "فرمول و منطق",
    tone: "green",
  },
];

const toneClasses: Record<GuideCard["tone"], string> = {
  green: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  violet: "bg-violet-50 text-violet-700 ring-violet-100",
  blue: "bg-blue-50 text-blue-600 ring-blue-100",
  rose: "bg-rose-50 text-rose-600 ring-rose-100",
  orange: "bg-orange-50 text-orange-600 ring-orange-100",
  teal: "bg-teal-50 text-teal-600 ring-teal-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
};

const SITE_URL = getPublicSiteUrl();

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": `${SITE_URL}/guide#webpage`,
      url: `${SITE_URL}/guide`,
      name: "راهنمای رواج",
      description:
        "راهنمای مرحله‌به‌مرحله استفاده از رواج برای کشف و معرفی محصول، ثبت نیاز، ساخت همراهی، دریافت بازخورد و مدیریت فعالیت‌ها.",
      inLanguage: "fa-IR",
      isPartOf: { "@id": `${SITE_URL}#website` },
      about: { "@id": `${SITE_URL}#organization` },
      breadcrumb: { "@id": `${SITE_URL}/guide#breadcrumb` },
      mainEntity: {
        "@type": "ItemList",
        itemListElement: guideCards.map((card, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: card.title,
          url: `${SITE_URL}${card.href}`,
        })),
      },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${SITE_URL}/guide#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "راهنمای رواج", item: `${SITE_URL}/guide` },
      ],
    },
  ],
};

function Badge({ children, icon: Icon }: { children: ReactNode; icon: LucideIcon }) {
  return (
    <span className="group inline-flex cursor-default items-center gap-2 rounded-2xl border border-violet-100 bg-white/85 px-3 py-2 text-xs font-bold text-slate-700 shadow-sm shadow-violet-100/60 backdrop-blur transition duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50/70 sm:px-4 sm:text-sm">
      <Icon
        className="h-4 w-4 text-violet-600 transition duration-300 group-hover:scale-110 group-hover:rotate-6"
        aria-hidden="true"
      />
      {children}
    </span>
  );
}

function SectionHeader({
  title,
  description,
  icon: Icon,
  align = "center",
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  align?: "right" | "center";
}) {
  return (
    <div className={`mb-6 ${align === "center" ? "text-center" : "text-right"}`}>
      <div
        className={`group mb-3 flex items-center gap-3 ${
          align === "center" ? "justify-center" : "justify-start"
        }`}
      >
        {Icon ? (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700 shadow-sm shadow-violet-100 transition duration-300 group-hover:scale-110 group-hover:rotate-3">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        ) : null}
        <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl lg:text-3xl">
          {title}
        </h2>
      </div>
      {description ? (
        <p className="mx-auto max-w-2xl text-xs leading-6 text-slate-500 sm:text-sm sm:leading-7">
          {description}
        </p>
      ) : null}
    </div>
  );
}

export default function GuidePage() {
  return (
    <main lang="fa" dir="rtl" className="overflow-hidden text-right [direction:rtl]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <section className="relative isolate px-4 pb-8 pt-20 sm:px-6 sm:pb-10 sm:pt-24 lg:px-8 lg:pt-24">
        <div className="absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(circle_at_18%_18%,rgba(124,58,237,0.12),transparent_34%),radial-gradient(circle_at_80%_10%,rgba(245,158,11,0.10),transparent_28%)]" />

        <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[0.94fr_1.06fr] lg:gap-10 lg:[direction:ltr]">
          <div dir="rtl" className="order-2 lg:order-1">
            <div className="relative mx-auto max-w-[18rem] sm:max-w-md lg:max-w-[27rem] xl:max-w-xl">
              <Image
                src={images.hero}
                alt="تصویرسازی سه‌بعدی کتاب راهنما و علامت سؤال برای صفحه راهنمای رواج"
                width={720}
                height={540}
                priority
                className="h-auto w-full object-contain drop-shadow-[0_24px_55px_rgba(109,40,217,0.18)]"
              />
            </div>
          </div>

          <div dir="rtl" className="order-1 min-w-0 text-center lg:order-2 lg:text-right">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50/85 px-4 py-2 text-xs font-extrabold text-violet-700 shadow-sm shadow-violet-100 backdrop-blur sm:mb-5 sm:px-5 sm:text-sm">
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              مرکز راهنمای رواج
            </div>

            <h1 className="text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl md:text-5xl lg:text-[3.45rem] xl:text-6xl">
              راهنمای <span className="text-violet-700">رواج</span>
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600 sm:mt-6 sm:text-base md:text-lg md:leading-8 lg:mx-0">
              هر چیزی که برای شروع در رواج نیاز داری، اینجا قدم‌به‌قدم یاد بگیر. از ثبت‌نام و ثبت نیاز تا ساخت همراهی، گفت‌وگو، پرداخت و مدیریت فعالیت‌ها.
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-2.5 sm:mt-8 sm:gap-3 lg:justify-start">
              <Badge icon={CheckCircle2}>آسان و مرحله‌ای</Badge>
              <Badge icon={ImageIcon}>تصویری و کاربردی</Badge>
              <Badge icon={RefreshCw}>به‌روز و کامل</Badge>
            </div>

            <div className="mt-6 flex flex-col justify-center gap-3 sm:mt-8 sm:flex-row sm:flex-wrap lg:justify-start">
              <Link
                href="#suggested-guides"
                className="group inline-flex min-w-[11.5rem] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 py-3.5 text-sm font-extrabold text-white shadow-xl shadow-violet-200 transition duration-300 hover:-translate-y-1 hover:scale-[1.02] hover:bg-violet-800 hover:shadow-2xl hover:shadow-violet-200 focus:outline-none focus:ring-4 focus:ring-violet-200"
              >
                راهنماهای پیشنهادی
                <Rocket className="h-5 w-5 transition duration-300 group-hover:rotate-6 group-hover:scale-110" aria-hidden="true" />
              </Link>

              <Link
                href="/contact"
                className="group inline-flex min-w-[11.5rem] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-white px-6 py-3.5 text-sm font-extrabold text-amber-600 shadow-sm transition duration-300 hover:-translate-y-1 hover:scale-[1.02] hover:border-amber-400 hover:bg-amber-50 hover:shadow-lg hover:shadow-amber-100 focus:outline-none focus:ring-4 focus:ring-amber-100"
              >
                تماس با پشتیبانی
                <Headphones className="h-5 w-5 transition duration-300 group-hover:-rotate-6 group-hover:scale-110" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="suggested-guides" className="px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <SectionHeader
            title="راهنماهای پیشنهادی"
            description="از موضوع مورد نظرت انتخاب کن و مراحلش را یاد بگیر."
            icon={Lightbulb}
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {guideCards.map((guide, index) => (
              <Link
                key={guide.title}
                href={guide.href}
                className="group relative flex min-h-[255px] cursor-pointer flex-col overflow-hidden rounded-[1.5rem] border border-violet-100 bg-white p-4 shadow-lg shadow-violet-100/50 transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-2xl hover:shadow-violet-100 sm:rounded-[1.75rem] sm:p-5"
              >
                <span className="absolute left-4 top-0 grid h-9 w-9 origin-top place-items-center rounded-b-2xl bg-violet-100 text-sm font-black text-violet-700 ring-1 ring-violet-100 transition-all duration-300 ease-out group-hover:h-12 group-hover:rounded-b-3xl group-hover:bg-violet-200/80">
                  {index + 1}
                </span>

                <span
                  className={`mx-auto mt-4 grid h-16 w-16 place-items-center rounded-2xl shadow-sm ring-1 transition duration-300 group-hover:scale-110 group-hover:rotate-3 ${toneClasses[guide.tone]}`}
                >
                  <guide.icon className="h-8 w-8" aria-hidden="true" />
                </span>

                <div className="mt-6 flex-1 text-center">
                  <h3 className="text-lg font-black text-slate-950">
                    {guide.title}
                  </h3>
                  <p className="mx-auto mt-3 max-w-[16rem] text-xs font-medium leading-6 text-slate-500 sm:text-sm">
                    {guide.description}
                  </p>
                </div>

                <span className="mt-5 inline-flex w-full items-center justify-between rounded-2xl border border-violet-100 bg-violet-50/40 px-4 py-2.5 text-xs font-extrabold text-violet-700 transition duration-300 group-hover:bg-violet-100/70">
                  <span>{guide.steps}</span>
                  <ArrowLeft className="h-4 w-4 transition duration-300 group-hover:-translate-x-1" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="guide-quick-answers" className="px-4 pb-8 sm:px-6 sm:pb-10 lg:px-8">
        <div className="mx-auto max-w-7xl rounded-[1.5rem] border border-violet-100 bg-violet-50/40 p-5 sm:rounded-[2rem] sm:p-8">
          <h2 id="guide-quick-answers" className="text-xl font-black text-slate-950 sm:text-2xl">
            برای شروع در رواج کدام مسیر مناسب من است؟
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">
            انتخاب مسیر به این بستگی دارد که هنوز دنبال حل یک مسئله هستی، محصولی برای معرفی داری یا می‌خواهی برای تکمیل محصولت همراه پیدا کنی.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-violet-100 bg-white p-5">
              <h3 className="text-base font-extrabold text-slate-900">هنوز محصولی نساخته‌ام؛ از کجا شروع کنم؟</h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                اگر مشکلی را تجربه کرده‌ای که راه‌حل مناسبی برایش پیدا نمی‌کنی، ابتدا آن را روشن و قابل‌فهم ثبت کن. توضیح بده چه کسی با این مسئله روبه‌روست و چرا حل آن مهم است. برای آشنایی با مراحل، <Link href="/guide/needs" className="font-bold text-violet-700 underline underline-offset-4 hover:text-violet-900">راهنمای ثبت نیاز</Link> را بخوان.
              </p>
            </article>
            <article className="rounded-2xl border border-violet-100 bg-white p-5">
              <h3 className="text-base font-extrabold text-slate-900">محصول دیجیتال دارم؛ چطور معرفی‌اش کنم؟</h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                نام محصول، مسئله‌ای که حل می‌کند، مخاطب هدف و روش استفاده از آن را آماده کن. اسکرین‌شات‌های واقعی و وضعیت عرضه را هم مشخص کن تا بازدیدکننده بداند چه چیزی در اختیارش قرار می‌گیرد. مراحل ارسال برای بررسی را در <Link href="/guide/products" className="font-bold text-violet-700 underline underline-offset-4 hover:text-violet-900">آموزش ثبت محصول</Link> ببین.
              </p>
            </article>
            <article className="rounded-2xl border border-violet-100 bg-white p-5">
              <h3 className="text-base font-extrabold text-slate-900">چه زمانی برای محصولم همراهی بسازم؟</h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                وقتی هدف ساخت یا تکمیل محصول، برنامه انجام کار و آنچه همراهان دریافت می‌کنند روشن است، می‌توانی مسیر همراهی را بررسی کنی. پیش از ارسال، شرایط و تعهدات را دقیق بنویس و <Link href="/guide/hamrahi" className="font-bold text-violet-700 underline underline-offset-4 hover:text-violet-900">راهنمای ثبت همراهی</Link> را مطالعه کن.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="px-4 pb-12 pt-6 sm:px-6 sm:pb-16 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-4 rounded-[1.5rem] border border-violet-100 bg-white p-4 shadow-xl shadow-violet-100/50 sm:rounded-[2rem] sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-violet-100 text-violet-700">
              <HelpCircle className="h-7 w-7" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-950 sm:text-xl">
                هنوز سوالی داری؟
              </h2>
              <p className="mt-1 text-xs leading-6 text-slate-500 sm:text-sm">
                تیم پشتیبانی رواج همیشه همراهته.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:min-w-[430px]">
            <Link
              href="/faq"
              className="group inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 py-3.5 text-sm font-extrabold text-white shadow-xl shadow-violet-200 transition duration-300 hover:-translate-y-1 hover:scale-[1.02] hover:bg-violet-800"
            >
              سوالات متداول
              <HelpCircle className="h-5 w-5 transition duration-300 group-hover:rotate-6 group-hover:scale-110" aria-hidden="true" />
            </Link>

            <Link
              href="/contact"
              className="group inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-6 py-3.5 text-sm font-extrabold text-violet-700 shadow-sm transition duration-300 hover:-translate-y-1 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-100"
            >
              تماس با پشتیبانی
              <Headphones className="h-5 w-5 transition duration-300 group-hover:-rotate-6 group-hover:scale-110" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
