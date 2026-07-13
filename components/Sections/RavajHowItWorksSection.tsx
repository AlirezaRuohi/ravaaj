"use client";

import type { HomeSectionConfig } from "@/lib/data/homepage-cms";
import type { CSSProperties, ElementType } from "react";
import { Gift, Heart, Rocket, Search, Upload, UsersRound } from "lucide-react";

type StepItem = {
  title: string;
  description: string;
  icon: ElementType;
};

type ProcessGroupProps = {
  label: string;
  steps: StepItem[];
  className?: string;
  animationOffset?: number;
};

const SECTION_TITLE_ID = "ravaj-how-it-works-title";
const SECTION_DESCRIPTION_ID = "ravaj-how-it-works-description";

const userSteps: StepItem[] = [
  {
    title: "کشف کن",
    description: "محصول، ایده‌ها و نیازهای دیگران را پیدا کن.",
    icon: Search,
  },
  {
    title: "علاقه‌مند شو",
    description: "ذخیره کن، نظر بده یا همراه محصولی که دوست داری شو.",
    icon: Heart,
  },
  {
    title: "امتیاز بگیر",
    description: "وقتی محصول آماده شد، هدیه همراهی‌ات را دریافت کن.",
    icon: Gift,
  },
];

const makerSteps: StepItem[] = [
  {
    title: "ثبت و معرفی کن",
    description: "محصول، ایده یا تجربه اولیه‌ات را در رواج ثبت کن.",
    icon: Upload,
  },
  {
    title: "بازخورد و همراه جمع کن",
    description: "دیده شو، بازخورد بگیر و اولین همراهان محصولت را پیدا کن.",
    icon: UsersRound,
  },
  {
    title: "رونمایی کن و رشد بده",
    description: "محصولت را رونمایی کن و فروش و بازخورد را بسنج.",
    icon: Rocket,
  },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export default function RavajHowItWorksSectionIconFloat({ config }: { config?: HomeSectionConfig }) {
  const configuredUsers = config?.items?.filter((item) => item.audience === "user") ?? [];
  const configuredMakers = config?.items?.filter((item) => item.audience === "maker") ?? [];
  const displayedUserSteps = configuredUsers.length ? configuredUsers.slice(0, 3).map((item, index) => ({ ...userSteps[index % userSteps.length], title: item.title, description: item.description || userSteps[index % userSteps.length].description })) : userSteps;
  const displayedMakerSteps = configuredMakers.length ? configuredMakers.slice(0, 3).map((item, index) => ({ ...makerSteps[index % makerSteps.length], title: item.title, description: item.description || makerSteps[index % makerSteps.length].description })) : makerSteps;
  return (
    <section
      id="how-ravaj-works"
      dir="rtl"
      aria-labelledby={SECTION_TITLE_ID}
      aria-describedby={SECTION_DESCRIPTION_ID}
      itemScope
      itemType="https://schema.org/WebPageElement"
      className="w-full overflow-hidden bg-[#fbfbff] px-4 py-8 sm:px-5 sm:py-9 md:px-6 lg:px-8 xl:py-10"
    >
      <meta itemProp="name" content={config?.title || "چطور رواج کار می‌کند؟"} />
      <meta
        itemProp="description"
        content={config?.description || "راهنمای کار با رواج برای کاربران و سازنده‌ها؛ از کشف محصول و همراهی تا ثبت ایده، دریافت بازخورد و رونمایی محصول."}
      />
      <meta itemProp="mainEntity" content="فرآیند کار با رواج برای کاربران و سازنده‌ها" />
      <div className="mx-auto w-full max-w-[1900px]">
        <header className="mb-6 text-center md:mb-7 xl:mb-8">
          <h2 id={SECTION_TITLE_ID} itemProp="headline" className="text-[25px] font-black leading-tight tracking-tight text-slate-950 sm:text-[29px] md:text-[34px] xl:text-[38px]">
            {config?.title || "چطور رواج کار می‌کند؟"}
          </h2>
          <p id={SECTION_DESCRIPTION_ID} itemProp="description" className="sr-only">
            {config?.description || "در رواج کاربران محصول‌ها، ایده‌ها و نیازها را کشف می‌کنند و سازنده‌ها محصول یا ایده خود را ثبت می‌کنند، بازخورد می‌گیرند و برای رونمایی و رشد آماده می‌شوند."}
          </p>
        </header>

        <div className="relative grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] xl:items-start xl:gap-7 2xl:gap-8 [direction:ltr]">
          <ProcessGroup
            className="order-2 xl:order-1"
            label="سازنده‌ها"
            steps={displayedMakerSteps}
            animationOffset={3}
          />

          <div
            aria-hidden="true"
            className="order-3 hidden h-full min-h-[238px] w-px rounded-full bg-gradient-to-b from-transparent via-slate-200 to-transparent xl:block"
          />

          <ProcessGroup
            className="order-1 xl:order-3"
            label="کاربران"
            steps={displayedUserSteps}
            animationOffset={0}
          />
        </div>
      </div>

      <style>{`
        @keyframes ravajHowCardIn {
          from { opacity: 0; transform: translateY(14px) scale(.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @keyframes ravajHowIconFloat {
          0%, 100% {
            transform: translateY(0) rotate(-2deg) scale(1);
          }
          38% {
            transform: translateY(-7px) rotate(3deg) scale(1.035);
          }
          68% {
            transform: translateY(2px) rotate(-1deg) scale(.99);
          }
        }

        @keyframes ravajHowIconInnerBreath {
          0%, 100% {
            box-shadow: 0 14px 24px rgba(109, 40, 217, .16);
          }
          50% {
            box-shadow: 0 18px 34px rgba(109, 40, 217, .24);
          }
        }

        .ravaj-how-card {
          animation: ravajHowCardIn 520ms cubic-bezier(.2,.8,.2,1) both;
        }

        .ravaj-how-icon-float {
          animation: ravajHowIconFloat 3.6s ease-in-out infinite;
          will-change: transform;
        }

        .ravaj-how-icon-box {
          animation: ravajHowIconInnerBreath 3.6s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .ravaj-how-card,
          .ravaj-how-icon-float,
          .ravaj-how-icon-box {
            animation: none;
          }
        }
      `}</style>
    </section>
  );
}

function ProcessGroup({
  label,
  steps,
  className,
  animationOffset = 0,
}: ProcessGroupProps) {
  const groupId = label === "سازنده‌ها" ? "makers" : "users";
  const titleId = `ravaj-how-${groupId}-title`;
  const descriptionId = `ravaj-how-${groupId}-description`;
  const processDescription =
    label === "سازنده‌ها"
      ? "مسیر سازنده‌ها در رواج؛ از ثبت محصول یا ایده تا دریافت بازخورد، جذب همراه و رونمایی محصول."
      : "مسیر کاربران در رواج؛ از کشف محصول و نیاز تا همراهی، نظر دادن و دریافت هدیه همراهی.";

  return (
    <div
      dir="rtl"
      itemScope
      itemType="https://schema.org/HowTo"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className={cn("min-w-0 [direction:rtl]", className)}
    >
      <meta itemProp="name" content={`رواج برای ${label}`} />
      <meta itemProp="description" content={processDescription} />
      <meta itemProp="totalTime" content="PT3M" />

      <h3 id={titleId} itemProp="name" className="mb-4 flex h-9 items-center justify-center text-[19px] font-black leading-8 text-slate-950 sm:text-[22px] xl:mb-5 xl:text-[25px]">
        <span>
          برای <span className="text-violet-700">{label}</span>
        </span>
      </h3>

      <p id={descriptionId} className="sr-only">
        {processDescription}
      </p>

      <div className="grid grid-cols-1 items-stretch justify-items-center gap-3.5 sm:grid-cols-3 sm:gap-3.5 xl:gap-3 2xl:gap-3.5">
        {steps.map((step, index) => (
          <HowStepCard
            key={step.title}
            step={step}
            index={index}
            animationIndex={index + animationOffset}
            groupId={groupId}
          />
        ))}
      </div>
    </div>
  );
}

function HowStepCard({
  step,
  index,
  animationIndex,
  groupId,
}: {
  step: StepItem;
  index: number;
  animationIndex: number;
  groupId: string;
}) {
  const Icon = step.icon;

  return (
    <article
      itemProp="step"
      itemScope
      itemType="https://schema.org/HowToStep"
      aria-labelledby={`ravaj-how-${groupId}-step-${index + 1}-title`}
      aria-describedby={`ravaj-how-${groupId}-step-${index + 1}-description`}
      className="ravaj-how-card group relative h-[212px] w-full max-w-[270px] min-w-0 overflow-hidden rounded-[22px] border border-slate-100 bg-white px-4 text-center shadow-[0_14px_42px_rgba(43,31,93,0.055)] transition-all duration-500 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_24px_62px_rgba(109,40,217,0.13)] sm:h-[226px] sm:max-w-none sm:px-3.5 md:h-[232px] lg:h-[238px] xl:h-[244px] xl:rounded-[26px] xl:px-4 2xl:h-[250px] 2xl:px-5"
      style={{ animationDelay: `${index * 95}ms` }}
    >
      <meta itemProp="position" content={String(index + 1)} />
      <meta itemProp="name" content={step.title} />
      <meta itemProp="text" content={step.description} />
      <span className="pointer-events-none absolute -right-12 -top-12 h-28 w-28 rounded-full bg-violet-100/70 blur-2xl transition-opacity duration-500 group-hover:opacity-90" />
      <span className="pointer-events-none absolute -bottom-14 -left-14 h-32 w-32 rounded-full bg-fuchsia-50/80 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />
      <span className="pointer-events-none absolute inset-x-7 top-0 h-px bg-gradient-to-l from-transparent via-violet-200/70 to-transparent" />

      <div className="relative z-10 grid h-full w-full grid-rows-[70px_54px_1fr] py-4 sm:grid-rows-[74px_56px_1fr] sm:py-5 md:grid-rows-[76px_58px_1fr] xl:grid-rows-[80px_58px_1fr] xl:py-6">
        <div className="flex h-full items-center justify-center">
          <span
            className="ravaj-how-icon-float inline-grid h-[56px] w-[56px] shrink-0 place-items-center sm:h-[60px] sm:w-[60px] md:h-[62px] md:w-[62px] xl:h-[66px] xl:w-[66px]"
            style={{ animationDelay: `${animationIndex * 160}ms` } as CSSProperties}
          >
            <span
              className="ravaj-how-icon-box grid h-full w-full place-items-center rounded-[20px] bg-violet-50 text-violet-600 ring-1 ring-violet-100/80 transition-all duration-500 group-hover:scale-105 group-hover:bg-violet-100"
              style={{ animationDelay: `${animationIndex * 160}ms` } as CSSProperties}
            >
              <Icon aria-hidden="true" className="h-8 w-8 stroke-[2.35] transition-transform duration-500 group-hover:-rotate-3 group-hover:scale-105 sm:h-8 sm:w-8 md:h-9 md:w-9 xl:h-10 xl:w-10" />
            </span>
          </span>
        </div>

        <h4 id={`ravaj-how-${groupId}-step-${index + 1}-title`} itemProp="name" className="flex h-full items-center justify-center text-[15.5px] font-black leading-7 text-slate-950 sm:text-[15.5px] lg:text-[16px] xl:text-[17px]">
          <span className="line-clamp-2 max-w-[210px]">{step.title}</span>
        </h4>

        <p id={`ravaj-how-${groupId}-step-${index + 1}-description`} itemProp="text" className="mx-auto max-w-[218px] overflow-hidden text-[11.5px] font-bold leading-6 text-slate-500 line-clamp-3 sm:text-[12px] lg:text-[12.5px] xl:max-w-[230px] xl:text-[13px] xl:leading-7">
          {step.description}
        </p>
      </div>
    </article>
  );
}
