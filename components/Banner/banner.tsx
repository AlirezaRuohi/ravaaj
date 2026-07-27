import Image from "next/image";
import Link from "next/link";
import { Heart, Plus, Search } from "lucide-react";
import { ResilientImage } from "@/components/media/ResilientImage";

type RavajHeroAvatar = {
  src: string;
  alt: string;
  name?: string;
};

type RavajHeroProps = {
  className?: string;
  visualSrc?: string;
  visualAlt?: string;
  avatarImages?: RavajHeroAvatar[];
  discoverHref?: string;
  submitProductHref?: string;
  badge?: string;
  title?: string;
  description?: string;
  primaryCtaLabel?: string;
};

const HERO_TITLE_ID = "ravaj-hero-title";
const HERO_DESCRIPTION_ID = "ravaj-hero-description";

const defaultAvatarImages: RavajHeroAvatar[] = [
  {
    src: "/avatars/ravaj-user-1.webp",
    alt: "تصویر کاربر رواج؛ علاقه‌مند به کشف محصولات تازه",
    name: "کشف‌کننده محصول",
  },
  {
    src: "/avatars/ravaj-user-2.webp",
    alt: "تصویر سازنده ایرانی در رواج",
    name: "سازنده ایرانی",
  },
  {
    src: "/avatars/ravaj-user-3.webp",
    alt: "تصویر همراه اولیه محصولات نو در رواج",
    name: "همراه اولیه",
  },
  {
    src: "/avatars/ravaj-user-4.webp",
    alt: "تصویر کاربر ایرانی عضو جامعه رواج",
    name: "عضو جامعه رواج",
  },
];

function AvatarStack({ avatars }: { avatars: RavajHeroAvatar[] }) {
  return (
    <div
      className="ravaj-social-proof__avatars"
      aria-label="تصاویر نمونه کاربران و سازنده‌های رواج"
    >
      {avatars.map((avatar, index) => (
        <span
          key={`${avatar.src}-${index}`}
          className="ravaj-social-proof__avatar"
          style={{ animationDelay: `${index * 90}ms` }}
          data-tooltip={avatar.name ?? avatar.alt}
        >
          <Image
            src={avatar.src}
            alt={avatar.alt}
            width={42}
            height={42}
            sizes="(max-width: 639px) 36px, 42px"
            className="h-full w-full rounded-full object-cover"
          />
        </span>
      ))}
    </div>
  );
}

export default function RavajHero({
  className = "",
  visualSrc = "/images/banner/Rawag_Banner.webp",
  visualAlt = "تصویر سه‌بعدی معرفی محصولات تازه، کشف ترندها و دیده‌شدن سازنده‌ها در رواج",
  avatarImages = defaultAvatarImages,
  discoverHref = "/products",
  submitProductHref = "/me?view=product-submit",
  badge = "جامعه‌ای برای کشف محصولات ایرانی",
  title,
  description = "محصولات فیزیکی، اپلیکیشن‌ها، وب‌سایت‌ها و ابزارهای تازه را در رواج معرفی کن، بازخورد بگیر و به جمع محصول‌هایی بپیوند که زودتر دیده می‌شوند.",
  primaryCtaLabel = "کشف محصولات",
}: RavajHeroProps) {
  return (
    <section
      id="ravaj-hero"
      aria-labelledby={HERO_TITLE_ID}
      aria-describedby={HERO_DESCRIPTION_ID}
      className={`relative overflow-hidden  bg-white pt-20 pb-10 selection:bg-[#FFF0BF] selection:text-[#111827] sm:pt-30 sm:pb-12 md:pt-25 md:pb-12 lg:pt-25 lg:pb-14 xl:pt-15 xl:pb-14 ${className}`}
    >
      <style>{`
        .ravaj-hero-badge {
          position: relative;
          isolation: isolate;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 44px;
          padding: 0 24px;
          overflow: visible;
          border-radius: 999px;
          color: #111827;
          background: linear-gradient(180deg, #f8dea0, #f1cf72);
          box-shadow: 0 18px 48px rgba(251, 191, 36, 0.26);
          animation: ravajBadgePulse 2.6s ease-in-out infinite;
        }

        .ravaj-hero-badge::after {
          content: "";
          position: absolute;
          inset: -8px;
          z-index: -1;
          border: 1px solid rgba(251, 191, 36, 0.42);
          border-radius: inherit;
          opacity: 0;
          pointer-events: none;
          animation: ravajBadgeRing 2.6s ease-in-out infinite;
        }

        .ravaj-hero-badge__shine {
          position: absolute;
          inset: 0;
          z-index: 1;
          overflow: hidden;
          border-radius: inherit;
          pointer-events: none;
        }

        .ravaj-hero-badge__shine::before {
          content: "";
          position: absolute;
          top: -45%;
          bottom: -45%;
          left: -70%;
          width: 42%;
          border-radius: 999px;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.78), transparent);
          opacity: 0;
          transform: skewX(-18deg);
        }

        .ravaj-hero-badge:hover {
          box-shadow: 0 26px 70px rgba(251, 191, 36, 0.34);
        }

        .ravaj-hero-badge:hover .ravaj-hero-badge__shine::before {
          animation: ravajBadgeShine 0.9s cubic-bezier(0.2, 0.8, 0.2, 1);
        }

        .ravaj-hero-badge__text {
          position: relative;
          z-index: 2;
          font-size: 14px;
          font-weight: 950;
          line-height: 1;
          white-space: nowrap;
        }

        .ravaj-social-proof {
          position: relative;
          isolation: isolate;
          display: inline-flex;
          align-items: center;
          justify-content: flex-start;
          gap: 14px;
          min-height: 56px;
          padding: 8px 14px 8px 18px;
          border: 1px solid rgba(109, 40, 217, 0.08);
          border-radius: 999px;
          background: linear-gradient(180deg, rgba(255, 255, 255, 0.82), rgba(255, 255, 255, 0.56));
          box-shadow: 0 18px 44px rgba(17, 24, 39, 0.07), 0 16px 40px rgba(109, 40, 217, 0.08);
          backdrop-filter: blur(18px);
          transform: translateZ(0);
          transition: box-shadow 260ms cubic-bezier(0.2, 0.8, 0.2, 1), transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1), border-color 260ms cubic-bezier(0.2, 0.8, 0.2, 1);
        }

        .ravaj-social-proof::before {
          content: "";
          position: absolute;
          inset: -1px;
          z-index: -1;
          border-radius: inherit;
          background: linear-gradient(90deg, rgba(109, 40, 217, 0.14), rgba(251, 191, 36, 0.18), rgba(109, 40, 217, 0.10));
          opacity: 0;
          transition: opacity 260ms cubic-bezier(0.2, 0.8, 0.2, 1);
        }

        .ravaj-social-proof:hover {
          transform: translateY(-2px);
          border-color: rgba(109, 40, 217, 0.12);
          box-shadow: 0 24px 60px rgba(17, 24, 39, 0.10), 0 20px 54px rgba(109, 40, 217, 0.12);
        }

        .ravaj-social-proof:hover::before {
          opacity: 1;
        }

        .ravaj-social-proof__avatars {
          display: flex;
          flex-direction: row-reverse;
          align-items: center;
          margin-left: 2px;
          direction: ltr;
        }

        .ravaj-social-proof__avatar {
          position: relative;
          width: 36px;
          height: 36px;
          display: grid;
          place-items: center;
          margin-left: -10px;
          border: 3px solid #ffffff;
          border-radius: 999px;
          color: #ffffff;
          background: radial-gradient(circle at 30% 22%, rgba(255, 255, 255, 0.62), transparent 25%), linear-gradient(135deg, #8b95a5, #111827);
          box-shadow: 0 10px 22px rgba(17, 24, 39, 0.18);
          font-size: 11px;
          font-weight: 950;
          transition: transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
          animation: ravajAvatarFloat 3.2s ease-in-out infinite;
        }

        .ravaj-social-proof__avatar:first-child {
          margin-left: 0;
        }

        .ravaj-social-proof:hover .ravaj-social-proof__avatar {
          transform: translateY(-3px);
          box-shadow: 0 14px 30px rgba(17, 24, 39, 0.22);
        }

        .ravaj-social-proof__heart {
          position: relative;
          width: 34px;
          height: 34px;
          display: grid;
          place-items: center;
          flex: 0 0 auto;
          border-radius: 999px;
          color: #5b21d6;
          background: #f5efff;
          box-shadow: inset 0 0 0 1px rgba(109, 40, 217, 0.10), 0 10px 28px rgba(109, 40, 217, 0.14);
        }

        .ravaj-social-proof__heart::after {
          content: "";
          position: absolute;
          inset: -6px;
          border: 1px solid rgba(109, 40, 217, 0.22);
          border-radius: inherit;
          opacity: 0;
          animation: ravajHeartRing 2.6s ease-in-out infinite;
        }

        .ravaj-social-proof__copy {
          margin: 0;
          color: #374151;
          font-size: 14px;
          font-weight: 900;
          line-height: 1.85;
          white-space: nowrap;
        }

        .ravaj-social-proof__count {
          display: inline-flex;
          align-items: center;
          padding: 0 6px;
          color: #5b21d6;
          font-weight: 950;
          background: linear-gradient(90deg, rgba(109, 40, 217, 0.10), rgba(251, 191, 36, 0.16));
          border-radius: 999px;
        }

        .ravaj-social-proof__live {
          position: relative;
          width: 10px;
          height: 10px;
          flex: 0 0 auto;
          border-radius: 999px;
          background: #10b981;
          box-shadow: 0 0 0 5px rgba(16, 185, 129, 0.12);
        }

        .ravaj-social-proof__live::after {
          content: "";
          position: absolute;
          inset: -7px;
          border: 1px solid rgba(16, 185, 129, 0.28);
          border-radius: inherit;
          animation: ravajLivePing 1.8s ease-out infinite;
        }


        .ravaj-cta {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          cursor: pointer;
          outline: none;
        }

        .ravaj-cta:focus-visible {
          box-shadow: 0 0 0 4px rgba(109, 40, 217, 0.18), 0 22px 58px rgba(98, 36, 218, 0.30);
        }

        .ravaj-cta-primary::before {
          content: "";
          position: absolute;
          top: -60%;
          bottom: -60%;
          left: -70%;
          z-index: 1;
          width: 42%;
          border-radius: 999px;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.42), transparent);
          opacity: 0;
          transform: skewX(-18deg);
          pointer-events: none;
        }

        .ravaj-cta-primary:hover {
          transform: translateZ(0);
          filter: brightness(1.045) saturate(1.04);
          box-shadow: 0 28px 72px rgba(98, 36, 218, 0.38), 0 0 0 8px rgba(109, 40, 217, 0.07);
        }

        .ravaj-cta-primary:hover::before {
          animation: ravajCtaShine 0.85s cubic-bezier(0.2, 0.8, 0.2, 1);
        }

        .ravaj-cta-primary:hover svg {
          transform: translateX(-4px) scale(1.07);
        }

        .ravaj-cta-secondary:hover {
          transform: translateZ(0);
          background: #FFF9EA;
          border-color: #F2B52A;
          box-shadow: 0 24px 60px rgba(242, 181, 42, 0.22), 0 0 0 8px rgba(251, 191, 36, 0.08);
        }

        .ravaj-cta-secondary:hover .launch-plus {
          transform: rotate(90deg) scale(1.05);
        }

        .ravaj-cta svg,
        .ravaj-cta .launch-plus {
          transition: transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
        }

        @media (min-width: 640px) {
          .ravaj-hero-badge {
            min-height: 48px;
            padding: 0 36px;
          }

          .ravaj-hero-badge__text {
            font-size: 16px;
          }

          .ravaj-social-proof {
            min-height: 62px;
            gap: 16px;
            padding: 9px 16px 9px 20px;
          }

          .ravaj-social-proof__avatar {
            width: 42px;
            height: 42px;
            margin-left: -12px;
            font-size: 12px;
          }

          .ravaj-social-proof__heart {
            width: 38px;
            height: 38px;
          }

          .ravaj-social-proof__copy {
            font-size: 16px;
          }
        }

        @media (max-width: 520px) {
          .ravaj-social-proof {
            width: 100%;
            justify-content: center;
            flex-wrap: wrap;
            gap: 10px 12px;
            padding: 12px 14px;
            border-radius: 24px;
          }

          .ravaj-social-proof__avatars {
            width: 100%;
            justify-content: center;
          }

          .ravaj-social-proof__copy {
            white-space: normal;
            text-align: center;
          }
        }


        @keyframes ravajCtaShine {
          0% {
            left: -70%;
            opacity: 0;
          }
          12% {
            opacity: 1;
          }
          72% {
            opacity: 1;
          }
          100% {
            left: 128%;
            opacity: 0;
          }
        }

        @keyframes ravajBadgePulse {
          50% {
            filter: brightness(1.035);
          }
        }

        @keyframes ravajBadgeRing {
          0%, 100% {
            opacity: 0;
            transform: scale(0.96);
          }
          45% {
            opacity: 1;
            transform: scale(1.05);
          }
        }

        @keyframes ravajBadgeShine {
          0% {
            left: -70%;
            opacity: 0;
          }
          12% {
            opacity: 1;
          }
          72% {
            opacity: 1;
          }
          100% {
            left: 128%;
            opacity: 0;
          }
        }

        @keyframes ravajAvatarFloat {
          0%, 100% {
            translate: 0 0;
          }
          50% {
            translate: 0 -2px;
          }
        }

        @keyframes ravajHeartRing {
          0%, 100% {
            opacity: 0;
            transform: scale(0.88);
          }
          45% {
            opacity: 1;
            transform: scale(1.08);
          }
        }

        @keyframes ravajLivePing {
          0% {
            opacity: 0.8;
            transform: scale(0.72);
          }
          100% {
            opacity: 0;
            transform: scale(1.6);
          }
        }
      `}</style>

      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 items-center gap-8 px-5 sm:px-6 md:gap-10 lg:gap-12 lg:px-8 xl:min-h-[620px] xl:grid-cols-[1.04fr_0.96fr] xl:gap-8 xl:px-10 xl:[direction:ltr]">
        <div className="relative order-2 min-h-[340px] w-full min-w-0 sm:min-h-[500px] lg:min-h-[560px] xl:order-1 xl:min-h-[640px]">
          <ResilientImage
            src={visualSrc}
            alt={visualAlt}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 h-full w-full object-contain object-center xl:object-left"
            fallback={<div className="absolute inset-0 grid place-items-center rounded-[2rem] bg-gradient-to-br from-violet-50 via-white to-fuchsia-50 text-sm font-black text-violet-400">تصویر معرفی در دسترس نیست</div>}
          />
        </div>

        <div dir="rtl" className="order-1 flex w-full min-w-0 flex-col items-center text-center xl:order-2 xl:items-start xl:text-right xl:pr-0">
          <span className="ravaj-hero-badge mb-3 sm:mb-4 xl:mb-5">
            <span className="ravaj-hero-badge__shine" aria-hidden="true" />
            <span className="ravaj-hero-badge__text">
              {badge}
            </span>
          </span>

          <h1
            id={HERO_TITLE_ID}
            dir="rtl"
            className="m-0 w-full max-w-[760px] text-[30px] font-black leading-[1.42] tracking-[-0.055em] text-[#11131A] sm:text-[42px] md:text-[48px] lg:max-w-[760px] lg:text-[52px] xl:max-w-[640px] xl:text-[56px]"
          >
            {title ? <span className="block">{title}</span> : <>
              <span className="block">رواج؛ سکوی معرفی محصول</span>
              <span className="block">و کشف{" "}<span className="text-[#6D28D9] selection:bg-[#6D28D9] selection:text-white">محصولات تازه</span></span>
            </>}
          </h1>

          <p
            id={HERO_DESCRIPTION_ID}
            dir="rtl"
            className="mt-5 max-w-[720px] text-[15px] font-medium leading-[2] text-[#4B5563] sm:mt-6 sm:text-[17px] md:text-[18px] lg:max-w-[760px] lg:text-[18px] xl:max-w-[600px] xl:text-[18px]"
          >
            {description}
          </p>

          <div className="mt-7 flex w-full max-w-[560px] flex-col-reverse gap-4 sm:mt-8 sm:max-w-[620px] sm:flex-row sm:gap-4 lg:max-w-[640px] xl:max-w-[560px]">
            <Link
              href={discoverHref}
              aria-label="کشف محصولات تازه در رواج"
              data-tooltip="کشف محصولات تازه در رواج"
              className="ravaj-cta ravaj-cta-primary inline-flex min-h-[58px] flex-1 items-center justify-center gap-4 rounded-2xl bg-gradient-to-l from-[#5A1FD3] via-[#6424DA] to-[#7A2CF1] px-6 text-lg font-black text-white shadow-[0_22px_58px_rgba(98,36,218,.30)] transition duration-200 focus-visible:outline-none sm:min-h-[64px] sm:gap-4 sm:px-6 sm:text-lg xl:px-6"
            >
              <span className="whitespace-nowrap">{primaryCtaLabel}</span>
              <Search className="h-8 w-8 stroke-[2.6]" />
            </Link>

            <Link
              href={submitProductHref}
              aria-label="ثبت و معرفی محصول تازه در رواج"
              data-tooltip="ثبت محصول در رواج"
              className="ravaj-cta ravaj-cta-secondary inline-flex min-h-[58px] flex-1 items-center justify-center gap-4 rounded-2xl border-2 border-[#F2B52A] bg-white px-6 text-lg font-black text-[#E2A51A] shadow-[0_18px_42px_rgba(242,181,42,.10)] transition duration-200 focus-visible:outline-none sm:min-h-[64px] sm:gap-4 sm:px-6 sm:text-lg xl:px-6"
            >
              <span className="whitespace-nowrap">ثبت محصول</span>
              <span className="launch-plus grid h-9 w-9 place-items-center rounded-full border-[3px] border-[#F2B52A] text-[#E7A91D] sm:h-10 sm:w-10">
                <Plus className="h-6 w-6 stroke-[3]" />
              </span>
            </Link>
          </div>

          <div className="ravaj-social-proof mt-7 sm:mt-8 lg:mt-7 xl:mt-9">
            <AvatarStack avatars={avatarImages} />
            <span className="ravaj-social-proof__heart" aria-hidden="true">
              <Heart className="h-5 w-5 fill-current" />
            </span>
            <p dir="rtl" className="ravaj-social-proof__copy">
              به جمع{" "}
              <strong className="ravaj-social-proof__count">+۸۸,۰۰۰</strong>{" "}
              سازنده و کشف‌کننده بپیوندید
            </p>
            <span className="ravaj-social-proof__live" aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>
  );
}
