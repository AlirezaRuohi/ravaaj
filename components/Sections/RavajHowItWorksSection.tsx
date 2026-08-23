import type { ElementType } from "react";
import { Lightbulb, MessageCircle, Rocket, Search, Upload, UsersRound } from "lucide-react";

type StepItem = {
  title: string;
  description: string;
  icon: ElementType;
};

type ProcessGroupProps = {
  label: string;
  steps: StepItem[];
  className?: string;
};

const SECTION_TITLE_ID = "ravaj-how-it-works-title";
const SECTION_DESCRIPTION_ID = "ravaj-how-it-works-description";

const userSteps: StepItem[] = [
  {
    title: "محصولات را کشف کن",
    description: "محصولات مختلف را ببین، بررسی کن و دنبال کن.",
    icon: Search,
  },
  {
    title: "نیازت را مطرح کن",
    description: "نیازی را که برایش راه‌حل مناسبی پیدا نکرده‌ای با دیگران به اشتراک بگذار.",
    icon: Lightbulb,
  },
  {
    title: "در همراهی‌ها شرکت کن",
    description: "با محصولاتی که برای ساخت، تکمیل یا عرضه به همراه نیاز دارند همراه شو.",
    icon: UsersRound,
  },
];

const makerSteps: StepItem[] = [
  {
    title: "محصولت را معرفی کن",
    description: "محصول آماده یا محصولی را که در مسیر ساخت است در رواج ثبت کن.",
    icon: Upload,
  },
  {
    title: "بازخورد بگیر",
    description: "نظر، علاقه و نیاز مخاطبان را بهتر بشناس.",
    icon: MessageCircle,
  },
  {
    title: "همراه پیدا کن",
    description: "برای ساخت، تکمیل یا عرضه محصولت مخاطب و همراه جذب کن.",
    icon: Rocket,
  },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export default function RavajHowItWorksSectionIconFloat() {
  return (
    <section
      id="how-ravaj-works"
      dir="rtl"
      aria-labelledby={SECTION_TITLE_ID}
      aria-describedby={SECTION_DESCRIPTION_ID}
      itemScope
      itemType="https://schema.org/WebPageElement"
      className="w-full overflow-visible bg-transparent px-4 py-8 sm:px-5 sm:py-9 md:px-6 lg:px-8 xl:py-10"
    >
      <meta itemProp="name" content="رواج چگونه کار می‌کند؟" />
      <meta
        itemProp="description"
        content="دو مسیر روشن برای کاربران و سازنده‌ها؛ از کشف محصول، ثبت نیاز و مشارکت در همراهی‌ها تا معرفی محصول، دریافت بازخورد و پیدا کردن همراه."
      />
      <meta itemProp="mainEntity" content="فرآیند کار با رواج برای کاربران و سازنده‌ها" />
      <div className="mx-auto w-full max-w-[1900px]">
        <header className="mb-6 text-center md:mb-7 xl:mb-8">
          <h2 id={SECTION_TITLE_ID} itemProp="headline" className="text-[25px] font-black leading-tight tracking-tight text-slate-950 sm:text-[29px] md:text-[34px] xl:text-[38px]">
            رواج چگونه کار می‌کند؟
          </h2>
          <p id={SECTION_DESCRIPTION_ID} itemProp="description" className="sr-only">
            دو مسیر روشن برای کاربران و سازنده‌ها؛ از کشف محصول، ثبت نیاز و مشارکت در همراهی‌ها تا معرفی محصول، دریافت بازخورد و پیدا کردن همراه.
          </p>
        </header>

        <div className="relative grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] xl:items-start xl:gap-7 2xl:gap-8">
          <ProcessGroup
            label="کاربران"
            steps={userSteps}
          />

          <div
            aria-hidden="true"
            className="hidden h-full min-h-[238px] w-px rounded-full bg-gradient-to-b from-transparent via-slate-200 to-transparent xl:block"
          />

          <ProcessGroup
            label="سازنده‌ها"
            steps={makerSteps}
          />
        </div>
      </div>

      <style>{`
        @keyframes ravajHowCardIn {
          from { opacity: 0; transform: translateY(14px) scale(.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        .ravaj-how-card {
          animation: ravajHowCardIn 520ms cubic-bezier(.2,.8,.2,1) backwards;
        }

        .ravaj-how-decoration {
          pointer-events: none;
          position: absolute;
          border-radius: 9999px;
          transition: opacity 500ms ease;
        }

        .ravaj-how-decoration--violet {
          background: radial-gradient(
            circle,
            rgba(237, 233, 254, .86) 0%,
            rgba(237, 233, 254, 0) 72%
          );
        }

        .ravaj-how-decoration--fuchsia {
          background: radial-gradient(
            circle,
            rgba(253, 244, 255, .9) 0%,
            rgba(253, 244, 255, 0) 72%
          );
        }

        @media (hover: none) and (pointer: coarse) {
          .ravaj-how-decoration {
            display: none;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .ravaj-how-card {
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
}: ProcessGroupProps) {
  const groupId = label === "سازنده‌ها" ? "makers" : "users";
  const titleId = `ravaj-how-${groupId}-title`;
  const descriptionId = `ravaj-how-${groupId}-description`;
  const processDescription =
    label === "سازنده‌ها"
      ? "مسیر سازنده‌ها در رواج؛ از معرفی محصول تا دریافت بازخورد و پیدا کردن همراه برای ساخت، تکمیل یا عرضه."
      : "مسیر کاربران در رواج؛ از کشف محصول و ثبت نیاز تا مشارکت در همراهی‌های منتخب.";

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
  groupId,
}: {
  step: StepItem;
  index: number;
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
      className="ravaj-how-card group relative h-[212px] w-full max-w-[270px] min-w-0 overflow-hidden rounded-[22px] border border-slate-100 bg-white px-4 text-center shadow-[0_14px_42px_rgba(43,31,93,0.055)] transition-[transform,border-color,box-shadow] duration-500 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_24px_62px_rgba(109,40,217,0.13)] sm:h-[226px] sm:max-w-none sm:px-3.5 md:h-[232px] lg:h-[238px] xl:h-[244px] xl:rounded-[26px] xl:px-4 2xl:h-[250px] 2xl:px-5"
      style={{ animationDelay: `${index * 95}ms` }}
    >
      <meta itemProp="position" content={String(index + 1)} />
      <meta itemProp="name" content={step.title} />
      <meta itemProp="text" content={step.description} />
      <span className="ravaj-how-decoration ravaj-how-decoration--violet -right-12 -top-12 h-28 w-28 opacity-90 group-hover:opacity-100" />
      <span className="ravaj-how-decoration ravaj-how-decoration--fuchsia -bottom-14 -left-14 h-32 w-32 opacity-90 group-hover:opacity-100" />
      <span className="pointer-events-none absolute inset-x-7 top-0 h-px bg-gradient-to-l from-transparent via-violet-200/70 to-transparent" />

      <div className="relative z-10 grid h-full w-full grid-rows-[70px_54px_1fr] py-4 sm:grid-rows-[74px_56px_1fr] sm:py-5 md:grid-rows-[76px_58px_1fr] xl:grid-rows-[80px_58px_1fr] xl:py-6">
        <div className="flex h-full items-center justify-center">
          <span
            className="inline-grid h-[56px] w-[56px] shrink-0 place-items-center sm:h-[60px] sm:w-[60px] md:h-[62px] md:w-[62px] xl:h-[66px] xl:w-[66px]"
          >
            <span
              className="ravaj-how-icon-box grid h-full w-full place-items-center rounded-[20px] bg-violet-50 text-violet-600 shadow-[0_14px_24px_rgba(109,40,217,0.16)] ring-1 ring-violet-100/80 transition-[transform,background-color] duration-500 group-hover:scale-105 group-hover:bg-violet-100"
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
