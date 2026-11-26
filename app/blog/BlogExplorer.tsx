"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { ArrowLeft, CalendarDays, Clock, Search, X } from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { getBlogArticleImagePath } from "./articleSeo";
import type { BlogCategory, BlogCategoryKey } from "./articles";
import styles from "./BlogExplorer.module.css";

export type BlogArticleCard = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  categoryKey: BlogCategoryKey;
  readTime: string;
  publishedAt: string;
  coverImage?: string;
};

type BlogExplorerProps = {
  articles: BlogArticleCard[];
  categories: BlogCategory[];
};

type CategoryFilter = "all" | BlogCategoryKey;

const ARTICLES_PER_PAGE = 6;

function normalizeSearchValue(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("fa-IR")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\s+/g, " ");
}

function toPersianNumber(value: number) {
  return value.toLocaleString("fa-IR");
}

export default function BlogExplorer({ articles, categories }: BlogExplorerProps) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const resultsRef = useRef<HTMLElement | null>(null);

  const filteredArticles = useMemo(() => {
    const normalizedQuery = normalizeSearchValue(deferredQuery);

    return articles.filter((article) => {
      if (activeCategory !== "all" && article.categoryKey !== activeCategory) return false;
      if (!normalizedQuery) return true;

      return normalizeSearchValue(
        `${article.title} ${article.excerpt} ${article.category}`,
      ).includes(normalizedQuery);
    });
  }, [activeCategory, articles, deferredQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / ARTICLES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const visibleArticles = filteredArticles.slice(
    (safePage - 1) * ARTICLES_PER_PAGE,
    safePage * ARTICLES_PER_PAGE,
  );
  const activeCategoryData =
    activeCategory === "all"
      ? null
      : categories.find((category) => category.key === activeCategory) ?? null;
  const hasActiveControls = query.trim().length > 0 || activeCategory !== "all";
  const startItem = filteredArticles.length
    ? (safePage - 1) * ARTICLES_PER_PAGE + 1
    : 0;
  const endItem = Math.min(safePage * ARTICLES_PER_PAGE, filteredArticles.length);

  const changePage = (page: number) => {
    const nextPage = Math.min(Math.max(page, 1), totalPages);
    setCurrentPage(nextPage);
    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const updateQuery = (value: string) => {
    setQuery(value);
    setCurrentPage(1);
  };

  const updateCategory = (category: CategoryFilter) => {
    setActiveCategory(category);
    setCurrentPage(1);
  };

  const clearControls = () => {
    setQuery("");
    setActiveCategory("all");
    setCurrentPage(1);
  };

  return (
    <section
      id="articles"
      ref={resultsRef}
      className={styles.explorer}
      aria-labelledby="blog-articles-title"
    >
      <h2 id="blog-articles-title" className="sr-only">
        همه مقاله‌های مجله رواج
      </h2>

      <div className={styles.panel}>
        <div className={styles.panelBody}>
          <label className={styles.searchBox}>
            <Search className={styles.searchIcon} aria-hidden="true" />
            <span className="sr-only">جست‌وجو در مقاله‌ها</span>
            <input
              type="search"
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              placeholder="جستجوی مقاله، موضوع، دسته‌بندی..."
              autoComplete="off"
            />
            {query ? (
              <button
                type="button"
                onClick={() => updateQuery("")}
                className={styles.clearButton}
                aria-label="پاک کردن جست‌وجو"
              >
                <X aria-hidden="true" />
              </button>
            ) : null}
          </label>

          <div className={styles.filterBlock}>
            <div className={styles.filterHeader}>
              <span className={styles.filterLabel}>دسته‌بندی مقاله‌ها</span>
              <span className={styles.filterHint}>موضوع موردنظرت را انتخاب کن</span>
            </div>

            <div className={styles.filterRow} aria-label="فیلتر دسته‌بندی مقاله‌ها">
              <button
                type="button"
                className={styles.filterButton}
                data-active={activeCategory === "all" ? "true" : "false"}
                onClick={() => updateCategory("all")}
              >
                همه مقاله‌ها
              </button>
              {categories.map((category) => (
                <button
                  key={category.key}
                  type="button"
                  className={styles.filterButton}
                  data-category={category.key}
                  data-active={activeCategory === category.key ? "true" : "false"}
                  onClick={() => updateCategory(category.key)}
                >
                  <span className={styles.filterDot} aria-hidden="true" />
                  {category.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={styles.summaryBar} aria-live="polite">
          <div className={styles.summaryText}>
            <span className={styles.resultCount}>
              <strong>{toPersianNumber(filteredArticles.length)}</strong> مقاله
            </span>
            {activeCategoryData ? (
              <span
                className={styles.activeCategoryTag}
                data-category={activeCategoryData.key}
              >
                <span className={styles.filterDot} aria-hidden="true" />
                {activeCategoryData.label}
              </span>
            ) : null}
            {query.trim() ? (
              <span className={styles.activeQueryTag}>
                جستجو: <b>{query.trim()}</b>
              </span>
            ) : null}
          </div>

          {hasActiveControls ? (
            <button type="button" onClick={clearControls} className={styles.resetButton}>
              پاک کردن فیلترها
              <X aria-hidden="true" />
            </button>
          ) : (
            <span className={styles.noFilterText}>همه نوشته‌های مجله</span>
          )}
        </div>
      </div>

      {visibleArticles.length ? (
        <div className={styles.articleGrid}>
          {visibleArticles.map((article) => (
            <Link
              key={article.slug}
              href={`/blog/${article.slug}`}
              className={styles.articleCard}
              data-category={article.categoryKey}
            >
              <RuntimeImage
                src={article.coverImage?.trim() || getBlogArticleImagePath(article.slug)}
                alt={`کاور مقاله «${article.title}»`}
                width={1200}
                height={630}
                loading="lazy"
                className={styles.cardImagePlaceholder}
              />
              <div className={styles.cardContent}>
                <div className={styles.cardMeta}>
                  <span className={styles.cardCategory}>{article.category}</span>
                </div>
                <h3>{article.title}</h3>
                <p>{article.excerpt}</p>
                <div className={styles.cardDetails} data-article-card-details>
                  <span><CalendarDays aria-hidden="true" /><time dateTime={article.publishedAt}>{new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Tehran" }).format(new Date(article.publishedAt))}</time></span>
                  <span><Clock aria-hidden="true" />{article.readTime}</span>
                  <span className={styles.cardFooter} data-article-card-read>
                    خواندن مقاله
                    <ArrowLeft aria-hidden="true" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className={styles.emptyState}>
          <Search aria-hidden="true" />
          <h3>مقاله‌ای با این فیلتر پیدا نشد</h3>
          <p>عبارت جست‌وجو را کوتاه‌تر کن یا یک دسته دیگر را انتخاب کن.</p>
          <button type="button" onClick={clearControls}>
            نمایش همه مقاله‌ها
          </button>
        </div>
      )}

      {totalPages > 1 ? (
        <nav className={styles.pagination} aria-label="صفحه‌بندی مقاله‌ها">
          <span className={styles.paginationSummary}>
            نمایش {toPersianNumber(startItem)} تا {toPersianNumber(endItem)} از{" "}
            {toPersianNumber(filteredArticles.length)} مقاله
          </span>

          <div className={styles.paginationControls}>
            <button
              type="button"
              onClick={() => changePage(safePage - 1)}
              disabled={safePage === 1}
              className={styles.paginationDirection}
            >
              قبلی
            </button>

            <div className={styles.pageNumbers}>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => {
                const isActive = safePage === page;
                return (
                  <button
                    key={page}
                    type="button"
                    className={styles.pageNumber}
                    data-active={isActive ? "true" : "false"}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => changePage(page)}
                  >
                    {toPersianNumber(page)}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => changePage(safePage + 1)}
              disabled={safePage === totalPages}
              className={styles.paginationDirection}
            >
              بعدی
            </button>
          </div>
        </nav>
      ) : null}
    </section>
  );
}
