"use client";
import { StableActionLabel } from "@/components/ui/StableActionLabel";

// Version: tablet 2x2 gift offers + cleaned gift header + mobile-centered final CTA.
// Fixes: gift offer preview shows 2 columns x 2 rows on tablet and 1024px, while desktop can show 4 in one row.
// Place media files in: public/images/hamrahi/order
// The intro section remains universal for physical, digital, service, and non-physical products.

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { HamrahiSummary } from "@/lib/ravaj-hamrahi";
import { useEntityInteraction } from "@/lib/hooks/useEntityInteraction";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { readDiscussionDeepLinkId } from "@/lib/discussion-deep-link";
import { CampaignOverview } from "@/components/hamrahi/CampaignOverview";
import { ResilientImage } from "@/components/media/ResilientImage";
import { ImageLightbox } from "@/components/media/ImageLightbox";
import { EntityBreadcrumb } from "@/components/shared/EntityBreadcrumb";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { CampaignDiscussions, QuestionsSection, RoadmapSection, UpdatesSection } from "@/components/hamrahi/CampaignCommunitySections";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Crown,
  Gift,
  Heart,
  Image as ImageIcon,
  Info,
  Loader2,
  MessageCircle,
  PackageCheck,
  Play,
  Rocket,
  ShieldCheck,
  Share2,
  Star,
  Target,
  TrendingUp,
  Upload,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function toPersianDigits(value: number | string) {
  return String(value).replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

type Tone = "violet" | "emerald" | "orange" | "sky" | "rose" | "slate" | "amber";

type SupportPackage = {
  id: string;
  title: string;
  price: string;
  badge?: string;
  icon: LucideIcon;
  tone: Tone;
  category: "starter" | "popular" | "vip";
  shortDescription: string;
  delivery: string;
  perks: string[];
  limit?: number;
  remaining?: number;
  soldOut?: boolean;
  perUserLimit?: number;
  shippingCost?: number;
  pickupInstructions?: string;
  requiresShipping?: boolean;
};

type CampaignSupporterEntry = { name: string; initial: string; amount: number | null; timeAgo: string };
type CampaignSupportersData = { recent: CampaignSupporterEntry[]; count: number; collected: number; nextCursor?: string | null };

export type HamrahiMediaItem = {
  id: string;
  type: "image" | "video";
  /**
   * مسیر فایل داخل public نکست‌جی‌اس.
   * اگر فایل‌ها را اینجا می‌گذاری:
   * C:\Users\Rohia\Desktop\Rawag\rawag\public\images\hamrahi\order
   * مسیر قابل استفاده در کد باید این باشد:
   * /images/hamrahi/order/filename.ext
   */
  src: string;
  /** برای ویدیو: یکی از PNGها را به عنوان poster بده */
  poster?: string;
  title: string;
  alt: string;
  duration?: string;
};

function mediaItemsFromCampaign(item: HamrahiSummary): HamrahiMediaItem[] {
  const rawGallery = Array.isArray(item.gallery) ? item.gallery : [];
  const gallery = rawGallery
    .map((media, index): HamrahiMediaItem | null => {
      const type = media?.type === "video" ? "video" : "image";
      const src = String(media?.src ?? "").trim();
      if (!src) return null;
      const title = String(media?.title ?? "").trim() || (type === "video" ? "ویدیو معرفی" : `تصویر ${index + 1}`);
      return {
        id: String(media?.id ?? "").trim() || `${type}-${index + 1}`,
        type,
        src,
        poster: String(media?.poster ?? "").trim() || undefined,
        title,
        alt: String(media?.alt ?? "").trim() || title,
        duration: String(media?.duration ?? "").trim() || undefined,
      };
    })
    .filter((media): media is HamrahiMediaItem => media !== null);

  if (item.image?.trim() && !gallery.some((media) => media.src === item.image)) {
    gallery.unshift({ id: "cover", type: "image", src: item.image, title: "تصویر کاور", alt: item.title });
  }

  if (item.videoUrl?.trim() && !gallery.some((media) => media.src === item.videoUrl)) {
    gallery.push({ id: "intro-video", type: "video", src: item.videoUrl, poster: item.videoPosterUrl || item.image, title: "ویدیو معرفی", alt: item.title });
  }

  return gallery;
}

function supportPackagesFromCampaign(item?: HamrahiSummary | null): SupportPackage[] {
  const custom = item?.supportPackages ?? [];
  const icons = [Gift, Heart, Crown, Rocket, PackageCheck, Star];
  const tones: Tone[] = ["violet", "emerald", "orange", "sky", "amber", "rose"];
  const mapped = custom.map((pkg, index) => ({
    id: String(pkg.id || `reward-${index + 1}`),
    title: pkg.title || `هدیه ${index + 1}`,
    price: pkg.price || "۰ تومان",
    badge: index === 0 ? "پیشنهادی" : undefined,
    icon: icons[index % icons.length],
    tone: tones[index % tones.length],
    category: pkg.category ?? (index === 0 ? "starter" : index === 1 ? "popular" : "vip"),
    shortDescription: pkg.description || "هدیه‌ای که سازنده برای همراهان این پروژه تعریف کرده است.",
    delivery: pkg.delivery || item?.gift || "زمان تحویل توسط سازنده اعلام می‌شود",
    perks: [
      ...(pkg.perks?.length ? pkg.perks : [pkg.description || item?.gift || "دریافت گزارش‌های مسیر ساخت"]),
      ...(pkg.kind === "physical" && pkg.requiresShipping
        ? [pkg.shippingCost ? `هزینه ارسال: ${pkg.shippingCost.toLocaleString("fa-IR")} تومان` : "ارسال پستی رایگان"]
        : pkg.kind === "physical" && pkg.pickupInstructions ? [`تحویل حضوری: ${pkg.pickupInstructions}`] : []),
      ...(pkg.perUserLimit ? [`حداکثر ${pkg.perUserLimit.toLocaleString("fa-IR")} سفارش برای هر کاربر`] : []),
    ],
    limit: pkg.limit,
    remaining: pkg.remaining,
    soldOut: pkg.soldOut,
    perUserLimit: pkg.perUserLimit,
    shippingCost: pkg.shippingCost,
    pickupInstructions: pkg.pickupInstructions,
    requiresShipping: pkg.requiresShipping,
  })) satisfies SupportPackage[];

  const minimum = item?.minPledge ?? 0;
  if (minimum <= 0) return mapped;
  const basePackage: SupportPackage = {
    id: "open-support",
    title: "حمایت بدون هدیه",
    price: `${minimum.toLocaleString("fa-IR")} تومان`,
    icon: Heart,
    tone: "violet",
    category: "starter",
    shortDescription: "حمایت آزاد از پروژه بدون دریافت هدیه یا مزیت اختصاصی",
    delivery: "بدون هدیه اختصاصی",
    perks: ["حمایت مستقیم از مسیر ساخت"],
  };
  return [basePackage, ...mapped];
}

const toneClasses: Record<Tone, { text: string; border: string; soft: string; icon: string; rgb: string }> = {
  violet: {
    text: "text-violet-700",
    border: "border-violet-200",
    soft: "bg-violet-50",
    icon: "bg-violet-100 text-violet-700",
    rgb: "109,40,217",
  },
  emerald: {
    text: "text-emerald-700",
    border: "border-emerald-200",
    soft: "bg-emerald-50",
    icon: "bg-emerald-100 text-emerald-700",
    rgb: "5,150,105",
  },
  orange: {
    text: "text-orange-700",
    border: "border-orange-200",
    soft: "bg-orange-50",
    icon: "bg-orange-100 text-orange-700",
    rgb: "234,88,12",
  },
  sky: {
    text: "text-sky-700",
    border: "border-sky-200",
    soft: "bg-sky-50",
    icon: "bg-sky-100 text-sky-700",
    rgb: "2,132,199",
  },
  rose: {
    text: "text-rose-700",
    border: "border-rose-200",
    soft: "bg-rose-50",
    icon: "bg-rose-100 text-rose-700",
    rgb: "225,29,72",
  },
  slate: {
    text: "text-slate-700",
    border: "border-slate-200",
    soft: "bg-slate-50",
    icon: "bg-slate-100 text-slate-700",
    rgb: "71,85,105",
  },
  amber: {
    text: "text-amber-700",
    border: "border-amber-200",
    soft: "bg-amber-50",
    icon: "bg-amber-100 text-amber-700",
    rgb: "217,119,6",
  },
};

const tabItems = [
  { id: "intro", title: "معرفی", icon: Info },
  { id: "supporters", title: "همراهان", icon: Users },
  { id: "roadmap", title: "مسیر ساخت", icon: Rocket },
  { id: "updates", title: "آپدیت‌ها", icon: Bell },
  { id: "discussions", title: "گفت‌وگوها", icon: MessageCircle },
] as const;

type SectionCardProps = React.HTMLAttributes<HTMLElement> & {
  children: React.ReactNode;
};

function Avatar({ label, className = "" }: { label: string; className?: string }) {
  return (
    <div
      className={cn(
        "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-700 text-sm font-black text-white ring-4 ring-white",
        className,
      )}
    >
      {label}
    </div>
  );
}

function SectionCard({ children, className = "", ...props }: SectionCardProps) {
  return (
    <section
      {...props}
      className={cn(
        "section-card relative overflow-hidden rounded-[1.35rem] border border-violet-100/80 bg-white shadow-[0_14px_42px_rgba(76,29,149,0.055)] sm:rounded-[1.9rem] sm:shadow-[0_20px_70px_rgba(76,29,149,0.075)]",
        className,
      )}
    >
      {children}
    </section>
  );
}

function Pill({ children, tone = "violet" }: { children: React.ReactNode; tone?: Tone }) {
  const t = toneClasses[tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-black", t.soft, t.text, t.border)}>
      {children}
    </span>
  );
}

function AnimatedButton({
  children,
  icon: Icon,
  variant = "solid",
  active,
  onClick,
  className,
  type = "button",
  disabled = false,
  centerActionLabel = false,
}: {
  children: React.ReactNode;
  icon?: LucideIcon;
  variant?: "solid" | "soft" | "ghost" | "orange";
  active?: boolean;
  onClick?: () => void;
  className?: string;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  centerActionLabel?: boolean;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-busy={disabled && Icon === Loader2}
      className={cn(
        "ravaj-btn group relative min-h-12 min-w-0 max-w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl border px-4 py-3 text-sm font-black transition-[background-color,border-color,box-shadow,color,filter,transform] duration-300 ease-out active:shadow-none",
        centerActionLabel ? "grid justify-items-end grid-cols-[minmax(1.25rem,1fr)_minmax(0,max-content)_minmax(1.25rem,1fr)]" : "inline-flex",
        `ravaj-btn-${variant}`,
        active && "is-active",
        disabled && "cursor-not-allowed opacity-55 active:translate-y-0",
        className,
      )}
    >
      {Icon ? (
        <span className="ravaj-btn-icon relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full transition-[background-color,color,box-shadow,transform] duration-300">
          <Icon className={cn("h-[18px] w-[18px]", Icon === Loader2 && "animate-spin")} />
        </span>
      ) : null}
      <span className={cn("relative z-10 block min-w-0 max-w-full", centerActionLabel ? "justify-self-center overflow-visible" : "overflow-hidden")}>{children}</span>
    </button>
  );
}

function MediaGallery({ items = [] }: { items?: HamrahiMediaItem[] }) {
  const safeItems = items;
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [mediaMode, setMediaMode] = useState<"image" | "video">(safeItems.some((item) => item.type === "image") ? "image" : safeItems[0]?.type ?? "image");
  const [slideDirection, setSlideDirection] = useState<"next" | "prev">("next");

  const galleryStats = useMemo(() => {
    const videos = safeItems.filter((item) => item.type === "video").length;
    const images = safeItems.filter((item) => item.type === "image").length;
    return { videos, images };
  }, [safeItems]);
  const hasImages = galleryStats.images > 0;
  const hasVideos = galleryStats.videos > 0;
  const hasBothMediaTypes = hasImages && hasVideos;
  const resolvedMediaMode: "image" | "video" =
    mediaMode === "video" && !hasVideos && hasImages
      ? "image"
      : mediaMode === "image" && !hasImages && hasVideos
        ? "video"
        : mediaMode;

  const activeItem =
    safeItems[activeIndex]?.type === resolvedMediaMode
      ? safeItems[activeIndex]
      : safeItems.find((item) => item.type === resolvedMediaMode) ?? safeItems[activeIndex] ?? safeItems[0];
  const isVideo = activeItem?.type === "video";
  const activeSrc = activeItem?.src?.trim();
  const activePoster = activeItem?.poster?.trim();

  const visibleItems = useMemo(() => {
    const filtered = safeItems.filter((item) => item.type === resolvedMediaMode);
    return filtered.length > 0 ? filtered : safeItems;
  }, [resolvedMediaMode, safeItems]);

  const mediaSummary = hasBothMediaTypes
    ? `${galleryStats.images.toLocaleString("fa-IR")} تصویر و ${galleryStats.videos.toLocaleString("fa-IR")} ویدیو`
    : hasImages
      ? `${galleryStats.images.toLocaleString("fa-IR")} تصویر`
      : hasVideos
        ? `${galleryStats.videos.toLocaleString("fa-IR")} ویدیو`
        : "رسانه‌های همراهی";

  const selectItem = (item: HamrahiMediaItem, direction: "next" | "prev" = "next") => {
    const nextIndex = safeItems.findIndex((media) => media.id === item.id);
    if (nextIndex >= 0) {
      setSlideDirection(direction);
      setActiveIndex(nextIndex);
      setMediaMode(item.type);
    }
  };

  const switchMode = (mode: "image" | "video") => {
    setMediaMode(mode);
    const firstItem = safeItems.find((item) => item.type === mode);
    if (firstItem) selectItem(firstItem, mode === "video" ? "prev" : "next");
  };

  const currentVisibleIndex = visibleItems.findIndex((item) => item.id === activeItem?.id);
  const normalizedVisibleIndex = currentVisibleIndex >= 0 ? currentVisibleIndex : 0;

  // RTL visual order:
  // index 0 is shown on the right, higher indexes move visually to the left.
  const canGoRight = normalizedVisibleIndex > 0;
  const canGoLeft = normalizedVisibleIndex < visibleItems.length - 1;

  const goToPrevious = () => {
    if (!canGoRight) return;
    const previousItem = visibleItems[normalizedVisibleIndex - 1];
    if (previousItem) selectItem(previousItem, "prev");
  };

  const goToNext = () => {
    if (!canGoLeft) return;
    const nextItem = visibleItems[normalizedVisibleIndex + 1];
    if (nextItem) selectItem(nextItem, "next");
  };

  return (
    <>
    <div className="h-full overflow-hidden rounded-[1.35rem] border border-slate-200/80 bg-white shadow-[0_10px_28px_rgba(15,23,42,0.035)] sm:rounded-[1.65rem]" dir="rtl">
      <div className="flex flex-col gap-3 px-3 pb-3 pt-3 md:flex-row md:items-center md:justify-between sm:px-4 sm:pt-4">
        <div className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 ring-1 ring-violet-100 sm:w-fit sm:justify-start">
          <Upload className="h-4 w-4" />
          {mediaSummary}
        </div>

        {hasBothMediaTypes ? (
          <div className="relative flex w-full rounded-full border border-violet-100 bg-white p-1 text-xs font-black text-slate-500 shadow-sm sm:w-fit">
            <button
              type="button"
              onClick={() => switchMode("image")}
              className={cn(
                "ravaj-media-switch relative z-10 inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 transition duration-300 sm:min-w-24 sm:flex-none sm:px-4",
                resolvedMediaMode === "image" ? "text-white" : "text-slate-500 hover:text-violet-700",
              )}
            >
              <ImageIcon className="h-4 w-4" /> تصاویر
            </button>
            <button
              type="button"
              onClick={() => switchMode("video")}
              className={cn(
                "ravaj-media-switch relative z-10 inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 transition duration-300 sm:min-w-24 sm:flex-none sm:px-4",
                resolvedMediaMode === "video" ? "text-white" : "text-slate-500 hover:text-violet-700",
              )}
            >
              <Video className="h-4 w-4" /> ویدیو
            </button>
            <span
              className={cn(
                "ravaj-media-switch-indicator absolute top-1 h-[calc(100%-8px)] w-[calc(50%-4px)] rounded-full bg-violet-700 shadow-[0_8px_18px_rgba(109,40,217,0.16)] transition-transform duration-300 ease-out sm:w-24",
                resolvedMediaMode === "image" ? "right-1 translate-x-0" : "right-[calc(50%+0px)] translate-x-0 sm:right-[calc(6rem+4px)]",
              )}
            />
          </div>
        ) : null}
      </div>

      <div className="relative mx-3 overflow-hidden rounded-[1.15rem] bg-slate-950 text-white shadow-[0_8px_22px_rgba(15,23,42,0.07)] sm:mx-4 sm:rounded-[1.45rem]">
        <div
          className={cn("group/media relative h-[240px] overflow-hidden bg-slate-950 min-[430px]:h-[300px] sm:h-[380px] md:h-[430px] lg:h-[480px] 2xl:h-[570px]", !isVideo && activeSrc && "cursor-pointer")}
          onClick={(event) => {
            if (isVideo || !activeSrc || (event.target as HTMLElement).closest("button,video")) return;
            const imageIndex = safeItems.filter((media) => media.type === "image").findIndex((media) => media.id === activeItem?.id);
            if (imageIndex >= 0) setLightboxIndex(imageIndex);
          }}
        >
          {activeSrc ? (
            isVideo ? (
              <video
                key={`video-${activeItem?.id ?? "empty"}`}
                className={cn("ravaj-media-frame h-full w-full object-cover object-center", slideDirection === "next" ? "from-next" : "from-prev")}
                controls
                playsInline
                preload="metadata"
                poster={activePoster || undefined}
              >
                <source src={activeSrc} />
                مرورگر شما از نمایش ویدیو پشتیبانی نمی‌کند.
              </video>
            ) : (
              <ResilientImage
                key={`image-${activeItem?.id ?? "empty"}`}
                src={activeSrc}
                alt={activeItem?.alt ?? "رسانه همراهی"}
                className={cn("ravaj-media-frame h-full w-full cursor-pointer object-cover object-center", slideDirection === "next" ? "from-next" : "from-prev")}
                fallback={<div className="grid h-full place-items-center bg-violet-950 text-violet-200"><ImageIcon className="h-12 w-12" /></div>}
              />
            )
          ) : (
            <div className="h-full w-full">
              <div className="grid h-full place-items-center bg-gradient-to-br from-violet-950 via-violet-900 to-slate-950 px-6 text-center">
                <div>
                  <ImageIcon className="mx-auto h-10 w-10 text-violet-300" />
                  <p className="mt-3 text-sm font-black text-white">بدون تصویر</p>
                </div>
              </div>
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.12),transparent_36%),linear-gradient(to_top,rgba(15,23,42,0.42),transparent_34%)] opacity-0 transition-opacity duration-300 group-hover/media:opacity-100" />

          {isVideo ? (
            <div className="pointer-events-none absolute inset-0 grid place-items-center opacity-0 transition duration-300 group-hover/media:opacity-100">
              <span className="grid h-20 w-20 place-items-center rounded-full bg-white/92 text-violet-700 shadow-[0_10px_24px_rgba(15,23,42,0.14)] backdrop-blur">
                <Play className="mr-1 h-9 w-9 fill-current" />
              </span>
            </div>
          ) : null}

          {/* RTL carousel navigation:
              In a right-to-left gallery, the next item is visually on the left,
              and the previous item is visually on the right. Controls are removed at boundaries. */}
          {canGoLeft ? (
            <button
              type="button"
              onClick={goToNext}
              className="absolute left-3 top-1/2 z-20 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-white/30 bg-white/92 text-violet-700 opacity-100 shadow-[0_8px_20px_rgba(15,23,42,0.10)] backdrop-blur transition duration-300 hover:scale-105 hover:bg-white sm:left-4 sm:h-11 sm:w-11"
              aria-label="بعدی"
              title="بعدی"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          ) : null}
          {canGoRight ? (
            <button
              type="button"
              onClick={goToPrevious}
              className="absolute right-3 top-1/2 z-20 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-white/30 bg-white/92 text-violet-700 opacity-100 shadow-[0_8px_20px_rgba(15,23,42,0.10)] backdrop-blur transition duration-300 hover:scale-105 hover:bg-white sm:right-4 sm:h-11 sm:w-11"
              aria-label="قبلی"
              title="قبلی"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          ) : null}

          {activeItem?.duration ? <span className="absolute bottom-5 right-5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">{activeItem.duration}</span> : null}
          <span className="absolute left-3 top-3 max-w-[70%] truncate rounded-full bg-white/92 px-3 py-1.5 text-[11px] font-black text-violet-700 shadow-sm backdrop-blur sm:left-5 sm:top-5 sm:px-4 sm:py-2 sm:text-xs">{activeItem?.title ?? "بدون تصویر"}</span>
        </div>
      </div>

      <div className="relative px-3 pb-4 pt-4 sm:px-4">
        <div className="ravaj-media-scroll flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-1 pb-4" dir="rtl">
          {visibleItems.map((item) => {
            const originalIndex = safeItems.findIndex((media) => media.id === item.id);
            const active = item.id === activeItem?.id;
            const thumbSrc = item.poster?.trim() || item.src?.trim();
            return (
              <button
                type="button"
                key={item.id}
                // In RTL visual order, higher index items sit toward the left, so this keeps the slide animation natural.
                onClick={() => selectItem(item, originalIndex > activeIndex ? "next" : "prev")}
                className={cn(
                  "ravaj-media-thumb group/thumb relative aspect-[16/10] w-28 snap-start shrink-0 overflow-hidden rounded-xl border bg-violet-50 transition-all duration-300 min-[430px]:w-36 sm:w-44 sm:rounded-2xl lg:w-52",
                  active
                    ? "border-violet-600 shadow-[0_8px_18px_rgba(109,40,217,0.10)] ring-2 ring-violet-100"
                    : "border-violet-100 opacity-80 hover:-translate-y-0.5 hover:border-violet-300 hover:opacity-100 hover:shadow-[0_6px_16px_rgba(76,29,149,0.08)]",
                )}
                aria-label={item.title}
              >
                {thumbSrc ? <ResilientImage src={thumbSrc} alt={item.alt} className="h-full w-full object-cover object-center transition duration-500 group-hover/thumb:scale-110" fallback={<span className="grid h-full w-full place-items-center bg-violet-50 text-violet-300"><ImageIcon className="h-6 w-6" /></span>} /> : <span className="grid h-full w-full place-items-center bg-violet-50 text-violet-300"><ImageIcon className="h-6 w-6" /></span>}
                <span className="absolute inset-0 bg-gradient-to-t from-slate-950/42 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover/thumb:opacity-100" />
                {item.type === "video" ? (
                  <span className="absolute inset-0 grid place-items-center bg-violet-950/16 text-white">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-white/90 text-violet-700 shadow-sm transition duration-300 group-hover/thumb:scale-110">
                      <Play className="mr-0.5 h-4 w-4 fill-current" />
                    </span>
                  </span>
                ) : null}
                <span className="absolute bottom-2 right-2 rounded-full bg-white/90 px-2 py-1 text-[10px] font-black text-violet-700 opacity-0 shadow-sm backdrop-blur transition group-hover/thumb:opacity-100">{item.title}</span>
              </button>
            );
          })}
        </div>

        {/* Dots follow RTL visual order: first media dot starts from the right. */}
        <div className="mt-4 flex items-center justify-center gap-2" dir="rtl">
          {visibleItems.map((item) => (
            <button
              type="button"
              key={`dot-${item.id}`}
              onClick={() => {
                const dotIndex = visibleItems.findIndex((media) => media.id === item.id);
                selectItem(item, dotIndex > normalizedVisibleIndex ? "next" : "prev");
              }}
              aria-label={`رفتن به ${item.title}`}
              className={cn(
                "h-2.5 cursor-pointer rounded-full transition-all duration-300",
                item.id === activeItem?.id ? "w-8 bg-violet-700" : "w-2.5 bg-violet-200 hover:bg-violet-400",
              )}
            />
          ))}
        </div>
      </div>
    </div>
      <ImageLightbox
        images={safeItems.filter((media) => media.type === "image").map((media) => ({ src: media.src, alt: media.alt, title: media.title }))}
        activeIndex={lightboxIndex}
        onSelect={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />
    </>
  );
}

function HeroSummary({ item, onShare, initialInteraction, onSupportChange }: { item: HamrahiSummary; onShare: () => void; initialInteraction?: { state?: { save: boolean; support: boolean; follow: boolean; vote: boolean }; loggedIn?: boolean }; onSupportChange?: (next: boolean) => void }) {
  const interaction = useEntityInteraction("campaign", item.slug, {
    state: initialInteraction?.state,
    loggedIn: initialInteraction?.loggedIn,
    skipFetch: Boolean(initialInteraction?.state),
  });
  const isSupported = interaction.state.support;
  const saved = interaction.state.save;
  const act = (type: "support" | "save") => {
    // Capture the click immediately; the hook waits for auth if it is still loading.
    void interaction.toggle(type).then((active) => {
      if (type === "support" && typeof active === "boolean") onSupportChange?.(active);
    });
  };
  const trustNotes = [
    "پرداخت فقط پس از فعال‌سازی همراهی توسط رواج",
    item.fundingModel ? `مدل تأمین مالی: ${item.fundingModel}` : "شرایط تأمین مالی پیش از پرداخت نمایش داده می‌شود",
    item.refundPolicy || "شرایط تحویل و بازگشت وجه باید توسط سازنده شفاف اعلام شود",
  ];
  const lifecycleLabel: Record<string, string> = { active: "همراهی فعال", paused: "متوقف‌شده", successful: "هدف محقق شد", failed: "ناموفق", ended: "پایان‌یافته", archived: "آرشیوشده", scheduled: "زمان‌بندی‌شده", pending_review: "در انتظار بررسی", draft: "پیش‌نویس", stop_requested: "درخواست توقف" };

  return (
    <div className="flex h-full flex-col rounded-[1.35rem] border border-slate-200/75 bg-white p-4 shadow-[0_12px_34px_rgba(15,23,42,0.045)] sm:rounded-[1.65rem] sm:p-5 sm:shadow-[0_18px_50px_rgba(15,23,42,0.055)]" dir="rtl">
      <div className="mb-4 flex flex-wrap items-center justify-start gap-2 sm:mb-5">
        <Pill tone={item.lifecycleStatus === "active" ? "emerald" : item.lifecycleStatus === "failed" ? "rose" : "violet"}><CheckCircle2 className="h-3.5 w-3.5" /> {lifecycleLabel[item.lifecycleStatus || "active"] || "وضعیت همراهی"}</Pill>
        <Pill tone="violet">{item.category}</Pill>
        <Pill tone="orange">{item.stage}</Pill>
      </div>

      <h1 className="text-right text-[1.55rem] font-black leading-[1.45] tracking-tight text-slate-950 sm:text-2xl md:text-3xl xl:text-[2.45rem] 2xl:text-[2.55rem]">
        {item.title}
      </h1>
      <p className="mt-4 text-right text-sm leading-8 text-slate-600 xl:text-base">
        {item.description}
      </p>

      <div className="mt-5 flex flex-col items-start gap-3 rounded-2xl border border-violet-100 bg-violet-50/55 p-3 min-[430px]:flex-row min-[430px]:items-center min-[430px]:justify-between">
        <div className="flex items-center gap-3">
          <IdentityAvatar
            avatar={item.publisher?.image ?? item.ownerAvatar}
            name={item.publisher?.displayName ?? item.maker}
            plusBadge={item.publisher?.plusBadge === true}
            className="h-10 w-10"
            avatarClassName="rounded-full bg-violet-100 text-xs font-black text-violet-700 ring-1 ring-violet-200"
            imgClassName="h-full w-full object-cover"
          />
          <div className="text-right">
            <div className="flex items-center gap-1.5 text-sm font-black text-slate-900">
              {item.maker}
              {item.verified ? <CheckCircle2 className="h-4 w-4 text-sky-500" /> : null}
            </div>
            <p className="mt-1 text-xs text-slate-500">{item.makerRole}</p>
          </div>
        </div>
        {item.verified ? <span className="rounded-full bg-white px-3 py-1.5 text-xs font-black text-violet-700 shadow-sm">سازنده تأییدشده</span> : null}
      </div>

      <div className="mt-6 space-y-3">
        <AnimatedButton centerActionLabel icon={interaction.pending === "support" ? Loader2 : Heart} className="w-full" active={isSupported} disabled={interaction.pending !== ""} onClick={() => act("support")}>
          <StableActionLabel
                pending={interaction.pending === "support"}
                label={interaction.failedType === "support" || interaction.status === "error" ? "تلاش دوباره" : isSupported ? "حمایتت ثبت شد" : "حمایت از این محصول"}
                pendingLabel="در حال ثبت حمایت"
                alternatives={["حمایتت ثبت شد","حمایت از این محصول","تلاش دوباره"]}
              />
        </AnimatedButton>
        <div className="grid gap-3 sm:grid-cols-2">
          <AnimatedButton centerActionLabel icon={interaction.pending === "save" ? Loader2 : Bookmark} variant={saved ? "soft" : "ghost"} disabled={interaction.pending !== ""} onClick={() => act("save")} className="w-full">
            <StableActionLabel
                pending={interaction.pending === "save"}
                label={interaction.failedType === "save" || interaction.status === "error" ? "تلاش دوباره" : saved ? "ذخیره شد" : "ذخیره"}
                pendingLabel="در حال ذخیره"
                alternatives={["ذخیره شد","ذخیره","تلاش دوباره"]}
              />
          </AnimatedButton>
          <AnimatedButton icon={Share2} variant="ghost" onClick={onShare} className="w-full">
            اشتراک‌گذاری
          </AnimatedButton>
        </div>
      </div>

      {interaction.actionError ? <p role="status" className="text-center text-xs font-bold text-rose-600">{interaction.actionError}</p> : null}

      <div className="mt-5 rounded-2xl border border-violet-100 bg-white p-3 sm:p-4">
        <h3 className="mb-3 flex items-center gap-2 text-right text-sm font-black text-slate-900">
          <ShieldCheck className="h-5 w-5 text-violet-600" />
          قبل از همراهی بدان
        </h3>
        <ul className="space-y-2 text-right text-xs leading-6 text-slate-600">
          {trustNotes.map((note) => (
            <li key={note} className="flex items-start gap-2">
              <Check className="mt-1 h-4 w-4 shrink-0 text-violet-600" />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      </div>

    </div>
  );
}

function LinkedCampaignContext({ item }: { item: HamrahiSummary }) {
  const links = [
    item.linkedNeed ? { kind: "نیاز مبدا", href: `/needs/${encodeURIComponent(item.linkedNeed.slug)}`, title: item.linkedNeed.title, subtitle: item.linkedNeed.subtitle, icon: Target } : null,
    item.linkedProduct ? { kind: "محصول مرتبط", href: `/products/${encodeURIComponent(item.linkedProduct.slug)}`, title: item.linkedProduct.title, subtitle: item.linkedProduct.subtitle, icon: PackageCheck } : null,
  ].filter((value): value is NonNullable<typeof value> => Boolean(value));
  if (!links.length) return null;
  return (
    <section className="grid gap-3 sm:grid-cols-2" dir="rtl" aria-label="ارتباط‌های همراهی">
      {links.map((link) => {
        const Icon = link.icon;
        return (
          <Link key={link.href} href={link.href} className="group flex items-center gap-3 rounded-3xl border border-violet-100 bg-white p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-lg hover:shadow-violet-100/60">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100"><Icon className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-black text-violet-600">{link.kind}</span>
              <span className="mt-1 block truncate text-sm font-black text-slate-900">{link.title}</span>
              {link.subtitle ? <span className="mt-0.5 block truncate text-xs font-bold text-slate-500">{link.subtitle}</span> : null}
            </span>
            <ArrowLeft className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:-translate-x-1 group-hover:text-violet-600" />
          </Link>
        );
      })}
    </section>
  );
}

function ProgressStrip({ item, rank, supporters, youSupport }: { item: HamrahiSummary; rank?: { rank: number; total: number } | null; supporters?: CampaignSupportersData | null; youSupport?: boolean }) {
  const realRecent = supporters?.recent ?? [];
  const recentSupporters = realRecent.slice(0, 5).map((supporter) => supporter.initial);
  const supporterCount = supporters?.count ?? item.companions;
  const extraSupporters = Math.max(0, supporterCount - recentSupporters.length);
  const fa = (value: number) => new Intl.NumberFormat("fa-IR").format(value);
  const progress = item.goal > 0 ? Math.min(100, Math.round((item.collected / item.goal) * 100)) : 0;
  const remaining = Math.max(0, item.goal - item.collected);
  const ended = item.daysLeft <= 0 || ["successful", "failed", "ended", "archived"].includes(item.lifecycleStatus || "");
  const funded = item.goal > 0 && item.collected >= item.goal;
  const fundingState = funded
    ? { eyebrow: "هدف تأمین شد", title: "همراهی وارد مرحله اجرا شده است", description: "از اینجا به بعد، گزارش پیشرفت و وضعیت تحویل هدیه‌ها باید توسط سازنده به‌روز شود.", icon: CheckCircle2 }
    : ended
      ? { eyebrow: "مهلت پایان یافته", title: "دوره جذب همراه به پایان رسیده است", description: "نتیجه نهایی و تصمیم بعدی سازنده را در بخش آپدیت‌ها دنبال کن.", icon: Clock3 }
      : { eyebrow: "هدف بعدی", title: "رسیدن به هدف مالی", description: `${fa(remaining)} تومان تا تکمیل هدف این همراهی باقی مانده است.`, icon: Target };
  const FundingIcon = fundingState.icon;
  const quickStats = [
    { value: `${fa(supporterCount)} همراه`, label: "همراه مالی" },
    { value: ended ? "پایان یافته" : `${fa(item.daysLeft)} روز`, label: ended ? "وضعیت مهلت" : "مانده تا پایان" },
    rank ? { value: `#${fa(rank.rank)}`, label: `رتبه از ${fa(rank.total)}` } : { value: `${fa(remaining)} تومان`, label: "مانده تا هدف" },
  ];

  return (
    <SectionCard className="overflow-hidden p-0" dir="rtl">
      <div className="relative p-4 sm:p-5 md:p-6 lg:p-7">
        <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-l from-transparent via-violet-200 to-transparent" />
        <div className="grid gap-4 sm:gap-5 xl:grid-cols-[1fr_300px] xl:items-stretch xl:gap-6">
          <div className="min-w-0">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="text-right">
                <div className="inline-flex items-center gap-2 rounded-full border border-violet-100 bg-violet-50 px-3 py-1 text-xs font-extrabold text-violet-700">
                  <TrendingUp className="h-4 w-4" /> وضعیت تأمین مالی
                </div>
                <h3 className="mt-3 text-xl font-black text-slate-950 md:text-2xl">{fa(progress)}٪ از هدف تأمین شده</h3>
                <p className="mt-2 text-sm font-semibold leading-7 text-slate-500">{fa(item.collected)} تومان از هدف {fa(item.goal)} تومان جمع‌آوری شده است.</p>
              </div>
              <div className="flex w-full items-center gap-3 rounded-3xl border border-violet-100 bg-white px-4 py-3 shadow-[0_10px_28px_rgba(109,40,217,0.06)] md:w-auto">
                <div className="relative grid h-16 w-16 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#6d28d9 0 ${progress}%, #ede9fe ${progress}% 100%)` }}>
                  <div className="grid h-12 w-12 place-items-center rounded-full bg-white text-center"><span className="text-lg font-black text-slate-950">{fa(progress)}٪</span></div>
                </div>
                <div className="text-right"><p className="text-xs font-bold text-slate-400">مرحله فعلی</p><p className="mt-1 text-sm font-black text-slate-900">{item.stage}</p></div>
              </div>
            </div>

            <div className="mt-5">
              <div className="flex h-3 overflow-hidden rounded-full bg-violet-100" dir="rtl" aria-label={`${fa(progress)} درصد پیشرفت`}>
                <div className="h-full rounded-full bg-violet-700 shadow-[0_8px_22px_rgba(109,40,217,0.24)]" style={{ width: `${progress}%` }} />
              </div>
              <div className="mt-3 flex flex-col gap-2 text-xs font-bold text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                <span>{item.campaignType ? `نوع همراهی: ${item.campaignType}` : "همراهی"}</span>
                <span className="text-violet-700">{item.fundingModel ? `مدل مالی: ${item.fundingModel}` : "شرایط مالی در جزئیات ثبت شده است"}</span>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-4 rounded-3xl border border-violet-100 bg-white/70 p-3 sm:p-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3 xl:flex xl:flex-wrap xl:items-center xl:gap-x-5 xl:gap-y-3">
                {quickStats.map((stat, index) => (
                  <div key={stat.label} className="flex items-center gap-4">
                    {index !== 0 ? <span className="hidden h-8 w-px bg-violet-100 sm:block" /> : null}
                    <div className="text-right"><p className="text-sm font-black text-slate-950">{stat.value}</p><p className="mt-1 text-xs font-bold text-slate-400">{stat.label}</p></div>
                  </div>
                ))}
              </div>

              <div className="flex w-full items-center justify-between gap-3 rounded-2xl bg-violet-50 px-3 py-2 xl:w-auto xl:justify-start">
                <span className="text-xs font-extrabold text-violet-700">{youSupport ? "شما هم همراه شدید ✓" : recentSupporters.length ? "آخرین همراه‌ها" : "هنوز همراه مالی ثبت نشده"}</span>
                {recentSupporters.length ? (
                  <div className="flex -space-x-2 space-x-reverse">
                    {recentSupporters.map((avatar, index) => <Avatar key={`${avatar}-${index}`} label={avatar} className="h-8 w-8 border-2 border-white text-[11px]" />)}
                    {extraSupporters > 0 ? <span className="grid h-8 min-w-8 place-items-center rounded-full border-2 border-white bg-white px-2 text-[10px] font-black text-violet-700">+{fa(extraSupporters)}</span> : null}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-violet-100 bg-violet-50/70 p-4 text-right sm:p-5">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-bold text-slate-500">{fundingState.eyebrow}</p><h4 className="mt-2 text-lg font-black text-slate-950">{fundingState.title}</h4><p className="mt-3 text-sm font-semibold leading-7 text-slate-500">{fundingState.description}</p></div>
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-violet-700 shadow-[0_10px_24px_rgba(109,40,217,0.08)]"><FundingIcon className="h-6 w-6" /></div>
            </div>
            <div className="mt-5 rounded-2xl border border-white/80 bg-white p-3">
              <div className="flex items-center justify-between gap-3 text-xs font-bold text-slate-500"><span>{funded ? "مبلغ تأمین‌شده" : "مانده تا هدف"}</span><span className="text-violet-700">{fa(funded ? item.collected : remaining)} تومان</span></div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-violet-100" dir="rtl"><div className="h-full rounded-full bg-violet-600" style={{ width: `${progress}%` }} /></div>
            </div>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

function Tabs({ activeTab, onTabClick }: { activeTab: string; onTabClick: (id: string) => void }) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = Math.max(tabItems.findIndex((item) => item.id === activeTab), 0);
    let nextIndex = currentIndex;

    // RTL: ArrowLeft moves visually forward; ArrowRight moves visually backward.
    if (event.key === "ArrowLeft") nextIndex = Math.min(tabItems.length - 1, currentIndex + 1);
    if (event.key === "ArrowRight") nextIndex = Math.max(0, currentIndex - 1);
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabItems.length - 1;

    if (nextIndex !== currentIndex) {
      event.preventDefault();
      onTabClick(tabItems[nextIndex].id);
    }
  };

  return (
    <nav
      aria-label="بخش‌های صفحه همراهی"
      id="hamrahi-tabs"
      className="tabs-shell full-width-soft-tabs sticky top-[76px] z-30 rounded-[1.35rem] sm:top-[88px] border border-violet-100/70 bg-[#f7f3ff] p-1.5 shadow-[inset_4px_4px_10px_rgba(76,29,149,0.045),inset_-4px_-4px_10px_rgba(255,255,255,0.92),0_10px_28px_rgba(76,29,149,0.035)] sm:rounded-[1.65rem] md:p-2"
      dir="rtl"
    >
      <div
        role="tablist"
        aria-orientation="horizontal"
        onKeyDown={handleKeyDown}
        className="flex min-h-[58px] min-w-max items-stretch gap-1.5 overflow-visible px-1 py-1 sm:min-h-[62px] md:gap-2 xl:grid xl:w-full xl:min-w-0 xl:grid-cols-5"
      >
        {tabItems.map((item, index) => {
          const { id, title, icon: Icon } = item;
          const badge = ("badge" in item ? (item as { badge?: string }).badge : undefined) as string | undefined;
          const active = activeTab === id;

          return (
            <button
              key={id}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="tab-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => onTabClick(id)}
              className={cn(
                "tab-button group relative flex h-full min-w-[138px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[1.05rem] border px-3 py-2 text-xs font-black outline-none transition duration-300 sm:min-w-[156px] sm:gap-2 sm:px-3.5 sm:py-2.5 sm:text-sm lg:min-w-[168px] xl:w-full xl:min-w-0 xl:px-4",
                "focus-visible:ring-4 focus-visible:ring-violet-200",
                active
                  ? "active-tab-item border-white/90 bg-white text-violet-700 shadow-[4px_4px_10px_rgba(76,29,149,0.06),-4px_-4px_10px_rgba(255,255,255,0.9)]"
                  : "border-transparent bg-transparent text-slate-500 hover:-translate-y-0.5 hover:bg-white/55 hover:text-violet-700 hover:shadow-[3px_3px_8px_rgba(76,29,149,0.04),-3px_-3px_8px_rgba(255,255,255,0.78)]",
              )}
              style={{ animationDelay: `${index * 28}ms` }}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-0 rounded-[1.05rem] opacity-0 transition duration-300",
                  active
                    ? "bg-[radial-gradient(circle_at_35%_15%,rgba(139,92,246,0.08),transparent_42%)] opacity-100"
                    : "group-hover:opacity-100 group-hover:bg-[radial-gradient(circle_at_35%_15%,rgba(139,92,246,0.06),transparent_46%)]",
                )}
              />

              <span
                className={cn(
                  "relative grid h-8 w-8 shrink-0 place-items-center rounded-xl transition duration-300",
                  active
                    ? "tab-active-icon bg-violet-50 text-violet-700"
                    : "bg-white/50 text-slate-500 group-hover:-rotate-3 group-hover:scale-105 group-hover:bg-white group-hover:text-violet-700",
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>

              <span className="relative whitespace-nowrap">{title}</span>

              {badge ? (
                <span
                  className={cn(
                    "relative grid min-w-5 shrink-0 place-items-center rounded-full px-1.5 py-0.5 text-[10px] transition duration-300",
                    active
                      ? "bg-violet-100 text-violet-700"
                      : "bg-white/70 text-violet-600 group-hover:bg-violet-50",
                  )}
                >
                  {badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function SupportPackages({ selectedPackage, onSelect, campaignSlug, packages, paymentEnabled = false, paymentUnavailableLabel = "پرداخت هنوز فعال نیست" }: { selectedPackage: string; onSelect: (id: string) => void; campaignSlug?: string; packages?: SupportPackage[]; paymentEnabled?: boolean; paymentUnavailableLabel?: string }) {
  const goToPayment = (rewardId: string) => {
    if (!campaignSlug) return;
    window.location.href = `/payment/gateway?campaign=${encodeURIComponent(campaignSlug)}&reward=${encodeURIComponent(rewardId)}`;
  };
  const availablePackages = packages ?? [];
  const [showAllGifts, setShowAllGifts] = useState(false);
  const [giftTab, setGiftTab] = useState<"all" | "starter" | "popular" | "vip">("all");

  // ترتیب ذخیره‌شده توسط سازنده، ترتیب نمایش عمومی هدیه‌هاست.
  const previewPackages = availablePackages.slice(0, 4);
  const overflowPackages = availablePackages.slice(4);
  const hasMoreGifts = overflowPackages.length > 0;
  const filteredPackages = giftTab === "all" ? overflowPackages : overflowPackages.filter((item) => item.category === giftTab);

  const giftTabs = [
    { id: "all", title: "همه هدیه‌های بیشتر", count: overflowPackages.length },
    { id: "starter", title: "شروع ساده", count: overflowPackages.filter((item) => item.category === "starter").length },
    { id: "popular", title: "محبوب", count: overflowPackages.filter((item) => item.category === "popular").length },
    { id: "vip", title: "ویژه", count: overflowPackages.filter((item) => item.category === "vip").length },
  ] as const;

  // پلنِ انتخاب‌شده برای نوارِ پرداخت: اول انتخاب، بعد پرداخت (نه پرداختِ مستقیم با یک کلیک).
  const selectablePackages = availablePackages.filter((item) => !item.soldOut);
  const selectedItem = selectablePackages.find((item) => item.id === selectedPackage) ?? selectablePackages[0] ?? null;
  const SelectedIcon = selectedItem?.icon ?? Gift;

  const paymentCta = selectedItem ? (
    <div className="mt-6 flex flex-col items-stretch gap-3 rounded-[1.75rem] border border-violet-200 bg-gradient-to-l from-violet-50 via-white to-white p-4 shadow-[0_16px_40px_rgba(124,58,237,0.1)] sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex items-center gap-3 text-right">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700">
          <SelectedIcon className="h-6 w-6" />
        </span>
        <div>
          <p className="text-[11px] font-bold text-slate-500">پلن انتخاب‌شده</p>
          <p className="font-black text-slate-950">
            {selectedItem.title}
            <span className="mr-2 text-violet-700">{selectedItem.price}</span>
          </p>
        </div>
      </div>
      <AnimatedButton
        icon={ArrowLeft}
        variant="solid"
        onClick={() => paymentEnabled && goToPayment(selectedItem.id)}
        disabled={!paymentEnabled || selectedItem.soldOut}
        className="w-full sm:w-auto sm:min-w-[210px]"
      >
        {selectedItem.soldOut ? "ظرفیت تکمیل شده" : paymentEnabled ? "ادامه به پرداخت" : paymentUnavailableLabel}
      </AnimatedButton>
    </div>
  ) : (
    <div className="mt-6 flex items-center justify-center gap-2 rounded-[1.75rem] border border-dashed border-violet-200 bg-violet-50/40 px-4 py-5 text-center text-sm font-bold text-slate-500">
      <Gift className="h-4 w-4 shrink-0 text-violet-400" />
      {availablePackages.length ? "ظرفیت همه سطح‌های همراهی تکمیل شده است." : "سازنده هنوز هدیه یا حداقل مبلغی برای همراهی تعریف نکرده است."}
    </div>
  );

  return (
    <SectionCard id="gifts" className="scroll-mt-24 p-4 sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="text-right">
          <span className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
            <Gift className="h-4 w-4" />
            انتخاب سطح همراهی
          </span>
          <h2 className="text-2xl font-black text-slate-950 md:text-3xl">هدیه‌های همراهی</h2>
          <p className="mt-2 text-sm leading-7 text-slate-500">سطح همراهی مناسب را انتخاب کن و جزئیات هدیه، مبلغ و زمان تحویل را پیش از پرداخت ببین.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 xl:gap-4">
        {previewPackages.map((item, index) => {
          const Icon = item.icon;
          const selected = (selectedPackage || selectedItem?.id) === item.id;
          const highlighted = item.category === "popular" || index === 1;
          const t = toneClasses[item.tone];

          return (
            <article
              key={item.id}
              className={cn(
                "gift-preview-card group relative flex min-h-0 flex-col overflow-hidden rounded-3xl border bg-white p-4 text-right transition duration-300 hover:-translate-y-1 md:min-h-[320px] md:p-4 xl:min-h-[330px] xl:p-5",
                highlighted
                  ? "xl:-translate-y-2 border-violet-500 shadow-[0_22px_55px_rgba(124,58,237,0.16)]"
                  : "border-violet-100 hover:border-violet-200 hover:shadow-[0_18px_40px_rgba(76,29,149,0.08)]",
                item.badge && "pt-11 xl:pt-12",
                selected && "border-violet-600 ring-2 ring-violet-500 ring-offset-2 shadow-[0_22px_55px_rgba(124,58,237,0.2)]",
                item.soldOut && "opacity-70",
              )}
              style={{ animationDelay: `${index * 70}ms` }}
            >
              {selected ? (
                <span className="absolute left-3 top-3 z-20 inline-flex items-center gap-1 rounded-full bg-violet-600 px-2.5 py-1 text-[10px] font-black text-white shadow-[0_8px_18px_rgba(109,40,217,0.32)]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  انتخاب‌شده
                </span>
              ) : null}
              <div className="pointer-events-none absolute inset-0 opacity-0 transition duration-300 group-hover:opacity-100">
                <div className="absolute -left-16 -top-16 h-40 w-40 rounded-full bg-violet-100/70 blur-3xl" />
                <div className="absolute -bottom-20 right-5 h-44 w-44 rounded-full bg-fuchsia-100/60 blur-3xl" />
              </div>

              {item.badge ? (
                <div className="absolute inset-x-6 top-0 z-10 flex justify-center">
                  <span className="rounded-b-2xl bg-violet-700 px-4 py-1.5 text-[11px] font-black text-white shadow-[0_10px_20px_rgba(109,40,217,0.22)]">
                    {item.badge}
                  </span>
                </div>
              ) : null}

              <div className="relative mb-5 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-black text-slate-950 xl:text-xl">{item.title}</h3>
                  <p className="mt-2 text-lg font-black text-violet-700 lg:text-xl xl:text-2xl">{item.price}</p>
                  {item.limit ? <p className={cn("mt-1 text-[10px] font-black", item.soldOut ? "text-rose-600" : "text-slate-400")}>{item.soldOut ? "ظرفیت تکمیل شده" : `${toPersianDigits(item.remaining ?? item.limit)} ظرفیت باقی‌مانده`}</p> : null}
                </div>
                <span
                  className={cn(
                    "grid h-11 w-11 shrink-0 place-items-center rounded-full transition duration-300 group-hover:scale-110 group-hover:rotate-3 xl:h-14 xl:w-14",
                    highlighted ? "bg-violet-100 text-violet-700" : t.icon,
                  )}
                >
                  <Icon className="h-5 w-5 xl:h-7 xl:w-7" />
                </span>
              </div>

              <p className="relative mb-4 text-xs leading-6 text-slate-500">{item.shortDescription}</p>

              <ul className="relative grow space-y-2 text-xs leading-6 text-slate-600 xl:space-y-3 xl:text-sm xl:leading-7">
                {item.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>

              <AnimatedButton
                icon={selected ? CheckCircle2 : PackageCheck}
                variant={selected ? "solid" : "ghost"}
                active={selected}
                onClick={() => !item.soldOut && onSelect(item.id)}
                disabled={item.soldOut}
                className="relative mt-6 w-full"
              >
                {item.soldOut ? "تکمیل ظرفیت" : selected ? "انتخاب شد" : "انتخاب این پلن"}
              </AnimatedButton>
            </article>
          );
        })}
      </div>

      {paymentCta}

      {hasMoreGifts ? (
        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => setShowAllGifts((value) => !value)}
            className="gift-view-all-btn group inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-50 px-5 py-3 text-sm font-black text-violet-700 transition duration-300 hover:-translate-y-0.5 hover:bg-violet-100"
          >
            {showAllGifts ? "بستن هدیه‌های بیشتر" : "مشاهده هدیه‌های بیشتر"}
            <ChevronDown className={cn("h-4 w-4 transition duration-300 group-hover:translate-y-0.5", showAllGifts && "rotate-180")} />
          </button>
        </div>
      ) : null}

      {showAllGifts && hasMoreGifts ? (
        <div className="gift-all-panel mt-6 rounded-[1.75rem] border border-violet-100 bg-violet-50/45 p-3 md:p-4" dir="rtl">
          <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div className="text-right">
              <h3 className="text-lg font-black text-slate-950">هدیه‌های بیشتر</h3>
              <p className="mt-1 text-xs leading-6 text-slate-500">هدیه‌های بعدی را براساس نوع همراهی ببین و مقایسه کن.</p>
            </div>

            <div className="gift-tabs flex w-full gap-2 overflow-x-auto rounded-2xl bg-white p-1.5 md:w-auto">
              {giftTabs.map((tab) => {
                const active = giftTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setGiftTab(tab.id)}
                    className={cn(
                      "min-w-max cursor-pointer rounded-xl px-4 py-2 text-xs font-black transition duration-300",
                      active
                        ? "bg-violet-700 text-white shadow-[0_10px_22px_rgba(109,40,217,0.16)]"
                        : "text-slate-500 hover:bg-violet-50 hover:text-violet-700",
                    )}
                  >
                    {tab.title}
                    <span className={cn("mr-2 rounded-full px-1.5 py-0.5 text-[10px]", active ? "bg-white/18 text-white" : "bg-violet-100 text-violet-700")}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredPackages.map((item, index) => {
              const Icon = item.icon;
              const selected = (selectedPackage || selectedItem?.id) === item.id;
              const t = toneClasses[item.tone];

              return (
                <article
                  key={item.id}
                  className={cn(
                    "gift-list-card group rounded-3xl border bg-white p-4 text-right transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_16px_36px_rgba(76,29,149,0.08)]",
                    selected ? "border-violet-500 ring-2 ring-violet-200" : "border-violet-100",
                    item.soldOut && "opacity-70",
                  )}
                  style={{ animationDelay: `${index * 45}ms` }}
                >
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-black text-slate-950">{item.title}</h4>
                        {item.badge ? <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-black text-violet-700">{item.badge}</span> : null}
                      </div>
                      <p className="mt-1 text-xl font-black text-violet-700">{item.price}</p>
                      {item.limit ? <p className={cn("mt-1 text-[10px] font-black", item.soldOut ? "text-rose-600" : "text-slate-400")}>{item.soldOut ? "ظرفیت تکمیل شده" : `${toPersianDigits(item.remaining ?? item.limit)} ظرفیت باقی‌مانده`}</p> : null}
                    </div>
                    <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", t.icon)}>
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>

                  <p className="mb-3 text-xs leading-6 text-slate-500">{item.shortDescription}</p>

                  <div className="mb-4 rounded-2xl bg-violet-50/70 px-3 py-2 text-xs leading-6 text-slate-600">
                    <span className="font-black text-slate-950">زمان/روش دریافت: </span>
                    {item.delivery}
                  </div>

                  <ul className="space-y-2 text-xs leading-6 text-slate-600">
                    {item.perks.slice(0, 3).map((perk) => (
                      <li key={perk} className="flex items-start gap-2">
                        <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>

                  <AnimatedButton
                    icon={PackageCheck}
                    variant={selected ? "solid" : "ghost"}
                    active={selected}
                    onClick={() => !item.soldOut && onSelect(item.id)}
                    disabled={item.soldOut}
                    className="mt-4 w-full"
                  >
                    {item.soldOut ? "تکمیل ظرفیت" : selected ? "انتخاب شده" : "انتخاب این پلن"}
                  </AnimatedButton>
                </article>
              );
            })}
          </div>

          {paymentCta}
        </div>
      ) : null}
    </SectionCard>
  );
}

function SupportersSection({ slug, liveSupporters, youSupport }: { slug?: string; liveSupporters?: CampaignSupportersData | null; youSupport?: boolean }) {
  const [showAllSupporters, setShowAllSupporters] = useState(false);
  const [supporterRows, setSupporterRows] = useState<CampaignSupporterEntry[]>(liveSupporters?.recent ?? []);
  const [nextCursor, setNextCursor] = useState<string | null>(liveSupporters?.nextCursor ?? null);
  const [loadingMore, setLoadingMore] = useState(false);
  useEffect(() => scheduleEffectTask(() => {
    setSupporterRows(liveSupporters?.recent ?? []);
    setNextCursor(liveSupporters?.nextCursor ?? null);
  }), [liveSupporters]);
  const loadMoreSupporters = async () => {
    if (!slug || !nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/supporters?limit=20&cursor=${encodeURIComponent(nextCursor)}`, { credentials: "include" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) return;
      const incoming = Array.isArray(payload.recent) ? payload.recent as CampaignSupporterEntry[] : [];
      setSupporterRows((current) => [...current, ...incoming]);
      setNextCursor(payload.nextCursor ?? null);
    } finally { setLoadingMore(false); }
  };
  const realRecent = supporterRows;
  const count = liveSupporters?.count ?? realRecent.length;
  const collected = liveSupporters?.collected ?? 0;
  const fa = (n: number) => new Intl.NumberFormat("fa-IR").format(n);
  const toman = (n: number) => `${fa(n)} تومان`;
  const amountText = (a: number | null) => (a != null ? toman(a) : "حمایت ثبت‌شده");

  const supporterStats = [
    { value: `${fa(count)} نفر`, label: "همراه فعال", icon: Users, tone: "violet" as Tone },
    { value: toman(collected), label: "مجموع همراهی", icon: CircleDollarSign, tone: "emerald" as Tone },
  ];

  const visibleSupporters = showAllSupporters ? realRecent : realRecent.slice(0, 6);
  const newest = realRecent[0];

  return (
    <SectionCard id="supporters" className="scroll-mt-24 p-4 sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="mb-7 max-w-3xl text-right">
        <span className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
          <Users className="h-4 w-4" />
          جامعه همراهان
        </span>
        <h2 className="text-2xl font-black text-slate-950 md:text-3xl">همراهان این پروژه</h2>
        <p className="mt-2 text-sm leading-7 text-slate-500">
          همراهان این محصول؛ نام و مبلغ فقط مطابق انتخاب حامی در زمان پرداخت نمایش داده می‌شود.
          {youSupport ? <span className="font-black text-emerald-600"> شما هم همراه این پروژه شدید ✓</span> : null}
        </p>
      </div>

      {realRecent.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-violet-200 bg-violet-50/40 px-4 py-12 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-violet-500 shadow-sm"><Users className="h-7 w-7" /></span>
          <p className="mt-4 text-base font-black text-slate-800">هنوز کسی همراه این پروژه نشده</p>
          <p className="mt-2 text-sm font-bold text-slate-500">اولین همراه باش! با حمایت از این محصول، نامت همین‌جا ثبت می‌شود.</p>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {supporterStats.map(({ value, label, icon: Icon, tone }) => {
                const t = toneClasses[tone];
                return (
                  <div
                    key={label}
                    className="supporter-stat-card group rounded-3xl border border-violet-100 bg-white p-4 text-right transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_18px_40px_rgba(76,29,149,0.08)]"
                  >
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <span className={cn("grid h-11 w-11 place-items-center rounded-2xl border", t.soft, t.text, t.border)}>
                        <Icon className="h-5 w-5 transition duration-300 group-hover:scale-110" />
                      </span>
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-600">زنده</span>
                    </div>
                    <p className="text-lg font-black text-slate-950">{value}</p>
                    <p className="mt-1 text-xs font-bold text-slate-500">{label}</p>
                  </div>
                );
              })}
            </div>

            <div className="overflow-hidden rounded-3xl border border-violet-100 bg-white">
              <div className="flex flex-col gap-3 border-b border-violet-100 bg-violet-50/40 px-4 py-3 text-right sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-black text-slate-950">{showAllSupporters ? "همه همراهان" : "آخرین همراهی‌ها"}</p>
                  <p className="mt-1 text-xs text-slate-500">همراهانِ واقعیِ ثبت‌شده برای این پروژه.</p>
                </div>
                <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-violet-700">
                  <TrendingUp className="h-3.5 w-3.5" />
                  {fa(count)} همراه
                </span>
              </div>

              <div className="relative">
                <div className={cn("supporters-scroll divide-y divide-violet-50 scroll-smooth transition-[max-height] duration-500 ease-out", showAllSupporters ? "max-h-[560px] overflow-y-auto overscroll-contain" : "max-h-[420px] overflow-hidden")}>
                  {visibleSupporters.map((supporter, index) => (
                    <div
                      key={`${supporter.name}-${index}`}
                      className="supporter-row group grid gap-3 bg-white px-3 py-4 text-right transition duration-300 hover:bg-violet-50/45 sm:px-4 lg:grid-cols-[minmax(0,1.4fr)_0.9fr_0.8fr] lg:items-center"
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          <Avatar label={supporter.initial} className="transition duration-300 group-hover:scale-105" />
                          {index === 0 ? (
                            <span className="absolute -left-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-amber-400 text-[10px] text-white ring-2 ring-white">
                              <Star className="h-3 w-3 fill-current" />
                            </span>
                          ) : null}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-black text-slate-950">{supporter.name}</p>
                            {index === 0 ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-black text-amber-700">جدیدترین</span> : null}
                          </div>
                          <p className="mt-1 text-xs text-slate-500">همراه این پروژه</p>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-violet-50/70 px-3 py-2 text-right">
                        <p className="text-[11px] font-bold text-slate-500">مبلغ همراهی</p>
                        <p className="mt-1 text-sm font-black text-violet-700">{amountText(supporter.amount)}</p>
                      </div>

                      <div className="flex items-center gap-2 text-sm font-bold text-slate-500">
                        <Clock3 className="h-4 w-4 text-violet-500" />
                        {supporter.timeAgo}
                      </div>
                    </div>
                  ))}
                </div>

                {!showAllSupporters && realRecent.length > 6 ? (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-white via-white/92 to-transparent" />
                ) : null}
              </div>

              {realRecent.length > 6 || nextCursor ? (
                <div className="flex flex-wrap justify-center gap-2 border-t border-violet-100 bg-white px-4 py-3 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      if (!showAllSupporters) {
                        setShowAllSupporters(true);
                        if (nextCursor) void loadMoreSupporters();
                      } else setShowAllSupporters(false);
                    }}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-50 px-4 py-2 text-sm font-black text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-100"
                  >
                    {showAllSupporters ? "بستن لیست" : "مشاهده همراهان"}
                    <ChevronDown className={cn("h-4 w-4 transition", showAllSupporters && "rotate-180")} />
                  </button>
                  {showAllSupporters && nextCursor ? <button type="button" disabled={loadingMore} onClick={() => void loadMoreSupporters()} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-4 py-2 text-sm font-black text-violet-700 disabled:opacity-50">{loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : null} همراهان بیشتر</button> : null}
                </div>
              ) : null}
            </div>
          </div>

          {newest ? (
            <aside className="self-start overflow-hidden rounded-3xl border border-violet-100 bg-white p-4 text-right shadow-[0_16px_38px_rgba(76,29,149,0.055)]">
              <div className="rounded-3xl bg-violet-50/70 p-4">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-black text-violet-700">
                    <Star className="h-3.5 w-3.5" />
                    آخرین همراه
                  </span>
                  <span className="text-xs font-bold text-slate-500">{newest.timeAgo}</span>
                </div>

                <div className="flex items-center gap-3">
                  <Avatar label={newest.initial} className="h-12 w-12 text-base" />
                  <div>
                    <p className="text-base font-black text-slate-950">{newest.name}</p>
                    <p className="mt-1 text-xs text-slate-500">همراه این پروژه</p>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl bg-white p-4">
                  <p className="text-xs font-bold text-slate-500">مبلغ همراهی ثبت‌شده</p>
                  <p className="mt-2 text-xl font-black text-violet-700">{amountText(newest.amount)}</p>
                </div>
              </div>

              <div className="mt-4 rounded-3xl border border-violet-100 bg-white p-4">
                <p className="text-sm font-black text-slate-950">نشانه اعتماد اجتماعی</p>
                <p className="mt-2 text-xs leading-6 text-slate-500">
                  نمایش همراهانِ واقعی، مبلغ‌ها و زمان همراهی نشان می‌دهد پروژه زنده و قابل اعتماد است.
                </p>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <div className="flex -space-x-3 space-x-reverse">
                    {realRecent.slice(0, 5).map((supporter, i) => (
                      <Avatar key={`${supporter.name}-${i}`} label={supporter.initial} className="h-9 w-9 text-xs ring-2" />
                    ))}
                  </div>
                  {count > realRecent.slice(0, 5).length ? (
                    <span className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700">+{fa(count - Math.min(5, realRecent.length))} نفر</span>
                  ) : null}
                </div>
              </div>
            </aside>
          ) : null}
        </div>
      )}
    </SectionCard>
  );
}


function FinalCta({ title, paymentOpen, hasPackages, onFollowReports }: { title: string; paymentOpen: boolean; hasPackages: boolean; onFollowReports: () => void }) {
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <section className="overflow-hidden rounded-[1.5rem] border border-violet-100 bg-violet-50/55 p-4 sm:p-6 md:rounded-[2rem] md:p-8" dir="rtl">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-3xl text-center md:text-right">
          <h2 className="text-2xl font-black text-slate-950 md:text-3xl">مسیر «{title}» را دنبال کن</h2>
          <p className="mt-3 text-sm leading-7 text-slate-500">حمایت، گفت‌وگو و گزارش‌های سازنده کمک می‌کنند تصمیم آگاهانه‌تری برای همراهی بگیری.</p>
        </div>
        <div className="mx-auto flex w-full flex-col gap-3 md:mx-0 md:w-[300px] lg:w-[330px]">
          <AnimatedButton icon={paymentOpen && hasPackages ? Gift : Heart} className="w-full" onClick={() => scrollTo(paymentOpen && hasPackages ? "gifts" : "hamrahi-top")}>{paymentOpen && hasPackages ? "انتخاب سطح همراهی" : "مشاهده وضعیت همراهی"}</AnimatedButton>
          <AnimatedButton icon={Bell} variant="ghost" className="w-full" onClick={onFollowReports}>دنبال کردن گزارش‌ها</AnimatedButton>
        </div>
      </div>
    </section>
  );
}

function RavajInteractionStyles() {
  return (
    <style jsx global>{`
      @keyframes cardFadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes buttonGlow {
        0%, 100% { box-shadow: 0 16px 34px rgba(109, 40, 217, 0.20); }
        50% { box-shadow: 0 22px 48px rgba(109, 40, 217, 0.30); }
      }

      @keyframes ravajHeartBeat {
        0%, 100% { transform: scale(1); }
        18% { transform: scale(1.2); }
        34% { transform: scale(0.96); }
        52% { transform: scale(1.12); }
        70% { transform: scale(1); }
      }

      button,
      [role="button"] {
        cursor: pointer;
      }

      @keyframes tabPanelEnter {
        from { opacity: 0; transform: translateY(8px) scale(0.995); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      @keyframes tabSoftIn {
        from { opacity: 0; transform: translateY(4px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes activeTabMicroPulse {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-1px); }
      }

      @keyframes activeIconNudge {
        0%, 100% { transform: rotate(0deg) scale(1); }
        35% { transform: rotate(-7deg) scale(1.08); }
        70% { transform: rotate(4deg) scale(1.03); }
      }

      @keyframes supporterRowIn {
        from { opacity: 0; transform: translateY(8px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes updateRowIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes updateFeatureGlow {
        0%, 100% { box-shadow: 0 18px 42px rgba(109,40,217,0.16); }
        50% { box-shadow: 0 22px 58px rgba(109,40,217,0.22); }
      }

      @keyframes updateDetailIn {
        from { opacity: 0; transform: translateY(6px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes discussionCardIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes faqCardIn {
        from { opacity: 0; transform: translateY(8px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes faqAnswerIn {
        from { opacity: 0; transform: translateY(6px); }
        to { opacity: 1; transform: translateY(0); }
      }

      .section-card {
        animation: cardFadeIn 0.42s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      .tab-button {
        animation: tabSoftIn 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      .active-tab-item {
        animation: activeTabMicroPulse 2.4s ease-in-out infinite;
      }

      .tab-active-icon {
        animation: activeIconNudge 2.6s ease-in-out infinite;
      }

      .supporter-row {
        animation: supporterRowIn 0.36s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      @keyframes roadmapCardIn {
        from { opacity: 0; transform: translateY(14px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      @keyframes roadmapActivePulse {
        0%, 100% { box-shadow: 0 14px 26px rgba(109,40,217,0.22); }
        50% { box-shadow: 0 18px 34px rgba(109,40,217,0.32); }
      }

      @keyframes roadmapProgressShine {
        0% { background-position: 0% 50%; }
        100% { background-position: 120% 50%; }
      }

      .roadmap-track {
        scrollbar-width: thin;
        scrollbar-color: rgba(124,58,237,0.30) transparent;
      }

      .roadmap-track::-webkit-scrollbar {
        height: 8px;
      }

      .roadmap-track::-webkit-scrollbar-track {
        background: transparent;
      }

      .roadmap-track::-webkit-scrollbar-thumb {
        background: rgba(124,58,237,0.24);
        border-radius: 999px;
      }

      .roadmap-stage-card {
        animation: roadmapCardIn 0.42s cubic-bezier(0.2,0.8,0.2,1) both;
      }

      .roadmap-progress,
      .roadmap-flow-line {
        background-image: linear-gradient(90deg, #6d28d9, #8b5cf6, #c084fc, #6d28d9);
        background-size: 220% 100%;
        animation: roadmapProgressShine 4s linear infinite;
      }

      @keyframes giftCardIn {
        from { opacity: 0; transform: translateY(12px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      @keyframes giftPanelIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }

      .gift-preview-card,
      .gift-list-card {
        animation: giftCardIn 0.42s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      .gift-all-panel {
        animation: giftPanelIn 0.34s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      .gift-view-all-btn {
        box-shadow: 0 10px 24px rgba(109,40,217,0.06);
      }

      .gift-tabs {
        scrollbar-width: none;
      }

      .gift-tabs::-webkit-scrollbar {
        display: none;
      }

      .update-feature-card {
        animation: updateFeatureGlow 3.2s ease-in-out infinite;
      }

      .update-feed-row {
        animation: updateRowIn 0.34s cubic-bezier(0.2,0.8,0.2,1) both;
      }

      .update-detail {
        animation: updateDetailIn 0.24s ease both;
      }

      .updates-feed {
        scrollbar-width: thin;
        scrollbar-color: rgba(124,58,237,0.28) transparent;
      }

      .updates-feed::-webkit-scrollbar {
        width: 8px;
      }

      .updates-feed::-webkit-scrollbar-track {
        background: transparent;
      }

      .updates-feed::-webkit-scrollbar-thumb {
        background: rgba(124,58,237,0.24);
        border-radius: 999px;
        border: 2px solid white;
      }

      .updates-feed::-webkit-scrollbar-thumb:hover {
        background: rgba(124,58,237,0.38);
      }

      .discussion-card {
        animation: discussionCardIn 0.34s cubic-bezier(0.2,0.8,0.2,1) both;
      }

      .discussion-detail {
        animation: updateDetailIn 0.24s ease both;
      }

      .discussion-feed {
        scrollbar-width: thin;
        scrollbar-color: rgba(124,58,237,0.28) transparent;
      }

      .discussion-feed::-webkit-scrollbar {
        width: 8px;
      }

      .discussion-feed::-webkit-scrollbar-track {
        background: transparent;
      }

      .discussion-feed::-webkit-scrollbar-thumb {
        background: rgba(124,58,237,0.24);
        border-radius: 999px;
        border: 2px solid white;
      }

      .discussion-feed::-webkit-scrollbar-thumb:hover {
        background: rgba(124,58,237,0.38);
      }

      .faq-card {
        animation: faqCardIn 0.32s cubic-bezier(0.2,0.8,0.2,1) both;
      }

      .faq-answer {
        animation: faqAnswerIn 0.24s ease both;
      }

      .faq-trust-card {
        transition: border-color 260ms ease, box-shadow 260ms ease, transform 260ms ease;
      }

      .faq-trust-card:hover {
        transform: translateY(-2px);
        border-color: rgba(16,185,129,0.28);
        box-shadow: 0 18px 38px rgba(16,185,129,0.08);
      }

      .supporter-stat-card {
        isolation: isolate;
      }

      .supporters-scroll {
        scrollbar-width: thin;
        scrollbar-color: rgba(124,58,237,0.28) transparent;
      }

      .supporters-scroll::-webkit-scrollbar {
        width: 8px;
      }

      .supporters-scroll::-webkit-scrollbar-track {
        background: transparent;
      }

      .supporters-scroll::-webkit-scrollbar-thumb {
        background: rgba(124,58,237,0.24);
        border-radius: 999px;
        border: 2px solid white;
      }

      .supporters-scroll::-webkit-scrollbar-thumb:hover {
        background: rgba(124,58,237,0.38);
      }

      .tabs-shell {
        overflow-x: auto;
        overflow-y: visible;
        scrollbar-width: none;
      }

      .tabs-shell::-webkit-scrollbar {
        display: none;
      }

      .full-width-soft-tabs {
        transition: box-shadow 0.28s ease, border-color 0.28s ease;
      }

      .full-width-soft-tabs {
        overflow-x: auto;
        overflow-y: visible;
        scrollbar-width: none;
        -webkit-overflow-scrolling: touch;
      }

      .full-width-soft-tabs::-webkit-scrollbar {
        display: none;
      }

      .full-width-soft-tabs:hover {
        border-color: rgba(221,214,254,0.95);
        box-shadow:
          inset 4px 4px 11px rgba(76,29,149,0.05),
          inset -4px -4px 11px rgba(255,255,255,0.96),
          0 12px 30px rgba(76,29,149,0.04);
      }

      @media (max-width: 640px) {
        .full-width-soft-tabs [role="tablist"] {
          min-width: 680px;
        }

        .full-width-soft-tabs {
          overflow-x: auto;
          scrollbar-width: none;
        }

        .full-width-soft-tabs::-webkit-scrollbar {
          display: none;
        }
      }

      .tab-panel {
        scroll-margin-top: 112px;
        animation: tabPanelEnter 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      .stat-card {
        position: relative;
        isolation: isolate;
        overflow: hidden;
        transition: border-color 260ms ease, box-shadow 260ms ease, background-color 260ms ease, transform 260ms ease;
      }

      .stat-card::before,
      .stat-card::after {
        content: "";
        position: absolute;
        pointer-events: none;
      }

      .stat-card::before {
        inset: 0;
        z-index: 0;
        opacity: 0;
        background: linear-gradient(135deg, rgba(var(--stat-rgb), 0.09), rgba(255, 255, 255, 0.9) 48%, rgba(var(--stat-rgb), 0.045));
        transition: opacity 260ms ease;
      }

      .stat-card::after {
        inset-inline: 18px;
        top: 0;
        height: 2px;
        z-index: 0;
        border-radius: 999px;
        opacity: 0;
        transform: scaleX(0.42);
        background: linear-gradient(90deg, transparent, rgba(var(--stat-rgb), 0.78), transparent);
        transition: opacity 260ms ease, transform 260ms ease;
      }

      .stat-card:hover {
        border-color: rgba(var(--stat-rgb), 0.28);
        background-color: rgba(255, 255, 255, 0.98);
        box-shadow: 0 18px 44px rgba(var(--stat-rgb), 0.12);
      }

      .stat-card:hover::before,
      .stat-card:hover::after { opacity: 1; }
      .stat-card:hover::after { transform: scaleX(1); }
      .stat-card:hover .stat-icon { transform: scale(1.055); box-shadow: 0 12px 26px rgba(var(--stat-rgb), 0.13); }
      .stat-card:hover .stat-value { color: rgb(var(--stat-rgb)); }

      .stat-card-violet { --stat-rgb: 109, 40, 217; }

      .ravaj-btn {
        isolation: isolate;
        will-change: transform, box-shadow, border-color, background-color, color;
      }

      .ravaj-btn::before,
      .ravaj-btn::after {
        content: "";
        position: absolute;
        pointer-events: none;
      }

      .ravaj-btn-icon {
        will-change: transform, background-color, color;
      }

      .ravaj-btn-solid {
        border-color: rgba(109, 40, 217, 0.78);
        color: #ffffff;
        background: #6d28d9;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.16), 0 14px 30px rgba(109,40,217,0.20);
      }

      .ravaj-btn-solid::before {
        inset: 0;
        z-index: -1;
        border-radius: inherit;
        background: #5b21b6;
        transform: scaleX(0);
        transform-origin: right;
        transition: transform 360ms cubic-bezier(0.2, 0.85, 0.25, 1);
      }

      .ravaj-btn-solid::after {
        inset: -2px;
        z-index: -2;
        border-radius: inherit;
        background: rgba(109,40,217,0.32);
        opacity: 0;
        filter: blur(14px);
        transition: opacity 280ms ease;
      }

      .ravaj-btn-solid:hover {
        transform: translateY(-2px);
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 22px 56px rgba(109,40,217,0.24);
      }

      .ravaj-btn-solid:hover::before { transform: scaleX(1); }
      .ravaj-btn-solid:hover::after { opacity: 1; }
      .ravaj-btn-solid .ravaj-btn-icon { background: rgba(255,255,255,0.16); color: #ffffff; }
      .ravaj-btn-solid:hover .ravaj-btn-icon { transform: translateX(-3px) rotate(-5deg) scale(1.06); background: rgba(255,255,255,0.22); }
      .ravaj-btn-solid:hover svg { animation: ravajHeartBeat 0.92s ease-in-out infinite; }

      .ravaj-btn-ghost,
      .ravaj-btn-soft {
        border-color: rgba(226, 232, 240, 0.96);
        color: #334155;
        background: rgba(255,255,255,0.94);
        box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
      }

      .ravaj-btn-soft {
        border-color: #ddd6fe;
        color: #6d28d9;
        background: #f5f3ff;
      }

      .ravaj-btn-ghost::before,
      .ravaj-btn-soft::before {
        inset: 0;
        z-index: -1;
        border-radius: inherit;
        background: rgba(109, 40, 217, 0.08);
        opacity: 0;
        transition: opacity 240ms ease;
      }

      .ravaj-btn-ghost:hover,
      .ravaj-btn-soft:hover {
        color: #6d28d9;
        border-color: #d7c7ff;
        background: #ffffff;
        box-shadow: 0 20px 48px rgba(76, 29, 149, 0.14);
        transform: translateY(-1px);
      }

      .ravaj-btn-ghost:hover::before,
      .ravaj-btn-soft:hover::before { opacity: 1; }
      .ravaj-btn-ghost .ravaj-btn-icon,
      .ravaj-btn-soft .ravaj-btn-icon { color: currentColor; background: #f4f1fb; }
      .ravaj-btn-ghost:hover .ravaj-btn-icon,
      .ravaj-btn-soft:hover .ravaj-btn-icon { transform: translateX(-2px) rotate(-4deg) scale(1.05); background: #efe7ff; }

      .ravaj-btn-orange {
        border-color: #fed7aa;
        color: #ea580c;
        background: rgba(255,255,255,0.94);
        box-shadow: 0 12px 26px rgba(249,115,22,0.08);
      }

      .ravaj-btn-orange:hover {
        border-color: #fb923c;
        color: #c2410c;
        box-shadow: 0 24px 62px rgba(249,115,22,0.18);
        transform: translateY(-2px);
      }

      .ravaj-btn-orange .ravaj-btn-icon { color: currentColor; background: #fff3e3; }
      .ravaj-btn-orange:hover .ravaj-btn-icon { transform: rotate(5deg) scale(1.06); background: #ffedd5; }
      /* حالت فعال: تفاوت محسوس ولی در همان تم بنفش، نه زیاد */
      .ravaj-btn-solid.is-active {
        filter: none;
        background: linear-gradient(135deg, #5b21b6 0%, #7c3aed 55%, #9333ea 100%);
        border-color: rgba(255,255,255,0.35);
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.30), 0 0 0 3px rgba(124,58,237,0.14), 0 14px 32px rgba(109,40,217,0.30);
      }
      .ravaj-btn-solid.is-active .ravaj-btn-icon { background: rgba(255,255,255,0.32); box-shadow: 0 0 0 2px rgba(255,255,255,0.18); }
      .ravaj-btn-solid.is-active svg { fill: currentColor; }
      .ravaj-btn-ghost.is-active,
      .ravaj-btn-soft.is-active {
        border-color: #c4b5fd;
        background: #ede9fe;
        color: #6d28d9;
        box-shadow: 0 10px 22px rgba(109,40,217,0.12);
      }
      .ravaj-btn-ghost.is-active .ravaj-btn-icon,
      .ravaj-btn-soft.is-active .ravaj-btn-icon { background: #ffffff; color: #6d28d9; }
      .ravaj-btn-orange.is-active {
        border-color: #fdba74;
        background: #fff7ed;
        color: #c2410c;
        box-shadow: 0 10px 22px rgba(249,115,22,0.12);
      }
      .ravaj-btn:active { transform: translateY(0) scale(0.988); }


      @keyframes ravajMediaInNext {
        from { opacity: 0; transform: translateX(-18px) scale(1.015); filter: blur(4px); }
        to { opacity: 1; transform: translateX(0) scale(1); filter: blur(0); }
      }

      @keyframes ravajMediaInPrev {
        from { opacity: 0; transform: translateX(18px) scale(1.015); filter: blur(4px); }
        to { opacity: 1; transform: translateX(0) scale(1); filter: blur(0); }
      }

      .ravaj-media-frame {
        animation-duration: 420ms;
        animation-timing-function: cubic-bezier(0.2, 0.85, 0.25, 1);
        animation-fill-mode: both;
        will-change: opacity, transform, filter;
      }

      .ravaj-media-frame.from-next { animation-name: ravajMediaInNext; }
      .ravaj-media-frame.from-prev { animation-name: ravajMediaInPrev; }

      .ravaj-media-switch:hover {
        transform: translateY(-1px);
      }

      .ravaj-media-scroll {
        scrollbar-width: thin;
        scrollbar-color: rgba(109, 40, 217, 0.42) rgba(237, 233, 254, 0.72);
        scroll-padding-inline: 0.25rem;
      }

      .ravaj-media-scroll::-webkit-scrollbar {
        height: 9px;
      }

      .ravaj-media-scroll::-webkit-scrollbar-track {
        border-radius: 999px;
        background: rgba(237, 233, 254, 0.72);
      }

      .ravaj-media-scroll::-webkit-scrollbar-thumb {
        border-radius: 999px;
        border: 2px solid rgba(237, 233, 254, 0.72);
        background: rgba(109, 40, 217, 0.45);
      }

      .ravaj-media-scroll::-webkit-scrollbar-thumb:hover {
        background: rgba(109, 40, 217, 0.68);
      }

      .ravaj-media-thumb::after {
        content: "";
        position: absolute;
        inset-inline: 16px;
        bottom: 0;
        height: 2px;
        border-radius: 999px;
        background: linear-gradient(90deg, transparent, rgba(109,40,217,0.86), transparent);
        opacity: 0;
        transform: scaleX(0.35);
        transition: opacity 260ms ease, transform 260ms ease;
      }

      .ravaj-media-thumb:hover::after,
      .ravaj-media-thumb:focus-visible::after {
        opacity: 1;
        transform: scaleX(1);
      }


      @media (max-width: 640px) {
        .section-card {
          border-radius: 1.25rem;
          box-shadow: 0 12px 34px rgba(76,29,149,0.05);
        }

        .ravaj-btn {
          min-height: 44px;
          border-radius: 1rem;
          padding: 0.65rem 0.8rem;
          font-size: 0.78rem;
        }

        .ravaj-btn-icon {
          width: 1.75rem;
          height: 1.75rem;
        }

        .tab-panel {
          scroll-margin-top: 84px;
        }

        .roadmap-track,
        .ravaj-media-scroll,
        .gift-tabs {
          -webkit-overflow-scrolling: touch;
        }

        .roadmap-stage-card {
          width: 220px;
        }

        .gift-preview-card {
          min-height: auto;
        }

        .update-feature-card {
          animation: none;
        }

        .faq-card button {
          align-items: flex-start;
        }

        .discussion-card,
        .supporter-row,
        .update-feed-row {
          animation-duration: 0.26s;
        }
      }

      @media (min-width: 641px) and (max-width: 1023px) {
        .roadmap-stage-card {
          width: 236px;
        }
      }

      @media (min-width: 1280px) {
        .section-card {
          scroll-margin-top: 112px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .section-card,
        .ravaj-btn,
        .ravaj-btn::before,
        .ravaj-btn::after,
        .ravaj-btn-icon,
        .stat-card,
        .stat-card::before,
        .stat-card::after,
        .stat-icon {
          animation: none !important;
          transition: none !important;
        }
      }
    `}</style>
  );
}


export function ActiveTabPanel({ activeTab, slug, supporters, youSupport, campaign }: { activeTab: string; slug?: string; supporters?: CampaignSupportersData | null; youSupport?: boolean; campaign?: HamrahiSummary }) {
  return (
    <div id="tab-panel" className="tab-panel scroll-mt-24 md:scroll-mt-28" dir="rtl">
      {activeTab === "intro" && campaign ? <CampaignOverview item={campaign} /> : null}
      {activeTab === "supporters" ? <SupportersSection slug={slug} liveSupporters={supporters} youSupport={youSupport} /> : null}
      {activeTab === "roadmap" ? <RoadmapSection slug={slug} isOwner={false} /> : null}
      {activeTab === "updates" ? <UpdatesSection slug={slug} isOwner={false} /> : null}
      {activeTab === "discussions" && slug ? <CampaignDiscussions slug={slug} isOwner={false} initialClosed={Boolean(campaign?.discussionsClosed)} /> : null}
    </div>
  );
}

function PersistentDecisionSections({
  selectedPackage,
  onSelectPackage,
  campaignSlug,
  packages,
  paymentEnabled,
  paymentUnavailableLabel,
}: {
  selectedPackage: string;
  onSelectPackage: (id: string) => void;
  campaignSlug?: string;
  packages?: SupportPackage[];
  paymentEnabled?: boolean;
  paymentUnavailableLabel?: string;
}) {
  return (
    <div className="space-y-6" dir="rtl">
      <SupportPackages selectedPackage={selectedPackage} onSelect={onSelectPackage} campaignSlug={campaignSlug} packages={packages} paymentEnabled={paymentEnabled} paymentUnavailableLabel={paymentUnavailableLabel} />
    </div>
  );
}

function HamrahiDetailFunctionalPageContent({ initialItem }: { initialItem: HamrahiSummary }) {
  const params = useParams<{ slug: string }>();
  const [item, setItem] = useState<HamrahiSummary | null | undefined>(initialItem);
  const [loadError, setLoadError] = useState<{ message: string; status: number } | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [interactionSeed, setInteractionSeed] = useState<{ state?: { save: boolean; support: boolean; follow: boolean; vote: boolean }; loggedIn?: boolean } | undefined>(undefined);
  const [rank, setRank] = useState<{ rank: number; total: number } | null>(null);
  const [supporters, setSupporters] = useState<CampaignSupportersData | null>(null);
  const [paymentGatewayAvailable, setPaymentGatewayAvailable] = useState(false);
  const [youSupport, setYouSupport] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("intro");
  const [selectedPackage, setSelectedPackage] = useState("");
  const reportScrollFrameRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (reportScrollFrameRef.current !== null) window.cancelAnimationFrame(reportScrollFrameRef.current);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [params?.slug]);

  useEffect(() => {
    let active = true;
    const slug = params?.slug || initialItem.slug;
    const cancelInitialState = scheduleEffectTask(() => {
      if (!slug) setItem(null);
      else setLoadError(null);
    });
    if (!slug) return cancelInitialState;
    fetch(`/api/hamrahi/${encodeURIComponent(slug)}`, { credentials: "include" })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (response.status === 410) {
          window.location.replace(`/removed/hamrahi/${encodeURIComponent(slug)}`);
          return new Promise<never>(() => undefined);
        }
        if (!response.ok) throw Object.assign(new Error(data.error || "دریافت همراهی ناموفق بود."), { status: response.status });
        return data;
      })
      .then((d) => {
        if (!active) return;
        setItem((d?.item ?? null) as HamrahiSummary | null);
        setInteractionSeed(d?.interaction);
        setRank(d?.rank ?? null);
        setSupporters(d?.supporters ?? null);
        setYouSupport(Boolean(d?.interaction?.state?.support));
        setPaymentGatewayAvailable(Boolean(d?.paymentGatewayAvailable));
      })
      .catch((cause) => {
        if (!active) return;
        const status = Number((cause as { status?: number })?.status) || 500;
        setLoadError({ message: cause instanceof Error ? cause.message : "دریافت همراهی ناموفق بود.", status });
        if (status === 404 || status === 403) setItem(null);
      });
    return () => {
      active = false;
      cancelInitialState();
    };
  }, [initialItem.slug, params?.slug, retryKey]);

  // لینک‌های مستقیم می‌توانند تب مناسب صفحه را باز کنند؛ مثلاً رسید پرداخت، تب همراهان را نمایش می‌دهد.
  useEffect(() => scheduleEffectTask(() => {
    const search = new URLSearchParams(window.location.search);
    const requestedTab = search.get("tab");
    if (requestedTab && tabItems.some((tab) => tab.id === requestedTab)) {
      setActiveTab(requestedTab);
      return;
    }
    if (readDiscussionDeepLinkId()) setActiveTab("discussions");
  }), []);

  useEffect(() => {
    if (!item) return;
    const search = new URLSearchParams(window.location.search);
    const shouldScrollToPanel = search.get("tab") === activeTab
      || (activeTab === "discussions" && Boolean(readDiscussionDeepLinkId()));
    if (!shouldScrollToPanel) return;
    return scheduleEffectTask(() => {
      document.getElementById("tab-panel")?.scrollIntoView({ behavior: "auto", block: "start" });
    });
  }, [activeTab, item]);

  if (item === undefined) {
    return (
      <main dir="rtl" className="grid min-h-screen place-items-center bg-[#fbf9ff] text-slate-900">
        <p className="text-sm font-black text-slate-400">در حال بارگذاری همراهی…</p>
      </main>
    );
  }

  if (!item) {
    return (
      <main dir="rtl" className="min-h-screen bg-[#fbf9ff] px-4 pt-28 text-slate-900 [font-family:var(--font-vazirmatn),var(--font-iransans),Tahoma,sans-serif]">
        <div className="mx-auto max-w-2xl rounded-[2rem] border border-violet-100 bg-white p-6 text-right shadow-[0_20px_70px_rgba(76,29,149,0.075)]">
          <span className="inline-flex rounded-full bg-slate-100 px-4 py-2 text-xs font-black text-slate-500">{loadError?.status === 404 ? "همراهی پیدا نشد" : loadError?.status === 403 ? "همراهی عمومی نیست" : "خطا در دریافت"}</span>
          <h1 className="mt-4 text-2xl font-black text-slate-950">{loadError?.status === 404 ? "این همراهی وجود ندارد" : loadError?.status === 403 ? "امکان نمایش عمومی این همراهی نیست" : "دریافت جزئیات همراهی انجام نشد"}</h1>
          <p className="mt-3 text-sm font-bold leading-8 text-slate-500">{loadError?.message || "ممکن است لینک تغییر کرده باشد."}</p>
          <div className="mt-5 flex flex-wrap items-center justify-start gap-2">
            <Link href="/hamrahi" className="ravaj-back-link ravaj-back-link--wide">
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
              بازگشت به همراهی‌ها
            </Link>
            {loadError && loadError.status >= 500 ? <button type="button" onClick={() => { setItem(undefined); setRetryKey((value) => value + 1); }} className="rounded-2xl border border-violet-200 bg-white px-5 py-3 text-sm font-black text-violet-700">تلاش دوباره</button> : null}
          </div>
        </div>
      </main>
    );
  }

  const handleTabClick = (id: string) => {
    if (reportScrollFrameRef.current !== null) {
      window.cancelAnimationFrame(reportScrollFrameRef.current);
      reportScrollFrameRef.current = null;
    }
    setActiveTab(id);
    // Anchor to the navigation, not the content panel; keep the tab titles visible.
    window.requestAnimationFrame(() => {
      const tabs = document.getElementById("hamrahi-tabs");
      if (!tabs) return;
      const stickyTop = Number.parseFloat(window.getComputedStyle(tabs).top) || 76;
      const target = window.scrollY + tabs.getBoundingClientRect().top - stickyTop - 8;
      window.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
    });
  };

  // Scroll to the STABLE tab bar before mounting another tab. Replacing a tall
  // panel while the page is moving would otherwise cause scroll anchoring jumps.
  const handleFollowReports = () => {
    if (reportScrollFrameRef.current !== null) {
      window.cancelAnimationFrame(reportScrollFrameRef.current);
      reportScrollFrameRef.current = null;
    }

    const tabs = document.getElementById("hamrahi-tabs");
    if (!tabs) {
      setActiveTab("updates");
      return;
    }

    const stickyTop = Number.parseFloat(window.getComputedStyle(tabs).top) || 76;
    const startY = window.scrollY;
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const targetY = Math.max(0, Math.min(maxY, startY + tabs.getBoundingClientRect().top - stickyTop - 8));
    const distance = targetY - startY;

    if (Math.abs(distance) < 12 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.scrollTo({ top: targetY, behavior: "instant" });
      setActiveTab("updates");
      return;
    }

    // Slower cinematic scroll (1.5–2.6s) with gentle acceleration and deceleration.
    const duration = Math.min(2600, Math.max(1500, Math.abs(distance) * 0.8));
    const startAt = window.performance.now();
    const animate = (time: number) => {
      const progress = Math.min(1, (time - startAt) / duration);
      const eased = progress < 0.5
        ? 4 * progress ** 3
        : 1 - (-2 * progress + 2) ** 3 / 2;
      window.scrollTo({ top: startY + distance * eased, behavior: "instant" });

      if (progress < 1) {
        reportScrollFrameRef.current = window.requestAnimationFrame(animate);
      } else {
        reportScrollFrameRef.current = null;
        setActiveTab("updates");
      }
    };
    reportScrollFrameRef.current = window.requestAnimationFrame(animate);
  };

  const handleShare = async () => {
    const shareData = {
      title: item.title,
      text: `جزئیات همراهی با ${item.title} در رواج`,
      url: typeof window !== "undefined" ? window.location.href : "",
    };

    const nav = typeof window !== "undefined" ? window.navigator : undefined;
    if (!nav) return;

    if (typeof nav.share === "function") {
      await nav.share(shareData).catch(() => undefined);
      return;
    }

    if (nav.clipboard && shareData.url) {
      await nav.clipboard.writeText(shareData.url).catch(() => undefined);
    }
  };

  const liveMediaItems = mediaItemsFromCampaign(item);
  const liveSupportPackages = supportPackagesFromCampaign(item);
  const paymentOpen = Boolean(item.lifecycleStatus === "active" && paymentGatewayAvailable && item.daysLeft > 0 && item.goal > 0);
  const paymentUnavailableLabel = (() => {
    if (item.lifecycleStatus === "stop_requested") return "دریافت همراهی تا بررسی درخواست توقف بسته است";
    if (item.lifecycleStatus === "paused") return "دریافت همراهی متوقف شده است";
    if (item.lifecycleStatus === "successful") return "هدف این همراهی محقق شده است";
    if (item.lifecycleStatus === "failed") return "این همراهی بدون رسیدن به هدف پایان یافته است";
    if (["ended", "archived"].includes(item.lifecycleStatus || "") || item.daysLeft <= 0) return "مهلت همراهی پایان یافته است";
    if (["draft", "pending_review", "scheduled"].includes(item.lifecycleStatus || "")) return "این همراهی هنوز برای پرداخت عمومی فعال نشده است";
    if (!paymentGatewayAvailable) return "درگاه فعالی برای پرداخت این همراهی در دسترس نیست";
    return "پرداخت این همراهی در دسترس نیست";
  })();

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#fbf9ff] px-3 pb-8 text-slate-900 sm:px-4 md:px-6 lg:px-8 xl:px-10 [font-family:var(--font-vazirmatn),var(--font-iransans),Tahoma,sans-serif]"
    >
      <RavajInteractionStyles />
      <div className="mx-auto mt-17 w-full max-w-[1600px] space-y-4 py-4 sm:space-y-5 sm:py-6 lg:space-y-6 lg:py-8">
        <EntityBreadcrumb
          items={[
            { label: "خانه", href: "/" },
            { label: "همراهی‌ها", href: "/hamrahi" },
            { label: item.title },
          ]}
        />
        {/* Hero intentionally has no outer white card so the banner blends with the page background. */}
        <section id="hamrahi-top" className="relative overflow-visible scroll-mt-24" dir="rtl">
          <div className="grid gap-4 lg:grid-cols-[minmax(320px,420px)_minmax(0,1fr)] xl:grid-cols-[minmax(360px,470px)_minmax(0,1fr)] 2xl:grid-cols-[minmax(390px,490px)_minmax(0,1fr)]">
            <HeroSummary item={item} onShare={handleShare} initialInteraction={interactionSeed} onSupportChange={setYouSupport} />
            <MediaGallery items={liveMediaItems} />
          </div>
        </section>

        <ProgressStrip item={item} rank={rank} supporters={supporters} youSupport={youSupport} />
        <LinkedCampaignContext item={item} />
        <Tabs activeTab={activeTab} onTabClick={handleTabClick} />
        <ActiveTabPanel activeTab={activeTab} slug={item.slug} supporters={supporters} youSupport={youSupport} campaign={item} />
        <PersistentDecisionSections selectedPackage={selectedPackage} onSelectPackage={setSelectedPackage} campaignSlug={item.slug} packages={liveSupportPackages} paymentEnabled={paymentOpen} paymentUnavailableLabel={paymentUnavailableLabel} />
        <QuestionsSection slug={item.slug} isOwner={false} fundingModel={item.fundingModel} refundPolicy={item.refundPolicy} showFaqContent={false} />
        <FinalCta title={item.title} paymentOpen={paymentOpen} hasPackages={liveSupportPackages.length > 0} onFollowReports={handleFollowReports} />
      </div>
    </main>
  );
}

export default function HamrahiDetailClient({ initialItem }: { initialItem: HamrahiSummary }) {
  return <HamrahiDetailFunctionalPageContent initialItem={initialItem} />;
}
