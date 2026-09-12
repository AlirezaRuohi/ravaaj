import type { Metadata } from "next";
import Image from "next/image";
import CategoryExplorer from "./CategoryExplorer";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import styles from "./categories.module.css";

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
      <main dir="rtl" className={styles.page} style={{ direction: "rtl", textAlign: "right" }}>
        <section dir="ltr" className={styles.hero} aria-labelledby="categories-hero-title">
          <div dir="rtl" className={styles.heroCopy}>
            <div className={styles.heroBadge}>
              <GridIcon />
              <span>کشف موضوعی رواج</span>
            </div>
            <h1 id="categories-hero-title">از یک موضوع شروع کن؛ محصول، نیاز یا همراهی را همان‌جا پیدا کن</h1>
            <p>
              در رواج لازم نیست بین چند صفحه بگردی. نوع محتوا را انتخاب کن، موضوع را بزن و نتیجه‌های مرتبط را داخل همان باکس ببین؛ سریع، روشن و بدون رفت‌وبرگشت.
            </p>

            <div dir="rtl" className={styles.heroBenefits}>
              <div className={styles.benefitCard}>
                <LayersIcon />
                <div>
                  <strong>سه مسیر، یک تجربه</strong>
                  <span>محصول‌ها، نیازها و همراهی‌ها با یک منطق مشترک در دسترس‌اند</span>
                </div>
              </div>
              <div className={styles.benefitCard}>
                <TargetIcon />
                <div>
                  <strong>موضوع‌محور، نه پراکنده</strong>
                  <span>موضوع را مشخص کن و فقط نتیجه‌هایی را ببین که واقعاً مرتبط‌اند</span>
                </div>
              </div>
              <div className={styles.benefitCard}>
                <BoltIcon />
                <div>
                  <strong>سبک و سریع</strong>
                  <span>اطلاعات فقط هنگام انتخاب دسته بارگذاری می‌شود، نه همه‌چیز از ابتدا</span>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.heroVisual}>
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
