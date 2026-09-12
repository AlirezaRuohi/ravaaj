import { ReviewStatus } from "@prisma/client";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { dbListProducts, type ProductSummary } from "@/lib/data/products";
import { prisma } from "@/lib/db/prisma";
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
  count: number;
  image: string;
  description: string;
  accent: CategoryAccent;
};

type PublicProductsResponse = {
  products?: ProductSummary[];
  pagination?: {
    page?: number;
    pageSize?: number;
    total?: number;
    totalPages?: number;
    hasMore?: boolean;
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

function categoryPresentation(name: string): Omit<CategorySummary, "name" | "count"> {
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

  if (normalized.includes("اپ") || normalized.includes("موبایل")) {
    return {
      image: "/images/categories/apps.png",
      description: "اپلیکیشن‌ها و محصول‌هایی که روی موبایل همراهت هستند.",
      accent: "mint",
    };
  }

  if (
    normalized.includes("ابزار") ||
    normalized.includes("دیجیتال") ||
    normalized.includes("توسعه") ||
    normalized.includes("هوش مصنوعی")
  ) {
    return {
      image: "/images/categories/tools.png",
      description: "ابزارهای دیجیتال برای انجام سریع‌تر و ساده‌تر کارها.",
      accent: "violet",
    };
  }

  if (normalized.includes("مالی") || normalized.includes("فین")) {
    return {
      image: "/images/categories/apps.png",
      description: "محصول‌ها و سرویس‌های مالی برای مدیریت بهتر کارها.",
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

  if (normalized.includes("طراحی") || normalized.includes("خلاق")) {
    return {
      image: "/images/categories/apps.png",
      description: `محصول‌های مرتبط با ${name} را یک‌جا ببین.`,
      accent: "violet",
    };
  }

  return {
    image: "/images/categories/tools.png",
    description: `محصول‌های مرتبط با ${name} را یک‌جا ببین.`,
    accent: "violet",
  };
}

function categoriesFromProducts(products: ProductSummary[]): CategorySummary[] {
  const counts = new Map<string, number>();

  for (const product of products) {
    const name = product.category?.trim();
    if (!name) continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count, ...categoryPresentation(name) }))
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, "fa"));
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

async function getDatabaseCategories(): Promise<CategorySummary[]> {
  const rows = await prisma.product.groupBy({
    by: ["category"],
    where: { status: { in: PUBLIC_PRODUCT_STATUSES } },
    _count: { _all: true },
  });

  return rows
    .map((row) => {
      const name = row.category?.trim() ?? "";
      if (!name) return null;
      return { name, count: row._count._all, ...categoryPresentation(name) } satisfies CategorySummary;
    })
    .filter((category): category is CategorySummary => category !== null)
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, "fa"));
}

async function getCategoryHubData() {
  if (process.env.DATABASE_URL) {
    try {
      const [categories, newestProducts] = await Promise.all([
        getDatabaseCategories(),
        dbListProducts({ page: 1, pageSize: 4, sort: "newest" }),
      ]);
      return { categories, newestProducts };
    } catch (error) {
      console.error("[categories:page] database read failed; using public feed", error);
    }
  }

  const products = await fetchPublicProducts();
  return {
    categories: categoriesFromProducts(products),
    newestProducts: products.slice(0, 4),
  };
}

function categoryHref(name: string) {
  return {
    pathname: "/products",
    query: { category: name },
  } as const;
}

export default async function CategoriesPage() {
  const { categories, newestProducts } = await getCategoryHubData();
  const highlightedCategories = categories.slice(0, 3);

  return (
    <>
      <RavajHeader />
      <main dir="rtl" className={styles.page}>
        <section className={styles.hero} aria-labelledby="categories-hero-title">
          <div className={styles.heroCopy}>
            <div className={styles.heroBadge}>
              <GridIcon />
              <span>دسته‌بندی‌ها</span>
            </div>
            <h1 id="categories-hero-title">محصول موردنظرت را راحت‌تر پیدا کن</h1>
            <p>محصول‌های رواج را بر اساس موضوع ببین و سریع‌تر به گزینه‌هایی برس که به کارت می‌آیند.</p>

            <div className={styles.heroBenefits}>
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
                  <span>هر دسته به محصولات منتشرشده وصل است</span>
                </div>
              </div>
              <div className={styles.benefitCard}>
                <TargetIcon />
                <div>
                  <strong>دسترسی سریع‌تر</strong>
                  <span>با یک انتخاب به گزینه‌های مرتبط برس</span>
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

        <section className={styles.categoriesSection} aria-labelledby="categories-title">
          <div className={styles.sectionHeading}>
            <div className={styles.sectionTitleLine}>
              <GridIcon />
              <h2 id="categories-title">دسته‌بندی‌های رواج</h2>
            </div>
            <p>از بین دسته‌ها انتخاب کن و محصول‌های مرتبط را یک‌جا ببین.</p>
          </div>

          {categories.length > 0 ? (
            <>
              <div className={styles.categoryGrid}>
                {categories.map((category) => (
                  <Link
                    key={category.name}
                    href={categoryHref(category.name)}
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
                    <div className={styles.categoryContent}>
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

              <nav className={styles.categoryPills} aria-label="میانبر دسته‌های محصولات">
                <Link href="/products" className={`${styles.categoryPill} ${styles.categoryPillActive}`}>
                  <GridIcon /> همه محصولات
                </Link>
                {categories.slice(0, 6).map((category) => (
                  <Link key={category.name} href={categoryHref(category.name)} className={styles.categoryPill}>
                    <PackageIcon /> {category.name}
                  </Link>
                ))}
              </nav>
            </>
          ) : (
            <div className={styles.emptyState}>
              <PackageIcon />
              <div>
                <strong>فعلاً محصولی برای دسته‌بندی نمایش داده نمی‌شود.</strong>
                <span>به‌محض انتشار محصول جدید، دسته آن همین‌جا اضافه می‌شود.</span>
              </div>
            </div>
          )}
        </section>

        {highlightedCategories.length > 0 ? (
          <section className={styles.highlightSection} aria-labelledby="highlight-title">
            <div className={styles.sectionRow}>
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

            <div className={styles.highlightGrid}>
              {highlightedCategories.map((category) => (
                <Link
                  href={categoryHref(category.name)}
                  key={category.name}
                  className={`${styles.highlightCard} ${styles[`highlightCard_${category.accent}`]}`}
                >
                  <div className={styles.highlightCopy}>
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

        <section className={styles.latestSection} aria-labelledby="latest-title">
          <div className={styles.sectionRow}>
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
            <div className={styles.productGrid}>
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
