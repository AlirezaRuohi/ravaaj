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
    "رواج جایی برای کشف و معرفی محصولات تازه، ثبت نیازها و همراه شدن با سازنده‌هاست. اینجا از دلیل ساخت رواج و آدم‌های پشت آن می‌گوییم.",
  alternates: { canonical: "/about" },
  openGraph: {
    title: "درباره رواج",
    description:
      "رواج را ساختیم تا کشف محصولات تازه، دنبال کردن سازنده‌ها و رسیدن به انتخاب بهتر، ساده‌تر و یک‌جا باشد.",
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
    "درباره رواج؛ سکویی برای کشف و معرفی محصولات تازه، ثبت نیاز و همراه شدن با سازنده‌ها.",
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
    title: "کشف باید ساده باشد",
    description: "کاربر نباید برای پیدا کردن یک محصول تازه بین ده‌ها صفحه و منبع پراکنده بچرخد.",
    icon: BarChart3,
    tone: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  },
  {
    title: "جزئیات اضافه نمی‌خواهیم",
    description:
      "هر بخش رواج باید دلیل مشخصی داشته باشد؛ اگر به انتخاب یا کشف بهتر کمک نکند، جایش در محصول نیست.",
    icon: Heart,
    tone: "bg-rose-50 text-rose-500 ring-rose-100",
  },
  {
    title: "اعتماد با دقت ساخته می‌شود",
    description:
      "از کیفیت تجربه تا امنیت بخش‌های حساس، ترجیح می‌دهیم آهسته‌تر پیش برویم اما چیزی را سرسری تحویل ندهیم.",
    icon: ShieldCheck,
    tone: "bg-amber-50 text-amber-600 ring-amber-100",
  },
  {
    title: "بازخورد بخشی از ساختن است",
    description:
      "رواج را پشت درهای بسته نمی‌سازیم؛ استفاده واقعی کاربران و بازخورد آن‌ها مسیر نسخه‌های بعدی را شکل می‌دهد.",
    icon: UserRound,
    tone: "bg-violet-50 text-violet-700 ring-violet-100",
  },
];

const storyPoints = [
  {
    title: "محصول‌های تازه در یک جا",
    description:
      "جایی برای دیدن محصول‌های جدید، دنبال کردنشان و پیدا کردن چیزهایی که ارزش امتحان کردن دارند.",
    icon: Target,
    tone: "text-rose-500 bg-rose-50",
  },
  {
    title: "سازنده و کاربر نزدیک‌تر",
    description:
      "سازنده محصولش را معرفی می‌کند و به‌جای حدس زدن، از رأی، نظر و رفتار واقعی کاربران بازخورد می‌گیرد.",
    icon: CheckCircle2,
    tone: "text-violet-700 bg-violet-50",
  },
  {
    title: "نیاز قبل از راه‌حل",
    description:
      "کاربر می‌تواند چیزی را که واقعاً به آن نیاز دارد مطرح کند و سازنده‌ها ببینند چه مسئله‌ای ارزش ساختن دارد.",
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
    <div className="mt-6 border-t border-violet-100/80 pt-5">
      <p className="mb-3 text-[11px] font-black text-slate-400">لینک‌های شخصی</p>
      <div className="flex flex-wrap gap-2.5">
        {memberSocialLinks.map(({ label, icon: Icon, key }) => {
          const href = urls[key];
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
                className={`${styles.socialLink} inline-flex h-11 items-center gap-2 rounded-xl border border-violet-100 bg-white/95 px-3.5 text-xs font-black text-slate-600 no-underline shadow-sm`}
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
              className={`${styles.socialLink} inline-flex h-11 items-center gap-2 rounded-xl border border-violet-100 bg-white/95 px-3.5 text-xs font-black text-slate-600 shadow-sm`}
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
        <section className="relative px-4 pb-12 pt-20 sm:px-6 sm:pb-16 sm:pt-24 lg:px-8 lg:pb-20 lg:pt-28">
          <div className="relative mx-auto grid w-full max-w-[1440px] items-center gap-10 lg:grid-cols-[1.02fr_.98fr] lg:gap-12 lg:[direction:ltr] xl:gap-16">
            <div
              dir="rtl"
              data-about-reveal
              className={`${styles.reveal} ${styles.heroVisual} order-2 mx-auto w-full max-w-[720px] lg:order-1`}
            >
              <Image
                src={HERO_IMAGE}
                alt="تصویر سه‌بعدی لوگوی رواج در کنار نمادهای جامعه، رشد، اعتماد و همراهی"
                width={1672}
                height={941}
                priority
                sizes="(max-width: 1024px) 92vw, 50vw"
                className={styles.heroImage}
              />
            </div>

            <div
              dir="rtl"
              data-about-reveal
              className={`${styles.reveal} order-1 min-w-0 text-center lg:order-2 lg:text-right`}
            >
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50/90 px-4 py-2 text-xs font-black text-amber-700 shadow-sm shadow-amber-100/70 sm:text-sm">
                <span
                  className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_0_5px_rgba(251,191,36,.14)]"
                  aria-hidden="true"
                />
                درباره رواج
              </div>

              <h1 className="text-[clamp(2.35rem,5.6vw,5rem)] font-black leading-[1.16] tracking-[-0.055em] text-slate-950">
                <span className="text-violet-700">رواج</span> از یک سؤال ساده شروع شد؛ چرا پیدا کردن یک محصول خوب باید این‌قدر پراکنده باشد؟
              </h1>

              <p className="mx-auto mt-6 max-w-[700px] text-sm font-semibold leading-8 text-slate-600 sm:text-base md:text-lg md:leading-9 lg:mx-0">
                رواج را ساختیم تا محصول‌های تازه را یک‌جا کشف کنید، سازنده‌ها را دنبال کنید، نیازهایی که واقعاً دارید مطرح کنید و اگر محصولی ارزش ادامه دادن داشت، کنار سازنده‌اش باشید. هنوز در شروع مسیر هستیم و خود رواج هم هر روز در حال تغییر و بهتر شدن است.
              </p>

              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap lg:justify-start">
                <Link
                  href="#story"
                  className="group inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 py-3 text-sm font-black text-white no-underline shadow-[0_18px_45px_rgba(109,40,217,.24)] transition duration-300 hover:-translate-y-1 hover:bg-violet-800 hover:shadow-[0_24px_60px_rgba(109,40,217,.3)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
                >
                  چرا رواج را ساختیم؟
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
          className={`${styles.anchorSection} relative px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20`}
        >
          <div
            data-about-reveal
            className={`${styles.reveal} ${styles.storyPanel} mx-auto max-w-[1320px] overflow-hidden rounded-[34px] border border-violet-100 p-5 shadow-[0_24px_80px_rgba(76,29,149,.08)] sm:p-8 lg:p-10`}
          >
            <div className="grid gap-8 lg:grid-cols-[1fr_.95fr] lg:items-center lg:gap-14">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-xs font-black text-violet-700 shadow-sm ring-1 ring-violet-100">
                  <Lightbulb className="h-4 w-4" aria-hidden="true" />
                  داستان رواج
                </span>
                <h2 className="mt-5 text-3xl font-black leading-tight tracking-[-0.04em] sm:text-4xl lg:text-5xl">
                  قرار نبود رواج فقط یک <span className="text-violet-700">فهرست محصول</span> باشد.
                </h2>
                <p className="mt-5 max-w-2xl text-sm font-semibold leading-8 text-slate-600 sm:text-base sm:leading-9">
                  ایده از جایی جدی شد که دیدیم پیدا کردن محصول‌های تازه، فهمیدن اینکه واقعاً به درد چه کسی می‌خورند و رسیدن به خود سازنده معمولاً بین شبکه‌های اجتماعی، سایت‌ها و پیام‌های پراکنده گم می‌شود. رواج را برای جمع کردن همین مسیر ساختیم: سازنده بتواند محصولش را معرفی کند و بازخورد بگیرد، کاربر بتواند محصول‌های تازه را کشف و دنبال کند و حتی قبل از ساخته شدن یک راه‌حل، نیازش را مطرح کند. بخش «همراهی» هم از همین نگاه آمده؛ اینکه بعضی محصول‌ها برای ادامه مسیر فقط به دیده‌شدن نیاز ندارند و به آدم‌هایی نیاز دارند که واقعاً بخواهند کنارشان باشند.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
                {storyPoints.map(({ title, description, icon: Icon, tone }) => (
                  <div
                    key={title}
                    className="group flex min-h-28 items-center gap-4 rounded-[24px] border border-white/80 bg-white/82 p-4 shadow-[0_16px_42px_rgba(76,29,149,.06)] backdrop-blur transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_56px_rgba(76,29,149,.1)]"
                  >
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tone}`}>
                      <Icon
                        className="h-5 w-5 transition-transform duration-300 group-hover:scale-110"
                        aria-hidden="true"
                      />
                    </span>
                    <div>
                      <strong className="block text-sm font-black text-slate-900 sm:text-base">{title}</strong>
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
                پشت رواج فعلاً دو نفریم.
              </h2>
              <p className="mx-auto mt-4 max-w-3xl text-sm font-semibold leading-8 text-slate-500 sm:text-base">
                بخش اصلی محصول را من می‌سازم و در تست‌های امنیتی از کمک دوستم استفاده می‌کنم. تیم بزرگی نداریم؛ بیشتر تصمیم‌ها هنوز مستقیم و نزدیک به خود محصول گرفته می‌شوند و همین باعث می‌شود سریع‌تر بفهمیم چه چیزی واقعاً برای رواج لازم است و چه چیزی فقط شلوغش می‌کند.
              </p>
            </div>

            <div className="mt-9 grid gap-5 lg:grid-cols-2">
              <article
                data-about-reveal
                className={`${styles.reveal} ${styles.glassCard} ${styles.teamCard} rounded-[30px] p-4 sm:p-5`}
              >
                <div className="relative z-10">
                  <div
                    className={`${styles.memberPhotoSlot} ${styles.memberPhotoViolet}`}
                    aria-label="جای عکس علیرضا"
                  >
                    <span aria-hidden="true">ع</span>
                    <small>عکس سازنده</small>
                  </div>

                  <div dir="rtl" className="px-1 pb-1 pt-5 sm:px-2 sm:pt-6">
                    <h3 className="text-xl font-black text-slate-950 sm:text-2xl">علیرضا</h3>
                    <p className="mt-1 text-xs font-black text-violet-700 sm:text-sm">
                      بنیان‌گذار و توسعه‌دهنده رواج
                    </p>
                    <p className="mt-4 text-sm font-semibold leading-8 text-slate-600 sm:text-base sm:leading-9">
                      رواج را از صفر شروع کردم و هنوز بخش اصلی ساخت محصول را خودم پیش می‌برم؛ از شکل دادن ایده و طراحی تجربه کاربری گرفته تا معماری فنی، پیاده‌سازی فرانت‌اند و بک‌اند، دیتابیس، استقرار و نگهداری سرویس. برای من رواج فقط یک پروژه برنامه‌نویسی نیست؛ محصولی است که باید در استفاده روزمره ساده و قابل فهم بماند. به همین خاطر خیلی از تصمیم‌ها را با این سؤال می‌سنجم که آیا این قابلیت واقعاً کار کاربر یا سازنده را راحت‌تر می‌کند، یا فقط یک امکان دیگر به محصول اضافه می‌کند. بخش زیادی از مسیر رواج هم با همین آزمون و خطا جلو رفته: ساختن، استفاده کردن، دیدن مشکل و دوباره بهتر کردن.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 ring-1 ring-violet-100">
                        <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                        توسعه محصول
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-black text-amber-700 ring-1 ring-amber-100">
                        <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                        طراحی و تصمیم محصول
                      </span>
                    </div>
                    <MemberLinks github="https://github.com/AlirezaRuohi" />
                  </div>
                </div>
              </article>

              <article
                data-about-reveal
                className={`${styles.reveal} ${styles.glassCard} ${styles.teamCard} rounded-[30px] p-4 sm:p-5`}
              >
                <div className="relative z-10">
                  <div
                    className={`${styles.memberPhotoSlot} ${styles.memberPhotoAmber}`}
                    aria-label="جای عکس همکار امنیت"
                  >
                    <ShieldCheck className="h-16 w-16" aria-hidden="true" />
                    <small>عکس سازنده</small>
                  </div>

                  <div dir="rtl" className="px-1 pb-1 pt-5 sm:px-2 sm:pt-6">
                    <h3 className="text-xl font-black text-slate-950 sm:text-2xl">همکار امنیت</h3>
                    <p className="mt-1 text-xs font-black text-amber-700 sm:text-sm">
                      همکاری در تست‌های امنیتی رواج
                    </p>
                    <p className="mt-4 text-sm font-semibold leading-8 text-slate-600 sm:text-base sm:leading-9">
                      در بخش‌هایی که نیاز به نگاه مستقل‌تری دارند، دوستم در تست‌های امنیتی رواج کمک می‌کند. این همکاری بیشتر برای این است که مسیرهای حساس فقط از نگاه کسی که آن‌ها را ساخته بررسی نشوند. سناریوهای مختلف امتحان می‌شوند، رفتارهای غیرمنتظره پیدا می‌شوند و هر جا ایرادی ببینیم قبل از اینکه تبدیل به مشکل واقعی شود برمی‌گردیم سراغش. قرار نیست از این همکاری یک عنوان بزرگ بسازیم؛ همین که رواج با دقت بیشتری جلو برود و چیزی که به کاربر تحویل می‌دهیم قابل اعتمادتر باشد، برای ما کافی است.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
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
                چند اصل ساده که رواج را با آن‌ها جلو می‌بریم
              </h2>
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
                  بهترین راه شناختن رواج، استفاده کردن از خود رواج است.
                </h2>
                <p className="mt-3 max-w-2xl text-sm font-semibold leading-7 text-white/78 sm:text-base">
                  محصول‌های تازه را ببینید، نیازتان را مطرح کنید و اگر چیزی در تجربه رواج خوب یا بد بود، به ما بگویید. بخش مهمی از چیزهایی که بعداً می‌سازیم از همین استفاده واقعی می‌آید.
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
