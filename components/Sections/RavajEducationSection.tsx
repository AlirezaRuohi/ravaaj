"use client";

import Link from "next/link";
import type { ElementType } from "react";
import {
  ArrowUpLeft,
  BookOpenCheck,
  ChevronLeft,
  Compass,
  Flame,
  MessageCircleQuestion,
  Rocket,
  Target,
  UsersRound,
} from "lucide-react";

type Accent = "purple" | "green";

type EducationPath = {
  title: string;
  description: string;
  icon: ElementType;
  accent: Accent;
  href: string;
  cta: string;
  steps: Array<{
    title: string;
    icon: ElementType;
  }>;
};

const paths: EducationPath[] = [
  {
    title: "برای کاربران",
    description: "مسیر ساده برای کشف، حمایت، ذخیره و پیگیری محصولات و نیازها.",
    icon: UsersRound,
    accent: "purple",
    href: "/guide/users",
    cta: "راهنمای کاربران",
    steps: [
      { title: "محصول‌های امروز را کشف کن", icon: Compass },
      { title: "واکنش بده و محصول را دنبال کن", icon: Target },
      { title: "نیازت را در کاش یکی می‌ساخت ثبت کن", icon: MessageCircleQuestion },
      { title: "آپدیت‌ها را در برای من پیگیری کن", icon: BookOpenCheck },
    ],
  },
  {
    title: "برای سازنده‌ها",
    description: "مسیر سریع برای ثبت محصول، لانچ، دریافت بازخورد و شناخت نیاز بازار.",
    icon: Rocket,
    accent: "green",
    href: "/guide/makers",
    cta: "راهنمای سازنده‌ها",
    steps: [
      { title: "محصولت را ثبت و آماده لانچ کن", icon: Rocket },
      { title: "واکنش و بازخورد کاربران را ببین", icon: Target },
      { title: "به سوال‌ها و گفت‌وگوها پاسخ بده", icon: MessageCircleQuestion },
      { title: "نیازهای داغ بازار را بررسی کن", icon: Flame },
    ],
  },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export default function RavajEducationSection() {
  return (
    <section
      dir="rtl"
      className="w-full overflow-hidden bg-[#fbfbff] px-4 py-9 sm:px-5 md:px-6 lg:px-8 xl:py-11"
    >
      <div className="mx-auto w-full max-w-[1900px]">
        <header className="relative mb-7 flex flex-col items-center gap-4 text-center lg:mb-9 lg:block lg:text-right">
          <div className="min-w-0 lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[940px]">
            <h2 className="flex items-center justify-center gap-2.5 text-[22px] font-black leading-tight tracking-tight text-slate-950 sm:text-[25px] md:text-[28px] lg:w-fit lg:justify-end lg:text-[27px] xl:text-[31px]">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-violet-600 drop-shadow-[0_12px_22px_rgba(109,40,217,0.20)] sm:h-11 sm:w-11">
                <BookOpenCheck className="h-8 w-8 stroke-[2.4] sm:h-9 sm:w-9 lg:h-8 lg:w-8 xl:h-9 xl:w-9" />
              </span>
              <span>آموزش رواج</span>
            </h2>

            <p className="mx-auto mt-2 max-w-[760px] text-[12px] font-semibold leading-6 text-slate-500 sm:text-[13px] md:text-[13.5px] lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[820px] lg:text-right xl:whitespace-nowrap">
              در چند قدم ساده یاد بگیر چطور از رواج برای کشف محصول، ثبت نیاز و معرفی محصولت استفاده کنی.
            </p>
          </div>

          <Link
            href="/guide"
            className="group inline-flex w-fit items-center justify-center gap-2 self-center text-[13px] font-black text-violet-700 no-underline transition-all duration-300 hover:-translate-x-1 hover:text-violet-800 md:text-sm lg:absolute lg:left-0 lg:top-[52px] lg:text-[15px]"
          >
            <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            <span>مشاهده راهنمای کامل</span>
          </Link>
        </header>

        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2 xl:gap-5">
          {paths.map((path) => (
            <EducationPathCard key={path.title} path={path} />
          ))}
        </div>
      </div>
    </section>
  );
}

function EducationPathCard({ path }: { path: EducationPath }) {
  const Icon = path.icon;

  return (
    <article
      className={cn(
        "group relative flex h-full overflow-hidden rounded-[28px] border bg-white text-right shadow-[0_14px_48px_rgba(43,31,93,0.07)] transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_24px_70px_rgba(109,40,217,0.13)]",
        path.accent === "purple" && "border-violet-100 hover:border-violet-300",
        path.accent === "green" && "border-emerald-100 hover:border-emerald-300"
      )}
    >
      <DecorativeGlow accent={path.accent} />

      <div className="relative z-10 flex min-h-[278px] w-full flex-col p-4 sm:p-5 lg:min-h-[286px] lg:p-5 xl:min-h-[302px] xl:p-6">
        <div className="flex min-w-0 items-start gap-4 sm:gap-5">
          <IconBox icon={Icon} accent={path.accent} />

          <div className="min-w-0 flex-1 pt-1">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h3 className="text-[21px] font-black leading-8 text-slate-950 lg:text-[22px] xl:text-[25px]">
                  {path.title}
                </h3>
                <p className="mt-1 max-w-[760px] text-[12px] font-semibold leading-6 text-slate-500 sm:text-[13px] xl:text-[14px] xl:leading-7">
                  {path.description}
                </p>
              </div>

              <a
                href={path.href}
                className="inline-flex h-9 w-fit shrink-0 items-center justify-center gap-2 rounded-2xl bg-violet-50 px-3 text-[11px] font-black text-violet-700 no-underline transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-100 xl:h-10 xl:px-4 xl:text-[12px]"
              >
                <span>{path.cta}</span>
                <ArrowUpLeft className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-5 h-px w-full bg-gradient-to-l from-transparent via-slate-200 to-transparent xl:mt-6" />

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:mt-5 xl:gap-3">
          {path.steps.map((step, index) => (
            <StepItem
              key={step.title}
              title={step.title}
              icon={step.icon}
              number={index + 1}
              accent={path.accent}
            />
          ))}
        </div>
      </div>
    </article>
  );
}

function StepItem({
  title,
  icon: Icon,
  number,
  accent,
}: {
  title: string;
  icon: ElementType;
  number: number;
  accent: Accent;
}) {
  return (
    <div className="flex min-h-[58px] min-w-0 items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/75 px-3 py-2.5 transition-all duration-300 group-hover:bg-white sm:min-h-[62px] xl:min-h-[66px] xl:px-4 xl:py-3">
      <span
        className={cn(
          "grid h-8 w-8 shrink-0 place-items-center rounded-xl text-[12px] font-black xl:h-9 xl:w-9 xl:text-[13px]",
          accent === "purple" && "bg-violet-50 text-violet-600",
          accent === "green" && "bg-emerald-50 text-emerald-600"
        )}
      >
        {number}
      </span>

      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-slate-400 shadow-sm xl:h-9 xl:w-9">
        <Icon className="h-4 w-4 xl:h-[18px] xl:w-[18px]" />
      </span>

      <p className="min-w-0 whitespace-normal break-words text-[12.5px] font-extrabold leading-6 text-slate-600 sm:text-[13px] lg:text-[12.5px] xl:text-[13.5px]">
        {title}
      </p>
    </div>
  );
}

function IconBox({ icon: Icon, accent }: { icon: ElementType; accent: Accent }) {
  return (
    <div
      className={cn(
        "relative grid h-[82px] w-[82px] shrink-0 place-items-center overflow-hidden rounded-[26px] bg-gradient-to-br text-white shadow-xl transition-transform duration-500 group-hover:scale-105 group-hover:-rotate-2 sm:h-[92px] sm:w-[92px] lg:h-[86px] lg:w-[86px] xl:h-[104px] xl:w-[104px]",
        accent === "purple" &&
          "from-violet-700 to-violet-400 shadow-[0_16px_34px_rgba(109,40,217,0.22)]",
        accent === "green" &&
          "from-emerald-500 to-lime-300 shadow-[0_16px_34px_rgba(34,197,94,0.20)]"
      )}
    >
      <span className="absolute left-[14%] top-[18%] h-[44%] w-[44%] rounded-full bg-white/20" />
      <span className="absolute bottom-[15%] right-[12%] h-[30%] w-[30%] rounded-full bg-white/16" />
      <Icon className="relative z-10 h-8 w-8 stroke-[2.2] sm:h-9 sm:w-9 xl:h-10 xl:w-10" />
    </div>
  );
}

function DecorativeGlow({ accent }: { accent: Accent }) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute -left-20 -top-24 h-44 w-44 rounded-full blur-3xl transition-opacity duration-500 group-hover:opacity-90",
        accent === "purple" && "bg-violet-100/75",
        accent === "green" && "bg-emerald-100/75"
      )}
    />
  );
}
