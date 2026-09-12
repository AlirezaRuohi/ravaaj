import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { dbCountProducts } from "@/lib/data/products";
import { productCategories } from "@/lib/product-categories";
import styles from "./categories.module.css";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "دسته‌بندی محصولات | رواج",
  description:
    "محصول‌های رواج را بر اساس موضوع پیدا کن؛ از هوش مصنوعی و SaaS تا طراحی، ابزار توسعه، مالی و آموزش.",
};

async function getCategoryCounts() {
  const counts = await Promise.all(
    productCategories.map((category) =>
      dbCountProducts({ category: category.title }).catch(() => 0),
    ),
  );

  return new Map(productCategories.map((category, index) => [category.slug, counts[index] ?? 0]));
}

export default async function CategoriesPage() {
  const counts = await getCategoryCounts();

  return (
    <main dir="rtl" className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroCopy}>
          <span className={styles.kicker}>از اینجا شروع کن</span>
          <h1>محصولات را بر اساس چیزی که می‌خواهی پیدا کن</h1>
          <p>
            هر دسته را باز کن، پروژه‌ها و محصول‌های تازه را ببین و چیزی را پیدا کن
            که واقعاً به کارت می‌آید.
          </p>
        </div>

        <div className={styles.heroArt} aria-hidden="true">
          <div className={`${styles.heroTile} ${styles.heroTileSide}`}>
            <Image
              src="/images/categories/websites.png"
              alt=""
              width={720}
              height={720}
              priority
              sizes="(max-width: 768px) 32vw, 280px"
            />
          </div>
          <div className={`${styles.heroTile} ${styles.heroTileMain}`}>
            <Image
              src="/images/categories/ai.png"
              alt=""
              width={720}
              height={720}
              priority
              sizes="(max-width: 768px) 48vw, 390px"
            />
          </div>
          <div className={`${styles.heroTile} ${styles.heroTileSide} ${styles.heroTileLeft}`}>
            <Image
              src="/images/categories/tools.png"
              alt=""
              width={720}
              height={720}
              priority
              sizes="(max-width: 768px) 32vw, 280px"
            />
          </div>
        </div>
      </section>

      <section className={styles.categories} aria-labelledby="categories-title">
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.eyebrow}>مسیر کوتاه‌تر برای کشف</span>
            <h2 id="categories-title">دسته‌بندی‌ها</h2>
          </div>
          <Link href="/products" className={styles.allProductsLink}>
            همه محصولات
            <ArrowLeft aria-hidden="true" />
          </Link>
        </div>

        <div className={styles.grid}>
          {productCategories.map((category) => {
            const count = counts.get(category.slug) ?? 0;

            return (
              <Link
                key={category.slug}
                href={`/products?category=${category.slug}`}
                className={styles.card}
                aria-label={`مشاهده محصولات دسته ${category.title}`}
              >
                <div className={styles.cardMedia}>
                  <Image
                    src={category.image}
                    alt=""
                    width={720}
                    height={720}
                    sizes="(max-width: 640px) 88vw, (max-width: 1024px) 42vw, 24vw"
                  />
                </div>

                <div className={styles.cardBody}>
                  <div className={styles.cardTitleRow}>
                    <h3>{category.title}</h3>
                    <span className={styles.arrow} aria-hidden="true">
                      <ArrowLeft />
                    </span>
                  </div>
                  <p>{category.description}</p>
                  <span className={styles.count}>
                    {count.toLocaleString("fa-IR")} محصول
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className={styles.cta}>
        <div>
          <span>دسته موردنظرت رو پیدا نکردی؟</span>
          <h2>همه محصول‌های رواج هنوز یک‌جا در دسترس‌اند.</h2>
          <p>از فهرست کامل محصولات بگرد و با جستجو و فیلتر، نتیجه دقیق‌تر بگیر.</p>
        </div>
        <Link href="/products" className={styles.ctaButton}>
          مشاهده همه محصولات
          <ArrowLeft aria-hidden="true" />
        </Link>
      </section>
    </main>
  );
}
