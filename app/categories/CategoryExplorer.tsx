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
import { useRef, useState } from "react";
import { ResilientImage } from "@/components/media/ResilientImage";
import { CONTENT_CATEGORIES } from "@/lib/content-taxonomy";
import { productCategories } from "@/lib/product-categories";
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

type CacheEntry = {
  items: ExplorerItem[];
  hasMore: boolean;
  page: number;
};

const kindConfig: Record<
  ExplorerKind,
  {
    label: string;
    shortLabel: string;
    description: string;
    icon: LucideIcon;
    accent: string;
  }
> = {
  products: {
    label: "محصولات",
    shortLabel: "محصول",
    description: "محصول‌های منتشرشده را بر اساس موضوع پیدا کن.",
    icon: Box,
    accent: "violet",
  },
  needs: {
    label: "نیازها",
    shortLabel: "نیاز",
    description: "مسئله‌ها و نیازهای واقعی کاربران را موضوعی ببین.",
    icon: Lightbulb,
    accent: "amber",
  },
  hamrahi: {
    label: "همراهی‌ها",
    shortLabel: "همراهی",
    description: "فرصت‌های همراهی با تیم‌ها و محصول‌های در حال ساخت را کشف کن.",
    icon: Handshake,
    accent: "mint",
  },
};

const legacyProductCategories: ExplorerCategory[] = [
  {
    query: "ابزار دیجیتال",
    title: "ابزار دیجیتال",
    description: "ابزارهای دیجیتال برای ساده‌تر و سریع‌تر کردن کارهای روزمره.",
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
  "اپلیکیشن موبایل": "اپ‌ها، تجربه‌های موبایلی و مسئله‌هایی که روی گوشی حل می‌شوند.",
  "وب‌سایت و SaaS": "سرویس‌های آنلاین، نرم‌افزارهای اشتراکی و تجربه‌های تحت وب.",
  "ابزار دیجیتال": "ابزارهای نرم‌افزاری برای انجام سریع‌تر و ساده‌تر کارها.",
  خدمات: "خدمات، سرویس‌ها و تجربه‌هایی که برای کاربران یا کسب‌وکارها ساخته می‌شوند.",
  سلامت: "راهکارها، نیازها و فرصت‌های مرتبط با سلامت و سبک زندگی.",
  مالی: "پرداخت، حسابداری، مدیریت پول و تجربه‌های مالی بهتر.",
  "فروش و بازاریابی": "جذب کاربر، فروش، رشد، محتوا و بهتر دیده‌شدن.",
  "بهره‌وری": "مدیریت زمان، تیم، وظایف و جریان بهتر کار.",
  سایر: "موضوع‌هایی که در دسته‌های اصلی جا نمی‌گیرند اما ارزش کشف دارند.",
};

const contentCatalog: ExplorerCategory[] = CONTENT_CATEGORIES.map((title) => ({
  query: title,
  title,
  description: contentDescriptions[title] ?? `موضوع‌های مرتبط با ${title}.`,
}));

function categoriesFor(kind: ExplorerKind) {
  return kind === "products" ? productCatalog : contentCatalog;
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

async function readPayload(response: Response): Promise<ExplorerPayload> {
  const payload = (await response.json().catch(() => ({}))) as ExplorerPayload;
  if (!response.ok) throw new Error(payload.message || "دریافت اطلاعات ناموفق بود.");
  return payload;
}

export default function CategoryExplorer() {
  const [kind, setKind] = useState<ExplorerKind>("products");
  const [selectedCategory, setSelectedCategory] = useState<ExplorerCategory | null>(null);
  const [items, setItems] = useState<ExplorerItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const cacheRef = useRef(new Map<string, CacheEntry>());
  const controllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const activeConfig = kindConfig[kind];
  const ActiveKindIcon = activeConfig.icon;
  const categories = categoriesFor(kind);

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
      <div className={styles.heading}>
        <span className={styles.eyebrow}>همه‌چیز در یک مسیر</span>
        <h2 id="category-explorer-title">موضوع را انتخاب کن، نتیجه را همین‌جا ببین</h2>
        <p>
          اول مشخص کن دنبال محصول، نیاز یا فرصت همراهی هستی؛ بعد یک موضوع را انتخاب کن تا نتیجه بدون رفتن به صفحه دیگر داخل همین باکس نمایش داده شود.
        </p>
      </div>

      <div className={styles.shell} data-accent={activeConfig.accent}>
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

        <div className={styles.panelHeader}>
          <div>
            <strong>{selectedCategory ? `${activeConfig.label} در «${selectedCategory.title}»` : `دسته‌بندی ${activeConfig.label}`}</strong>
            <span>{selectedCategory ? "نتیجه‌های این موضوع در همین باکس نمایش داده می‌شوند." : activeConfig.description}</span>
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
          ) : null}
        </div>

        {!selectedCategory ? (
          <div className={styles.categoryGrid}>
            {categories.map((category) => {
              const Icon = categoryIcon(category.title);
              return (
                <button
                  key={`${kind}-${category.query}`}
                  type="button"
                  className={styles.categoryCard}
                  onClick={() => void selectCategory(category)}
                  aria-label={`نمایش ${activeConfig.label} دسته ${category.title}`}
                >
                  <span className={styles.categoryVisual} aria-hidden="true">
                    {category.image ? (
                      <ResilientImage src={category.image} alt="" loading="lazy" />
                    ) : (
                      <Icon />
                    )}
                  </span>
                  <span className={styles.categoryCopy}>
                    <strong>{category.title}</strong>
                    <small>{category.description}</small>
                  </span>
                  <ArrowLeft className={styles.categoryArrow} aria-hidden="true" />
                </button>
              );
            })}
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
                <span>دسته سر جایش می‌ماند و به محض انتشار محتوای جدید، نتیجه اینجا ظاهر می‌شود.</span>
              </div>
            ) : (
              <>
                <div className={styles.resultGrid}>
                  {items.map((item) => (
                    <Link href={item.href} key={`${item.kind}-${item.slug}`} className={styles.resultCard}>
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
