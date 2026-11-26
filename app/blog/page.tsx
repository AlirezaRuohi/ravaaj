import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, BookOpenText, Rocket } from "lucide-react";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { listPublishedBlogArticles } from "@/lib/blog/article-store";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getPublicSiteUrl } from "@/lib/site-url";
import BlogExplorer, { type BlogArticleCard } from "./BlogExplorer";
import { blogCategories } from "./articles";
import styles from "./blog.module.css";

const SITE_URL = getPublicSiteUrl();
const HERO_IMAGE = "/images/blog/rawag-blog-hero.webp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "مجله رواج | لانچ محصول، MVP، جذب کاربر و رشد محصول",
  description:
    "راهنماهای رواج درباره لانچ محصول، ساخت و اعتبارسنجی MVP، معرفی محصول، جذب کاربران اولیه، بازخورد واقعی، تناسب محصول با بازار و رشد.",
  keywords: ["لانچ محصول", "MVP", "اعتبارسنجی ایده", "معرفی محصول", "کاربران اولیه", "جذب کاربر", "بازخورد واقعی", "رشد محصول", "تناسب محصول با بازار"],
  alternates: { canonical: `${SITE_URL}/blog`, types: { "application/rss+xml": `${SITE_URL}/blog/feed.xml` } },
  openGraph: {
    title: "مجله رواج | لانچ، MVP، کاربران اولیه و رشد محصول",
    description:
      "راهنماهای کاربردی برای اعتبارسنجی ایده، ساخت MVP، معرفی و لانچ محصول، گرفتن بازخورد و جذب کاربران اولیه.",
    url: "/blog",
    type: "website",
    siteName: "رواج",
    locale: "fa_IR",
    images: [{ url: HERO_IMAGE, alt: "مجله رواج" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "مجله رواج | لانچ و رشد محصول",
    description: "راهنماهای عملی برای MVP، لانچ محصول، بازخورد، کاربران اولیه و رشد.",
    images: [HERO_IMAGE],
  },
  robots: { index: true, follow: true },
};

export default async function BlogPage() {
  const articles = await listPublishedBlogArticles();
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_URL}/blog#webpage`,
    name: "مجله رواج",
    url: `${SITE_URL}/blog`,
    inLanguage: "fa-IR",
    description: "مقاله‌ها و راهنماهای کاربردی رواج درباره اعتبارسنجی ایده، MVP، لانچ و معرفی محصول، کاربران اولیه، بازخورد و رشد محصول.",
    isPartOf: { "@id": `${SITE_URL}#website` },
    about: { "@id": `${SITE_URL}#organization` },
    publisher: { "@id": `${SITE_URL}#organization` },
    hasPart: articles.map((article) => ({
      "@type": "Article",
      headline: article.title,
      url: `${SITE_URL}/blog/${encodeURIComponent(article.slug)}`,
    })),
  };

  const articleCards: BlogArticleCard[] = articles.map((article) => ({
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    category: article.category,
    categoryKey: article.categoryKey,
    readTime: article.readTime,
    publishedAt: article.publishedAt,
    coverImage: article.coverImage,
  }));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <RavajHeader />
      <main dir="rtl" lang="fa" className={styles.page}>
        <section dir="ltr" className={styles.hero} aria-labelledby="blog-hero-title">
          <div dir="rtl" className={styles.heroCopy}>
            <div className={styles.heroBadge}>
              <BookOpenText className="h-4 w-4" aria-hidden="true" />
              <span>مجله رواج</span>
            </div>

            <h1 id="blog-hero-title">از اعتبارسنجی ایده تا لانچ و رشد محصول</h1>

            <p className={styles.heroLead}>
              راهنماهای عملی برای سازنده‌ها؛ از کشف مسئله و ساخت MVP تا معرفی و لانچ محصول، گرفتن بازخورد واقعی، جذب کاربران اولیه و پیدا کردن مسیر رشد.
            </p>

            <div className={styles.heroActions}>
              <Link href="#articles" className={styles.primaryAction}>
                دیدن مقاله‌ها
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/launch" className={styles.secondaryAction}>
                راهنمای لانچ و رشد
                <Rocket className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className={styles.heroVisual}>
            <Image
              src={HERO_IMAGE}
              alt="تصویر هیرو مجله رواج"
              width={1600}
              height={1000}
              priority
              sizes="(max-width: 960px) 88vw, 46vw"
            />
          </div>
        </section>

        <BlogExplorer articles={articleCards} categories={blogCategories} />
      </main>
      <RavajFooter />
    </>
  );
}
