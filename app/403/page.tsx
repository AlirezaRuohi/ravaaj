import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

/**
 * ساختار تصاویر:
 *
 * public/images/errors/403.webp
 *
 * public/images/illustrations/products.webp
 * public/images/illustrations/wishes.webp
 * public/images/illustrations/needs.webp
 * public/images/illustrations/profile.webp
 *
 * نکته:
 * این فایل برای استفاده کنار layout.tsx ساخته شده است.
 * هدر، فوتر و بک‌گراند کلی صفحه داخل layout.tsx قرار دارند.
 * بخش پشتیبانی پایین صفحه عکس ندارد و با آیکون HeadsetIcon ساخته شده است.
 */

const HERO_IMAGE_SRC = "/images/errors/403.webp";

const usefulPages = [
  {
    title: "محصولات",
    description: "کشف محصولات تازه",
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
    title: "همراهی با محصولات",
    description: "محصولاتی را ببین که برای ساخت، تکمیل یا عرضه همراه می‌خواهند",
    action: "دیدن همراهی‌ها",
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

export default function ForbiddenPage() {
  return (
    <>
      <PageAnimations />

      <div className="mx-auto w-full max-w-[1500px] px-4 pb-6 pt-6 sm:px-6 sm:pt-8 lg:px-9 lg:pt-10 xl:px-10 xl:pt-12">
        <section
          dir="ltr"
          className="grid items-center gap-7 md:gap-8 xl:grid-cols-[1.08fr_0.92fr] xl:gap-12"
        >
          <div className="order-2 flex w-full justify-center xl:order-1 xl:justify-start">
            <div className="relative w-full max-w-[390px] sm:max-w-[470px] md:max-w-[540px] lg:max-w-[590px] xl:-ml-14 xl:max-w-[1080px] 2xl:max-w-[1140px]">
              <Image
                src={HERO_IMAGE_SRC}
                alt="خطای دسترسی محدود 403"
                width={1240}
                height={960}
                priority
                className="hero-banner h-auto w-full select-none object-contain drop-shadow-[0_42px_82px_rgba(91,39,220,0.22)] xl:scale-[1.15] 2xl:scale-[1.17]"
                sizes="(max-width: 639px) 390px, (max-width: 767px) 470px, (max-width: 1023px) 540px, (max-width: 1279px) 590px, (max-width: 1535px) 56vw, 920px"
              />
            </div>
          </div>

          <div
            dir="rtl"
            className="order-1 mx-auto w-full max-w-[680px] text-center xl:order-2 xl:mx-0 xl:mr-6 xl:max-w-[650px] xl:justify-self-end 2xl:max-w-[680px]"
          >
            <div className="hero-badge mx-auto mb-5 flex h-[58px] w-[58px] items-center justify-center rounded-full bg-[#efe5ff] text-[#6426f3] shadow-[0_12px_30px_rgba(100,38,243,0.08)] md:h-[64px] md:w-[64px]">
              <LockIcon />
            </div>

            <h1 className="mx-auto max-w-[680px] text-[27px] font-black leading-[1.65] tracking-[-0.045em] text-[#171421] sm:text-4xl md:text-[42px] lg:text-[46px] xl:max-w-[650px] xl:whitespace-nowrap xl:text-[41px] 2xl:text-[44px]">
              دسترسی برای شما <span className="text-[#6426f3]">محدود</span> است
            </h1>

            <p className="mt-3 text-[15px] font-medium leading-8 text-slate-600 sm:text-base lg:text-[17px] xl:text-base">
              شما به این صفحه دسترسی ندارید.
            </p>

            <p className="mt-1 text-sm font-medium leading-8 text-slate-500 sm:text-base lg:text-[17px] xl:text-base">
              این محتوا ممکن است خصوصی، فقط برای اعضا یا نیازمند سطح دسترسی خاص باشد.
            </p>

            <div className="group mx-auto mt-6 w-full rounded-[24px] border border-[#eee4ff] bg-gradient-to-br from-white/95 to-[#f5efff]/90 px-5 py-5 shadow-[0_26px_80px_rgba(93,52,180,0.10)] backdrop-blur-xl transition-all duration-500 hover:-translate-y-1 hover:border-[#ded0ff] hover:shadow-[0_32px_90px_rgba(93,52,180,0.15)] sm:px-8 md:py-6">
              <div className="flex flex-row-reverse items-center justify-center gap-3 text-base font-black text-[#191525]">
                <span>دلیل عدم دسترسی</span>
                <InfoIcon />
              </div>

              <p className="mx-auto mt-3 max-w-[560px] text-sm font-medium leading-8 text-slate-600 sm:text-[15px]">
                برای مشاهده این محتوا باید وارد حساب کاربری خود شوید یا مجوز دسترسی را از صاحب محتوا دریافت کنید.
              </p>
            </div>

            <div dir="ltr" className="mx-auto mt-5 grid max-w-[650px] gap-4 sm:grid-cols-2">
              <Link
                dir="rtl"
                href="/contact"
                className="secondary-cta group inline-flex h-[62px] cursor-pointer items-center justify-center gap-3 overflow-hidden rounded-[18px] border-2 border-transparent bg-white px-6 text-base font-black text-[#d6962d] shadow-[0_18px_42px_rgba(255,168,0,0.10)] transition-all duration-300 active:translate-y-0"
              >
                <span className="secondary-fill" aria-hidden="true" />
                <span className="secondary-shine" aria-hidden="true" />
                <span className="secondary-pulse" aria-hidden="true" />
                <span className="cta-icon">
                  <MailIcon />
                </span>
                <span className="cta-label">درخواست دسترسی</span>
              </Link>

              <Link
                dir="rtl"
                href="/auth"
                className="primary-cta group inline-flex h-[62px] cursor-pointer items-center justify-center gap-3 overflow-hidden rounded-[18px] border-2 border-transparent px-6 text-base font-black text-white shadow-[0_22px_48px_rgba(100,38,243,0.32)] transition-all duration-300 active:translate-y-0"
              >
                <span className="primary-fill" aria-hidden="true" />
                <span className="primary-shine" aria-hidden="true" />
                <span className="primary-pulse" aria-hidden="true" />
                <span className="cta-icon">
                  <LoginIcon />
                </span>
                <span className="cta-label">ورود به حساب کاربری</span>
              </Link>
            </div>

            <div className="mt-5 flex justify-start">
              <Link
                href="/"
                className="ravaj-back-link ravaj-back-link--wide"
              >
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
                <span>بازگشت به صفحه اصلی</span>
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-10 w-full max-w-[1432px] pb-8 sm:mt-12 xl:mt-8">
          <div dir="rtl" className="mb-6 flex min-w-0 items-center justify-center gap-3 text-center">
            <CompassIcon />
            <h2 className="min-w-0 break-words text-xl font-black leading-8 tracking-[-0.03em] text-[#171421] sm:text-2xl">
              شاید این صفحات برای شما مفید باشند
            </h2>
          </div>

          <div
            dir="ltr"
            className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-6"
          >
            {usefulPages.map((item) => (
              <UsefulCard key={item.title} item={item} />
            ))}
          </div>

          <div className="mt-8 rounded-[22px] border border-[#efe7ff] bg-white/78 px-5 py-6 shadow-[0_26px_80px_rgba(93,52,180,0.08)] backdrop-blur-xl sm:px-8">
            <div
              dir="rtl"
              className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-4 gap-y-5 md:grid-cols-[1fr_1.3fr_90px] md:gap-5 md:[direction:ltr]"
            >
              <Link
                href="/contact"
                className="group col-span-2 row-start-2 inline-flex h-[58px] w-full cursor-pointer items-center justify-center gap-3 rounded-[15px] border-2 border-[#6426f3] bg-white px-8 text-base font-black text-[#6426f3] transition-all duration-300 hover:-translate-y-1 hover:bg-[#f5efff] hover:shadow-[0_22px_48px_rgba(100,38,243,0.14)] active:translate-y-0 md:col-span-1 md:col-start-1 md:row-start-1 md:w-auto md:justify-self-start"
              >
                <span>تماس با پشتیبانی</span>
                <HeadsetIcon />
              </Link>

              <div dir="rtl" className="col-start-2 row-start-1 min-w-0 text-right md:col-start-2 md:row-start-1">
                <h3 className="text-2xl font-black tracking-[-0.03em] text-[#171421]">
                  هنوز به مشکل خوردی؟
                </h3>
                <p className="mt-2 text-base font-medium leading-8 text-slate-500">
                  تیم پشتیبانی رواج آماده است تا به شما کمک کند.
                </p>
              </div>

              <div className="col-start-1 row-start-1 flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[22px] border border-[#ece2ff] bg-[#f3edff] text-[#6426f3] shadow-[0_14px_28px_rgba(100,38,243,0.08)] md:col-start-3 md:row-start-1 md:h-[72px] md:w-[72px] md:justify-self-end">
                <HeadsetIcon large />
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

function UsefulCard({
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
      shadow: "group-hover:shadow-[0_28px_80px_rgba(100,38,243,0.18)]",
      border: "group-hover:border-[#ded0ff]",
      glow: "group-hover:bg-[#efe5ff]/55",
      underline: "group-hover:via-[#6426f3]/45",
    },
    green: {
      link: "text-emerald-600 group-hover:text-emerald-700",
      shadow: "group-hover:shadow-[0_28px_80px_rgba(16,185,129,0.16)]",
      border: "group-hover:border-[#ccecdf]",
      glow: "group-hover:bg-emerald-100/55",
      underline: "group-hover:via-[rgba(16,185,129,0.45)]",
    },
    orange: {
      link: "text-[#f1a11a] group-hover:text-[#de9000]",
      shadow: "group-hover:shadow-[0_28px_80px_rgba(255,171,0,0.16)]",
      border: "group-hover:border-[#ffe2b0]",
      glow: "group-hover:bg-amber-100/60",
      underline: "group-hover:via-[rgba(255,171,0,0.45)]",
    },
  }[item.tone];

  return (
    <Link
      dir="rtl"
      href={item.href}
      className={`group relative flex min-h-[320px] w-full min-w-0 cursor-pointer flex-col overflow-hidden rounded-[20px] border border-[#eee7fb] bg-white/90 px-5 pb-7 pt-[18px] text-center shadow-[0_18px_55px_rgba(35,21,85,0.075)] backdrop-blur-xl transition-all duration-500 hover:-translate-y-1.5 ${colors.shadow} ${colors.border}`}
    >
      <div className={`pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full blur-2xl transition duration-500 ${colors.glow}`} />
      <div className={`pointer-events-none absolute inset-x-10 bottom-0 h-1 rounded-full bg-gradient-to-l from-transparent via-transparent to-transparent transition duration-500 ${colors.underline}`} />

      <div className="relative mx-auto flex h-[145px] w-full items-start justify-center overflow-visible">
        <Image
          src={item.imageSrc}
          alt={item.title}
          width={300}
          height={210}
          className="relative z-10 h-[142px] w-auto max-w-[240px] object-contain drop-shadow-[0_16px_30px_rgba(91,39,220,0.11)] transition-all duration-500 group-hover:-translate-y-1 group-hover:scale-[1.03]"
          sizes="(max-width: 640px) 210px, 240px"
        />
      </div>

      <h3 className="mt-0 text-[18px] font-black leading-[1.55] tracking-[-0.035em] text-[#171421]">
        {item.title}
      </h3>

      <p className="mx-auto mt-2 max-w-[250px] text-[14px] font-medium leading-7 text-slate-500">
        {item.description}
      </p>

      <div className={`mt-auto inline-flex items-center justify-center gap-2 pt-3 text-[14px] font-black transition-all duration-300 ${colors.link}`}>
        <span>{item.action}</span>
        <span className="shrink-0 transition duration-300 group-hover:-translate-x-1">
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

      .ravaj-shine {
        position: relative;
        isolation: isolate;
      }

      .ravaj-shine::before {
        content: "";
        position: absolute;
        inset: -40% auto -40% -70%;
        width: 45%;
        transform: rotate(18deg);
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.48), transparent);
        transition: left .65s ease;
        z-index: -1;
      }

      .ravaj-shine:hover::before {
        left: 120%;
      }

      @keyframes heroBadgeFloat {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-8px); }
      }

      .hero-badge {
        animation: heroBadgeFloat 4.6s ease-in-out infinite;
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
        animation: mailPop .58s cubic-bezier(.16, 1, .3, 1) forwards;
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

      @keyframes mailPop {
        0% { transform: translateX(0) rotate(0) scale(1); }
        42% { transform: translateX(8px) rotate(-10deg) scale(1.22); }
        100% { transform: translateX(5px) rotate(-5deg) scale(1.13); }
      }

      @keyframes loginPop {
        0% { transform: translateX(0) scale(1); }
        42% { transform: translateX(9px) scale(1.22); }
        100% { transform: translateX(5px) scale(1.13); }
      }

    `}</style>
  );
}

function LockIcon({ large = false }: { large?: boolean }) {
  const size = large ? 52 : 42;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M7.5 10V8.2a4.5 4.5 0 0 1 9 0V10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="5" y="10" width="14" height="10" rx="3" stroke="currentColor" strokeWidth="2.4" />
      <path d="M12 14.25v2" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" className="text-[#6426f3] transition-transform duration-300 group-hover:scale-110">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" />
      <path d="M12 10.5v5.2M12 7.2h.01" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function LoginIcon({ large = false }: { large?: boolean }) {
  const size = large ? 30 : 24;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M15 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M10.5 7.5 15 12l-4.5 4.5M15 12H3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MailIcon({ large = false }: { large?: boolean }) {
  const size = large ? 30 : 25;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect x="4" y="6" width="16" height="12" rx="2" stroke="currentColor" strokeWidth="2.1" />
      <path d="m5 7.5 7 5 7-5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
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

function CompassIcon() {
  return (
    <svg width="31" height="31" viewBox="0 0 24 24" fill="none" className="ravaj-float text-[#6426f3]">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2.1" />
      <path
        d="M15.9 7.8 13.8 13.8 7.8 15.9 9.9 9.9 15.9 7.8Z"
        fill="currentColor"
      />
      <circle cx="12" cy="12" r="1.25" fill="white" />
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
