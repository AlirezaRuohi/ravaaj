import { ReviewStatus } from "@prisma/client";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { dbListProducts, type ProductSummary } from "@/lib/data/products";
import { prisma } from "@/lib/db/prisma";
import { productCategories } from "@/lib/product-categories";
import styles from "./categories.module.css";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "دسته‌بندی محصولات | رواج",
  description: "محصول‌های رواج را بر اساس موضوع ببین و سریع‌تر به گزینه‌های مرتبط برس.",
};

type CategoryAccent = "violet" | "amber" | "mint";

type CategorySummary = {
  name: string;
  query: string;
  count: number;
  image: string;
  description: string;
  accent: CategoryAccent;
};

type CategoryCount = {
  name: string;
  count: number;
};

type PublicProductsResponse = {
  products?: ProductSummary[];
  pagination?: {
    totalPages?: number;
  };
};

const PUBLIC_PRODUCT_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];
const PUBLIC_PRODUCTS_ENDPOINT = "https://rawag.ir/api/products";

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19 12H5M11 18l-6-6 6-6" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="4" width="6" height="6" rx="1.6" />
      <rect x="14" y="4" width="6" height="6" rx="1.6" />
      <rect x="4" y="14" width="6" height="6" rx="1.6" />
      <rect x="14" y="14" width="6" height="6" rx="1.6" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0L12 5.8l-1-1a5.5 5.5 0 1 0-7.8 7.8L12 21l8.8-8.4a5.5 5.5 0 0 0 0-7.8Z" />
    </svg>
  );
}

function TargetIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
      <path d="M15 9l5-5M16.5 4H20v3.5" />
    </svg>
  );
}

function PackageIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m4 7 8-4 8 4-8 4-8-4Z" />
      <path d="m4 7 8 4 8-4v10l-8 4-8-4V7Z" />
      <path d="M12 11v10" />
    </svg>
  );
}

function TrendIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 16l5-5 4 4 7-8" />
      <path d="M15 7h5v5" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function MessageIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 5h14v11H9l-4 3V5Z" />
    </svg>
  );
}

function normalizeCategory(value: string) {
  return value
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/‌/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function findCatalogCategory(value: string) {
  const normalized = normalizeCategory(value);
  return productCategories.find(
    (category) => category.slug === normalized || normalizeCategory(category.title) === normalized,
  );
}

function canonicalCategory(value: string) {
  const catalogCategory = findCatalogCategory(value);
  const name = catalogCategory?.title ?? value.trim();
  return {
    key: normalizeCategory(name),
    name,
  };
}

function categoryPresentation(name: string): Omit<CategorySummary, "name" | "query" | "count"> {
  const normalized = normalizeCategory(name);

  if (normalized.includes("فیزیک") || normalized.includes("سخت افزار") || normalized.includes("سخت‌افزار")) {
    return {
      image: "/images/categories/physical.png",
      description: "کالاها و محصول‌های فیزیکی را یک‌جا ببین.",
      accent: "amber",
    };
  }

  if (normalized.includes("وب") || normalized.includes("saas") || normalized.includes("سرویس")) {
    return {
      image: "/images/categories/websites.png",
      description: "وب‌سایت‌ها و سرویس‌های آنلاین برای کار و کسب‌وکار.",
      accent: "violet",
    };
  }

  if (
    normalized.includes("اپ") ||
    normalized.includes("موبایل") ||
    normalized.includes("طراحی") ||
    normalized.includes("بهره وری") ||
    normalized.includes("بهره‌وری")
  ) {
    return {
      image: "/images/categories/apps.png",
      description: `محصول‌های مرتبط با ${name} را یک‌جا ببین.`,
      accent: "mint",
    };
  }

  if (
    normalized.includes("آموزش") ||
    normalized.includes("محتوا") ||
    normalized.includes("بازاریابی") ||
    normalized.includes("مارکت")
  ) {
    return {
      image: "/images/categories/articles.png",
      description: `محصول‌های مرتبط با ${name} را یک‌جا ببین.`,
      accent: "amber",
    };
  }

  if (normalized.includes("مالی") || normalized.includes("فین")) {
    return {
      image: "/images/categories/physical.png",
      description: "محصول‌ها و سرویس‌های مالی برای مدیریت بهتر کارها.",
      accent: "mint",
    };
  }

  return {
    image: "/images/categories/tools.png",
    description: "ابزارهای دیجیتال برای انجام سریع‌تر و ساده‌تر کارها.",
    accent: "violet",
  };
}

function addCount(counts: Map<string, CategoryCount>, rawName: string, amount = 1) {
  const name = rawName.trim();
  if (!name) return;

  const canonical = canonicalCategory(name);
  const current = counts.get(canonical.key);
  counts.set(canonical.key, {
    name: current?.name ?? canonical.name,
    count: (current?.count ?? 0) + amount,
  });
}

function buildCategories(counts: Map<string, CategoryCount>): CategorySummary[] {
  const catalogKeys = new Set(productCategories.map((category) => normalizeCategory(category.title)));

  const catalog = productCategories.map((category, index) => {
    const key = normalizeCategory(category.title);
    const live = counts.get(key);
    return {
      name: category.title,
      query: category.slug,
      count: live?.count ?? 0,
      image: category.image,
      description: category.description,
      accent: (index % 3 === 1 ? "amber" : index % 3 === 2 ? "mint" : "violet") as CategoryAccent,
    };
  });

  const extras = Array.from(counts.entries())
    .filter(([key]) => !catalogKeys.has(key))
    .map(([, value]) => ({
      name: value.name,
      query: value.name,
      count: value.count,
      ...categoryPresentation(value.name),
    }))
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, "fa"));

  return [...catalog, ...extras];
}

function countsFromProducts(products: ProductSummary[]) {
  const counts = new Map<string, CategoryCount>();

  for (const product of products) {
    const name = product.category?.trim();
    if (!name) continue;
    addCount(counts, name);
  }

  return counts;
}

async function fetchPublicProducts(): Promise<ProductSummary[]> {
  try {
    const firstResponse = await fetch(`${PUBLIC_PRODUCTS_ENDPOINT}?page=1&pageSize=60&sort=newest`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!firstResponse.ok) return [];

    const firstPayload = (await firstResponse.json()) as PublicProductsResponse;
    const firstProducts = Array.isArray(firstPayload.products) ? firstPayload.products : [];
    const totalPages = Math.min(Math.max(firstPayload.pagination?.totalPages ?? 1, 1), 10);
    if (totalPages === 1) return firstProducts;

    const remaining = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, index) => index + 2).map(async (page) => {
        try {
          const response = await fetch(`${PUBLIC_PRODUCTS_ENDPOINT}?page=${page}&pageSize=60&sort=newest`, {
            cache: "no-store",
            headers: { Accept: "application/json" },
          });
          if (!response.ok) return [] as ProductSummary[];
          const payload = (await response.json()) as PublicProductsResponse;
          return Array.isArray(payload.products) ? payload.products : [];
        } catch {
          return [] as ProductSummary[];
        }
      }),
    );

    return [...firstProducts, ...remaining.flat()];
  } catch (error) {
    console.error("[categories:page] public product feed failed", error);
    return [];
  }
}

async function getDatabaseCounts() {
  const rows = await prisma.product.groupBy({
    by: ["category"],
    where: { status: { in: PUBLIC_PRODUCT_STATUSES } },
    _count: { _all: true },
  });

  const counts = new Map<string, CategoryCount>();
  for (const row of rows) {
    const name = row.category?.trim() ?? "";
    if (!name) continue;
    addCount(counts, name, row._count._all);
  }

  return counts;
}

async function getCategoryHubData() {
  if (process.env.DATABASE_URL) {
    try {
      const [counts, newestProducts] = await Promise.all([
        getDatabaseCounts(),
        dbListProducts({ page: 1, pageSize: 4, sort: "newest" }),
      ]);
      return { categories: buildCategories(counts), newestProducts };
    } catch (error) {
      console.error("[categories:page] database read failed; using public feed", error);
    }
  }

  const products = await fetchPublicProducts();
  return {
    categories: buildCategories(countsFromProducts(products)),
    newestProducts: products.slice(0, 4),
  };
}

function categoryHref(query: string) {
  return {
    pathname: "/products",
    query: { category: query },
  } as const;
}

export default async function CategoriesPage() {
  const { categories, newestProducts } = await getCategoryHubData();
  const highlightedCategories = categories
    .filter((category) => category.count > 0)
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, "fa"))
    .slice(0, 3);

  return (
    <>
      <RavajHeader />
      <main dir="rtl" className={styles.page} style={{ direction: "rtl", textAlign: "right" }}>
        <section dir="rtl" className={styles.hero} aria-labelledby="categories-hero-title">
          <div dir="rtl" className={styles.heroCopy}>
            <div className={styles.heroBadge}>
              <GridIcon />
              <span>دسته‌بندی‌ها</span>
            </div>
            <h1 id="categories-hero-title">محصول موردنظرت را راحت‌تر پیدا کن</h1>
            <p>محصول‌های رواج را بر اساس موضوع ببین و سریع‌تر به گزینه‌هایی برس که به کارت می‌آیند.</p>

            <div dir="rtl" className={styles.heroBenefits}>
              <div className={styles.benefitCard}>
                <GridIcon />
                <div>
                  <strong>دسته‌بندی مشخص</strong>
                  <span>محصول‌ها بر اساس موضوع مرتب شده‌اند</span>
                </div>
              </div>
              <div className={styles.benefitCard}>
                <PackageIcon />
                <div>
                  <strong>محصول‌های واقعی</strong>
                  <span>تعداد هر دسته از داده واقعی رواج می‌آید</span>
                </div>
              </div>
              <div className={styles.benefitCard}>
                <TargetIcon />
                <div>
                  <strong>دسترسی سریع‌تر</strong>
                  <span>دسته‌های بدون محصول هم قابل مشاهده‌اند</span>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.heroVisual}>
            <Image
              src="/images/banner/categories-hero.webp"
              alt="تصویر دسته‌بندی محصولات رواج"
              width={1234}
              height={1017}
              priority
              sizes="(max-width: 820px) 92vw, 46vw"
            />
          </div>
        </section>

        <section dir="rtl" className={styles.categoriesSection} aria-labelledby="categories-title">
          <div dir="rtl" className={styles.sectionHeading}>
            <div className={styles.sectionTitleLine}>
              <GridIcon />
              <h2 id="categories-title">دسته‌بندی‌های رواج</h2>
            </div>
            <p>همه دسته‌ها را ببین؛ حتی دسته‌هایی که هنوز محصولی در آن‌ها منتشر نشده است.</p>
          </div>

          <div dir="rtl" className={styles.categoryGrid}>
            {categories.map((category) => (
              <Link
                key={category.name}
                href={categoryHref(category.query)}
                className={styles.categoryCard}
                aria-label={`مشاهده محصولات دسته ${category.name}`}
              >
                <div className={styles.categoryMedia}>
                  <Image
                    src={category.image}
                    alt=""
                    width={720}
                    height={720}
                    sizes="(max-width: 640px) 116px, (max-width: 1024px) 38vw, 230px"
                  />
                </div>
                <div dir="rtl" className={styles.categoryContent}>
                  <h3>{category.name}</h3>
                  <p>{category.description}</p>
                  <div className={styles.categoryMeta}>
                    <span className={styles.productCount}>
                      <PackageIcon />
                      {category.count.toLocaleString("fa-IR")} محصول
                    </span>
                    <span className={styles.categoryArrow} aria-hidden="true">
                      <ArrowIcon />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <nav dir="rtl" className={styles.categoryPills} aria-label="میانبر دسته‌های محصولات">
            <Link href="/products" className={`${styles.categoryPill} ${styles.categoryPillActive}`}>
              <GridIcon /> همه محصولات
            </Link>
            {categories.map((category) => (
              <Link key={category.name} href={categoryHref(category.query)} className={styles.categoryPill}>
                <PackageIcon /> {category.name}
              </Link>
            ))}
          </nav>
        </section>

        {highlightedCategories.length > 0 ? (
          <section dir="rtl" className={styles.highlightSection} aria-labelledby="highlight-title">
            <div dir="rtl" className={styles.sectionRow}>
              <div>
                <div className={styles.sectionTitleLine}>
                  <TrendIcon />
                  <h2 id="highlight-title">دسته‌هایی با انتخاب بیشتر</h2>
                </div>
                <p>دسته‌هایی که در حال حاضر محصول‌های بیشتری برای دیدن دارند.</p>
              </div>
              <Link href="/products" className={styles.textLink}>
                همه محصولات
                <ArrowIcon />
              </Link>
            </div>

            <div dir="rtl" className={styles.highlightGrid}>
              {highlightedCategories.map((category) => (
                <Link
                  href={categoryHref(category.query)}
                  key={category.name}
                  className={`${styles.highlightCard} ${styles[`highlightCard_${category.accent}`]}`}
                >
                  <div dir="rtl" className={styles.highlightCopy}>
                    <h3>{category.name}</h3>
                    <p>{category.description}</p>
                    <span>
                      <PackageIcon /> {category.count.toLocaleString("fa-IR")} محصول
                    </span>
                  </div>
                  <div className={styles.highlightImage}>
                    <Image src={category.image} alt="" width={720} height={720} sizes="150px" />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <section dir="rtl" className={styles.latestSection} aria-labelledby="latest-title">
          <div dir="rtl" className={styles.sectionRow}>
            <div>
              <div className={styles.sectionTitleLine}>
                <ClockIcon />
                <h2 id="latest-title">تازه‌ترین محصولات</h2>
              </div>
              <p>آخرین محصول‌هایی که به رواج اضافه شده‌اند.</p>
            </div>
            <Link href="/products" className={styles.textLink}>
              مشاهده همه
              <ArrowIcon />
            </Link>
          </div>

          {newestProducts.length > 0 ? (
            <div dir="rtl" className={styles.productGrid}>
              {newestProducts.map((product) => (
                <Link href={`/products/${product.slug}`} key={product.slug} className={styles.productCard}>
                  <div className={styles.productTopRow}>
                    <span className={styles.productCategory}>{product.category || "محصول"}</span>
                    <div className={styles.productLogo}>
                      <Image
                        src={product.icon || product.cover || "/images/categories/tools.png"}
                        alt={`لوگوی ${product.name}`}
                        width={84}
                        height={84}
                        sizes="58px"
                      />
                    </div>
                  </div>
                  <h3>{product.name}</h3>
                  <p>{product.tagline || product.shortDescription || product.description}</p>
                  <div className={styles.productStats}>
                    <span>
                      <HeartIcon /> {product.supportCount.toLocaleString("fa-IR")}
                    </span>
                    <span>
                      <MessageIcon /> {product.discussionCount.toLocaleString("fa-IR")}
                    </span>
                    <span className={styles.growthStat}>
                      <TrendIcon /> {Math.max(0, product.growthPercent).toLocaleString("fa-IR")}٪
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className={styles.emptyState}>
              <PackageIcon />
              <div>
                <strong>فعلاً محصول تازه‌ای برای نمایش نیست.</strong>
                <span>با انتشار محصول جدید، این بخش خودکار به‌روز می‌شود.</span>
              </div>
            </div>
          )}
        </section>
      </main>
      <RavajFooter />
    </>
  );
}
