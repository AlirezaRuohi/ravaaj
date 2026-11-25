import Link from "next/link";
import { ArrowLeft, Lightbulb, PackageSearch, UsersRound, type LucideIcon } from "lucide-react";

type EntityCard = {
  title: string;
  description: string;
  cta: string;
  href: string;
  icon: LucideIcon;
};

const entities: EntityCard[] = [
  {
    title: "محصولات را کشف کن",
    description:
      "محصولات مختلف را ببین، بررسی کن، دنبال کن و تجربه یا نظرت را با دیگران به اشتراک بگذار.",
    cta: "مشاهده محصولات",
    href: "/products",
    icon: PackageSearch,
  },
  {
    title: "نیازت را مطرح کن",
    description:
      "اگر برای یک مسئله یا خواسته راه‌حل مناسبی پیدا نکرده‌ای، آن را ثبت کن تا دیگران هم بتوانند درباره آن نظر بدهند و همراه شوند.",
    cta: "ثبت نیاز",
    href: "/me?view=need-submit",
    icon: Lightbulb,
  },
  {
    title: "در همراهی‌ها شرکت کن",
    description:
      "با محصولاتی که برای ساخت، تکمیل یا عرضه به همراهی کاربران نیاز دارند آشنا شو و در همراهی‌های منتخب مشارکت کن.",
    cta: "مشاهده همراهی‌ها",
    href: "/hamrahi",
    icon: UsersRound,
  },
];

export default function RavajCoreEntitiesSection() {
  return (
    <section
      id="ravaj-main-paths"
      aria-labelledby="ravaj-main-paths-title"
      className="bg-[#fbfbff] px-4 py-9 sm:px-5 sm:py-11 md:px-6 lg:px-8 lg:py-14"
    >
      <div className="mx-auto w-full max-w-[1480px]">
        <header className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-black text-violet-700">سه مسیر اصلی رواج</p>
          <h2
            id="ravaj-main-paths-title"
            className="mt-2 text-[26px] font-black leading-tight tracking-[-0.035em] text-slate-950 sm:text-[32px] lg:text-[38px]"
          >
            در رواج چه کاری می‌توانی انجام بدهی؟
          </h2>
          <p className="mt-3 text-sm font-semibold leading-7 text-slate-600 sm:text-base">
            رواج سه بخش هم‌سطح دارد: محصول، نیاز و همراهی. هر کدام مسیر مشخصی برای کشف، ثبت یا مشارکت دارند.
          </p>
        </header>

        <div className="mt-7 grid gap-4 md:grid-cols-3 md:items-stretch lg:mt-9 lg:gap-5">
          {entities.map((entity) => {
            const Icon = entity.icon;
            return (
              <article
                key={entity.title}
                className="group flex min-w-0 flex-col rounded-[26px] border border-violet-100 bg-white p-5 shadow-[0_18px_52px_rgba(76,29,149,0.06)] transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_24px_64px_rgba(76,29,149,0.11)] sm:p-6"
              >
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-xl font-black leading-8 text-slate-950">
                  {entity.title}
                </h3>
                <p className="mt-2 flex-1 text-sm font-semibold leading-7 text-slate-600">
                  {entity.description}
                </p>
                <Link
                  href={entity.href}
                  className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 text-sm font-black text-violet-800 transition hover:border-violet-300 hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100"
                >
                  <span>{entity.cta}</span>
                  <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
