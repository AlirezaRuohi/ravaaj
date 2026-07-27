import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";

/**
 * فایل پیشنهادی:
 * app/not-found.tsx
 *
 * مسیر تصاویر:
 * public/images/errors/404.webp
 * public/images/illustrations/products.webp
 * public/images/illustrations/wishes.webp
 * public/images/illustrations/needs.webp
 * public/images/illustrations/profile.webp
 *
 * این فایل هدر ندارد و برایش فاصله مخصوص هدر هم در نظر گرفته نشده است.
 * بنر 404 هم بدون انیمیشن است.
 */


export const metadata: Metadata = {
  title: "صفحه پیدا نشد | رواج",
  description:
    "این مسیر هنوز در رواج ساخته نشده یا صفحه موردنظر جابه‌جا شده است. از مسیرهای پیشنهادی به کشف محصولات، نیازها و ایده‌ها برگردید.",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
  openGraph: {
    title: "صفحه پیدا نشد | رواج",
    description:
      "صفحه‌ای که دنبال آن هستید پیدا نشد. از مسیرهای پیشنهادی رواج به ادامه کشف برگردید.",
    type: "website",
    locale: "fa_IR",
    images: [
      {
        url: "/images/errors/404.webp",
        width: 1200,
        height: 900,
        alt: "صفحه ۴۰۴ رواج",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "صفحه پیدا نشد | رواج",
    description:
      "این مسیر هنوز در رواج ساخته نشده یا صفحه موردنظر جابه‌جا شده است.",
    images: ["/images/errors/404.webp"],
  },
};

const HERO_IMAGE_SRC = "/images/errors/404.webp";

const suggestedRoutes = [
  {
    title: "محصولات تازه",
    description: "کشف محصولات ایرانی جدید و محبوب کاربران",
    action: "مشاهده محصولات",
    href: "/products",
    tone: "purple" as const,
    imageSrc: "/images/illustrations/products.webp",
  },
  {
    title: "کاش یکی می‌ساخت",
    description: "نیازت را ثبت کن تا نیازهای داغ دیگران را ببین",
    action: "دیدن نیازها",
    href: "/needs",
    tone: "green" as const,
    imageSrc: "/images/illustrations/wishes.webp",
  },
  {
    title: "ایده‌هایی که می‌توانند محصول شوند",
    description: "ایده‌ها و پروتوتایپ‌های جذاب در حال رشد را ببین",
    action: "دیدن ایده‌ها",
    href: "/needs",
    tone: "purple" as const,
    imageSrc: "/images/illustrations/needs.webp",
  },
  {
    title: "برای من",
    description: "برگشت به پیگیری‌ها، ذخیره‌شده‌ها و حمایت‌های من",
    action: "رفتن به حساب من",
    href: "/me",
    tone: "orange" as const,
    imageSrc: "/images/illustrations/profile.webp",
  },
];

export default function NotFound() {
  return (
    <div
      dir="rtl"
      className="relative overflow-hidden bg-[#fbf9ff] text-[#15121d]"
    >
      <PageAnimations />

      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute left-[5%] top-[18%] h-72 w-72 rounded-full bg-purple-200/30 blur-[95px]" />
        <div className="absolute right-[10%] top-[30%] h-96 w-96 rounded-full bg-[#f1e9ff]/75 blur-[110px]" />
        <div className="absolute bottom-[5%] left-[28%] h-72 w-72 rounded-full bg-amber-100/45 blur-[105px]" />
      </div>

      <div className="mx-auto w-full max-w-[1500px] px-4 pb-8 pt-6 sm:px-6 sm:pt-8 lg:px-9 lg:pt-10 xl:px-10 xl:pt-12">
        <section
          dir="ltr"
          className="grid items-center gap-8 md:gap-9 xl:grid-cols-[1.1fr_0.9fr] xl:gap-12"
        >
          <div className="order-2 flex w-full justify-center xl:order-1 xl:justify-start">
            <div className="relative w-full max-w-[430px] sm:max-w-[520px] md:max-w-[600px] lg:max-w-[660px] xl:-ml-14 xl:max-w-[1080px] 2xl:max-w-[1140px]">
              <Image
                src={HERO_IMAGE_SRC}
                alt="صفحه ۴۰۴ رواج"
                width={1240}
                height={920}
                priority
                className="h-auto w-full select-none object-contain drop-shadow-[0_44px_86px_rgba(91,39,220,0.22)] xl:scale-[1.14] 2xl:scale-[1.17]"
                sizes="(max-width: 639px) 430px, (max-width: 767px) 520px, (max-width: 1023px) 600px, (max-width: 1279px) 660px, (max-width: 1535px) 56vw, 920px"
              />
            </div>
          </div>

          <div
            dir="rtl"
            className="order-1 mx-auto w-full max-w-[650px] text-center xl:order-2 xl:mx-0 xl:mr-6 xl:max-w-[590px] xl:justify-self-end xl:text-right 2xl:max-w-[620px]"
          >
            <div className="mx-auto mb-2 inline-flex select-none items-center justify-center text-[76px] font-black leading-none tracking-[-0.08em] text-[#6426f3] drop-shadow-[0_18px_42px_rgba(100,38,243,0.18)] sm:text-[92px] lg:text-[110px] xl:mx-0 xl:text-[118px]">
              ۴۰۴
            </div>

            <h1 className="mx-auto max-w-[620px] text-[30px] font-black leading-[1.65] tracking-[-0.045em] text-[#171421] sm:text-[36px] md:text-[42px] xl:mx-0 xl:max-w-[560px] xl:text-[40px]">
              این مسیر هنوز در رواج ساخته نشده!
            </h1>

            <p className="mx-auto mt-4 max-w-[470px] text-[15px] font-medium leading-8 text-slate-500 sm:text-base lg:text-[17px] xl:mx-0 xl:text-base">
              شاید صفحه جابه‌جا شده، حذف شده یا هنوز آماده انتشار نیست.
              <br className="hidden sm:block" />
              اما می‌توانی از همین‌جا دوباره وارد مسیر کشف محصولات و ایده‌ها شوی.
            </p>

            <div dir="ltr" className="mx-auto mt-7 grid max-w-[650px] gap-4 sm:grid-cols-2 xl:mx-0">
              <Link
                dir="rtl"
                href="/products"
                className="secondary-cta group inline-flex h-[60px] cursor-pointer items-center justify-center gap-3 overflow-hidden rounded-[18px] border-2 border-transparent bg-white px-5 text-[15px] font-black text-[#d6962d] shadow-[0_18px_42px_rgba(255,168,0,0.10)] transition-all duration-300 active:translate-y-0 sm:h-[62px] sm:px-6 sm:text-base xl:px-5 xl:text-[15px] 2xl:px-6 2xl:text-base"
              >
                <span className="secondary-fill" aria-hidden="true" />
                <span className="secondary-shine" aria-hidden="true" />
                <span className="secondary-pulse" aria-hidden="true" />
                <span className="cta-icon">
                  <BagIcon />
                </span>
                <span className="cta-label">کشف محصولات</span>
              </Link>

              <Link
                dir="rtl"
                href="/"
                className="primary-cta group inline-flex h-[60px] cursor-pointer items-center justify-center gap-3 overflow-hidden rounded-[18px] border-2 border-transparent px-5 text-[15px] font-black text-white shadow-[0_22px_48px_rgba(100,38,243,0.32)] transition-all duration-300 active:translate-y-0 sm:h-[62px] sm:px-6 sm:text-base xl:px-5 xl:text-[15px] 2xl:px-6 2xl:text-base"
              >
                <span className="primary-fill" aria-hidden="true" />
                <span className="primary-shine" aria-hidden="true" />
                <span className="primary-pulse" aria-hidden="true" />
                <span className="cta-icon">
                  <HomeIcon />
                </span>
                <span className="cta-label">برگشت به خانه</span>
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-10 w-full max-w-[820px] sm:mt-12 xl:mt-10">
          <form
            dir="rtl"
            action="/search"
            method="GET"
            className="group relative overflow-hidden rounded-[16px] border border-[#eee7fb] bg-white/90 shadow-[0_18px_45px_rgba(35,21,85,0.07)] backdrop-blur-xl transition-all duration-300 focus-within:-translate-y-0.5 focus-within:border-[#d8c7ff] focus-within:shadow-[0_26px_62px_rgba(100,38,243,0.14)]"
          >
            <SearchIcon />
            <input
              name="q"
              type="search"
              placeholder="دنبال چی می‌گردی؟"
              className="h-[58px] w-full bg-transparent py-0 pl-5 pr-14 text-right text-base font-medium text-[#171421] outline-none placeholder:text-slate-400"
            />
          </form>
        </section>

        <section className="mx-auto mt-12 w-full max-w-[1432px] pb-8 sm:mt-14">
          <div dir="rtl" className="mb-7 text-center">
            <div className="mb-2 flex items-center justify-center gap-3">
              <RouteIcon />
              <h2 className="text-[22px] font-black tracking-[-0.04em] text-[#171421] sm:text-[28px]">
                مسیرهای پیشنهادی برای شما
              </h2>
            </div>
            <p className="text-sm font-medium leading-7 text-slate-500 sm:text-base">
              از بین مسیرهای زیر انتخاب کن و به ادامه کشف برگرد
            </p>
          </div>

          <div
            dir="ltr"
            className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-6"
          >
            {suggestedRoutes.map((item) => (
              <SuggestedCard key={item.title} item={item} />
            ))}
          </div>

          <div className="mt-8 rounded-[22px] border border-[#efe7ff] bg-white/80 px-5 py-6 shadow-[0_26px_80px_rgba(93,52,180,0.08)] backdrop-blur-xl sm:px-8">
            <div
              dir="ltr"
              className="grid items-center gap-5 lg:grid-cols-[1fr_1.45fr_90px]"
            >
              <Link
                href="/contact"
                className="group order-3 inline-flex h-[58px] cursor-pointer items-center justify-center gap-3 justify-self-center rounded-[15px] border-2 border-[#6426f3] bg-white px-8 text-base font-black text-[#6426f3] transition-all duration-300 hover:-translate-y-1 hover:bg-[#f5efff] hover:shadow-[0_22px_48px_rgba(100,38,243,0.14)] active:translate-y-0 lg:order-1 lg:justify-self-start"
              >
                <span>تماس با پشتیبانی</span>
                <HeadsetIcon />
              </Link>

              <div dir="rtl" className="order-2 text-center lg:text-right">
                <h3 className="text-2xl font-black tracking-[-0.03em] text-[#171421]">
                  هنوز به دنبال چیزی هستی؟
                </h3>
                <p className="mt-2 text-base font-medium leading-8 text-slate-500">
                  اگر فکر می‌کنی این صفحه باید وجود داشته باشد، خوشحال می‌شویم با ما در میان بگذاری.
                </p>
              </div>

              <div className="order-1 mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-[22px] border border-[#ece2ff] bg-[#f3edff] text-[#6426f3] shadow-[0_14px_28px_rgba(100,38,243,0.08)] lg:order-3 lg:mx-0 lg:justify-self-end">
                <HeadsetIcon large />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function SuggestedCard({
  item,
}: {
  item: {
    title: string;
    description: string;
    action: string;
    href: string;
    tone: "purple" | "green" | "orange";
    imageSrc: string;
  };
}) {
  const colors = {
    purple: {
      link: "text-[#6426f3] group-hover:text-[#4c17d5]",
      border: "group-hover:border-[#ded0ff]",
      glow: "group-hover:bg-[#efe5ff]/55",
      underline: "group-hover:via-[#6426f3]/45",
      button: "border-[#a671ff] text-[#6426f3] group-hover:bg-[#f6f0ff]",
      shadow: "group-hover:shadow-[0_28px_80px_rgba(100,38,243,0.18)]",
    },
    green: {
      link: "text-emerald-600 group-hover:text-emerald-700",
      border: "group-hover:border-[#ccecdf]",
      glow: "group-hover:bg-emerald-100/55",
      underline: "group-hover:via-[rgba(16,185,129,0.45)]",
      button: "border-emerald-500 text-emerald-600 group-hover:bg-emerald-50",
      shadow: "group-hover:shadow-[0_28px_80px_rgba(16,185,129,0.16)]",
    },
    orange: {
      link: "text-[#f1a11a] group-hover:text-[#de9000]",
      border: "group-hover:border-[#ffe2b0]",
      glow: "group-hover:bg-amber-100/60",
      underline: "group-hover:via-[rgba(255,171,0,0.45)]",
      button: "border-[#f4b23a] text-[#f1a11a] group-hover:bg-[#fff8ec]",
      shadow: "group-hover:shadow-[0_28px_80px_rgba(255,171,0,0.16)]",
    },
  }[item.tone];

  return (
    <Link
      dir="rtl"
      href={item.href}
      className={`group relative flex h-[390px] w-full min-w-0 cursor-pointer flex-col overflow-hidden rounded-[24px] border border-[#eee7fb] bg-white/90 px-5 pb-6 pt-[18px] text-center shadow-[0_18px_55px_rgba(35,21,85,0.075)] backdrop-blur-xl transition-all duration-500 hover:-translate-y-1.5 sm:h-[420px] ${colors.shadow} ${colors.border}`}
    >
      <div className={`pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-500 ${colors.glow}`} />
      <div className={`pointer-events-none absolute inset-x-10 bottom-0 h-1 rounded-full bg-gradient-to-l from-transparent via-transparent to-transparent transition duration-500 ${colors.underline}`} />

      <div className="relative mx-auto flex h-[160px] w-full items-start justify-center overflow-visible sm:h-[176px]">
        <Image
          src={item.imageSrc}
          alt={item.title}
          width={330}
          height={240}
          className="relative z-10 h-[154px] w-auto max-w-[238px] object-contain drop-shadow-[0_16px_30px_rgba(91,39,220,0.11)] transition-all duration-500 group-hover:-translate-y-1 group-hover:scale-[1.03] sm:h-[170px] sm:max-w-[260px]"
          sizes="(max-width: 640px) 220px, 260px"
        />
      </div>

      <h3 className="mt-2 text-[19px] font-black leading-[1.55] tracking-[-0.035em] text-[#171421] sm:text-[20px]">
        {item.title}
      </h3>

      <p className="mx-auto mt-3 max-w-[250px] text-[14px] font-medium leading-8 text-slate-500 sm:text-[15px]">
        {item.description}
      </p>

      <div className={`mt-auto inline-flex h-[54px] items-center justify-center gap-2 rounded-[14px] border-2 px-4 text-[14px] font-black transition-all duration-300 ${colors.button}`}>
        <span>{item.action}</span>
        <span className={`transition duration-300 group-hover:-translate-x-1 ${colors.link}`}>
          <ChevronLeftIcon />
        </span>
      </div>
    </Link>
  );
}

function PageAnimations() {
  return (
    <style>{`
      @keyframes ravajSoftFloat {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-7px); }
      }

      .ravaj-float {
        animation: ravajSoftFloat 4s ease-in-out infinite;
      }

      .primary-cta,
      .secondary-cta {
        position: relative;
        isolation: isolate;
        transition:
          transform .36s cubic-bezier(.16, 1, .3, 1),
          color .26s ease,
          box-shadow .36s ease,
          filter .36s ease;
      }

      .primary-cta {
        background:
          linear-gradient(135deg, #8a35ff 0%, #6426f3 48%, #4b14d6 100%) padding-box,
          linear-gradient(135deg, #9f63ff, #6e2bff, #4b14d6) border-box;
      }

      .secondary-cta {
        background:
          linear-gradient(#fff, #fff) padding-box,
          linear-gradient(135deg, #d4972f, #f4c65f 46%, #d28014) border-box;
      }

      .primary-cta > .cta-icon,
      .primary-cta > .cta-label,
      .secondary-cta > .cta-icon,
      .secondary-cta > .cta-label {
        position: relative;
        z-index: 4;
      }

      .primary-fill,
      .secondary-fill {
        position: absolute;
        inset: -2px;
        border-radius: inherit;
        z-index: 1;
      }

      .primary-fill {
        background:
          radial-gradient(circle at 78% 50%, rgba(255,255,255,.34), transparent 18%),
          linear-gradient(135deg, #a855f7 0%, #7c3aed 46%, #4c1d95 100%);
        clip-path: circle(0% at 78% 50%);
        transition: clip-path .58s cubic-bezier(.16, 1, .3, 1);
      }

      .secondary-fill {
        background:
          radial-gradient(circle at 78% 50%, rgba(255,255,255,.34), transparent 18%),
          linear-gradient(135deg, #ffbf36 0%, #f59e0b 44%, #d97706 100%);
        clip-path: circle(0% at 78% 50%);
        transition: clip-path .58s cubic-bezier(.16, 1, .3, 1);
      }

      .primary-shine,
      .secondary-shine {
        position: absolute;
        top: -40%;
        bottom: -40%;
        right: -34%;
        width: 30%;
        transform: rotate(18deg) translateX(0);
        background: linear-gradient(90deg, transparent, rgba(255,255,255,.72), transparent);
        opacity: 0;
        z-index: 2;
      }

      .primary-pulse,
      .secondary-pulse {
        position: absolute;
        right: 24%;
        top: 50%;
        height: 14px;
        width: 14px;
        border-radius: 999px;
        border: 2px solid rgba(255,255,255,.75);
        opacity: 0;
        transform: translateY(-50%) scale(.4);
        z-index: 2;
      }

      .primary-cta .cta-label,
      .secondary-cta .cta-label {
        transition:
          transform .36s cubic-bezier(.16, 1, .3, 1),
          letter-spacing .36s ease;
      }

      .primary-cta .cta-icon,
      .secondary-cta .cta-icon {
        display: inline-flex;
        transition: transform .36s cubic-bezier(.16, 1, .3, 1);
      }

      .primary-cta:hover,
      .secondary-cta:hover {
        transform: translateY(-6px) scale(1.025);
        filter: saturate(1.08);
      }

      .primary-cta:hover {
        box-shadow:
          0 34px 78px rgba(100, 38, 243, .42),
          0 12px 28px rgba(76, 29, 149, .22),
          inset 0 1px 0 rgba(255,255,255,.45);
      }

      .secondary-cta:hover {
        color: #fff;
        box-shadow:
          0 32px 72px rgba(245, 158, 11, .34),
          0 10px 24px rgba(217, 119, 6, .18),
          inset 0 1px 0 rgba(255,255,255,.45);
      }

      .primary-cta:hover .primary-fill,
      .secondary-cta:hover .secondary-fill {
        clip-path: circle(145% at 78% 50%);
      }

      .primary-cta:hover .primary-shine,
      .secondary-cta:hover .secondary-shine {
        opacity: 1;
        animation: ctaShine .72s ease forwards;
      }

      .primary-cta:hover .primary-pulse,
      .secondary-cta:hover .secondary-pulse {
        animation: ctaPulse .72s ease-out forwards;
      }

      .primary-cta:hover .cta-label,
      .secondary-cta:hover .cta-label {
        transform: translateX(-3px);
        letter-spacing: -0.02em;
      }

      .primary-cta:hover .cta-icon {
        animation: loginPop .58s cubic-bezier(.16, 1, .3, 1) forwards;
      }

      .secondary-cta:hover .cta-icon {
        animation: bagPop .58s cubic-bezier(.16, 1, .3, 1) forwards;
      }

      .primary-cta:active,
      .secondary-cta:active {
        transform: translateY(-2px) scale(.99);
      }

      @keyframes ctaShine {
        0% { right: -34%; }
        100% { right: 116%; }
      }

      @keyframes ctaPulse {
        0% { opacity: .85; transform: translateY(-50%) scale(.35); }
        80% { opacity: 0; transform: translateY(-50%) scale(4.8); }
        100% { opacity: 0; transform: translateY(-50%) scale(4.8); }
      }

      @keyframes loginPop {
        0% { transform: translateX(0) scale(1); }
        42% { transform: translateX(9px) scale(1.22); }
        100% { transform: translateX(5px) scale(1.13); }
      }

      @keyframes bagPop {
        0% { transform: translateX(0) rotate(0) scale(1); }
        42% { transform: translateX(8px) rotate(-8deg) scale(1.22); }
        100% { transform: translateX(5px) rotate(-4deg) scale(1.13); }
      }
    `}</style>
  );
}

function HomeIcon() {
  return (
    <svg width="27" height="27" viewBox="0 0 24 24" fill="none">
      <path d="m4 11 8-7 8 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.5 10.5V20h11v-9.5" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M10 20v-5h4v5" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg width="27" height="27" viewBox="0 0 24 24" fill="none">
      <path d="M8 9V7a4 4 0 0 1 8 0v2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="5" y="9" width="14" height="11" rx="2.4" stroke="currentColor" strokeWidth="2.2" />
      <path d="M9 13h.01M15 13h.01" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors duration-300 group-focus-within:text-[#6426f3]"
    >
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2.1" />
      <path d="m16 16 4 4" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

function ChevronLeftIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
      <path d="m15 18-6-6 6-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RouteIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" className="ravaj-float text-[#6426f3]">
      <path
        d="M6.5 5.5h3.1c1.8 0 3.2 1.4 3.2 3.2S11.4 12 9.6 12H8.4c-1.8 0-3.2 1.4-3.2 3.2s1.4 3.2 3.2 3.2h9.1"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.8 3.2c1.3 0 2.4 1.05 2.4 2.35S5.8 10 5.8 10 3.4 6.85 3.4 5.55 4.5 3.2 5.8 3.2Z"
        fill="currentColor"
      />
      <path
        d="M18.2 14c1.3 0 2.4 1.05 2.4 2.35S18.2 20.8 18.2 20.8s-2.4-3.15-2.4-4.45S16.9 14 18.2 14Z"
        fill="currentColor"
      />
      <circle cx="5.8" cy="5.55" r=".65" fill="white" />
      <circle cx="18.2" cy="16.35" r=".65" fill="white" />
    </svg>
  );
}

function HeadsetIcon({ large = false }: { large?: boolean }) {
  return (
    <svg width={large ? 38 : 30} height={large ? 38 : 30} viewBox="0 0 24 24" fill="none">
      <path d="M4 13a8 8 0 0 1 16 0" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M4 13v3a2 2 0 0 0 2 2h1v-7H6a2 2 0 0 0-2 2ZM20 13v3a2 2 0 0 1-2 2h-1v-7h1a2 2 0 0 1 2 2Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M16 21h-3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
