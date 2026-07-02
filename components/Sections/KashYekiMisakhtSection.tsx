"use client";

import Link from "next/link";
import Image from "next/image";
import SupportButton from "@/components/shared/SupportButton";

function slugFromHref(href: string) {
  return href.split("/").filter(Boolean).pop() ?? "";
}
import {
  Children,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  Activity,
  BadgePlus,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Globe2,
  Heart,
  KeyRound,
  Package,
  Plus,
  ReceiptText,
  Search,
  Smartphone,
  TrendingUp,
  WalletCards,
  Lightbulb,
  Wifi,
} from "lucide-react";

type Accent = "purple" | "green" | "amber";
type NeedVisualType = "app" | "service" | "gadget";

type NeedItem = {
  title: string;
  description: string;
  href: string;
  category: string;
  categoryIcon: ElementType;
  visual: NeedVisualType;
  imageSrc?: string;
  imageAlt?: string;
  visualFit?: "cover" | "contain";
  accent: Accent;
  supporters: string;
  testers: string;
  raisedAmount: string;
  badge: string;
  badgeIcon: ElementType;
  featured?: boolean;
};

const SECTION_TITLE_ID = "wish-someone-built-title";
const SECTION_DESCRIPTION_ID = "wish-someone-built-description";
const NEEDS_LIST_NAME = "نیازهای واقعی کاربران در رواج";

const needs: NeedItem[] = [
  {
    title: "گجت هوشمند پیدا کردن اشیای گم‌شده",
    description:
      "ردیاب کوچک و هوشمند برای پیدا کردن سریع کلید، کیف و وسایل ارزشمند از طریق موبایل.",
    href: "/needs/smart-finder-gadget",
    category: "محصول فیزیکی",
    categoryIcon: Package,
    visual: "gadget",
    imageSrc: "/needs/images/smart-finder-gadget.webp",
    imageAlt: "تصویر نیاز گجت هوشمند پیدا کردن اشیای گم‌شده؛ ردیاب کوچک کنار کلید و موبایل",
    visualFit: "cover",
    accent: "green",
    supporters: "۱,۹۸۰",
    testers: "۷۶۰",
    raisedAmount: "۱۲.۵م",
    badge: "نیاز جدید",
    badgeIcon: BadgePlus,
  },
  {
    title: "ابزار مقایسه قیمت خدمات شهری",
    description:
      "مقایسه لحظه‌ای تعرفه شرکت‌های مختلف خدمات شهری برای انتخاب بهترین قیمت و کیفیت.",
    href: "/needs/local-services-price-comparison",
    category: "وب‌سایت / سرویس",
    categoryIcon: Globe2,
    visual: "service",
    imageSrc: "/needs/images/local-services-price-comparison.webp",
    imageAlt: "تصویر نیاز ابزار مقایسه قیمت خدمات شهری؛ داشبورد مقایسه تعرفه و خدمات",
    visualFit: "cover",
    accent: "amber",
    supporters: "۳,۸۷۰",
    testers: "۱,۴۶۰",
    raisedAmount: "۳۶.۸م",
    badge: "پرطرفدار",
    badgeIcon: TrendingUp,
    featured: true,
  },
  {
    title: "اپلیکیشن حساب‌تقسیم سفر گروهی",
    description:
      "تقسیم هزینه‌ها بین اعضای سفر به‌صورت خودکار، شفاف و بدون دردسر.",
    href: "/needs/group-travel-expense-app",
    category: "اپلیکیشن",
    categoryIcon: Smartphone,
    visual: "app",
    imageSrc: "/needs/images/group-travel-expense-app.webp",
    imageAlt: "تصویر نیاز اپلیکیشن حساب‌تقسیم سفر گروهی؛ رابط موبایل برای تقسیم هزینه سفر",
    visualFit: "cover",
    accent: "purple",
    supporters: "۲,۴۵۰",
    testers: "۹۸۰",
    raisedAmount: "۱۸.۹م",
    badge: "داغ هفته",
    badgeIcon: Heart,
  },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function CardCarousel({
  children,
  labels,
  }: {
  children: ReactNode;
  labels: string[];
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragStartX = useRef<number | null>(null);
  const dragOffsetRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(1);
  const items = Children.toArray(children);
  const maxIndex = Math.max(0, items.length - 1);
  const itemCount = items.length;

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const updateWidth = () => {
      setViewportWidth(Math.max(1, viewport.clientWidth));
    };

    updateWidth();

    const resizeObserver = new ResizeObserver(updateWidth);
    resizeObserver.observe(viewport);
    window.addEventListener("resize", updateWidth);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateWidth);
    };
  }, []);

  useEffect(() => {
    if (itemCount === 0) return;
    if (activeIndex > maxIndex) setActiveIndex(0);
  }, [activeIndex, itemCount, maxIndex]);

  const wrapIndex = (index: number) => {
    if (itemCount <= 0) return 0;
    return ((index % itemCount) + itemCount) % itemCount;
  };

  const goToIndex = (index: number) => {
    setActiveIndex(wrapIndex(index));
    dragOffsetRef.current = 0;
    setDragOffset(0);
    setIsDragging(false);
  };

  const isDesktop = () =>
    typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isDesktop()) return;
    dragStartX.current = event.clientX;
    dragOffsetRef.current = 0;
    setDragOffset(0);
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null || isDesktop()) return;

    const rawDelta = event.clientX - dragStartX.current;
    const maxDrag = viewportWidth * 0.62;
    const boundedDelta = Math.max(-maxDrag, Math.min(maxDrag, rawDelta));
    dragOffsetRef.current = boundedDelta;
    setDragOffset(boundedDelta);
  };

  const finishDrag = () => {
    if (dragStartX.current === null) return;

    const threshold = Math.min(92, Math.max(48, viewportWidth * 0.13));
    const finalOffset = dragOffsetRef.current;

    // مسیر موردنظر: کشیدن کارت از چپ به راست یعنی رفتن به کارت بعدی.
    if (finalOffset > threshold) {
      goToIndex(activeIndex + 1);
    } else if (finalOffset < -threshold) {
      goToIndex(activeIndex - 1);
    } else {
      dragOffsetRef.current = 0;
      setDragOffset(0);
      setIsDragging(false);
    }

    dragStartX.current = null;
  };

  const dragRatio = Math.min(1, Math.abs(dragOffset) / Math.max(viewportWidth * 0.42, 1));
  const dragDirection = dragOffset >= 0 ? 1 : -1;
  const previewIndex = wrapIndex(activeIndex + dragDirection);

  return (
    <div className="relative">
      <div
        ref={viewportRef}
        role="region"
        aria-label="اسلایدر نیازهای پیشنهادی کاربران در رواج"
        aria-roledescription="carousel"
        dir="rtl"
        className="overflow-hidden pb-1 lg:overflow-visible lg:pb-0"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onPointerLeave={finishDrag}
      >
        <div
          itemScope
          itemType="https://schema.org/ItemList"
          aria-label={NEEDS_LIST_NAME}
          className="kash-deck-stage grid touch-pan-y select-none items-stretch lg:grid-cols-3 lg:gap-4 xl:gap-5"
        >
          <meta itemProp="name" content={NEEDS_LIST_NAME} />
          <meta itemProp="numberOfItems" content={String(itemCount)} />

          {items.map((child, index) => {
            const isActive = activeIndex === index;
            const isPreview = index === previewIndex && index !== activeIndex && dragRatio > 0.015;
            const exitRotate = (dragOffset / Math.max(viewportWidth, 1)) * -7;
            const previewX = dragDirection > 0 ? -18 + dragRatio * 18 : 18 - dragRatio * 18;

            let x = "0px";
            let y = "10px";
            let rotate = "0deg";
            let scale = "0.94";
            let opacity = "0";
            let z = "1";
            let pointer = "none";
            let saturation = "0.94";
            let transition = isDragging ? "none" : "transform 260ms cubic-bezier(.2,.8,.2,1), opacity 220ms ease, filter 220ms ease";

            if (isActive) {
              x = `${dragOffset}px`;
              y = `${dragRatio * 2}px`;
              rotate = `${exitRotate}deg`;
              scale = `${1 - dragRatio * 0.018}`;
              opacity = `${1 - dragRatio * 0.18}`;
              z = "30";
              pointer = "auto";
              saturation = `${1 - dragRatio * 0.04}`;
            } else if (isPreview) {
              x = `${previewX}px`;
              y = `${4 - dragRatio * 4}px`;
              rotate = `${dragDirection * 1.2 * (1 - dragRatio)}deg`;
              scale = `${0.965 + dragRatio * 0.035}`;
              opacity = `${0.18 + dragRatio * 0.82}`;
              z = "20";
              saturation = `${0.94 + dragRatio * 0.06}`;
            }

            return (
              <div
                key={index}
                data-index={index}
                data-active={isActive ? "true" : undefined}
                aria-label={`کارت ${index + 1} از ${items.length}`}
                className="kash-deck-item col-start-1 row-start-1 min-w-0 lg:col-auto lg:row-auto"
                style={
                  {
                    animationDelay: `${index * 70}ms`,
                    '--deck-x': x,
                    '--deck-y': y,
                    '--deck-rotate': rotate,
                    '--deck-scale': scale,
                    '--deck-opacity': opacity,
                    '--deck-z': z,
                    '--deck-pointer': pointer,
                    '--deck-saturation': saturation,
                    '--deck-transition': transition,
                    '--deck-corner-opacity': isActive ? `${dragRatio * 0.24}` : "0",
                    '--deck-corner-x': `${dragOffset * 0.035}px`,
                    '--deck-corner-rotate': `${exitRotate * -1.4}deg`,
                  } as CSSProperties
                }
              >
                <div className="kash-deck-card relative h-full">
                  <span aria-hidden="true" className="kash-deck-corner" />
                  {child}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex flex-col items-center justify-center gap-2.5 lg:hidden">
        <div dir="rtl" className="inline-flex items-center gap-2 rounded-full border border-slate-100 bg-white/95 px-3 py-2 backdrop-blur">
          {labels.map((label, index) => (
            <button
              key={`${label}-${index}`}
              type="button"
              aria-label={`نمایش ${label}`}
              aria-current={activeIndex === index ? "true" : undefined}
              onClick={() => goToIndex(index)}
              className={cn(
                "h-2.5 rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
                activeIndex === index
                  ? "kash-active-pill w-9"
                  : "w-2.5 bg-slate-300 hover:bg-slate-400",
              )}
              style={
                activeIndex === index
                  ? ({ backgroundColor: "#7C3AED" } as CSSProperties)
                  : undefined
              }
            />
          ))}
        </div>

        <div dir="rtl" className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[11px] font-black text-slate-500 shadow-none ring-1 ring-slate-100">
          <span className="relative h-5 w-9 overflow-hidden rounded-full border border-slate-200 bg-white">
            <span className="kash-swipe-knob absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-slate-300" />
          </span>
          <span>برای دیدن نیاز بعدی، کارت را ورق بزن</span>
          <ChevronRight className="kash-swipe-arrow h-3.5 w-3.5" />
        </div>
      </div>

      <style>{`
        @media (max-width: 1023px) {
          .kash-deck-stage {
            perspective: 1200px;
            perspective-origin: center;
            transform-style: preserve-3d;
          }

          .kash-deck-item {
            z-index: var(--deck-z);
            opacity: var(--deck-opacity);
            pointer-events: var(--deck-pointer);
            transform: translate3d(var(--deck-x), var(--deck-y), 0) rotate(var(--deck-rotate)) scale(var(--deck-scale));
            filter: saturate(var(--deck-saturation));
            transition: var(--deck-transition);
            will-change: transform, opacity, filter;
            transform-style: preserve-3d;
          }

          .kash-deck-card {
            transform-style: preserve-3d;
            backface-visibility: hidden;
          }

          .kash-deck-corner {
            position: absolute;
            inset-block-start: 12px;
            left: 12px;
            z-index: 30;
            width: 44px;
            height: 44px;
            border-radius: 14px 24px 14px 28px;
            background: linear-gradient(135deg, rgba(255,255,255,.98), rgba(124,58,237,.14));
            box-shadow: none;
            opacity: var(--deck-corner-opacity);
            transform-origin: top left;
            transform: translate3d(var(--deck-corner-x), 0, 20px) rotate(var(--deck-corner-rotate));
            transition: opacity 140ms linear, transform 140ms linear;
            pointer-events: none;
          }
        }

        @media (min-width: 1024px) {
          .kash-deck-item {
            opacity: 1 !important;
            pointer-events: auto !important;
            transform: none !important;
            filter: none !important;
            z-index: auto !important;
          }

          .kash-deck-corner {
            display: none;
          }
        }

        @media (prefers-reduced-motion: no-preference) {
          .kash-deck-item {
            animation: kash-card-enter 460ms cubic-bezier(.2,.8,.2,1) both;
          }

          .kash-active-pill {
            animation: kash-pill-glow 1.45s ease-in-out infinite;
          }

          .kash-swipe-knob {
            animation: kash-swipe-knob 1.35s ease-in-out infinite;
          }

          .kash-swipe-arrow {
            animation: kash-swipe-arrow 1.35s ease-in-out infinite;
          }
        }

        @keyframes kash-card-enter {
          from { opacity: 0; filter: blur(5px); }
          to { opacity: 1; filter: blur(0); }
        }

        @keyframes kash-pill-glow {
          0%, 100% { box-shadow: 0 0 0 0 rgba(124, 58, 237, .18); }
          50% { box-shadow: 0 0 0 6px rgba(124, 58, 237, 0); }
        }

        @keyframes kash-swipe-knob {
          0%, 100% { left: 7px; opacity: .55; }
          50% { left: 20px; opacity: 1; }
        }

        @keyframes kash-swipe-arrow {
          0%, 100% { transform: translateX(0); opacity: .45; }
          50% { transform: translateX(3px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}


// نیازِ واقعی از /api/needs را روی اسلاتِ نمایشی می‌نشانیم (استایلِ کارت حفظ، محتوا واقعی)
// تا نیازهای ثبت‌شده روی صفحهٔ اصلی دیده شوند.
type ApiNeedItem = { slug: string; title: string; description: string; category: string | null; cover: string | null; supportCount: number; readyCount: number };
const faNum = (n: number) => new Intl.NumberFormat("fa-IR").format(n);

function mergeRealNeed(slot: NeedItem, real: ApiNeedItem): NeedItem {
  return {
    ...slot,
    title: real.title,
    description: real.description || slot.description,
    href: `/needs/${encodeURIComponent(real.slug)}`,
    category: real.category || slot.category,
    imageSrc: real.cover || slot.imageSrc,
    imageAlt: real.title,
    supporters: faNum(real.supportCount),
    testers: faNum(real.readyCount),
  };
}

export default function KashYekiMisakhtSection() {
  const [realNeeds, setRealNeeds] = useState<ApiNeedItem[]>([]);
  useEffect(() => {
    let active = true;
    fetch("/api/needs")
      .then((r) => r.json())
      .then((d) => { if (active && Array.isArray(d.needs)) setRealNeeds(d.needs as ApiNeedItem[]); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const displayNeeds = useMemo(
    () => needs.map((slot, i) => (realNeeds[i] ? mergeRealNeed(slot, realNeeds[i]) : slot)),
    [realNeeds],
  );

  const orderedNeeds = [...displayNeeds].sort(
    (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)),
  );

  return (
    <section
      id="wish-someone-built"
      dir="rtl"
      aria-labelledby={SECTION_TITLE_ID}
      aria-describedby={SECTION_DESCRIPTION_ID}
      itemScope
      itemType="https://schema.org/WebPageElement"
      className="relative isolate w-full overflow-hidden bg-white px-4 py-7 sm:px-5 md:px-6 lg:px-8 lg:py-9 xl:py-11"
    >
      <meta itemProp="name" content="کاش یکی می‌ساخت؛ نیازهای واقعی کاربران رواج" />
      <meta
        itemProp="description"
        content="بخشی برای کشف نیازهای واقعی کاربران، حمایت از ایده‌های قابل ساخت و ثبت نیازهای تازه در رواج."
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-white" />

      <div className="relative mx-auto w-full max-w-[1900px]">
        <header className="relative mb-4 flex flex-col items-center gap-3 text-center md:mb-5 lg:mb-9 lg:block lg:text-right">
          <div className="min-w-0 lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[920px]">
            <h2 id={SECTION_TITLE_ID} itemProp="headline" className="flex items-center justify-center gap-2.5 text-[22px] font-black leading-tight tracking-tight text-slate-950 sm:text-[25px] md:text-[28px] lg:w-fit lg:justify-end lg:text-[27px] xl:text-[31px]">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-violet-600 drop-shadow-[0_12px_22px_rgba(109,40,217,0.20)] sm:h-11 sm:w-11">
                <Lightbulb className="h-6 w-6 stroke-[2.4] sm:h-9 sm:w-9 lg:h-8 lg:w-8 xl:h-9 xl:w-9" />
              </span>
              <span>کاش یکی می‌ساخت</span>
            </h2>

            <p id={SECTION_DESCRIPTION_ID} itemProp="description" className="mx-auto mt-2 max-w-[720px] text-[12px] font-semibold leading-6 text-slate-500 sm:text-[13px] md:text-[13.5px] lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[760px] lg:text-right xl:whitespace-nowrap">
              نیازهای واقعی کاربران رواج که منتظر یک محصول، سرویس یا راه‌حل عالی هستند.
            </p>
          </div>

          <Link
            href="/needs"
            aria-label="مشاهده همه نیازهای ثبت‌شده در رواج"
            title="مشاهده همه نیازها"
            className="group inline-flex w-fit items-center justify-center gap-2 self-center text-[13px] font-black text-violet-700 no-underline transition-all duration-300 hover:-translate-x-1 hover:text-violet-800 md:text-sm lg:absolute lg:left-0 lg:top-[52px] lg:text-[15px]"
          >
            <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            <span>مشاهده همه نیازها</span>
          </Link>
        </header>

        <CardCarousel labels={orderedNeeds.map((need) => need.badge)}>
          {orderedNeeds.map((need, index) => (
            <NeedCard key={need.title} need={need} position={index + 1} />
          ))}
        </CardCarousel>

        <div className="mt-5 overflow-hidden rounded-[26px] border border-violet-200 bg-white/85 p-3 shadow-[0_18px_54px_rgba(109,40,217,0.09)] backdrop-blur md:p-2.5 lg:mt-6 lg:p-3">
          <div className="flex flex-col items-stretch gap-4 rounded-[22px] bg-gradient-to-l from-violet-50 via-white to-violet-50/80 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:gap-3 md:px-3 md:py-3 lg:px-5 lg:py-4">
            <div className="flex min-w-0 items-center gap-3 text-center sm:text-right md:gap-2 lg:gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-600 shadow-[0_12px_26px_rgba(109,40,217,0.12)] md:h-9 md:w-9 md:rounded-xl lg:h-11 lg:w-11 lg:rounded-2xl">
                <Lightbulb className="h-5 w-5 stroke-[2.4] md:h-4 md:w-4 lg:h-5 lg:w-5" />
              </span>
              <p className="min-w-0 text-[13px] font-bold leading-7 text-slate-600 md:whitespace-nowrap md:text-[12px] md:leading-6 lg:text-[14px] lg:leading-7 xl:text-[15px]">
                نیازتان را پیدا نکردید؟
                <Link href="/me?view=need-submit" className="mx-1 font-black text-violet-700 underline-offset-4 transition hover:text-violet-900 hover:underline">
                  ایده‌تان را ثبت کنید
                </Link>
                و حمایت بگیرید.
              </p>
            </div>

            <Link
              href="/me?view=need-submit"
              aria-label="ثبت نیاز جدید در رواج"
              title="ثبت نیاز جدید"
              className="group/me?view=product-submit-need inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 px-5 text-[13px] font-black text-white no-underline shadow-[0_14px_34px_rgba(109,40,217,0.24)] transition-all duration-500 hover:-translate-y-0.5 hover:from-violet-800 hover:to-violet-600 hover:shadow-[0_18px_42px_rgba(109,40,217,0.32)] active:translate-y-1 md:h-10 md:gap-1.5 md:rounded-xl md:px-4 md:text-[12px] lg:h-11 lg:gap-2 lg:rounded-2xl lg:px-5 lg:text-[13px]"
            >
              <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full border border-transparent transition-all duration-300 ease-out group-hover/me?view=product-submit-need:border-white group-hover/me?view=product-submit-need:bg-white/10 group-hover/me?view=product-submit-need:shadow-[0_0_0_4px_rgba(255,255,255,0.14)] md:h-6 md:w-6 lg:h-[26px] lg:w-[26px]">
                <Plus className="h-[18px] w-[18px] transition-transform duration-500 ease-out group-hover/me?view=product-submit-need:rotate-180 md:h-4 md:w-4 lg:h-[18px] lg:w-[18px]" />
              </span>
              <span>ثبت نیاز جدید</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function NeedCard({
  need,
  position,
}: {
  need: NeedItem;
  position: number;
}) {
  const CategoryIcon = need.categoryIcon;
  const BadgeIcon = need.badgeIcon;

  return (
    <article
      itemProp="itemListElement"
      itemScope
      itemType="https://schema.org/ListItem"
      aria-labelledby={`${need.visual}-${position}-need-title`}
      aria-describedby={`${need.visual}-${position}-need-description`}
      className={cn(
        "group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[22px] border bg-white p-4 text-right shadow-none transition-all duration-500 lg:rounded-[28px] lg:p-4 lg:shadow-[0_12px_38px_rgba(43,31,93,0.06)] lg:hover:-translate-y-1 lg:hover:shadow-[0_22px_66px_rgba(109,40,217,0.12)] xl:p-5",
        need.featured
          ? "border-amber-300 bg-white lg:shadow-[0_18px_58px_rgba(245,158,11,0.12)] hover:border-amber-400"
          : "border-slate-100 hover:border-violet-300",
      )}
    >
      <meta itemProp="position" content={String(position)} />
      <meta itemProp="name" content={need.title} />
      <meta itemProp="description" content={need.description} />
      <meta itemProp="url" content={need.href} />
      <meta itemProp="category" content={need.category} />
      {need.imageSrc ? <meta itemProp="image" content={need.imageSrc} /> : null}
      <meta itemProp="keywords" content={[need.category, need.badge, ...(need.featured ? ["نیاز پرتکرار"] : [])].join(", ")} />

      <DecorativeGlow accent={need.accent} />

      <div className="relative z-10 flex h-full min-w-0 flex-col md:grid md:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] md:items-center md:gap-x-4 lg:flex lg:flex-col lg:items-stretch lg:gap-x-0">
        <div className="relative mb-3.5 overflow-hidden rounded-[18px] border border-slate-100 bg-white p-3 shadow-none md:col-start-1 md:row-span-3 md:mb-0 md:h-full lg:mb-4 lg:h-auto lg:rounded-[24px] lg:p-3 lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] xl:mb-5 xl:p-4">
          <div className="absolute right-3 top-3 z-20">
            <StatusBadge
              icon={CategoryIcon}
              label={need.category}
              accent={need.accent}
            />
          </div>

          <div className="absolute left-3 top-3 z-20">
            <span
              className={cn(
                "inline-flex h-7 items-center justify-center gap-1.5 rounded-xl px-2.5 text-[10.5px] font-black shadow-sm lg:h-7 lg:px-2 lg:text-[10px] xl:h-8 xl:px-3 xl:text-[11px]",
                need.featured
                  ? "bg-amber-100 text-amber-700"
                  : "bg-violet-50 text-violet-600",
              )}
            >
              <span>{need.badge}</span>
              <BadgeIcon className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5" />
            </span>
          </div>

          <Link href={need.href} aria-label={`مشاهده نیاز ${need.title}`} className="block cursor-pointer">
            <NeedIllustration need={need} />
          </Link>
        </div>

        <h3 id={`${need.visual}-${position}-need-title`} itemProp="name" className="line-clamp-2 text-center text-[16px] font-black leading-6 text-slate-950 sm:text-[18px] md:col-start-2 md:text-right md:text-[20px] md:leading-8 lg:min-h-[48px] lg:text-center lg:text-[16.5px] lg:leading-6 xl:min-h-[56px] xl:text-[19px] xl:leading-7">
          <Link href={need.href} className="cursor-pointer transition-colors hover:text-violet-700">
            {need.title}
          </Link>
        </h3>

        <p id={`${need.visual}-${position}-need-description`} itemProp="description" className="mx-auto mt-1 line-clamp-2 max-w-[92%] text-center text-[11px] font-semibold leading-5 text-slate-500 sm:text-[12px] md:col-start-2 md:mx-0 md:max-w-full md:text-right md:text-[13px] md:leading-6 lg:mx-auto lg:min-h-[38px] lg:max-w-[92%] lg:text-center lg:text-[10.8px] lg:leading-[1.75] xl:min-h-[44px] xl:text-[12px] xl:leading-[1.8]">
          {need.description}
        </p>

        <div className="mt-auto pt-3 md:col-start-2 md:pt-4 lg:pt-4 xl:pt-5">
          <StatsPanel need={need} />

          <div className="mt-2 grid grid-cols-[1.2fr_0.8fr] gap-2 xl:mt-3 xl:gap-3">
            <SupportButton
              entityType="need"
              slug={slugFromHref(need.href)}
              type="support"
              label="حمایت می‌کنم"
              activeLabel="حمایت شد"
              loginLabel="برای حمایت وارد شو"
              icon={Heart}
              className="inline-flex h-10 w-full min-w-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 px-3 text-[12.5px] font-black text-white shadow-[0_12px_28px_rgba(109,40,217,0.22)] transition-all duration-500 hover:-translate-y-0.5 hover:from-violet-800 hover:to-violet-600 active:translate-y-1 lg:h-10 lg:px-3 lg:text-[12px] xl:h-11 xl:px-4 xl:text-[13px]"
              activeClassName="inline-flex h-10 w-full min-w-0 items-center justify-center gap-2 rounded-2xl border-2 border-violet-300 bg-violet-100 px-3 text-[12.5px] font-black text-violet-700 shadow-[0_12px_28px_rgba(109,40,217,0.14)] transition-all duration-500 hover:-translate-y-0.5 hover:bg-violet-200 lg:h-10 lg:px-3 lg:text-[12px] xl:h-11 xl:px-4 xl:text-[13px]"
            />

            <Link
              href={need.href}
              aria-label={`مشاهده جزئیات نیاز ${need.title}`}
              title={`جزئیات ${need.title}`}
              itemProp="url"
              className="inline-flex h-10 min-w-0 items-center justify-center gap-2 rounded-2xl border border-slate-100 bg-slate-50 px-3 text-[12.5px] font-black text-slate-600 no-underline transition-all duration-500 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 active:translate-y-1 lg:h-10 lg:px-3 lg:text-[12px] xl:h-11 xl:px-4 xl:text-[13px]"
            >
              <ChevronLeft className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:-translate-x-0.5" />
              <span className="truncate">جزئیات</span>
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

function StatsPanel({ need }: { need: NeedItem }) {
  const metrics = [
    {
      icon: Heart,
      value: need.supporters,
      label: "حمایت",
      accent: "purple" as const,
    },
    {
      icon: FlaskConical,
      value: need.testers,
      label: "آماده تست",
      accent: "green" as const,
    },
    {
      icon: WalletCards,
      value: need.raisedAmount,
      label: "مبلغ جمع‌شده",
      accent: "amber" as const,
    },
  ];

  return (
    <div className="relative grid grid-cols-3 overflow-hidden rounded-[16px] border border-slate-100 bg-white/90 shadow-[0_8px_20px_rgba(15,23,42,0.035)] lg:rounded-[22px]">
      <span className="pointer-events-none absolute bottom-3 top-3 right-1/3 z-10 w-px bg-slate-100" />
      <span className="pointer-events-none absolute bottom-3 top-3 right-2/3 z-10 w-px bg-slate-100" />

      {metrics.map((metric) => (
        <NeedMetric key={metric.label} {...metric} />
      ))}
    </div>
  );
}

function StatusBadge({
  icon: Icon,
  label,
  accent,
}: {
  icon: ElementType;
  label: string;
  accent: Accent;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-8 max-w-[160px] items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-black shadow-[0_8px_18px_rgba(15,23,42,0.08)] backdrop-blur lg:h-7 lg:px-2 lg:text-[10px] xl:h-8 xl:px-3 xl:text-[11px]",
        accent === "purple" && "bg-violet-50/95 text-violet-600",
        accent === "green" && "bg-emerald-50/95 text-emerald-600",
        accent === "amber" && "bg-violet-50/95 text-violet-600",
      )}
    >
      <span className="truncate">{label}</span>
      <Icon className="h-3.5 w-3.5 shrink-0 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5" />
    </span>
  );
}

function NeedMetric({
  icon: Icon,
  value,
  label,
  accent,
}: {
  icon: ElementType;
  value: string;
  label: string;
  accent: "purple" | "green" | "amber";
}) {
  return (
    <div className="relative z-20 flex min-w-0 flex-col items-center justify-center px-1 py-2 text-center lg:py-2.5 xl:py-3">
      <span
        className={cn(
          "mb-0.5 hidden h-7 w-7 place-items-center rounded-xl lg:grid lg:h-7 lg:w-7 lg:rounded-2xl xl:h-8 xl:w-8",
          accent === "purple" && "bg-violet-50 text-violet-600",
          accent === "green" && "bg-emerald-50 text-emerald-600",
          accent === "amber" && "bg-amber-50 text-amber-600",
        )}
      >
        <Icon className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4" />
      </span>
      <span className="block whitespace-nowrap text-[9.5px] font-extrabold leading-4 text-slate-500 lg:text-[9.5px] lg:leading-5 xl:text-[10.5px]">
        {label}
      </span>
      <strong className="block max-w-full whitespace-nowrap text-[14px] font-black leading-5 text-slate-950 lg:text-[14px] lg:leading-6 xl:text-[16px]">
        {value}
      </strong>
    </div>
  );
}

function NeedIllustration({ need }: { need: NeedItem }) {
  const { visual, accent, imageSrc, imageAlt, visualFit = "contain" } = need;

  return (
    <div
      className={cn(
        "relative grid h-[190px] place-items-center overflow-hidden rounded-[18px] transition-transform duration-500 group-hover:scale-[1.015] sm:h-[210px] md:h-full md:min-h-[230px] lg:h-[218px] lg:min-h-0 lg:rounded-[20px] xl:h-[260px]",
        accent === "purple" &&
          "bg-gradient-to-br from-violet-50 via-white to-violet-100/80",
        accent === "green" &&
          "bg-gradient-to-br from-emerald-50 via-white to-emerald-100/80",
        accent === "amber" &&
          "bg-gradient-to-br from-amber-50 via-white to-violet-100/80",
      )}
    >
      <span
        className={cn(
          "pointer-events-none absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl sm:h-20 sm:w-20 lg:h-28 lg:w-28",
          accent === "purple" && "bg-violet-200/55",
          accent === "green" && "bg-emerald-200/55",
          accent === "amber" && "bg-amber-200/55",
        )}
      />

      {imageSrc ? (
        <div className="absolute inset-0 z-10 h-full w-full">
          <Image
            src={imageSrc}
            alt={imageAlt ?? `تصویر نیاز ${need.title}`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 92vw, 520px"
            className={cn(
              "h-full w-full rounded-[18px] object-center lg:rounded-[20px]",
              visualFit === "contain" ? "object-contain" : "object-cover"
            )}
          />
        </div>
      ) : (
        <>
          {visual === "app" && <AppVisual />}
          {visual === "service" && <ServiceVisual />}
          {visual === "gadget" && <GadgetVisual />}
        </>
      )}
    </div>
  );
}

function AppVisual() {
  return (
    <div className="relative z-10 h-[72px] w-[122px] sm:h-[80px] sm:w-[134px] lg:h-[92px] lg:w-[152px] xl:h-[108px] xl:w-[180px]">
      <div className="absolute right-6 top-1 h-[68px] w-[50px] rotate-3 rounded-[20px] border-[4px] border-violet-500 bg-white shadow-[0_14px_28px_rgba(109,40,217,0.16)] sm:h-[76px] sm:w-[54px] lg:h-[88px] lg:w-[62px] lg:rounded-[20px] xl:h-[104px] xl:w-[74px]">
        <div className="mx-auto mt-2 h-1.5 w-8 rounded-full bg-violet-200 lg:w-6" />
        <div className="mt-4 space-y-2 px-3 lg:mt-3 lg:space-y-1.5 lg:px-2.5">
          <span className="block h-2 rounded-full bg-violet-100" />
          <span className="block h-2 w-2/3 rounded-full bg-violet-100" />
          <span className="block h-2 rounded-full bg-violet-100" />
        </div>
      </div>
      <div className="absolute bottom-4 left-3 rounded-xl bg-white/90 p-2 text-amber-500 shadow-[0_12px_24px_rgba(245,158,11,0.14)] lg:rounded-2xl lg:p-2.5 xl:p-3">
        <ReceiptText className="h-6 w-6 lg:h-6 lg:w-6 xl:h-8 xl:w-8" />
      </div>
      <span className="absolute bottom-2 left-16 h-6 w-6 rounded-full bg-amber-300 shadow-[0_10px_20px_rgba(245,158,11,0.18)] lg:left-20 lg:h-7 lg:w-7 xl:h-8 xl:w-8" />
      <span className="absolute left-3 top-4 rounded-full bg-white px-3 py-1 text-[11px] font-black text-violet-600 shadow-md lg:px-2 lg:text-[10px] xl:px-3 xl:text-[11px]">
        $$$
      </span>
    </div>
  );
}

function ServiceVisual() {
  return (
    <div className="relative z-10 h-[84px] w-[154px] sm:h-[92px] sm:w-[166px] lg:h-[92px] lg:w-[166px] xl:h-[108px] xl:w-[196px]">
      <div className="absolute inset-x-2 top-3 rounded-[18px] border border-violet-100 bg-white shadow-[0_14px_28px_rgba(109,40,217,0.12)] lg:inset-x-3 lg:top-3 lg:rounded-[22px]">
        <div className="flex h-5 items-center gap-1.5 rounded-t-[18px] bg-gradient-to-l from-violet-600 to-violet-400 px-3 lg:h-6 lg:rounded-t-[22px] lg:px-3">
          <span className="h-2 w-2 rounded-full bg-white/80" />
          <span className="h-2 w-2 rounded-full bg-white/55" />
          <span className="h-2 w-2 rounded-full bg-white/35" />
        </div>
        <div className="space-y-1.5 p-2.5 lg:space-y-2 lg:p-3 xl:p-4">
          <div className="flex h-6 items-center rounded-lg bg-slate-50 px-2 text-violet-500 lg:h-7 lg:rounded-xl lg:px-3">
            <Search className="h-4 w-4" />
            <span className="mr-2 h-2 flex-1 rounded-full bg-slate-200" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <span className="grid h-7 place-items-center rounded-lg bg-sky-50 text-sky-500 lg:h-8 lg:rounded-xl">
              <Activity className="h-4 w-4" />
            </span>
            <span className="grid h-7 place-items-center rounded-lg bg-amber-50 text-amber-500 lg:h-8 lg:rounded-xl">
              <TrendingUp className="h-4 w-4" />
            </span>
            <span className="grid h-7 place-items-center rounded-lg bg-emerald-50 text-emerald-500 lg:h-8 lg:rounded-xl">
              <BarChart3 className="h-4 w-4" />
            </span>
          </div>
        </div>
      </div>
      <span className="absolute bottom-0 left-1 grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-600 to-violet-400 text-white shadow-[0_12px_24px_rgba(109,40,217,0.20)] lg:h-10 lg:w-10 lg:rounded-2xl xl:h-12 xl:w-12">
        <BarChart3 className="h-6 w-6 lg:h-5 lg:w-5 xl:h-6 xl:w-6" />
      </span>
    </div>
  );
}

function GadgetVisual() {
  return (
    <div className="relative z-10 h-[86px] w-[150px] sm:h-[94px] sm:w-[160px] lg:h-[94px] lg:w-[160px] xl:h-[112px] xl:w-[190px]">
      <span className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-100/80 sm:h-20 sm:w-20 lg:h-24 lg:w-24 xl:h-28 xl:w-28" />
      <div className="absolute left-11 top-3 h-14 w-14 rounded-full bg-slate-800 shadow-[0_14px_28px_rgba(15,23,42,0.20)] sm:left-12 sm:h-16 sm:w-16 lg:left-12 lg:h-16 lg:w-16 xl:left-14 xl:h-20 xl:w-20">
        <span className="absolute inset-5 rounded-full border-4 border-slate-500 bg-slate-700 lg:inset-4 xl:inset-5" />
        <span className="absolute right-4 top-4 h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.9)] lg:right-3 lg:top-3" />
      </div>
      <KeyRound className="absolute bottom-3 right-8 h-9 w-9 -rotate-12 text-slate-500 sm:h-10 sm:w-10 lg:right-8 lg:h-10 lg:w-10 xl:right-10 xl:h-12 xl:w-12" />
      <Wifi className="absolute left-4 top-4 h-6 w-6 rotate-45 text-emerald-300 lg:h-8 lg:w-8 xl:h-10 xl:w-10" />
    </div>
  );
}

function DecorativeGlow({ accent }: { accent: Accent }) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute -left-20 -top-24 hidden h-44 w-44 rounded-full blur-3xl transition-opacity duration-500 group-hover:opacity-90 lg:block",
        accent === "purple" && "bg-violet-100/70",
        accent === "green" && "bg-emerald-100/70",
        accent === "amber" && "bg-amber-100/70",
      )}
    />
  );
}
