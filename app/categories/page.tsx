import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { dbCountProducts, dbListProducts, type ProductSummary } from "@/lib/data/products";
import { productCategories } from "@/lib/product-categories";
import styles from "./categories.module.css";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "دسته‌بندی محصولات | رواج",
  description:
    "محصول‌های رواج را بر اساس موضوع پیدا کن؛ از هوش مصنوعی و SaaS تا طراحی، ابزار توسعه، مالی و آموزش.",
};

const CATEGORY_DISPLAY: Record<
  string,
  { title: string; description: string; accent: "violet" | "amber" | "mint" }
> = {
  ai: {
    title: "ابزارهای هوش مصنوعی",
    description: "ابزارهای هوشمند برای کار و زندگی",
    accent: "violet",
  },
  web: {
    title: "وب‌اپ‌ها",
    description: "اپلیکیشن‌های تحت وب و کاربردی",
    accent: "violet",
  },
  development: {
    title: "ابزارهای توسعه",
    description: "ابزارهای برنامه‌نویسی و توسعه",
    accent: "violet",
  },
  marketing: {
    title: "فروش و مارکتینگ",
    description: "ابزارهای بازاریابی و رشد کسب‌وکار",
    accent: "amber",
  },
  design: {
    title: "طراحی و خلاقیت",
    description: "ابزارهای طراحی و تولید محتوا",
    accent: "violet",
  },
  productivity: {
    title: "بهره‌وری",
    description: "ابزارهایی برای کار هوشمندانه‌تر",
    accent: "mint",
  },
  finance: {
    title: "فین‌تک",
    description: "ابزارهای مالی و پرداخت",
    accent: "violet",
  },
  education: {
    title: "آموزش و یادگیری",
    description: "ابزار یادگیری و ارتقای مهارت",
    accent: "violet",
  },
};

const POPULAR_CATEGORY_SLUGS = ["productivity", "ai", "marketing"] as const;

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

function SparkleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2l1.6 5.2L19 9l-5.4 1.8L12 16l-1.6-5.2L5 9l5.4-1.8L12 2Z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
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

async function getCategoryCounts() {
  const counts = await Promise.all(
    productCategories.map((category) =>
      dbCountProducts({ category: category.title }).catch(() => 0),
    ),
  );

  return new Map(productCategories.map((category, index) => [category.slug, counts[index] ?? 0]));
}

async function getNewestProducts(): Promise<ProductSummary[]> {
  try {
    return await dbListProducts({ page: 1, pageSize: 4, sort: "newest" });
  } catch (error) {
    console.error("[categories:page] newest products failed", error);
    return [];
  }
}

function categoryDisplay(slug: string, fallbackTitle: string, fallbackDescription: string) {
  return (
    CATEGORY_DISPLAY[slug] ?? {
      title: fallbackTitle,
      description: fallbackDescription,
      accent: "violet" as const,
    }
  );
}

export default async function CategoriesPage() {
  const [counts, newestProducts] = await Promise.all([getCategoryCounts(), getNewestProducts()]);

  const popularCategories = POPULAR_CATEGORY_SLUGS.map((slug) =>
    productCategories.find((category) => category.slug === slug),
  ).filter((category): category is (typeof productCategories)[number] => Boolean(category));

  return (
    <>
      <RavajHeader />
      <main dir="rtl" className={styles.page}>
        <section className={styles.hero}>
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
            <div className={`${styles.heroSatellite} ${styles.heroSatelliteAi}`}>
              <Image src="/images/categories/ai.png" alt="" width={720} height={720} priority sizes="160px" />
            </div>
            <div className={`${styles.heroSatellite} ${styles.heroSatelliteWeb}`}>
              <Image src="/images/categories/websites.png" alt="" width={720} height={720} priority sizes="160px" />
            </div>
            <div className={`${styles.heroSatellite} ${styles.heroSatelliteTools}`}>
              <Image src="/images/categories/tools.png" alt="" width={720} height={720} priority sizes="160px" />
            </div>
            <div className={`${styles.heroSatellite} ${styles.heroSatelliteLearning}`}>
              <Image src="/images/categories/articles.png" alt="" width={720} height={720} priority sizes="160px" />
            </div>
            <span className={`${styles.heroOrb} ${styles.heroOrbOne}`} />
            <span className={`${styles.heroOrb} ${styles.heroOrbTwo}`} />
            <span className={`${styles.heroOrb} ${styles.heroOrbThree}`} />
          </div>

          <div className={styles.heroCopy}>
            <div className={styles.heroBadge}>
              <GridIcon />
              <span>دسته‌بندی‌ها</span>
            </div>
            <h1>هاب دسته‌بندی‌های رواج</h1>
            <p>
              محصولات را بر اساس دسته‌بندی‌ها مرور کنید و ابزارهای مرتبط با نیازتان را
              سریع‌تر و آسان‌تر پیدا کنید.
            </p>

            <div className={styles.heroBenefits}>
              <div className={styles.benefitCard}>
                <HeartIcon />
                <div>
                  <strong>انتخاب مطمئن</strong>
                  <span>با نظر دیگران</span>
                </div>
              </div>
              <div className={styles.benefitCard}>
                <TargetIcon />
                <div>
                  <strong>کشف آسان‌تر</strong>
                  <span>پیدا کردن بهتر</span>
                </div>
              </div>
              <div className={styles.benefitCard}>
                <SparkleIcon />
                <div>
                  <strong>دسته‌بندی منظم</strong>
                  <span>دسترسی سریع‌تر</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.categoriesSection} aria-labelledby="categories-title">
          <div className={styles.sectionHeadingCompact}>
            <div>
              <span className={styles.sectionLabel}>دسته موردنظرت را انتخاب کن</span>
              <h2 id="categories-title">دسته‌بندی‌های رواج</h2>
            </div>
          </div>

          <div className={styles.categoryGrid}>
            {productCategories.map((category) => {
              const count = counts.get(category.slug) ?? 0;
              const display = categoryDisplay(category.slug, category.title, category.description);

              return (
                <Link
                  key={category.slug}
                  href={`/products?category=${category.slug}`}
                  className={styles.categoryCard}
                  aria-label={`مشاهده محصولات دسته ${display.title}`}
                >
                  <div className={styles.categoryMedia}>
                    <Image
                      src={category.image}
                      alt=""
                      width={720}
                      height={720}
                      sizes="(max-width: 640px) 44vw, (max-width: 1024px) 22vw, 220px"
                    />
                  </div>
                  <div className={styles.categoryContent}>
                    <h3>{display.title}</h3>
                    <p>{display.description}</p>
                    <div className={styles.categoryMeta}>
                      <span className={styles.productCount}>
                        <span className={styles.cubeMark}>◇</span>
                        {count.toLocaleString("fa-IR")} محصول
                      </span>
                      <span className={styles.categoryArrow} aria-hidden="true">
                        <ArrowIcon />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className={styles.filterPills} aria-label="میانبرهای محصولات">
            <Link href="/products" className={`${styles.filterPill} ${styles.filterPillActive}`}>
              <GridIcon /> همه
            </Link>
            <Link href="/products?sort=popular" className={styles.filterPill}>
              <HeartIcon /> محبوب
            </Link>
            <Link href="/products?sort=newest" className={styles.filterPill}>
              <SparkleIcon /> تازه
            </Link>
            <Link href="/products?sort=support" className={styles.filterPill}>
              <TrendIcon /> در حال رشد
            </Link>
            <Link href="/products" className={styles.filterPill}>
              <span className={styles.peopleGlyph}>◌◌</span> برای تیم‌ها
            </Link>
            <Link href="/products" className={styles.filterPill}>
              <span className={styles.personGlyph}>♙</span> برای سازنده‌ها
            </Link>
          </div>
        </section>

        <section className={styles.popularSection} aria-labelledby="popular-title">
          <div className={styles.sectionRow}>
            <div>
              <div className={styles.sectionTitleLine}>
                <span className={styles.fireGlyph}>🔥</span>
                <h2 id="popular-title">دسته‌های پرطرفدار</h2>
              </div>
              <p>دسته‌هایی که این روزها بیشتر دیده و دنبال می‌شوند.</p>
            </div>
            <Link href="/products" className={styles.textLink}>
              مشاهده همه دسته‌ها
              <ArrowIcon />
            </Link>
          </div>

          <div className={styles.popularGrid}>
            {popularCategories.map((category) => {
              const display = categoryDisplay(category.slug, category.title, category.description);
              const count = counts.get(category.slug) ?? 0;
              return (
                <Link
                  href={`/products?category=${category.slug}`}
                  key={category.slug}
                  className={`${styles.popularCard} ${styles[`popularCard_${display.accent}`]}`}
                >
                  <div className={styles.popularCopy}>
                    <h3>{display.title}</h3>
                    <p>{display.description}</p>
                    <span>
                      <TrendIcon /> {count.toLocaleString("fa-IR")} محصول
                    </span>
                  </div>
                  <div className={styles.popularImageWrap}>
                    <Image src={category.image} alt="" width={720} height={720} sizes="180px" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section className={styles.latestSection} aria-labelledby="latest-title">
          <div className={styles.sectionRow}>
            <div>
              <div className={styles.sectionTitleLine}>
                <ClockIcon />
                <h2 id="latest-title">محصولات تازه در دسته‌ها</h2>
              </div>
              <p>آخرین محصولاتی که به دسته‌های مختلف رواج اضافه شده‌اند.</p>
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
                        src={product.icon || product.cover || "/images/categories/apps.png"}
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
              <SparkleIcon />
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
