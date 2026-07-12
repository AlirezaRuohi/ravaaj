"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent, ReactNode } from "react";
import { InteractionButtonsView } from "./InteractionButtons";
import { useEntityInteraction } from "@/lib/hooks/useEntityInteraction";
import { UserAvatar } from "@/components/UserAvatar";
import { getProductFallbackIconText, getProductFallbackIconTone } from "@/lib/product-fallback-icon";
import {
  Award,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Flame,
  Heart,
  MessageCircle,
  Send,
  Share2,
  Box,
  Inbox,
  Tags,
  ThumbsUp,
  Pencil,
  Trash2,
  ShieldCheck,
  Trophy,
  Users,
  Image as ImageIcon,
  Video,
  Play,
  type LucideIcon,
} from "lucide-react";
import { ResilientImage } from "@/components/media/ResilientImage";

export type ProductKind = "website" | "app" | "physical" | "saas" | "ai" | "plugin" | "api" | "mvp" | "digital";
export type ProductStatus = "active" | "beta" | "building" | "ready" | "preorder" | "out-of-stock" | "prototype" | "stopped";
type ActiveTab = "intro" | "faq" | "discussions" | "updates" | "badges" | "similar";

export type ProductImage = {
  src: string;
  alt: string;
  title: string;
};

export type ProductReaction = {
  key: string;
  label: string;
  count: string;
  icon: string;
};

export type ProductVoteOption = {
  key: string;
  label: string;
  count: number;
  icon: string;
};

export type ProductUpdate = {
  id?: string;
  title: string;
  type: string;
  date: string;
  description: string;
};

export type ProductBadge = {
  title: string;
  description?: string;
  imageUrl?: string;
  link?: string;
  type?: string;
};

export type ProductFaqItem = {
  question: string;
  answer: string;
};

export type Discussion = {
  id?: string;
  user: string;
  avatar?: string | null;
  role?: string;
  question: string;
  answer?: string;
  tags?: string[];
  time: string;
  likes: number;
  likedByMe?: boolean;
  isMine?: boolean;
  replies?: DiscussionReply[];
};

export type DiscussionReply = {
  user: string;
  avatar?: string | null;
  role?: string;
  text: string;
  time: string;
  isMine?: boolean;
};

export type SimilarProduct = {
  name: string;
  tagline: string;
  rating: string;
  accent: string;
  slug?: string;
  icon?: string;
  cover?: string;
};

export type ProductDetail = {
  name: string;
  slug: string;
  tagline: string;
  /** توضیح کوتاهِ مخصوص هدر صفحه محصول؛ جدا از معرفی کامل. */
  shortDescription?: string;
  description: string;
  problem?: string;
  solution?: string;
  competitiveAdvantage?: string;
  faq?: ProductFaqItem[];
  kind: ProductKind;
  status: ProductStatus;
  category: string;
  subCategory: string;
  officialUrl: string;
  demoUrl: string;
  /** اگر محصول CTA خاصی دارد، این دو مقدار دکمه اصلی را override می‌کنند. */
  primaryCtaLabel?: string;
  primaryCtaUrl?: string;
  /** متن دکمه رأی‌گیری بالای صفحه. پیش‌فرض: رای دادن به محصول */
  secondaryCtaLabel?: string;
  /** آیکون مستقل محصول؛ برای کارت‌های لندینگ و کنار نام محصول استفاده می‌شود. */
  icon?: string;
  introducedAt: string;
  lastUpdate: string;
  creator: {
    name: string;
    bio: string;
    avatarText: string;
    /** آواتارِ واقعیِ سازنده (عکس آپلودی/لوگو). اگر نباشد، گرادینت + avatarText نمایش داده می‌شود. */
    avatarUrl?: string;
    rating: string;
    followers: string;
    products: string;
    responseRate: string;
    responseTime: string;
  };
  gallery: ProductImage[];
  /** ویدیوی محصول (آپلودی یا لینک) — در گالری کنار تصاویر نمایش داده می‌شود. */
  videoUrl?: string;
  stats: {
    supporters: string;
    followers: string;
    discussions: string;
    rank: string;
  };
  badges: Array<string | ProductBadge>;
  features: string[];
  suitableFor: string[];
  productInfo: { label: string; value: string }[];
  reactions: ProductReaction[];
  /** رأی‌گیری داخل صفحه؛ فعلاً local است و به API وصل نیست. */
  poll?: ProductVoteOption[];
  updates: ProductUpdate[];
  discussions: Discussion[];
  similarProducts: SimilarProduct[];
};

export const defaultProduct: ProductDetail = {
  name: "رزرویار",
  slug: "rezervyar",
  tagline: "وب‌سایت رزرو آنلاین میز برای کافه‌ها و رستوران‌ها",
  shortDescription: "رزرویار به رستوران‌ها و کافه‌ها کمک می‌کند رزرو میزها را آنلاین، ساده و منظم مدیریت کنند. کاربران می‌توانند میز دلخواه خود را انتخاب کنند و بدون تماس تلفنی درخواست رزرو ثبت کنند.",
  description:
    "رزرویار به رستوران‌ها و کافه‌ها کمک می‌کند رزرو میزها را آنلاین، ساده و منظم مدیریت کنند. کاربران می‌توانند میز دلخواه خود را انتخاب کنند، زمان رزرو را ببینند و بدون تماس تلفنی درخواست رزرو ثبت کنند.",
  kind: "website",
  status: "active",
  category: "غذا و رستوران",
  subCategory: "وب‌سایت / سرویس",
  officialUrl: "https://rezervyar.ir",
  demoUrl: "https://rezervyar.ir/demo",
  introducedAt: "۲۸ اردیبهشت ۱۴۰۳",
  lastUpdate: "۱۲ خرداد ۱۴۰۳",
  creator: {
    name: "تیم رزرویار",
    bio: "سازنده ابزارهای ساده برای مدیریت رزرو و ارتباط بهتر رستوران‌ها با مشتریان.",
    avatarText: "RZ",
    rating: "4.8",
    followers: "2.4 هزار",
    products: "3",
    responseRate: "96%",
    responseTime: "2 ساعت",
  },
  // تصاویر را در مسیر public/images/products/rezervyar قرار بده.
  // در Next.js مسیر public با / شروع می‌شود.
  gallery: [
    {
      src: "/images/products/rezervyar/rezervyar-dashboard.png",
      alt: "داشبورد مدیریت رزرویار",
      title: "داشبورد مدیریت رزرو",
    },
    {
      src: "/images/products/rezervyar/rezervyar-search.png",
      alt: "جستجوی رستوران و رزرو میز در رزرویار",
      title: "جستجو و رزرو",
    },
    {
      src: "/images/products/rezervyar/rezervyar-booking-flow.png",
      alt: "فرایند رزرو میز در رزرویار",
      title: "فرایند رزرو",
    },
    {
      src: "/images/products/rezervyar/rezervyar-mobile.png",
      alt: "اپلیکیشن و داشبورد رزرویار",
      title: "نمای موبایل و وب",
    },
    {
      src: "/images/products/rezervyar/rezervyar-analytics.png",
      alt: "گزارش‌ها و تحلیل‌های رزرویار",
      title: "گزارش‌ها و تحلیل‌ها",
    },
    {
      src: "/images/products/rezervyar/rezervyar-notifications.png",
      alt: "امکانات رزرویار برای مشتریان",
      title: "امکانات مشتریان",
    },
  ],
  stats: {
    supporters: "1,873",
    followers: "986",
    discussions: "42",
    rank: "7",
  },
  badges: ["محصول منتخب", "داغ امروز", "پاسخ‌گویی بالا"],
  features: [
    "رزرو آنلاین میز بدون تماس تلفنی",
    "نمایش ظرفیت میزها و زمان‌های آزاد",
    "یادآوری خودکار رزرو برای مشتری",
    "داشبورد مدیریت درخواست‌ها برای رستوران",
    "گزارش ساده از رزروها و مشتریان",
    "قابل استفاده برای کافه‌ها، رستوران‌ها و فودکورت‌ها",
  ],
  suitableFor: [
    "کافه‌ها و رستوران‌ها",
    "صاحبان کسب‌وکارهای غذایی",
    "مشتریانی که رزرو سریع می‌خواهند",
    "تیم‌هایی که رزرو تلفنی را سخت مدیریت می‌کنند",
  ],
  productInfo: [
    { label: "نوع محصول", value: "وب‌سایت / سرویس" },
    { label: "دسته‌بندی", value: "غذا و رستوران" },
    { label: "وضعیت", value: "فعال" },
    { label: "مدل دسترسی", value: "رایگان برای کاربران / اشتراک برای کسب‌وکارها" },
    { label: "لینک رسمی", value: "rezervyar.ir" },
    { label: "زبان", value: "فارسی" },
    { label: "معرفی در رواج", value: "۲۸ اردیبهشت ۱۴۰۳" },
    { label: "آخرین آپدیت", value: "۱۲ خرداد ۱۴۰۳" },
  ],
  reactions: [
    { key: "interesting", label: "جالبه", count: "2,431", icon: "😍" },
    { key: "use", label: "استفاده می‌کنم", count: "1,336", icon: "👍" },
    { key: "want", label: "می‌خوامش", count: "893", icon: "🙌" },
    { key: "later", label: "بعداً بررسی می‌کنم", count: "762", icon: "⏱" },
    { key: "more", label: "اطلاعات بیشتری می‌خوام", count: "564", icon: "ℹ️" },
  ],
  poll: [
    { key: "recommend", label: "پیشنهادش می‌کنم", count: 128, icon: "🔥" },
    { key: "useful", label: "برای من کاربردی است", count: 96, icon: "👍" },
    { key: "review", label: "نیاز به بررسی دارد", count: 54, icon: "🔎" },
    { key: "more-info", label: "اطلاعات بیشتری می‌خواهم", count: 42, icon: "💬" },
  ],
  updates: [
    {
      title: "افزودن امکان یادآوری خودکار رزروها",
      type: "ویژگی جدید",
      date: "۱۲ خرداد ۱۴۰۳",
      description: "حالا مشتریان قبل از زمان رزرو، پیام یادآوری دریافت می‌کنند.",
    },
    {
      title: "بهبود سرعت صفحه جستجوی رستوران‌ها",
      type: "بهبود عملکرد",
      date: "۴ خرداد ۱۴۰۳",
      description: "نتایج جستجو سریع‌تر نمایش داده می‌شوند و فیلترها روان‌تر کار می‌کنند.",
    },
    {
      title: "اضافه شدن گزارش هفتگی رزروها برای مدیران",
      type: "گزارش",
      date: "۲۹ اردیبهشت ۱۴۰۳",
      description: "مدیران می‌توانند خلاصه رزروها، لغوها و ساعت‌های شلوغ را ببینند.",
    },
  ],
  discussions: [
    {
      user: "سارا محمدی",
      role: "کاربر",
      question: "آیا امکان رزرو برای چند نفر یا منوهای مختلف وجود دارد؟",
      answer:
        "بله، در نسخه جدید امکان ثبت تعداد نفرات و توضیحات رزرو اضافه شده و برای هر رزرو یادداشت جداگانه هم می‌توانید داشته باشید.",
      tags: ["سوال"],
      likes: 12,
      time: "2 ساعت پیش",
    },
    {
      user: "علی رضایی",
      role: "صاحب کافه",
      question: "برای کافه‌های کوچک هم مناسب است یا بیشتر برای رستوران‌های بزرگ طراحی شده؟",
      tags: ["سوال"],
      likes: 8,
      time: "دیروز",
    },
    {
      user: "تیم رزرویار",
      role: "سازنده",
      question: "اگر سوالی درباره راه‌اندازی رزرویار دارید، همین‌جا بپرسید تا راهنمایی کنیم.",
      tags: ["پشتیبانی"],
      likes: 5,
      time: "3 روز پیش",
    },
  ],
  similarProducts: [
    { name: "میزینو", tagline: "سیستم رزرو آنلاین رستوران", rating: "4.6", accent: "from-violet-500 to-purple-600" },
    { name: "کافه‌بوک", tagline: "مدیریت سفارش و میز کافه", rating: "4.4", accent: "from-emerald-500 to-teal-600" },
    { name: "رستوران‌یار", tagline: "ابزار مدیریت ارتباط با مشتری", rating: "4.3", accent: "from-orange-400 to-rose-500" },
  ],
};

export const kindLabel: Record<ProductKind, string> = {
  website: "وب‌سایت / سرویس",
  app: "اپلیکیشن",
  physical: "محصول فیزیکی",
  saas: "SaaS",
  ai: "ابزار هوش مصنوعی",
  plugin: "افزونه / پلاگین",
  api: "API / ابزار توسعه‌دهندگان",
  mvp: "MVP / نمونه اولیه",
  digital: "محصول دیجیتال",
};

export const statusLabel: Record<ProductStatus, string> = {
  active: "فعال",
  beta: "بتا",
  building: "در حال ساخت",
  ready: "آماده عرضه",
  preorder: "در انتظار عرضه",
  "out-of-stock": "ناموجود",
  prototype: "نمونه اولیه",
  stopped: "متوقف شده",
};


function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function getDefaultPrimaryCta(_kind: ProductKind, _status?: ProductStatus) {
  return "مشاهده محصول";
}

function getPrimaryCta(_product: ProductDetail) {
  return "مشاهده محصول";
}

function normalizeExternalUrl(value: string | undefined) {
  const url = (value || "").trim();
  if (!url) return "#";
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
  if (url.startsWith("//")) return `https:${url}`;
  return `https://${url.replace(/^\/+/, "")}`;
}

function getPrimaryCtaUrl(product: ProductDetail) {
  return normalizeExternalUrl(product.demoUrl || product.primaryCtaUrl || product.officialUrl);
}

function ProductGallery({ images, videoUrl }: { images: ProductImage[]; videoUrl?: string }) {
  const hasVideo = Boolean(videoUrl && videoUrl.trim());
  const hasImages = images.length > 0;
  const [activeIndex, setActiveIndex] = useState(0);
  const [mediaMode, setMediaMode] = useState<"image" | "video">(hasImages ? "image" : "video");
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStartX = useRef<number | null>(null);
  const dragStartY = useRef<number | null>(null);
  const dragDeltaX = useRef(0);
  const dragMode = useRef<"horizontal" | "vertical" | null>(null);
  const activePointerId = useRef<number | null>(null);
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const thumbnailsRef = useRef<HTMLDivElement | null>(null);
  const totalImages = images.length;
  // هنگام کشیدن، track باید دقیقاً هم‌جهت با حرکت دست/موس حرکت کند؛
  // تصمیم نهایی برای رفتن به اسلاید بعدی/قبلی جداگانه در finishDragging انجام می‌شود.
  const displayedDragOffset = isDragging ? dragOffset * 0.92 : dragOffset;
  const showVideo = mediaMode === "video" && hasVideo;
  const posterSrc = images[0]?.src;

  useEffect(() => {
    if (mediaMode !== "image") return;
    const activeThumbnail = thumbnailsRef.current?.querySelector<HTMLButtonElement>(`[data-gallery-thumb="${activeIndex}"]`);
    activeThumbnail?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [activeIndex, mediaMode]);

  const goToPrevious = () => {
    if (!totalImages) return;
    setActiveIndex((current) => (current === 0 ? totalImages - 1 : current - 1));
  };

  const goToNext = () => {
    if (!totalImages) return;
    setActiveIndex((current) => (current === totalImages - 1 ? 0 : current + 1));
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (showVideo || totalImages < 2) return;

    const target = event.target as HTMLElement;
    if (target.closest("button,a")) return;

    dragStartX.current = event.clientX;
    dragStartY.current = event.clientY;
    dragDeltaX.current = 0;
    dragMode.current = null;
    activePointerId.current = event.pointerId;
    setDragOffset(0);
    setIsDragging(false);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null || dragStartY.current === null) return;
    if (activePointerId.current !== null && event.pointerId !== activePointerId.current) return;

    const nextDeltaX = event.clientX - dragStartX.current;
    const nextDeltaY = event.clientY - dragStartY.current;
    const absDeltaX = Math.abs(nextDeltaX);
    const absDeltaY = Math.abs(nextDeltaY);

    if (dragMode.current === null) {
      if (absDeltaX < 8 && absDeltaY < 8) return;

      if (absDeltaY > absDeltaX) {
        dragMode.current = "vertical";
        setIsDragging(false);
        setDragOffset(0);
        return;
      }

      dragMode.current = "horizontal";
      setIsDragging(true);
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
    }

    if (dragMode.current !== "horizontal") return;

    event.preventDefault();
    dragDeltaX.current = nextDeltaX;
    setDragOffset(nextDeltaX);
  };

  const finishDragging = (event?: PointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null) return;

    const dragThreshold = Math.max(48, (sliderRef.current?.clientWidth ?? 0) * 0.12);
    const delta = dragDeltaX.current;
    const wasHorizontalDrag = dragMode.current === "horizontal";

    if (event && activePointerId.current !== null && event.currentTarget.hasPointerCapture(activePointerId.current)) {
      event.currentTarget.releasePointerCapture(activePointerId.current);
    }

    dragStartX.current = null;
    dragStartY.current = null;
    dragDeltaX.current = 0;
    dragMode.current = null;
    activePointerId.current = null;
    setIsDragging(false);
    setDragOffset(0);

    if (wasHorizontalDrag && Math.abs(delta) > dragThreshold) {
      if (delta < 0) {
        goToPrevious();
      } else {
        goToNext();
      }
    }
  };

  return (
    <section className="flex h-full min-w-0 select-none flex-col rounded-[1.5rem] border border-purple-100 bg-white p-2.5 shadow-[0_14px_38px_rgba(88,28,135,0.07)] sm:rounded-[2rem] sm:p-3 sm:shadow-[0_18px_55px_rgba(88,28,135,0.08)]" dir="rtl">
      {hasVideo && hasImages ? (
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700 ring-1 ring-violet-100">
            <ImageIcon className="h-4 w-4" />
            {totalImages.toLocaleString("fa-IR")} تصویر · ۱ ویدیو
          </span>
          <div className="inline-flex rounded-full border border-violet-100 bg-white p-1 text-[11px] font-black shadow-sm">
            <button
              type="button"
              onClick={() => setMediaMode("image")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 transition-colors duration-300",
                mediaMode === "image" ? "bg-violet-700 text-white shadow-[0_8px_18px_rgba(109,40,217,0.16)]" : "text-slate-500 hover:text-violet-700",
              )}
            >
              <ImageIcon className="h-4 w-4" /> تصاویر
            </button>
            <button
              type="button"
              onClick={() => setMediaMode("video")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 transition-colors duration-300",
                mediaMode === "video" ? "bg-violet-700 text-white shadow-[0_8px_18px_rgba(109,40,217,0.16)]" : "text-slate-500 hover:text-violet-700",
              )}
            >
              <Video className="h-4 w-4" /> ویدیو
            </button>
          </div>
        </div>
      ) : null}
      <div
        ref={sliderRef}
        className={cn(
          "relative aspect-[16/9] min-h-[220px] w-full flex-none overflow-hidden rounded-[1.25rem] bg-gradient-to-br from-[#170a3a] via-[#35117b] to-[#7c3aed] sm:min-h-[330px] sm:rounded-[1.55rem] md:min-h-[400px] lg:aspect-auto lg:min-h-[430px] lg:flex-1 xl:min-h-[480px]",
          totalImages > 1 && "cursor-grab touch-pan-y active:cursor-grabbing",
          isDragging && "cursor-grabbing",
        )}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDragging}
        onPointerCancel={finishDragging}
        onPointerLeave={finishDragging}
      >
        {showVideo ? (
          <video
            key="product-video"
            className="absolute inset-0 h-full w-full bg-slate-950 object-contain"
            controls
            playsInline
            preload="metadata"
            poster={posterSrc || undefined}
          >
            <source src={videoUrl} />
            مرورگر شما از نمایش ویدیو پشتیبانی نمی‌کند.
          </video>
        ) : totalImages > 0 ? (
          <div
            dir="ltr"
            className={cn(
              "absolute inset-0 flex w-full flex-row-reverse will-change-transform",
              isDragging
                ? "transition-transform duration-100 ease-out"
                : "transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
            )}
            style={{ transform: `translate3d(calc(${activeIndex * 100}% + ${displayedDragOffset}px), 0, 0)` }}
          >
            {images.map((image) => (
              <div key={image.src} className="relative h-full w-full shrink-0 overflow-hidden">
                <ResilientImage
                  src={image.src}
                  alt={image.alt}
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 lg:scale-[1.08] xl:scale-[1.1]"
                  draggable={false}
                  onDragStart={(event) => event.preventDefault()}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="absolute inset-0 grid place-items-center text-center text-white">
            <div>
              <Box className="mx-auto h-12 w-12" />
              <p className="mt-3 text-sm font-black">تصویر محصول را اینجا قرار بده</p>
            </div>
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent" />

        <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-black text-violet-700 shadow-[0_10px_24px_rgba(15,23,42,0.12)] sm:right-4 sm:top-4 sm:px-4 sm:py-2 sm:text-xs">
          {showVideo ? <Video className="h-3.5 w-3.5" /> : null}
          {showVideo ? "ویدیوی محصول" : "پیش‌نمایش محصول"}
        </span>
        {!showVideo ? (
          <span className="absolute left-3 top-3 rounded-full bg-slate-950/80 px-2.5 py-1.5 text-[11px] font-black text-white sm:left-4 sm:top-4 sm:px-3 sm:text-xs">
            {totalImages > 0 ? `${activeIndex + 1}/${totalImages}` : "0/0"}
          </span>
        ) : null}

        {!showVideo ? (
          <>
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            goToPrevious();
          }}
          disabled={totalImages < 2}
          className="absolute right-3 top-1/2 z-20 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl bg-white/95 text-violet-700 shadow-[0_10px_24px_rgba(15,23,42,0.14)] backdrop-blur transition-all duration-300 hover:-translate-y-1/2 hover:scale-105 hover:bg-violet-600 hover:text-white focus:outline-none focus:ring-4 focus:ring-violet-200 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40 sm:right-4 sm:h-11 sm:w-11 sm:rounded-2xl"
          aria-label="تصویر قبلی"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            goToNext();
          }}
          disabled={totalImages < 2}
          className="absolute left-3 top-1/2 z-20 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl bg-white/95 text-violet-700 shadow-[0_10px_24px_rgba(15,23,42,0.14)] backdrop-blur transition-all duration-300 hover:-translate-y-1/2 hover:scale-105 hover:bg-violet-600 hover:text-white focus:outline-none focus:ring-4 focus:ring-violet-200 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40 sm:left-4 sm:h-11 sm:w-11 sm:rounded-2xl"
          aria-label="تصویر بعدی"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-slate-950/45 px-2.5 py-2 backdrop-blur">
          {images.map((image, index) => (
            <button
              key={`${image.src}-dot`}
              type="button"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                setActiveIndex(index);
              }}
              className={cn(
                "h-2 cursor-pointer rounded-full transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-white/70",
                activeIndex === index ? "w-6 bg-white" : "w-2 bg-white/55 hover:bg-white/90",
              )}
              aria-label={`نمایش تصویر ${index + 1}`}
            />
          ))}
        </div>
          </>
        ) : null}
      </div>

      <div
        ref={thumbnailsRef}
        className="mt-2 flex min-h-[96px] shrink-0 snap-x items-center gap-2 overflow-x-auto overscroll-x-contain px-1 py-3 pb-3 [scrollbar-color:#a78bfa_#f1f5f9] [scrollbar-width:thin] sm:mt-3 sm:min-h-[132px] sm:gap-3 sm:py-5 sm:pb-4 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-slate-100 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-violet-300 [&::-webkit-scrollbar-thumb:hover]:bg-violet-400"
      >
        {hasVideo ? (
          <button
            type="button"
            onClick={() => setMediaMode("video")}
            className={cn(
              "group/vthumb relative h-16 w-28 shrink-0 snap-start cursor-pointer overflow-hidden rounded-xl border bg-slate-900 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_14px_32px_rgba(88,28,135,0.16)] focus:outline-none focus:ring-4 focus:ring-violet-100 sm:h-24 sm:w-40 sm:rounded-2xl",
              showVideo
                ? "border-violet-500 shadow-[0_14px_34px_rgba(109,40,217,0.18)] ring-4 ring-violet-100"
                : "border-slate-200 hover:border-violet-300 hover:ring-4 hover:ring-violet-50",
            )}
            aria-label="ویدیوی محصول"
          >
            {posterSrc ? (
              <ResilientImage src={posterSrc} alt="ویدیوی محصول" className="h-full w-full object-cover object-center opacity-80" draggable={false} />
            ) : null}
            <span className="absolute inset-0 grid place-items-center bg-slate-950/35">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-white/92 text-violet-700 shadow-sm transition duration-300 group-hover/vthumb:scale-110">
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              </span>
            </span>
          </button>
        ) : null}
        {images.map((image, index) => (
          <button
            key={image.src}
            type="button"
            data-gallery-thumb={index}
            onClick={() => { setMediaMode("image"); setActiveIndex(index); }}
            className={cn(
              "h-16 w-28 shrink-0 snap-start cursor-pointer overflow-hidden rounded-xl border bg-white p-1 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_14px_32px_rgba(88,28,135,0.16)] focus:outline-none focus:ring-4 focus:ring-violet-100 sm:h-24 sm:w-40 sm:rounded-2xl sm:p-1.5",
              !showVideo && activeIndex === index
                ? "border-violet-500 shadow-[0_14px_34px_rgba(109,40,217,0.18)] ring-4 ring-violet-100"
                : "border-slate-200 hover:border-violet-300 hover:ring-4 hover:ring-violet-50",
            )}
            aria-label={image.title}
          >
            <ResilientImage src={image.src} alt={image.alt} className="h-full w-full rounded-xl object-cover object-center" draggable={false} />
          </button>
        ))}
      </div>
    </section>
  );
}

function ProductFallbackIcon({ name, slug }: { name: string; slug: string }) {
  const tone = getProductFallbackIconTone(slug || name);
  const label = getProductFallbackIconText(name);

  return (
    <div
      className={cn(
        "relative grid h-16 w-16 shrink-0 place-items-center self-center overflow-hidden rounded-[20px] text-2xl font-black sm:h-20 sm:w-20 sm:rounded-[24px] sm:text-3xl",
        tone.root,
        tone.shadow,
        tone.ring,
      )}
      aria-label={`آیکون پیش‌فرض ${name}`}
      title="آیکون پیش‌فرض محصول"
    >
      <span className={cn("pointer-events-none absolute inset-0", tone.overlay)} />
      <span className="relative z-10 drop-shadow-sm">{label}</span>
    </div>
  );
}

function ProductHeroCard({ product, onVoteClick, hasVoted, interaction }: { product: ProductDetail; onVoteClick: () => void; hasVoted: boolean; interaction: ReturnType<typeof useEntityInteraction> }) {
  const productIconSrc = product.icon || product.gallery.find((item) => item.src)?.src || "";

  return (
    <section className="flex h-full min-w-0 flex-col rounded-[1.5rem] border border-purple-100 bg-white p-4 text-right shadow-[0_14px_38px_rgba(88,28,135,0.07)] sm:rounded-[2rem] sm:p-5 sm:shadow-[0_18px_55px_rgba(88,28,135,0.08)]" dir="rtl">
      <div className="flex flex-wrap items-center justify-start gap-2.5 sm:gap-3">
        <Badge icon={Tags}>{kindLabel[product.kind]}</Badge>
        <StatusPill status={product.status} />
        <Badge icon={Flame} tone="amber">داغ امروز</Badge>
      </div>

      <div className="mt-6 flex items-center gap-3 sm:mt-8 sm:gap-4">
        {productIconSrc ? (
          <div className="grid h-16 w-16 shrink-0 self-center place-items-center overflow-hidden rounded-[20px] bg-white p-1.5 shadow-[0_14px_30px_rgba(109,40,217,0.16)] ring-1 ring-violet-100/80 sm:h-20 sm:w-20 sm:rounded-[24px] sm:p-2 sm:shadow-[0_18px_38px_rgba(109,40,217,0.18)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={productIconSrc} alt={`آیکون ${product.name}`} className="h-full w-full rounded-[16px] object-contain sm:rounded-[20px]" />
          </div>
        ) : (
          <ProductFallbackIcon name={product.name} slug={product.slug} />
        )}
        <div className="min-w-0 flex-1 text-right">
          <h1 className="text-[30px] font-black leading-tight tracking-tight text-slate-950 sm:text-[36px] xl:text-[48px]">{product.name}</h1>
          <p className="mt-2 max-w-full text-[14px] font-black leading-7 text-slate-600 sm:mt-3 sm:text-[16px] xl:text-[18px]">{product.tagline}</p>
        </div>
      </div>

      {product.shortDescription ? (
        <p className="mt-4 text-[13px] font-semibold leading-7 text-slate-500 sm:mt-5 sm:text-[14px] sm:leading-8 xl:text-[15px]">{product.shortDescription}</p>
      ) : null}

      <div className="mt-5 grid grid-cols-1 gap-2 text-sm font-bold text-slate-600 sm:mt-6 sm:grid-cols-2 sm:gap-3">
        <InfoPill label="سازنده" value={product.creator.name} />
        <InfoPill label="معرفی شده" value={product.introducedAt} />
        <InfoPill label="آخرین آپدیت" value={product.lastUpdate} />
        <InfoPill label="دسته‌بندی" value={product.category} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:mt-6">
        <a
          href={getPrimaryCtaUrl(product)}
          target="_blank"
          rel="noreferrer"
          className="group relative inline-flex h-14 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 px-5 text-sm font-black text-white no-underline shadow-[0_8px_20px_rgba(109,40,217,0.16)] transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.02] hover:shadow-[0_12px_26px_rgba(109,40,217,0.20)] active:translate-y-0 active:scale-[0.98] focus:outline-none focus:ring-4 focus:ring-violet-200"
        >
          <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
          <ExternalLink className="relative z-10 h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:rotate-12" />
          <span className="relative z-10">{getPrimaryCta(product)}</span>
        </a>
        <button
          type="button"
          onClick={onVoteClick}
          aria-pressed={hasVoted}
          className={cn(
            "group relative inline-flex h-14 min-w-0 cursor-pointer items-center justify-center gap-2.5 overflow-hidden rounded-2xl border px-4 text-sm font-black whitespace-nowrap transition-all duration-300 ease-out active:translate-y-0 active:scale-[0.98] focus:outline-none focus:ring-4 sm:px-5",
            hasVoted
              ? "border-violet-300 bg-violet-100 text-violet-700 shadow-[0_8px_20px_rgba(109,40,217,0.10)] hover:-translate-y-0.5 hover:bg-violet-200 hover:shadow-[0_12px_26px_rgba(109,40,217,0.14)] focus:ring-violet-100"
              : "border-violet-200 bg-white text-violet-700 shadow-[0_8px_20px_rgba(109,40,217,0.10)] hover:-translate-y-1 hover:scale-[1.015] hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800 hover:shadow-[0_14px_30px_rgba(109,40,217,0.18)] focus:ring-violet-100",
          )}
        >
          {!hasVoted && (
            <>
              <span className="pointer-events-none absolute -right-8 top-1/2 h-20 w-20 -translate-y-1/2 rounded-full bg-violet-100/70 blur-2xl transition-transform duration-500 group-hover:scale-125" />
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-violet-100/80 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
            </>
          )}
          <span
            className={cn(
              "relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-xl transition-all duration-300",
              hasVoted
                ? "bg-white text-violet-600 shadow-sm ring-1 ring-violet-200 group-hover:scale-105"
                : "bg-violet-600 text-white shadow-[0_8px_18px_rgba(109,40,217,0.18)] group-hover:-translate-y-0.5 group-hover:rotate-6 group-hover:scale-105",
            )}
          >
            {hasVoted ? <CheckCircle2 className="h-4 w-4" /> : <ThumbsUp className="h-4 w-4" />}
          </span>
          <span className="relative z-10 min-w-0 truncate whitespace-nowrap">{hasVoted ? "رأی شما ثبت شد" : "رای دادن"}</span>
        </button>
      </div>

      <div className="mt-3 lg:mt-3">
        <InteractionButtonsView {...interaction} />
      </div>
    </section>
  );
}

function Badge({ children, icon: Icon, tone = "violet" }: { children: ReactNode; icon: typeof Tags; tone?: "violet" | "green" | "amber" }) {
  const wrapperTone = {
    violet: "border-violet-200/55 bg-[linear-gradient(180deg,rgba(250,247,255,0.98),rgba(245,243,255,0.95))] text-violet-700 shadow-[0_8px_20px_rgba(124,58,237,0.07)]",
    green: "border-emerald-200/55 bg-[linear-gradient(180deg,rgba(244,253,248,0.98),rgba(236,253,245,0.95))] text-emerald-700 shadow-[0_8px_20px_rgba(5,150,105,0.07)]",
    amber: "border-amber-200/55 bg-[linear-gradient(180deg,rgba(255,252,242,0.98),rgba(255,248,228,0.95))] text-amber-700 shadow-[0_8px_20px_rgba(217,119,6,0.07)]",
  } as const;

  const iconTone = {
    violet: "bg-white/85 text-violet-600 ring-violet-200/70",
    green: "bg-white/85 text-emerald-600 ring-emerald-200/70",
    amber: "bg-white/80 text-amber-600 ring-amber-200/70",
  } as const;

  return (
    <span
      className={cn(
        "inline-flex min-h-9 items-center justify-center gap-1.5 overflow-hidden rounded-full border px-2.5 py-1.5 text-xs font-black leading-none whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 sm:min-h-9 sm:px-2.5",
        wrapperTone[tone],
      )}
      dir="rtl"
    >
      <span className="relative z-10 pt-px">{children}</span>
      <span className={cn("relative z-10 grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full ring-1", iconTone[tone])}>
        <Icon className="h-3.5 w-3.5" />
      </span>
    </span>
  );
}

function StatusPill({ status, compact = false }: { status: ProductStatus; compact?: boolean }) {
  const text = statusLabel[status];
  const tone = {
    active: {
      root: "border-emerald-200/65 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(236,253,245,0.95))] text-emerald-700 shadow-[0_8px_22px_rgba(5,150,105,0.08)]",
      icon: "bg-[linear-gradient(180deg,#34d399,#059669)] shadow-[0_6px_14px_rgba(5,150,105,0.20)]",
      shimmer: "via-emerald-300/20",
    },
    beta: {
      root: "border-sky-200/65 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(240,249,255,0.95))] text-sky-700 shadow-[0_8px_22px_rgba(2,132,199,0.08)]",
      icon: "bg-[linear-gradient(180deg,#38bdf8,#0284c7)] shadow-[0_6px_14px_rgba(2,132,199,0.20)]",
      shimmer: "via-sky-300/20",
    },
    building: {
      root: "border-amber-200/65 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(255,251,235,0.95))] text-amber-700 shadow-[0_8px_22px_rgba(217,119,6,0.08)]",
      icon: "bg-[linear-gradient(180deg,#fbbf24,#d97706)] shadow-[0_6px_14px_rgba(217,119,6,0.20)]",
      shimmer: "via-amber-300/20",
    },
    ready: {
      root: "border-violet-200/68 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(247,244,255,0.95))] text-violet-700 shadow-[0_8px_22px_rgba(124,58,237,0.08)]",
      icon: "bg-[linear-gradient(180deg,#9b6bff,#7c3aed)] shadow-[0_6px_14px_rgba(124,58,237,0.22)]",
      shimmer: "via-violet-300/20",
    },
    preorder: {
      root: "border-fuchsia-200/65 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(253,244,255,0.95))] text-fuchsia-700 shadow-[0_8px_22px_rgba(192,38,211,0.08)]",
      icon: "bg-[linear-gradient(180deg,#e879f9,#c026d3)] shadow-[0_6px_14px_rgba(192,38,211,0.20)]",
      shimmer: "via-fuchsia-300/20",
    },
    "out-of-stock": {
      root: "border-slate-200/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(248,250,252,0.95))] text-slate-600 shadow-[0_8px_22px_rgba(15,23,42,0.06)]",
      icon: "bg-[linear-gradient(180deg,#94a3b8,#64748b)] shadow-[0_6px_14px_rgba(100,116,139,0.18)]",
      shimmer: "via-slate-300/20",
    },
    prototype: {
      root: "border-orange-200/65 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(255,247,237,0.95))] text-orange-700 shadow-[0_8px_22px_rgba(234,88,12,0.08)]",
      icon: "bg-[linear-gradient(180deg,#fb923c,#ea580c)] shadow-[0_6px_14px_rgba(234,88,12,0.20)]",
      shimmer: "via-orange-300/20",
    },
    stopped: {
      root: "border-rose-200/65 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(255,241,242,0.95))] text-rose-700 shadow-[0_8px_22px_rgba(225,29,72,0.08)]",
      icon: "bg-[linear-gradient(180deg,#fb7185,#e11d48)] shadow-[0_6px_14px_rgba(225,29,72,0.20)]",
      shimmer: "via-rose-300/20",
    },
  } as const;

  const current = tone[status] ?? tone.ready;

  return (
    <span
      className={cn(
        "group relative inline-flex items-center justify-center gap-1.5 overflow-hidden rounded-full border font-black leading-none whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5",
        compact ? "min-h-8 px-2 py-1 text-[11px]" : "min-h-9 px-2.5 py-1.5 text-xs",
        current.root,
      )}
      dir="rtl"
    >
      <span className={cn("pointer-events-none absolute inset-y-[-1px] z-0 w-1/2 translate-x-[140%] bg-gradient-to-r from-transparent to-transparent opacity-0 blur-[1px]", current.shimmer)} style={{ animation: "statusSoftShimmer 3.1s ease-in-out infinite" }} />
      <span className="relative z-10 pt-px">{text}</span>
      <span className={cn("relative z-10 grid shrink-0 place-items-center rounded-full text-white ring-1 ring-white/45", compact ? "h-5 w-5" : "h-[22px] w-[22px]", current.icon)}>
        <CheckCircle2 className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
      </span>
      <style jsx>{`\n        @keyframes statusSoftShimmer {\n          0%, 56%, 100% { opacity: 0; transform: translateX(140%); }\n          70% { opacity: 1; }\n          88% { opacity: 0; transform: translateX(-140%); }\n        }\n      `}</style>
    </span>
  );
}

function isProductInfoDate(label: string) {
  return label === "معرفی در رواج" || label === "آخرین آپدیت";
}

function ProductInfoCard({ product }: { product: ProductDetail }) {
  return (
    <section className="rounded-[1.5rem] border border-violet-100 bg-gradient-to-br from-white via-violet-50/45 to-sky-50/35 p-3.5 text-right shadow-[0_14px_38px_rgba(88,28,135,0.06)] ring-1 ring-violet-100/70 sm:rounded-[1.75rem] sm:p-4 sm:shadow-[0_18px_55px_rgba(88,28,135,0.07)]" dir="rtl">
      <h2 className="mb-3 text-base font-black text-slate-950">اطلاعات محصول</h2>
      <div>
        {product.productInfo.map((item) => (
          <ProductInfoRow key={item.label} item={item} product={product} />
        ))}
      </div>
    </section>
  );
}

function ProductInfoRow({ item, product }: { item: ProductDetail["productInfo"][number]; product: ProductDetail }) {
  const isOfficialLink = item.label === "لینک رسمی";
  const isStatus = item.label === "وضعیت";
  const isDate = isProductInfoDate(item.label);

  return (
    <div className="flex flex-col items-start gap-1.5 border-b border-slate-200/70 px-2.5 py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-3">
      <span className="shrink-0 text-xs font-black text-slate-400">{item.label}</span>
      {isStatus ? (
        <span
          className={cn(
            "inline-flex items-center gap-1.5 text-xs font-black sm:text-[13px]",
            product.status === "active" && "text-emerald-600",
            product.status === "beta" && "text-sky-600",
            product.status === "ready" && "text-violet-600",
            product.status === "building" && "text-amber-600",
            product.status === "preorder" && "text-fuchsia-600",
            product.status === "out-of-stock" && "text-slate-500",
            product.status === "prototype" && "text-orange-600",
            product.status === "stopped" && "text-rose-600",
          )}
        >
          <CheckCircle2 className="h-4 w-4" />
          {item.value}
        </span>
      ) : isOfficialLink ? (
        <a
          href={normalizeExternalUrl(product.officialUrl || item.value)}
          target="_blank"
          rel="noreferrer"
          className="group/infoLink inline-flex max-w-full items-center gap-1.5 rounded-xl bg-sky-50 px-2.5 py-1.5 text-left text-xs font-black text-sky-700 no-underline transition-colors duration-200 hover:bg-sky-100 hover:text-sky-800 focus:outline-none focus:ring-2 focus:ring-sky-100 sm:max-w-[220px] sm:text-[13px]"
          dir="ltr"
        >
          <span className="min-w-0 truncate">{item.value}</span>
          <ExternalLink className="h-4 w-4 shrink-0 opacity-85 transition-transform duration-200 group-hover/infoLink:-translate-y-0.5 group-hover/infoLink:translate-x-0.5" />
        </a>
      ) : isDate ? (
        <span className="max-w-full text-right text-xs font-black leading-6 text-slate-800 sm:max-w-[220px] sm:text-left sm:text-[13px]" dir="rtl">
          {item.value}
        </span>
      ) : (
        <span className="max-w-full text-right text-xs font-black leading-6 text-slate-700 sm:max-w-[220px] sm:text-left sm:text-[13px]" dir="rtl">
          {item.value}
        </span>
      )}
    </div>
  );
}

function InfoPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-2.5 text-right sm:p-3">
      <p className="text-[11px] font-black text-slate-400">{label}</p>
      <p className="mt-1 text-[13px] font-black text-slate-800">{value}</p>
    </div>
  );
}

function ReactionsBar({ reactions, slug }: { reactions: ProductReaction[]; slug: string }) {
  const [selectedReaction, setSelectedReaction] = useState<ProductReaction | null>(null);
  const [isHidden, setIsHidden] = useState(false);

  // اگر کاربر قبلاً واکنش داده، باکس دوباره نشان داده نشود.
  // کاربرِ لاگین‌شده → از سرور خوانده می‌شود؛ کاربرِ مهمان → از localStorageِ همین دستگاه
  // (سرور نمی‌تواند مهمان را بشناسد، پس بدونِ این، باکس بعد از هر رفرش دوباره می‌آمد و
  //  واکنشِ تکراری ثبت می‌شد).
  useEffect(() => {
    let active = true;
    let reactedLocally = false;
    try {
      reactedLocally = !!localStorage.getItem(`ravaj_reaction:${slug}`);
    } catch {
      /* localStorage در دسترس نیست */
    }
    if (reactedLocally) {
      setIsHidden(true);
    } else {
      fetch(`/api/products/${encodeURIComponent(slug)}/reactions`, { credentials: "include" })
        .then((r) => r.json())
        .then((d) => {
          if (active && d.reacted) setIsHidden(true);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!selectedReaction) return;

    const hideTimer = window.setTimeout(() => {
      setIsHidden(true);
    }, 3200);

    return () => window.clearTimeout(hideTimer);
  }, [selectedReaction]);

  if (isHidden) return null;

  const handleReactionClick = (reaction: ProductReaction) => {
    if (selectedReaction) return;
    setSelectedReaction(reaction);
    // واکنش را روی همین دستگاه به‌خاطر بسپار تا بعد از رفرش دوباره باکس نیاید و واکنشِ تکراری ثبت نشود
    // (برای کاربرِ لاگین‌شده هم سرور مرجع است، این فقط مکملِ سمتِ کلاینت است).
    try {
      localStorage.setItem(`ravaj_reaction:${slug}`, reaction.key);
    } catch {
      /* localStorage در دسترس نیست */
    }
    // persist (anonymous allowed); fire-and-forget
    fetch(`/api/products/${encodeURIComponent(slug)}/reactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ reactionKey: reaction.key }),
    }).catch(() => {});
  };

  return (
    <section
      className={cn(
        "overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white text-right shadow-[0_14px_38px_rgba(88,28,135,0.05)] transition-all duration-500 sm:rounded-[1.75rem] sm:shadow-[0_20px_60px_rgba(88,28,135,0.06)]",
        selectedReaction && "border-emerald-100 bg-emerald-50/45",
      )}
      dir="rtl"
    >
      <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 shadow-sm ring-1 ring-violet-100 transition-all duration-500",
              selectedReaction && "bg-emerald-50 text-emerald-600 ring-emerald-100",
            )}
          >
            {selectedReaction ? <CheckCircle2 className="h-5 w-5" /> : <Heart className="h-5 w-5" />}
          </span>
          <div>
            <p className="text-sm font-black text-slate-800">
              {selectedReaction ? "واکنش شما ثبت شد" : "واکنش شما به این محصول چیست؟"}
            </p>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
              {selectedReaction
                ? `ممنون! واکنش «${selectedReaction.label}» با موفقیت ثبت شد و این باکس تا چند لحظه دیگر بسته می‌شود.`
                : "یکی از گزینه‌ها را انتخاب کن تا بازخوردت برای این محصول ثبت شود."}
            </p>
          </div>
        </div>

        {selectedReaction && (
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-black text-emerald-700 shadow-sm ring-1 ring-emerald-100">
            <span className="text-base">{selectedReaction.icon}</span>
            ثبت موفقیت‌آمیز
          </span>
        )}
      </div>

      <div
        className={cn(
          "grid grid-cols-1 gap-2 border-t border-slate-100 p-3 transition-all duration-500 sm:grid-cols-2 sm:p-4 lg:grid-cols-5",
          selectedReaction && "pointer-events-none opacity-45 grayscale",
        )}
      >
        {reactions.map((reaction) => {
          const isSelected = selectedReaction?.key === reaction.key;

          return (
            <button
              key={reaction.key}
              type="button"
              onClick={() => handleReactionClick(reaction)}
              disabled={Boolean(selectedReaction)}
              className={cn(
                "group flex cursor-pointer items-center justify-start gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-3 text-right transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:shadow-[0_10px_24px_rgba(88,28,135,0.08)] focus:outline-none focus:ring-4 focus:ring-violet-100 disabled:cursor-default",
                isSelected && "border-emerald-200 bg-emerald-50 text-emerald-700 shadow-[0_10px_24px_rgba(16,185,129,0.10)]",
              )}
            >
              <span className="text-lg transition-transform duration-300 group-hover:scale-110">{reaction.icon}</span>
              <span className="min-w-0 flex-1 text-right">
                <span className="block truncate text-xs font-black text-slate-700">{reaction.label}</span>
                <span className="mt-0.5 block text-[11px] font-bold text-slate-400">{reaction.count}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}


// "1,873" یا "2.4 هزار" → عدد
function parseFaNumber(s: string): number {
  if (!s) return 0;
  const digits = s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
  const n = parseFloat(digits.replace(/[^\d.]/g, "")) || 0;
  if (s.includes("میلیون")) return Math.round(n * 1_000_000);
  if (s.includes("هزار")) return Math.round(n * 1000);
  return Math.round(n);
}

function StatsStrip({ product, live, extraDiscussions = 0 }: { product: ProductDetail; live?: { support: number; follow: number }; extraDiscussions?: number }) {
  const baseSupporters = parseFaNumber(product.stats.supporters);
  const baseFollowers = parseFaNumber(product.stats.followers);
  const supporters = typeof live?.support === "number" ? live.support : baseSupporters;
  const followers = typeof live?.follow === "number" ? live.follow : baseFollowers;
  const discussions = parseFaNumber(product.stats.discussions) + extraDiscussions;
  const items = [
    { label: "حمایت", value: supporters.toLocaleString("fa-IR"), icon: Heart },
    { label: "دنبال‌کننده", value: followers.toLocaleString("fa-IR"), icon: Users },
    { label: "گفت‌وگو", value: discussions.toLocaleString("fa-IR"), icon: MessageCircle },
    { label: "رتبه در رواج", value: !product.stats.rank || product.stats.rank === "—" ? "—" : `#${product.stats.rank}`, icon: Trophy },
  ];

  return (
    <section className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4" dir="rtl">
      {items.map(({ label, value, icon: Icon }) => (
        <div key={label} className="rounded-2xl border border-slate-200 bg-white p-3 text-right shadow-[0_12px_32px_rgba(88,28,135,0.05)] sm:rounded-3xl sm:p-4 sm:shadow-[0_16px_45px_rgba(88,28,135,0.06)]">
          <Icon className="mb-3 h-5 w-5 text-violet-600" />
          <p className="text-xl font-black text-slate-950 sm:text-2xl">{value}</p>
          <p className="mt-1 text-xs font-bold text-slate-400">{label}</p>
        </div>
      ))}
    </section>
  );
}

function Tabs({ activeTab, setActiveTab, product }: { activeTab: ActiveTab; setActiveTab: (tab: ActiveTab) => void; product: ProductDetail }) {
  // تب‌های خالی نمایش داده نمی‌شوند — «معرفی» و «گفت‌وگوها» همیشه هستند.
  const visibleBadges = normalizeBadgesForDisplay(product.badges);
  const hasVisibleFaqItems = getVisibleFaqItems(product).length > 0;
  const tabs: { key: ActiveTab; label: string }[] = [
    { key: "intro", label: "معرفی" },
    ...(hasVisibleFaqItems ? [{ key: "faq" as ActiveTab, label: "پرسش‌های متداول" }] : []),
    { key: "discussions", label: "گفت‌وگوها" },
    ...(product.updates.length > 0 ? [{ key: "updates" as ActiveTab, label: "آپدیت‌ها" }] : []),
    ...(visibleBadges.length > 0 ? [{ key: "badges" as ActiveTab, label: "نشان‌ها و رتبه‌ها" }] : []),
    ...(product.similarProducts.length > 0 ? [{ key: "similar" as ActiveTab, label: "محصولات مرتبط" }] : []),
  ];

  return (
    <div className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 pb-2 shadow-[0_12px_32px_rgba(88,28,135,0.05)] [scrollbar-color:#a78bfa_#f1f5f9] [scrollbar-width:thin] sm:rounded-3xl sm:p-2 sm:shadow-[0_16px_45px_rgba(88,28,135,0.06)] sm:[scrollbar-width:none] sm:[&::-webkit-scrollbar]:hidden [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-slate-100 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-violet-300" dir="rtl">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => setActiveTab(tab.key)}
          className={cn(
            "h-10 shrink-0 cursor-pointer rounded-xl px-4 text-xs font-black transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-violet-100 sm:h-11 sm:rounded-2xl sm:px-5 sm:text-sm",
            activeTab === tab.key ? "bg-violet-600 text-white shadow-[0_10px_24px_rgba(109,40,217,0.18)]" : "text-slate-500 hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700",
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-[1.5rem] border border-slate-200 bg-white p-4 text-right shadow-[0_14px_38px_rgba(88,28,135,0.05)] sm:rounded-[1.75rem] sm:p-5 sm:shadow-[0_18px_55px_rgba(88,28,135,0.06)]" dir="rtl">
      <h2 className="mb-3 text-base font-black text-slate-950 sm:mb-4 sm:text-lg">{title}</h2>
      {children}
    </section>
  );
}

function getVisibleFaqItems(product: ProductDetail) {
  return (product.faq ?? []).filter((item) => item.question?.trim() && item.answer?.trim());
}

function IntroTab({ product, onCreatorChat }: { product: ProductDetail; onCreatorChat: () => void }) {
  const storySections = [
    { title: "مسئله‌ای که حل می‌کند", text: product.problem, icon: Flame },
    { title: "راه‌حل و ارزش پیشنهادی", text: product.solution, icon: CheckCircle2 },
    { title: "مزیت رقابتی", text: product.competitiveAdvantage, icon: Trophy },
  ].map((item) => ({ ...item, text: item.text?.trim() })).filter((item): item is { title: string; text: string; icon: LucideIcon } => Boolean(item.text));
  const description = product.description?.trim() ?? "";
  const hasAboutContent = Boolean(description || storySections.length);

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-5" dir="rtl">
      <div className="space-y-5">
        {hasAboutContent ? (
          <Card title="درباره محصول">
            {description ? (
              <p className="whitespace-pre-line text-sm font-semibold leading-8 text-slate-600">{description}</p>
            ) : null}

            {storySections.length ? (
              <div className={cn("space-y-4", description ? "mt-8 border-t border-violet-100/70 pt-6" : "")}>
                {storySections.map((section) => {
                  const Icon = section.icon;
                  return (
                    <section key={section.title} className="group rounded-[1.45rem] border border-slate-100 bg-gradient-to-l from-slate-50/90 to-white px-4 py-3 transition duration-300 hover:-translate-y-0.5 hover:border-violet-100 hover:shadow-[0_14px_34px_rgba(88,28,135,0.07)]">
                      <div className="mb-2 flex items-center gap-2">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-600 ring-1 ring-violet-100 transition duration-300 group-hover:rotate-3 group-hover:bg-violet-600 group-hover:text-white">
                          <Icon className="h-4 w-4" />
                        </span>
                        <h3 className="text-sm font-black text-slate-950">{section.title}</h3>
                      </div>
                      <p className="whitespace-pre-line text-sm font-semibold leading-8 text-slate-600">{section.text}</p>
                    </section>
                  );
                })}
              </div>
            ) : null}
          </Card>
        ) : null}

        {product.features.length > 0 ? (
          <Card title="ویژگی‌های کلیدی">
            <div className="flex flex-wrap gap-2.5">
              {product.features.map((feature) => (
                <div key={feature} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-2xl border border-violet-100 bg-violet-50/60 px-3 py-2 text-right text-sm font-bold text-slate-700 transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-50 hover:shadow-[0_10px_24px_rgba(88,28,135,0.08)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-violet-600" />
                  <span className="min-w-0 leading-7">{feature}</span>
                </div>
              ))}
            </div>
          </Card>
        ) : null}

        {product.suitableFor.length > 0 ? (
          <Card title="مناسب برای">
            <div className="flex flex-wrap gap-2.5">
              {product.suitableFor.map((item) => (
                <div key={item} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50/60 px-3 py-2 text-right text-sm font-black text-slate-700 transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-50 hover:shadow-[0_10px_24px_rgba(16,185,129,0.08)]">
                  <Users className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span className="min-w-0 leading-7">{item}</span>
                </div>
              ))}
            </div>
          </Card>
        ) : null}

        <ShareCard product={product} />
      </div>
      <Sidebar product={product} onCreatorChat={onCreatorChat} />
    </div>
  );
}

function FaqTab({ product }: { product: ProductDetail }) {
  const faqItems = getVisibleFaqItems(product);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(faqItems.length ? 0 : null);

  useEffect(() => {
    setOpenFaqIndex((current) => {
      if (!faqItems.length) return null;
      if (current === null || current >= faqItems.length) return 0;
      return current;
    });
  }, [faqItems.length]);

  if (!faqItems.length) return null;

  return (
    <Card title="پرسش‌های متداول">
      <div className="space-y-4">
          {faqItems.map((item, index) => {
            const isOpen = openFaqIndex === index;

            return (
              <div
                key={`${item.question}-${index}`}
                className={cn(
                  "group relative overflow-hidden rounded-[1.75rem] border bg-white transition-[transform,box-shadow,border-color,background] duration-300 ease-out will-change-transform",
                  "shadow-[0_7px_0_#f0e9ff,0_18px_44px_rgba(88,28,135,0.06)]",
                  isOpen
                    ? "-translate-y-0.5 border-violet-200 bg-gradient-to-l from-white via-white to-violet-50/80 shadow-[0_8px_0_#d8c7ff,0_28px_64px_rgba(109,40,217,0.14)]"
                    : "border-violet-100/80 hover:[transform:perspective(900px)_rotateX(1.2deg)_translateY(-4px)] hover:border-violet-200 hover:shadow-[0_12px_0_#eee7ff,0_24px_55px_rgba(109,40,217,0.12)]"
                )}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                  className={cn(
                    "flex min-h-[4.35rem] w-full cursor-pointer items-center justify-between gap-3 rounded-[1.55rem] px-4 py-3 text-right outline-none transition duration-300 sm:min-h-[4.75rem] sm:px-5",
                    isOpen ? "text-violet-700" : "text-slate-950 hover:text-violet-700 focus-visible:bg-violet-50/70 focus-visible:text-violet-700"
                  )}
                >
                  <span className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      className={cn(
                        "grid h-11 w-11 shrink-0 place-items-center rounded-2xl ring-1 transition duration-300 ease-out",
                        isOpen
                          ? "scale-105 bg-violet-600 text-white ring-violet-600 shadow-[0_12px_28px_rgba(109,40,217,0.22)]"
                          : "bg-violet-50 text-violet-600 ring-violet-100 group-hover:rotate-3 group-hover:bg-white group-hover:text-violet-700 group-hover:shadow-[0_10px_24px_rgba(109,40,217,0.10)]"
                      )}
                    >
                      <MessageCircle className="h-[1.125rem] w-[1.125rem]" />
                    </span>
                    <span className="min-w-0 text-sm font-black leading-7 sm:text-[0.95rem]">{item.question}</span>
                  </span>
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-full ring-1 transition duration-300 ease-out",
                      isOpen
                        ? "rotate-180 bg-violet-600 text-white ring-violet-600"
                        : "bg-white text-slate-400 ring-slate-200 group-hover:text-violet-600 group-hover:ring-violet-200 group-hover:shadow-[0_8px_22px_rgba(109,40,217,0.10)]"
                    )}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </span>
                </button>

                <div
                  className={cn(
                    "grid transition-[grid-template-rows,opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    isOpen ? "grid-rows-[1fr] translate-y-0 opacity-100" : "grid-rows-[0fr] -translate-y-2 opacity-0"
                  )}
                >
                  <div className="min-h-0 overflow-hidden">
                    <div className="px-4 pb-4 sm:px-5 sm:pb-5">
                      <div className="pt-3 text-right sm:pt-4">
                        <span
                          className={cn(
                            "mb-3 block h-px rounded-full bg-gradient-to-l from-transparent via-slate-200 to-transparent transition-all duration-500 sm:mb-4",
                            isOpen ? "scale-x-100 opacity-100" : "scale-x-75 opacity-0"
                          )}
                        />
                        <p className="whitespace-pre-line px-1 text-sm font-semibold leading-8 text-slate-600 sm:px-2">{item.answer}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
      </div>
    </Card>
  );
}

function Sidebar({ product, onCreatorChat }: { product: ProductDetail; onCreatorChat: () => void }) {
  return (
    <aside className="space-y-4 xl:space-y-5" dir="rtl">
      <Card title="سازنده محصول">
        <div className="flex items-start gap-4 px-1 py-2 sm:gap-5 sm:px-2 sm:py-3">
          <div className="relative shrink-0">
            <span className="absolute -inset-2 rounded-[1.75rem] bg-violet-500/10 opacity-80 blur-xl" />
            <UserAvatar
              avatar={product.creator.avatarUrl || "ravag"}
              name={product.creator.name}
              className="relative h-[4.75rem] w-[4.75rem] rounded-[1.45rem] text-2xl shadow-[0_16px_34px_rgba(109,40,217,0.20)] ring-4 ring-violet-50 transition-shadow duration-300 hover:shadow-[0_20px_42px_rgba(109,40,217,0.26)]"
              imgClassName={product.creator.avatarUrl?.startsWith("http") || product.creator.avatarUrl?.startsWith("/") || product.creator.avatarUrl?.startsWith("data:") ? "h-full w-full object-cover" : "h-full w-full object-contain p-1"}
            />
          </div>
          <div className="min-w-0 flex-1 pt-1 text-right">
            <p className="break-words text-xl font-black leading-8 text-slate-950 [overflow-wrap:anywhere] sm:text-2xl">{product.creator.name}</p>
            {product.creator.bio ? (
              <p className="mt-2 line-clamp-4 break-words text-sm font-bold leading-7 text-slate-500 [overflow-wrap:anywhere] sm:text-[15px] sm:leading-8">{product.creator.bio}</p>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={onCreatorChat}
          className="group/creatorBtn relative mt-4 inline-flex h-[3.25rem] w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[1.35rem] border border-violet-200/80 bg-violet-50/80 px-4 text-sm font-black text-violet-700 shadow-[0_10px_24px_rgba(109,40,217,0.06)] transition-all duration-300 ease-out hover:border-violet-300 hover:bg-white hover:text-violet-800 hover:shadow-[0_14px_30px_rgba(109,40,217,0.12)] active:scale-[0.985] focus:outline-none focus:ring-4 focus:ring-violet-100 sm:h-14 sm:text-base"
        >
          <span className="relative grid h-9 w-9 place-items-center rounded-2xl bg-white text-violet-700 shadow-[0_8px_18px_rgba(109,40,217,0.08)] ring-1 ring-violet-100 transition-all duration-300 group-hover/creatorBtn:scale-105 group-hover/creatorBtn:bg-violet-100">
            <MessageCircle className="h-5 w-5 transition-transform duration-300 group-hover/creatorBtn:scale-110" />
          </span>
          <span className="relative">گفت‌وگو با سازنده</span>
        </button>
      </Card>

      <ProductInfoCard product={product} />
    </aside>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-3 py-1.5">
      <p className="text-sm font-black leading-6 text-slate-950">{value}</p>
      <p className="mt-1 text-[10px] font-bold leading-5 text-slate-400">{label}</p>
    </div>
  );
}

type DiscussionSelectOption = {
  value: string;
  label: string;
};

function DiscussionOptionSelect({
  label,
  helper,
  value,
  options,
  onChange,
  meta,
  icon: Icon = Tags,
}: {
  label: string;
  helper: string;
  value: string;
  options: DiscussionSelectOption[];
  onChange: (value: string) => void;
  meta: string;
  icon?: typeof Tags;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!isOpen) return;

    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [isOpen]);

  return (
    <div ref={wrapperRef} className="relative rounded-[1.25rem] border border-slate-200 bg-white p-2.5 text-right shadow-[0_10px_26px_rgba(15,23,42,0.035)] sm:rounded-[1.45rem] sm:p-3" dir="rtl">
      <div className="mb-2.5 flex flex-col items-start gap-2 px-0.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
            <Icon className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-black text-slate-800">{label}</p>
            <p className="mt-0.5 text-[11px] font-bold leading-5 text-slate-400">{helper}</p>
          </div>
        </div>
        <span className="inline-flex h-7 items-center rounded-full bg-slate-50 px-3 text-[11px] font-black text-violet-700 ring-1 ring-slate-200">
          {meta}
        </span>
      </div>

      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        className={cn(
          "group flex h-12 w-full cursor-pointer items-center justify-between rounded-[1.15rem] border bg-slate-50 px-3.5 text-right outline-none transition-all duration-300 focus:ring-4 focus:ring-violet-100",
          isOpen ? "border-violet-200 bg-white shadow-[0_12px_26px_rgba(109,40,217,0.08)]" : "border-slate-200 hover:border-violet-200 hover:bg-violet-50/45",
        )}
        aria-expanded={isOpen}
      >
        <span className="min-w-0 truncate text-sm font-black text-slate-800">{selectedOption?.label}</span>
        <span className={cn(
          "grid h-8 w-8 shrink-0 place-items-center rounded-2xl bg-white text-slate-400 ring-1 ring-slate-200 transition-all duration-300 group-hover:text-violet-700",
          isOpen && "rotate-180 bg-violet-50 text-violet-700 ring-violet-100",
        )}>
          <ChevronDown className="h-4 w-4" />
        </span>
      </button>

      {isOpen && (
        <div className="absolute left-3 right-3 top-[calc(100%-0.25rem)] z-40 mt-2 overflow-hidden rounded-[1.2rem] border border-violet-100 bg-white p-1.5 shadow-[0_22px_50px_rgba(15,23,42,0.14)] ring-1 ring-violet-50">
          <div className="max-h-64 overflow-y-auto py-1">
            {options.map((option) => {
              const isSelected = option.value === value;

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                  }}
                  className={cn(
                    "flex h-11 w-full cursor-pointer items-center justify-between rounded-2xl px-3 text-right text-sm font-black transition-all duration-200 focus:outline-none",
                    isSelected ? "bg-violet-50 text-violet-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                  )}
                >
                  <span>{option.label}</span>
                  {isSelected && <CheckCircle2 className="h-4 w-4 text-violet-600" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}


function getVisibleDiscussionTags(tags?: string[]) {
  const visibleTags = (tags ?? ["سوال"]).filter((tag) => tag !== "قیمت‌گذاری");
  return visibleTags.length > 0 ? visibleTags : ["سوال"];
}

function DiscussionsTab({ discussions, slug, onDiscussionAdded, onDiscussionRemoved, highlightId }: { discussions: Discussion[]; slug: string; onDiscussionAdded?: () => void; onDiscussionRemoved?: () => void; highlightId?: string }) {
  const defaultDiscussionTags = useMemo(
    () => ["سوال", "تجربه استفاده", "امکانات", "پشتیبانی"],
    [],
  );

  const [localDiscussions, setLocalDiscussions] = useState<Discussion[]>(discussions);
  const [activeFilter, setActiveFilter] = useState("همه");
  const [questionText, setQuestionText] = useState("");
  const [selectedTag, setSelectedTag] = useState("سوال");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [discussionReplies, setDiscussionReplies] = useState<Record<string, DiscussionReply[]>>({});
  const [openReplyComposer, setOpenReplyComposer] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  useEffect(() => {
    setLocalDiscussions(discussions);
    setActiveFilter("همه");
    setQuestionText("");
    setSelectedTag("سوال");
    setReplyDrafts({});
    setDiscussionReplies({});
    setOpenReplyComposer(null);
  }, [discussions]);

  const getDiscussionKey = (discussion: Discussion) => discussion.id ?? `${discussion.user}-${discussion.time}-${discussion.question}`;

  const discussionTags = useMemo(() => defaultDiscussionTags, [defaultDiscussionTags]);

  const filterOptions = useMemo(() => ["همه", ...discussionTags], [discussionTags]);

  const filteredDiscussions = useMemo(() => {
    if (activeFilter === "همه") return localDiscussions;
    return localDiscussions.filter((discussion) => getVisibleDiscussionTags(discussion.tags).includes(activeFilter));
  }, [activeFilter, localDiscussions]);

  const submitDiscussion = async () => {
    const normalizedQuestion = questionText.trim();
    if (!normalizedQuestion) return;

    // optimistic insert
    setLocalDiscussions((currentDiscussions) => [
      { user: "شما", role: "کاربر", question: normalizedQuestion, tags: [selectedTag], likes: 0, time: "همین الان", isMine: true },
      ...currentDiscussions,
    ]);
    setQuestionText("");
    setActiveFilter(selectedTag);
    onDiscussionAdded?.(); // باکس آمار «گفت‌وگو» را زنده زیاد کن

    try {
      const res = await fetch(`/api/products/${encodeURIComponent(slug)}/discussions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ question: normalizedQuestion, tag: selectedTag }),
      });
      const data = await res.json();
      if (res.ok && data.discussion) {
        // reconcile the optimistic item with the saved one (gets a real id for replies)
        setLocalDiscussions((current) => [data.discussion as Discussion, ...current.slice(1)]);
      }
    } catch {
      /* keep the optimistic item */
    }
  };

  const submitReply = async (discussionKey: string, discussionId?: string) => {
    const normalizedReply = (replyDrafts[discussionKey] ?? "").trim();
    if (!normalizedReply) return;

    setDiscussionReplies((currentReplies) => ({
      ...currentReplies,
      [discussionKey]: [
        { user: "شما", role: "کاربر", text: normalizedReply, time: "همین الان", isMine: true },
        ...(currentReplies[discussionKey] ?? []),
      ],
    }));
    setReplyDrafts((currentDrafts) => ({ ...currentDrafts, [discussionKey]: "" }));
    setOpenReplyComposer(null);

    if (!discussionId) return; // seeded discussions without a DB id can't persist replies yet
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(slug)}/discussions/${encodeURIComponent(discussionId)}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ text: normalizedReply }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.reply) {
        setDiscussionReplies((currentReplies) => ({
          ...currentReplies,
          [discussionKey]: (currentReplies[discussionKey] ?? []).map((reply, index) =>
            index === 0 && reply.text === normalizedReply ? (data.reply as DiscussionReply) : reply,
          ),
        }));
      }
    } catch {
      /* keep the optimistic reply */
    }
  };

  const patchLocal = (key: string, patch: Partial<Discussion>) =>
    setLocalDiscussions((cur) => cur.map((d) => (getDiscussionKey(d) === key ? { ...d, ...patch } : d)));

  const toggleLike = async (discussion: Discussion) => {
    if (!discussion.id) return; // گفت‌وگوی ذخیره‌نشده هنوز قابل لایک نیست
    const key = getDiscussionKey(discussion);
    const willLike = !discussion.likedByMe;
    patchLocal(key, { likedByMe: willLike, likes: Math.max(0, discussion.likes + (willLike ? 1 : -1)) });
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(slug)}/discussions/${encodeURIComponent(discussion.id)}/like`, {
        method: "POST",
        credentials: "include",
      });
      if (res.status === 401) {
        window.location.href = "/auth";
        return;
      }
      const data = await res.json();
      if (res.ok) patchLocal(key, { likes: data.likes, likedByMe: data.liked });
    } catch {
      /* مقدار خوش‌بینانه می‌ماند */
    }
  };

  const startEdit = (discussion: Discussion) => {
    setEditingKey(getDiscussionKey(discussion));
    setEditText(discussion.question);
  };

  const saveEdit = async (discussion: Discussion) => {
    const key = getDiscussionKey(discussion);
    const q = editText.trim();
    setEditingKey(null);
    if (!q || !discussion.id || q === discussion.question) return;
    patchLocal(key, { question: q });
    try {
      await fetch(`/api/products/${encodeURIComponent(slug)}/discussions/${encodeURIComponent(discussion.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ question: q }),
      });
    } catch {
      /* nothing */
    }
  };

  const removeDiscussion = async (discussion: Discussion) => {
    if (!discussion.id) return;
    if (typeof window !== "undefined" && !window.confirm("این گفت‌وگو حذف شود؟")) return;
    const key = getDiscussionKey(discussion);
    setLocalDiscussions((cur) => cur.filter((d) => getDiscussionKey(d) !== key));
    onDiscussionRemoved?.();
    try {
      await fetch(`/api/products/${encodeURIComponent(slug)}/discussions/${encodeURIComponent(discussion.id)}`, {
        method: "DELETE",
        credentials: "include",
      });
    } catch {
      /* nothing */
    }
  };

  return (
    <Card title="گفت‌وگوی محصول">
      <div className="mb-4 overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white shadow-[0_12px_32px_rgba(15,23,42,0.04)] sm:mb-5 sm:rounded-[1.75rem] sm:shadow-[0_14px_38px_rgba(15,23,42,0.045)]">
        <div className="border-b border-slate-100 bg-gradient-to-l from-violet-50/70 via-white to-white p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-violet-700 shadow-sm ring-1 ring-violet-100">
                <MessageCircle className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-black text-slate-950">ثبت گفت‌وگو</h3>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">سوال، تجربه یا پیشنهادت را کوتاه و شفاف ثبت کن.</p>
              </div>
            </div>
            <span className="rounded-full bg-white px-3 py-1.5 text-[11px] font-black text-slate-500 ring-1 ring-slate-200">
              {localDiscussions.length} گفت‌وگو
            </span>
          </div>
        </div>

        <div className="p-4">
          <textarea
            value={questionText}
            onChange={(event) => setQuestionText(event.target.value)}
            placeholder="مثلاً: آیا برای کافه‌های کوچک هم مناسب است؟"
            className="min-h-20 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50/80 px-3 py-3 text-sm font-semibold leading-7 text-slate-700 outline-none transition-all duration-300 placeholder:text-slate-400 hover:border-slate-300 focus:border-violet-200 focus:bg-white focus:ring-4 focus:ring-violet-100 sm:min-h-24 sm:px-4"
          />

          <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-3 text-right" dir="rtl">
            <div className="mb-2.5 flex items-center gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-100"><Tags className="h-4 w-4" /></span>
              <div>
                <p className="text-xs font-black text-slate-800">نوع گفت‌وگو</p>
                <p className="text-[11px] font-bold text-slate-400">یک دسته برای گفت‌وگویت انتخاب کن.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {discussionTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(tag)}
                  className={cn(
                    "cursor-pointer rounded-full px-3.5 py-2 text-xs font-black transition-all duration-200",
                    selectedTag === tag
                      ? "bg-violet-600 text-white shadow-[0_8px_18px_rgba(124,58,237,0.25)]"
                      : "bg-slate-50 text-slate-500 ring-1 ring-slate-200 hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700",
                  )}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={submitDiscussion}
              disabled={!questionText.trim()}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-600 px-5 text-xs font-black text-white shadow-[0_10px_24px_rgba(109,40,217,0.16)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-700 hover:shadow-[0_14px_30px_rgba(109,40,217,0.20)] active:translate-y-0 active:scale-[0.985] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45 focus:outline-none focus:ring-4 focus:ring-violet-100"
            >
              <Send className="h-4 w-4" />
              ارسال گفت‌وگو
            </button>
          </div>
        </div>
      </div>

      {localDiscussions.length > 0 && (
        <>
          <div className="my-4 flex items-center gap-3 px-2" aria-hidden="true">
            <span className="h-px flex-1 border-t border-dashed border-violet-200/80" />
            <span className="h-1.5 w-1.5 rounded-full bg-violet-200 shadow-[0_0_0_4px_rgba(139,92,246,0.08)]" />
            <span className="h-px flex-1 border-t border-dashed border-violet-200/80" />
          </div>

          <div className="mb-4 rounded-[1.5rem] border border-slate-200 bg-white p-3 shadow-[0_10px_28px_rgba(15,23,42,0.035)]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                  <Tags className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-black text-slate-900">فیلتر گفت‌وگوها</h3>
                  <p className="mt-0.5 text-[11px] font-bold text-slate-400">فقط گفت‌وگوهای همان دسته را نمایش بده.</p>
                </div>
              </div>
              <span className="rounded-full bg-slate-50 px-3 py-1.5 text-[11px] font-black text-slate-500 ring-1 ring-slate-200">
                {filteredDiscussions.length} مورد
              </span>
            </div>

            <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden">
              {filterOptions.map((tag) => {
                const isActive = activeFilter === tag;
                const label = tag === "همه" ? "همه" : tag;

                return (
                  <button
                    key={`discussion-filter-${tag}`}
                    type="button"
                    onClick={() => setActiveFilter(tag)}
                    className={cn(
                      "inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-2xl border px-4 text-xs font-black transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-violet-100",
                      isActive
                        ? "border-violet-600 bg-violet-600 text-white shadow-[0_10px_24px_rgba(109,40,217,0.18)]"
                        : "border-slate-200 bg-slate-50 text-slate-500 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      <div className="space-y-3">
        {localDiscussions.length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-violet-200 bg-violet-50/45 p-6 text-center">
            <MessageCircle className="mx-auto h-8 w-8 text-violet-500" />
            <p className="mt-3 text-sm font-black text-slate-800">گفت‌وگویی ثبت نشده است.</p>
          </div>
        ) : filteredDiscussions.length > 0 ? (
          filteredDiscussions.map((discussion) => {
            const discussionKey = getDiscussionKey(discussion);
            const extraReplies = [...(discussion.replies ?? []), ...(discussionReplies[discussionKey] ?? [])];
            const totalReplies = (discussion.answer ? 1 : 0) + extraReplies.length;

            const isHighlighted = Boolean(highlightId && discussion.id === highlightId);
            return (
              <article
                key={discussionKey}
                id={discussion.id ? `discussion-${discussion.id}` : undefined}
                className={cn(
                  "group scroll-mt-28 rounded-[1.35rem] border bg-white p-3 shadow-[0_10px_28px_rgba(15,23,42,0.035)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(88,28,135,0.07)] sm:rounded-[1.5rem] sm:p-4",
                  isHighlighted ? "border-violet-400 ring-4 ring-violet-100" : "border-slate-200 hover:border-violet-100",
                )}
              >
                <div className="flex items-start gap-2.5 sm:gap-3">
                  <UserAvatar
                    avatar={discussion.avatar}
                    name={discussion.user}
                    className="h-9 w-9 shrink-0 rounded-xl text-xs shadow-sm ring-1 ring-violet-100/70 sm:h-11 sm:w-11 sm:rounded-2xl sm:text-sm"
                    imgClassName={discussion.avatar?.startsWith("http") || discussion.avatar?.startsWith("/") || discussion.avatar?.startsWith("data:") ? "h-full w-full object-cover" : "h-full w-full object-contain p-1"}
                  />

                  <div className="min-w-0 flex-1 text-right">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-black text-slate-950">{discussion.isMine ? "شما" : discussion.user}</p>
                        {discussion.role && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-500">{discussion.role}</span>}
                      </div>
                      <span className="text-xs font-bold text-slate-400">{discussion.time}</span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {getVisibleDiscussionTags(discussion.tags).map((tag) => (
                        <span key={`${discussionKey}-${tag}`} className="inline-flex h-6 items-center gap-1 rounded-full bg-slate-50 px-2.5 text-[10px] font-black text-slate-500 ring-1 ring-slate-200/80">
                          <Tags className="h-3 w-3 text-violet-500" />
                          {tag}
                        </span>
                      ))}
                    </div>

                    {editingKey === discussionKey ? (
                      <div className="mt-3">
                        <textarea
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          className="min-h-20 w-full resize-none rounded-2xl border border-violet-200 bg-white px-3 py-2 text-sm font-semibold leading-7 text-slate-700 outline-none focus:ring-4 focus:ring-violet-100"
                        />
                        <div className="mt-2 flex gap-2">
                          <button type="button" onClick={() => saveEdit(discussion)} className="rounded-xl bg-violet-700 px-4 py-2 text-xs font-black text-white transition hover:bg-violet-800">ذخیره</button>
                          <button type="button" onClick={() => setEditingKey(null)} className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-black text-slate-600 transition hover:bg-slate-200">انصراف</button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm font-semibold leading-7 text-slate-600">{discussion.question}</p>
                    )}

                    {discussion.answer && (
                      <div className="mt-3 rounded-2xl border border-violet-100 bg-violet-50/55 p-3">
                        <div className="mb-1 flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
                          <span className="text-[10px] font-black text-violet-700">پاسخ سازنده</span>
                        </div>
                        <p className="text-sm font-semibold leading-7 text-slate-700">{discussion.answer}</p>
                      </div>
                    )}

                    {extraReplies.length > 0 && (
                      <div className="mt-3 space-y-2 border-r-2 border-slate-100 pr-3">
                        {extraReplies.map((reply, index) => (
                          <div key={`${discussionKey}-reply-${index}`} className="rounded-2xl bg-slate-50/80 p-3 ring-1 ring-slate-200/70">
                            <div className="flex items-start gap-2.5">
                              <UserAvatar
                                avatar={reply.avatar}
                                name={reply.user}
                                className="h-8 w-8 shrink-0 rounded-xl text-[11px] shadow-sm ring-1 ring-slate-200/80"
                                imgClassName={reply.avatar?.startsWith("http") || reply.avatar?.startsWith("/") || reply.avatar?.startsWith("data:") ? "h-full w-full object-cover" : "h-full w-full object-contain p-1"}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-black text-slate-700">{reply.isMine ? "شما" : reply.user}</span>
                                    {reply.role && <span className="rounded-full bg-white px-2 py-1 text-[10px] font-black text-slate-400 ring-1 ring-slate-200">{reply.role}</span>}
                                  </div>
                                  <span className="text-[11px] font-bold text-slate-400">{reply.time}</span>
                                </div>
                                <p className="mt-2 text-sm font-semibold leading-7 text-slate-600">{reply.text}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-4 flex flex-col items-stretch gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        <button
                          type="button"
                          onClick={() => toggleLike(discussion)}
                          disabled={!discussion.id}
                          aria-pressed={discussion.likedByMe}
                          className={cn(
                            "inline-flex cursor-pointer items-center gap-1 text-xs font-black transition-all duration-300 hover:-translate-y-0.5 focus:outline-none focus:ring-4 focus:ring-violet-100 disabled:opacity-50",
                            discussion.likedByMe ? "text-violet-700" : "text-slate-400 hover:text-violet-700",
                          )}
                        >
                          <ThumbsUp className={cn("h-4 w-4", discussion.likedByMe && "fill-current")} />
                          مفید بود ({discussion.likes})
                        </button>
                        <span className="text-[11px] font-black text-slate-400">{totalReplies} پاسخ</span>
                        {discussion.isMine && editingKey !== discussionKey && (
                          <>
                            <button type="button" onClick={() => startEdit(discussion)} className="inline-flex cursor-pointer items-center gap-1 text-xs font-black text-slate-400 transition hover:text-violet-700">
                              <Pencil className="h-3.5 w-3.5" /> ویرایش
                            </button>
                            <button type="button" onClick={() => removeDiscussion(discussion)} className="inline-flex cursor-pointer items-center gap-1 text-xs font-black text-slate-400 transition hover:text-rose-600">
                              <Trash2 className="h-3.5 w-3.5" /> حذف
                            </button>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setOpenReplyComposer((current) => (current === discussionKey ? null : discussionKey))}
                        className={cn(
                          "inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-3 text-xs font-black transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-violet-100",
                          openReplyComposer === discussionKey
                            ? "bg-violet-600 text-white shadow-[0_8px_18px_rgba(109,40,217,0.16)]"
                            : "bg-violet-50 text-violet-700 ring-1 ring-violet-100 hover:-translate-y-0.5 hover:bg-violet-100",
                        )}
                      >
                        <MessageCircle className="h-4 w-4" />
                        {openReplyComposer === discussionKey ? "بستن پاسخ" : "ثبت پاسخ"}
                      </button>
                    </div>

                    {openReplyComposer === discussionKey && (
                      <div className="mt-3 rounded-2xl border border-violet-100 bg-violet-50/40 p-2.5">
                        <div className="flex flex-col gap-2 md:flex-row md:items-center">
                          <input
                            value={replyDrafts[discussionKey] ?? ""}
                            onChange={(event) =>
                              setReplyDrafts((currentDrafts) => ({
                                ...currentDrafts,
                                [discussionKey]: event.target.value,
                              }))
                            }
                            placeholder="پاسخ یا تجربه‌ات را بنویس..."
                            className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-violet-200 focus:ring-4 focus:ring-violet-100"
                          />
                          <button
                            type="button"
                            onClick={() => submitReply(discussionKey, discussion.id)}
                            disabled={!(replyDrafts[discussionKey] ?? "").trim()}
                            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 text-xs font-black text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-700 active:translate-y-0 active:scale-[0.985] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45 focus:outline-none focus:ring-4 focus:ring-violet-100"
                          >
                            <Send className="h-4 w-4" />
                            ارسال
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        ) : (
          <div className="rounded-[1.5rem] border border-dashed border-violet-200 bg-violet-50/50 p-6 text-center">
            <MessageCircle className="mx-auto h-8 w-8 text-violet-500" />
            <p className="mt-3 text-sm font-black text-slate-800">برای این فیلتر گفت‌وگویی ثبت نشده است.</p>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">یک دسته دیگر را انتخاب کن یا گفت‌وگوی تازه‌ای ثبت کن.</p>
          </div>
        )}
      </div>
    </Card>
  );
}

// حالتِ خالیِ زیبا — وقتی بخشی محتوایی ندارد (دفاعی؛ معمولاً تبِ خالی اصلاً نشان داده نمی‌شود).
function EmptyTabState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-14 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-slate-300 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
        <Inbox className="h-8 w-8" />
      </span>
      <p className="max-w-xs text-sm font-bold leading-7 text-slate-400">{text}</p>
    </div>
  );
}

const PRODUCT_UPDATE_TYPE_BADGE_CLASSES: Record<string, string> = {
  "گزارش پیشرفت": "bg-emerald-50 text-emerald-700 ring-emerald-100",
  "ویژگی جدید": "bg-violet-50 text-violet-700 ring-violet-100",
  "بهبود عملکرد": "bg-sky-50 text-sky-700 ring-sky-100",
  "رفع باگ": "bg-rose-50 text-rose-700 ring-rose-100",
  "انتشار نسخه": "bg-indigo-50 text-indigo-700 ring-indigo-100",
  "خبر مهم": "bg-amber-50 text-amber-700 ring-amber-100",
  "رشد کاربران": "bg-blue-50 text-blue-700 ring-blue-100",
  "رویداد/لانچ": "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-100",
};

function getProductUpdateTypeBadgeClass(type: string) {
  return PRODUCT_UPDATE_TYPE_BADGE_CLASSES[type.trim()] ?? "bg-slate-100 text-slate-600 ring-slate-200";
}

function UpdatesTab({ updates }: { updates: ProductUpdate[] }) {
  return (
    <Card title="آپدیت‌های محصول">
      {updates.length === 0 ? (
        <EmptyTabState text="هنوز آپدیتی برای این محصول منتشر نشده است." />
      ) : (
      <div className="space-y-3">
        {updates.map((update) => (
          <article key={update.title} className="rounded-3xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className={cn("rounded-full px-3 py-1.5 text-xs font-black ring-1", getProductUpdateTypeBadgeClass(update.type))}>{update.type}</span>
              <span className="text-xs font-bold text-slate-400">{update.date}</span>
            </div>
            <h3 className="mt-3 text-base font-black text-slate-950">{update.title}</h3>
            <p className="mt-2 text-sm font-semibold leading-7 text-slate-600">{update.description}</p>
          </article>
        ))}
      </div>
      )}
    </Card>
  );
}

function normalizeBadgesForDisplay(value: ProductDetail["badges"]): ProductBadge[] {
  const badges: ProductBadge[] = [];

  value.forEach((badge) => {
    if (!badge || typeof badge !== "object" || Array.isArray(badge)) return;
    const title = badge.title?.trim();
    const hasExplicitFields = Boolean(badge.description?.trim() || badge.imageUrl?.trim() || badge.link?.trim() || badge.type?.trim());
    if (!title || !hasExplicitFields) return;

    badges.push({
      title,
      description: badge.description?.trim() || undefined,
      imageUrl: badge.imageUrl?.trim() || undefined,
      link: badge.link?.trim() || undefined,
      type: badge.type?.trim() || "نشان",
    });
  });

  return badges;
}

const PRODUCT_BADGE_TYPE_STYLES: Record<
  string,
  {
    chip: string;
    iconBox: string;
    icon: string;
    glow: string;
  }
> = {
  "مجوز": {
    chip: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    iconBox: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    icon: "text-emerald-600",
    glow: "bg-emerald-200/35",
  },
  "گواهی": {
    chip: "bg-sky-50 text-sky-700 ring-sky-100",
    iconBox: "bg-sky-50 text-sky-600 ring-sky-100",
    icon: "text-sky-600",
    glow: "bg-sky-200/35",
  },
  "افتخار": {
    chip: "bg-amber-50 text-amber-700 ring-amber-100",
    iconBox: "bg-amber-50 text-amber-600 ring-amber-100",
    icon: "text-amber-600",
    glow: "bg-amber-200/40",
  },
};

function getProductBadgeTypeStyle(type?: string) {
  return PRODUCT_BADGE_TYPE_STYLES[type?.trim() || ""] ?? {
    chip: "bg-violet-50 text-violet-700 ring-violet-100",
    iconBox: "bg-violet-50 text-violet-600 ring-violet-100",
    icon: "text-violet-600",
    glow: "bg-violet-200/30",
  };
}

function ProductBadgeTypeIcon({ type, className }: { type?: string; className?: string }) {
  const trimmedType = type?.trim();

  if (trimmedType === "مجوز") return <ShieldCheck className={className} />;
  if (trimmedType === "گواهی") return <BadgeCheck className={className} />;
  if (trimmedType === "افتخار") return <Trophy className={className} />;

  return <Award className={className} />;
}

function BadgesTab({ product }: { product: ProductDetail }) {
  const badges = normalizeBadgesForDisplay(product.badges);
  if (!badges.length) return null;

  return (
    <Card title="نشان‌ها، رتبه‌ها و مجوزها">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {badges.map((badge, index) => {
          const tone = getProductBadgeTypeStyle(badge.type);

          return (
            <article
              key={`${badge.title}-${index}`}
              className="group/badge relative flex min-w-0 flex-col overflow-hidden rounded-[1.9rem] border border-slate-200 bg-white p-3 text-right shadow-[0_16px_42px_rgba(15,23,42,0.055)] transition-shadow duration-300 hover:shadow-[0_24px_55px_rgba(79,70,229,0.10)]"
            >
              <span className={cn("pointer-events-none absolute -left-16 -top-16 h-36 w-36 rounded-full blur-3xl transition duration-500 group-hover/badge:scale-125", tone.glow)} />

              <div className="relative overflow-hidden rounded-[1.45rem] border border-slate-100 bg-slate-50/80 p-2 ring-1 ring-white">
                <div className="flex h-36 items-center justify-center rounded-[1.15rem] bg-white p-3 sm:h-40">
                  {badge.imageUrl ? (
                    <img
                      src={badge.imageUrl}
                      alt={badge.title}
                      className="h-full w-full rounded-xl object-contain"
                    />
                  ) : (
                    <div className={cn("grid h-20 w-20 place-items-center rounded-[1.5rem] ring-1", tone.iconBox)}>
                      <ProductBadgeTypeIcon type={badge.type} className={cn("h-9 w-9", tone.icon)} />
                    </div>
                  )}
                </div>

                {badge.type ? (
                  <span className={cn("absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-black shadow-sm ring-1 backdrop-blur", tone.chip)}>
                    <ProductBadgeTypeIcon type={badge.type} className="h-3.5 w-3.5" />
                    {badge.type}
                  </span>
                ) : null}
              </div>

              <div className="relative mt-4 flex flex-1 flex-col">
                <h3 className="break-words text-lg font-black leading-8 text-slate-950 [overflow-wrap:anywhere]">
                  {badge.title}
                </h3>

                {badge.description ? (
                  <p className="mt-2 overflow-hidden break-words text-sm font-semibold leading-7 text-slate-600 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:3] [overflow-wrap:anywhere]">
                    {badge.description}
                  </p>
                ) : null}

                {(badge.imageUrl || badge.link) ? (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {badge.imageUrl ? (
                      <a
                        href={badge.imageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="group/image inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-700 shadow-sm transition-colors duration-300 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 focus:outline-none focus:ring-4 focus:ring-violet-100"
                      >
                        <ImageIcon className="h-4 w-4 text-violet-500 transition-transform duration-300 group-hover/image:scale-105" />
                        نمایش تصویر
                      </a>
                    ) : null}

                    {badge.link ? (
                      <a
                        href={badge.link}
                        target="_blank"
                        rel="noreferrer"
                        className="group/link inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-3 text-xs font-black text-violet-700 shadow-sm transition-colors duration-300 hover:border-violet-300 hover:bg-violet-100 hover:text-violet-800 focus:outline-none focus:ring-4 focus:ring-violet-100"
                      >
                        <ExternalLink className="h-4 w-4 transition-transform duration-300 group-hover/link:scale-105" />
                        باز کردن مرجع
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </Card>
  );
}

function SimilarProductsTab({ products }: { products: SimilarProduct[] }) {
  return (
    <Card title="محصولات مرتبط">
      {products.length === 0 ? (
        <EmptyTabState text="فعلاً محصول مرتبطی برای نمایش ثبت نشده است." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product, index) => {
            const thumb = product.icon;
            const card = (
              <article className="group relative h-full overflow-hidden rounded-[1.75rem] border border-violet-100 bg-gradient-to-br from-white via-white to-violet-50/70 p-3 text-right shadow-[0_16px_42px_rgba(88,28,135,0.06)] transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_24px_60px_rgba(88,28,135,0.12)]">
                <div className="absolute -left-10 -top-10 h-28 w-28 rounded-full bg-violet-100/70 blur-2xl transition duration-300 group-hover:bg-violet-200/80" />
                <div className="relative flex items-start gap-3">
                  <span className={cn("grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-[1.35rem] bg-gradient-to-br text-sm font-black text-white shadow-lg transition duration-300 group-hover:scale-105 group-hover:rotate-2", product.accent || "from-violet-500 to-fuchsia-500")}>
                    {thumb ? <img src={thumb} alt={`آیکون ${product.name}`} className="h-full w-full object-contain p-1.5" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : product.name.slice(0, 2)}
                  </span>
                  <div className="min-w-0 flex-1 pt-1">
                    <div className="mb-2 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-black text-violet-700 ring-1 ring-violet-100">{product.rating === "—" ? `مرتبط ${index + 1}` : product.rating}</span>
                    </div>
                    <h3 className="line-clamp-1 text-sm font-black text-slate-950 transition group-hover:text-violet-700 sm:text-base">{product.name}</h3>
                    <p className="mt-1.5 line-clamp-2 text-[11px] font-bold leading-6 text-slate-500">{product.tagline}</p>
                  </div>
                </div>
                <div className="relative mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-[10px] font-black text-slate-400">پیشنهاد مرتبط</span>
                  {product.slug ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-3 py-1.5 text-[10px] font-black text-white shadow-lg shadow-violet-100 transition duration-300 group-hover:-translate-x-1">
                      مشاهده
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </span>
                  ) : null}
                </div>
              </article>
            );
            return product.slug ? <a key={product.slug} href={`/products/${encodeURIComponent(product.slug)}`} className="block h-full">{card}</a> : <div key={product.name} className="h-full">{card}</div>;
          })}
        </div>
      )}
    </Card>
  );
}

function ShareCard({ product }: { product: ProductDetail }) {
  const [copied, setCopied] = useState(false);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
  const url = `${siteUrl}/products/${product.slug}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(product.name)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };

  const handleNativeShare = async () => {
    const shareNavigator = navigator as Navigator & {
      share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
    };

    if (shareNavigator.share) {
      try {
        await shareNavigator.share({
          title: product.name,
          text: product.tagline,
          url,
        });
      } catch {
        // User cancelled the native share sheet.
      }
    } else {
      await handleCopy();
    }
  };

  return (
    <section
      className="group/share relative overflow-hidden rounded-[1.5rem] border border-violet-100 bg-white p-4 text-right shadow-[0_14px_42px_rgba(88,28,135,0.045)] transition-all duration-300 hover:border-violet-200 hover:shadow-[0_18px_50px_rgba(88,28,135,0.07)] sm:rounded-[1.75rem] sm:p-5"
      dir="rtl"
    >
      <span className="pointer-events-none absolute -left-16 -top-20 h-40 w-40 rounded-full bg-violet-100/70 blur-3xl transition-transform duration-700 group-hover/share:translate-x-6 group-hover/share:translate-y-4" />
      <span className="pointer-events-none absolute -bottom-20 right-10 h-36 w-36 rounded-full bg-sky-100/70 blur-3xl transition-transform duration-700 group-hover/share:-translate-x-6 group-hover/share:-translate-y-4" />

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 rounded-2xl bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700">
            <Share2 className="h-4 w-4" />
            اشتراک‌گذاری محصول
          </div>
          <h2 className="mt-3 text-lg font-black text-slate-950">{product.name} را معرفی کن</h2>
          <p className="mt-2 max-w-2xl text-sm font-semibold leading-7 text-slate-500">
            لینک این محصول را برای دوستان، هم‌تیمی‌ها یا کسانی که ممکن است به آن نیاز داشته باشند بفرست.
          </p>
        </div>

        <button
          type="button"
          onClick={handleNativeShare}
          className="group/nativeShare inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 text-xs font-black text-white shadow-[0_10px_22px_rgba(124,58,237,0.16)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-violet-700 hover:shadow-[0_14px_30px_rgba(124,58,237,0.20)] active:translate-y-0 active:scale-[0.985] focus:outline-none focus:ring-4 focus:ring-violet-100"
        >
          <Share2 className="h-4 w-4 transition-transform duration-200 group-hover/nativeShare:-translate-y-0.5 group-hover/nativeShare:translate-x-0.5" />
          <span>اشتراک‌گذاری سریع</span>
        </button>
      </div>

      <div className="relative mt-4 flex flex-col gap-2 rounded-[1.25rem] bg-slate-50/80 p-2.5 ring-1 ring-slate-100 sm:flex-row sm:items-center sm:gap-3 sm:rounded-[1.35rem]">
        <button
          type="button"
          onClick={handleCopy}
          className={cn(
            "group/copy inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl px-4 text-xs font-black transition-all duration-300 active:scale-[0.985] focus:outline-none focus:ring-4",
            copied
              ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
              : "bg-white text-violet-700 shadow-sm ring-violet-100 hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-800 hover:shadow-[0_10px_22px_rgba(109,40,217,0.10)]",
          )}
        >
          {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4 transition-transform duration-300 group-hover/copy:rotate-[-6deg]" />}
          {copied ? "کپی شد" : "کپی لینک"}
        </button>

        <div className="min-w-0 flex-1 rounded-2xl bg-white px-3 py-3 text-left text-xs font-bold text-slate-500 ring-1 ring-slate-100 transition-all duration-300 hover:ring-violet-100" dir="ltr">
          <span className="block truncate">{url}</span>
        </div>

        <div className="flex shrink-0 justify-end gap-2">
          <a
            href={telegramUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="اشتراک‌گذاری در تلگرام"
            className="group/telegram grid h-11 w-11 cursor-pointer place-items-center rounded-2xl bg-sky-50 text-sky-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-sky-100 hover:text-sky-700 hover:shadow-[0_12px_26px_rgba(2,132,199,0.12)] focus:outline-none focus:ring-4 focus:ring-sky-100"
          >
            <Send className="h-4 w-4 transition-transform duration-300 group-hover/telegram:-translate-y-0.5" />
          </a>
          <button
            type="button"
            onClick={handleNativeShare}
            aria-label="باز کردن پنجره اشتراک‌گذاری"
            className="group/shareIcon grid h-11 w-11 cursor-pointer place-items-center rounded-2xl bg-violet-50 text-violet-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-100 hover:text-violet-700 hover:shadow-[0_12px_26px_rgba(88,28,135,0.12)] focus:outline-none focus:ring-4 focus:ring-violet-100"
          >
            <Share2 className="h-4 w-4 transition-transform duration-300 group-hover/shareIcon:-translate-y-0.5" />
          </button>
        </div>
      </div>
    </section>
  );
}

type InitialInteraction = {
  state?: Record<"save" | "support" | "follow" | "vote", boolean>;
  counts?: Record<"save" | "support" | "follow" | "vote", number>;
  loggedIn?: boolean;
};

export default function RavajProductDetailPage({ product, initialInteraction }: { product: ProductDetail; initialInteraction?: InitialInteraction }) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("intro");
  const hasVisibleFaqItems = getVisibleFaqItems(product).length > 0;
  const interaction = useEntityInteraction("product", product.slug, {
    state: initialInteraction?.state,
    counts: initialInteraction?.counts,
    loggedIn: initialInteraction?.loggedIn,
    skipFetch: Boolean(initialInteraction),
  });
  // تعداد گفت‌وگوهای اضافه‌شده در همین صفحه تا باکس آمار «گفت‌وگو» زنده آپدیت شود
  const [extraDiscussions, setExtraDiscussions] = useState(0);
  // باز/هایلایت‌کردن یک گفت‌وگوی مشخص وقتی از داشبورد آمده‌ایم (?discussion=ID)
  const [highlightDiscussion, setHighlightDiscussion] = useState<string | undefined>(undefined);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [product.slug]);

  useEffect(() => {
    setExtraDiscussions(0);
  }, [product.slug]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("discussion");
    if (!id) return;
    setHighlightDiscussion(id);
    setActiveTab("discussions");
  }, [product.slug]);

  useEffect(() => {
    if (activeTab === "faq" && !hasVisibleFaqItems) {
      setActiveTab("intro");
    }
  }, [activeTab, hasVisibleFaqItems]);

  const handleVoteButtonClick = () => {
    if (!interaction.loggedIn) {
      window.location.href = "/auth"; // only registered users can vote
      return;
    }
    interaction.toggle("vote"); // toggle: کلیک دوباره رای را پس می‌گیرد
  };
  const goToDiscussions = () => {
    setActiveTab("discussions");
    requestAnimationFrame(() => {
      document.getElementById("product-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const tabsContent = useMemo(() => {
    if (activeTab === "intro") return <IntroTab product={product} onCreatorChat={goToDiscussions} />;
    if (activeTab === "faq") return hasVisibleFaqItems ? <FaqTab product={product} /> : <IntroTab product={product} onCreatorChat={goToDiscussions} />;
    if (activeTab === "discussions") return <DiscussionsTab discussions={product.discussions} slug={product.slug} onDiscussionAdded={() => setExtraDiscussions((n) => n + 1)} onDiscussionRemoved={() => setExtraDiscussions((n) => n - 1)} highlightId={highlightDiscussion} />;
    if (activeTab === "updates") return <UpdatesTab updates={product.updates} />;
    if (activeTab === "badges") return <BadgesTab product={product} />;
    return <SimilarProductsTab products={product.similarProducts} />;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, product, highlightDiscussion, hasVisibleFaqItems]);

  return (
    <main dir="rtl" lang="fa" className="min-h-screen bg-[#fbfaff] text-right text-slate-950" style={{ direction: "rtl" }}>
      <div className="mx-auto mt-17 max-w-[1500px] px-3 py-4 sm:px-5 sm:py-6 lg:px-8 lg:py-8" dir="rtl">
        <nav className="mb-4 flex items-center gap-2 overflow-x-auto whitespace-nowrap text-[11px] font-bold text-slate-500 [scrollbar-width:none] sm:mb-5 sm:text-xs [&::-webkit-scrollbar]:hidden" dir="rtl">
          <span>خانه</span>
          <ChevronLeft className="h-4 w-4" />
          <span>محصولات</span>
          <ChevronLeft className="h-4 w-4" />
          <span>{product.name}</span>
        </nav>

        <div className="grid items-stretch gap-4 lg:auto-rows-fr lg:grid-cols-[minmax(0,1.38fr)_430px] lg:gap-5 lg:[direction:ltr]">
          <div className="order-2 min-w-0 h-full lg:order-1 lg:[direction:rtl]" dir="rtl">
            <ProductGallery images={product.gallery} videoUrl={product.videoUrl} />
          </div>
          <aside className="order-1 min-w-0 h-full lg:order-2 lg:[direction:rtl]" dir="rtl">
            <ProductHeroCard product={product} hasVoted={interaction.state.vote} onVoteClick={handleVoteButtonClick} interaction={interaction} />
          </aside>
        </div>

        <div id="product-tabs" className="mt-4 space-y-4 scroll-mt-4 sm:mt-5 sm:space-y-5 sm:scroll-mt-6" dir="rtl">
          <StatsStrip product={product} live={interaction.counts} extraDiscussions={extraDiscussions} />
          <ReactionsBar reactions={product.reactions} slug={product.slug} />
          <Tabs activeTab={activeTab} setActiveTab={setActiveTab} product={product} />
          {tabsContent}
        </div>
      </div>
    </main>
  );
}
