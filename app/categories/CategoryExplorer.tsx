"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  Box,
  BriefcaseBusiness,
  Code2,
  GraduationCap,
  Handshake,
  HeartPulse,
  Lightbulb,
  Megaphone,
  Package,
  Palette,
  RefreshCw,
  Shapes,
  Smartphone,
  Sparkles,
  WalletCards,
  Wrench,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ResilientImage } from "@/components/media/ResilientImage";
import { useProductCardAnalytics } from "@/lib/hooks/useProductCardAnalytics";
import { CONTENT_CATEGORIES } from "@/lib/content-taxonomy";
import { productCategories } from "@/lib/product-categories";
import type { ManagedContentCategory } from "@/lib/content-category-registry";
import styles from "./CategoryExplorer.module.css";

type ExplorerKind = "products" | "needs" | "hamrahi";

type ExplorerCategory = {
  query: string;
  title: string;
  description: string;
  image?: string;
};

type ExplorerItem = {
  kind: ExplorerKind;
  slug: string;
  href: string;
  title: string;
  summary: string;
  category: string;
  image?: string | null;
  badge?: string | null;
  progress?: number | null;
  stats?: Array<{ label: string; value: number }>;
};

type ExplorerPayload = {
  items?: ExplorerItem[];
  hasMore?: boolean;
  total?: number;
  message?: string;
};

type CountsPayload = {
  counts?: Record<string, number>;
  message?: string;
};

type RegistryPayload = {
  categories?: ManagedContentCategory[];
};

type CacheEntry = {
  items: ExplorerItem[];
  hasMore: boolean;
  page: number;
};

type Catalogs = Record<ExplorerKind, ExplorerCategory[]>;

const kindConfig: Record<
  ExplorerKind,
  {
    label: string;
    shortLabel: string;
    countLabel: string;
    description: string;
    icon: LucideIcon;
    accent: string;
  }
> = {
  products: {
    label: "محصولات",
    shortLabel: "محصول",
    countLabel: "محصول",
    description: "محصول‌های منتشرشده را بر اساس موضوع پیدا کن.",
    icon: Box,
    accent: "violet",
  },
  needs: {
    label: "نیازها",
    shortLabel: "نیاز",
    countLabel: "نیاز/ایده",
    description: "نیازها و ایده‌های واقعی را موضوعی ببین.",
    icon: Lightbulb,
    accent: "amber",
  },
  hamrahi: {
    label: "همراهی‌ها",
    shortLabel: "همراهی",
    countLabel: "همراهی",
    description: "فرصت‌های همراهی با تیم‌ها و محصول‌های در حال ساخت را کشف کن.",
    icon: Handshake,
    accent: "mint",
  },
};

const legacyProductCategories: ExplorerCategory[] = [
  {
    query: "ابزار دیجیتال",
    title: "ابزار دیجیتال",
    description: "ابزارهای دیجیتال برای ساده‌تر کردن کارهای روزمره.",
    image: "/images/categories/tools.png",
  },
  {
    query: "محصول فیزیکی",
    title: "محصول فیزیکی",
    description: "کالاها و محصول‌های فیزیکی منتشرشده در رواج.",
    image: "/images/categories/physical.png",
  },
];

const productCatalog: ExplorerCategory[] = [
  ...productCategories.map((category) => ({
    query: category.slug,
    title: category.title,
    description: category.description,
    image: category.image,
  })),
  ...legacyProductCategories,
];

const contentDescriptions: Record<string, string> = {
  "اپلیکیشن موبایل": "اپ‌ها و تجربه‌های موبایلی.",
  "وب‌سایت و SaaS": "سرویس‌های آنلاین و نرم‌افزارهای تحت وب.",
  "ابزار دیجیتال": "ابزارهای نرم‌افزاری برای انجام سریع‌تر کارها.",
  خدمات: "خدمات و تجربه‌های کاربردی برای افراد و کسب‌وکارها.",
  سلامت: "سلامت، سبک زندگی و راهکارهای مرتبط.",
  مالی: "پرداخت، حسابداری و مدیریت بهتر پول.",
  "فروش و بازاریابی": "فروش، رشد، محتوا و جذب کاربر.",
  "بهره‌وری": "مدیریت زمان، تیم و جریان کار.",
  سایر: "موضوع‌های متنوع خارج از دسته‌های اصلی.",
};

const contentCatalog: ExplorerCategory[] = CONTENT_CATEGORIES.map((title) => ({
  query: title,
  title,
  description: contentDescriptions[title] ?? `موضوع‌های مرتبط با ${title}.`,
}));

const fallbackCatalogs: Catalogs = {
  products: productCatalog,
  needs: contentCatalog,
  hamrahi: contentCatalog,
};

function managedCatalogs(categories: ManagedContentCategory[]): Catalogs {
  const build = (kind: ExplorerKind): ExplorerCategory[] => categories
    .filter((category) => category.active && category.scopes.includes(kind))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, "fa"))
    .map((category) => ({
      query: category.title,
      title: category.title,
      description: category.description || `موضوع‌های مرتبط با ${category.title}.`,
      image: category.image ?? undefined,
    }));
  return {
    products: build("products"),
    needs: build("needs"),
    hamrahi: build("hamrahi"),
  };
}

function categoryIcon(title: string): LucideIcon {
  const value = title.toLowerCase();
  if (value.includes("هوش")) return Bot;
  if (value.includes("وب") || value.includes("saas")) return Shapes;
  if (value.includes("توسعه") || value.includes("دیجیتال")) return Code2;
  if (value.includes("بازاریابی") || value.includes("فروش")) return Megaphone;
  if (value.includes("طراحی")) return Palette;
  if (value.includes("بهره")) return Zap;
  if (value.includes("مالی")) return WalletCards;
  if (value.includes("آموزش")) return GraduationCap;
  if (value.includes("موبایل")) return Smartphone;
  if (value.includes("سلامت")) return HeartPulse;
  if (value.includes("خدمات")) return BriefcaseBusiness;
  if (value.includes("فیزیک")) return Package;
  if (value.includes("ابزار")) return Wrench;
  return Sparkles;
}

function formatNumber(value: number) {
  return Number.isFinite(value) ? value.toLocaleString("fa-IR") : "۰";
}

function cacheKey(kind: ExplorerKind, category: ExplorerCategory) {
  return `${kind}:${category.query}`;
}


function ExplorerResultCard({
  item,
  ActiveKindIcon,
  placementId,
}: {
  item: ExplorerItem;
  ActiveKindIcon: LucideIcon;
  placementId: string;
}) {
  const { setAnalyticsNode, trackClick } = useProductCardAnalytics({
    productSlug: item.kind === "products" ? item.slug : undefined,
    placement: "category",
    placementId,
    enabled: item.kind === "products",
  });

  return (
    <Link
      ref={setAnalyticsNode}
      href={item.href}
      onClick={trackClick}
      onAuxClick={trackClick}
      data-product-placement={item.kind === "products" ? "category" : undefined}
      data-product-placement-id={item.kind === "products" ? placementId : undefined}
      className={styles.resultCard}
    >
      <div className={styles.resultTop}>
        <span className={styles.resultMedia}>
          {item.image ? (
            <ResilientImage
              src={item.image}
              alt={`تصویر ${item.title}`}
              loading="lazy"
              fallback={<ActiveKindIcon aria-hidden="true" />}
            />
          ) : (
            <ActiveKindIcon aria-hidden="true" />
          )}
        </span>
        <div className={styles.resultBadges}>
          <span>{item.category}</span>
          {item.badge ? <span>{item.badge}</span> : null}
        </div>
      </div>

      <h3>{item.title}</h3>
      <p>{item.summary}</p>

      {typeof item.progress === "number" ? (
        <div className={styles.progressWrap} aria-label={`پیشرفت ${formatNumber(item.progress)} درصد`}>
          <span><i style={{ width: `${item.progress}%` }} /></span>
          <small>{formatNumber(item.progress)}٪ پیشرفت</small>
        </div>
      ) : null}

      <div className={styles.resultFooter}>
        <div className={styles.stats}>
          {(item.stats ?? []).slice(0, 2).map((stat) => (
            <span key={stat.label}>
              {stat.label}: <strong>{formatNumber(stat.value)}</strong>
            </span>
          ))}
        </div>
        <ArrowLeft aria-hidden="true" />
      </div>
    </Link>
  );
}

async function readPayload(response: Response): Promise<ExplorerPayload> {
  const payload = (await response.json().catch(() => ({}))) as ExplorerPayload;
  if (!response.ok) throw new Error(payload.message || "دریافت اطلاعات ناموفق بود.");
  return payload;
}

async function readCountsPayload(response: Response): Promise<Record<string, number>> {
  const payload = (await response.json().catch(() => ({}))) as CountsPayload;
  if (!response.ok) throw new Error(payload.message || "شمارش دسته‌ها ناموفق بود.");
  return payload.counts && typeof payload.counts === "object" ? payload.counts : {};
}

export default function CategoryExplorer() {
  const [kind, setKind] = useState<ExplorerKind>("products");
  const [catalogs, setCatalogs] = useState<Catalogs>(fallbackCatalogs);
  const [selectedCategory, setSelectedCategory] = useState<ExplorerCategory | null>(null);
  const [items, setItems] = useState<ExplorerItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [countsByKind, setCountsByKind] = useState<Partial<Record<ExplorerKind, Record<string, number>>>>({});
  const cacheRef = useRef(new Map<string, CacheEntry>());
  const countsCacheRef = useRef(new Map<ExplorerKind, Record<string, number>>());
  const controllerRef = useRef<AbortController | null>(null);
  const countsControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const activeConfig = kindConfig[kind];
  const ActiveKindIcon = activeConfig.icon;
  const categories = catalogs[kind];
  const counts = countsByKind[kind] ?? {};
  const countsLoading = countsByKind[kind] === undefined;

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/categories/registry", {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("registry");
        return (await response.json()) as RegistryPayload;
      })
      .then((payload) => {
        if (controller.signal.aborted || !Array.isArray(payload.categories)) return;
        countsCacheRef.current.clear();
        cacheRef.current.clear();
        setCountsByKind({});
        setCatalogs(managedCatalogs(payload.categories));
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (countsCacheRef.current.has(kind)) return;

    countsControllerRef.current?.abort();
    const controller = new AbortController();
    countsControllerRef.current = controller;

    const params = new URLSearchParams({ kind, mode: "counts" });
    categories.forEach((category) => params.append("category", category.query));

    fetch(`/api/categories/explore?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    })
      .then(readCountsPayload)
      .then((nextCounts) => {
        if (controller.signal.aborted) return;
        countsCacheRef.current.set(kind, nextCounts);
        setCountsByKind((current) => ({ ...current, [kind]: nextCounts }));
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          countsCacheRef.current.set(kind, {});
          setCountsByKind((current) => ({ ...current, [kind]: {} }));
        }
      });

    return () => controller.abort();
  }, [kind, categories]);

  function cancelPending() {
    requestIdRef.current += 1;
    controllerRef.current?.abort();
    controllerRef.current = null;
  }

  function changeKind(nextKind: ExplorerKind) {
    if (nextKind === kind) return;
    cancelPending();
    setKind(nextKind);
    setSelectedCategory(null);
    setItems([]);
    setPage(1);
    setHasMore(false);
    setError("");
    setLoading(false);
    setLoadingMore(false);
  }

  function clearCategory() {
    cancelPending();
    setSelectedCategory(null);
    setItems([]);
    setPage(1);
    setHasMore(false);
    setError("");
    setLoading(false);
    setLoadingMore(false);
  }

  async function selectCategory(category: ExplorerCategory, force = false) {
    cancelPending();
    setSelectedCategory(category);
    setError("");
    setPage(1);

    const key = cacheKey(kind, category);
    const cached = !force ? cacheRef.current.get(key) : undefined;
    if (cached) {
      setItems(cached.items);
      setHasMore(cached.hasMore);
      setPage(cached.page);
      setLoading(false);
      return;
    }

    setItems([]);
    setHasMore(false);
    setLoading(true);

    const requestId = requestIdRef.current;
    const controller = new AbortController();
    controllerRef.current = controller;

    try {
      const params = new URLSearchParams({
        kind,
        category: category.query,
        page: "1",
        limit: "8",
      });
      const response = await fetch(`/api/categories/explore?${params.toString()}`, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      const payload = await readPayload(response);
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;

      const nextItems = Array.isArray(payload.items) ? payload.items : [];
      const nextEntry: CacheEntry = {
        items: nextItems,
        hasMore: Boolean(payload.hasMore),
        page: 1,
      };
      cacheRef.current.set(key, nextEntry);
      setItems(nextItems);
      setHasMore(nextEntry.hasMore);
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError(cause instanceof Error ? cause.message : "دریافت اطلاعات ناموفق بود.");
    } finally {
      if (!controller.signal.aborted && requestId === requestIdRef.current) {
        setLoading(false);
        controllerRef.current = null;
      }
    }
  }

  async function loadMore() {
    if (!selectedCategory || loadingMore || !hasMore) return;
    setLoadingMore(true);
    setError("");
    const nextPage = page + 1;
    const requestId = requestIdRef.current;
    const controller = new AbortController();
    controllerRef.current = controller;

    try {
      const params = new URLSearchParams({
        kind,
        category: selectedCategory.query,
        page: String(nextPage),
        limit: "8",
      });
      const response = await fetch(`/api/categories/explore?${params.toString()}`, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      const payload = await readPayload(response);
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;
      const nextItems = Array.isArray(payload.items) ? payload.items : [];
      const merged = [...items, ...nextItems];
      const nextEntry: CacheEntry = {
        items: merged,
        hasMore: Boolean(payload.hasMore),
        page: nextPage,
      };
      cacheRef.current.set(cacheKey(kind, selectedCategory), nextEntry);
      setItems(merged);
      setPage(nextPage);
      setHasMore(nextEntry.hasMore);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "دریافت اطلاعات ناموفق بود.");
      }
    } finally {
      if (!controller.signal.aborted && requestId === requestIdRef.current) {
        setLoadingMore(false);
        controllerRef.current = null;
      }
    }
  }

  return (
    <section className={styles.section} aria-labelledby="category-explorer-title">
      <h2 id="category-explorer-title" className={styles.srOnly}>کشف دسته‌بندی‌های رواج</h2>

      <div className={styles.shell} data-accent={activeConfig.accent}>
        <div className={styles.tabsWrap}>
          <div className={styles.tabs} role="tablist" aria-label="نوع محتوای دسته‌بندی">
            {(Object.keys(kindConfig) as ExplorerKind[]).map((itemKind) => {
              const config = kindConfig[itemKind];
              const Icon = config.icon;
              const active = itemKind === kind;
              return (
                <button
                  key={itemKind}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`${styles.tab} ${active ? styles.tabActive : ""}`}
                  onClick={() => changeKind(itemKind)}
                >
                  <Icon aria-hidden="true" />
                  <span>{config.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={styles.panelHeader}>
          <div>
            <span className={styles.panelEyebrow}>{selectedCategory ? "نتایج دسته" : "موضوع‌ها"}</span>
            <strong>
              {selectedCategory
                ? `${activeConfig.label} در «${selectedCategory.title}»`
                : `دسته‌بندی ${activeConfig.label}`}
            </strong>
          </div>

          {selectedCategory ? (
            <button
              type="button"
              className={styles.selectedTag}
              onClick={clearCategory}
              aria-label={`حذف دسته ${selectedCategory.title} و بازگشت به دسته‌بندی‌ها`}
            >
              <span>{selectedCategory.title}</span>
              <X aria-hidden="true" />
            </button>
          ) : (
            <span className={styles.panelHint}>یک دسته را انتخاب کن</span>
          )}
        </div>

        {!selectedCategory ? (
          <div className={styles.categoryGrid}>
            {categories.length ? categories.map((category) => {
              const Icon = categoryIcon(category.title);
              const count = counts[category.query];
              return (
                <button
                  key={`${kind}-${category.query}`}
                  type="button"
                  className={styles.categoryCard}
                  onClick={() => void selectCategory(category)}
                  aria-label={`نمایش ${activeConfig.label} دسته ${category.title}`}
                >
                  <span className={styles.categoryVisual} aria-hidden="true">
                    <span className={styles.categoryGlow} />
                    {category.image ? (
                      <ResilientImage src={category.image} alt="" loading="lazy" />
                    ) : (
                      <Icon />
                    )}
                    <span className={`${styles.categoryCount} ${countsLoading && count === undefined ? styles.categoryCountLoading : ""}`}>
                      {count === undefined ? "—" : formatNumber(count)} {activeConfig.countLabel}
                    </span>
                  </span>

                  <span className={styles.categoryBody}>
                    <span className={styles.categoryTitleRow}>
                      <strong>{category.title}</strong>
                      <span className={styles.categoryArrowWrap}>
                        <ArrowLeft className={styles.categoryArrow} aria-hidden="true" />
                      </span>
                    </span>
                    <small>{category.description}</small>
                    <span className={styles.categoryAction}>مشاهده {activeConfig.label}</span>
                  </span>
                </button>
              );
            }) : (
              <div className={styles.stateCard}>
                <Sparkles aria-hidden="true" />
                <strong>دسته فعالی برای این بخش وجود ندارد</strong>
                <span>ادمین می‌تواند دسته‌های این نوع محتوا را از پنل مدیریت فعال کند.</span>
              </div>
            )}
          </div>
        ) : (
          <div className={styles.resultsArea} aria-live="polite">
            {loading ? (
              <div className={styles.skeletonGrid} aria-label="در حال دریافت اطلاعات">
                {Array.from({ length: 8 }, (_, index) => (
                  <div className={styles.skeletonCard} key={index}>
                    <span className={styles.skeletonMedia} />
                    <span className={styles.skeletonLineWide} />
                    <span className={styles.skeletonLine} />
                    <span className={styles.skeletonLineShort} />
                  </div>
                ))}
              </div>
            ) : error && items.length === 0 ? (
              <div className={styles.stateCard}>
                <RefreshCw aria-hidden="true" />
                <strong>اطلاعات این دسته دریافت نشد</strong>
                <span>{error}</span>
                <button type="button" onClick={() => void selectCategory(selectedCategory, true)}>
                  تلاش دوباره
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className={styles.stateCard}>
                <Sparkles aria-hidden="true" />
                <strong>هنوز چیزی در این دسته منتشر نشده</strong>
                <span>این دسته فعال می‌ماند و با انتشار محتوای جدید، نتیجه همین‌جا ظاهر می‌شود.</span>
              </div>
            ) : (
              <>
                <div className={styles.resultGrid}>
                  {items.map((item) => (
                    <ExplorerResultCard
                      key={`${item.kind}-${item.slug}`}
                      item={item}
                      ActiveKindIcon={ActiveKindIcon}
                      placementId={`category:${selectedCategory.query}`}
                    />
                  ))}
                </div>

                {error ? <p className={styles.inlineError}>{error}</p> : null}

                {hasMore ? (
                  <div className={styles.moreRow}>
                    <button type="button" onClick={() => void loadMore()} disabled={loadingMore}>
                      {loadingMore ? "در حال دریافت..." : `نمایش ${activeConfig.shortLabel}‌های بیشتر`}
                      <ArrowLeft aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
