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

function LayersIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m12 3 8 4-8 4-8-4 8-4Z" />
      <path d="m4 12 8 4 8-4" />
      <path d="m4 17 8 4 8-4" />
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

function BoltIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M13 2 5 13h6l-1 9 9-12h-6V2Z" />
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
              <span>کشف سریع در رواج</span>
            </div>

            <h1 id="categories-hero-title">
              <span className={polish.heroTitleAccent}>محصول، نیاز یا همراهی</span>
              <span className={polish.heroTitleLine}>را بر اساس موضوع پیدا کن</span>
            </h1>

            <p className={polish.heroLead}>
              نوع محتوا را انتخاب کن، یک موضوع را بزن و نتیجه‌های مرتبط را همان‌جا ببین.
            </p>

            <div dir="rtl" className={`${styles.heroBenefits} ${polish.heroBenefits}`}>
              <div className={`${styles.benefitCard} ${polish.benefitCard}`}>
                <LayersIcon />
                <div>
                  <strong>همه‌چیز یک‌جا</strong>
                  <span>محصول، نیاز و همراهی در یک مسیر</span>
                </div>
              </div>
              <div className={`${styles.benefitCard} ${polish.benefitCard}`}>
                <TargetIcon />
                <div>
                  <strong>دسته‌بندی روشن</strong>
                  <span>از موضوع به نتیجه برس، بدون پراکندگی</span>
                </div>
              </div>
              <div className={`${styles.benefitCard} ${polish.benefitCard}`}>
                <BoltIcon />
                <div>
                  <strong>بارگذاری هوشمند</strong>
                  <span>فقط داده‌ای که لازم داری دریافت می‌شود</span>
                </div>
              </div>
            </div>
          </div>

          <div className={`${styles.heroVisual} ${polish.heroVisual}`}>
            <Image
              src="/images/banner/categories-hero.webp"
              alt="کشف محصولات، نیازها و همراهی‌ها در رواج"
              width={1234}
              height={1017}
              priority
              sizes="(max-width: 820px) 92vw, 46vw"
            />
          </div>
        </section>

        <CategoryExplorer />
      </main>
      <RavajFooter />
    </>
  );
}
