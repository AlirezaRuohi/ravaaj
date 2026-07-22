"use client";

import type { HomeSectionConfig } from "@/lib/data/homepage-cms";
import {
  DISCOVERY_CATEGORIES,
  type DiscoveryCategoryKey,
} from "@/lib/search/category-taxonomy";
import Image from "next/image";
import Link from "next/link";
import type { ElementType } from "react";
import {
  AppWindow,
  BookOpenText,
  ChevronLeft,
  Globe2,
  Package,
  Sparkles,
  Star,
  Wrench,
} from "lucide-react";

const SECTION_TITLE_ID = "popular-categories-title";
const SECTION_DESCRIPTION_ID = "popular-categories-description";

type LandingCategoryDefinition = {
  id: string;
  categoryKey: DiscoveryCategoryKey;
  label?: string;
  description?: string;
  aliases?: readonly string[];
  query?: string;
  icon: ElementType;
  imageSrc: string;
  imageAlt: string;
};

const LANDING_CATEGORIES: readonly LandingCategoryDefinition[] = [
  {
    id: "ai",
    categoryKey: "tools",
    label: "هوش مصنوعی",
    description: "ابزارها و راهکارهای مبتنی بر هوش مصنوعی",
    aliases: ["AI", "هوش‌مصنوعی", "artificial intelligence"],
    query: "هوش مصنوعی",
    icon: Sparkles,
    imageSrc: "/images/categories/ai.png",
    imageAlt: "تصویر سه‌بعدی دسته‌بندی هوش مصنوعی",
  },
  {
    id: "content",
    categoryKey: "content",
    icon: BookOpenText,
    imageSrc: "/images/categories/articles.png",
    imageAlt: "تصویر سه‌بعدی دسته‌بندی محتوا",
  },
  {
    id: "tools",
    categoryKey: "tools",
    icon: Wrench,
    imageSrc: "/images/categories/tools.png",
    imageAlt: "تصویر سه‌بعدی دسته‌بندی ابزار دیجیتال",
  },
  {
    id: "websites",
    categoryKey: "websites",
    icon: Globe2,
    imageSrc: "/images/categories/websites.png",
    imageAlt: "تصویر سه‌بعدی دسته‌بندی وب و SaaS",
  },
  {
    id: "apps",
    categoryKey: "apps",
    icon: AppWindow,
    imageSrc: "/images/categories/apps.png",
    imageAlt: "تصویر سه‌بعدی دسته‌بندی اپ موبایل",
  },
  {
    id: "physical",
    categoryKey: "physical",
    icon: Package,
    imageSrc: "/images/categories/physical.png",
    imageAlt: "تصویر سه‌بعدی دسته‌بندی محصول فیزیکی",
  },
];

type CategoryItem = {
  id: string;
  key: DiscoveryCategoryKey;
  label: string;
  aliases: readonly string[];
  description: string;
  query?: string;
  icon: ElementType;
  imageSrc: string;
  imageAlt: string;
};

export default function DasteBandiSection({ config }: { config?: HomeSectionConfig }) {
  const configuredItems = config?.items ?? [];

  const displayedCategories: CategoryItem[] = LANDING_CATEGORIES.map((item) => {
    const taxonomyCategory = DISCOVERY_CATEGORIES.find(
      (category) => category.key === item.categoryKey,
    )!;
    const label = item.label ?? taxonomyCategory.label;
    const aliases = item.aliases ?? taxonomyCategory.aliases;
    const configuredItem = configuredItems.find((configured) => {
      const configuredTitle = configured.title.trim();
      return [label, taxonomyCategory.label, ...aliases].includes(configuredTitle);
    });

    return {
      id: item.id,
      key: item.categoryKey,
      label,
      aliases,
      query: item.query,
      icon: item.icon,
      description:
        configuredItem?.description?.trim() ||
        item.description ||
        taxonomyCategory.description,
      imageSrc: configuredItem?.imageSrc?.trim() || item.imageSrc,
      imageAlt: configuredItem?.imageAlt?.trim() || item.imageAlt,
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
      className="w-full overflow-hidden bg-[#fbfbff] px-4 py-9 sm:px-5 sm:py-10 md:px-6 lg:px-8 xl:py-12"
    >
      <meta itemProp="name" content={config?.title || "دسته‌بندی‌های محبوب رواج"} />
      <meta
        itemProp="description"
        content={
          config?.description ||
          "دسته‌بندی‌های پرکاربرد رواج برای کشف محصولات، نیازها، ایده‌ها و همراهی‌های مرتبط."
        }
      />

      <div className="mx-auto w-full max-w-[1900px]">
        <header className="relative mb-7 flex flex-col items-center text-center md:mb-8 lg:mb-10 lg:block lg:text-right">
          <div className="mx-auto min-w-0 max-w-[1060px] lg:mx-0 lg:w-full lg:max-w-none lg:pl-[270px]">
            <h2
              id={SECTION_TITLE_ID}
              itemProp="headline"
              className="flex flex-wrap items-center justify-center gap-2 text-[21px] font-black leading-tight tracking-tight text-slate-950 sm:text-[24px] md:text-[27px] lg:w-fit lg:justify-end lg:text-[28px] xl:text-[30px]"
            >
              <Star className="h-7 w-7 shrink-0 fill-violet-600 text-violet-600 drop-shadow-[0_12px_22px_rgba(109,40,217,0.24)] lg:h-8 lg:w-8" />
              <span>{config?.title || "دسته‌بندی‌های محبوب"}</span>
            </h2>

            <p
              id={SECTION_DESCRIPTION_ID}
              itemProp="description"
              className="mx-auto mt-2.5 max-w-[720px] text-[12px] font-semibold leading-6 text-slate-500 sm:text-[13px] sm:leading-7 lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[980px] lg:text-right"
            >
              {config?.description ||
                "از میان دسته‌بندی‌های پرکاربرد انتخاب کن و همه نتایج مرتبط را در صفحه جست‌وجو ببین."}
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
          aria-label="فهرست دسته‌بندی‌های محبوب رواج"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 md:gap-4 lg:grid-cols-6 lg:gap-3 xl:gap-4"
        >
          <meta itemProp="name" content={config?.title || "دسته‌بندی‌های محبوب رواج"} />
          <meta itemProp="numberOfItems" content={String(displayedCategories.length)} />
          {displayedCategories.map((category, index) => (
            <CategoryCard key={category.id} category={category} position={index + 1} />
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
  const href = category.query
    ? `/search?category=${encodeURIComponent(category.key)}&q=${encodeURIComponent(category.query)}`
    : `/search?category=${encodeURIComponent(category.key)}`;

  return (
    <Link
      href={href}
      itemProp="itemListElement"
      itemScope
      itemType="https://schema.org/ListItem"
      aria-label={`نمایش نتایج دسته‌بندی ${category.label}`}
      className="group relative flex min-h-[254px] flex-col overflow-hidden rounded-[24px] border border-slate-100 bg-white p-4 text-center no-underline shadow-[0_14px_42px_rgba(43,31,93,0.06)] transition-all duration-500 hover:-translate-y-1 hover:border-violet-300 hover:shadow-[0_26px_62px_rgba(109,40,217,0.13)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 sm:min-h-[276px] sm:p-5 lg:min-h-[268px] xl:min-h-[286px]"
    >
      <meta itemProp="position" content={String(position)} />
      <meta itemProp="name" content={category.label} />
      <meta itemProp="description" content={category.description} />
      <meta itemProp="url" content={href} />
      <meta itemProp="image" content={category.imageSrc} />

      <span className="pointer-events-none absolute -left-14 top-8 h-28 w-28 rounded-full bg-violet-100/70 blur-3xl transition-transform duration-500 group-hover:scale-125" />
      <span className="pointer-events-none absolute inset-0 rounded-[24px] opacity-0 ring-2 ring-violet-200 transition-opacity duration-500 group-hover:opacity-100" />

      <div className="relative z-10 mx-auto mt-1 flex h-[118px] w-[158px] items-center justify-center sm:h-[132px] sm:w-[176px] lg:h-[126px] lg:w-[166px] xl:h-[142px] xl:w-[188px]">
        <Image
          src={category.imageSrc}
          alt={category.imageAlt}
          width={360}
          height={360}
          sizes="(max-width: 640px) 158px, (max-width: 1024px) 176px, (max-width: 1280px) 166px, 188px"
          draggable={false}
          className="h-full w-full object-contain transition-transform duration-500 ease-out group-hover:-rotate-3 group-hover:scale-110"
        />
      </div>

      <div className="relative z-10 mt-3 flex flex-1 flex-col items-center">
        <h3
          itemProp="name"
          className="line-clamp-1 max-w-full text-[18px] font-black leading-7 text-slate-950 sm:text-[19px] lg:text-[18px] xl:text-xl"
        >
          {category.label}
        </h3>
        <p
          itemProp="description"
          className="mt-1.5 line-clamp-2 min-h-[40px] max-w-[300px] text-[12.5px] font-semibold leading-6 text-slate-500 sm:text-[13px]"
        >
          {category.description}
        </p>

        <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-[12px] font-black text-violet-700 sm:text-[13px]">
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          مشاهده نتایج
          <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
        </span>
      </div>
    </Link>
  );
}
