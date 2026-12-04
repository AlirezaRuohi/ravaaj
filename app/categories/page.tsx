import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { listQualifiedProductCategoryHubs } from "@/lib/seo/product-category-data";
import CategoryExplorer from "./CategoryExplorer";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getPublicSiteUrl } from "@/lib/site-url";
import styles from "./categories.module.css";
import polish from "./categories-polish.module.css";
import finalStyles from "./categories-final.module.css";
import tabletStyles from "./categories-tablet.module.css";

const SITE_URL = getPublicSiteUrl();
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

export default async function CategoriesPage() {
  const qualifiedHubs = await listQualifiedProductCategoryHubs();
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

        {qualifiedHubs.length ? (
          <section aria-labelledby="indexable-category-hubs" className="mx-auto w-full max-w-6xl px-4 pb-12 pt-9">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-black text-violet-700">مسیرهای موضوعی</p>
                <h2 id="indexable-category-hubs" className="mt-1 text-xl font-black text-slate-950 sm:text-2xl">دسته‌های دارای محصول منتشرشده</h2>
                <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">موضوع‌هایی را ببین که دست‌کم چند محصول واقعی با معرفی عمومی دارند.</p>
              </div>
              <span className="w-fit rounded-full bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-800">{qualifiedHubs.length.toLocaleString("fa-IR")} دستهٔ فعال</span>
            </div>
            <div className="mt-6 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {qualifiedHubs.map(({ hub, products }) => (
                <Link
                  key={hub.slug}
                  href={hub.href}
                  aria-label={`مشاهده محصولات دسته ${hub.title}`}
                  className="group flex min-h-[220px] flex-col rounded-2xl border border-slate-200 bg-white p-5 text-right transition duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_12px_30px_rgba(76,29,149,0.07)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-bold text-violet-800">دستهٔ محصول</span>
                    <span className="text-xs font-semibold text-slate-500">{products.length.toLocaleString("fa-IR")} محصول</span>
                  </div>
                  <h3 className="mt-4 text-lg font-black leading-8 text-slate-950">{hub.title}</h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-7 text-slate-600">{hub.description}</p>
                  <span className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-sm font-bold text-violet-700">
                    <span>مشاهده محصولات این دسته</span>
                    <span aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-x-1">←</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
        <CategoryExplorer />
      </main>
      <RavajFooter />
    </>
  );
}
