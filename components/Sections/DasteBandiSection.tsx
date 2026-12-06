// v24: added a small inline-end padding to the borderless trending text so it has breathing room from the next pill.
// Put transparent PNG/WebP files inside /public/images/categories/ with these names:
// ai.png, tools.png, websites.png, apps.png

import type { HomeSectionConfig } from "@/lib/data/homepage-cms";
import Image from "next/image";
import Link from "next/link";
import type { ElementType } from "react";
import {
  ChevronLeft,
  Megaphone,
  Palette,
  UsersRound,
  Workflow,
  Grid2X2,
  LineChart,
  Rocket,
  GraduationCap,
  Smartphone,
  Star,
} from "lucide-react";

type CategoryItem = {
  title: string;
  description: string;
  meta: string;
  href: string;
  icon: ElementType;
  imageSrc: string;
  imageAlt: string;
  featured?: boolean;
};

type TrendItem = {
  label: string;
  href: string;
  icon: ElementType;
};

const SECTION_TITLE_ID = "popular-categories-title";
const SECTION_DESCRIPTION_ID = "popular-categories-description";
const TREND_NAV_LABEL = "موضوعات و برچسب‌های پیشنهادی رواج";

const categories: CategoryItem[] = [
  {
    title: "هوش مصنوعی",
    description: "محصولات و ابزارهای AI در حال رشد",
    meta: "محصولات منتخب",
    href: "/products?category=ai#products-list",
    icon: LineChart,
    imageSrc: "/images/categories/ai.png",
    imageAlt: "تصویر سه‌بعدی دسته‌بندی هوش مصنوعی",
    featured: true,
  },
  {
    title: "ابزار و SaaS",
    description: "ابزارهای آنلاین برای کار و تیم‌ها",
    meta: "ابزارهای کاربردی",
    href: "/products?category=tools-saas#products-list",
    icon: Rocket,
    imageSrc: "/images/categories/tools.png",
    imageAlt: "تصویر سه‌بعدی دسته‌بندی ابزار و SaaS",
  },
  {
    title: "وب‌سایت‌ها",
    description: "سایت‌های نو برای کشف و رشد",
    meta: "محصولات تحت وب",
    href: "/products?type=website#products-list",
    icon: Grid2X2,
    imageSrc: "/images/categories/websites.png",
    imageAlt: "تصویر سه‌بعدی دسته‌بندی وب‌سایت‌ها",
  },
  {
    title: "اپلیکیشن‌ها",
    description: "اپ‌های تازه برای موبایل و دسکتاپ",
    meta: "محصولات نرم‌افزاری",
    href: "/products?type=app#products-list",
    icon: Smartphone,
    imageSrc: "/images/categories/apps.png",
    imageAlt: "تصویر سه‌بعدی دسته‌بندی اپلیکیشن‌ها",
  },
  {
    title: "آموزش و یادگیری",
    description: "ابزارهای آنلاین آموزش و مهارت‌آموزی",
    meta: "محصولات دیجیتال آموزشی",
    href: "/products?category=education-learning#products-list",
    icon: GraduationCap,
    imageSrc: "/images/categories/apps.png",
    imageAlt: "تصویر دسته‌بندی آموزش و یادگیری دیجیتال",
  },
];

const trends: TrendItem[] = [
  {
    label: "موضوعات پیشنهادی در رواج",
    href: "/search?sort=popular",
    icon: LineChart,
  },
  {
    label: "رشد و بازاریابی",
    href: "/search?q=رشد%20و%20بازاریابی",
    icon: Megaphone,
  },
  {
    label: "طراحی و خلاقیت",
    href: "/search?q=طراحی%20و%20خلاقیت",
    icon: Palette,
  },
  {
    label: "ابزارهای تیمی",
    href: "/search?q=ابزارهای%20تیمی",
    icon: UsersRound,
  },
  {
    label: "نوکد و اتوماسیون",
    href: "/search?q=نوکد%20و%20اتوماسیون",
    icon: Workflow,
  },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function isRemovedContentCategory(item: NonNullable<HomeSectionConfig["items"]>[number]) {
  const title = item.title.replace(/\s+/g, " ").trim();
  const href = item.href?.trim() || "";
  return /مقاله|محتوا|فیزیکی|سخت‌افزار|گجت/.test(title)
    || /(?:^|[?&])(?:category|kind|type)=(?:physical(?:-products?)?|hardware)(?:&|$)/i.test(href)
    || /\bphysical(?:\s|-)*products?\b|\bhardware\b/i.test(title)
    || item.imageSrc?.includes("/physical.") === true
    || href === "/guide" || item.imageSrc?.includes("/articles.") === true;
}

export default function DasteBandiSection({ config }: { config?: HomeSectionConfig }) {
  const configuredCategories = config?.items?.filter((item) => !isRemovedContentCategory(item)) ?? [];
  const displayedCategories: CategoryItem[] = categories.map((fallback, index) => {
    const item = configuredCategories[index];
    return item
      ? { ...fallback, title: item.title, description: item.description || fallback.description,
          meta: fallback.meta,
          imageSrc: item.imageSrc || fallback.imageSrc, imageAlt: item.imageAlt || item.title }
      : fallback;
  });
  return (
    <section
      id="popular-categories"
      dir="rtl"
      aria-labelledby={SECTION_TITLE_ID}
      aria-describedby={SECTION_DESCRIPTION_ID}
      itemScope
      itemType="https://schema.org/WebPageElement"
      className="w-full overflow-visible bg-transparent px-4 py-9 sm:px-5 sm:py-10 md:px-6 lg:px-8 xl:py-12"
    >
      <meta itemProp="name" content={config?.title || "دسته‌بندی‌های پیشنهادی رواج"} />
      <meta
        itemProp="description"
        content={config?.description || "کشف دسته‌بندی‌های پیشنهادی رواج برای پیدا کردن محصولات، اپلیکیشن‌ها، وب‌سایت‌ها، ابزارها و سرویس‌های تازه."}
      />
      <div className="mx-auto w-full max-w-[1900px]">
        <header className="relative mb-7 flex flex-col items-center text-center md:mb-8 lg:mb-10 lg:block lg:text-right">
          <div className="mx-auto min-w-0 max-w-[1060px] px-0 lg:mx-0 lg:w-full lg:max-w-none lg:pl-[300px]">
            <h2 id={SECTION_TITLE_ID} itemProp="headline" className="flex flex-wrap items-center justify-center gap-2 text-[21px] font-black leading-tight tracking-tight text-slate-950 sm:text-[24px] md:gap-2 md:text-[27px] lg:mr-0 lg:ml-auto lg:w-fit lg:justify-end lg:text-[28px] xl:text-[30px]">
              <Star className="h-7 w-7 shrink-0 fill-violet-600 text-violet-600 drop-shadow-[0_12px_22px_rgba(109,40,217,0.24)] sm:h-7 sm:w-7 md:h-7 md:w-7 lg:h-8 lg:w-8" />
              <span>{config?.title || "دسته‌بندی‌های پیشنهادی"}</span>
            </h2>

            <p id={SECTION_DESCRIPTION_ID} itemProp="description" className="mx-auto mt-2.5 max-w-[590px] text-[12px] font-semibold leading-6 text-slate-500 sm:max-w-[650px] sm:text-[13px] sm:leading-7 md:max-w-[720px] md:text-[13px] lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[980px] lg:text-right lg:text-[13px] xl:whitespace-nowrap">
              {config?.description || "محصولات، اپلیکیشن‌ها، وب‌سایت‌ها، ابزارهای آنلاین و سرویس‌های تازه را بر اساس علاقه‌ات در رواج کشف کن."}
            </p>
          </div>

          <Link
            href="/categories"
            aria-label="مشاهده همه دسته‌بندی‌های رواج"
            title="مشاهده همه دسته‌بندی‌های رواج"
            className="group mt-4 inline-flex h-10 w-fit shrink-0 items-center justify-center gap-2 rounded-2xl px-3 text-[12px] font-black text-violet-700 no-underline transition-all duration-300 hover:-translate-x-1 hover:text-violet-800 md:mt-5 md:text-[13px] lg:absolute lg:left-0 lg:top-4 lg:mt-0 lg:h-10 lg:px-0 lg:text-[13px] xl:text-sm"
          >
            <ChevronLeft className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-x-1 lg:h-4 lg:w-4" />
            <span>مشاهده همه دسته‌بندی‌ها</span>
          </Link>
        </header>

        <div
          itemScope
          itemType="https://schema.org/ItemList"
          aria-label="فهرست دسته‌بندی‌های پیشنهادی رواج"
          className="grid grid-cols-1 gap-3.5 [direction:rtl] sm:grid-cols-2 md:grid-cols-3 md:gap-4 lg:grid-cols-5 lg:gap-2.5 xl:gap-3 min-[1440px]:gap-3.5 2xl:gap-4"
        >
          <meta itemProp="name" content={config?.title || "دسته‌بندی‌های پیشنهادی رواج"} />
          <meta itemProp="numberOfItems" content={String(displayedCategories.length)} />
          {displayedCategories.map((category, index) => (
            <CategoryCard key={category.title} category={category} position={index + 1} />
          ))}
        </div>

        <nav
          aria-label={TREND_NAV_LABEL}
          className="mt-4 flex flex-row flex-wrap items-center justify-center gap-2.5 sm:mt-5 sm:gap-3 lg:mt-5 xl:gap-3"
        >
          <TrendPill trend={trends[0]} borderless />

          {trends.slice(1).map((trend) => (
            <TrendPill key={trend.label} trend={trend} />
          ))}
        </nav>
      </div>

      <style>{`
        @keyframes popularFlameLean {
          0%,
          100% {
            transform: translateY(0) rotate(-7deg) scale(1);
          }
          35% {
            transform: translateY(-2px) rotate(5deg) scale(1.05, 0.97);
          }
          70% {
            transform: translateY(-1px) rotate(-4deg) scale(0.98, 1.08);
          }
        }

        @keyframes popularFlameGlow {
          0%,
          100% {
            transform: scale(0.82);
            opacity: 0.18;
          }
          50% {
            transform: scale(1.28);
            opacity: 0.62;
          }
        }

        @keyframes popularDiagonalSparks {
          0%,
          100% {
            transform: translate(0, 3px) scale(0.62);
            opacity: 0;
          }
          25% {
            opacity: 1;
          }
          65% {
            transform: translate(6px, -10px) scale(1);
            opacity: 0.85;
          }
          90% {
            transform: translate(10px, -16px) scale(0.58);
            opacity: 0;
          }
        }
      `}</style>
    </section>
  );
}

function CategoryCard({
  category,
  position,
}: {
  category: CategoryItem;
  position: number;
}) {
  const Icon = category.icon;

  return (
    <Link
      href={category.href}
      itemProp="itemListElement"
      itemScope
      itemType="https://schema.org/ListItem"
      aria-label={`مشاهده دسته‌بندی ${category.title} در رواج`}
      title={`مشاهده دسته‌بندی ${category.title}`}
      className={cn(
        "group relative flex min-h-[244px] flex-col overflow-hidden rounded-[24px] border bg-white p-4 text-center no-underline shadow-[0_14px_42px_rgba(43,31,93,0.06)] transition-all duration-500 hover:-translate-y-1 sm:min-h-[268px] sm:p-5 md:min-h-[278px] lg:min-h-[214px] lg:p-3 xl:min-h-[226px] xl:p-3 min-[1440px]:min-h-[246px] min-[1440px]:p-4 2xl:min-h-[276px] 2xl:p-5",
        category.featured
          ? "border-amber-200 bg-[linear-gradient(180deg,#fffaf0_0%,#ffffff_76%)] hover:border-amber-300 hover:shadow-[0_26px_62px_rgba(245,158,11,0.17)]"
          : "border-slate-100 hover:border-violet-300 hover:shadow-[0_26px_62px_rgba(109,40,217,0.13)]"
      )}
    >
      <meta itemProp="position" content={String(position)} />
      <meta itemProp="name" content={category.title} />
      <meta itemProp="description" content={category.description} />
      <meta itemProp="url" content={category.href} />
      <meta itemProp="image" content={category.imageSrc} />

      <span
        className={cn(
          "pointer-events-none absolute inset-0 rounded-[24px] opacity-0 ring-2 transition-opacity duration-500 group-hover:opacity-100",
          category.featured ? "ring-amber-200" : "ring-violet-200"
        )}
      />

      {category.featured && (
        <>
          <div className="pointer-events-none absolute -left-14 top-8 h-28 w-28 rounded-full bg-amber-100 blur-3xl" />
          <span className="absolute right-4 top-4 z-20 inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-amber-200 bg-[#fff4cc] px-3 text-[12px] font-black text-amber-700 shadow-[0_8px_22px_rgba(245,158,11,0.12)] lg:right-2.5 lg:top-2.5 lg:h-7 lg:gap-1 lg:px-2 lg:text-[10px] min-[1440px]:right-3 min-[1440px]:top-3 2xl:right-5 2xl:top-5 2xl:h-8 2xl:gap-1.5 2xl:px-3 2xl:text-[12px]">
            <FlameIcon />
            <span>پیشنهادی</span>
          </span>
        </>
      )}

      <div className="relative z-10 mx-auto mt-2.5 flex h-[104px] w-[142px] items-center justify-center sm:mt-3 sm:h-[118px] sm:w-[158px] md:h-[126px] md:w-[170px] lg:mt-2.5 lg:h-[74px] lg:w-[100px] xl:h-[82px] xl:w-[110px] min-[1440px]:h-[96px] min-[1440px]:w-[122px] 2xl:h-[118px] 2xl:w-[150px]">
        <Image
          src={category.imageSrc}
          alt={category.imageAlt}
          width={360}
          height={360}
          sizes="(max-width: 640px) 142px, (max-width: 768px) 158px, (max-width: 1024px) 170px, (max-width: 1280px) 100px, (max-width: 1440px) 110px, (max-width: 1536px) 122px, 150px"
          loading="lazy"
          draggable={false}
          className="h-full w-full object-contain transition-transform duration-500 ease-out group-hover:scale-110 group-hover:-rotate-3"
        />
      </div>

      <div className="relative z-10 mt-4 flex flex-1 flex-col items-center lg:mt-2 xl:mt-3 2xl:mt-4">
        <h3 itemProp="name" className="line-clamp-1 max-w-full text-[18px] font-black leading-7 text-slate-950 sm:text-[19px] md:text-xl lg:text-[14px] lg:leading-6 xl:text-[15px] min-[1440px]:text-[17px] min-[1440px]:leading-7 2xl:text-xl 2xl:leading-8">
          {category.title}
        </h3>

        <p itemProp="description" className="mt-2 line-clamp-2 min-h-[40px] max-w-[260px] text-[12.5px] font-semibold leading-6 text-slate-500 sm:text-[13px] md:text-[13.5px] lg:mt-1 lg:min-h-[34px] lg:text-[11.5px] lg:leading-[17px] xl:text-[12px] xl:leading-[18px] min-[1440px]:mt-1.5 min-[1440px]:text-[12.5px] min-[1440px]:leading-5 2xl:mt-2.5 2xl:text-[13.5px] 2xl:leading-6">
          {category.description}
        </p>

        <div
          className={cn(
            "mt-auto inline-flex items-center justify-center gap-2 pt-3 text-sm font-black lg:gap-1 lg:pt-2 lg:text-[11px] xl:text-[11.5px] min-[1440px]:gap-1.5 min-[1440px]:pt-2.5 min-[1440px]:text-xs 2xl:gap-2 2xl:pt-4 2xl:text-sm",
            category.featured ? "text-amber-600" : "text-violet-600"
          )}
        >
          <Icon className="h-5 w-5 shrink-0 lg:h-4 lg:w-4 min-[1440px]:h-[18px] min-[1440px]:w-[18px] 2xl:h-5 2xl:w-5" />
          <span className="line-clamp-1">{category.meta}</span>
        </div>
      </div>
    </Link>
  );
}

function TrendPill({
  trend,
  borderless,
}: {
  trend: TrendItem;
  borderless?: boolean;
}) {
  const Icon = trend.icon;

  return (
    <Link
      href={trend.href}
      aria-label={`مشاهده ${trend.label}`}
      title={trend.label}
      className={cn(
        "group inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-3 text-[12px] font-black no-underline transition-all duration-300 hover:-translate-y-0.5 sm:min-h-12 sm:text-sm lg:text-[13px]",
        borderless
          ? "basis-full bg-transparent px-0 pe-1 text-[13px] text-slate-900 shadow-none hover:text-violet-700 sm:basis-auto sm:pe-1.5 sm:text-[14px] lg:min-w-0 lg:justify-center lg:px-0 lg:pe-1"
          : "basis-[calc(50%-5px)] border border-violet-100 bg-white text-slate-700 shadow-[0_10px_30px_rgba(43,31,93,0.05)] hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_16px_34px_rgba(109,40,217,0.12)] sm:basis-auto sm:min-w-[128px] sm:px-4 md:min-w-[140px] md:px-4 lg:min-w-[126px] lg:px-4"
      )}
    >
      {borderless ? (
        <PopularityTrendIcon className="h-5 w-5 shrink-0 text-violet-600 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3" />
      ) : (
        <Icon className="h-5 w-5 shrink-0 text-violet-600 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" />
      )}
      <span className="whitespace-nowrap">{trend.label}</span>
    </Link>
  );
}

function PopularityTrendIcon({
  className,
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M2.25 12.75L6.2 8.8L8.85 11.45L15 5.3"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.9 5.3H15V8.4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FlameIcon() {
  return (
    <span className="relative inline-grid h-5 w-5 shrink-0 origin-bottom place-items-center text-[15px] leading-none animate-[popularFlameLean_1.05s_ease-in-out_infinite]">
      <span className="absolute inset-[-5px] -z-10 rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.44),rgba(251,146,60,0.12)_58%,transparent_74%)] opacity-40 animate-[popularFlameGlow_1.05s_ease-in-out_infinite]" />
      <span className="absolute -right-0.5 -top-1 h-1 w-1 rounded-full bg-amber-400 shadow-[-9px_3px_0_-1px_rgba(251,191,36,0.78),-3px_-3px_0_-1.5px_rgba(249,115,22,0.65)] animate-[popularDiagonalSparks_1.35s_ease-in-out_infinite]" />
      <span className="relative">🔥</span>
    </span>
  );
}
