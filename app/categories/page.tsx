import type { Metadata } from "next";
import Image from "next/image";
import CategoryExplorer from "./CategoryExplorer";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import styles from "./categories.module.css";
import polish from "./categories-polish.module.css";
import finalStyles from "./categories-final.module.css";
import tabletStyles from "./categories-tablet.module.css";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const PAGE_TITLE = "دسته‌بندی‌های رواج | کشف محصول، نیاز و همراهی بر اساس موضوع";
const PAGE_DESCRIPTION =
  "محصول‌ها، نیازهای واقعی و فرصت‌های همراهی رواج را بر اساس موضوع پیدا کنید و سریع‌تر به سازنده‌ها و راه‌حل‌های مرتبط برسید.";
const HERO_IMAGE = "/images/banner/categories-hero.webp";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/categories" },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/categories",
    type: "website",
    siteName: "رواج",
    locale: "fa_IR",
    images: [
      {
        url: HERO_IMAGE,
        width: 1234,
        height: 1017,
        alt: "دسته‌بندی‌های رواج برای کشف محصولات، نیازها و همراهی‌ها",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: [HERO_IMAGE],
  },
  robots: { index: true, follow: true },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": `${SITE_URL}/categories#webpage`,
      url: `${SITE_URL}/categories`,
      name: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      inLanguage: "fa-IR",
      isPartOf: { "@id": `${SITE_URL}#website` },
      about: { "@id": `${SITE_URL}#organization` },
      breadcrumb: { "@id": `${SITE_URL}/categories#breadcrumb` },
      mainEntity: {
        "@type": "ItemList",
        name: "مسیرهای دسته‌بندی‌شده رواج",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "محصولات", url: `${SITE_URL}/products` },
          { "@type": "ListItem", position: 2, name: "نیازها", url: `${SITE_URL}/needs` },
          { "@type": "ListItem", position: 3, name: "همراهی‌ها", url: `${SITE_URL}/hamrahi` },
        ],
      },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${SITE_URL}/categories#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "دسته‌بندی‌ها", item: `${SITE_URL}/categories` },
      ],
    },
  ],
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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <RavajHeader />
      <main
        dir="rtl"
        className={`${styles.page} ${polish.polishedPage} ${finalStyles.finalPage} ${tabletStyles.tabletPage}`}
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

            <h1 id="categories-hero-title">از موضوع شروع کن</h1>

            <p className={polish.heroLead}>
              محصول، نیاز یا همراهی موردنظرت را بر اساس موضوع پیدا کن؛ نوع محتوا را انتخاب کن و بدون گشتن بین بخش‌های مختلف، سریع‌تر به نتیجه‌ای که دنبالش هستی برس.
            </p>
          </div>

          <div className={`${styles.heroVisual} ${polish.heroVisual}`}>
            <Image
              src={HERO_IMAGE}
              alt="کشف محصولات، نیازها و همراهی‌ها در رواج"
              width={1234}
              height={1017}
              priority
              sizes="(max-width: 820px) 88vw, (max-width: 1100px) 44vw, 38vw"
            />
          </div>
        </section>

        <CategoryExplorer />
      </main>
      <RavajFooter />
    </>
  );
}
