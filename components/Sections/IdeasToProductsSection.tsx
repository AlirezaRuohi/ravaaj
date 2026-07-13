"use client";

import Link from "next/link";
import { ResilientImage } from "@/components/media/ResilientImage";
import { readJsonResponse } from "@/lib/http/read-json-response";
import {
  Children,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  ArrowUpLeft,
  Banknote,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Gift,
  Layers3,
  Lightbulb,
  MousePointerClick,
  PackageCheck,
  Handshake,
  Target,
  TrendingUp,
  UsersRound,
  WalletCards,
} from "lucide-react";

type IdeaVisualType = "digital" | "physical" | "prototype";

type IdeaItem = {
  title: string;
  description: string;
  href: string;
  stage: string;
  stageIcon: ElementType;
  visual: IdeaVisualType;
  imageSrc?: string;
  imageAlt?: string;
  visualFit?: "contain" | "cover";
  targetAmount: string;
  raisedAmount: string;
  contributors: string;
  progress: number;
  reward: string;
  badge: string;
  badgeIcon: ElementType;
  featured?: boolean;
};


type ApiHamrahiItem = {
  slug: string;
  title: string;
  subtitle?: string;
  description?: string;
  stage?: string;
  image?: string;
  collected?: number;
  goal?: number;
  companions?: number;
  gift?: string;
  badges?: string[];
};

const faCompact = (value: number) => {
  if (value >= 1_000_000) return `${Number((value / 1_000_000).toFixed(1)).toLocaleString("fa-IR")} میلیون`;
  return value.toLocaleString("fa-IR");
};

function apiHamrahiToIdea(item: ApiHamrahiItem, index: number): IdeaItem {
  const goal = Math.max(0, item.goal ?? 0);
  const raised = Math.max(0, item.collected ?? 0);
  const progress = goal > 0 ? Math.min(100, Math.round((raised / goal) * 100)) : 0;
  const visuals: IdeaVisualType[] = ["digital", "physical", "prototype"];
  const stageIcons = [MousePointerClick, Layers3, FlaskConical];
  return {
    title: item.title,
    description: item.description || item.subtitle || "",
    href: `/hamrahi/${encodeURIComponent(item.slug)}`,
    stage: item.stage || "در مسیر ساخت",
    stageIcon: stageIcons[index % stageIcons.length],
    visual: visuals[index % visuals.length],
    imageSrc: item.image,
    imageAlt: item.title,
    visualFit: item.image ? "cover" : "contain",
    targetAmount: goal ? faCompact(goal) : "هدف آزاد",
    raisedAmount: raised ? faCompact(raised) : "۰",
    contributors: `${(item.companions ?? 0).toLocaleString("fa-IR")} نفر`,
    progress,
    reward: item.gift || "هدیه همراهی",
    badge: item.badges?.[0] || "همراهی فعال",
    badgeIcon: index === 0 ? Handshake : index === 1 ? PackageCheck : Target,
    featured: index === 0,
  };
}

const SECTION_TITLE_ID = "ideas-to-products-title";
const SECTION_DESCRIPTION_ID = "ideas-to-products-description";
const IDEAS_LIST_NAME = "ایده‌های قابل تبدیل به محصول در رواج";

const ideas: IdeaItem[] = [
  {
    title: "ابزار مدیریت سفارش اینستاگرام",
    description:
      "برای فروشنده‌هایی که سایت ندارند و سفارش‌ها را از دایرکت، واتساپ و تماس پیگیری می‌کنند.",
    href: "/hamrahi/instagram-order-manager",
    stage: "دموی قابل تست",
    stageIcon: MousePointerClick,
    visual: "digital",
    imageSrc: "/needs/images/instagram-order-tool.webp",
    imageAlt: "تصویر ایده ابزار مدیریت سفارش اینستاگرام با موبایل، چت‌ها و جریان ثبت و ارسال سفارش",
    visualFit: "cover",
    targetAmount: "۱۸۰ میلیون",
    raisedAmount: "۷۲ میلیون",
    contributors: "۳۱ نفر",
    progress: 40,
    reward: "یک ماه استفاده رایگان",
    badge: "آماده همراهی",
    badgeIcon: Handshake,
    featured: true,
  },
  {
    title: "دفتر برنامه‌ریزی پارچه‌ای",
    description:
      "دفتر قابل شخصی‌سازی برای برنامه‌ریزی روزانه، با جلد پارچه‌ای و بخش‌های مخصوص هدف‌گذاری.",
    href: "/hamrahi/kids-education-kit",
    stage: "نمونه اولیه",
    stageIcon: Layers3,
    visual: "physical",
    imageSrc: "/needs/images/fabric-planner.webp",
    imageAlt: "تصویر ایده دفتر برنامه‌ریزی پارچه‌ای با جلد پارچه‌ای، برگه‌های برنامه‌ریزی و تب‌های رنگی",
    visualFit: "cover",
    targetAmount: "۹۰ میلیون",
    raisedAmount: "۵۴ میلیون",
    contributors: "۴۸ نفر",
    progress: 60,
    reward: "تخفیف اولین سری تولید",
    badge: "نمونه واقعی",
    badgeIcon: PackageCheck,
  },
  {
    title: "چراغ رومیزی قابل حمل",
    description:
      "چراغی سبک و شارژی برای میز کار، مطالعه و سفر که برای رسیدن به نسخه نهایی دنبال بازخورد است.",
    href: "/hamrahi/smart-plant-box",
    stage: "پروتوتایپ",
    stageIcon: FlaskConical,
    visual: "prototype",
    imageSrc: "/needs/images/portable-desk-lamp.webp",
    imageAlt: "تصویر ایده چراغ رومیزی قابل حمل با نور گرم و طراحی شارژی و جمع‌وجور",
    visualFit: "cover",
    targetAmount: "۲۴۰ میلیون",
    raisedAmount: "۱۳۲ میلیون",
    contributors: "۶۵ نفر",
    progress: 55,
    reward: "کد خرید ویژه هنگام عرضه",
    badge: "در مسیر ساخت",
    badgeIcon: Target,
  },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function CardCarousel({
  children,
  labels,
  accent,
}: {
  children: ReactNode;
  labels: string[];
  accent: string;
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
        aria-label="اسلایدر ایده‌های قابل تبدیل به محصول در رواج"
        aria-roledescription="carousel"
        dir="rtl"
        className="overflow-hidden pb-1 lg:overflow-visible lg:pb-0"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onPointerLeave={finishDrag}
      >
        <div className="ideas-deck-stage grid touch-pan-y select-none items-stretch lg:grid-cols-3 lg:gap-4 xl:gap-5">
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
            const transition = isDragging ? "none" : "transform 260ms cubic-bezier(.2,.8,.2,1), opacity 220ms ease, filter 220ms ease";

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
                className="ideas-deck-item col-start-1 row-start-1 min-w-0 lg:col-auto lg:row-auto"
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
                <div className="ideas-deck-card relative h-full">
                  <span aria-hidden="true" className="ideas-deck-corner" />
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
                  ? "ideas-active-pill w-9"
                  : "w-2.5 bg-slate-300 hover:bg-slate-400",
              )}
              style={
                activeIndex === index
                  ? ({ backgroundColor: accent } as CSSProperties)
                  : undefined
              }
            />
          ))}
        </div>

        <div dir="rtl" className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[11px] font-black text-slate-500 shadow-none ring-1 ring-slate-100">
          <span className="relative h-5 w-9 overflow-hidden rounded-full border border-slate-200 bg-white">
            <span className="ideas-swipe-knob absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-slate-300" />
          </span>
          <span>برای دیدن ایده‌های بعدی، کارت را ورق بزن</span>
          <ChevronRight className="ideas-swipe-arrow h-3.5 w-3.5" />
        </div>
      </div>

      <style>{`
        @media (max-width: 1023px) {
          .ideas-deck-stage {
            perspective: 1200px;
            perspective-origin: center;
            transform-style: preserve-3d;
          }

          .ideas-deck-item {
            z-index: var(--deck-z);
            opacity: var(--deck-opacity);
            pointer-events: var(--deck-pointer);
            transform: translate3d(var(--deck-x), var(--deck-y), 0) rotate(var(--deck-rotate)) scale(var(--deck-scale));
            filter: saturate(var(--deck-saturation));
            transition: var(--deck-transition);
            will-change: transform, opacity, filter;
            transform-style: preserve-3d;
          }

          .ideas-deck-card {
            transform-style: preserve-3d;
            backface-visibility: hidden;
          }

          .ideas-deck-corner {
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
          .ideas-deck-item {
            opacity: 1 !important;
            pointer-events: auto !important;
            transform: none !important;
            filter: none !important;
            z-index: auto !important;
          }

          .ideas-deck-corner {
            display: none;
          }
        }

        @media (prefers-reduced-motion: no-preference) {
          .ideas-deck-item {
            animation: ideas-card-enter 460ms cubic-bezier(.2,.8,.2,1) both;
          }

          .ideas-active-pill {
            animation: ideas-pill-glow 1.45s ease-in-out infinite;
          }

          .ideas-swipe-knob {
            animation: ideas-swipe-knob 1.35s ease-in-out infinite;
          }

          .ideas-swipe-arrow {
            animation: ideas-swipe-arrow 1.35s ease-in-out infinite;
          }
        }

        @keyframes ideas-card-enter {
          from { opacity: 0; filter: blur(5px); }
          to { opacity: 1; filter: blur(0); }
        }

        @keyframes ideas-pill-glow {
          0%, 100% { box-shadow: 0 0 0 0 rgba(124, 58, 237, .18); }
          50% { box-shadow: 0 0 0 6px rgba(124, 58, 237, 0); }
        }

        @keyframes ideas-swipe-knob {
          0%, 100% { left: 7px; opacity: .55; }
          50% { left: 20px; opacity: 1; }
        }

        @keyframes ideas-swipe-arrow {
          0%, 100% { transform: translateX(0); opacity: .45; }
          50% { transform: translateX(3px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}


const ideasAccentStyle = {
  "--ideas-accent": "#7C3AED",
  "--ideas-accent-dark": "#6D28D9",
  "--ideas-accent-soft": "rgba(124, 58, 237, 0.10)",
  "--ideas-accent-visual": "rgba(124, 58, 237, 0.34)",
  "--ideas-accent-badge": "#F5F3FF",
  "--ideas-accent-ring": "#DDD6FE",
  "--ideas-accent-glow": "rgba(221, 214, 254, 0.72)",
  "--ideas-accent-shadow": "rgba(124, 58, 237, 0.22)",
  "--ideas-accent-shadow-soft": "rgba(124, 58, 237, 0.14)",
} as CSSProperties & Record<string, string>;

export default function IdeasToProductsSection() {
  const [realIdeas, setRealIdeas] = useState<IdeaItem[]>([]);

  useEffect(() => {
    let active = true;
    fetch("/api/hamrahi", { cache: "no-store", credentials: "include" })
      .then(async (response) => {
        if (!response.ok) return { items: [] as ApiHamrahiItem[] };
        return readJsonResponse<{ items?: ApiHamrahiItem[] }>(response, "دریافت همراهی‌ها");
      })
      .then((data) => {
        if (active) setRealIdeas(Array.isArray(data.items) ? data.items.slice(0, 3).map(apiHamrahiToIdea) : []);
      })
      .catch(() => { if (active) setRealIdeas([]); });
    return () => { active = false; };
  }, []);

  const orderedIdeas = realIdeas;

  if (orderedIdeas.length === 0) return null;

  return (
    <section
      id="ideas-to-products"
      dir="rtl"
      aria-labelledby={SECTION_TITLE_ID}
      aria-describedby={SECTION_DESCRIPTION_ID}
      itemScope
      itemType="https://schema.org/WebPageElement"
      style={ideasAccentStyle}
      className="relative isolate w-full overflow-hidden bg-white px-4 py-7 sm:px-5 md:px-6 lg:px-8 lg:py-9 xl:py-11"
    >
      <meta itemProp="name" content="ایده‌هایی که می‌توانند محصول شوند" />
      <meta
        itemProp="description"
        content="بخشی از لندینگ رواج برای معرفی ایده‌ها، نمونه‌های اولیه و پروژه‌هایی که می‌توانند به محصول تبدیل شوند و دنبال همراه، بازخورد و حمایت اولیه هستند."
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-white" />

      <div className="relative mx-auto w-full max-w-[1900px]">
        <header className="relative mb-4 flex flex-col items-center gap-3 text-center md:mb-5 lg:mb-9 lg:block lg:text-right">
          <div className="min-w-0 lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[920px]">
            <h2 id={SECTION_TITLE_ID} itemProp="headline" className="flex items-center justify-center gap-2.5 text-[22px] font-black leading-tight tracking-tight text-slate-800 sm:text-[25px] md:text-[28px] lg:w-fit lg:justify-end lg:text-[27px] xl:text-[31px]">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-[var(--ideas-accent)] sm:h-11 sm:w-11">
                <Lightbulb className="h-8 w-8 stroke-[2.4] sm:h-9 sm:w-9 lg:h-8 lg:w-8 xl:h-9 xl:w-9" />
              </span>
              <span>ایده‌هایی که می‌توانند محصول شوند</span>
            </h2>

            <p id={SECTION_DESCRIPTION_ID} itemProp="description" className="mx-auto mt-2 max-w-[720px] text-[12px] font-semibold leading-6 text-slate-500 sm:text-[13px] md:text-[13.5px] lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[760px] lg:text-right xl:whitespace-nowrap">
              ایده‌ها و نمونه‌های اولیه‌ای که در رواج می‌توانند به محصول تبدیل شوند و دنبال همراه، بازخورد و حمایت اولیه هستند.
            </p>
          </div>

          <Link
            href="/hamrahi"
            aria-label="مشاهده همه دعوت‌های همراهی رواج"
            title="مشاهده همه دعوت‌های همراهی"
            className="group inline-flex w-fit items-center justify-center gap-2 self-center text-[13px] font-black text-[var(--ideas-accent)] no-underline transition-all duration-300 hover:-translate-x-1 hover:text-[var(--ideas-accent-dark)] md:text-sm lg:absolute lg:left-0 lg:top-[52px] lg:text-[15px]"
          >
            <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            <span>مشاهده همه دعوت‌های همراهی</span>
          </Link>
        </header>

        <div
          itemScope
          itemType="https://schema.org/ItemList"
          aria-label={IDEAS_LIST_NAME}
        >
          <meta itemProp="name" content={IDEAS_LIST_NAME} />
          <meta itemProp="numberOfItems" content={String(orderedIdeas.length)} />

          <CardCarousel labels={orderedIdeas.map((idea) => idea.badge)} accent="var(--ideas-accent)">
            {orderedIdeas.map((idea, index) => (
              <IdeaCard key={idea.title} idea={idea} position={index + 1} />
            ))}
          </CardCarousel>
        </div>

        <div className="mt-5 overflow-hidden rounded-[26px] border border-slate-100 bg-white/90 p-3 shadow-[0_18px_54px_rgba(43,31,93,0.06)] backdrop-blur md:p-2.5 lg:mt-6 lg:p-3">
          <div className="flex flex-col items-stretch gap-4 rounded-[22px] bg-slate-50/55 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:gap-3 md:px-3 md:py-3 lg:px-5 lg:py-4">
            <div className="flex min-w-0 items-center gap-3 text-center sm:text-right md:gap-2 lg:gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-[var(--ideas-accent)] shadow-[0_12px_26px_rgba(43,31,93,0.06)] ring-1 ring-slate-100 md:h-9 md:w-9 md:rounded-xl lg:h-11 lg:w-11 lg:rounded-2xl">
                <Lightbulb className="h-5 w-5 stroke-[2.4] md:h-4 md:w-4 lg:h-5 lg:w-5" />
              </span>
              <p className="min-w-0 text-[13px] font-bold leading-7 text-slate-600 md:whitespace-nowrap md:text-[12px] md:leading-6 lg:text-[14px] lg:leading-7 xl:text-[15px]">
                ایده یا نمونه اولیه داری؟{" "}
                <Link href="/me?view=need-submit" className="inline whitespace-nowrap font-black text-[var(--ideas-accent)] underline-offset-4 transition hover:underline">
                  رواج، شروع جذب همراه
                </Link>{" "}
                <span className="inline whitespace-nowrap">
                  و بازخورد واقعی است.
                </span>
              </p>
            </div>

            <Link
              href="/me?view=idea-submit"
              aria-label="ثبت ایده جدید در رواج"
              title="ثبت ایده جدید"
              className="group/new-idea inline-flex h-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-[13px] font-black text-slate-700 no-underline shadow-[0_12px_28px_rgba(43,31,93,0.06)] transition-[border-color,box-shadow,color] duration-500 hover:border-[var(--ideas-accent-ring)] hover:text-[var(--ideas-accent)] hover:shadow-[0_16px_36px_rgba(43,31,93,0.08)] active:brightness-95 md:h-10 md:rounded-xl md:px-4 md:text-[12px] lg:h-11 lg:rounded-2xl lg:px-5 lg:text-[13px]"
            >
              <span className="inline-flex items-center justify-center gap-2 transition-transform duration-300 ease-out group-hover/new-idea:-translate-y-[1px]">
                <span className="grid h-[28px] w-[28px] shrink-0 place-items-center rounded-full border border-transparent text-[var(--ideas-accent)] transition-all duration-300 ease-out group-hover/new-idea:border-white group-hover/new-idea:bg-white group-hover/new-idea:text-amber-500 group-hover/new-idea:shadow-[0_0_0_4px_rgba(255,255,255,0.18),0_0_20px_rgba(250,204,21,0.38)] md:h-6 md:w-6 lg:h-[28px] lg:w-[28px]">
                  <Lightbulb className="h-[18px] w-[18px] transition-all duration-500 ease-out group-hover/new-idea:scale-110 group-hover/new-idea:fill-current" />
                </span>
                <span>ثبت ایده جدید</span>
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function IdeaCard({
  idea,
  position,
}: {
  idea: IdeaItem;
  position: number;
}) {
  const StageIcon = idea.stageIcon;
  const BadgeIcon = idea.badgeIcon;

  return (
    <article
      itemProp="itemListElement"
      itemScope
      itemType="https://schema.org/ListItem"
      aria-labelledby={`${idea.visual}-${position}-idea-title`}
      aria-describedby={`${idea.visual}-${position}-idea-description`}
      className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[22px] border border-slate-100 bg-white p-3.5 text-right shadow-none transition-all duration-500 hover:border-[var(--ideas-accent-ring)] lg:rounded-[28px] lg:p-3 lg:shadow-[0_12px_38px_rgba(43,31,93,0.055)] lg:hover:-translate-y-[2px] lg:hover:shadow-[0_22px_66px_rgba(43,31,93,0.09)] xl:p-4"
    >
      <meta itemProp="position" content={String(position)} />
      <meta itemProp="name" content={idea.title} />
      <meta itemProp="mainEntity" content={IDEAS_LIST_NAME} />
      <meta itemProp="description" content={idea.description} />
      <meta itemProp="url" content={idea.href} />
      <meta itemProp="category" content={idea.stage} />
      {idea.imageSrc ? <meta itemProp="image" content={idea.imageSrc} /> : null}
      <meta itemProp="keywords" content={[idea.stage, idea.badge, idea.reward].join(", ")} />
      <DecorativeGlow />

      <div className="relative z-10 flex h-full min-w-0 flex-col md:grid md:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] md:items-center md:gap-x-4 lg:flex lg:flex-col lg:items-stretch lg:gap-x-0">
        <div className="relative mb-3 overflow-hidden rounded-[18px] border border-slate-100 bg-white p-2.5 shadow-none md:col-start-1 md:row-span-2 md:mb-0 md:h-full lg:mb-3 lg:h-auto lg:rounded-[24px] lg:p-2.5 lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] xl:mb-4 xl:p-3">
          <div className="absolute right-3 top-3 z-20">
            <StatusBadge icon={StageIcon} label={idea.stage} />
          </div>

          <div className="absolute left-3 top-3 z-20">
            <span
              className={cn(
                "inline-flex h-7 items-center justify-center gap-1.5 rounded-xl px-2.5 text-[10.5px] font-black shadow-none ring-1 lg:h-7 lg:px-2 lg:text-[10px] xl:h-8 xl:px-3 xl:text-[11px]",
                idea.featured
                  ? "bg-[var(--ideas-accent-badge)] text-[var(--ideas-accent)] ring-[var(--ideas-accent-ring)]"
                  : "bg-white/90 text-slate-500 ring-slate-100",
              )}
            >
              <BadgeIcon className="h-3.5 w-3.5" />
              <span>{idea.badge}</span>
            </span>
          </div>

          <IdeaVisual idea={idea} />
        </div>

        <div className="flex flex-1 flex-col md:col-start-2 md:min-w-0 lg:col-auto">
          <h3 id={`${idea.visual}-${position}-idea-title`} itemProp="name" className="line-clamp-2 text-[16px] font-black leading-6 text-slate-800 sm:text-[18px] md:text-[21px] md:leading-8 lg:text-[17px] lg:leading-6 xl:text-[20px] xl:leading-7">
            {idea.title}
          </h3>

          <p id={`${idea.visual}-${position}-idea-description`} itemProp="description" className="mt-1 line-clamp-2 text-[11px] font-semibold leading-5 text-slate-500 sm:text-[12px] md:text-[13px] md:leading-6 lg:text-[12px] lg:leading-6 xl:text-[13px] xl:leading-7">
            {idea.description}
          </p>

          <div className="mt-2.5 rounded-[16px] border border-slate-100 bg-white p-2.5 lg:rounded-[22px] lg:p-3">
            <div className="mb-1.5 flex items-center justify-between gap-3 lg:mb-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-slate-500">
                <TrendingUp className="h-3.5 w-3.5 text-[var(--ideas-accent)]" />
                پیشرفت همراهی
              </span>
              <span className="text-[12px] font-black text-[var(--ideas-accent)]">
                {idea.progress}٪
              </span>
            </div>

            <div className="h-1.5 overflow-hidden rounded-full bg-white ring-1 ring-slate-100">
              <span
                className="block h-full rounded-full bg-[var(--ideas-accent)] transition-all duration-700"
                style={{ width: `${idea.progress}%` }}
              />
            </div>

            <div className="mt-1.5 grid grid-cols-3 gap-1.5 lg:mt-3 lg:gap-2">
              <Metric
                icon={WalletCards}
                value={idea.targetAmount}
                label="موردنیاز"
                tone="slate"
              />
              <Metric
                icon={Banknote}
                value={idea.raisedAmount}
                label="جمع‌شده"
                tone="emerald"
              />
              <Metric
                icon={UsersRound}
                value={idea.contributors}
                label="همراه شده‌اند"
                tone="violet"
              />
            </div>
          </div>

          <div className="mt-2 rounded-[14px] border border-dashed border-slate-200 bg-white px-2.5 py-2 lg:mt-3 lg:rounded-[20px] lg:px-3 lg:py-3">
            <div className="flex items-start gap-2">
              <Gift className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ideas-accent)]" />
              <p className="text-[11.5px] font-black leading-5 text-slate-600 lg:text-[11px] xl:text-[12px]">
                هدیه همراهی:
                <span className="mr-1 text-slate-700">{idea.reward}</span>
              </p>
            </div>
          </div>

          <div className="group/cta mt-2.5 h-10 w-full rounded-2xl lg:mt-4 lg:h-12">
            <Link
              href={idea.href}
              aria-label={`همراهی با ایده ${idea.title}`}
              title={`همراهی با ${idea.title}`}
              itemProp="url"
              className="relative isolate flex h-10 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl border border-[var(--ideas-accent)] bg-[var(--ideas-accent-soft)] px-4 text-[12px] font-black text-white no-underline shadow-[0_10px_24px_var(--ideas-accent-shadow)] transition-[transform,background-color,border-color,box-shadow,color,filter] duration-300 ease-out will-change-transform before:pointer-events-none before:absolute before:inset-0 before:z-0 before:origin-right before:scale-x-100 before:bg-[var(--ideas-accent)] before:transition-transform before:duration-500 before:ease-out group-hover/cta:-translate-y-px group-hover/cta:text-[var(--ideas-accent)] group-hover/cta:shadow-[0_16px_36px_var(--ideas-accent-shadow-soft)] group-hover/cta:before:scale-x-0 group-active/cta:translate-y-0 group-active/cta:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ideas-accent)] focus-visible:ring-offset-2 lg:h-11 lg:text-[13px]"
            >
              <span className="relative z-10">همراه این ایده شو</span>
              <ArrowUpLeft className="relative z-10 h-4 w-4 transition-transform duration-500 group-hover/cta:-translate-x-0.5" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

function StatusBadge({
  icon: Icon,
  label,
}: {
  icon: ElementType;
  label: string;
}) {
  return (
    <span className="inline-flex h-8 items-center justify-center gap-1.5 rounded-xl bg-white/90 px-3 text-[11px] font-black text-slate-500 shadow-none ring-1 ring-slate-100 lg:h-7 lg:px-2 lg:text-[10px] xl:h-8 xl:px-3 xl:text-[11px]">
      <Icon className="h-3.5 w-3.5 text-slate-400" />
      <span>{label}</span>
    </span>
  );
}

function Metric({
  icon: Icon,
  value,
  label,
  tone = "slate",
}: {
  icon: ElementType;
  value: string;
  label: string;
  tone?: "slate" | "emerald" | "violet";
}) {
  const tones = {
    slate: {
      wrapper:
        "border-slate-200/80 bg-slate-50/95 hover:border-slate-300/80 hover:bg-slate-100/90",
      icon: "text-slate-500",
      value: "text-slate-700",
      label: "text-slate-500",
    },
    emerald: {
      wrapper:
        "border-emerald-200/80 bg-emerald-50/90 hover:border-emerald-300/80 hover:bg-emerald-100/80",
      icon: "text-emerald-600",
      value: "text-emerald-700",
      label: "text-emerald-600",
    },
    violet: {
      wrapper:
        "border-violet-200/80 bg-violet-50/90 hover:border-violet-300/80 hover:bg-violet-100/80",
      icon: "text-violet-600",
      value: "text-violet-700",
      label: "text-violet-600",
    },
  } as const;

  const palette = tones[tone];

  return (
    <div
      className={cn(
        "rounded-xl border px-1.5 py-1.5 shadow-none transition-colors duration-300 lg:rounded-2xl lg:px-2 lg:py-2.5 lg:shadow-sm",
        palette.wrapper,
      )}
    >
      <div className="flex items-center justify-center gap-1 text-center">
        <Icon className={cn("hidden h-3.5 w-3.5 shrink-0 sm:block", palette.icon)} />
        <span
          className={cn(
            "text-[11px] font-black leading-none lg:text-[10.5px] xl:text-[12px]",
            palette.value,
          )}
        >
          {value}
        </span>
      </div>
      <p
        className={cn(
          "mt-0.5 text-center text-[9.5px] font-bold leading-4 lg:mt-1 lg:text-[9.5px] lg:leading-5 xl:text-[10px]",
          palette.label,
        )}
      >
        {label}
      </p>
    </div>
  );
}

function IdeaVisual({ idea }: { idea: IdeaItem }) {
  const { visual, imageSrc, imageAlt, visualFit = "cover" } = idea;

  return (
    <div className="relative h-[152px] overflow-hidden rounded-[18px] sm:h-[164px] md:h-full md:min-h-[238px] lg:h-[196px] lg:min-h-0 lg:rounded-[22px] xl:h-[232px]">
      <div className="absolute inset-0 bg-gradient-to-br from-white via-[var(--ideas-accent-bg)] to-[var(--ideas-accent-soft)]" />
      <div className="absolute inset-x-0 bottom-2 mx-auto h-16 w-16 rounded-full bg-[var(--ideas-accent-glow)] blur-2xl sm:h-20 sm:w-20 lg:bottom-5 lg:h-24 lg:w-24 xl:h-32 xl:w-32" />

      {imageSrc ? (
        <div className="absolute inset-0 z-10 h-full w-full overflow-hidden rounded-[18px] lg:rounded-[22px]">
          <ResilientImage
            src={imageSrc}
            alt={imageAlt ?? `تصویر ایده ${idea.title}`}
            loading="lazy"
            decoding="async"
            className={cn(
              "absolute inset-0 h-full w-full object-center transition-transform duration-500 group-hover:scale-[1.03]",
              visualFit === "contain" ? "object-contain p-2 sm:p-3" : "object-cover"
            )}
            fallback={<div className="grid h-full place-items-center text-xs font-black text-violet-400">تصویر در دسترس نیست</div>}
          />
        </div>
      ) : (
        <div className="relative z-10 flex h-full items-end justify-center pt-7 sm:pt-8 lg:pt-12">
          <>
            {visual === "digital" && <DigitalVisual />}
            {visual === "physical" && <PhysicalVisual />}
            {visual === "prototype" && <PrototypeVisual />}
          </>
        </div>
      )}
    </div>
  );
}

function DigitalVisual() {
  return (
    <div className="relative z-10 w-[96px] rounded-[22px] border border-slate-100 bg-white p-1.5 shadow-none lg:shadow-[0_16px_34px_rgba(43,31,93,0.09)] sm:w-[106px] lg:w-[122px] lg:rounded-[28px] lg:p-2 xl:w-[158px]">
      <div className="overflow-hidden rounded-[18px] bg-white p-2 ring-1 ring-slate-100 lg:rounded-[22px] lg:p-3">
        <div className="mb-1.5 h-6 rounded-xl bg-[var(--ideas-accent-visual)] lg:mb-3 lg:h-9 lg:rounded-2xl" />
        <div className="space-y-2">
          <span className="block h-2 rounded-full bg-slate-100" />
          <span className="block h-2 w-4/5 rounded-full bg-slate-100" />
          <span className="block h-2 w-2/3 rounded-full bg-slate-100" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          <span className="h-6 rounded-xl bg-slate-50 lg:h-11 lg:rounded-2xl" />
          <span className="h-6 rounded-xl bg-slate-50 lg:h-11 lg:rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

function PhysicalVisual() {
  return (
    <div className="relative z-10 flex items-end gap-3">
      <div className="h-16 w-[58px] rotate-[-4deg] rounded-[20px] border-4 border-white bg-[var(--ideas-accent-visual)] shadow-none lg:shadow-none lg:shadow-[0_18px_36px_rgba(15,23,42,0.09)] sm:h-20 sm:w-[66px] lg:h-24 lg:w-20 xl:h-32 xl:w-[104px]">
        <div className="m-3 h-4 rounded-full bg-white/80" />
        <div className="mx-3 mt-3 space-y-2">
          <span className="block h-2 rounded-full bg-white/70" />
          <span className="block h-2 w-2/3 rounded-full bg-white/70" />
        </div>
      </div>
      <div className="h-11 w-10 rotate-[6deg] rounded-[16px] border-4 border-white bg-slate-50 shadow-none lg:shadow-[0_14px_28px_rgba(15,23,42,0.08)] sm:h-14 sm:w-12 lg:h-16 lg:w-[52px] xl:h-[88px] xl:w-[72px]" />
    </div>
  );
}

function PrototypeVisual() {
  return (
    <div className="relative z-10 grid h-20 w-28 place-items-center rounded-[24px] border border-white/80 bg-white shadow-none lg:shadow-none lg:shadow-[0_18px_36px_rgba(15,23,42,0.09)] sm:h-24 sm:w-32 lg:h-28 lg:w-32 lg:rounded-[30px] xl:h-36 xl:w-44">
      <div className="grid h-12 w-12 place-items-center rounded-[20px] bg-[var(--ideas-accent-visual)] text-[var(--ideas-accent)] shadow-inner sm:h-14 sm:w-14 lg:h-16 lg:w-16 lg:rounded-[26px] xl:h-[88px] xl:w-[88px]">
        <FlaskConical className="h-9 w-9 lg:h-8 lg:w-8 xl:h-10 xl:w-10" />
      </div>
      <span className="absolute -right-3 top-8 h-6 w-6 rounded-full bg-slate-50" />
      <span className="absolute -left-2 bottom-9 h-4 w-4 rounded-full bg-slate-100" />
    </div>
  );
}

function DecorativeGlow() {
  return (
    <>
      <div className="pointer-events-none absolute -right-16 -top-16 hidden h-36 w-36 rounded-full bg-[var(--ideas-accent-badge)] blur-3xl transition-opacity duration-500 group-hover:opacity-90 lg:block" />
      <div className="pointer-events-none absolute -bottom-20 left-10 hidden h-36 w-36 rounded-full bg-slate-100/60 blur-3xl lg:block" />
    </>
  );
}
