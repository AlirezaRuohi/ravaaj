import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Code2,
  Globe2,
  Heart,
  Lightbulb,
  Rocket,
  ShieldCheck,
  Target,
  UserRound,
  UsersRound,
} from "lucide-react";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import AboutMotion from "./AboutMotion";
import styles from "./about.module.css";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const HERO_IMAGE = "/images/about/hero.webp";

export const metadata: Metadata = {
  title: "درباره رواج | داستان و آدم‌های پشت رواج",
  description:
    "رواج جایی برای کشف محصولات تازه، مطرح کردن نیازها و نزدیک‌تر شدن کاربران و سازنده‌هاست.",
  alternates: { canonical: "/about" },
  openGraph: {
    title: "درباره رواج",
    description: "داستان رواج و آدم‌هایی که پشت ساخت آن هستند.",
    url: "/about",
    type: "website",
    siteName: "رواج",
    locale: "fa_IR",
    images: [
      {
        url: HERO_IMAGE,
        width: 1672,
        height: 941,
        alt: "تصویر سه‌بعدی برند رواج برای صفحه درباره ما",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "درباره رواج",
    description: "داستان رواج و آدم‌هایی که پشت ساخت آن هستند.",
    images: [HERO_IMAGE],
  },
  robots: { index: true, follow: true },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  name: "درباره رواج",
  url: `${SITE_URL}/about`,
  inLanguage: "fa-IR",
  description:
    "درباره رواج؛ فضایی برای کشف محصولات تازه، ثبت نیاز و ارتباط نزدیک‌تر با سازنده‌ها.",
  isPartOf: {
    "@type": "WebSite",
    name: "رواج",
    url: SITE_URL,
  },
  about: {
    "@type": "Organization",
    name: "رواج",
    url: SITE_URL,
    logo: `${SITE_URL}/icons/ravaj.svg`,
  },
};

const values = [
  {
    title: "پیدا کردن راحت‌تر",
    description:
      "اگر برای پیدا کردن یک محصول تازه مجبور شوید چند سایت و شبکه اجتماعی را بگردید، رواج هنوز کارش را درست انجام نداده.",
    icon: BarChart3,
    tone: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  },
  {
    title: "هر چیزی را اضافه نمی‌کنیم",
    description:
      "قابلیت جدید فقط وقتی می‌ماند که واقعاً به درد بخورد. زیاد شدن گزینه‌ها و شلوغ‌تر شدن صفحه برای ما پیشرفت نیست.",
    icon: Heart,
    tone: "bg-rose-50 text-rose-500 ring-rose-100",
  },
  {
    title: "امنیت را عقب نمی‌اندازیم",
    description:
      "بخش‌های حساس را قبل از انتشار چندبار بررسی می‌کنیم و برای همین از تست مستقل هم کمک می‌گیریم. ترجیح می‌دهیم چیزی دیرتر منتشر شود تا سرسری.",
    icon: ShieldCheck,
    tone: "bg-amber-50 text-amber-600 ring-amber-100",
  },
  {
    title: "بازخورد را می‌خوانیم",
    description:
      "چیزی که موقع ساخت خوب به نظر می‌رسد، ممکن است در استفاده واقعی خوب نباشد. نظر کاربران کمک می‌کند بفهمیم کجا باید تغییر بدهیم.",
    icon: UserRound,
    tone: "bg-violet-50 text-violet-700 ring-violet-100",
  },
];

const storyPoints = [
  {
    title: "محصول‌های تازه",
    description:
      "محصول‌هایی را یک‌جا ببینید که شاید در جست‌وجوهای معمول یا شبکه‌های اجتماعی به‌راحتی پیدایشان نکنید.",
    icon: Target,
    tone: "text-rose-500 bg-rose-50",
  },
  {
    title: "نزدیک‌تر به سازنده",
    description:
      "سازنده محصولش را معرفی می‌کند و می‌تواند از نظر، رأی و رفتار کاربران بازخورد مستقیم‌تری بگیرد.",
    icon: CheckCircle2,
    tone: "text-violet-700 bg-violet-50",
  },
  {
    title: "نیاز قبل از راه‌حل",
    description:
      "کاربر می‌تواند مسئله‌ای را که واقعاً دارد مطرح کند تا قبل از ساختن، خود نیاز دیده و سنجیده شود.",
    icon: BarChart3,
    tone: "text-emerald-600 bg-emerald-50",
  },
];

const memberSocialLinks = [
  { label: "LinkedIn", icon: UsersRound, key: "linkedin" },
  { label: "GitHub", icon: Code2, key: "github" },
  { label: "وب‌سایت شخصی", icon: Globe2, key: "website" },
] as const;

type MemberLinksProps = {
  github?: string;
  linkedin?: string;
  website?: string;
};

function MemberLinks({ github, linkedin, website }: MemberLinksProps) {
  const urls: Record<(typeof memberSocialLinks)[number]["key"], string | undefined> = {
    github,
    linkedin,
    website,
  };

  return (
    <div className={`${styles.memberLinks} border-t border-violet-100/80 pt-5`}>
      <p className="mb-3 text-[11px] font-black text-slate-400">لینک‌های شخصی</p>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {memberSocialLinks.map(({ label, icon: Icon, key }) => {
          const href = urls[key];
          const responsiveSpan = key === "website" ? "col-span-2 sm:col-span-1" : "";
          const content = (
            <>
              <Icon className="h-4 w-4 text-violet-600" aria-hidden="true" />
              <span>{label}</span>
            </>
          );

          if (href) {
            return (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noreferrer noopener"
                className={`${styles.socialLink} ${responsiveSpan} inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-violet-100 bg-white/95 px-2.5 text-xs font-black text-slate-600 no-underline shadow-sm sm:px-3.5`}
              >
                {content}
              </a>
            );
          }

          return (
            <span
              key={label}
              role="link"
              aria-disabled="true"
              title="آدرس این لینک هنوز اضافه نشده"
              className={`${styles.socialLink} ${responsiveSpan} inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-violet-100 bg-white/95 px-2.5 text-xs font-black text-slate-600 shadow-sm sm:px-3.5`}
            >
              {content}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default function AboutPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <RavajHeader />
      <AboutMotion />

      <main dir="rtl" lang="fa" className={`${styles.page} text-right text-slate-950`}>
        <section className="relative px-4 pb-8 pt-16 sm:px-6 sm:pb-12 sm:pt-20 lg:px-8 lg:pb-16 lg:pt-24">
          <div className="relative mx-auto grid w-full max-w-[1440px] items-center gap-7 sm:gap-8 lg:grid-cols-[1.02fr_.98fr] lg:gap-12 lg:[direction:ltr] xl:gap-16">
            <div
              dir="rtl"
              data-about-reveal
              className={`${styles.reveal} ${styles.heroVisual} order-2 mx-auto w-[92%] max-w-[680px] sm:w-full lg:order-1 lg:max-w-[720px]`}
            >
              <Image
                src={HERO_IMAGE}
                alt="تصویر سه‌بعدی لوگوی رواج در کنار نمادهای جامعه، رشد، اعتماد و همراهی"
                width={1672}
                height={941}
                priority
                sizes="(max-width: 639px) 86vw, (max-width: 1024px) 92vw, 50vw"
                className={styles.heroImage}
              />
            </div>

            <div
              dir="rtl"
              data-about-reveal
              className={`${styles.reveal} order-1 min-w-0 text-center lg:order-2 lg:text-right`}
            >
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50/90 px-4 py-2 text-xs font-black text-amber-700 shadow-sm shadow-amber-100/70 sm:mb-5 sm:text-sm">
                <span
                  className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_0_5px_rgba(251,191,36,.14)]"
                  aria-hidden="true"
                />
                درباره رواج
              </div>

              <h1 className="text-[2rem] font-black leading-[1.2] tracking-[-0.05em] text-slate-950 sm:text-[2.4rem] md:text-[2.8rem] lg:text-[clamp(2.75rem,4.7vw,4rem)] lg:leading-[1.18]">
                <span className="text-violet-700">رواج</span>؛ انتخاب بهتر، ساده‌تر.
              </h1>

              <p className="mx-auto mt-4 max-w-[680px] text-sm font-semibold leading-7 text-slate-600 sm:mt-5 sm:text-base sm:leading-8 md:text-lg md:leading-9 lg:mx-0">
                رواج را ساختیم تا محصول‌های تازه را راحت‌تر پیدا کنید، نیازتان را مطرح کنید و مستقیم‌تر به سازنده‌ها برسید. هدف ما این است که مسیر کشف، مقایسه و تصمیم‌گیری کمتر پراکنده و کاربردی‌تر باشد.
              </p>

              <div className="mt-6 flex flex-col justify-center gap-3 sm:mt-7 sm:flex-row sm:flex-wrap lg:justify-start">
                <Link
                  href="#story"
                  className="group inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 py-3 text-sm font-black text-white no-underline shadow-[0_18px_45px_rgba(109,40,217,.24)] transition duration-300 hover:-translate-y-1 hover:bg-violet-800 hover:shadow-[0_24px_60px_rgba(109,40,217,.3)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
                >
                  داستان رواج
                  <ArrowLeft
                    className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  href="/products"
                  className="group inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-white/90 px-6 py-3 text-sm font-black text-amber-700 no-underline shadow-sm transition duration-300 hover:-translate-y-1 hover:bg-amber-50 hover:shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-100"
                >
                  دیدن محصولات
                  <Rocket
                    className="h-4 w-4 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section
          id="story"
          className={`${styles.anchorSection} ${styles.firstContentSection} relative px-4 pb-12 sm:px-6 sm:pb-16 lg:px-8 lg:pb-20`}
        >
          <div
            data-about-reveal
            className={`${styles.reveal} ${styles.storyPanel} mx-auto max-w-[1320px] overflow-hidden rounded-[30px] border border-violet-100 p-5 shadow-[0_24px_80px_rgba(76,29,149,.08)] sm:rounded-[34px] sm:p-8 lg:p-10`}
          >
            <div className="grid gap-8 lg:grid-cols-[1fr_.95fr] lg:items-center lg:gap-14">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-xs font-black text-violet-700 shadow-sm ring-1 ring-violet-100">
                  <Lightbulb className="h-4 w-4" aria-hidden="true" />
                  داستان رواج
                </span>
                <h2 className="mt-5 text-3xl font-black leading-tight tracking-[-0.04em] sm:text-4xl lg:text-5xl">
                  همه‌چیز از <span className="text-violet-700">پراکندگی</span> شروع شد.
                </h2>
                <p className="mt-5 max-w-2xl text-sm font-semibold leading-8 text-slate-600 sm:text-base sm:leading-9">
                  پیدا کردن محصول‌های تازه، فهمیدن اینکه برای چه کسی مناسب‌اند و رسیدن به خود سازنده معمولاً بین سایت‌ها و شبکه‌های اجتماعی پخش است. رواج از همین مسئله شروع شد؛ یک جای مشخص برای کشف محصول، مطرح کردن نیاز و گرفتن بازخورد واقعی. می‌خواهیم فاصله بین کسی که چیزی می‌سازد و کسی که از آن استفاده می‌کند کمتر شود.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1">
                {storyPoints.map(({ title, description, icon: Icon, tone }, index) => (
                  <div
                    key={title}
                    className={`group flex min-h-24 items-center gap-4 rounded-[24px] border border-white/80 bg-white/82 p-4 shadow-[0_16px_42px_rgba(76,29,149,.06)] backdrop-blur transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_56px_rgba(76,29,149,.1)] ${index === storyPoints.length - 1 ? "md:col-span-2 lg:col-span-1" : ""}`}
                  >
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tone}`}>
                      <Icon
                        className="h-5 w-5 transition-transform duration-300 group-hover:scale-110"
                        aria-hidden="true"
                      />
                    </span>
                    <div className="min-w-0">
                      <strong className="block text-sm font-black text-slate-900 sm:text-base">
                        {title}
                      </strong>
                      <span className="mt-1 block text-xs font-semibold leading-6 text-slate-500">
                        {description}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section
          id="team"
          className={`${styles.anchorSection} px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20`}
        >
          <div className="mx-auto max-w-[1320px]">
            <div data-about-reveal className={`${styles.reveal} text-center`}>
              <span className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700 ring-1 ring-violet-100">
                <UsersRound className="h-4 w-4" aria-hidden="true" />
                آدم‌های پشت رواج
              </span>
              <h2 className="mt-4 text-3xl font-black tracking-[-0.04em] sm:text-4xl lg:text-5xl">
                فعلاً دو نفریم.
              </h2>
              <p className="mx-auto mt-4 max-w-3xl text-sm font-semibold leading-8 text-slate-500 sm:text-base sm:leading-9">
                بخش اصلی رواج را من می‌سازم و دوستم در تست‌های امنیتی کمک می‌کند. تیم کوچک است، اما همین باعث شده تصمیم‌ها نزدیک به خود محصول و بر اساس چیزی که واقعاً در استفاده می‌بینیم گرفته شوند.
              </p>
            </div>

            <div className="mt-9 grid items-stretch gap-5 lg:grid-cols-2">
              <article
                data-about-reveal
                className={`${styles.reveal} ${styles.glassCard} ${styles.teamCard} h-full rounded-[30px] p-4 sm:p-5`}
              >
                <div className={`${styles.memberCardInner} relative z-10 h-full`}>
                  <div
                    className={`${styles.memberPhotoSlot} ${styles.memberPhotoViolet}`}
                    aria-label="جای عکس علیرضا"
                  >
                    <span aria-hidden="true">ع</span>
                    <small>عکس سازنده</small>
                  </div>

                  <div dir="rtl" className={`${styles.memberContent} px-1 pb-1 pt-5 sm:px-2 sm:pt-6`}>
                    <h3 className="text-xl font-black text-slate-950 sm:text-2xl">علیرضا</h3>
                    <p className="mt-1 text-xs font-black text-violet-700 sm:text-sm">
                      بنیان‌گذار و توسعه‌دهنده رواج
                    </p>
                    <p className="mt-4 text-sm font-semibold leading-8 text-slate-600 sm:text-base sm:leading-9">
                      رواج را از صفر شروع کردم و طراحی محصول و بخش فنی آن را پیش می‌برم؛ از تجربه کاربری و معماری تا پیاده‌سازی و نگهداری. سعی می‌کنم هر قابلیت قبل از اضافه شدن یک دلیل روشن داشته باشد و واقعاً بخشی از مسیر کاربر را بهتر کند. هدفم این است که رواج با رشدش همچنان ساده، سریع و قابل فهم بماند.
                    </p>
                    <div className="mb-8 mt-5 flex flex-wrap gap-2 sm:mb-9">
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 ring-1 ring-violet-100">
                        <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                        توسعه محصول
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-black text-amber-700 ring-1 ring-amber-100">
                        <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                        طراحی محصول
                      </span>
                    </div>
                    <MemberLinks github="https://github.com/AlirezaRuohi" />
                  </div>
                </div>
              </article>

              <article
                data-about-reveal
                className={`${styles.reveal} ${styles.glassCard} ${styles.teamCard} h-full rounded-[30px] p-4 sm:p-5`}
              >
                <div className={`${styles.memberCardInner} relative z-10 h-full`}>
                  <div
                    className={`${styles.memberPhotoSlot} ${styles.memberPhotoAmber}`}
                    aria-label="جای عکس همکار امنیت"
                  >
                    <ShieldCheck className="h-16 w-16" aria-hidden="true" />
                    <small>عکس سازنده</small>
                  </div>

                  <div dir="rtl" className={`${styles.memberContent} px-1 pb-1 pt-5 sm:px-2 sm:pt-6`}>
                    <h3 className="text-xl font-black text-slate-950 sm:text-2xl">همکار امنیت</h3>
                    <p className="mt-1 text-xs font-black text-amber-700 sm:text-sm">
                      همکاری در تست‌های امنیتی رواج
                    </p>
                    <p className="mt-4 text-sm font-semibold leading-8 text-slate-600 sm:text-base sm:leading-9">
                      دوستم بخش‌های حساس رواج را با یک نگاه مستقل بررسی می‌کند تا ایرادهایی که ممکن است در روند توسعه دیده نشوند، زودتر پیدا شوند. تمرکز این همکاری روی سناریوهای امنیتی، رفتارهای غیرمنتظره و کیفیت نسخه‌هایی است که منتشر می‌کنیم. هدف ساده است: مشکلات را قبل از رسیدن به کاربر پیدا کنیم.
                    </p>
                    <div className="mb-8 mt-5 flex flex-wrap gap-2 sm:mb-9">
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-black text-amber-700 ring-1 ring-amber-100">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        تست امنیت
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-black text-rose-600 ring-1 ring-rose-100">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        بررسی مستقل
                      </span>
                    </div>
                    <MemberLinks />
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section
          id="values"
          className={`${styles.anchorSection} px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20`}
        >
          <div className="mx-auto max-w-[1320px]">
            <div data-about-reveal className={`${styles.reveal} text-center`}>
              <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-black text-violet-700 shadow-sm ring-1 ring-violet-100">
                <Heart className="h-4 w-4 text-rose-500" aria-hidden="true" />
                چیزی که برایمان مهم است
              </span>
              <h2 className="mt-4 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
                چند چیز که موقع ساخت رواج حواسمان به آن‌هاست
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-sm font-semibold leading-8 text-slate-500 sm:text-base">
                این چهار مورد همان چیزهایی‌اند که موقع ساخت و تغییر رواج مدام بهشان برمی‌گردیم.
              </p>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {values.map(({ title, description, icon: Icon, tone }) => (
                <article
                  key={title}
                  data-about-reveal
                  className={`${styles.reveal} ${styles.valueCard} rounded-[26px] border border-violet-100 bg-white/90 p-5 shadow-[0_16px_48px_rgba(76,29,149,.055)] sm:p-6`}
                >
                  <span className={`grid h-12 w-12 place-items-center rounded-2xl ring-1 ${tone}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-lg font-black text-slate-950">{title}</h3>
                  <p className="mt-2 text-sm font-semibold leading-7 text-slate-500">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-16 pt-8 sm:px-6 sm:pb-20 lg:px-8 lg:pb-24">
          <div
            data-about-reveal
            className={`${styles.reveal} ${styles.cta} mx-auto max-w-[1320px] rounded-[32px] px-5 py-8 text-white shadow-[0_30px_80px_rgba(76,29,149,.22)] sm:px-8 sm:py-10 lg:px-12`}
          >
            <div className="relative z-10 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-2 text-xs font-black text-white/90 backdrop-blur">
                  <Rocket className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  رواج هنوز اول راه است
                </div>
                <h2 className="mt-4 text-2xl font-black leading-tight tracking-[-0.04em] sm:text-3xl lg:text-4xl">
                  رواج را با استفاده واقعی بهتر می‌کنیم.
                </h2>
                <p className="mt-3 max-w-2xl text-sm font-semibold leading-7 text-white/78 sm:text-base sm:leading-8">
                  محصول‌ها را ببینید، نیازتان را مطرح کنید و اگر چیزی در تجربه رواج خوب یا بد بود به ما بگویید. بخش مهمی از تصمیم‌های بعدی از همین استفاده و بازخورد واقعی می‌آید.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/products"
                  className="group inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-white px-5 text-sm font-black text-violet-700 no-underline shadow-[0_14px_34px_rgba(255,255,255,.16)] transition duration-300 hover:-translate-y-1 hover:bg-violet-50"
                >
                  دیدن محصولات
                  <ArrowLeft
                    className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex h-12 cursor-pointer items-center justify-center rounded-2xl border border-white/25 bg-white/10 px-5 text-sm font-black text-white no-underline backdrop-blur transition duration-300 hover:-translate-y-1 hover:bg-white/16"
                >
                  تماس با ما
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <RavajFooter showCta={false} />
    </>
  );
}