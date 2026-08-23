"use client";

import type { HomeSectionConfig } from "@/lib/data/homepage-cms";
import Image from "next/image";
import Link from "next/link";
import type { ElementType } from "react";
import { ArrowUpLeft, Lightbulb, PackagePlus, PlusCircle } from "lucide-react";

type Accent = "green" | "purple" | "amber";

type PromoCard = {
  title: string;
  description: string;
  helper?: string;
  cta: string;
  href: string;
  imageSrc: string;
  imageAlt: string;
  accent: Accent;
  icon: ElementType;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  features?: string[];
  imageClassName: string;
};

const SECTION_TITLE_ID = "ravaj-promo-cards-title";
const SECTION_DESCRIPTION_ID = "ravaj-promo-cards-description";
const PROMO_LIST_NAME = "مسیرهای اصلی مشارکت در رواج";

const cards: PromoCard[] = [
  {
    title: "کاش یکی می‌ساخت...؟",
    description: "نیازی داری که هنوز محصول خوبی برای آن پیدا نکردی؟",
    helper: "ثبتش کن تا بقیه ببینند و سازنده‌ها برای ساختش اقدام کنند.",
    cta: "نیازم را ثبت کنم",
    href: "/me?view=need-submit",
    imageSrc: "/images/ravaj-promo-cards/need-lightbulb.webp",
    imageAlt: "تصویر سه‌بعدی لامپ برای ثبت نیاز در رواج",
    accent: "green",
    icon: Lightbulb,
    seoTitle: "ثبت نیاز جدید در رواج",
    seoDescription:
      "اگر محصول یا راه‌حل مناسبی برای یک نیاز پیدا نکرده‌ای، آن نیاز را در رواج ثبت کن تا کاربران آن را ببینند و سازنده‌ها برای ساختش اقدام کنند.",
    keywords: ["ثبت نیاز", "کاش یکی می‌ساخت", "نیاز کاربران", "فرصت ساخت محصول", "فرصت ساخت محصول"],
    imageClassName:
      "w-[120px] sm:w-[138px] lg:w-[130px] xl:w-[150px] 2xl:w-[162px] -rotate-6",
  },
  {
    title: "محصول داری ولی سایت نداری؟",
    description:
      "در رواج می‌تونی محصولت را به‌سادگی معرفی کنی و از طریق پیام، واتساپ، اینستاگرام یا تماس مشتری بگیری.",
    cta: "محصولم را معرفی کنم",
    href: "/me?view=product-submit",
    imageSrc: "/images/ravaj-promo-cards/purple-bag.webp",
    imageAlt: "تصویر سه‌بعدی کیف بنفش برای معرفی محصول",
    accent: "purple",
    icon: PackagePlus,
    seoTitle: "معرفی محصول بدون نیاز به سایت",
    seoDescription:
      "محصولت را در رواج معرفی کن، از مسیر پیام، واتساپ، اینستاگرام یا تماس مشتری بگیر و بدون داشتن سایت مستقل زودتر دیده شو.",
    keywords: ["معرفی محصول", "ثبت محصول", "معرفی محصول", "فروش بدون سایت", "دیده شدن محصول"],
    imageClassName:
      "w-[114px] sm:w-[132px] lg:w-[124px] xl:w-[144px] 2xl:w-[156px] rotate-3",
  },
  {
    title: "همراهان اولیه",
    description:
      "اگر محصولی به دلت نشست، همراهش شو و هنگام رونمایی، هدیه همراهی‌ات را بگیر.",
    cta: "دیدن همراهی‌ها",
    href: "/hamrahi",
    imageSrc: "/images/ravaj-promo-cards/early-gifts.webp",
    imageAlt: "تصویر سه‌بعدی جعبه‌های هدیه برای همراهان اولیه",
    accent: "amber",
    icon: Lightbulb,
    seoTitle: "همراهی اولیه با محصولات تازه",
    seoDescription:
      "محصول‌های تازه رواج را ببین، همراه اولیه آن‌ها شو و هنگام رونمایی از هدیه، تخفیف یا دسترسی زودتر استفاده کن.",
    keywords: ["همراهان اولیه", "محصولات تازه", "هدیه همراهی", "دسترسی زودتر", "کشف محصول"],
    features: ["تخفیف ویژه", "استفاده رایگان", "دسترسی زودتر"],
    imageClassName:
      "w-[126px] sm:w-[146px] lg:w-[140px] xl:w-[160px] 2xl:w-[174px] rotate-2",
  },
];

const accentStyles: Record<
  Accent,
  {
    card: string;
    glow: string;
    title: string;
    text: string;
    button: string;
    buttonIcon: string;
    dot: string;
    imageGlow: string;
  }
> = {
  green: {
    card: "border-emerald-100 bg-[linear-gradient(135deg,#f7fffb_0%,#eefbf6_48%,#ffffff_100%)] hover:border-emerald-200",
    glow:
      "bg-[radial-gradient(circle_at_18%_44%,rgba(16,185,129,0.16),transparent_28%),radial-gradient(circle_at_86%_20%,rgba(16,185,129,0.11),transparent_30%)]",
    title: "text-emerald-800",
    text: "text-slate-700",
    button:
      "border-emerald-200 bg-white/72 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800",
    buttonIcon: "text-emerald-600",
    dot: "bg-emerald-500/80",
    imageGlow: "bg-emerald-200/35",
  },
  purple: {
    card: "border-violet-100 bg-[linear-gradient(135deg,#fbf8ff_0%,#f2ebff_50%,#ffffff_100%)] hover:border-violet-200",
    glow:
      "bg-[radial-gradient(circle_at_18%_42%,rgba(124,58,237,0.20),transparent_30%),radial-gradient(circle_at_84%_18%,rgba(124,58,237,0.11),transparent_31%)]",
    title: "text-violet-700",
    text: "text-slate-700",
    button:
      "border-violet-200 bg-white/72 text-violet-700 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800",
    buttonIcon: "text-violet-600",
    dot: "bg-violet-500/85",
    imageGlow: "bg-violet-200/40",
  },
  amber: {
    card: "border-amber-100 bg-[linear-gradient(135deg,#fffdf6_0%,#fff4dc_52%,#ffffff_100%)] hover:border-amber-200",
    glow:
      "bg-[radial-gradient(circle_at_18%_44%,rgba(245,158,11,0.18),transparent_30%),radial-gradient(circle_at_84%_18%,rgba(245,158,11,0.10),transparent_31%)]",
    title: "text-amber-800",
    text: "text-slate-700",
    button:
      "border-amber-200 bg-white/72 text-amber-800 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900",
    buttonIcon: "text-amber-700",
    dot: "bg-amber-500/85",
    imageGlow: "bg-amber-200/38",
  },
};

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export default function RavajPromoCardsSectionTitleFixed({ config }: { config?: HomeSectionConfig }) {
  const displayedCards: PromoCard[] = config?.items?.length
    ? config.items.slice(0, 3).map((item, index) => ({ ...cards[index % cards.length], title: item.title, description: item.description || cards[index % cards.length].description, helper: item.helper || cards[index % cards.length].helper, cta: item.cta || cards[index % cards.length].cta, href: item.href || cards[index % cards.length].href, imageSrc: item.imageSrc || cards[index % cards.length].imageSrc, imageAlt: item.imageAlt || item.title, seoTitle: item.title, seoDescription: item.description || cards[index % cards.length].seoDescription }))
    : cards;
  return (
    <section
      id="ravaj-promo-cards"
      dir="rtl"
      aria-labelledby={SECTION_TITLE_ID}
      aria-describedby={SECTION_DESCRIPTION_ID}
      itemScope
      itemType="https://schema.org/WebPageElement"
      className="w-full overflow-visible bg-transparent px-4 py-8 sm:px-5 md:px-6 lg:px-8 xl:py-10"
    >
      <meta itemProp="name" content={config?.title || "مسیرهای اصلی مشارکت در رواج"} />
      <meta
        itemProp="description"
        content={config?.description || "کارت‌های راهنما برای ثبت نیاز، معرفی محصول و همراهی اولیه با محصولات تازه در رواج."}
      />
      <meta itemProp="mainEntity" content={PROMO_LIST_NAME} />

      <div className="mx-auto w-full max-w-[1900px]">
        <header className="sr-only">
          <h2 id={SECTION_TITLE_ID} itemProp="headline">
            {config?.title || "مسیرهای اصلی مشارکت در رواج"}
          </h2>
          <p id={SECTION_DESCRIPTION_ID} itemProp="description">
            {config?.description || "در این بخش می‌توانی نیاز تازه ثبت کنی، محصول خودت را معرفی کنی یا همراه اولیه محصولات تازه رواج شوی."}
          </p>
        </header>

        <div
          itemScope
          itemType="https://schema.org/ItemList"
          aria-label={PROMO_LIST_NAME}
          className="grid grid-cols-1 gap-4 lg:grid-cols-3 xl:gap-5"
        >
          <meta itemProp="name" content={PROMO_LIST_NAME} />
          <meta itemProp="numberOfItems" content={String(displayedCards.length)} />

          {displayedCards.map((card, index) => (
            <PromoCardItem key={card.title} card={card} position={index + 1} />
          ))}
        </div>
      </div>
    </section>
  );
}

function PromoCardItem({
  card,
  position,
}: {
  card: PromoCard;
  position: number;
}) {
  const styles = accentStyles[card.accent];
  const Icon = card.icon;

  return (
    <article
      itemProp="itemListElement"
      itemScope
      itemType="https://schema.org/ListItem"
      aria-labelledby={`promo-card-${position}-title`}
      aria-describedby={`promo-card-${position}-description`}
      className={cn(
        "group relative isolate flex min-h-[286px] flex-col overflow-hidden rounded-[24px] border p-4 text-right shadow-[0_16px_48px_rgba(43,31,93,0.07)] transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_24px_70px_rgba(43,31,93,0.10)] sm:min-h-[300px] sm:p-5 lg:min-h-[314px] xl:min-h-[334px]",
        styles.card,
      )}
    >
      <meta itemProp="position" content={String(position)} />
      <meta itemProp="name" content={card.seoTitle} />
      <meta itemProp="description" content={card.seoDescription} />
      <meta itemProp="url" content={card.href} />
      <meta itemProp="image" content={card.imageSrc} />
      <meta itemProp="keywords" content={card.keywords.join(", ")} />

      <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 -z-10", styles.glow)} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(255,255,255,0.76),transparent_46%,rgba(255,255,255,0.34))]"
      />

      <div className="absolute right-4 top-4 z-20 inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/78 shadow-[0_12px_30px_rgba(43,31,93,0.08)] ring-1 ring-white/80 backdrop-blur sm:right-5 sm:top-5 sm:h-11 sm:w-11">
        <Icon aria-hidden="true" className={cn("h-5 w-5 sm:h-5.5 sm:w-5.5", styles.buttonIcon)} />
      </div>

      <div className="pointer-events-none absolute bottom-0 left-0 top-0 z-0 flex w-[34%] items-center justify-center sm:w-[31%] lg:w-[34%] xl:w-[36%]">
        <span
          aria-hidden="true"
          className={cn(
            "absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl transition-transform duration-500 group-hover:scale-125 sm:h-36 sm:w-36",
            styles.imageGlow,
          )}
        />

        <Image
          src={card.imageSrc}
          alt={card.imageAlt}
          width={420}
          height={420}
          sizes="(min-width: 1536px) 180px, (min-width: 1280px) 165px, (min-width: 1024px) 145px, 145px"
          className={cn(
            "promo-card-asset h-auto object-contain drop-shadow-[0_24px_32px_rgba(43,31,93,0.14)] transition-transform duration-500 group-hover:scale-[1.045]",
            card.imageClassName,
            card.accent === "green" && "promo-float-a",
            card.accent === "purple" && "promo-float-b",
            card.accent === "amber" && "promo-float-c",
          )}
          loading="lazy"
          priority={false}
        />
      </div>

      <div className="relative z-10 flex min-h-[252px] flex-1 max-w-[70%] flex-col justify-start pr-0 pl-2 pt-12 sm:min-h-[262px] sm:max-w-[72%] sm:pt-14 lg:min-h-[278px] lg:max-w-[68%] xl:min-h-[296px]">
        <h3
          id={`promo-card-${position}-title`}
          itemProp="name"
          className={cn(
            "max-w-[340px] text-[20px] font-black leading-8 tracking-tight sm:max-w-[370px] sm:text-[22px] xl:text-[25px] xl:leading-9",
            styles.title,
          )}
        >
          {card.title}
        </h3>

        <p
          id={`promo-card-${position}-description`}
          itemProp="description"
          className={cn(
            "mt-3 max-w-[330px] text-[12.5px] font-extrabold leading-7 sm:text-[13.5px] xl:text-[14.5px] xl:leading-8",
            styles.text,
          )}
        >
          {card.description}
        </p>

        {card.helper && (
          <p className="mt-2 max-w-[330px] text-[11.5px] font-bold leading-6 text-slate-500 sm:text-[12.5px] xl:text-[13px]">
            {card.helper}
          </p>
        )}

        {card.features && (
          <ul aria-label={`مزیت‌های ${card.title}`} className="mt-3 space-y-2 text-[11.5px] font-black text-slate-600 sm:text-[12px] xl:text-[13px]">
            {card.features.map((feature) => (
              <li key={feature} className="flex items-center gap-2">
                <span className={cn("h-1.5 w-1.5 rounded-full shadow-[0_0_0_4px_rgba(255,255,255,0.75)]", styles.dot)} />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        )}

        <Link
          href={card.href}
          aria-label={card.seoTitle}
          title={card.cta}
          itemProp="url"
          className={cn(
            "relative mt-auto inline-flex h-10 w-fit translate-y-2 items-center justify-center gap-1.5 rounded-2xl border px-3.5 text-[12px] font-black no-underline shadow-[0_10px_28px_rgba(43,31,93,0.06)] backdrop-blur transition-all duration-300 hover:-translate-x-1 group-hover:pl-9 active:translate-y-1 xl:h-11 xl:px-4 xl:text-[13px] xl:group-hover:pl-10",
            styles.button,
          )}
        >
          <PlusCircle aria-hidden="true" className={cn("h-4 w-4", styles.buttonIcon)} />
          <span>{card.cta}</span>
          <ArrowUpLeft aria-hidden="true" className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 opacity-0 transition-all duration-300 group-hover:left-2 group-hover:translate-x-[-2px] group-hover:translate-y-[-2px] group-hover:opacity-100" />
        </Link>
      </div>

      <style jsx global>{`
        @keyframes ravajPromoFloatA {
          0%, 100% { transform: rotate(-6deg) translateY(0) scale(1); }
          50% { transform: rotate(-3deg) translateY(-8px) scale(1.025); }
        }

        @keyframes ravajPromoFloatB {
          0%, 100% { transform: rotate(3deg) translateY(0) scale(1); }
          50% { transform: rotate(0deg) translateY(-9px) scale(1.025); }
        }

        @keyframes ravajPromoFloatC {
          0%, 100% { transform: rotate(2deg) translateY(0) scale(1); }
          50% { transform: rotate(5deg) translateY(-7px) scale(1.02); }
        }

        .promo-float-a { animation: ravajPromoFloatA 4.8s ease-in-out infinite; }
        .promo-float-b { animation: ravajPromoFloatB 5.2s ease-in-out infinite .15s; }
        .promo-float-c { animation: ravajPromoFloatC 4.9s ease-in-out infinite .3s; }

        @media (prefers-reduced-motion: reduce) {
          .promo-float-a,
          .promo-float-b,
          .promo-float-c {
            animation: none;
          }
        }
      `}</style>
    </article>
  );
}
