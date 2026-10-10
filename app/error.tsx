"use client";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import Image from "next/image";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";

/**
 * فایل پیشنهادی:
 * app/error.tsx
 *
 * نکته:
 * این فایل باید Client Component باشد و نباید metadata داشته باشد.
 * نسخه metadata دار در app/500/page.tsx قرار می‌گیرد.
 *
 * تصویر بنر:
 * public/images/errors/500.webp
 * public/images/icons/500-status-icon.svg
 */

const HERO_IMAGE_SRC = "/images/errors/500.webp";
const STATUS_ICON_SRC = "/images/icons/500-status-icon.svg";

export default function ErrorPage({
  error,
  reset,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  reset?: () => void;
  unstable_retry?: () => void;
}) {
  const retry = unstable_retry ?? reset;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      dir="rtl"
      className="relative overflow-hidden bg-[#fbf9ff] text-[#15121d]"
    >
      <PageAnimations />

      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute left-[7%] top-[14%] h-72 w-72 rounded-full bg-purple-200/30 blur-[90px]" />
        <div className="absolute right-[10%] top-[30%] h-96 w-96 rounded-full bg-[#f1e9ff]/75 blur-[110px]" />
        <div className="absolute bottom-[6%] left-[28%] h-72 w-72 rounded-full bg-amber-100/45 blur-[105px]" />
      </div>

      <div className="mx-auto w-full max-w-[1500px] px-4 pb-8 pt-4 sm:px-6 sm:pt-6 lg:px-9 lg:pt-8 xl:px-10 xl:pt-10">
        <section
          dir="ltr"
          className="grid items-center gap-8 md:gap-9 xl:grid-cols-[1.1fr_0.9fr] xl:gap-12"
        >
          <div className="order-2 flex w-full justify-center xl:order-1 xl:justify-start">
            <div className="relative w-full max-w-[430px] sm:max-w-[520px] md:max-w-[600px] lg:max-w-[680px] xl:-ml-14 xl:max-w-[1080px] 2xl:max-w-[1140px]">
              <Image
                src={HERO_IMAGE_SRC}
                alt="خطای ۵۰۰ رواج"
                width={1240}
                height={920}
                priority
                className="h-auto w-full select-none object-contain drop-shadow-[0_44px_86px_rgba(91,39,220,0.22)] xl:scale-[1.14] 2xl:scale-[1.17]"
                sizes="(max-width: 639px) 430px, (max-width: 767px) 520px, (max-width: 1023px) 600px, (max-width: 1279px) 680px, (max-width: 1535px) 56vw, 920px"
              />
            </div>
          </div>

          <div
            dir="rtl"
            className="order-1 mx-auto w-full max-w-[680px] text-center xl:order-2 xl:mx-0 xl:mr-6 xl:max-w-[650px] xl:justify-self-end 2xl:max-w-[680px]"
          >
            <div className="mx-auto mb-5 flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#efe5ff] text-[#6426f3] shadow-[0_16px_45px_rgba(100,38,243,0.08)]">
              <StatusUploadIcon />
            </div>

            <h1 className="mx-auto max-w-[680px] text-[29px] font-black leading-[1.65] tracking-[-0.045em] text-[#171421] sm:text-[36px] md:text-[42px] xl:whitespace-nowrap xl:text-[43px]">
              مشکلی از سمت ما <span className="text-[#6426f3]">رخ داده است!</span>
            </h1>

            <p className="mx-auto mt-4 max-w-[560px] text-[15px] font-medium leading-8 text-slate-500 sm:text-base lg:text-[17px] xl:text-base">
              سرورهای رواج در حال حاضر با مشکل مواجه شده‌اند.
              <br className="hidden sm:block" />
              تیم ما در حال بررسی و رفع این مشکل است.
            </p>

            <div className="group mx-auto mt-6 w-full rounded-[24px] border border-[#eee4ff] bg-gradient-to-br from-white/95 to-[#f5efff]/90 px-5 py-5 shadow-[0_26px_80px_rgba(93,52,180,0.10)] backdrop-blur-xl transition-all duration-500 hover:-translate-y-1 hover:border-[#ded0ff] hover:shadow-[0_32px_90px_rgba(93,52,180,0.15)] sm:px-8 md:py-6">
              <div className="flex flex-row-reverse items-center justify-center gap-3 text-base font-black text-[#191525]">
                <span>اطمینان داشته باشید</span>
                <ShieldIcon />
              </div>

              <p className="mx-auto mt-3 max-w-[560px] text-sm font-medium leading-8 text-slate-600 sm:text-[15px]">
                تیم فنی ما در حال تلاش برای برگرداندن سرویس‌ها در سریع‌ترین زمان ممکن است.
                اطلاعات شما کاملاً امن است.
              </p>

              {error.digest ? (
                <p className="mt-3 text-xs font-bold text-slate-400">
                  کد پیگیری خطا: <span dir="ltr">{error.digest}</span>
                </p>
              ) : null}
            </div>

            <div dir="ltr" className="mx-auto mt-5 grid w-full gap-4 sm:grid-cols-2 sm:gap-8 xl:gap-9">
              <Link
                dir="rtl"
                href="/contact"
                className="secondary-cta group inline-flex h-[60px] cursor-pointer items-center justify-center gap-3 overflow-hidden rounded-[18px] border-2 border-transparent bg-white px-5 text-[15px] font-black text-[#d6962d] shadow-[0_18px_42px_rgba(255,168,0,0.10)] transition-all duration-300 active:translate-y-0 sm:h-[62px]"
              >
                <span className="secondary-fill" aria-hidden="true" />
                <span className="secondary-shine" aria-hidden="true" />
                <span className="secondary-pulse" aria-hidden="true" />
                <span className="cta-icon">
                  <HeadsetIcon />
                </span>
                <span className="cta-label">تماس با پشتیبانی</span>
              </Link>

              <button
                dir="rtl"
                type="button"
                onClick={() => retry?.()}
                className="primary-cta group inline-flex h-[60px] cursor-pointer items-center justify-center gap-3 overflow-hidden rounded-[18px] border-2 border-transparent px-5 text-[15px] font-black text-white shadow-[0_22px_48px_rgba(100,38,243,0.32)] transition-all duration-300 active:translate-y-0 sm:h-[62px]"
              >
                <span className="primary-fill" aria-hidden="true" />
                <span className="primary-shine" aria-hidden="true" />
                <span className="primary-pulse" aria-hidden="true" />
                <span className="cta-icon">
                  <RefreshIcon />
                </span>
                <span className="cta-label">تلاش دوباره</span>
              </button>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-7 w-full max-w-[1432px] pb-8 sm:mt-8 xl:pr-6">
          <div className="rounded-[22px] border border-[#efe7ff] bg-white/80 px-5 py-6 shadow-[0_26px_80px_rgba(93,52,180,0.08)] backdrop-blur-xl sm:px-8">
            <div
              dir="rtl"
              className="grid items-center gap-6 xl:grid-cols-[minmax(360px,1.05fr)_minmax(520px,1.45fr)] xl:gap-8"
            >
              <div className="flex flex-col items-center justify-center gap-4 text-center md:flex-row md:text-right xl:justify-start">
                <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-[22px] border border-[#ece2ff] bg-[#f3edff] text-[#6426f3] shadow-[0_14px_28px_rgba(100,38,243,0.08)]">
                  <HeadsetIcon large />
                </div>

                <div>
                  <h3 className="text-2xl font-black tracking-[-0.03em] text-[#171421]">
                    هنوز مشکل برطرف نشده؟
                  </h3>
                  <p className="mt-2 text-base font-medium leading-8 text-slate-500">
                    تیم پشتیبانی رواج همیشه آماده پاسخگویی شماست.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3 sm:gap-5 xl:gap-6">
                <ContactItem
                  title="چت آنلاین"
                  value="پاسخ سریع"
                  icon={<ChatIcon />}
                />

                <ContactItem
                  title="ایمیل"
                  value="support@rawag.ir"
                  icon={<MailIcon />}
                />

                <ContactItem
                  title="تلفن"
                  value="۰۲۱-۰۰۰۰-۰۰۰۰"
                  icon={<PhoneIcon />}
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function ContactItem({
  title,
  value,
  icon,
}: {
  title: string;
  value: string;
  icon: ReactNode;
}) {
  return (
    <div
      dir="rtl"
      className="flex min-h-[88px] w-full flex-row items-center justify-start gap-4 rounded-[18px] border border-[#eae2f7] bg-white px-4 py-3 text-right shadow-[0_6px_20px_rgba(91,39,220,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-[#e5d8ff] hover:shadow-[0_18px_42px_rgba(100,38,243,0.10)] sm:min-h-[96px] sm:flex-col sm:justify-center sm:text-center xl:min-h-0 xl:flex-row xl:justify-start xl:border-transparent xl:bg-transparent xl:px-2 xl:py-2 xl:text-right xl:hover:bg-white/70"
    >
      <div className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[15px] bg-[#f3edff] text-[#6426f3] sm:h-[54px] sm:w-[54px]">
        {icon}
      </div>

      <div className="min-w-0 flex-1 sm:flex-none xl:flex-1">
        <p className="text-sm font-black text-[#171421]">{title}</p>
        <p className="mt-1 break-words text-sm font-medium leading-6 text-slate-500">{value}</p>
      </div>
    </div>
  );
}

function PageAnimations() {
  return (
    <style>{`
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
        transform: translateX(5px) scale(1.12);
      }

      .secondary-cta:hover .cta-icon {
        animation: supportPop .58s cubic-bezier(.16, 1, .3, 1) forwards;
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


      @keyframes supportPop {
        0% { transform: translateX(0) rotate(0) scale(1); }
        42% { transform: translateX(8px) rotate(-8deg) scale(1.22); }
        100% { transform: translateX(5px) rotate(-4deg) scale(1.13); }
      }
    `}</style>
  );
}

function StatusUploadIcon() {
  return (
    <RuntimeImage
      src={STATUS_ICON_SRC}
      alt=""
      aria-hidden="true"
      className="h-[44px] w-[44px] object-contain"
      draggable={false}
    />
  );
}

function ShieldIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" className="text-[#6426f3] transition-transform duration-300 group-hover:scale-110">
      <path d="M12 3.6 18.2 6v5.2c0 4-2.5 7.55-6.2 9.15-3.7-1.6-6.2-5.15-6.2-9.15V6L12 3.6Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
      <path d="m9.2 12 1.8 1.8 3.8-4.1" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg width="27" height="27" viewBox="0 0 24 24" fill="none">
      <path d="M20 12a8 8 0 1 1-2.34-5.66" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M20 4.8v5h-5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}


function PhoneIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
      <path d="M6.8 4.8 9 4.2l2.1 4.4-1.45 1.1c.8 1.75 2.15 3.1 3.9 3.9l1.1-1.45L19 14.25l-.6 2.2c-.25.95-1.1 1.6-2.08 1.55C9.7 17.65 6.15 14.1 5.8 7.48c-.05-.98.6-1.83 1-2.68Z" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
      <path d="M5 7.8A3.8 3.8 0 0 1 8.8 4h6.4A3.8 3.8 0 0 1 19 7.8v3.9a3.8 3.8 0 0 1-3.8 3.8h-3.6L7.2 19v-3.5A3.8 3.8 0 0 1 5 11.7V7.8Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
      <path d="M9 9.8h.01M12 9.8h.01M15 9.8h.01" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
      <rect x="4" y="6" width="16" height="12" rx="2" stroke="currentColor" strokeWidth="2.1" />
      <path d="m5 7.5 7 5 7-5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function HeadsetIcon({ large = false }: { large?: boolean }) {
  return (
    <svg
      width={large ? 38 : 27}
      height={large ? 38 : 27}
      viewBox="0 0 24 24"
      fill="none"
    >
      <path d="M4 13a8 8 0 0 1 16 0" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M4 13v3a2 2 0 0 0 2 2h1v-7H6a2 2 0 0 0-2 2ZM20 13v3a2 2 0 0 1-2 2h-1v-7h1a2 2 0 0 1 2 2Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M16 21h-3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
