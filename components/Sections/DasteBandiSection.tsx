"use client";

import type { HomeSectionConfig } from "@/lib/data/homepage-cms";
import {
  DISCOVERY_CATEGORIES,
  type DiscoveryCategoryKey,
} from "@/lib/search/category-taxonomy";
import Link from "next/link";
import type { ElementType } from "react";
import {
  AppWindow,
  BookOpenText,
  BriefcaseBusiness,
  ChevronLeft,
  Cpu,
  Globe2,
  Package,
  Star,
  Wrench,
} from "lucide-react";

const SECTION_TITLE_ID = "popular-categories-title";
const SECTION_DESCRIPTION_ID = "popular-categories-description";

const categoryIcons = {
  apps: AppWindow,
  websites: Globe2,
  tools: Wrench,
  physical: Package,
  services: BriefcaseBusiness,
  hardware: Cpu,
  content: BookOpenText,
} satisfies Record<DiscoveryCategoryKey, ElementType>;

type CategoryItem = {
  key: DiscoveryCategoryKey;
  label: string;
  aliases: readonly string[];
  description: string;
  icon: ElementType;
};

export default function DasteBandiSection({ config }: { config?: HomeSectionConfig }) {
  const configuredDescriptions = new Map<string, string>(
    (config?.items ?? []).flatMap((item) => {
      const description = item.description?.trim();
      return description ? [[item.title.trim(), description] as const] : [];
    }),
  );

  const displayedCategories: CategoryItem[] = DISCOVERY_CATEGORIES.map((category) => {
    const configuredDescription = [category.label, ...category.aliases]
      .map((title) => configuredDescriptions.get(title))
      .find(Boolean);

    return {
      ...category,
      icon: categoryIcons[category.key],
      description: configuredDescription || category.description,
    };
  });

  return (
    <section
      id="popular-categories"
      dir="rtl"
      aria-labelledby={SECTION_TITLE_ID}
      aria-describedby={SECTION_DESCRIPTION_ID}
      itemScope
      itemType="https://schema.org/WebPageElement"
      className="w-full bg-[#fbfbff] px-4 py-9 sm:px-5 sm:py-10 md:px-6 lg:px-8 xl:py-12"
    >
      <meta itemProp="name" content={config?.title || "دسته‌بندی‌های رواج"} />
      <meta
        itemProp="description"
        content={
          config?.description ||
          "همه دسته‌بندی‌های فعال رواج برای کشف محصول، نیاز، ایده و همراهی."
        }
      />

      <div className="mx-auto w-full max-w-[1900px]">
        <header className="relative mb-7 flex flex-col items-center text-center md:mb-8 lg:mb-10 lg:block lg:text-right">
          <div className="mx-auto min-w-0 max-w-[1060px] lg:mx-0 lg:w-full lg:max-w-none lg:pl-[260px]">
            <h2
              id={SECTION_TITLE_ID}
              itemProp="headline"
              className="flex flex-wrap items-center justify-center gap-2 text-[21px] font-black leading-tight tracking-tight text-slate-950 sm:text-[24px] md:text-[27px] lg:w-fit lg:justify-end lg:text-[28px] xl:text-[30px]"
            >
              <Star className="h-7 w-7 shrink-0 fill-violet-600 text-violet-600 drop-shadow-[0_12px_22px_rgba(109,40,217,0.24)] lg:h-8 lg:w-8" />
              <span>{config?.title || "همه دسته‌بندی‌ها"}</span>
            </h2>

            <p
              id={SECTION_DESCRIPTION_ID}
              itemProp="description"
              className="mx-auto mt-2.5 max-w-[720px] text-[12px] font-semibold leading-6 text-slate-500 sm:text-[13px] sm:leading-7 lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[980px] lg:text-right"
            >
              {config?.description ||
                "دسته موردنظرت را انتخاب کن تا همه محصولات، نیازها، ایده‌ها و همراهی‌های مرتبط را در صفحه جست‌وجو ببینی."}
            </p>
          </div>

          <Link
            href="/search"
            aria-label="جست‌وجو در همه محتوای رواج"
            className="group mt-4 inline-flex h-10 w-fit items-center justify-center gap-2 rounded-2xl px-3 text-[12px] font-black text-violet-700 no-underline transition-all duration-300 hover:-translate-x-1 hover:text-violet-800 md:mt-5 md:text-[13px] lg:absolute lg:left-0 lg:top-4 lg:mt-0 lg:px-0"
          >
            <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            <span>جست‌وجو در همه محتواها</span>
          </Link>
        </header>

        <div
          itemScope
          itemType="https://schema.org/ItemList"
          aria-label="فهرست همه دسته‌بندی‌های فعال رواج"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-7"
        >
          <meta itemProp="name" content={config?.title || "همه دسته‌بندی‌های رواج"} />
          <meta itemProp="numberOfItems" content={String(displayedCategories.length)} />
          {displayedCategories.map((category, index) => (
            <CategoryCard key={category.key} category={category} position={index + 1} />
          ))}
        </div>
      </div>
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
  const href = `/search?category=${encodeURIComponent(category.key)}`;

  return (
    <Link
      href={href}
      itemProp="itemListElement"
      itemScope
      itemType="https://schema.org/ListItem"
      aria-label={`نمایش نتایج دسته‌بندی ${category.label}`}
      className="group relative flex min-h-[184px] flex-col overflow-hidden rounded-[24px] border border-slate-100 bg-white p-4 text-right no-underline shadow-[0_14px_42px_rgba(43,31,93,0.06)] transition-all duration-300 hover:-translate-y-1 hover:border-violet-300 hover:shadow-[0_24px_54px_rgba(109,40,217,0.13)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 sm:min-h-[196px] sm:p-5"
    >
      <meta itemProp="position" content={String(position)} />
      <meta itemProp="name" content={category.label} />
      <meta itemProp="description" content={category.description} />
      <meta itemProp="url" content={href} />

      <span className="pointer-events-none absolute -left-12 -top-12 h-28 w-28 rounded-full bg-violet-100/70 blur-3xl transition-transform duration-300 group-hover:scale-125" />

      <span className="relative z-10 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-100 bg-violet-50 text-violet-700 shadow-[0_10px_24px_rgba(109,40,217,0.10)] transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>

      <div className="relative z-10 mt-4 flex flex-1 flex-col">
        <h3 itemProp="name" className="line-clamp-1 text-[16px] font-black leading-7 text-slate-950 sm:text-[17px]">
          {category.label}
        </h3>
        <p itemProp="description" className="mt-1.5 line-clamp-2 text-[12px] font-semibold leading-6 text-slate-500 sm:text-[12.5px]">
          {category.description}
        </p>

        <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-[12px] font-black text-violet-700">
          <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
          مشاهده نتایج
        </span>
      </div>
    </Link>
  );
}
