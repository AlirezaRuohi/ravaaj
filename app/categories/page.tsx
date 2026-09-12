import type { Metadata } from "next";
import Image from "next/image";
import CategoryExplorer from "./CategoryExplorer";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import styles from "./categories.module.css";
import polish from "./categories-polish.module.css";

export const metadata: Metadata = {
  title: "دسته‌بندی و کشف | رواج",
  description: "محصول‌ها، نیازها و فرصت‌های همراهی رواج را بر اساس موضوع در یک مسیر واحد کشف کن.",
};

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

export default function CategoriesPage() {
  return (
    <>
      <RavajHeader />
      <main
        dir="rtl"
        className={`${styles.page} ${polish.polishedPage}`}
        style={{ direction: "rtl", textAlign: "right" }}
      >
        <section
          dir="ltr"
          className={`${styles.hero} ${polish.heroEntrance}`}
          aria-labelledby="categories-hero-title"
        >
          <div dir="rtl" className={`${styles.heroCopy} ${polish.heroCopy}`}>
            <div className={styles.heroBadge}>
              <GridIcon />
              <span>دسته‌بندی‌های رواج</span>
            </div>

            <h1 id="categories-hero-title">محصول، نیاز یا همراهی را بر اساس موضوع پیدا کن</h1>

            <p className={polish.heroLead}>
              نوع محتوا و موضوع را انتخاب کن تا نتیجه‌های مرتبط را مستقیم در همین صفحه ببینی.
            </p>
          </div>

          <div className={`${styles.heroVisual} ${polish.heroVisual}`}>
            <Image
              src="/images/banner/categories-hero.webp"
              alt="کشف محصولات، نیازها و همراهی‌ها در رواج"
              width={1234}
              height={1017}
              priority
              sizes="(max-width: 820px) 92vw, 42vw"
            />
          </div>
        </section>

        <CategoryExplorer />
      </main>
      <RavajFooter />
    </>
  );
}
