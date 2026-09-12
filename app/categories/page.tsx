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
  description:
    "محصول‌های منتشرشده در رواج را بر اساس دسته‌های واقعی مرور کن و سریع‌تر به گزینه‌های مرتبط برس.",
};

type CategoryAccent = "violet" | "amber" | "mint";

type CategorySummary = {
  name: string;
  count: number;
  image: string;
  description: string;
  accent: CategoryAccent;
};

const PUBLIC_PRODUCT_STATUSES: ReviewStatus[] = [
  ReviewStatus.approved,
  ReviewStatus.published,
];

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
      description: "محصول‌های فیزیکی منتشرشده در رواج",
      accent: "amber",
    };
  }

  if (normalized.includes("وب") || normalized.includes("saas") || normalized.includes("سرویس")) {
    return {
      image: "/images/categories/websites.png",
      description: "وب‌سایت‌ها و سرویس‌های آنلاین این دسته",
      accent: "violet",
    };
  }

  if (normalized.includes("اپ") || normalized.includes("موبایل")) {
    return {
      image: "/images/categories/apps.png",
      description: "اپلیکیشن‌ها و محصول‌های موبایلی این دسته",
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
      description: "ابزارها و محصول‌های دیجیتال این دسته",
      accent: "violet",
    };
  }

  if (normalized.includes("مالی") || normalized.includes("فین")) {
    return {
      image: "/images/categories/physical.png",
      description: "محصول‌ها و سرویس‌های مالی این دسته",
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
      description: `محصول‌های منتشرشده در دسته ${name}`,
      accent: "amber",
    };
  }

  if (normalized.includes("طراحی") || normalized.includes("خلاق")) {
    return {
      image: "/images/categories/apps.png",
      description: `محصول‌های منتشرشده در دسته ${name}`,
      accent: "violet",
    };
  }

  return {
    image: "/images/categories/tools.png",
    description: `محصول‌های منتشرشده در دسته ${name}`,
    accent: "violet",
  };
}

async function getPublishedCategories(): Promise<CategorySummary[]> {
  try {
    const rows = await prisma.product.groupBy({
      by: ["category"],
      where: { status: { in: PUBLIC_PRODUCT_STATUSES } },
      _count: { _all: true },
    });

    return rows
      .map((row) => {
        const name = row.category?.trim() ?? "";
        if (!name) return null;
        const presentation = categoryPresentation(name);
        return {
          name,
          count: row._count._all,
          ...presentation,
        } satisfies CategorySummary;
      })
      .filter((category): category is CategorySummary => category !== null)
      .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, "fa"));
  } catch (error) {
    console.error("[categories:page] category aggregation failed", error);
    return [];
  }
}

async function getNewestProducts(): Promise<ProductSummary[]> {
  try {
    return await dbListProducts({ page: 1, pageSize: 4, sort: "newest" });
  } catch (error) {
    console.error("[categories:page] newest products failed", error);
    return [];
  }
}

function categoryHref(name: string) {
  return {
    pathname: "/products",
    query: { category: name },
  } as const;
}

export default async function CategoriesPage() {
  const [categories, newestProducts] = await Promise.all([
    getPublishedCategories(),
    getNewestProducts(),
  ]);
  const mostActiveCategories = categories.slice(0, 3);

  return (
    <>
      <RavajHeader />
      <main dir="rtl" className={styles.page}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <div className={styles.heroBadge}>
              <GridIcon />
              <span>دسته‌بندی محصولات</span>
            </div>
            <h1>محصول‌ها را از مسیر درست پیدا کن</h1>
            <p>
              این صفحه مستقیماً از دسته‌های محصول‌های منتشرشده در رواج ساخته می‌شود؛
              هر دسته را که انتخاب کنی، همان محصولات واقعی را در صفحه محصولات می‌بینی.
            </p>

            <div className={styles.heroBenefits}>
              <div className={styles.benefitCard}>
                <TargetIcon />
                <div>
                  <strong>دسته‌های واقعی</strong>
                  <span>برگرفته از محصولات منتشرشده</span>
                </div>
              </div>
              <div className={styles.benefitCard}>
                <PackageIcon />
                <div>
                  <strong>مستقیم به محصول</strong>
                  <span>بدون مسیر و فیلتر ساختگی</span>
                </div>
              </div>
              <div className={styles.benefitCard}>
                <GridIcon />
                <div>
                  <strong>مرور ساده‌تر</strong>
                  <span>چیدمان مناسب محتوای فارسی</span>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.heroVisual} aria-hidden="true">
            <div className={styles.orbit} />
            <div className={`${styles.orbit} ${styles.orbitTwo}`} />
            <div className={styles.heroCenter}>
              <Image
                src="/icons/ravaj.svg"
                alt=""
                width={420}
                height={420}
                priority
                sizes="(max-width: 820px) 45vw, 320px"
              />
            </div>
            <div className={`${styles.heroSatellite} ${styles.heroSatellitePrimary}`}>
              <Image
                src="/images/categories/physical.png"
                alt=""
                width={720}
                height={720}
                priority
                sizes="160px"
              />
            </div>
            <div className={`${styles.heroSatellite} ${styles.heroSatelliteWeb}`}>
              <Image
                src="/images/categories/websites.png"
                alt=""
                width={720}
                height={720}
                priority
                sizes="160px"
              />
            </div>
            <div className={`${styles.heroSatellite} ${styles.heroSatelliteTools}`}>
              <Image
                src="/images/categories/tools.png"
                alt=""
                width={720}
                height={720}
                priority
                sizes="160px"
              />
            </div>
            <div className={`${styles.heroSatellite} ${styles.heroSatelliteApps}`}>
              <Image
                src="/images/categories/apps.png"
                alt=""
                width={720}
                height={720}
                priority
                sizes="160px"
              />
            </div>
            <span className={`${styles.heroOrb} ${styles.heroOrbOne}`} />
            <span className={`${styles.heroOrb} ${styles.heroOrbTwo}`} />
            <span className={`${styles.heroOrb} ${styles.heroOrbThree}`} />
          </div>
        </section>

        <section className={styles.categoriesSection} aria-labelledby="categories-title">
          <div className={styles.sectionHeadingCompact}>
            <div>
              <span className={styles.sectionLabel}>بر اساس محصولات منتشرشده</span>
              <h2 id="categories-title">دسته‌بندی‌های رواج</h2>
            </div>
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
                        sizes="(max-width: 640px) 88vw, (max-width: 1024px) 42vw, 260px"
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
            <div className={styles.emptyCategories}>
              <PackageIcon />
              <div>
                <strong>هنوز دسته‌ای با محصول منتشرشده وجود ندارد.</strong>
                <span>با انتشار اولین محصول، دسته آن به‌صورت خودکار همین‌جا نمایش داده می‌شود.</span>
              </div>
            </div>
          )}
        </section>

        {mostActiveCategories.length > 0 ? (
          <section className={styles.popularSection} aria-labelledby="active-categories-title">
            <div className={styles.sectionRow}>
              <div>
                <div className={styles.sectionTitleLine}>
                  <TrendIcon />
                  <h2 id="active-categories-title">دسته‌های پرمحصول</h2>
                </div>
                <p>دسته‌هایی که در حال حاضر محصول‌های منتشرشده بیشتری دارند.</p>
              </div>
              <Link href="/products" className={styles.textLink}>
                مشاهده همه محصولات
                <ArrowIcon />
              </Link>
            </div>

            <div className={styles.popularGrid}>
              {mostActiveCategories.map((category) => (
                <Link
                  href={categoryHref(category.name)}
                  key={category.name}
                  className={`${styles.popularCard} ${styles[`popularCard_${category.accent}`]}`}
                >
                  <div className={styles.popularCopy}>
                    <h3>{category.name}</h3>
                    <p>{category.description}</p>
                    <span>
                      <PackageIcon /> {category.count.toLocaleString("fa-IR")} محصول
                    </span>
                  </div>
                  <div className={styles.popularImageWrap}>
                    <Image src={category.image} alt="" width={720} height={720} sizes="180px" />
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
                <h2 id="latest-title">محصولات تازه در دسته‌ها</h2>
              </div>
              <p>آخرین محصول‌هایی که در رواج منتشر شده‌اند.</p>
            </div>
            <Link href="/products" className={styles.textLink}>
              مشاهده همه محصولات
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
                        alt=""
                        width={84}
                        height={84}
                        sizes="56px"
                      />
                    </div>
                  </div>
                  <h3>{product.name}</h3>
                  <p>{product.tagline || product.description}</p>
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
            <div className={styles.emptyProducts}>
              <PackageIcon />
              <div>
                <strong>محصول تازه‌ای برای نمایش نیست.</strong>
                <span>با انتشار محصولات جدید، این بخش به‌صورت خودکار پر می‌شود.</span>
              </div>
            </div>
          )}
        </section>
      </main>
      <RavajFooter />
    </>
  );
}
