"use client";

import { ResilientImage } from "@/components/media/ResilientImage";
import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { getProductFallbackIconText, getProductFallbackIconTone } from "@/lib/product-fallback-icon";
import { UserAvatar } from "@/components/UserAvatar";
import { MakerIdentity } from "@/components/identity/MakerIdentity";
import type { PublicPublisherSummary } from "@/lib/public-profiles/publisher-types";
import type { ProductLandingKind } from "@/lib/products/presentation";
import {
  RECOMMENDED_PRODUCT_COUNT,
  selectRecommendedProducts,
  toRecommendedProduct,
  type RecommendedProduct,
  type RecommendedProductCandidate,
  type RecommendedProductParticipant,
} from "@/lib/products/recommended-products";
import { useProductCardAnalytics } from "@/lib/hooks/useProductCardAnalytics";
import {
  AppWindow,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Code2,
  FileText,
  Flame,
  Grid2X2,
  Heart,
  MonitorSmartphone,
  Package,
  PenTool,
  MessageCircle,
  Bot,
  Workflow,
  BrainCircuit,
  Rocket,
  Star,
  ThumbsUp,
} from "lucide-react";

type Product = {
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  categoryIcon: React.ElementType;
  icon: React.ElementType;
  iconSrc?: string;
  iconAlt?: string;
  imageSrc?: string;
  imageAlt?: string;
  productHref: string;
  votes: string;
  comments: number;
  growth: string;
  participants: RecommendedProductParticipant[];
  participantCount: number;
  rank?: number;
  badge?: string;
  badgeTone?: "purple" | "green" | "blue" | "orange";
  isLandingFeatured?: boolean;
  publisher?: PublicPublisherSummary;
  visual: "lesson" | "fitness" | "taskino" | "invoice" | "landing" | "box" | "code";
};

type CardVariant = "compact" | "regular" | "featured";

const SECTION_TITLE_ID = "recommended-products-title";
const SECTION_DESCRIPTION_ID = "recommended-products-description";

type LandingTabKey = "all" | ProductLandingKind;

const tabs: Array<{ key: LandingTabKey; label: string; icon: React.ElementType }> = [
  { key: "all", label: "همه", icon: Grid2X2 },
  { key: "website", label: "وب‌سایت", icon: AppWindow },
  { key: "app", label: "اپلیکیشن", icon: MonitorSmartphone },
  { key: "digital", label: "ابزار دیجیتال", icon: PenTool },
  { key: "automation", label: "اتوماسیون", icon: Workflow },
  { key: "agent", label: "ایجنت", icon: BrainCircuit },
  { key: "bot", label: "بات", icon: Bot },
];

const products: Record<string, Product> = {
  lesson: {
    slug: "darsyar",
    title: "درس‌یار",
    subtitle: "یادگیری آنلاین با مسیرهای هوشمند و تحلیل پیشرفت",
    category: "آموزش",
    categoryIcon: BookOpen,
    icon: BookOpen,
    iconSrc: "/products/icons/darsyar-icon.webp",
    iconAlt: "آیکون درس‌یار",
    imageSrc: "/products/covers/darsyar-cover.webp",
    imageAlt: "تصویر محصول درس‌یار؛ پلتفرم آموزش آنلاین و تحلیل پیشرفت",
    productHref: "/products/darsyar",
    votes: "1,980",
    comments: 112,
    growth: "+24%",
    participants: [],
    participantCount: 0,
    badge: "محبوب",
    badgeTone: "purple",
    visual: "lesson",
  },
  fitness: {
    slug: "fittop",
    title: "فیت‌توپ",
    subtitle: "مربی هوشمند تغذیه و تمرین شخصی‌سازی شده",
    category: "سلامت و تناسب اندام",
    categoryIcon: Heart,
    icon: Heart,
    iconSrc: "/products/icons/fittop-icon.webp",
    iconAlt: "آیکون فیت‌توپ",
    imageSrc: "/products/covers/fittop-cover.webp",
    imageAlt: "تصویر محصول فیت‌توپ؛ مربی هوشمند تغذیه و تمرین",
    productHref: "/products/fittop",
    votes: "1,620",
    comments: 68,
    growth: "+12%",
    participants: [],
    participantCount: 0,
    badge: "جدید",
    badgeTone: "green",
    visual: "fitness",
  },
  taskino: {
    slug: "taskino",
    title: "تسکینو",
    subtitle: "مدیریت هوشمند کارها و پروژه‌ها برای تیم‌های سریع",
    category: "مدیریت پروژه",
    categoryIcon: CheckCircle2,
    icon: CheckCircle2,
    iconSrc: "/products/icons/taskino-icon.webp",
    iconAlt: "آیکون تسکینو",
    imageSrc: "/products/covers/taskino-cover.webp",
    imageAlt: "تصویر محصول تسکینو؛ ابزار مدیریت کارها و پروژه‌ها",
    productHref: "/products/taskino",
    votes: "2,450",
    comments: 124,
    growth: "+18%",
    participants: [],
    participantCount: 0,
    badge: "ترند",
    badgeTone: "purple",
    visual: "taskino",
  },
  factorino: {
    slug: "factorino",
    title: "فاکتورینو",
    subtitle: "مدیریت فاکتور، پرداخت و گزارش‌های مالی برای تیم‌ها",
    category: "ابزار",
    categoryIcon: FileText,
    icon: FileText,
    iconSrc: "/products/icons/factorino-icon.webp",
    iconAlt: "آیکون فاکتورینو",
    imageSrc: "/products/covers/factorino-cover.webp",
    imageAlt: "تصویر محصول فاکتورینو؛ مدیریت فاکتور و گزارش‌های مالی",
    productHref: "/products/factorino",
    votes: "1,420",
    comments: 81,
    growth: "+13%",
    participants: [],
    participantCount: 0,
    badge: "کاربردی",
    badgeTone: "blue",
    visual: "invoice",
  },
  landino: {
    slug: "landino",
    title: "لندینو",
    subtitle: "ساخت لندینگ پیج سریع با قالب‌های آماده و حرفه‌ای",
    category: "وبسایت",
    categoryIcon: Rocket,
    icon: Rocket,
    iconSrc: "/products/icons/landino-icon.webp",
    iconAlt: "آیکون لندینو",
    imageSrc: "/products/covers/landino-cover.webp",
    imageAlt: "تصویر محصول لندینو؛ ساخت سریع لندینگ پیج",
    productHref: "/products/landino",
    votes: "1,760",
    comments: 96,
    growth: "+19%",
    participants: [],
    participantCount: 0,
    badge: "ترند",
    badgeTone: "purple",
    visual: "landing",
  },
  smartbox: {
    slug: "smartbox",
    title: "اسمارت‌باکس",
    subtitle: "جعبه هوشمند برای نگهداری و مدیریت وسایل روزمره",
    category: "محصول فیزیکی",
    categoryIcon: Package,
    icon: Package,
    iconSrc: "/products/icons/smartbox-icon.webp",
    iconAlt: "آیکون اسمارت‌باکس",
    imageSrc: "/products/covers/smartbox-cover.webp",
    imageAlt: "تصویر محصول اسمارت‌باکس؛ جعبه هوشمند برای نگهداری وسایل",
    productHref: "/products/smartbox",
    votes: "1,120",
    comments: 53,
    growth: "+10%",
    participants: [],
    participantCount: 0,
    badge: "پرفروش",
    badgeTone: "orange",
    visual: "box",
  },
  codesnap: {
    slug: "codesnap",
    title: "کداسنپ",
    subtitle: "با سرعت و سادگی API تست و مستندسازی کن",
    category: "ابزار توسعه",
    categoryIcon: Code2,
    icon: Code2,
    iconSrc: "/products/icons/codesnap-icon.webp",
    iconAlt: "آیکون کداسنپ",
    imageSrc: "/products/covers/codesnap-cover.webp",
    imageAlt: "تصویر محصول کداسنپ؛ تست و مستندسازی API",
    productHref: "/products/codesnap",
    votes: "1,340",
    comments: 74,
    growth: "+15%",
    participants: [],
    participantCount: 0,
    badge: "در حال رشد",
    badgeTone: "blue",
    visual: "code",
  },
};

function cn(...classes: Array<string | false | undefined>) {
  return classes.filter(Boolean).join(" ");
}


function ProductFallbackIcon({ product, className, size }: { product: Product; className?: string; size: number }) {
  const tone = getProductFallbackIconTone(product.slug || product.title);
  const label = getProductFallbackIconText(product.title);
  return (
    <span
      className={cn("relative flex items-center justify-center overflow-hidden font-black text-white", tone.root, tone.shadow, tone.ring, className)}
      style={{ fontSize: size * 0.34 }}
      aria-label={`آیکون پیش‌فرض ${product.title}`}
      title="آیکون پیش‌فرض محصول"
    >
      <span className={cn("pointer-events-none absolute inset-0", tone.overlay)} />
      <span className="relative z-10 drop-shadow-sm">{label}</span>
    </span>
  );
}

function ProductIcon({ product, className, size = 40, fit = "cover" }: {
  product: Product;
  className?: string;
  size?: number;
  fit?: "cover" | "contain";
}) {
  if (product.iconSrc) {
    return (
      <ResilientImage
        src={product.iconSrc}
        alt={product.iconAlt ?? `آیکون ${product.title}`}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className={cn(fit === "contain" ? "object-contain" : "object-cover", className)}
        fallback={<ProductFallbackIcon product={product} className={className} size={size} />}
      />
    );
  }
  return <ProductFallbackIcon product={product} className={className} size={size} />;
}



function ProductVisual({ imageSrc, imageAlt, title }: { type: Product["visual"]; imageSrc?: string; imageAlt?: string; title: string }) {
  if (imageSrc) {
    return (
      <div className="relative h-full overflow-hidden rounded-[24px] bg-slate-100">
        <ResilientImage
          src={imageSrc}
          alt={imageAlt ?? `تصویر محصول ${title}`}
          optimizeManagedMedia
          sizes="(max-width: 640px) calc(100vw - 40px), (max-width: 1024px) 50vw, 33vw"
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center"
          fallback={<div className="flex h-full items-center justify-center text-xs font-black text-slate-400">نمایش تصویر ممکن نشد</div>}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/18 via-transparent to-transparent" />
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-2 overflow-hidden rounded-[24px] bg-gradient-to-br from-violet-100 via-white to-slate-100 px-5 text-center text-violet-700">
      <span className="grid h-16 w-16 place-items-center rounded-3xl bg-white/85 shadow-sm ring-1 ring-violet-100">
        <Package className="h-8 w-8" />
      </span>
      <span className="text-xs font-black text-slate-500">بدون تصویر</span>
    </div>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
  positive = false,
}: {
  label: string;
  value: string;
  icon?: React.ElementType;
  positive?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center justify-center border-l border-slate-100 px-1 last:border-l-0 sm:px-2">
      <div className={cn("flex items-center gap-1 text-[13px] font-black sm:text-sm", positive ? "text-emerald-600" : "text-slate-950")}>
        {value}
        {positive && <ArrowUpRight className="h-4 w-4" />}
        {Icon && <Icon className="h-4 w-4 text-violet-500" />}
      </div>
      <span className="mt-1 text-[9px] font-bold text-slate-500 sm:text-[10px]">{label}</span>
    </div>
  );
}

function ParticipantStack({ participants, total }: { participants: RecommendedProductParticipant[]; total: number }) {
  const visible = participants.slice(0, 3);
  if (!visible.length) return null;

  const overflow = Math.max(0, total - visible.length);

  return (
    <div className="flex -space-x-2 space-x-reverse" aria-label="کاربرانی که از این محصول حمایت یا گفت‌وگو ثبت کرده‌اند">
      {visible.map((participant, index) => (
        <UserAvatar
          key={`${participant.name}-${participant.avatar ?? index}`}
          name={participant.name}
          avatar={participant.avatar || undefined}
          className="h-8 w-8 rounded-full border-2 border-white text-[10px] shadow-sm ring-1 ring-slate-100"
          imgClassName="h-full w-full object-cover"
        />
      ))}
      {overflow > 0 ? (
        <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-slate-100 text-[10px] font-black text-slate-500 shadow-sm ring-1 ring-slate-100">
          +{overflow.toLocaleString("fa-IR")}
        </span>
      ) : null}
    </div>
  );
}

function ProductCard({ product, variant = "regular" }: { product: Product; variant?: CardVariant }) {
  const { setAnalyticsNode, trackClick } = useProductCardAnalytics({
    productSlug: product.slug,
    placement: "home",
    placementId: "home-recommended-products",
  });
  const handleProductNavigation = (event: React.SyntheticEvent<HTMLElement>) => {
    const target = event.target;
    if (target instanceof Element && target.closest("a[href]")) trackClick();
  };
  const CategoryIcon = product.categoryIcon;
  const isFeatured = variant === "featured";
  const isCompact = variant === "compact";

  if (isFeatured) {
    return (
      <article
        ref={setAnalyticsNode}
        onClickCapture={handleProductNavigation}
        onAuxClickCapture={handleProductNavigation}
        data-product-placement="home"
        data-product-placement-id="home-recommended-products"
        dir="rtl"
        itemScope
        itemType="https://schema.org/Thing"
        aria-labelledby={`${product.slug}-title`}
        aria-describedby={`${product.slug}-description`}
        className="group relative flex h-full flex-col overflow-hidden rounded-[24px] border border-amber-300 bg-white p-3 shadow-[0_18px_50px_rgba(124,58,237,0.14)] transition-all duration-500 ease-out xl:hover:-translate-y-1 xl:hover:shadow-[0_28px_70px_rgba(124,58,237,0.20)] sm:rounded-[30px] sm:p-4"
      >
        <meta itemProp="name" content={product.title} />
        <meta itemProp="description" content={product.subtitle} />
        <meta itemProp="disambiguatingDescription" content={product.category} />
        <meta itemProp="url" content={product.productHref} />
        {product.imageSrc ? <meta itemProp="image" content={product.imageSrc} /> : null}
        <Link href={product.productHref} aria-label={`مشاهده محصول ${product.title}`} className="relative block h-[152px] overflow-visible rounded-[22px] transition-transform duration-500 group-hover:scale-[1.01] sm:h-[168px] sm:rounded-[28px] xl:h-[184px]">
          <ProductVisual type={product.visual} imageSrc={product.imageSrc} imageAlt={product.imageAlt} title={product.title} />

          <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-violet-600 px-3 py-1.5 text-[11px] font-black text-white shadow-lg shadow-violet-500/25 sm:left-5 sm:top-5 sm:gap-2 sm:px-4 sm:py-2 sm:text-xs">
            <Flame className="h-4 w-4" />
            ترند
          </div>

          <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-yellow-400 px-3 py-1.5 text-[11px] font-black text-slate-950 shadow-lg shadow-yellow-400/25 sm:right-5 sm:top-5 sm:gap-2 sm:px-4 sm:py-2 sm:text-xs">
            <Star className="h-4 w-4 fill-current" />
            {product.badge === "منتخب امروز" ? "منتخب امروز" : "برگزیده"}
          </div>

          <div className="absolute -bottom-7 right-5 flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[20px] border border-slate-200/90 bg-white p-1.5 shadow-[0_10px_26px_rgba(15,23,42,0.14)] ring-[4px] ring-white sm:-bottom-8 sm:right-6 sm:h-16 sm:w-16 sm:rounded-[22px] sm:p-2">
            <ProductIcon product={product} size={72} fit="contain" className="h-full w-full rounded-[12px]" />
          </div>
        </Link>

        <div className="flex flex-1 flex-col pt-12 text-right sm:pt-14">
          <div>
            <h3 id={`${product.slug}-title`} itemProp="name" data-tooltip={product.title} className="text-xl font-black text-slate-950 sm:text-2xl"><Link href={product.productHref} className="transition-colors hover:text-violet-700">{product.title}</Link></h3>
            <p id={`${product.slug}-description`} itemProp="description" data-tooltip={product.subtitle} className="mt-2 text-xs font-semibold leading-6 text-slate-500 sm:mt-3 sm:text-sm sm:leading-7">{product.subtitle}</p>
            <MakerIdentity identity={product.publisher} compact className="mt-3" />
          </div>

          <div className="mt-auto pt-5 sm:pt-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <ParticipantStack participants={product.participants} total={product.participantCount} />

              <div className="grid w-full flex-1 grid-cols-3 gap-0">
                <Metric label="شاخص رشد" value={product.growth} positive />
                <Metric label="نظر" value={String(product.comments)} icon={MessageCircle} />
                <Metric label="حمایت" value={product.votes} icon={ThumbsUp} />
              </div>
            </div>

            <Link href={product.productHref} aria-label={`مشاهده محصول ${product.title}`} title={`مشاهده محصول ${product.title}`} itemProp="url" className="group/cta mt-5 flex h-12 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 text-sm font-black text-white shadow-lg shadow-violet-600/25 ring-1 ring-white/15 transition-[box-shadow,transform] duration-300 ease-out hover:shadow-xl hover:shadow-violet-600/35 active:scale-[0.98]">
              <span className="relative">مشاهده محصول</span>
              <ChevronLeft className="h-5 w-5 transform-gpu will-change-transform transition-transform duration-300 ease-out group-hover/cta:-translate-x-1.5" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      ref={setAnalyticsNode}
      onClickCapture={handleProductNavigation}
      onAuxClickCapture={handleProductNavigation}
      data-product-placement="home"
      data-product-placement-id="home-recommended-products"
      dir="rtl"
      itemScope
      itemType="https://schema.org/Thing"
      aria-labelledby={`${product.slug}-title`}
      aria-describedby={`${product.slug}-description`}
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-[22px] bg-white shadow-[0_14px_40px_rgba(15,23,42,0.055)] ring-1 ring-slate-100 transition-all duration-500 ease-out xl:hover:-translate-y-1 xl:hover:shadow-[0_24px_60px_rgba(124,58,237,0.16)] xl:hover:ring-violet-200 sm:rounded-[26px]",
        isCompact ? "p-3 sm:p-4" : "p-3 sm:p-4",
        product.isLandingFeatured && "ring-amber-200"
      )}
    >
      <meta itemProp="name" content={product.title} />
      <meta itemProp="description" content={product.subtitle} />
      <meta itemProp="disambiguatingDescription" content={product.category} />
      <meta itemProp="url" content={product.productHref} />
      {product.imageSrc ? <meta itemProp="image" content={product.imageSrc} /> : null}
      <Link href={product.productHref} aria-label={`مشاهده محصول ${product.title}`} className={cn("relative block overflow-hidden rounded-[22px] transition-transform duration-500 group-hover:scale-[1.02]", isCompact ? "h-36 sm:h-40 lg:h-36 xl:h-44" : "h-32 sm:h-36 xl:h-40")}>
        <ProductVisual type={product.visual} imageSrc={product.imageSrc} imageAlt={product.imageAlt} title={product.title} />
        {(product.badge || product.isLandingFeatured) && (
          <span
            className={cn(
              "absolute left-3 top-3 rounded-full px-3 py-1.5 text-[10px] font-black",
              product.isLandingFeatured && !product.badge && "bg-amber-50 text-amber-700",
              product.badgeTone === "green" && "bg-emerald-50 text-emerald-600",
              product.badgeTone === "orange" && "bg-orange-50 text-orange-600",
              product.badgeTone === "blue" && "bg-sky-50 text-blue-600",
              product.badgeTone === "purple" && "bg-white text-violet-600"
            )}
          >
            {product.badge || "ویژه"}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col px-1 pb-1 pt-3 text-center sm:px-2 sm:pt-4">
        <div>
          <div className="mx-auto inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-slate-50 px-3 py-1.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-100">
            {product.category}
            <CategoryIcon className="h-3.5 w-3.5 text-violet-500" />
          </div>

          <div className={cn("flex min-w-0 items-center justify-center gap-3", isCompact ? "mt-4" : "mt-4")}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[16px] border border-slate-200/90 bg-white p-1 shadow-[0_6px_18px_rgba(15,23,42,0.08)] transition-[transform,border-color,box-shadow] duration-300 group-hover:scale-105 group-hover:border-violet-200 group-hover:shadow-[0_10px_24px_rgba(109,40,217,0.13)]">
              <ProductIcon product={product} size={46} fit="contain" className="h-full w-full rounded-[11px]" />
            </span>
            <h3 id={`${product.slug}-title`} itemProp="name" data-tooltip={product.title} className={cn("font-black text-slate-950", isCompact ? "text-base sm:text-[18px]" : "text-base sm:text-lg")}><Link href={product.productHref} className="transition-colors hover:text-violet-700">{product.title}</Link></h3>
          </div>

          <p
            id={`${product.slug}-description`}
            itemProp="description"
            data-tooltip={product.subtitle}
            className={cn(
              "mx-auto font-semibold leading-7 text-slate-500",
              isCompact ? "mt-2 min-h-[50px] max-w-[260px] text-[11px] sm:mt-3 sm:min-h-[56px] sm:text-[12px] lg:min-h-[50px] xl:min-h-[56px]" : "mt-2 min-h-[46px] max-w-[230px] text-[11px] sm:mt-3 sm:min-h-[52px] sm:text-xs"
            )}
          >
            {product.subtitle}
          </p>
          <MakerIdentity identity={product.publisher} compact className="mt-2 justify-center" />
        </div>

        <div className={cn("mt-auto -mx-2 grid grid-cols-3 gap-0 border-t border-slate-50 px-1 pt-4", isCompact ? "pt-4 xl:pt-5" : "pt-4")}>
          <Metric label="شاخص رشد" value={product.growth} positive />
          <Metric label="نظر" value={String(product.comments)} icon={MessageCircle} />
          <Metric label="حمایت" value={product.votes} icon={ThumbsUp} />
        </div>

        <Link
          href={product.productHref}
          aria-label={`مشاهده محصول ${product.title}`}
          title={`مشاهده محصول ${product.title}`}
          itemProp="url"
          className="group/cta mt-4 flex h-11 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 text-xs font-black text-white shadow-lg shadow-violet-600/25 ring-1 ring-white/15 transition-[box-shadow,transform] duration-300 ease-out active:scale-[0.98] sm:h-12 sm:text-sm lg:hidden"
        >
          <span className="relative">مشاهده محصول</span>
          <ChevronLeft className="relative h-5 w-5 transform-gpu transition-transform duration-300 ease-out group-hover/cta:-translate-x-1.5" />
        </Link>
      </div>

        <Link
          href={product.productHref}
          aria-label={`مشاهده محصول ${product.title}`}
          title={`مشاهده محصول ${product.title}`}
          itemProp="url"
          className="group/cta pointer-events-none absolute bottom-6 left-1/2 z-30 hidden h-12 w-[78%] lg:flex -translate-x-1/2 cursor-pointer items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 px-5 text-sm font-black text-white opacity-0 shadow-lg shadow-violet-600/25 ring-1 ring-white/15 [clip-path:inset(0_50%_0_50%_round_1rem)] will-change-[clip-path,opacity] transition-[clip-path,opacity,box-shadow] duration-300 ease-out group-hover:pointer-events-auto group-hover:opacity-100 group-hover:[clip-path:inset(0_0%_0_0%_round_1rem)] hover:shadow-xl hover:shadow-violet-600/35 active:scale-[0.98]"
        >
          <span className="relative">مشاهده محصول</span>
          <ChevronLeft className="relative h-5 w-5 transform-gpu will-change-transform transition-transform duration-300 ease-out group-hover/cta:-translate-x-1.5" />
        </Link>
    </article>
  );
}


function HoverFullText({
  text,
  className,
}: {
  text: string;
  className?: string;
  tooltipClassName?: string;
}) {
  return <span className={cn("block truncate", className)}>{text}</span>;
}

function LeadersCard({ products }: { products: Product[] }) {
  const items = products.slice(0, 5);
  if (!items.length) return null;

  const medals = [
    "bg-amber-400 text-amber-950",
    "bg-slate-100 text-slate-500",
    "bg-orange-200 text-orange-600",
    "bg-violet-100 text-violet-500",
    "bg-slate-100 text-slate-500",
  ];

  return (
    <aside dir="rtl" aria-labelledby="products-leaders-title" className="rounded-[24px] bg-white p-4 shadow-[0_18px_50px_rgba(15,23,42,0.07)] ring-1 ring-slate-100 sm:rounded-[30px] sm:p-5 lg:sticky lg:top-24">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
        <h2 id="products-leaders-title" className="text-base font-black text-slate-950 sm:text-lg">محصولات برتر</h2>
        <span className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-orange-50 px-3 py-2 text-xs font-black text-orange-500 ring-1 ring-orange-100 transition-all duration-300 hover:-translate-y-0.5 hover:bg-orange-100 hover:shadow-lg hover:shadow-orange-500/10">
          زنده
          <BarChart3 className="h-4 w-4 transition-transform duration-200 group-hover/tab:scale-110" />
        </span>
      </div>

      <div className="space-y-3 sm:space-y-4">
        {items.map((item, index) => (
          <Link
            key={item.slug}
            href={item.productHref}
            dir="ltr"
            className={cn(
              "group/leader relative grid cursor-pointer grid-cols-[minmax(0,1fr)_44px_28px] items-center gap-2 rounded-2xl px-2 py-2.5 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_16px_40px_rgba(124,58,237,0.12)] hover:ring-1 hover:ring-violet-100 sm:grid-cols-[minmax(0,1fr)_48px_30px]",
              index === 0 && "bg-amber-50 ring-1 ring-amber-200 hover:bg-amber-50 hover:ring-amber-300"
            )}
          >
            <div dir="rtl" className="min-w-0 text-right">
              <HoverFullText text={item.title} className="text-sm font-black text-slate-950 sm:text-[15px]" />
              <HoverFullText text={item.category} className="mt-1 text-[10px] font-bold text-slate-500 sm:text-[11px]" />
            </div>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[16px] border border-slate-200/90 bg-white p-1 shadow-[0_6px_18px_rgba(15,23,42,0.08)] transition-[transform,border-color,box-shadow] duration-300 group-hover/leader:scale-105 group-hover/leader:border-violet-200 group-hover/leader:shadow-[0_10px_24px_rgba(109,40,217,0.13)] sm:h-11 sm:w-11 sm:rounded-[18px] sm:p-[5px]">
              <ProductIcon
                product={item}
                size={48}
                fit="contain"
                className="h-full w-full rounded-[11px] transition-transform duration-300 group-hover/leader:scale-[1.04]"
              />
            </div>

            <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black transition-transform duration-300 group-hover/leader:scale-110 sm:h-[30px] sm:w-[30px]", medals[index] ?? medals[4])}>
              {item.rank && item.rank > 0 && item.rank < 999 ? item.rank : index + 1}
            </span>
          </Link>
        ))}
      </div>

      <Link href="/products?sort=popular" aria-label="مشاهده همه محصولات برتر" title="مشاهده همه محصولات برتر" className="group/all mt-6 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-300 text-sm font-black text-violet-700 transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-500 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-500/15 active:scale-[0.98]">
        مشاهده همه برترین‌ها
        <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover/all:-translate-x-1" />
      </Link>
    </aside>
  );
}

function HeaderBlock({
  activeTab,
  onSelect,
  mobileContentBeforeFilters,
}: {
  activeTab: LandingTabKey;
  onSelect: (key: LandingTabKey) => void;
  mobileContentBeforeFilters?: React.ReactNode;
}) {
  return (
    <>
      <header className="text-center">
        <h2 id={SECTION_TITLE_ID} className="inline-flex max-w-full items-center justify-center gap-2 text-center text-[22px] font-black leading-tight text-slate-950 sm:text-2xl md:text-3xl">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-400 shadow-sm ring-1 ring-amber-100 sm:h-10 sm:w-10"><Star className="h-5 w-5 fill-current sm:h-6 sm:w-6" /></span>
          تازه‌های رواج
        </h2>
        <p id={SECTION_DESCRIPTION_ID} className="mx-auto mt-3 max-w-xl text-xs font-semibold leading-6 text-slate-500 sm:text-sm">
          تازه‌ترین محصولات دیجیتال رو در رواج کشف کن.
        </p>
      </header>

      {mobileContentBeforeFilters ? (
        <div className="mt-6 lg:hidden">{mobileContentBeforeFilters}</div>
      ) : null}

      <div className="mx-auto mt-5 max-w-full sm:mt-7">
        <nav aria-label="دسته‌بندی محصولات پیشنهادی" className="mx-auto flex max-w-full flex-nowrap items-center justify-start gap-2 overflow-x-auto overflow-y-hidden scroll-smooth rounded-[26px] px-5 pb-4 pt-3 snap-x snap-mandatory scroll-px-5 [scrollbar-color:#7c3aed_#ede9fe] [scrollbar-width:thin] sm:flex-wrap sm:justify-center sm:gap-3 sm:overflow-visible sm:rounded-none sm:px-0 sm:py-0 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-violet-100/90 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-violet-600 [&::-webkit-scrollbar-thumb:hover]:bg-violet-700">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onSelect(tab.key)}
                aria-pressed={isActive}
                className={cn(
                  "group/tab flex h-10 shrink-0 snap-start cursor-pointer items-center gap-2 rounded-2xl px-4 text-xs font-black shadow-sm ring-1 transition-all duration-300 hover:shadow-lg active:scale-[0.97] sm:h-11 sm:px-5 sm:hover:-translate-y-0.5",
                  isActive
                    ? "bg-gradient-to-l from-violet-700 to-violet-500 text-white shadow-violet-500/25 ring-violet-500"
                    : "bg-white text-slate-500 ring-slate-100 hover:text-violet-700"
                )}
              >
                {tab.label}
                <Icon className="h-4 w-4 transform-gpu will-change-transform transition-transform duration-200 ease-out group-hover/tab:scale-110 group-active/tab:scale-95 sm:group-hover/tab:-translate-y-0.5" />
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
}

const SLOT_ORDER = ["taskino", "fitness", "lesson", "codesnap", "smartbox", "landino", "factorino"] as const;
const VISUAL_ORDER: Product["visual"][] = ["taskino", "fitness", "lesson", "code", "box", "landing", "invoice"];
const TAB_ICON: Record<ProductLandingKind, React.ElementType> = {
  website: AppWindow,
  app: MonitorSmartphone,
  digital: PenTool,
  automation: Workflow,
  agent: BrainCircuit,
  bot: Bot,
};

function compactCount(value?: number) {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "0";
  return n.toLocaleString("fa-IR");
}

function tabForRealProduct(product: Pick<RecommendedProduct, "primaryKind" | "kind">): ProductLandingKind {
  if (product.primaryKind) return product.primaryKind;
  if (product.kind === "app") return "app";
  if (product.kind === "website") return "website";
  return "digital";
}

function normalizedLabel(value: string) {
  return value.replace(/[ي]/g, "ی").replace(/[ك]/g, "ک").replace(/‌/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}

function landingBadgeFromProduct(real: RecommendedProduct): { badge?: string; badgeTone?: Product["badgeTone"]; isLandingFeatured: boolean } {
  const labels = [...(real.tags ?? []), ...(real.badges ?? [])].map(normalizedLabel);
  const hasTrend = labels.some((item) => ["ترند", "trend"].includes(item));
  const hasSelected = labels.some((item) => ["منتخب امروز", "selected today", "selected_today"].includes(item));
  if (hasTrend) return { badge: "ترند", badgeTone: "purple", isLandingFeatured: true };
  if (hasSelected) return { badge: "منتخب امروز", badgeTone: "orange", isLandingFeatured: true };
  return { isLandingFeatured: Boolean(real.isLandingFeatured) };
}

function mergeRealProduct(slot: Product, real: RecommendedProduct, index: number): Product {
  const tab = tabForRealProduct(real);
  const Icon = TAB_ICON[tab];
  const supportCount = Number(real.supportCount ?? 0);
  const discussionCount = Number(real.discussionCount ?? 0);
  const rawGrowthIndex = Number(real.growthPercent);
  const growthIndex = Number.isFinite(rawGrowthIndex)
    ? Math.max(0, Math.min(100, Math.round(rawGrowthIndex)))
    : 0;
  const growth = growthIndex > 0 ? `${growthIndex.toLocaleString("fa-IR")}٪` : "—";
  const landingBadge = landingBadgeFromProduct(real);

  return {
    ...slot,
    slug: real.slug,
    title: real.name,
    subtitle: real.subtitle,
    category: real.category || tabs.find((item) => item.key === tab)?.label || "محصول دیجیتال",
    categoryIcon: Icon,
    icon: Icon,
    iconSrc: real.icon || undefined,
    iconAlt: real.icon ? `آیکون ${real.name}` : undefined,
    imageSrc: real.cover || undefined,
    imageAlt: real.name,
    productHref: `/products/${encodeURIComponent(real.slug)}`,
    votes: compactCount(supportCount),
    comments: Number.isFinite(discussionCount) ? discussionCount : 0,
    growth,
    participants: real.participants ?? [],
    participantCount: Number(real.participantCount ?? real.participants?.length ?? 0),
    rank: real.rank,
    badge: landingBadge.badge,
    badgeTone: landingBadge.badgeTone,
    isLandingFeatured: landingBadge.isLandingFeatured,
    publisher: real.publisher,
    visual: VISUAL_ORDER[index % VISUAL_ORDER.length],
  };
}

export default function RecommendedProductsSection({
  initialProducts,
  initialTopProducts = null,
}: {
  initialProducts: RecommendedProduct[] | null;
  initialTopProducts?: RecommendedProduct[] | null;
}) {
  const [activeTab, setActiveTab] = useState<LandingTabKey>("all");
  const [realProducts, setRealProducts] = useState<RecommendedProduct[] | null>(initialProducts);
  const [realTopProducts, setRealTopProducts] = useState<RecommendedProduct[] | null>(initialTopProducts);
  const [initialError, setInitialError] = useState(initialProducts === null);
  const [tabResult, setTabResult] = useState<{ key: string; products: RecommendedProduct[]; error: boolean } | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const activeRequestKey = `${activeTab}:${retryKey}`;
  const tabLoading = activeTab !== "all" && tabResult?.key !== activeRequestKey;
  const tabError = activeTab !== "all" && tabResult?.key === activeRequestKey && tabResult.error;
  const selectedProducts = tabResult?.key === activeRequestKey ? tabResult.products : [];

  async function retryInitialProducts() {
    setInitialError(false);
    const [newestResult, topResult] = await Promise.allSettled([
      fetch("/api/products?pageSize=24&sort=newest&includeTotal=false", { cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) throw new Error("products unavailable");
          const data = await response.json();
          if (!Array.isArray(data.products)) throw new Error("invalid product list");
          return selectRecommendedProducts(data.products as RecommendedProductCandidate[]);
        }),
      fetch("/api/products?page=1&pageSize=5&sort=popular&includeTotal=false", {
        cache: "no-store",
        referrerPolicy: "no-referrer",
      })
        .then(async (response) => {
          if (!response.ok) throw new Error("top products unavailable");
          const data = await response.json();
          if (!Array.isArray(data.products)) throw new Error("invalid top product list");
          return (data.products as RecommendedProductCandidate[]).slice(0, 5).map(toRecommendedProduct);
        }),
    ]);

    if (newestResult.status === "fulfilled") {
      setRealProducts(newestResult.value);
    } else {
      setInitialError(true);
    }
    if (topResult.status === "fulfilled") {
      setRealTopProducts(topResult.value);
    }
  }

  useEffect(() => {
    if (activeTab === "all") return;
    const controller = new AbortController();
    const requestKey = `${activeTab}:${retryKey}`;
    fetch(`/api/products?primaryKind=${encodeURIComponent(activeTab)}&pageSize=24&sort=newest&includeTotal=false`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((response) => {
        if (!response.ok) throw new Error("products unavailable");
        return response.json();
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        const products = Array.isArray(data.products)
          ? (data.products as RecommendedProductCandidate[]).slice(0, RECOMMENDED_PRODUCT_COUNT).map(toRecommendedProduct)
          : [];
        setTabResult({ key: requestKey, products, error: false });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setTabResult({ key: requestKey, products: [], error: true });
      });
    return () => controller.abort();
  }, [activeTab, retryKey]);

  const displayProducts = useMemo(
    () => (realProducts ?? []).map((real, i) => mergeRealProduct(products[SLOT_ORDER[i % SLOT_ORDER.length]], real, i)),
    [realProducts],
  );

  const leaderProducts = useMemo(() => {
    const mapped = (realTopProducts ?? []).map((real, i) =>
      mergeRealProduct(products[SLOT_ORDER[i % SLOT_ORDER.length]], real, i),
    );
    const sorted = [...mapped]
      .sort((a, b) => {
        const rankA = a.rank && a.rank > 0 && a.rank < 999 ? a.rank : 999;
        const rankB = b.rank && b.rank > 0 && b.rank < 999 ? b.rank : 999;
        return rankA - rankB;
      })
      .slice(0, 5);
    const hasContiguousRanks = sorted.every((item, index) => item.rank === index + 1);
    return hasContiguousRanks ? sorted : sorted.map((item, index) => ({ ...item, rank: index + 1 }));
  }, [realTopProducts]);

  const filtered = useMemo(
    () => selectedProducts.map((real, i) => mergeRealProduct(products[SLOT_ORDER[i % SLOT_ORDER.length]], real, i)),
    [selectedProducts],
  );

  if (!displayProducts.length && !leaderProducts.length) {
    return (
      <section id="recommended-products" aria-labelledby={SECTION_TITLE_ID} className="mx-auto flex min-h-56 max-w-5xl flex-col items-center justify-center gap-4 px-4 py-8 text-center">
        <h2 id={SECTION_TITLE_ID} className="text-xl font-black text-slate-950">محصولات پیشنهادی</h2>
        <p role="status" className="text-sm text-slate-600">
          {initialError ? "دریافت محصولات انجام نشد." : realProducts === null ? "در حال دریافت محصولات…" : "فعلاً محصول پیشنهادی برای نمایش وجود ندارد."}
        </p>
        {initialError && (
          <button type="button" onClick={retryInitialProducts} className="rounded-full bg-violet-700 px-5 py-2 text-sm font-bold text-white">تلاش دوباره</button>
        )}
        <Link href="/products" className="text-sm font-bold text-violet-700">مشاهده همه محصولات</Link>
      </section>
    );
  }

  return (
    <section id="recommended-products" dir="rtl" aria-labelledby={SECTION_TITLE_ID} aria-describedby={SECTION_DESCRIPTION_ID} className="bg-transparent px-3 py-6 text-slate-900 sm:px-5 sm:py-8 lg:px-6 2xl:px-8">
      <div className="mx-auto w-full max-w-[1720px]">
        <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start 2xl:grid-cols-[340px_minmax(0,1fr)]">
          <div className="hidden h-fit lg:sticky lg:top-24 lg:block lg:self-start">
            <LeadersCard products={leaderProducts} />
          </div>

          <div>
            <HeaderBlock
              activeTab={activeTab}
              onSelect={setActiveTab}
              mobileContentBeforeFilters={<LeadersCard products={leaderProducts} />}
            />

            {activeTab === "all" ? (
              <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 sm:grid-cols-2 lg:auto-rows-fr xl:grid-cols-3 2xl:gap-5">
                {displayProducts.map((product) => (
                  <ProductCard key={product.slug} product={product} variant="regular" />
                ))}
              </div>
            ) : tabLoading ? (
              <div role="status" aria-live="polite" className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className="h-72 animate-pulse rounded-[24px] border border-violet-100 bg-violet-50/80" />
                ))}
                <span className="sr-only">در حال دریافت محصولات دسته انتخاب‌شده</span>
              </div>
            ) : tabError ? (
              <div className="mt-8 rounded-[24px] border border-dashed border-violet-200 bg-white px-6 py-12 text-center">
                <p className="text-sm font-bold text-slate-600">دریافت محصولات این دسته ممکن نشد.</p>
                <button type="button" onClick={() => setRetryKey((value) => value + 1)} className="mt-4 inline-flex h-10 cursor-pointer items-center justify-center rounded-2xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800">
                  تلاش دوباره
                </button>
              </div>
            ) : filtered.length > 0 ? (
              <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 sm:grid-cols-2 lg:auto-rows-fr xl:grid-cols-3 2xl:gap-5">
                {filtered.map((p) => (
                  <ProductCard key={p.slug} product={p} variant="regular" />
                ))}
              </div>
            ) : (
              <div className="mt-8 rounded-[24px] border border-dashed border-violet-200 bg-white px-6 py-12 text-center">
                <p className="text-sm font-black text-slate-500">فعلاً محصولی در دستهٔ «{tabs.find((tab) => tab.key === activeTab)?.label}» منتشر نشده است.</p>
                <button type="button" onClick={() => setActiveTab("all")} className="mt-4 inline-flex h-10 items-center justify-center rounded-2xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800">
                  دیدن همه
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
