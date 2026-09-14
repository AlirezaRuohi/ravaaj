"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import type { BlogArticle, BlogCategory, BlogCategoryKey } from "./articles";
import styles from "./BlogExplorer.module.css";

export type BlogArticleCard = Pick<
  BlogArticle,
  "slug" | "title" | "excerpt" | "category" | "categoryKey" | "readTime"
>;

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

  const clearSearch = () => updateQuery("");

  return (
    <section id="articles" ref={resultsRef} className={styles.explorer} aria-labelledby="blog-articles-title">
      <div className={styles.panel}>
        <div className={styles.panelHeading}>
          <div>
            <span className={styles.eyebrow}>همه مقاله‌ها</span>
            <h2 id="blog-articles-title">جست‌وجو و فیلتر بین نوشته‌های مجله</h2>
            <p>همه مقاله‌ها در یک گرید واحد هستند؛ موضوعت را انتخاب کن یا با چند کلمه پیدایش کن.</p>
          </div>
          <span className={styles.totalCount}>{articles.length.toLocaleString("fa-IR")} مقاله</span>
        </div>

        <div className={styles.controls}>
          <label className={styles.searchBox}>
            <Search className={styles.searchIcon} aria-hidden="true" />
            <span className="sr-only">جست‌وجو در مقاله‌ها</span>
            <input
              type="search"
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              placeholder="جست‌وجو در عنوان، موضوع یا متن مقاله..."
              autoComplete="off"
            />
            {query ? (
              <button type="button" onClick={clearSearch} className={styles.clearButton} aria-label="پاک کردن جست‌وجو">
                <X aria-hidden="true" />
              </button>
            ) : null}
          </label>

          <div className={styles.filterRow} aria-label="فیلتر دسته‌بندی مقاله‌ها">
            <button
              type="button"
              className={styles.filterButton}
              data-active={activeCategory === "all" ? "true" : "false"}
              onClick={() => updateCategory("all")}
            >
              همه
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

      <div className={styles.resultsToolbar}>
        <p aria-live="polite">
          {filteredArticles.length.toLocaleString("fa-IR")} نتیجه
          {activeCategory !== "all"
            ? ` در ${categories.find((category) => category.key === activeCategory)?.label ?? "دسته انتخاب‌شده"}`
            : ""}
        </p>
        {totalPages > 1 ? (
          <span>
            صفحه {safePage.toLocaleString("fa-IR")} از {totalPages.toLocaleString("fa-IR")}
          </span>
        ) : null}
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
              <div className={styles.cardImagePlaceholder} aria-hidden="true" />
              <div className={styles.cardContent}>
                <div className={styles.cardMeta}>
                  <span className={styles.cardCategory}>{article.category}</span>
                  <span>{article.readTime}</span>
                </div>
                <h3>{article.title}</h3>
                <p>{article.excerpt}</p>
                <div className={styles.cardFooter}>
                  خواندن مقاله
                  <ArrowLeft aria-hidden="true" />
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
          <button
            type="button"
            onClick={() => {
              updateQuery("");
              updateCategory("all");
            }}
          >
            نمایش همه مقاله‌ها
          </button>
        </div>
      )}

      {totalPages > 1 ? (
        <nav className={styles.pagination} aria-label="صفحه‌بندی مقاله‌ها">
          <button
            type="button"
            onClick={() => changePage(safePage - 1)}
            disabled={safePage === 1}
            aria-label="صفحه قبلی"
            className={styles.pageArrow}
          >
            <ChevronRight aria-hidden="true" />
          </button>

          <div className={styles.pageNumbers}>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
              <button
                key={page}
                type="button"
                className={styles.pageNumber}
                data-active={safePage === page ? "true" : "false"}
                aria-current={safePage === page ? "page" : undefined}
                onClick={() => changePage(page)}
              >
                {page.toLocaleString("fa-IR")}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => changePage(safePage + 1)}
            disabled={safePage === totalPages}
            aria-label="صفحه بعدی"
            className={styles.pageArrow}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
        </nav>
      ) : null}
    </section>
  );
}
