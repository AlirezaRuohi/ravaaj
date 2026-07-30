"use client";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import { ResilientImage } from "@/components/media/ResilientImage";
import Link from "next/link";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BarChart3,
  Box,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Bookmark,
  Clock3,
  Flame,
  Globe2,
  Lightbulb,
  Heart,
  LayoutGrid,
  Loader2,
  MessageSquare,
  Plus,
  Rocket,
  Search,
  Smartphone,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEntityInteraction } from "@/lib/hooks/useEntityInteraction";
import { CONTENT_CATEGORIES, NEED_SOLUTION_STATUS, normalizeContentCategory, type NeedSolutionStatus } from "@/lib/content-taxonomy";

type NeedCategory = "همه نیازها" | (typeof CONTENT_CATEGORIES)[number];
type NeedStatus = NeedSolutionStatus;
type SortKey = "today" | "support" | "fund" | "ready" | "newest";

type Need = {
  id: number;
  slug: string;
  title: string;
  description: string;
  fullDescription: string;
  category: string;
  status: NeedStatus;
  imageTone: "travel" | "city" | "key" | "shop" | "invoice" | "wallet";
  image: string | null;
  supportCount: number;
  readyCount: number;
  collectedAmount: number;
  rank: number | null;
  rankScore: number;
  supported: boolean;
  loggedIn: boolean;
  reviewStatus?: string;
  isOwner?: boolean;
  visibility?: "public" | "owner_only";
  hot?: boolean;
  createdAt: string;
};

type CategoryItem = {
  label: NeedCategory;
  icon: LucideIcon;
};

const categoryIcons: Record<(typeof CONTENT_CATEGORIES)[number], LucideIcon> = {
  "اپلیکیشن موبایل": Smartphone,
  "وب‌سایت و SaaS": Globe2,
  "ابزار دیجیتال": Wrench,
  "خدمات": Briefcase,
  "آموزش و محتوا": MessageSquare,
  "سلامت": Heart,
  "مالی": BarChart3,
  "فروش و بازاریابی": Rocket,
  "بهره‌وری": CheckCircle2,
  "سایر": Box,
};

const categories: CategoryItem[] = [
  { label: "همه نیازها", icon: LayoutGrid },
  ...CONTENT_CATEGORIES.map((label) => ({ label, icon: categoryIcons[label] })),
];

const sortOptions: { key: SortKey; label: string; icon: LucideIcon }[] = [
  { key: "today", label: "داغ‌ترین امروز", icon: Flame },
  { key: "support", label: "بیشترین حمایت", icon: Heart },
  { key: "fund", label: "بیشترین مبلغ جمع‌شده", icon: BarChart3 },
  { key: "ready", label: "آماده ساخت", icon: CheckCircle2 },
  { key: "newest", label: "جدیدترین", icon: Clock3 },
];

const needStatuses: NeedStatus[] = Object.values(NEED_SOLUTION_STATUS);
const NEED_TONES: Need["imageTone"][] = ["travel", "city", "key", "shop", "invoice", "wallet"];
const NEED_STATUS_SET = new Set<string>(needStatuses);

const NEED_CARD_SUMMARY_LIMIT = 96;

function makeNeedCardSummary(summary: string | null | undefined, description: string | null | undefined) {
  const source = (summary || description || "").replace(/\s+/g, " ").trim();
  if (source.length <= NEED_CARD_SUMMARY_LIMIT) return source;
  return `${source.slice(0, NEED_CARD_SUMMARY_LIMIT).trim()}…`;
}

export type ApiNeed = {
  slug: string;
  title: string;
  description: string;
  summary: string | null;
  category: string | null;
  cover: string | null;
  supportCount: number;
  readyCount: number;
  collectedAmount: number;
  rank?: number | null;
  rankScore?: number;
  hasSolution: boolean;
  hasRelatedProduct?: boolean;
  solutionStatus?: string;
  supported?: boolean;
  loggedIn?: boolean;
  reviewStatus?: string;
  isOwner?: boolean;
  visibility?: "public" | "owner_only";
  createdAt: string;
};

// نگاشتِ نیازِ دیتابیس به شکلِ نمایشیِ صفحه (با coercionِ دسته/وضعیت به مقادیر مجاز).
function apiToNeed(item: ApiNeed, index: number): Need {
  const category = normalizeContentCategory(item.category);
  const status = typeof item.solutionStatus === "string" && NEED_STATUS_SET.has(item.solutionStatus)
    ? (item.solutionStatus as NeedStatus)
    : NEED_SOLUTION_STATUS.none;
  return {
    id: index + 1,
    slug: item.slug,
    title: item.title,
    description: makeNeedCardSummary(item.summary, item.description),
    fullDescription: item.description ?? "",
    category,
    status,
    imageTone: NEED_TONES[index % NEED_TONES.length],
    image: item.cover || null,
    supportCount: item.supportCount ?? 0,
    readyCount: item.readyCount ?? 0,
    collectedAmount: item.collectedAmount ?? 0,
    rank: item.rank ?? null,
    rankScore: item.rankScore ?? 0,
    supported: item.supported === true,
    loggedIn: item.loggedIn === true,
    reviewStatus: item.reviewStatus,
    isOwner: item.isOwner === true,
    visibility: item.visibility,
    createdAt: item.createdAt ?? new Date().toISOString(),
  };
}

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function toPersianDigits(value: string | number) {
  return String(value).replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function formatToman(value: number) {
  return `${toPersianDigits(value.toLocaleString("fa-IR"))} تومان`;
}

function formatCompactToman(value: number) {
  if (value >= 1_000_000_000) {
    return `${toPersianDigits((value / 1_000_000_000).toLocaleString("fa-IR", { maximumFractionDigits: 1 }))} میلیارد تومان`;
  }

  if (value >= 1_000_000) {
    return `${toPersianDigits((value / 1_000_000).toLocaleString("fa-IR", { maximumFractionDigits: 1 }))} میلیون تومان`;
  }

  return formatToman(value);
}

function statusClass(status: NeedStatus) {
  if (status === "بدون راه‌حل") return "bg-rose-50 text-rose-500 border-rose-100";
  if (status === "در حال ساخت") return "bg-emerald-50 text-emerald-600 border-emerald-100";
  return "bg-amber-50 text-amber-600 border-amber-100";
}

const REVIEW_STATUS_LABELS: Record<string, string> = {
  draft: "پیش‌نویس",
  pending_review: "در انتظار بررسی",
  needs_edit: "نیازمند اصلاح",
  approved: "تأییدشده",
  published: "منتشرشده",
  paused: "متوقف‌شده",
  rejected: "ردشده",
  removed: "حذف‌شده",
};

function ownerReviewClass(status?: string) {
  if (status === "needs_edit" || status === "rejected") return "border-rose-200 bg-rose-50 text-rose-700";
  if (status === "approved" || status === "published") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  return "border-amber-200 bg-amber-50 text-amber-700";
}


function getResponsivePageSize() {
  if (typeof window === "undefined") return 12;

  const width = window.innerWidth;

  // xl and larger: 4 columns × 3 rows
  if (width >= 1280) return 12;

  // 1024px laptop/tablet-landscape: 3 columns × 4 rows
  if (width >= 1024) return 12;

  // tablet: 2 columns × 4 rows
  if (width >= 640) return 8;

  // mobile: one comfortable vertical page
  return 6;
}

function useResponsivePageSize() {
  const [pageSize, setPageSize] = useState(12);

  useEffect(() => {
    function updatePageSize() {
      setPageSize(getResponsivePageSize());
    }

    const cancelInitialUpdate = scheduleEffectTask(updatePageSize);
    window.addEventListener("resize", updatePageSize);

    return () => {
      cancelInitialUpdate();
      window.removeEventListener("resize", updatePageSize);
    };
  }, []);

  return pageSize;
}

export default function Needs({ initialNeeds }: { initialNeeds: ApiNeed[] }) {
  const [activeCategory, setActiveCategory] = useState<NeedCategory>("همه نیازها");
  const [activeStatuses, setActiveStatuses] = useState<NeedStatus[]>([]);
  const [sort, setSort] = useState<SortKey>("today");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = useResponsivePageSize();

  // نیازها فقط از دیتابیس خوانده می‌شوند؛ داده نمونه یا fallback نمایشی نداریم.
  const [realNeeds, setRealNeeds] = useState<Need[]>(() => initialNeeds.map(apiToNeed));
  const [isLoadingNeeds, setIsLoadingNeeds] = useState(false);
  const isInitialHydrationRef = useRef(true);
  useEffect(() => {
    let active = true;
    const isInitialHydration = isInitialHydrationRef.current;
    isInitialHydrationRef.current = false;
    const cancelLoadingUpdate = isInitialHydration
      ? () => undefined
      : scheduleEffectTask(() => setIsLoadingNeeds(true));
    fetch("/api/needs?includeMine=1", { cache: "no-store", credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("دریافت نیازها ناموفق بود.");
        return response.json();
      })
      .then((d) => {
        if (active) setRealNeeds(Array.isArray(d.needs) ? (d.needs as ApiNeed[]).map(apiToNeed) : []);
      })
      .catch(() => {
        // محتوای عمومی رندرشده روی سرور را در خطای موقت API حفظ می‌کنیم.
      })
      .finally(() => { if (active) setIsLoadingNeeds(false); });
    return () => {
      active = false;
      cancelLoadingUpdate();
    };
  }, []);
  const needs = realNeeds;

  const filteredNeeds = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return needs
      .filter((need) => activeCategory === "همه نیازها" || need.category === activeCategory)
      .filter((need) => activeStatuses.length === 0 || activeStatuses.includes(need.status))
      .filter((need) => {
        if (!normalizedSearch) return true;

        return [need.title, need.description, need.fullDescription, need.category, need.status]
          .join(" ")
          .toLowerCase()
          .includes(normalizedSearch);
      })
      .sort((a, b) => {
        if (sort === "support") return b.supportCount - a.supportCount;
        if (sort === "fund") return b.collectedAmount - a.collectedAmount;
        if (sort === "ready") return b.readyCount - a.readyCount;
        if (sort === "newest") {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }

        return (b.rankScore || 0) - (a.rankScore || 0);
      });
  }, [needs, activeCategory, activeStatuses, searchQuery, sort]);

  const totalPages = Math.max(1, Math.ceil(filteredNeeds.length / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedNeeds = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * itemsPerPage;
    return filteredNeeds.slice(startIndex, startIndex + itemsPerPage);
  }, [safeCurrentPage, filteredNeeds, itemsPerPage]);

  useEffect(() => scheduleEffectTask(() => {
    setCurrentPage(1);
  }), [activeCategory, activeStatuses, searchQuery, sort, itemsPerPage]);


  return (
    <main dir="rtl" className="min-h-screen bg-[#f9f7fe] text-[#151126]">
      <style jsx global>{`
        @keyframes softFloat {
          0%, 100% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(0, -8px, 0); }
        }
        @keyframes subtleShine {
          0% { transform: translateX(130%) skewX(-14deg); opacity: 0; }
          25% { opacity: 0.7; }
          100% { transform: translateX(-140%) skewX(-14deg); opacity: 0; }
        }
        @keyframes filterDropdownIn {
          from { opacity: 0; transform: translateY(-8px) scale(.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes cardFadeIn {
          from { opacity: 0; transform: translateY(18px) scale(.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes buttonGlow {
          0%, 100% { box-shadow: 0 12px 26px rgba(109,40,217,.22); }
          50% { box-shadow: 0 18px 42px rgba(109,40,217,.36); }
        }
        .filter-dropdown-panel { animation: filterDropdownIn .16s cubic-bezier(.2,.8,.2,1) both; }
        .need-card-animate { animation: cardFadeIn .42s cubic-bezier(.2,.8,.2,1) both; }
        button:not(:disabled),
        a[href],
        [role="button"] {
          cursor: pointer;
        }
        button:disabled {
          cursor: not-allowed;
        }
        .support-button-active { animation: buttonGlow 2.4s ease-in-out infinite; }
        .need-shine::after {
          content: "";
          position: absolute;
          inset: 0;
          width: 42%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,.78), transparent);
          opacity: 0;
          pointer-events: none;
        }
        .need-shine:hover::after { animation: subtleShine .8s ease-out; }
        @media (prefers-reduced-motion: no-preference) {
          .soft-float { animation: softFloat 5.5s ease-in-out infinite; }
        }
      `}</style>

      <div className="mx-auto w-full max-w-[1560px] px-3 py-4 sm:px-5 sm:py-5 lg:px-8">
        <HeroBanner />

        <FilterPanel
          activeCategory={activeCategory}
          setActiveCategory={setActiveCategory}
          activeStatuses={activeStatuses}
          setActiveStatuses={setActiveStatuses}
          sort={sort}
          setSort={setSort}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          resultCount={filteredNeeds.length}
        />

        <section id="needs-list" aria-labelledby="needs-list-title" className="relative z-0 mt-4 scroll-mt-28">
          <h2 id="needs-list-title" className="sr-only">فهرست نیازهای ثبت‌شده کاربران</h2>

          {isLoadingNeeds ? (
            <LoadingNeedsState />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {paginatedNeeds.map((need, index) => (
                <NeedCard key={need.slug} need={need} index={index} />
              ))}
            </div>
          )}

          {!isLoadingNeeds && filteredNeeds.length === 0 ? (
            <EmptyState
              onReset={() => {
                setActiveCategory("همه نیازها");
                setActiveStatuses([]);
                setSearchQuery("");
              }}
            />
          ) : null}

          {!isLoadingNeeds && filteredNeeds.length > 0 ? (
            <PaginationControls
              currentPage={safeCurrentPage}
              totalPages={totalPages}
              itemsPerPage={itemsPerPage}
              totalItems={filteredNeeds.length}
              onPageChange={setCurrentPage}
            />
          ) : null}
        </section>

        <WhyImportantSection />
      </div>
    </main>
  );
}

function HeroBanner() {
  return (
    <section
      dir="rtl"
      aria-labelledby="needs-page-title"
      className="relative isolate overflow-visible pb-5 pt-8 sm:pb-7 sm:pt-10 md:pt-12 lg:pb-9 lg:pt-14 xl:pt-16"
    >
      <div className="relative z-10 grid items-center gap-7 sm:gap-9 lg:grid-cols-[minmax(0,1.12fr)_minmax(260px,.88fr)] lg:gap-8 xl:grid-cols-[minmax(0,1.04fr)_minmax(280px,.96fr)] xl:gap-14">
        <div className="order-1 min-w-0 text-center lg:pr-4 lg:text-right xl:pr-6">
          <h1 id="needs-page-title" className="whitespace-nowrap text-[clamp(2.05rem,10.7vw,3.25rem)] font-black leading-[1.15] tracking-[-0.05em] text-[#35108E] xl:text-[clamp(3.2rem,4.6vw,4.45rem)]">
            کاش یکی می‌ساخت...
          </h1>

          <div className="mx-auto mt-4 max-w-3xl space-y-1.5 text-sm font-bold leading-7 text-slate-700 sm:mt-5 sm:text-base sm:leading-8 lg:mx-0 xl:text-lg">
            <p className="xl:whitespace-nowrap">نیازی داری که هنوز راه‌حل یا محصول خوبی برایش وجود ندارد؟</p>
            <p className="xl:whitespace-nowrap">ثبتش کن تا بقیه حمایت کنند و سازنده‌ها ببینند.</p>
          </div>

          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:mt-7 sm:flex-row lg:justify-start">
            <a
              href="#needs-list"
              className="group relative flex h-[52px] w-full items-center justify-center gap-3 overflow-hidden rounded-[1.25rem] border border-violet-200 bg-white px-6 text-base font-black text-violet-700 shadow-[0_14px_32px_rgba(76,29,149,.08)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800 hover:shadow-[0_20px_44px_rgba(76,29,149,.13)] active:scale-[.98] sm:h-[58px] sm:w-auto sm:min-w-[168px] sm:px-8 sm:text-[17px]"
              aria-label="رفتن به بخش نیازها"
            >
              <span className="relative whitespace-nowrap">مشاهده نیازها</span>
              <ArrowLeft className="relative h-[22px] w-[22px] shrink-0 transition-transform duration-300 group-hover:-translate-x-1.5" />
            </a>

            <Link
              href="/needs/submit"
              dir="ltr"
              className="group relative flex h-[52px] w-full items-center justify-center gap-3 overflow-hidden rounded-[1.25rem] border border-violet-700 bg-violet-700 px-6 text-base font-black text-white shadow-[0_16px_34px_rgba(109,40,217,.22)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-800 hover:shadow-[0_22px_48px_rgba(109,40,217,.32)] active:scale-[.98] sm:h-[58px] sm:w-auto sm:min-w-[168px] sm:px-8 sm:text-[17px]"
              aria-label="ثبت نیاز جدید"
            >
              <span className="absolute inset-0 translate-x-full bg-gradient-to-r from-transparent via-white/18 to-transparent transition-transform duration-700 group-hover:-translate-x-full" />
              <span className="relative whitespace-nowrap" dir="rtl">ثبت نیاز جدید</span>
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/16 text-white ring-1 ring-white/20 transition-all duration-300 group-hover:rotate-90 group-hover:scale-110 group-hover:bg-white group-hover:text-violet-700">
                <Plus className="h-[22px] w-[22px]" />
              </span>
            </Link>
          </div>
        </div>

        <div className="order-2 flex min-w-0 justify-center lg:justify-start">
          <RuntimeImage
            src="/images/kash-yeki-misakht-hero-illustration.webp"
            alt="تصویر سه‌بعدی ثبت نیاز و همراهی کاربران"
            className="h-auto w-full max-w-[420px] select-none bg-transparent object-contain sm:max-w-[500px] lg:max-w-[455px] xl:max-w-[590px]"
          />
        </div>
      </div>
    </section>
  );
}

function FilterPanel({
  activeCategory,
  setActiveCategory,
  activeStatuses,
  setActiveStatuses,
  sort,
  setSort,
  searchQuery,
  setSearchQuery,
  resultCount,
}: {
  activeCategory: NeedCategory;
  setActiveCategory: (value: NeedCategory) => void;
  activeStatuses: NeedStatus[];
  setActiveStatuses: (value: NeedStatus[]) => void;
  sort: SortKey;
  setSort: (value: SortKey) => void;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  resultCount: number;
}) {
  const [openDropdown, setOpenDropdown] = useState<"category" | "status" | "sort" | null>(null);
  const selectedSort = sortOptions.find((item) => item.key === sort) ?? sortOptions[0];

  useEffect(() => {
    if (!openDropdown) return;

    function closeWhenClickIsOutsideDropdown(event: PointerEvent) {
      const target = event.target;

      if (!(target instanceof Element)) return;

      // The only area that should keep an opened menu alive is the dropdown
      // panel itself. Clicking the search box, the filter wrapper, another
      // filter trigger, cards, or any other part of the page closes it.
      if (target.closest('[data-filter-dropdown-panel="true"]')) return;
      if (target.closest('[data-filter-dropdown-trigger="true"]')) return;

      setOpenDropdown(null);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenDropdown(null);
    }

    const listenerTimer = window.setTimeout(() => {
      document.addEventListener("pointerdown", closeWhenClickIsOutsideDropdown, true);
      document.addEventListener("keydown", closeOnEscape);
    }, 0);

    return () => {
      window.clearTimeout(listenerTimer);
      document.removeEventListener("pointerdown", closeWhenClickIsOutsideDropdown, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openDropdown]);
  const hasSearch = searchQuery.trim().length > 0;
  const hasActiveFilters = activeCategory !== "همه نیازها" || activeStatuses.length > 0 || hasSearch;

  function toggleStatus(status: NeedStatus) {
    setActiveStatuses(
      activeStatuses.includes(status)
        ? activeStatuses.filter((item) => item !== status)
        : [...activeStatuses, status],
    );
  }

  function clearStatuses() {
    setActiveStatuses([]);
    setOpenDropdown(null);
  }

  function resetFilters() {
    setActiveCategory("همه نیازها");
    setActiveStatuses([]);
    setSearchQuery("");
    setSort("today");
    setOpenDropdown(null);
  }

  function toggleDropdown(dropdown: "category" | "status" | "sort") {
    setOpenDropdown((current) => (current === dropdown ? null : dropdown));
  }

  const statusLabel =
    activeStatuses.length === 0
      ? "همه وضعیت‌ها"
      : activeStatuses.length === 1
        ? activeStatuses[0]
        : `${toPersianDigits(activeStatuses.length)} وضعیت`;

  return (
    <section className="relative z-[80] isolate mt-5 overflow-visible rounded-[1.5rem] border border-violet-100/80 bg-white/95 shadow-[0_18px_60px_rgba(76,29,149,0.055)] backdrop-blur sm:rounded-[2rem]">
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[radial-gradient(circle_at_8%_0%,rgba(167,139,250,0.08)_0%,transparent_34%),radial-gradient(circle_at_92%_100%,rgba(124,58,237,0.055)_0%,transparent_30%)]" />

      <div className="relative z-10 space-y-3 overflow-visible px-3 py-3 sm:px-4 sm:py-4 lg:px-5">
        <div className="relative z-[140] flex flex-col gap-3 lg:flex-row lg:items-stretch" dir="rtl">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="جستجو در عنوان، توضیح یا دسته‌بندی نیازها..."
              className="h-12 w-full rounded-2xl border border-slate-200/90 bg-white pr-12 pl-12 text-sm font-extrabold text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100/80"
            />
            {hasSearch ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute left-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-violet-100 hover:text-violet-700"
                aria-label="پاک کردن جستجو"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <FilterDropdownShell
            title="دسته‌بندی"
            value={activeCategory}
            isOpen={openDropdown === "category"}
            onToggle={() => toggleDropdown("category")}
          >
            {categories.map((category) => {
              const Icon = category.icon;
              const isActive = activeCategory === category.label;
              return (
                <button
                  key={category.label}
                  type="button"
                  onClick={() => {
                    setActiveCategory(category.label);
                    setOpenDropdown(null);
                  }}
                  className={cn(
                    "flex h-11 w-full items-center justify-between rounded-2xl px-3 text-sm font-black transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_25px_rgba(109,40,217,0.10)] active:scale-[0.99]",
                    isActive
                      ? "bg-violet-700 text-white shadow-[0_10px_24px_rgba(109,40,217,0.18)]"
                      : "bg-slate-50/70 text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    {category.label === "همه نیازها" ? "همه نیازها" : category.label}
                  </span>
                  <span className={isActive ? "h-2.5 w-2.5 rounded-full bg-white" : "h-2.5 w-2.5 rounded-full bg-slate-200"} />
                </button>
              );
            })}
          </FilterDropdownShell>

          <FilterDropdownShell
            title="وضعیت"
            value={statusLabel}
            isOpen={openDropdown === "status"}
            onToggle={() => toggleDropdown("status")}
          >
            <div className="mb-1 flex items-center justify-between px-2 py-1">
              <span className="text-[11px] font-black text-slate-400">انتخاب وضعیت</span>
              {activeStatuses.length > 0 ? (
                <button
                  type="button"
                  onClick={clearStatuses}
                  className="text-[11px] font-black text-violet-700 transition hover:text-violet-900"
                >
                  پاک کردن
                </button>
              ) : null}
            </div>

            <button
              type="button"
              onClick={clearStatuses}
              className={cn(
                "flex h-11 w-full items-center justify-between rounded-2xl px-3 text-sm font-black transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_25px_rgba(109,40,217,0.10)] active:scale-[0.99]",
                activeStatuses.length === 0
                  ? "bg-violet-700 text-white shadow-[0_10px_24px_rgba(109,40,217,0.18)]"
                  : "bg-slate-50/70 text-slate-600 hover:bg-violet-50 hover:text-violet-700",
              )}
            >
              <span>همه وضعیت‌ها</span>
              <span className={activeStatuses.length === 0 ? "h-2.5 w-2.5 rounded-full bg-white" : "h-2.5 w-2.5 rounded-full bg-slate-200"} />
            </button>

            {needStatuses.map((status) => {
              const isActive = activeStatuses.includes(status);
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => toggleStatus(status)}
                  className={cn(
                    "flex h-11 w-full items-center justify-between rounded-2xl px-3 text-sm font-black transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_25px_rgba(109,40,217,0.10)] active:scale-[0.99]",
                    isActive
                      ? "bg-violet-50 text-slate-900 ring-1 ring-violet-200"
                      : "bg-slate-50/70 text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                  )}
                >
                  <span>{status}</span>
                  <span
                    className={cn(
                      "h-3 w-3 rounded-full ring-4 ring-violet-100/70",
                      status === "در حال ساخت" ? "bg-sky-500" : status === "محصول مرتبط دارد" ? "bg-amber-400" : "bg-rose-400",
                      isActive ? "opacity-100" : "opacity-35",
                    )}
                  />
                </button>
              );
            })}
          </FilterDropdownShell>
        </div>

        <div className="relative z-[20] overflow-visible rounded-[1.55rem] border border-violet-100/80 bg-[#FBFAFF]/86 px-3 py-2.5">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between" dir="rtl">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <span className="shrink-0 text-sm font-black text-slate-500">فیلترهای انتخاب‌شده:</span>

              {activeCategory !== "همه نیازها" ? (
                <ActiveFilterChip onRemove={() => setActiveCategory("همه نیازها")}>{activeCategory}</ActiveFilterChip>
              ) : null}

              {activeStatuses.map((status) => (
                <ActiveFilterChip key={status} onRemove={() => toggleStatus(status)}>
                  {status}
                </ActiveFilterChip>
              ))}

              {hasSearch ? (
                <ActiveFilterChip onRemove={() => setSearchQuery("")}>جستجو: {searchQuery.trim()}</ActiveFilterChip>
              ) : null}

              {!hasActiveFilters ? (
                <span className="shrink-0 rounded-xl bg-white px-3 py-1.5 text-sm font-bold text-slate-400 ring-1 ring-slate-100">
                  بدون فیلتر
                </span>
              ) : null}

              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex h-8 shrink-0 items-center gap-2 rounded-xl border border-violet-200 bg-white px-3 text-sm font-black text-violet-700 transition hover:bg-violet-50 active:scale-95"
                >
                  پاک کردن همه
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            <div className="relative z-[240] flex shrink-0 flex-wrap items-center gap-2 text-sm font-black text-slate-600">
              <div className="relative z-[100]">
                <button
                  type="button"
                  data-filter-dropdown-trigger="true"
                  onClick={() => toggleDropdown("sort")}
                  className={cn(
                    "inline-flex h-9 items-center gap-2 rounded-xl bg-white px-3 ring-1 transition active:scale-[0.98]",
                    openDropdown === "sort" ? "text-violet-700 ring-violet-200" : "text-slate-600 ring-slate-100 hover:bg-violet-50 hover:text-violet-700",
                  )}
                >
                  <span>مرتب‌سازی:</span>
                  <span className="text-violet-700">{selectedSort.label}</span>
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                </button>

                {openDropdown === "sort" ? (
                  <div data-filter-dropdown-panel="true" className="filter-dropdown-panel absolute left-0 top-[calc(100%+8px)] z-[9999] w-56 space-y-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-[0_22px_60px_rgba(76,29,149,.14)]">
                    {sortOptions.map((option) => {
                      const Icon = option.icon;
                      const isActive = sort === option.key;
                      return (
                        <button
                          key={option.key}
                          type="button"
                          onClick={() => {
                            setSort(option.key);
                            setOpenDropdown(null);
                          }}
                          className={cn(
                            "flex h-10 w-full items-center justify-between rounded-2xl px-3 text-sm font-black transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_25px_rgba(109,40,217,0.10)] active:scale-[0.99]",
                            isActive
                              ? "bg-violet-700 text-white shadow-[0_10px_24px_rgba(109,40,217,0.18)]"
                              : "bg-slate-50/70 text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                          )}
                        >
                          <span className="flex items-center gap-2">
                            <Icon className="h-4 w-4" />
                            {option.label}
                          </span>
                          <span className={isActive ? "h-2.5 w-2.5 rounded-full bg-white" : "h-2.5 w-2.5 rounded-full bg-slate-200"} />
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              <span className="shrink-0 rounded-xl bg-white px-3 py-1.5 ring-1 ring-slate-100">
                <span className="text-violet-700">{toPersianDigits(resultCount)}</span> نیاز
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FilterDropdownShell({
  title,
  value,
  isOpen,
  onToggle,
  children,
}: {
  title: string;
  value: string;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className={cn("relative w-full overflow-visible sm:min-w-[220px] lg:w-[235px]", isOpen ? "z-[360]" : "z-[60]")}>
      <button
        type="button"
        data-filter-dropdown-trigger="true"
        onClick={onToggle}
        className={cn(
          "group flex h-12 w-full items-center justify-between gap-3 rounded-2xl border bg-white px-4 text-right transition-all duration-200 active:scale-[0.99]",
          isOpen
            ? "border-violet-300 text-violet-700 ring-4 ring-violet-100/70"
            : "border-slate-200/90 text-slate-700 hover:border-violet-200 hover:bg-violet-50/45",
        )}
      >
        <div className="min-w-0">
          <span className="block text-[11px] font-black text-slate-400">{title}</span>
          <span className="mt-0.5 block truncate text-sm font-black">{value}</span>
        </div>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition", isOpen ? "rotate-180 text-violet-500" : "")} />
      </button>

      {isOpen ? (
        <div data-filter-dropdown-panel="true" className="filter-dropdown-panel absolute inset-x-0 top-[calc(100%+8px)] z-[500] space-y-2 rounded-[1.35rem] border border-slate-200 bg-white p-2.5 shadow-[0_26px_70px_rgba(76,29,149,.18)]">
          {children}
        </div>
      ) : null}
    </div>
  );
}

function ActiveFilterChip({ children, onRemove }: { children: ReactNode; onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      className="inline-flex h-8 shrink-0 items-center gap-2 rounded-xl bg-violet-100/75 px-3 text-sm font-black text-violet-700 transition hover:bg-violet-200/75 active:scale-95"
    >
      <X className="h-4 w-4" />
      {children}
    </button>
  );
}


function NeedCard({ need, index }: { need: Need; index: number }) {
  const interaction = useEntityInteraction("need", need.slug, {
    state: { support: need.supported },
    counts: { save: 0, support: need.supportCount, follow: 0, vote: 0 },
    loggedIn: need.loggedIn,
  });
  const isSupported = interaction.state.support;
  const isSaved = interaction.state.save;
  const ownerOnly = need.isOwner === true && need.visibility === "owner_only";
  const supportCount = interaction.countsReady ? interaction.counts.support : need.supportCount;
  const act = (type: "support" | "save") => {
    if (ownerOnly) return;
    if (!interaction.loggedIn) {
      try {
        localStorage.setItem("ravaj_pending_interact", JSON.stringify({ entityType: "need", slug: need.slug, type }));
      } catch {}
      window.location.href = `/auth2?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`;
      return;
    }
    interaction.toggle(type);
  };
  const onSupport = () => act("support");

  return (
    <article
      style={{ animationDelay: `${Math.min(index, 11) * 38}ms` }}
      className="need-card-animate group relative flex h-full flex-col overflow-hidden rounded-[1.45rem] border border-slate-200/75 bg-white p-2.5 shadow-[0_16px_50px_rgba(15,23,42,0.055)] transition-all duration-300 ease-out hover:-translate-y-2 hover:scale-[1.012] hover:border-violet-200 hover:shadow-[0_28px_80px_rgba(76,29,149,0.15)] focus-within:-translate-y-2 focus-within:border-violet-200 focus-within:shadow-[0_28px_80px_rgba(76,29,149,0.15)] sm:rounded-[1.7rem] sm:p-3"
    >
      <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-l from-transparent via-violet-300/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      {/* لینکِ کششی: کلِ کارت کلیک‌پذیر می‌شود؛ دکمه‌ها/لینک‌های تعاملی با z بالاتر روی این لایه‌اند. */}
      <Link href={`/needs/${need.slug}`} aria-hidden tabIndex={-1} className="absolute inset-0 z-[1]" />
      <Link href={`/needs/${need.slug}`} aria-label={need.title} className="relative z-[2] block cursor-pointer">
        <NeedIllustration image={need.image} title={need.title} tone={need.imageTone} hot={need.hot} />
        {!ownerOnly ? (
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); act("save"); }}
            disabled={interaction.pending !== ""}
            aria-label={isSaved ? "حذف از ذخیره‌شده‌ها" : "ذخیره نیاز"}
            aria-pressed={isSaved}
            className={cn(
              "absolute right-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-xl border bg-white/92 backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_rgba(109,40,217,0.14)] sm:right-3 sm:top-3 sm:h-10 sm:w-10",
              isSaved ? "border-violet-300 text-violet-700" : "border-violet-100 text-slate-700 hover:text-violet-700",
            )}
          >
            {interaction.pending === "save" ? <Loader2 className="h-4 w-4 animate-spin sm:h-5 sm:w-5" /> : <Bookmark className="h-4 w-4 sm:h-5 sm:w-5" fill={isSaved ? "currentColor" : "none"} />}
          </button>
        ) : null}
      </Link>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className={cn("rounded-full border px-3 py-1 text-[11px] font-black", statusClass(need.status))}>
          {need.status}
        </span>
        <span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-black text-violet-700">
          {need.category}
        </span>
        {ownerOnly ? (
          <span className={cn("w-full rounded-xl border px-3 py-1.5 text-center text-[11px] font-black", ownerReviewClass(need.reviewStatus))}>
            فقط برای شما · {REVIEW_STATUS_LABELS[need.reviewStatus ?? ""] ?? "منتشرنشده"}
          </span>
        ) : null}
      </div>

      <h3 className="relative z-[2] mt-3 line-clamp-1 text-base font-black text-[#18133D]">
        <Link href={`/needs/${need.slug}`} className="cursor-pointer transition-colors hover:text-violet-700">
          {need.title}
        </Link>
      </h3>
      <p className="mt-2 line-clamp-2 min-h-[48px] text-sm font-semibold leading-6 text-slate-500">
        {need.description}
      </p>

      {/* فاصله‌گیرِ منعطف: آمار و دکمه‌ها را به کفِ کارت می‌چسباند وقتی توضیحات کوتاه است */}
      <div className="grow" aria-hidden />

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Metric
          className="col-span-2"
          label="مبلغ جمع‌شده"
          value={formatCompactToman(need.collectedAmount)}
          valueClassName="text-sm"
        />
        <Metric label="آماده ساخت" value={toPersianDigits(need.readyCount)} />
        <Metric label="حمایت" value={toPersianDigits(supportCount)} />
      </div>

      <div className="relative z-[2] mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2" dir="ltr">
        <Link
          href={`/needs/${need.slug}`}
          dir="rtl"
          className="group/details flex h-11 min-w-0 items-center justify-center gap-2 rounded-2xl border border-violet-300 bg-white px-3 text-sm font-black leading-none text-violet-700 transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-500 hover:bg-violet-50 hover:shadow-[0_12px_24px_rgba(109,40,217,0.13)] active:translate-y-0 active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover/details:-translate-x-1" />
          <span className="truncate">{ownerOnly ? "پیش‌نمایش نیاز" : "جزئیات نیاز"}</span>
        </Link>
        {ownerOnly ? (
          <Link
            href={`/me?view=needs&item=${encodeURIComponent(need.slug)}`}
            dir="rtl"
            className="flex h-11 min-w-0 items-center justify-center gap-2 rounded-2xl bg-amber-500 px-3 text-sm font-black text-white shadow-[0_12px_26px_rgba(245,158,11,.2)] transition hover:-translate-y-0.5 hover:bg-amber-600"
          >
            مدیریت و پیگیری
          </Link>
        ) : (
          <button
            dir="rtl"
            type="button"
            onClick={onSupport}
            disabled={interaction.pending !== ""}
            aria-pressed={isSupported}
            className={cn(
              "group/support flex h-11 min-w-0 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-black leading-none transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] disabled:opacity-70",
              isSupported
                ? "bg-violet-100 text-violet-800 ring-1 ring-violet-200 hover:bg-violet-50 hover:shadow-[0_12px_24px_rgba(109,40,217,0.12)]"
                : "support-button-active bg-violet-700 text-white shadow-[0_12px_26px_rgba(109,40,217,.22)] hover:bg-violet-800 hover:shadow-[0_18px_40px_rgba(109,40,217,.32)]",
            )}
          >
            {interaction.pending === "support" ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            ) : (
              <Heart className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover/support:scale-125" fill={isSupported ? "currentColor" : "none"} />
            )}
            <span className="truncate">{isSupported ? "حمایت شد" : "حمایت می‌کنم"}</span>
          </button>
        )}
      </div>
    </article>
  );
}

function NeedIllustration({
  image,
  title,
  tone,
  hot,
}: {
  image: string | null;
  title: string;
  tone: Need["imageTone"];
  hot?: boolean;
}) {
  const styles: Record<Need["imageTone"], { bg: string }> = {
    travel: { bg: "from-violet-100 via-purple-50 to-indigo-100" },
    city: { bg: "from-violet-100 via-fuchsia-50 to-purple-100" },
    key: { bg: "from-emerald-50 via-teal-50 to-violet-50" },
    shop: { bg: "from-purple-100 via-violet-50 to-indigo-100" },
    invoice: { bg: "from-teal-50 via-slate-50 to-violet-50" },
    wallet: { bg: "from-violet-100 via-indigo-50 to-purple-100" },
  };

  const current = styles[tone];

  return (
    <div
      className={cn(
        "need-shine relative h-[132px] overflow-hidden rounded-[1.2rem] bg-gradient-to-br transition-transform duration-300 ease-out group-hover:scale-[1.025] sm:h-[154px] sm:rounded-[1.35rem]",
        current.bg,
      )}
    >
      {image ? (
        <>
          <ResilientImage
            src={image}
            alt={title}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.045]"
            fallback={<div className="flex h-full w-full items-center justify-center text-xs font-black text-violet-400">تصویر در دسترس نیست</div>}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-white/18 via-transparent to-white/10" />
        </>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-5 text-center text-violet-700">
          <span className="grid h-14 w-14 place-items-center rounded-3xl bg-white/85 shadow-sm ring-1 ring-violet-100">
            <Lightbulb className="h-7 w-7" />
          </span>
          <span className="text-xs font-black text-slate-500">بدون تصویر واقعی</span>
        </div>
      )}
      {hot ? (
        <span className="absolute right-3 top-3 rounded-full bg-orange-50/95 px-2.5 py-1 text-[11px] font-black text-orange-500 ring-1 ring-orange-100 backdrop-blur-sm">
          🔥 داغ امروز
        </span>
      ) : null}
    </div>
  );
}

function Metric({
  label,
  value,
  className,
  valueClassName,
}: {
  label: string;
  value: string;
  className?: string;
  valueClassName?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-[58px] flex-col items-center justify-center rounded-2xl border border-slate-200/75 bg-white px-2 py-2 text-center sm:min-h-[64px] sm:px-2.5 sm:py-2.5",
        className,
      )}
    >
      <div className="text-[10px] font-black leading-4 text-slate-400">{label}</div>
      <div
        className={cn(
          "mt-1 max-w-full whitespace-normal break-words text-center text-[13px] font-black leading-5 text-[#1F1B3D]",
          valueClassName,
        )}
      >
        {value}
      </div>
    </div>
  );
}



function PaginationControls({
  currentPage,
  totalPages,
  itemsPerPage,
  totalItems,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  itemsPerPage: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) {
    return (
      <div className="mt-5 flex justify-center">
        <span className="rounded-2xl border border-slate-200/75 bg-white px-4 py-2 text-sm font-black text-slate-400 shadow-[0_12px_34px_rgba(15,23,42,0.04)]">
          همه {toPersianDigits(totalItems)} نیاز در همین صفحه نمایش داده شده‌اند.
        </span>
      </div>
    );
  }

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);
  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  return (
    <nav
      aria-label="صفحه‌بندی نیازها"
      className="mt-6 flex flex-col items-center justify-between gap-3 rounded-[1.35rem] border border-violet-100/80 bg-white/92 p-3 shadow-[0_16px_50px_rgba(76,29,149,0.06)] sm:rounded-[1.7rem] md:flex-row"
    >
      <div className="text-center text-xs font-black text-slate-500 sm:text-sm md:text-right">
        نمایش <span className="text-violet-700">{toPersianDigits(startItem)} تا {toPersianDigits(endItem)}</span> از {toPersianDigits(totalItems)} نیاز
      </div>

      <div className="flex w-full flex-wrap items-center justify-center gap-2 md:w-auto" dir="rtl">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage === 1}
          className="group flex h-10 min-w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white px-3 text-sm font-black text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:bg-white"
        >
          قبلی
        </button>

        {pages.map((page) => {
          const isActive = page === currentPage;
          return (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              className={cn(
                "flex h-10 min-w-10 items-center justify-center rounded-2xl px-3 text-sm font-black transition-all duration-300 hover:-translate-y-0.5 active:scale-95",
                isActive
                  ? "bg-violet-700 text-white shadow-[0_12px_26px_rgba(109,40,217,.25)]"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700",
              )}
            >
              {toPersianDigits(page)}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage === totalPages}
          className="group flex h-10 min-w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white px-3 text-sm font-black text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:bg-white"
        >
          بعدی
        </button>
      </div>
    </nav>
  );
}

function WhyImportantSection() {
  const items = [
    {
      title: "ثبت نیاز واقعی",
      text: "نیازها شفاف ثبت می‌شوند تا مسیر ساخت از همان اول روشن باشد.",
      icon: Users,
      className: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    },
    {
      title: "اولویت با رأی و حمایت",
      text: "رأی و حمایت کاربران نشان می‌دهد کدام نیاز جدی‌تر است.",
      icon: MessageSquare,
      className: "bg-violet-50 text-violet-700 ring-violet-100",
    },
    {
      title: "مسیر روشن برای سازنده‌ها",
      text: "سازنده‌ها نیازهای پرتقاضا را می‌بینند و دقیق‌تر می‌سازند.",
      icon: Rocket,
      className: "bg-orange-50 text-orange-500 ring-orange-100",
    },
  ];

  return (
    <section
      id="needs-overview"
      aria-labelledby="needs-overview-title"
      className="mt-6 overflow-hidden rounded-[1.35rem] border border-slate-200/75 bg-white px-4 py-5 shadow-[0_12px_38px_rgba(15,23,42,0.035)] sm:rounded-[1.75rem] sm:px-5 sm:py-6 lg:px-6 lg:py-6"
    >
      <header className="mx-auto mb-4 max-w-4xl text-center sm:mb-5">
        <div className="flex items-center justify-center gap-3">
          <span className="h-px w-10 bg-gradient-to-l from-transparent to-violet-300 sm:w-16" />
          <h2 id="needs-overview-title" className="text-lg font-black leading-8 text-[#18133D] sm:text-2xl">
            نیازهای واقعی کاربران
          </h2>
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-violet-300 sm:w-16" />
        </div>

        <p className="mx-auto mt-3 max-w-3xl text-sm font-bold leading-7 text-slate-600 sm:text-[15px] sm:leading-7">
          در «کاش یکی می‌ساخت»، نیازهای کاربران قبل از ساخت محصول ثبت، رأی‌گیری و بررسی می‌شوند تا سازنده‌ها بفهمند کدام نیاز واقعاً ارزش ساخت یک راه‌حل را دارد.
        </p>
      </header>

      <ul className="grid gap-3 lg:grid-cols-3 xl:gap-4" role="list">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.title} className="min-w-0">
              <article className="flex min-h-[122px] flex-col items-center justify-center gap-3 rounded-[1.35rem] border border-slate-200/70 bg-white p-4 text-center transition-all duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_16px_42px_rgba(76,29,149,.09)] sm:min-h-0 sm:flex-row sm:justify-start sm:text-right lg:min-h-[140px] lg:flex-col lg:justify-center lg:text-center xl:min-h-0 xl:flex-row xl:justify-start xl:text-right">
                <span className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.15rem] ring-1 sm:h-16 sm:w-16", item.className)} aria-hidden="true">
                  <Icon className="h-7 w-7" />
                </span>
                <div className="max-w-sm lg:max-w-none">
                  <h3 className="text-base font-black leading-7 text-slate-800 sm:text-lg">{item.title}</h3>
                  <p className="mt-1 text-sm font-semibold leading-7 text-slate-500 sm:text-[15px] sm:leading-7">{item.text}</p>
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function LoadingNeedsState() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4" aria-label="در حال دریافت نیازهای واقعی">
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index} className="h-[340px] animate-pulse rounded-[1.7rem] border border-violet-100 bg-white p-4 shadow-[0_18px_50px_rgba(43,31,93,0.05)]">
          <div className="h-36 rounded-[1.2rem] bg-violet-50" />
          <div className="mt-5 h-4 w-3/4 rounded-full bg-slate-100" />
          <div className="mt-3 h-3 w-full rounded-full bg-slate-100" />
          <div className="mt-2 h-3 w-5/6 rounded-full bg-slate-100" />
          <div className="mt-7 grid grid-cols-3 gap-2">
            <div className="h-10 rounded-2xl bg-violet-50" />
            <div className="h-10 rounded-2xl bg-slate-50" />
            <div className="h-10 rounded-2xl bg-slate-50" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="rounded-[1.7rem] border border-dashed border-violet-200 bg-violet-50/45 p-8 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-violet-700 shadow-sm">
        <Search className="h-7 w-7" />
      </div>
      <h3 className="mt-4 text-lg font-black text-slate-800">نیازی برای نمایش پیدا نشد</h3>
      <p className="mt-2 text-sm font-semibold text-slate-500">
        فقط نیازهای واقعیِ تأییدشده از دیتابیس نمایش داده می‌شوند؛ اگر چیزی نیست، داده نمونه نشان نمی‌دهیم.
      </p>
      <button
        type="button"
        onClick={onReset}
        className="mt-5 h-11 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white shadow-[0_12px_28px_rgba(109,40,217,.22)]"
      >
        پاک کردن فیلترها
      </button>
    </div>
  );
}
