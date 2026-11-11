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
import AdditionalTeamMembers from "./AdditionalTeamMembers";
import styles from "./about.module.css";
import { getPublicSiteUrl } from "@/lib/site-url";

const SITE_URL = getPublicSiteUrl();
const HERO_IMAGE = "/images/about/hero.webp";

export const metadata: Metadata = {
  title: "درباره رواج | علیرضا روحی (Alireza Rohi)، بنیان‌گذار رواج",
  description:
    "با رواج و بنیان‌گذار آن، علیرضا روحی (Alireza Rohi)، آشنا شوید؛ داستان شکل‌گیری پلتفرم کشف محصولات دیجیتال و مسیر توسعه آن.",
  alternates: { canonical: "/about" },
  openGraph: {
    title: "درباره رواج و بنیان‌گذار آن، علیرضا روحی (Alireza Rohi)",
    description: "داستان رواج و معرفی علیرضا روحی (Alireza Rohi)، بنیان‌گذار و توسعه‌دهنده رواج.",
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
    title: "درباره رواج | علیرضا روحی (Alireza Rohi)، بنیان‌گذار رواج",
    description: "با رواج و بنیان‌گذار آن، علیرضا روحی (Alireza Rohi)، آشنا شوید؛ داستان شکل‌گیری پلتفرم کشف محصولات دیجیتال و مسیر توسعه آن.",
    images: [HERO_IMAGE],
  },
  robots: { index: true, follow: true },
};

const founderId = `${SITE_URL}/about#alireza-rohi`;

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "AboutPage",
      "@id": `${SITE_URL}/about#about-page`,
      name: "درباره رواج",
      url: `${SITE_URL}/about`,
      inLanguage: "fa-IR",
      description:
        "درباره رواج؛ فضایی برای کشف محصولات تازه، ثبت نیاز و ارتباط نزدیک‌تر با سازنده‌ها.",
      isPartOf: { "@id": `${SITE_URL}#website` },
      about: { "@id": `${SITE_URL}#organization` },
      mainEntity: { "@id": `${SITE_URL}#organization` },
      mentions: { "@id": founderId },
    },
    {
      "@type": "Person",
      "@id": founderId,
      name: "علیرضا روحی",
      alternateName: "Alireza Rohi",
      jobTitle: "بنیان‌گذار و توسعه‌دهنده رواج",
      url: `${SITE_URL}/about#alireza-rohi`,
      description:
        "علیرضا روحی (Alireza Rohi) بنیان‌گذار و توسعه‌دهنده رواج است و روی طراحی و توسعه محصول کار می‌کند.",
      worksFor: { "@id": `${SITE_URL}#organization` },
      sameAs: ["https://github.com/AlirezaRuohi"],
    },
  ],
};

const values = [
  {
    title: "پیدا کردن راحت‌تر",
    description:
      "قرار نیست برای پیدا کردن یک محصول تازه چند جا را زیر و رو کنید. اگر هنوز مجبور به این کار باشید، یعنی رواج باید بهتر شود.",
    icon: BarChart3,
    tone: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  },
  {
    title: "هر چیزی را اضافه نمی‌کنیم",
    description:
      "هر قابلیت تازه‌ای لزوماً مفید نیست. چیزی را اضافه می‌کنیم که واقعاً مسئله‌ای را حل کند، نه اینکه فقط صفحه را شلوغ‌تر کند.",
    icon: Heart,
    tone: "bg-rose-50 text-rose-500 ring-rose-100",
  },
  {
    title: "امنیت را عقب نمی‌اندازیم",
    description:
      "امنیت برای ما کاری نیست که بماند برای آخر. بخش‌های حساس را قبل از انتشار بررسی می‌کنیم و برای تست مستقل هم وقت می‌گذاریم.",
    icon: ShieldCheck,
    tone: "bg-amber-50 text-amber-600 ring-amber-100",
  },
  {
    title: "بازخورد را می‌خوانیم",
    description:
      "چیزی که روی کاغذ خوب به نظر می‌رسد، ممکن است در استفاده واقعی جواب ندهد. برای همین بازخورد شما روی تغییرهای بعدی اثر می‌گذارد.",
    icon: UserRound,
    tone: "bg-violet-50 text-violet-700 ring-violet-100",
  },
];

const storyPoints = [
  {
    title: "محصول‌های تازه",
    description:
      "محصول‌های تازه را راحت‌تر پیدا کنید، بدون اینکه لازم باشد بین چند سایت و شبکه اجتماعی بگردید.",
    icon: Target,
    tone: "text-rose-500 bg-rose-50",
  },
  {
    title: "نزدیک‌تر به سازنده",
    description:
      "سازنده محصولش را معرفی می‌کند و نظر آدم‌هایی را می‌گیرد که واقعاً ممکن است از آن استفاده کنند.",
    icon: CheckCircle2,
    tone: "text-violet-700 bg-violet-50",
  },
  {
    title: "نیاز قبل از راه‌حل",
    description:
      "اگر مسئله‌ای دارید که هنوز راه‌حل خوبی برایش پیدا نکرده‌اید، می‌توانید خود نیاز را مطرح کنید و ببینید چند نفر دیگر هم همین دغدغه را دارند.",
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
  const availableLinks = memberSocialLinks.filter(({ key }) => Boolean(urls[key]));

  if (!availableLinks.length) return null;

  return (
    <div className={`${styles.memberLinks} border-t border-violet-100/80 pt-5`}>
      <p className="mb-3 text-[11px] font-black text-slate-400">لینک‌های شخصی</p>
      <div className={`grid gap-2.5 ${availableLinks.length === 1 ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3"}`}>
        {availableLinks.map(({ label, icon: Icon, key }) => (
          <a
            key={label}
            href={urls[key]}
            target="_blank"
            rel="noreferrer noopener"
            className={`${styles.socialLink} inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-violet-100 bg-white/95 px-3.5 text-xs font-black text-slate-600 no-underline shadow-sm`}
          >
            <Icon className="h-4 w-4 text-violet-600" aria-hidden="true" />
            <span>{label}</span>
          </a>
        ))}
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
                <span className="text-violet-700">رواج</span> از یک مسئله ساده شروع شد: همه‌چیز پراکنده بود
              </h1>

              <p className="mx-auto mt-4 max-w-[680px] text-sm font-semibold leading-7 text-slate-600 sm:mt-5 sm:text-base sm:leading-8 md:text-lg md:leading-9 lg:mx-0">
                برای پیدا کردن یک محصول تازه، شناختن سازنده‌اش یا حتی فهمیدن اینکه به درد ما می‌خورد یا نه، معمولاً باید بین چند سایت و شبکه اجتماعی بگردیم. رواج را ساختیم تا این مسیر جمع‌وجورتر شود.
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
                  ماجرا از همین <span className="text-violet-700">پراکندگی</span> شروع شد.
                </h2>
                <p className="mt-5 max-w-2xl text-sm font-semibold leading-8 text-slate-600 sm:text-base sm:leading-9">
                  هر بار که دنبال یک محصول تازه می‌گشتیم، بخشی از اطلاعات یک‌جا بود و بخشی جای دیگر. از طرفی سازنده‌ها هم برای رسیدن به آدم‌های درست مسیر ساده‌ای نداشتند. رواج را ساختیم تا کشف محصول، مطرح کردن نیاز و گرفتن بازخورد تا جای ممکن کنار هم اتفاق بیفتد.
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
                الان چهار نفریم.
              </h2>
              <p className="mx-auto mt-4 max-w-3xl text-sm font-semibold leading-8 text-slate-500 sm:text-base sm:leading-9">
                در رواج هر کدام روی بخشی از کار تمرکز داریم؛ از طراحی و توسعه محصول و امنیت گرفته تا هوش مصنوعی، مشاوره و فروش. همین همکاری نزدیک کمک می‌کند هم محصول را بهتر بسازیم و هم حرف کسانی را که از آن استفاده می‌کنند، بهتر بشنویم.
              </p>
            </div>

            <div className="mt-9 grid items-stretch gap-5 lg:grid-cols-2">
              <article
                id="alireza-rohi"
                data-about-reveal
                className={`${styles.reveal} ${styles.glassCard} ${styles.teamCard} h-full rounded-[30px] p-4 sm:p-5`}
              >
                <div className={`${styles.memberCardInner} relative z-10 h-full`}>
                  <div
                    className={`${styles.memberPhotoSlot} ${styles.memberPhotoViolet}`}
                    data-team-photo="alireza"
                    aria-label="جای عکس علیرضا روحی"
                  >
                    <span aria-hidden="true">ع</span>
                    <small>عکس سازنده</small>
                  </div>

                  <div dir="rtl" className={`${styles.memberContent} px-1 pb-1 pt-5 sm:px-2 sm:pt-6`}>
                    <h3 className="text-xl font-black text-slate-950 sm:text-2xl">
                      <span>علیرضا روحی</span>
                      <span lang="en" dir="ltr" className="mt-1 block text-sm font-semibold tracking-normal text-slate-500 sm:text-base">
                        Alireza Rohi
                      </span>
                    </h3>
                    <p className="mt-1 text-xs font-black text-violet-700 sm:text-sm">
                      بنیان‌گذار و توسعه‌دهنده رواج
                    </p>
                    <p className="mt-4 text-sm font-semibold leading-8 text-slate-600 sm:text-base sm:leading-9">
                      رواج را از صفر شروع کردم و بیشتر وقتم بین طراحی محصول و توسعه فنی آن می‌گذرد. از تجربه کاربری تا پیاده‌سازی، سعی می‌کنم هر چیزی که اضافه می‌شود واقعاً لازم باشد و کار با رواج را ساده‌تر کند.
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
                    data-team-photo="mahyar"
                    role="img"
                    aria-label="عکس مهدیار شعبان‌نیا"
                  />

                  <div dir="rtl" className={`${styles.memberContent} px-1 pb-1 pt-5 sm:px-2 sm:pt-6`}>
                    <h3 className="text-xl font-black text-slate-950 sm:text-2xl">مهدیار شعبان‌نیا</h3>
                    <p className="mt-1 text-xs font-black text-amber-700 sm:text-sm">
                      امنیت سایبری و تست نفوذ وب
                    </p>
                    <p className="mt-4 text-sm font-semibold leading-8 text-slate-600 sm:text-base sm:leading-9">
                      در حوزه امنیت سایبری و تست نفوذ وب کار می‌کنم. در رواج بیشتر بر بررسی آسیب‌پذیری‌ها و پیدا کردن نقاط ضعف احتمالی تمرکز دارم تا مشکلات امنیتی قبل از جدی شدن شناسایی و برطرف شوند.
                    </p>
                    <div className="mb-8 mt-5 flex flex-wrap gap-2 sm:mb-9">
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-black text-amber-700 ring-1 ring-amber-100">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        امنیت سایبری
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-black text-rose-600 ring-1 ring-rose-100">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        تست نفوذ وب
                      </span>
                    </div>
                  </div>
                </div>
              </article>
              <AdditionalTeamMembers />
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
                چند چیزی که موقع ساخت رواج برایمان مهم است
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-sm font-semibold leading-8 text-slate-500 sm:text-base">
                این‌ها چیزهایی‌اند که موقع تصمیم‌گیری درباره رواج همیشه بهشان برمی‌گردیم.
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
                  رواج را با شما بهتر می‌کنیم.
                </h2>
                <p className="mt-3 max-w-2xl text-sm font-semibold leading-7 text-white/78 sm:text-base sm:leading-8">
                  محصول‌ها را ببینید، نیازتان را مطرح کنید و اگر جایی از تجربه رواج خوب نبود، به ما بگویید. خیلی از تغییرهای بعدی از همین بازخوردها می‌آید.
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