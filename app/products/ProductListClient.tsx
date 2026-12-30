"use client";
import { StableActionLabel } from "@/components/ui/StableActionLabel";
// products Page
import Link from "next/link";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { recordSearchGap } from "@/lib/search/discovery-telemetry";
import { normalizePublicSearchText } from "@/lib/search/normalization";
import { readJsonResponse } from "@/lib/http/read-json-response";
import { LIST_SEARCH_DELAY_MS, startListRequest } from "@/lib/http/list-request";
import {
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  Blocks,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Heart,
  Lightbulb,
  Loader2,
  MessageSquare,
  Megaphone,
  Search,
  ThumbsUp,
  Users,
  X,
} from "lucide-react";
import { useEntityInteraction } from "@/lib/hooks/useEntityInteraction";
import { useProductCardAnalytics } from "@/lib/hooks/useProductCardAnalytics";
import { ResilientImage } from "@/components/media/ResilientImage";
import { MakerIdentity } from "@/components/identity/MakerIdentity";
import type { PublicPublisherSummary } from "@/lib/public-profiles/publisher-types";
import {
  normalizeProductDiscoveryKind,
  normalizeProductLifecycleStage,
  productDiscoveryKindLabelFa,
  productLifecycleStageLabelFa,
} from "@/lib/products/presentation";

type ProductType =
  | "همه"
  | "وب‌سایت"
  | "اپلیکیشن"
  | "ابزار دیجیتال"
  | "نامشخص";
type ProductStatus =
  | "فعال"
  | "آماده استفاده"
  | "عرضه شده"
  | "آماده فروش"
  | "بتا"
  | "در حال ساخت"
  | "نمونه اولیه"
  | "ناموجود"
  | "متوقف"
  | "نامشخص";
type SortKey = "hot" | "newest" | "support";
const productKindLabels = { website: "وب‌سایت", app: "اپلیکیشن", digital: "ابزار دیجیتال" } as const;
type ProductKindFilter = keyof typeof productKindLabels;

type Product = {
  id: number;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  type: ReturnType<typeof productDiscoveryKindLabelFa>;
  status: ProductStatus;
  category: string;
  image: string;
  imageFallback: string;
  supportCount: number;
  discussionCount: number;
  followerCount: number;
  voteCount: number;
  todaySupport: number;
  rank: number;
  growthRank: number;
  growthScore: number;
  releasedAt: string;
  publisher: PublicPublisherSummary;
};

const productTypes: ProductType[] = [
  "همه",
  "وب‌سایت",
  "اپلیکیشن",
  "ابزار دیجیتال",
];
const statusFilters: ProductStatus[] = [
  "آماده استفاده",
  "عرضه شده",
  "آماده فروش",
  "در حال ساخت",
];
const sortOptions: { value: SortKey; label: string }[] = [
  { value: "hot", label: "داغ‌ترین" },
  { value: "newest", label: "جدیدترین" },
  { value: "support", label: "بیشترین حمایت" },
];

const PRODUCTS_PER_PAGE = 16;

// این صفحه داده نمونه ندارد؛ فقط محصولات واقعی دیتابیس از /api/products نمایش داده می‌شوند.
// نگاشتِ محصولِ واقعیِ DB (/api/products) به مدلِ این صفحه
export type ApiProduct = {
  name: string; slug: string; tagline: string; description: string; kind: string;
  status: string; category: string; cover: string; supportCount: number; voteCount?: number;
  discussionCount: number; followerCount: number; rank: number; growthRank?: number; growthScore?: number; releasedAt: string;
  publisher: PublicPublisherSummary;
};

function mapApiStatus(stage: string): ProductStatus {
  return productLifecycleStageLabelFa(normalizeProductLifecycleStage(stage));
}

export function apiToProduct(p: ApiProduct, i: number): Product {
  return {
    id: i + 1,
    slug: p.slug,
    name: p.name,
    subtitle: p.tagline || p.category || "محصول رواج",
    description: p.description || p.tagline || "",
    type: productDiscoveryKindLabelFa(normalizeProductDiscoveryKind(p.kind)),
    status: mapApiStatus(p.status),
    category: p.category || "رواج",
    image: p.cover || "",
    imageFallback: "linear-gradient(135deg, #7C3AED 0%, #9F67FF 48%, #D8C4FF 100%)",
    supportCount: p.supportCount || 0,
    discussionCount: p.discussionCount || 0,
    followerCount: p.followerCount || 0,
    voteCount: p.voteCount || 0,
    todaySupport: 0,
    rank: p.rank || 999,
    growthRank: p.growthRank || 999,
    growthScore: p.growthScore || 0,
    releasedAt: p.releasedAt || new Date().toISOString(),
    // Never construct a profile link from a workspace slug in the browser.
    // The public API must explicitly authorize profileHref.
    publisher: p.publisher,
  };
}

function toPersianDigits(value: string | number) {
  return String(value).replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function compactNumber(value: number) {
  if (value >= 1000) {
    const compact = value / 1000;
    const formatted = Number.isInteger(compact)
      ? compact.toFixed(0)
      : compact.toFixed(1);
    return `${toPersianDigits(formatted)}K`;
  }
  return toPersianDigits(value);
}

function statusStyle(status: ProductStatus) {
  switch (status) {
    case "فعال":
    case "آماده استفاده":
    case "عرضه شده":
      return "bg-emerald-50 text-emerald-600 ring-emerald-100";
    case "آماده فروش":
      return "bg-amber-50 text-amber-600 ring-amber-100";
    case "بتا":
      return "bg-orange-50 text-orange-500 ring-orange-100";
    case "در حال ساخت":
      return "bg-sky-50 text-sky-600 ring-sky-100";
  }
}

function statusDot(status: ProductStatus) {
  if (status === "آماده فروش") return "bg-amber-400";
  if (status === "در حال ساخت") return "bg-sky-500";
  return "bg-emerald-400";
}

type ProductListClientProps = {
  initialCategory?: string;
  initialKind?: ProductKindFilter;
  initialSort?: SortKey;
  initialProducts?: ApiProduct[];
  initialTopProducts?: ApiProduct[];
  initialSponsoredProducts?: ApiProduct[];
  initialTotal?: number;
  initialTotalPages?: number;
  initialDataLoaded?: boolean;
};

export default function ProductListClient({
  initialCategory,
  initialKind,
  initialSort = "hot",
  initialProducts = [],
  initialTopProducts = [],
  initialSponsoredProducts = [],
  initialTotal = 0,
  initialTotalPages = 1,
  initialDataLoaded = true,
}: ProductListClientProps) {
  const initialType = initialKind ? productKindLabels[initialKind] : "همه";
  const [activeType, setActiveType] = useState<ProductType>(initialType);
  const [resultsQuery, setResultsQuery] = useState("");
  const [activeStatuses, setActiveStatuses] = useState<ProductStatus[]>([]);
  const [sort, setSort] = useState<SortKey>(initialSort);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [products, setProducts] = useState<Product[]>(() => initialProducts.map(apiToProduct));
  const [totalProducts, setTotalProducts] = useState(initialTotal);
  const [serverTotalPages, setServerTotalPages] = useState(Math.max(1, initialTotalPages));
  const [isLoadingProducts, setIsLoadingProducts] = useState(initialProducts.length === 0 && initialTotal > 0);
  const [productsLoadError, setProductsLoadError] = useState("");
  const hasRequestedRef = useRef(false);
  const lastEmptySearch = useRef("");

  useEffect(() => {
    const category = initialCategory ?? (initialKind ? productKindLabels[initialKind] : undefined);
    if (!initialDataLoaded || initialTotal !== 0 || !category || lastEmptySearch.current === category) return;
    lastEmptySearch.current = category;
    recordSearchGap(category, "directory", "category");
  }, [initialCategory, initialDataLoaded, initialKind, initialTotal]);

  // محصولات فقط از دیتابیس خوانده می‌شوند؛ داده نمونه یا fallback نمایشی نداریم.
  useEffect(() => {
    if (
      initialDataLoaded && !hasRequestedRef.current &&
      currentPage === 1 &&
      activeType === initialType &&
      activeStatuses.length === 0 &&
      sort === initialSort &&
      search.trim() === ""
    ) {
      return;
    }
    const typeToKind: Partial<Record<ProductType, string>> = {
      "وب‌سایت": "website",
      "اپلیکیشن": "app",
      "ابزار دیجیتال": "digital",
    };
    const statusToGroup: Partial<Record<ProductStatus, string>> = {
      "فعال": "ready",
      "آماده استفاده": "ready",
      "عرضه شده": "launched",
      "آماده فروش": "sale",
      "بتا": "beta",
      "در حال ساخت": "building",
    };
    const params = new URLSearchParams({
      page: String(currentPage),
      pageSize: String(PRODUCTS_PER_PAGE),
      sort: sort === "newest" ? "newest" : sort === "support" ? "support" : "popular",
    });
    if (search.trim()) params.set("q", search.trim());
    if (initialCategory) params.set("category", initialCategory);
    if (activeType !== "همه" && typeToKind[activeType]) params.set("kind", typeToKind[activeType]!);
    if (activeStatuses.length) params.set("status", activeStatuses.map((status) => statusToGroup[status]).filter(Boolean).join(","));
    return startListRequest({
      delayMs: search.trim() ? LIST_SEARCH_DELAY_MS : 0,
      onStart: () => {
        hasRequestedRef.current = true;
        setIsLoadingProducts(true);
        setProductsLoadError("");
      },
      request: async (signal) => {
        const response = await fetch(`/api/products?${params.toString()}`, { credentials: "include", cache: "no-store", signal });
        const payload = await readJsonResponse<{
          products?: ApiProduct[];
          pagination?: { total?: number; totalPages?: number };
          message?: string;
        }>(response, "دریافت محصولات");
        if (!response.ok) throw new Error(payload.message || "دریافت محصولات ناموفق بود.");
        return payload;
      },
      onSuccess: (data) => {
        setProducts(Array.isArray(data.products) ? data.products.map(apiToProduct) : []);
        const query = normalizePublicSearchText(search);
        setResultsQuery(query);
        if (query && data.pagination?.total === 0 && lastEmptySearch.current !== query) {
          lastEmptySearch.current = query;
          recordSearchGap(search.trim(), "directory");
        }
        setTotalProducts(Number(data.pagination?.total ?? 0));
        const nextTotalPages = Math.max(1, Number(data.pagination?.totalPages ?? 1));
        setServerTotalPages(nextTotalPages);
        setProductsLoadError("");
        if (currentPage > nextTotalPages) setCurrentPage(nextTotalPages);
      },
      onError: (error) => {
        setProductsLoadError(error instanceof Error ? error.message : "دریافت محصولات ناموفق بود.");
      },
      onSettled: () => setIsLoadingProducts(false),
    });
  }, [activeStatuses, activeType, currentPage, initialCategory, initialDataLoaded, initialSort, initialType, search, sort]);

  const activeFilterLabels = useMemo(() => {
    const labels: string[] = [];
    if (activeType !== "همه") labels.push(activeType);
    activeStatuses.forEach((status) => labels.push(status));
    return labels;
  }, [activeType, activeStatuses]);

  const visibleProducts = useMemo(() => {
    const q = normalizePublicSearchText(search);

    return products.filter((product) => {
        const typeMatches = activeType === "همه" || product.type === activeType;
        const statusMatches =
          activeStatuses.length === 0 ||
          activeStatuses.includes(product.status) ||
          (activeStatuses.includes("آماده استفاده") &&
            product.status === "فعال");
        const searchMatches =
          !q || resultsQuery === q ||
          [product.name, product.subtitle, product.description, product.category].some(
            (value) => normalizePublicSearchText(value, Infinity).includes(q),
          );
        return typeMatches && statusMatches && searchMatches;
      });
  }, [products, activeType, activeStatuses, resultsQuery, search]);

  useEffect(() => scheduleEffectTask(() => {
    setCurrentPage(1);
  }), [activeType, activeStatuses, search, sort]);


  const totalPages = serverTotalPages;
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedProducts = visibleProducts;

  // سکوی برترین‌ها مستقل از فیلتر، مرتب‌سازی و صفحه‌بندی لیست اصلی است.
  // مقدار اولیه از رندر سرور می‌آید و پس از تغییر حمایت، دوباره از رتبه‌بندی واقعی دیتابیس خوانده می‌شود.
  const [topProducts, setTopProducts] = useState<Product[]>(() =>
    initialTopProducts.map(apiToProduct).sort((a, b) => a.rank - b.rank).slice(0, 3),
  );

  // تا زمان اتصال این جایگاه به پنل ادمین، ورودی آن موقتاً از سمت سرور تأمین می‌شود.
  const sponsoredProducts = useMemo(
    () => initialSponsoredProducts.map(apiToProduct),
    [initialSponsoredProducts],
  );

  const refreshTopProducts = useCallback(async () => {
    try {
      const response = await fetch("/api/products?page=1&pageSize=3&sort=popular&includeTotal=false", {
        credentials: "include",
        cache: "no-store",
        // The products API can infer a category from a same-origin referrer.
        referrerPolicy: "no-referrer",
      });
      const payload = await readJsonResponse<{ products?: ApiProduct[] }>(response, "دریافت رتبه‌بندی محصولات");
      if (!response.ok || !Array.isArray(payload.products)) return;
      setTopProducts(payload.products.map(apiToProduct).sort((a, b) => a.rank - b.rank).slice(0, 3));
    } catch {
      // شکست در refresh نباید لیست یا سکوی فعلی را از بین ببرد.
    }
  }, []);

  const toggleStatus = useCallback((status: ProductStatus) => {
    setActiveStatuses((current) =>
      current.includes(status)
        ? current.filter((item) => item !== status)
        : [...current, status],
    );
  }, []);

  const changeType = useCallback((value: ProductType) => {
    setActiveType(value);
    const url = new URL(window.location.href);
    const kind = (Object.keys(productKindLabels) as ProductKindFilter[]).find((key) => productKindLabels[key] === value);
    if (kind) url.searchParams.set("type", kind);
    else url.searchParams.delete("type");
    window.history.replaceState(null, "", url);
  }, []);

  const clearFilters = useCallback(() => {
    changeType("همه");
    setActiveStatuses([]);
    setSearch("");
    setSort("hot");
  }, [changeType]);

  const removeFilter = useCallback(
    (label: string) => {
      if (label === activeType) {
        changeType("همه");
        return;
      }
      setActiveStatuses((current) => current.filter((item) => item !== label));
    },
    [activeType, changeType],
  );

  return (
    <>
      <style jsx global>{`
        @keyframes ravajGlowBreathe {
          0%,
          100% {
            opacity: 0.42;
            transform: scaleX(0.82) translate3d(0, 0, 0);
          }
          50% {
            opacity: 0.72;
            transform: scaleX(1) translate3d(0, 0, 0);
          }
        }
        @keyframes ravajDriftY {
          0%,
          100% {
            transform: translate3d(0, 0, 0);
            opacity: 0.42;
          }
          50% {
            transform: translate3d(0, -16px, 0);
            opacity: 0.9;
          }
        }
        @keyframes ravajDriftX {
          0%,
          100% {
            transform: translate3d(0, 0, 0);
            opacity: 0.36;
          }
          50% {
            transform: translate3d(18px, -8px, 0);
            opacity: 0.74;
          }
        }
        @keyframes ravajSlowSpin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
        @keyframes ravajShimmer {
          0% {
            transform: translateX(120%);
            opacity: 0;
          }
          18% {
            opacity: 0.85;
          }
          50% {
            opacity: 0.35;
          }
          100% {
            transform: translateX(-120%);
            opacity: 0;
          }
        }

        @keyframes ravajGoldTwinkle {
          0%,
          100% {
            opacity: 0.38;
            transform: translate3d(0, 0, 0) rotate(45deg) scale(0.82);
          }
          50% {
            opacity: 0.9;
            transform: translate3d(0, -7px, 0) rotate(45deg) scale(1.08);
          }
        }
        @keyframes ravajGoldDrift {
          0%,
          100% {
            opacity: 0.34;
            transform: translate3d(0, 0, 0) rotate(45deg);
          }
          50% {
            opacity: 0.72;
            transform: translate3d(8px, -10px, 0) rotate(45deg);
          }
        }
        .ravaj-gold-twinkle,
        .ravaj-gold-drift,
        .ravaj-hero-glow,
        .ravaj-dot-y,
        .ravaj-dot-x,
        .ravaj-orbit {
          backface-visibility: hidden;
          transform: translateZ(0);
        }
        .ravaj-pill-shimmer::after {
          content: "";
          position: absolute;
          inset: 0;
          width: 46%;
          background: linear-gradient(
            90deg,
            transparent,
            rgba(255, 255, 255, 0.58),
            transparent
          );
          transform: translateX(120%);
        }
        @media (min-width: 1280px) and (prefers-reduced-motion: no-preference) {
          .ravaj-gold-twinkle {
            animation: ravajGoldTwinkle 10s ease-in-out infinite;
          }
          .ravaj-gold-drift {
            animation: ravajGoldDrift 13s ease-in-out infinite;
          }
          .ravaj-dot-y {
            animation: ravajDriftY 12s ease-in-out infinite;
          }
          .ravaj-dot-x {
            animation: ravajDriftX 14s ease-in-out infinite;
          }
          .ravaj-pill-shimmer::after {
            animation: ravajShimmer 7.5s ease-in-out infinite;
          }
        }

        @keyframes ravajFilterSweep {
          0% {
            transform: translateX(130%) skewX(-16deg);
            opacity: 0;
          }
          18% {
            opacity: 0.78;
          }
          100% {
            transform: translateX(-135%) skewX(-16deg);
            opacity: 0;
          }
        }
        .ravaj-filter-button {
          position: relative;
          isolation: isolate;
          overflow: hidden;
        }
        .ravaj-filter-button::after {
          content: "";
          position: absolute;
          inset: 0;
          width: 44%;
          transform: translateX(130%) skewX(-16deg);
          background: linear-gradient(
            90deg,
            transparent,
            rgba(255, 255, 255, 0.74),
            transparent
          );
          opacity: 0;
          pointer-events: none;
          z-index: -1;
        }
        .ravaj-filter-button:hover::after {
          animation: ravajFilterSweep 0.78s ease-out 1;
        }
        @keyframes ravajHeartBeat {
          0%,
          100% {
            transform: scale(1);
          }
          16% {
            transform: scale(1.14);
          }
          32% {
            transform: scale(0.98);
          }
          48% {
            transform: scale(1.1);
          }
          72% {
            transform: scale(1);
          }
        }
        .ravaj-support-heart {
          transform-origin: center;
          will-change: transform;
        }
        .ravaj-bookmark-button {
          transform-origin: center;
          will-change: transform;
          transition-property: color, background-color, border-color, transform, box-shadow;
          transition-duration: 220ms;
          transition-timing-function: ease-out;
        }
        .ravaj-bookmark-button:hover {
          transform: scale(1.08);
          box-shadow: 0 14px 30px rgba(124, 58, 237, 0.16);
        }
        .ravaj-action-label {
          transform-origin: center;
          transition: transform 220ms ease-out, text-shadow 220ms ease-out;
          will-change: transform;
        }
        .ravaj-action-button:hover .ravaj-action-label {
          transform: scale(1.035);
          text-shadow: 0 0 0 currentColor;
        }
        .ravaj-view-product-link {
          position: relative;
          isolation: isolate;
          overflow: hidden;
        }
        .ravaj-view-product-link::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: 0;
          border-radius: inherit;
          background: #f5f3ff;
          transform: scaleX(0);
          transform-origin: right;
          transition: transform 0.3s ease-out;
        }
        .ravaj-view-product-link:hover::before {
          transform: scaleX(1);
        }
        .ravaj-view-product-link > span {
          position: relative;
          z-index: 1;
        }
        .ravaj-sponsored-rail {
          scrollbar-width: thin;
          scrollbar-color: rgba(139, 92, 246, 0.34) transparent;
          scroll-behavior: smooth;
        }
        .ravaj-sponsored-rail::-webkit-scrollbar {
          height: 6px;
        }
        .ravaj-sponsored-rail::-webkit-scrollbar-track {
          background: transparent;
        }
        .ravaj-sponsored-rail::-webkit-scrollbar-thumb {
          border-radius: 999px;
          background: linear-gradient(90deg, rgba(196, 181, 253, 0.78), rgba(139, 92, 246, 0.58));
        }
        .ravaj-sponsored-rail::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(90deg, rgba(167, 139, 250, 0.9), rgba(124, 58, 237, 0.72));
        }
        @media (prefers-reduced-motion: no-preference) {
          .ravaj-support-button:hover .ravaj-support-heart,
          .ravaj-support-button.is-supported .ravaj-support-heart {
            animation: ravajHeartBeat 1.15s ease-in-out infinite;
          }
        }
        button:not(:disabled),
        a[href],
        [role="button"] {
          cursor: pointer;
        }
        button:disabled {
          cursor: not-allowed;
        }
        @media (prefers-reduced-motion: reduce) {
          .ravaj-hero-glow,
          .ravaj-dot-y,
          .ravaj-dot-x,
          .ravaj-orbit,
          .ravaj-pill-shimmer::after,
          .ravaj-gold-twinkle,
          .ravaj-gold-drift,
          .ravaj-filter-button:hover::after,
          .ravaj-support-button:hover .ravaj-support-heart,
          .ravaj-support-button.is-supported .ravaj-support-heart {
            animation: none !important;
          }
          .ravaj-bookmark-button:hover,
          .ravaj-action-button:hover .ravaj-action-label {
            transform: none !important;
          }
          .ravaj-view-product-link::before {
            transition: none !important;
          }
        }
      `}</style>

      <div
        dir="rtl"
        className="relative min-h-screen w-full overflow-x-hidden bg-[#FBFAFF] text-[#111827]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[560px] sm:h-[640px] lg:h-[720px] bg-[radial-gradient(circle_at_10%_0%,rgba(167,139,250,0.28)_0%,rgba(255,255,255,0)_34%),radial-gradient(circle_at_90%_18%,rgba(196,181,253,0.26)_0%,rgba(255,255,255,0)_31%),linear-gradient(180deg,#F6F1FF_0%,#FFFFFF_56%,rgba(251,250,255,0)_100%)]"
        />
        <div className="relative mx-auto w-full max-w-[1760px] px-3 pb-4 pt-0 sm:px-5 sm:pb-5 sm:pt-0 lg:px-8 xl:px-10">
          <HeroSection />

          <TopProductsPodium products={topProducts} />

          <SponsoredProductsRail products={sponsoredProducts} />

          {initialCategory && (
            <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
              <strong>دسته‌بندی {initialCategory}</strong>
              <Link href="/categories" className="font-bold text-violet-700">همه دسته‌بندی‌ها</Link>
              <Link href="/products#products-list" className="font-bold text-violet-700">حذف فیلتر دسته‌بندی</Link>
            </div>
          )}
          <FiltersSection
            search={search}
            setSearch={setSearch}
            sort={sort}
            setSort={setSort}
            activeType={activeType}
            setActiveType={changeType}
            activeStatuses={activeStatuses}
            toggleStatus={toggleStatus}
            activeFilterLabels={activeFilterLabels}
            removeFilter={removeFilter}
            clearFilters={clearFilters}
            visibleCount={visibleProducts.length}
          />

          {productsLoadError ? (
            <div role="alert" className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-800 sm:mt-8">
              {productsLoadError} محصولات قبلی همچنان نمایش داده می‌شوند؛ دوباره تلاش کن.
            </div>
          ) : null}

          {isLoadingProducts && !visibleProducts.length ? (
            <LoadingProductsState />
          ) : visibleProducts.length > 0 ? (
            <>
              <section aria-busy={isLoadingProducts} className="mt-5 grid grid-cols-1 gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {paginatedProducts.map((product) => (
                  <ProductCard key={product.id} product={product} placement={search.trim() ? "search" : "products"} onRankingSignalChange={refreshTopProducts} />
                ))}
              </section>

              <ProductsPagination
                currentPage={safeCurrentPage}
                totalPages={totalPages}
                totalItems={totalProducts}
                pageSize={PRODUCTS_PER_PAGE}
                onPageChange={setCurrentPage}
              />
            </>
          ) : (
            <EmptyState onClear={clearFilters} />
          )}

        </div>
      </div>
    </>
  );
}

function HeroSection() {
  const benefits = [
    { icon: Heart, label: "حمایت از سازندگان", mobileLabel: "حمایت" },
    {
      icon: Lightbulb,
      label: "کشف محصولات تازه",
      mobileLabel: "محصولات تازه",
    },
    { icon: Users, label: "رشد همراه با جامعه", mobileLabel: "جامعه" },
  ];

  return (
    <section className="relative isolate min-h-[360px] px-0 pb-5 pt-24 sm:min-h-[420px] sm:px-3 sm:pb-7 sm:pt-28 lg:min-h-[500px] lg:px-6 lg:pb-9 lg:pt-32 xl:pt-36">
      <div className="pointer-events-none absolute inset-x-[-22vw] top-[-135px] bottom-[-2px] -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_28%,rgba(167,139,250,0.34)_0%,rgba(167,139,250,0)_30%),radial-gradient(circle_at_82%_24%,rgba(221,214,254,0.54)_0%,rgba(221,214,254,0)_34%),radial-gradient(circle_at_50%_18%,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0)_44%)]" />
        <div className="absolute inset-0 opacity-55 [mask-image:radial-gradient(circle_at_center,black_38%,transparent_86%)] bg-[radial-gradient(circle,rgba(124,58,237,0.17)_2.3px,transparent_2.3px)] bg-[size:42px_42px]" />
        <div className="ravaj-hero-glow absolute left-1/2 bottom-[52px] h-20 w-[min(820px,80vw)] -translate-x-1/2 rounded-full bg-violet-300/18 opacity-70" />
        <div className="absolute left-[4%] top-[58px] h-[330px] w-[330px] rounded-full border border-violet-200/45 opacity-70" />
        <div className="absolute right-[3%] top-[150px] h-[300px] w-[300px] rounded-full border border-violet-100/75 opacity-70" />
      </div>

      <div className="pointer-events-none absolute inset-0 -z-10">
        <span className="ravaj-dot-y absolute left-[8%] top-[24%] h-6 w-6 rotate-45 rounded-[5px] bg-violet-300/75" />
        <span className="ravaj-dot-x absolute left-[18%] bottom-[24%] h-5 w-5 rotate-45 rounded-[4px] bg-violet-300/65 [animation-delay:.8s]" />
        <span className="ravaj-dot-y absolute right-[13%] top-[22%] h-[18px] w-[18px] rounded-full bg-violet-600/65 [animation-delay:1.1s]" />
        <span className="ravaj-dot-x absolute right-[32%] top-[12%] h-[18px] w-[18px] rotate-45 rounded-[4px] bg-white shadow-[0_0_18px_rgba(255,255,255,.85)] [animation-delay:1.7s]" />
        <span className="ravaj-dot-y absolute right-[22%] bottom-[18%] h-6 w-6 rotate-45 rounded-[5px] bg-violet-200 [animation-delay:2.2s]" />
        <span className="ravaj-gold-twinkle absolute left-[10%] top-[16%] h-3.5 w-3.5 rounded-[4px] bg-amber-300/80 shadow-[0_0_22px_rgba(251,191,36,.42)]" />
        <span className="ravaj-gold-drift absolute left-[30%] top-[27%] hidden h-2.5 w-2.5 rounded-[3px] bg-yellow-300/70 shadow-[0_0_18px_rgba(250,204,21,.36)] sm:block [animation-delay:1.3s]" />
        <span className="ravaj-gold-twinkle absolute right-[11%] top-[31%] h-4 w-4 rounded-[4px] bg-amber-200/70 shadow-[0_0_24px_rgba(252,211,77,.42)] [animation-delay:2.1s]" />
        <span className="ravaj-gold-drift absolute right-[28%] bottom-[23%] hidden h-3 w-3 rounded-[4px] bg-yellow-300/65 shadow-[0_0_20px_rgba(250,204,21,.34)] md:block [animation-delay:3s]" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl text-center">
        <div className="ravaj-pill-shimmer relative mx-auto inline-flex items-center gap-2 overflow-hidden rounded-full border border-violet-100 bg-white/68 px-4 py-2 text-xs font-black text-violet-700 sm:text-sm">
          <Blocks  className="h-4 w-4" />
          ویترین محصولات رواج
        </div>

        <h1 className="mt-5 text-[2.25rem] font-black leading-[1.16] tracking-[-0.055em] text-[#191247] sm:text-5xl md:text-6xl lg:text-[5rem] lg:leading-[1.07] xl:text-[5.7rem]">
          کشف{" "}
          <span className="bg-[linear-gradient(90deg,#5B21B6,#7C3AED,#4C1D95)] bg-clip-text text-transparent">
            محصولات دیجیتال ایرانی
          </span>{" "}
          و محصولات تازه
        </h1>

        <p className="mx-auto mt-5 max-w-3xl text-sm font-bold leading-7 text-slate-500 sm:text-lg sm:leading-8 lg:text-[1.35rem] lg:leading-10 xl:text-[1.55rem]">
          رواج، مرجع معرفی و کشف محصولات دیجیتال ایران است؛ از وب‌سایت‌ها و اپلیکیشن‌ها تا ابزارهای آنلاین و سرویس‌های SaaS ایرانی را اینجا پیدا و بررسی کنید.

        </p>

        <div className="mx-auto mt-5 grid max-w-[360px] grid-cols-3 gap-2 px-2 sm:mt-7 sm:flex sm:max-w-none sm:flex-wrap sm:items-center sm:justify-center sm:gap-4 sm:px-0 lg:gap-5">
          {benefits.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <div
                key={benefit.label}
                className="group relative isolate flex min-h-[76px] cursor-default flex-col items-center justify-center gap-2 overflow-hidden rounded-[1.35rem] border border-violet-100/80 bg-white/60 px-2 py-2.5 text-center text-[11px] font-black leading-5 text-slate-700 shadow-[0_8px_20px_rgba(76,29,149,.045)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-violet-200 hover:bg-white/78 sm:min-h-[50px] sm:flex-row sm:gap-3 sm:rounded-full sm:px-5 sm:py-2.5 sm:text-sm sm:font-extrabold sm:hover:-translate-y-1 sm:hover:border-transparent sm:hover:text-white sm:hover:shadow-[0_20px_44px_rgba(109,40,217,.20)] lg:px-7 lg:text-base"
              >
                <span className="absolute inset-0 -z-10 origin-right scale-x-0 rounded-full bg-gradient-to-br from-violet-700 to-violet-500 transition-transform duration-300 ease-out sm:group-hover:scale-x-100" />
                <span className="relative z-10 flex h-8 w-8 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 transition-all duration-300 ease-out group-hover:scale-105 group-hover:bg-violet-50 sm:h-9 sm:w-9 sm:rounded-full sm:group-hover:scale-110 sm:group-hover:bg-white sm:group-hover:text-violet-700">
                  <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
                </span>
                <span className="relative z-10 whitespace-nowrap sm:hidden">
                  {benefit.mobileLabel}
                </span>
                <span className="relative z-10 hidden sm:inline">
                  {benefit.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function FiltersSection({
  search,
  setSearch,
  sort,
  setSort,
  activeType,
  setActiveType,
  activeStatuses,
  toggleStatus,
  activeFilterLabels,
  removeFilter,
  clearFilters,
  visibleCount,
}: {
  search: string;
  setSearch: (value: string) => void;
  sort: SortKey;
  setSort: (value: SortKey) => void;
  activeType: ProductType;
  setActiveType: (value: ProductType) => void;
  activeStatuses: ProductStatus[];
  toggleStatus: (value: ProductStatus) => void;
  activeFilterLabels: string[];
  removeFilter: (value: string) => void;
  clearFilters: () => void;
  visibleCount: number;
}) {
  const [openMobilePanel, setOpenMobilePanel] = useState<
    "sort" | "type" | "status" | null
  >(null);
  const [openTabletPanel, setOpenTabletPanel] = useState<
    "sort" | "type" | "status" | null
  >(null);
  const tabletDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!tabletDropdownRef.current) return;
      if (!tabletDropdownRef.current.contains(event.target as Node)) {
        setOpenTabletPanel(null);
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  const hasSearch = search.trim().length > 0;
  const hasAnyFilter =
    activeType !== "همه" || activeStatuses.length > 0 || hasSearch;
  const selectedSortLabel =
    sortOptions.find((option) => option.value === sort)?.label ?? "داغ‌ترین";

  const getTypeLabel = (type: ProductType) => {
    if (type === "همه") return "همه محصولات";
    if (type === "وب‌سایت") return "وبسایت";
    return type;
  };

  const statusLabel =
    activeStatuses.length === 0
      ? "همه وضعیت‌ها"
      : activeStatuses.length === 1
        ? activeStatuses[0]
        : `${toPersianDigits(activeStatuses.length)} وضعیت`;

  const applySingleStatus = (value: ProductStatus | "همه") => {
    if (value === "همه") {
      activeStatuses.forEach((status) => toggleStatus(status));
      setOpenMobilePanel(null);
      return;
    }

    activeStatuses.forEach((status) => {
      if (status !== value) toggleStatus(status);
    });

    if (!activeStatuses.includes(value)) {
      toggleStatus(value);
    }

    setOpenMobilePanel(null);
  };

  const mobilePanels = {
    sort: {
      title: "مرتب‌سازی محصولات",
      items: sortOptions.map((option) => ({
        key: option.value,
        label: option.label,
        active: sort === option.value,
        onClick: () => {
          setSort(option.value);
          setOpenMobilePanel(null);
        },
      })),
    },
    type: {
      title: "دسته‌بندی محصول",
      items: productTypes.map((type) => ({
        key: type,
        label: getTypeLabel(type),
        active: activeType === type,
        onClick: () => {
          setActiveType(type);
          setOpenMobilePanel(null);
        },
      })),
    },
    status: {
      title: "وضعیت محصول",
      items: ["همه", ...statusFilters].map((status) => ({
        key: status,
        label: status === "همه" ? "همه وضعیت‌ها" : status,
        active:
          status === "همه"
            ? activeStatuses.length === 0
            : activeStatuses.includes(status as ProductStatus),
        onClick: () => applySingleStatus(status as ProductStatus | "همه"),
      })),
    },
  } as const;

  const activeMobilePanel = openMobilePanel
    ? mobilePanels[openMobilePanel]
    : null;

  const mobileControlClass = (isOpen: boolean) =>
    [
      "min-h-[74px] min-w-0 rounded-[1.55rem] border px-2.5 py-3 text-center transition-all duration-200 active:scale-[0.98]",
      isOpen
        ? "border-violet-300 bg-violet-50 text-violet-700 ring-4 ring-violet-100/70"
        : "border-slate-200 bg-white text-slate-700 hover:border-violet-200 hover:bg-violet-50/45",
    ].join(" ");

  const tabletSelectButtonClass = (isOpen: boolean) =>
    [
      "group flex h-12 w-full items-center justify-between gap-3 rounded-2xl border bg-white px-4 text-right transition-all duration-200 active:scale-[0.99]",
      isOpen
        ? "border-violet-300 text-violet-700 ring-4 ring-violet-100/70"
        : "border-slate-200/90 text-slate-700 hover:border-violet-200 hover:bg-violet-50/45",
    ].join(" ");

  return (
    <section id="products-list" className="relative z-20 mt-1 scroll-mt-24 isolate overflow-visible rounded-[2rem] border border-violet-100/80 bg-white/95 sm:rounded-[2.5rem]">
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[radial-gradient(circle_at_8%_0%,rgba(167,139,250,0.07)_0%,transparent_34%),radial-gradient(circle_at_92%_100%,rgba(124,58,237,0.055)_0%,transparent_32%)]" />

      <div className="relative space-y-3 px-3 py-3 sm:space-y-3 sm:px-4 sm:py-4 lg:px-6 lg:py-4">
        <div className="flex flex-col gap-3">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="جستجوی محصولات"
              placeholder="جستجوی محصول، دسته‌بندی، سازنده..."
              className="h-11 w-full rounded-2xl border border-slate-200/90 bg-white pr-12 pl-4 text-xs font-extrabold text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100/80 sm:h-12 sm:text-sm"
            />
          </div>
        </div>

        <div className="sm:hidden">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() =>
                setOpenMobilePanel(openMobilePanel === "sort" ? null : "sort")
              }
              className={mobileControlClass(openMobilePanel === "sort")}
            >
              <span className="block text-[11px] font-black leading-4 text-slate-400">
                مرتب‌سازی
              </span>
              <span className="mt-1.5 block whitespace-normal break-words text-[12px] font-black leading-5">
                {selectedSortLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setOpenMobilePanel(openMobilePanel === "type" ? null : "type")
              }
              className={mobileControlClass(openMobilePanel === "type")}
            >
              <span className="block text-[11px] font-black leading-4 text-slate-400">
                دسته‌بندی
              </span>
              <span className="mt-1.5 block whitespace-normal break-words text-[12px] font-black leading-5">
                {getTypeLabel(activeType)}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setOpenMobilePanel(
                  openMobilePanel === "status" ? null : "status",
                )
              }
              className={mobileControlClass(openMobilePanel === "status")}
            >
              <span className="block text-[11px] font-black leading-4 text-slate-400">
                وضعیت
              </span>
              <span className="mt-1.5 block whitespace-normal break-words text-[12px] font-black leading-5">
                {statusLabel}
              </span>
            </button>
          </div>

          {activeMobilePanel ? (
            <div className="mt-2 overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-[0_16px_44px_rgba(76,29,149,0.10)]">
              <div className="flex items-center justify-between border-b border-violet-50 px-3 py-2">
                <span className="text-xs font-black text-slate-700">
                  {activeMobilePanel.title}
                </span>
                <button
                  type="button"
                  onClick={() => setOpenMobilePanel(null)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-50 text-slate-500 transition hover:bg-violet-50 hover:text-violet-700"
                  aria-label="بستن فیلتر"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 p-2">
                {activeMobilePanel.items.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onClick}
                    className={[
                      "min-h-11 rounded-2xl px-2.5 py-2 text-xs font-black leading-5 transition active:scale-[0.98]",
                      item.active
                        ? "bg-violet-700 text-white shadow-[0_10px_20px_rgba(109,40,217,0.18)]"
                        : "bg-slate-50 text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                    ].join(" ")}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div
          ref={tabletDropdownRef}
          className="hidden sm:grid sm:grid-cols-3 sm:gap-3"
        >
          <div className="relative min-w-0">
            <button
              type="button"
              onClick={() =>
                setOpenTabletPanel(openTabletPanel === "sort" ? null : "sort")
              }
              className={tabletSelectButtonClass(openTabletPanel === "sort")}
            >
              <span className="min-w-0">
                <span className="block text-[11px] font-black text-slate-400">
                  مرتب‌سازی
                </span>
                <span className="mt-0.5 block truncate text-sm font-black text-slate-800 lg:text-base">
                  {selectedSortLabel}
                </span>
              </span>
              <ArrowLeft
                className={[
                  "h-4 w-4 shrink-0 -rotate-90 text-slate-400 transition-transform duration-200",
                  openTabletPanel === "sort" ? "rotate-90 text-violet-600" : "",
                ].join(" ")}
              />
            </button>

            {openTabletPanel === "sort" ? (
              <div className="absolute right-0 top-[calc(100%+10px)] z-40 w-full min-w-[250px] overflow-hidden rounded-3xl border border-violet-100 bg-white p-2 shadow-[0_22px_60px_rgba(76,29,149,0.16)]">
                <div className="mb-1 px-2 py-1 text-[11px] font-black text-slate-400">
                  انتخاب مرتب‌سازی
                </div>
                <div className="grid gap-1.5">
                  {sortOptions.map((option) => {
                    const isActive = sort === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => {
                          setSort(option.value);
                          setOpenTabletPanel(null);
                        }}
                        className={[
                          "flex h-11 items-center justify-between rounded-2xl px-3 text-sm font-black transition active:scale-[0.99]",
                          isActive
                            ? "bg-violet-700 text-white shadow-[0_10px_24px_rgba(109,40,217,0.18)]"
                            : "bg-slate-50/70 text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                        ].join(" ")}
                      >
                        <span>{option.label}</span>
                        <span
                          className={[
                            "h-2.5 w-2.5 rounded-full transition",
                            isActive ? "bg-white" : "bg-slate-200",
                          ].join(" ")}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <div className="relative min-w-0">
            <button
              type="button"
              onClick={() =>
                setOpenTabletPanel(openTabletPanel === "type" ? null : "type")
              }
              className={tabletSelectButtonClass(openTabletPanel === "type")}
            >
              <span className="min-w-0">
                <span className="block text-[11px] font-black text-slate-400">
                  دسته‌بندی
                </span>
                <span className="mt-0.5 block truncate text-sm font-black text-slate-800 lg:text-base">
                  {getTypeLabel(activeType)}
                </span>
              </span>
              <ArrowLeft
                className={[
                  "h-4 w-4 shrink-0 -rotate-90 text-slate-400 transition-transform duration-200",
                  openTabletPanel === "type" ? "rotate-90 text-violet-600" : "",
                ].join(" ")}
              />
            </button>

            {openTabletPanel === "type" ? (
              <div className="absolute right-0 top-[calc(100%+10px)] z-40 w-full min-w-[250px] overflow-hidden rounded-3xl border border-violet-100 bg-white p-2 shadow-[0_22px_60px_rgba(76,29,149,0.16)]">
                <div className="mb-1 px-2 py-1 text-[11px] font-black text-slate-400">
                  انتخاب دسته‌بندی
                </div>
                <div className="grid gap-1.5">
                  {productTypes.map((type) => {
                    const isActive = activeType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          setActiveType(type);
                          setOpenTabletPanel(null);
                        }}
                        className={[
                          "flex h-11 items-center justify-between rounded-2xl px-3 text-sm font-black transition active:scale-[0.99]",
                          isActive
                            ? "bg-violet-700 text-white shadow-[0_10px_24px_rgba(109,40,217,0.18)]"
                            : "bg-slate-50/70 text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                        ].join(" ")}
                      >
                        <span>{getTypeLabel(type)}</span>
                        <span
                          className={[
                            "h-2.5 w-2.5 rounded-full transition",
                            isActive ? "bg-white" : "bg-slate-200",
                          ].join(" ")}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <div className="relative min-w-0">
            <button
              type="button"
              onClick={() =>
                setOpenTabletPanel(
                  openTabletPanel === "status" ? null : "status",
                )
              }
              className={tabletSelectButtonClass(openTabletPanel === "status")}
            >
              <span className="min-w-0">
                <span className="block text-[11px] font-black text-slate-400">
                  وضعیت
                </span>
                <span className="mt-0.5 block truncate text-sm font-black text-slate-800 lg:text-base">
                  {statusLabel}
                </span>
              </span>
              <ArrowLeft
                className={[
                  "h-4 w-4 shrink-0 -rotate-90 text-slate-400 transition-transform duration-200",
                  openTabletPanel === "status"
                    ? "rotate-90 text-violet-600"
                    : "",
                ].join(" ")}
              />
            </button>

            {openTabletPanel === "status" ? (
              <div className="absolute right-0 top-[calc(100%+10px)] z-40 w-full min-w-[270px] overflow-hidden rounded-3xl border border-violet-100 bg-white p-2 shadow-[0_22px_60px_rgba(76,29,149,0.16)]">
                <div className="mb-1 flex items-center justify-between px-2 py-1">
                  <span className="text-[11px] font-black text-slate-400">
                    انتخاب وضعیت
                  </span>
                  {activeStatuses.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        activeStatuses.forEach((status) => toggleStatus(status))
                      }
                      className="text-[11px] font-black text-violet-700 transition hover:text-violet-900"
                    >
                      پاک کردن
                    </button>
                  ) : null}
                </div>

                <div className="grid gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      activeStatuses.forEach((status) => toggleStatus(status));
                      setOpenTabletPanel(null);
                    }}
                    className={[
                      "flex h-11 items-center justify-between rounded-2xl px-3 text-sm font-black transition active:scale-[0.99]",
                      activeStatuses.length === 0
                        ? "bg-violet-700 text-white shadow-[0_10px_24px_rgba(109,40,217,0.18)]"
                        : "bg-slate-50/70 text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                    ].join(" ")}
                  >
                    <span>همه وضعیت‌ها</span>
                    <span
                      className={
                        activeStatuses.length === 0
                          ? "h-2.5 w-2.5 rounded-full bg-white"
                          : "h-2.5 w-2.5 rounded-full bg-slate-200"
                      }
                    />
                  </button>

                  {statusFilters.map((status) => {
                    const isActive = activeStatuses.includes(status);
                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() => toggleStatus(status)}
                        className={[
                          "flex h-11 items-center justify-between rounded-2xl px-3 text-sm font-black transition active:scale-[0.99]",
                          isActive
                            ? "bg-violet-50 text-slate-900 ring-1 ring-violet-200"
                            : "bg-slate-50/70 text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                        ].join(" ")}
                      >
                        <span>{status}</span>
                        <span
                          className={[
                            "h-3 w-3 rounded-full ring-4 ring-violet-100/70",
                            statusDot(status),
                            isActive ? "opacity-100" : "opacity-35",
                          ].join(" ")}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="relative mx-2 mb-2 overflow-hidden rounded-[1.75rem] border border-violet-100/80 bg-[#FBFAFF]/86 px-2 py-2 sm:mx-4 sm:mb-4 sm:rounded-[2rem] sm:px-4 sm:py-3">
        <div className="sm:hidden">
          <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto whitespace-nowrap py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="inline-flex h-8 shrink-0 items-center rounded-full bg-white px-3 text-[11px] font-black text-slate-600 ring-1 ring-slate-100">
              مرتب‌سازی:{" "}
              <span className="mr-1 text-violet-700">{selectedSortLabel}</span>
            </span>

            <span className="inline-flex h-8 shrink-0 items-center rounded-full bg-white px-3 text-[11px] font-black text-slate-600 ring-1 ring-slate-100">
              <span className="text-violet-700">
                {toPersianDigits(visibleCount)}
              </span>
              <span className="mr-1">محصول</span>
            </span>

            {activeFilterLabels.length > 0 ? (
              activeFilterLabels.map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => removeFilter(label)}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-violet-100/80 px-3 text-[11px] font-black text-violet-700 transition hover:bg-violet-200/75 active:scale-95"
                >
                  <X className="h-3 w-3" />
                  {label}
                </button>
              ))
            ) : !hasSearch ? (
              <span className="inline-flex h-8 shrink-0 items-center rounded-full bg-white px-3 text-[11px] font-bold text-slate-400 ring-1 ring-slate-100">
                بدون فیلتر
              </span>
            ) : null}

            {hasSearch ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="inline-flex h-8 max-w-[160px] shrink-0 items-center gap-1 rounded-full bg-slate-100 px-3 text-[11px] font-black text-slate-600 transition hover:bg-slate-200 active:scale-95"
              >
                <X className="h-3 w-3 shrink-0" />
                <span className="truncate">{search.trim()}</span>
              </button>
            ) : null}

            {hasAnyFilter ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-violet-200 bg-white px-3 text-[11px] font-black text-violet-700 transition hover:bg-violet-50 active:scale-95"
              >
                پاک کردن
                <X className="h-3 w-3" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="hidden items-center gap-2 sm:flex sm:flex-wrap sm:justify-between">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span className="shrink-0 text-sm font-black text-slate-500">
              فیلترهای فعال:
            </span>

            {activeFilterLabels.length > 0 ? (
              activeFilterLabels.map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => removeFilter(label)}
                  className="inline-flex h-8 shrink-0 items-center gap-2 rounded-xl bg-violet-100/75 px-3 text-sm font-black text-violet-700 transition hover:bg-violet-200/75 active:scale-95"
                >
                  <X className="h-4 w-4" />
                  {label}
                </button>
              ))
            ) : !hasSearch ? (
              <span className="shrink-0 rounded-xl bg-white px-3 py-1.5 text-sm font-bold text-slate-400 ring-1 ring-slate-100">
                بدون فیلتر
              </span>
            ) : null}

            {hasSearch ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="inline-flex h-8 max-w-full shrink-0 items-center gap-2 rounded-xl bg-slate-100 px-3 text-sm font-black text-slate-600 transition hover:bg-slate-200 active:scale-95"
              >
                <X className="h-4 w-4 shrink-0" />
                <span className="truncate">جستجو: {search.trim()}</span>
              </button>
            ) : null}

            {hasAnyFilter ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-8 shrink-0 items-center gap-2 rounded-xl border border-violet-200 bg-white px-3 text-sm font-black text-violet-700 transition hover:bg-violet-50 active:scale-95"
              >
                پاک کردن همه
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 text-sm font-black text-slate-600">
            <span className="shrink-0 rounded-xl bg-white px-3 py-1.5 ring-1 ring-slate-100">
              مرتب‌سازی:{" "}
              <span className="text-violet-700">{selectedSortLabel}</span>
            </span>
            <span className="shrink-0 rounded-xl bg-white px-3 py-1.5 ring-1 ring-slate-100">
              <span className="text-violet-700">
                {toPersianDigits(visibleCount)}
              </span>{" "}
              محصول
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}


function SponsoredProductsRail({ products }: { products: Product[] }) {
  const railRef = useRef<HTMLDivElement | null>(null);

  const scrollRail = useCallback((direction: "previous" | "next") => {
    const rail = railRef.current;
    if (!rail) return;
    const distance = Math.max(280, rail.clientWidth * 0.78);
    rail.scrollBy({
      left: direction === "next" ? -distance : distance,
      behavior: "smooth",
    });
  }, []);

  if (products.length === 0) return null;

  return (
    <section
      aria-labelledby="sponsored-products-title"
      className="relative mb-10 mt-7 overflow-visible sm:mb-12 sm:mt-9 lg:mb-14 lg:mt-10"
    >
      <div className="mb-3 flex min-w-0 items-center justify-between gap-3 sm:mb-4">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100 sm:h-10 sm:w-10"
          >
            <Megaphone className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
          </span>
          <h2
            id="sponsored-products-title"
            className="text-lg font-black tracking-[-0.03em] text-slate-950 sm:text-xl"
          >
            جایگاه ویژه
          </h2>
        </div>

        {products.length > 4 ? (
          <div className="hidden shrink-0 items-center gap-2 sm:flex" aria-label="کنترل ریل جایگاه ویژه">
            <button
              type="button"
              onClick={() => scrollRail("previous")}
              aria-label="محصولات ویژه قبلی"
              title="قبلی"
              className="grid h-9 w-9 place-items-center rounded-xl border border-violet-100 bg-white text-violet-700 shadow-[0_8px_22px_rgba(76,29,149,0.06)] transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:shadow-[0_12px_26px_rgba(76,29,149,0.10)] active:translate-y-0 sm:h-10 sm:w-10"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollRail("next")}
              aria-label="محصولات ویژه بعدی"
              title="بعدی"
              className="grid h-9 w-9 place-items-center rounded-xl border border-violet-100 bg-white text-violet-700 shadow-[0_8px_22px_rgba(76,29,149,0.06)] transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:shadow-[0_12px_26px_rgba(76,29,149,0.10)] active:translate-y-0 sm:h-10 sm:w-10"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>

      <div
        ref={railRef}
        className="ravaj-sponsored-rail -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-3 pb-3 scroll-px-3 sm:-mx-5 sm:gap-4 sm:px-5 sm:pb-4 sm:scroll-px-5 lg:mx-0 lg:gap-4 lg:px-0 lg:pb-4 lg:scroll-px-0"
      >
        {products.map((product) => (
          <SponsoredProductCard key={product.slug} product={product} />
        ))}
      </div>
    </section>
  );
}

const SponsoredProductCard = memo(function SponsoredProductCard({
  product,
}: {
  product: Product;
}) {
  const { setAnalyticsNode, trackClick } = useProductCardAnalytics({
    productSlug: product.slug,
    placement: "products",
    placementId: "products-special-rail",
  });
  return (
    <article ref={setAnalyticsNode} className="group w-[82%] min-w-[82%] snap-start overflow-visible min-[430px]:w-[70%] min-[430px]:min-w-[70%] sm:w-[46%] sm:min-w-[46%] lg:w-[calc(25%-12px)] lg:min-w-[calc(25%-12px)]">
      <Link
        href={`/products/${product.slug}`}
        onClick={trackClick}
        onAuxClick={trackClick}
        data-product-placement="products"
        data-product-placement-id="products-special-rail"
        aria-label={`مشاهده محصول ویژه ${product.name}`}
        className="flex h-full min-w-0 flex-col overflow-hidden rounded-[1.35rem] border border-violet-100 bg-white transition-all duration-300 ease-out hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_18px_44px_rgba(109,40,217,0.12)] sm:rounded-[1.55rem]"
      >
        <div
          className="relative h-40 overflow-hidden bg-slate-100 sm:h-44 xl:h-48"
          style={{ background: product.imageFallback }}
        >
          {product.image ? (
            <ResilientImage
              src={product.image}
              alt={`تصویر محصول ${product.name}`}
              optimizeManagedMedia
              sizes="(max-width: 640px) calc(100vw - 32px), (max-width: 1024px) 50vw, 33vw"
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
            />
          ) : null}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.02)_35%,rgba(15,23,42,0.34)_100%)]" />
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/70 bg-white/90 px-2.5 py-1 text-[9px] font-black text-violet-700 shadow-sm backdrop-blur sm:text-[10px]">
            <Megaphone className="h-3 w-3" />
            جایگاه ویژه
          </span>
        </div>

        <div className="flex flex-1 flex-col p-3.5 sm:p-4">
          <span className="text-[10px] font-black text-violet-600 sm:text-[11px]">{product.category}</span>
          <h3 className="mt-1 truncate text-base font-black tracking-[-0.02em] text-slate-950 sm:text-lg">
            {product.name}
          </h3>
          <p className="mt-1 line-clamp-2 min-h-10 text-[11px] font-bold leading-5 text-slate-500 sm:text-xs sm:leading-6">
            {product.subtitle}
          </p>
          <MakerIdentity identity={product.publisher} linked={false} compact className="mt-2" />

          <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[10px] font-black text-slate-500 sm:text-[11px]">
              <Heart className="h-3.5 w-3.5 text-rose-500" />
              <b className="text-slate-800">{compactNumber(product.supportCount)}</b> حمایت
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-black text-violet-700 transition-colors group-hover:text-violet-900 sm:text-[11px]">
              مشاهده
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
});

function TopProductsPodium({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  const rankedProducts = [...products].sort((a, b) => a.rank - b.rank).slice(0, 3);
  const hasContiguousRanks = rankedProducts.every((item, index) => item.rank === index + 1);

  return (
    <section
      aria-labelledby="top-products-title"
      className="relative mt-1 overflow-visible pb-2 sm:mt-3 sm:pb-4 lg:mt-5 lg:pb-6"
    >
      <div className="flex min-w-0 items-end gap-4">
        <div className="min-w-0 text-right">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-lg ring-1 ring-amber-100 sm:h-10 sm:w-10"
            >
              🏆
            </span>
            <h2
              id="top-products-title"
              className="text-xl font-black tracking-[-0.035em] text-slate-950 sm:text-2xl lg:text-[2rem]"
            >
              محصولات برتر
            </h2>
          </div>
          <p className="mt-2 max-w-2xl text-xs font-bold leading-6 text-slate-500 sm:text-sm sm:leading-7">
            رتبه‌بندی بر اساس رأی، حمایت، گفت‌وگو، دنبال‌کردن و واکنش‌های واقعی کاربران رواج
          </p>
        </div>

      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 overflow-visible sm:mt-6 sm:grid-cols-2 sm:gap-4 lg:mt-10 lg:grid-cols-3 lg:items-end lg:gap-5 xl:gap-6">
        {rankedProducts.map((product, index) => (
          <TopProductPodiumCard
            key={product.slug}
            product={product}
            displayRank={hasContiguousRanks ? product.rank : index + 1}
          />
        ))}
      </div>

    </section>
  );
}

const TopProductPodiumCard = memo(function TopProductPodiumCard({
  product,
  displayRank,
}: {
  product: Product;
  displayRank?: number;
}) {
  const { setAnalyticsNode, trackClick } = useProductCardAnalytics({
    productSlug: product.slug,
    placement: "products",
    placementId: "products-top-podium",
  });
  const rank = displayRank ?? product.rank;
  const isFirst = rank === 1;
  const rankLabel = rank === 1 ? "رتبه اول" : rank === 2 ? "رتبه دوم" : rank === 3 ? "رتبه سوم" : `رتبه ${toPersianDigits(rank)}`;

  const podiumPosition = isFirst
    ? "sm:col-span-2 lg:col-span-1 lg:order-2 lg:-translate-y-5"
    : rank === 2
      ? "lg:order-3 lg:-translate-y-2"
      : "lg:order-1";

  const shellTone = isFirst
    ? "border-violet-200/90 shadow-[0_20px_55px_rgba(109,40,217,0.13)] hover:shadow-[0_24px_65px_rgba(109,40,217,0.18)]"
    : rank === 2
      ? "border-slate-200/90 shadow-[0_14px_38px_rgba(15,23,42,0.07)] hover:shadow-[0_20px_48px_rgba(15,23,42,0.11)]"
      : "border-[#E8C0AA] shadow-[0_14px_38px_rgba(154,77,45,0.09)] hover:shadow-[0_20px_48px_rgba(154,77,45,0.14)]";

  const badgeTone = isFirst
    ? "border-amber-200 bg-amber-400 text-amber-950 shadow-[0_8px_22px_rgba(245,158,11,0.28)]"
    : rank === 2
      ? "border-slate-200 bg-slate-200 text-slate-700 shadow-[0_8px_20px_rgba(100,116,139,0.18)]"
      : "border-[#C8754D] bg-[#D98A62] text-white shadow-[0_8px_20px_rgba(180,83,45,0.22)]";

  const mediaHeight = isFirst
    ? "h-[230px] min-[420px]:h-[250px] sm:h-[292px] lg:h-[300px] xl:h-[325px]"
    : rank === 2
      ? "h-[220px] sm:h-[235px] lg:h-[267px] xl:h-[288px]"
      : "h-[220px] sm:h-[235px] lg:h-[250px] xl:h-[270px]";

  return (
    <article ref={setAnalyticsNode} className={["group relative overflow-visible transition-transform duration-300 ease-out hover:-translate-y-1", podiumPosition].join(" ")}>
      <Link
        href={`/products/${product.slug}`}
        onClick={trackClick}
        onAuxClick={trackClick}
        data-product-placement="products"
        data-product-placement-id="products-top-podium"
        aria-label={`${rankLabel}: ${product.name}`}
        className={[
          "block overflow-hidden rounded-[1.55rem] border bg-white transition-all duration-300 sm:rounded-[1.8rem]",
          shellTone,
        ].join(" ")}
      >
        <div className={["relative overflow-hidden bg-slate-100", mediaHeight].join(" ")}>
          <div className="absolute inset-0" style={{ background: product.imageFallback }}>
            {product.image ? (
              <ResilientImage
                src={product.image}
                alt={`تصویر محصول ${product.name}`}
                optimizeManagedMedia
                sizes="(max-width: 640px) calc(100vw - 32px), (max-width: 1024px) 50vw, 33vw"
                loading={isFirst ? "eager" : "lazy"}
                fetchPriority={isFirst ? "high" : "auto"}
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
              />
            ) : null}
          </div>

          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.02)_32%,rgba(15,23,42,0.62)_100%)]" />
          <div className="absolute inset-x-0 top-0 h-24 bg-[linear-gradient(180deg,rgba(255,255,255,0.34),transparent)]" />

          <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-3 sm:inset-x-4 sm:top-4">
            <span
              className={[
                "inline-flex h-11 min-w-11 items-center justify-center rounded-2xl border-2 px-2.5 text-lg font-black backdrop-blur-sm sm:h-12 sm:min-w-12 sm:text-xl",
                badgeTone,
              ].join(" ")}
              title={rankLabel}
            >
              {toPersianDigits(rank)}
            </span>

            {isFirst ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/65 bg-white/88 px-2.5 py-1.5 text-[10px] font-black text-amber-700 shadow-sm backdrop-blur sm:text-[11px]">
                <span aria-hidden="true">👑</span>
                انتخاب اول جامعه
              </span>
            ) : null}
          </div>

          <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-3 sm:inset-x-5 sm:bottom-4">
            <span className="rounded-full border border-white/25 bg-slate-950/35 px-2.5 py-1 text-[10px] font-black text-white backdrop-blur-md sm:text-[11px]">
              {product.category}
            </span>
            <span className="text-[11px] font-black text-white/95 drop-shadow sm:text-xs">
              {rankLabel}
            </span>
          </div>
        </div>

        <div className={isFirst ? "p-4 sm:p-5 lg:px-6 lg:pb-4 lg:pt-5" : "p-4 sm:p-5"}>
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className={[
                "truncate font-black tracking-[-0.025em] text-slate-950",
                isFirst ? "text-xl sm:text-2xl" : "text-lg sm:text-xl",
              ].join(" ")}>
                {product.name}
              </h3>
              <p className="mt-1.5 line-clamp-2 text-xs font-bold leading-6 text-slate-500 sm:text-sm">
                {product.subtitle}
              </p>
              <MakerIdentity identity={product.publisher} linked={false} compact className="mt-2" />
            </div>

            <span className="mt-0.5 shrink-0 rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-700 ring-1 ring-violet-100 sm:text-[11px]">
              {product.status}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
            <div className="flex min-w-0 items-center gap-4 text-[11px] font-black text-slate-500 sm:text-xs">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Heart className="h-4 w-4 text-rose-500" />
                <b className="text-slate-800">{compactNumber(product.supportCount)}</b> حمایت
              </span>
              <span className="hidden items-center gap-1.5 whitespace-nowrap min-[420px]:inline-flex">
                <ThumbsUp className="h-4 w-4 text-violet-500" />
                <b className="text-slate-800">{compactNumber(product.voteCount)}</b> رأی
              </span>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-black text-violet-700 transition group-hover:text-violet-900 sm:text-xs">
              مشاهده محصول
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />
            </span>
          </div>
        </div>
      </Link>

      <div
        aria-hidden="true"
        className={[
          "mx-auto h-1.5 rounded-b-full opacity-80 transition-opacity duration-300 group-hover:opacity-100",
          isFirst ? "w-[84%] bg-amber-300/85" : rank === 2 ? "w-[72%] bg-slate-300/85" : "w-[62%] bg-[#CF7B55]/80",
        ].join(" ")}
      />
    </article>
  );
});

export const ProductCard = memo(function ProductCard({
  product,
  placement,
  onRankingSignalChange,
}: {
  product: Product;
  placement: "products" | "search" | "maker";
  onRankingSignalChange?: () => void | Promise<void>;
}) {
  const { setAnalyticsNode, trackClick } = useProductCardAnalytics({
    productSlug: product.slug,
    placement,
    placementId: "products-grid",
  });
  const interaction = useEntityInteraction("product", product.slug);
  const isSupported = interaction.state.support;
  const isSaved = interaction.state.save;
  const supportCount = interaction.countsReady ? interaction.counts.support : product.supportCount;

  // Never infer guest from an unresolved client session. The POST endpoint
  // redirects on a confirmed 401 and remembers the intended action.
  const act = async (type: "support" | "save") => {
    const active = await interaction.toggle(type);
    if (type === "support" && typeof active === "boolean") void onRankingSignalChange?.();
  };

  return (
    <article ref={setAnalyticsNode} className="group flex h-full min-w-0 flex-col transform-gpu overflow-hidden rounded-[1.35rem] border border-violet-100 bg-white p-2.5 transition-all duration-300 ease-out [content-visibility:auto] [contain-intrinsic-size:430px] [contain:layout_paint_style] hover:-translate-y-[3px] hover:border-violet-200 hover:shadow-[0_18px_42px_rgba(109,40,217,0.10)] sm:rounded-[1.7rem] sm:p-3">
      <Link
        href={`/products/${product.slug}`}
        onClick={trackClick}
        onAuxClick={trackClick}
        data-product-placement={placement}
        data-product-placement-id="products-grid"
        aria-label={product.name}
        className="relative block h-36 overflow-hidden rounded-[1.15rem] sm:h-44 sm:rounded-[1.35rem]"
        style={{ background: product.imageFallback }}
      >
        {product.image ? (
          <ResilientImage
            src={product.image}
            alt={product.name}
            optimizeManagedMedia
            sizes="(max-width: 640px) calc(100vw - 32px), (max-width: 1024px) 50vw, 33vw"
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/10 via-transparent to-white/5" />
        <span
          className={[
            "pointer-events-none absolute left-2.5 top-2.5 z-10 inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-black shadow-sm ring-1 backdrop-blur sm:left-3 sm:top-3 sm:px-3 sm:py-1.5 sm:text-[11px]",
            statusStyle(product.status),
          ].join(" ")}
        >
          {product.status}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            act("save");
          }}
          disabled={interaction.pending !== ""}
          aria-label={interaction.pending === "save" ? "در حال ذخیره محصول" : isSaved ? "حذف از ذخیره‌شده‌ها" : "ذخیره محصول"}
          aria-busy={interaction.pending === "save"}
          className={[
            "ravaj-bookmark-button absolute right-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-xl border bg-white/92 sm:right-3 sm:top-3 sm:h-10 sm:w-10",
            isSaved
              ? "border-violet-300 text-violet-700"
              : "border-violet-100 text-slate-700 hover:text-violet-700",
          ].join(" ")}
        >
          {interaction.pending === "save" ? <Loader2 className="h-4 w-4 animate-spin sm:h-5 sm:w-5" /> : (
            <Bookmark className="h-4 w-4 sm:h-5 sm:w-5" fill={isSaved ? "currentColor" : "none"} />
          )}
        </button>
      </Link>

      <div className="flex flex-1 flex-col px-0.5 pb-0.5 pt-3 sm:px-1 sm:pb-1 sm:pt-4">
        <div className="mb-2.5 flex items-start justify-between gap-2 sm:mb-3 sm:gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap gap-1.5 sm:gap-2">
              <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-extrabold text-violet-700 sm:px-2.5 sm:py-1 sm:text-[11px]">
                {product.type}
              </span>
              <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[10px] font-extrabold text-slate-500 sm:px-2.5 sm:py-1 sm:text-[11px]">
                {product.category}
              </span>
            </div>
            <h3 className="text-base font-black tracking-[-0.02em] text-slate-900 sm:text-xl">
              <Link
                href={`/products/${product.slug}`}
                onClick={trackClick}
                onAuxClick={trackClick}
                data-product-placement={placement}
                data-product-placement-id="products-grid"
                className="block truncate rounded-lg transition-colors duration-200 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100"
              >
                {product.name}
              </Link>
            </h3>
            <MakerIdentity identity={product.publisher} compact className="mt-2" />
          </div>

        </div>

        <p className="line-clamp-2 min-h-[42px] text-[13px] font-semibold leading-5 text-slate-600 sm:min-h-[48px] sm:text-sm sm:leading-6">
          {product.description}
        </p>

        {/* فاصله‌گیرِ منعطف: آمار و دکمه‌ها را به کفِ کارت می‌چسباند وقتی توضیحات کوتاه است */}
        <div className="grow" aria-hidden />

        <div className="mt-3 grid grid-cols-3 gap-1.5 sm:mt-4 sm:gap-2">
          <StatItem
            value={compactNumber(product.followerCount)}
            label="دنبال‌کننده"
            icon={<Users className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          />
          <StatItem
            value={compactNumber(product.discussionCount)}
            label="گفت‌وگو"
            icon={<MessageSquare className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          />
          <StatItem
            value={compactNumber(supportCount)}
            label="حمایت"
            icon={<Heart className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4">
          <button
            type="button"
            onClick={() => act("support")}
            disabled={interaction.pending !== ""}
            aria-pressed={isSupported}
            aria-busy={interaction.pending === "support"}
            className={[
              "ravaj-support-button ravaj-action-button flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-black leading-none transition-all duration-200 active:scale-[0.98] disabled:opacity-70 sm:h-11 sm:gap-2 sm:px-3 sm:text-sm",
              isSupported
                ? "is-supported bg-violet-100 text-violet-800 ring-1 ring-violet-200 hover:bg-violet-50"
                : "bg-violet-700 text-white hover:bg-violet-800",
            ].join(" ")}
          >
            {interaction.pending === "support" ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin sm:h-[18px] sm:w-[18px]" />
            ) : (
              <Heart
                className="ravaj-support-heart h-4 w-4 shrink-0 sm:h-[18px] sm:w-[18px]"
                fill={isSupported ? "currentColor" : "none"}
              />
            )}
            <StableActionLabel
                pending={interaction.pending === "support"}
                label={interaction.failedType === "support" || interaction.status === "error" ? "تلاش دوباره" : isSupported ? "حمایت شد" : "حمایت"}
                pendingLabel="در حال ثبت حمایت"
                alternatives={["حمایت شد","حمایت","تلاش دوباره"]}
              />
          </button>

          <Link
            href={`/products/${product.slug}`}
            onClick={trackClick}
            onAuxClick={trackClick}
            data-product-placement={placement}
            data-product-placement-id="products-grid"
            className="ravaj-view-product-link ravaj-action-button flex h-11 min-w-0 items-center justify-center rounded-2xl border border-violet-300 bg-white px-3 text-xs font-black leading-none text-violet-700 transition-transform duration-200 active:scale-[0.98] sm:h-11 sm:px-3 sm:text-sm"
          >
            <span className="ravaj-action-label inline-block whitespace-nowrap sm:hidden">مشاهده</span>
            <span className="ravaj-action-label hidden whitespace-nowrap sm:inline-block">مشاهده محصول</span>
          </Link>
        </div>
      </div>
    </article>
  );
});

function StatItem({
  value,
  label,
  icon,
}: {
  value: string;
  label: string;
  icon: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center justify-center rounded-xl bg-slate-50 px-1 py-2 text-center sm:rounded-2xl sm:px-2 sm:py-3">
      <div className="flex min-w-0 items-center gap-0.5 text-[11px] font-black text-slate-900 sm:gap-1.5 sm:text-sm">
        <span className="truncate">{value}</span>
        <span className="shrink-0 text-violet-500">{icon}</span>
      </div>
      <span className="mt-1 max-w-full truncate text-[9px] font-bold text-slate-500 sm:text-[11px]">
        {label}
      </span>
    </div>
  );
}

function ProductsPagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  const goToPage = (page: number) => {
    onPageChange(Math.min(Math.max(page, 1), totalPages));
  };

  return (
    <nav
      aria-label="صفحه‌بندی محصولات"
      className="mt-7 flex flex-col items-center justify-between gap-4 rounded-[1.5rem] border border-violet-100/80 bg-white/86 px-3 py-3 text-sm font-extrabold text-slate-500 sm:flex-row sm:px-5 sm:rounded-[1.75rem]"
    >
      <span>
        نمایش {toPersianDigits(startItem)} تا {toPersianDigits(endItem)} از{" "}
        {toPersianDigits(totalItems)} محصول
      </span>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => goToPage(currentPage - 1)}
          disabled={currentPage === 1}
          className="h-10 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:pointer-events-none disabled:opacity-40"
        >
          قبلی
        </button>

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {pages.map((page) => {
            const isActive = page === currentPage;
            return (
              <button
                key={page}
                type="button"
                onClick={() => goToPage(page)}
                aria-current={isActive ? "page" : undefined}
                className={[
                  "flex h-10 min-w-10 items-center justify-center rounded-2xl px-3 text-sm font-black transition",
                  isActive
                    ? "bg-violet-700 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700",
                ].join(" ")}
              >
                {toPersianDigits(page)}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => goToPage(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="h-10 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:pointer-events-none disabled:opacity-40"
        >
          بعدی
        </button>
      </div>
    </nav>
  );
}

function LoadingProductsState() {
  return (
    <section className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5" aria-label="در حال دریافت محصولات واقعی">
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index} className="h-[360px] animate-pulse rounded-[1.7rem] border border-violet-100 bg-white p-4 shadow-[0_18px_50px_rgba(43,31,93,0.05)]">
          <div className="h-40 rounded-[1.3rem] bg-violet-50" />
          <div className="mt-5 h-4 w-2/3 rounded-full bg-slate-100" />
          <div className="mt-3 h-3 w-full rounded-full bg-slate-100" />
          <div className="mt-2 h-3 w-4/5 rounded-full bg-slate-100" />
          <div className="mt-8 flex gap-2">
            <div className="h-9 flex-1 rounded-2xl bg-violet-50" />
            <div className="h-9 flex-1 rounded-2xl bg-slate-50" />
          </div>
        </div>
      ))}
    </section>
  );
}

function EmptyState({ onClear }: { onClear: () => void }) {
  return (
    <section className="mt-8 rounded-[1.5rem] border border-violet-100 bg-white p-6 text-center sm:rounded-[2rem] sm:p-10">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
        <Search className="h-7 w-7" />
      </div>
      <h2 className="mt-5 text-2xl font-black text-slate-900">
        محصولی برای نمایش پیدا نشد
      </h2>
      <p className="mx-auto mt-3 max-w-md text-sm font-semibold leading-7 text-slate-500">
        با فیلترهای فعلی محصولی پیدا نشد. فیلترها را پاک کن یا عبارت دیگری را امتحان کن.
      </p>
      <button
        type="button"
        onClick={onClear}
        className="mt-6 rounded-2xl bg-violet-700 px-6 py-3 text-sm font-black text-white transition hover:bg-violet-800 active:scale-95"
      >
        پاک‌کردن فیلترها
      </button>
    </section>
  );
}
