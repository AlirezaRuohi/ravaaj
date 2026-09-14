import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, BookOpenText, Rocket } from "lucide-react";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { blogArticles } from "./articles";
import styles from "./blog.module.css";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const HERO_IMAGE = "/images/blog/rawag-blog-hero.webp";

export const metadata: Metadata = {
  title: "مجله رواج | مقاله‌ها و راهنماهای ساخت محصول",
  description:
    "مقاله‌ها و راهنماهای کاربردی رواج درباره ساخت محصول، معرفی بهتر، گرفتن بازخورد و رشد.",
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "مجله رواج | برای ساختن، معرفی کردن و بهتر دیده‌شدن",
    description:
      "راهنماها و تجربه‌های کاربردی برای سازنده‌ها و تیم‌هایی که می‌خواهند محصول بهتری بسازند.",
    url: "/blog",
    type: "website",
    siteName: "رواج",
    locale: "fa_IR",
    images: [{ url: HERO_IMAGE, alt: "مجله رواج" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "مجله رواج",
    description: "راهنماها و تجربه‌های کاربردی برای ساخت و معرفی محصول.",
    images: [HERO_IMAGE],
  },
  robots: { index: true, follow: true },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "مجله رواج",
  url: `${SITE_URL}/blog`,
  inLanguage: "fa-IR",
  description: "مقاله‌ها و راهنماهای کاربردی رواج درباره ساخت و معرفی محصول.",
  hasPart: blogArticles.map((article) => ({
    "@type": "Article",
    headline: article.title,
    url: `${SITE_URL}/blog/${article.slug}`,
  })),
};

export default function BlogPage() {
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

            <h1 id="blog-hero-title">برای ساختن، معرفی کردن و بهتر دیده‌شدن</h1>

            <p className={styles.heroLead}>
              اینجا از چیزهایی می‌نویسیم که در مسیر ساخت و عرضه یک محصول واقعاً به کار می‌آیند؛ از پیدا کردن مسئله درست و ساخت نسخه اولیه تا معرفی محصول، گرفتن بازخورد و رشد کردن بدون سروصدای اضافه.
            </p>

            <div className={styles.heroActions}>
              <Link href="#latest" className={styles.primaryAction}>
                تازه‌ترین نوشته‌ها
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/products" className={styles.secondaryAction}>
                کشف محصولات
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

        <section id="latest" className={styles.articlesSection}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionEyebrow}>تازه‌ترین نوشته‌ها</span>
            <h2>چند راهنمای کوتاه و قابل استفاده</h2>
            <p>
              برای سازنده‌ها، تیم‌های کوچک و هر کسی که می‌خواهد ایده‌اش را به یک محصول واقعی تبدیل کند.
            </p>
          </div>

          <div className={styles.articleGrid}>
            {blogArticles.map((article) => (
              <Link key={article.slug} href={`/blog/${article.slug}`} className={styles.articleCard}>
                <div className={styles.cardMeta}>
                  <span className={styles.cardCategory}>{article.category}</span>
                  <span>{article.readTime}</span>
                </div>
                <h3>{article.title}</h3>
                <p>{article.excerpt}</p>
                <div className={styles.cardFooter}>
                  خواندن مقاله
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <RavajFooter />
    </>
  );
}
