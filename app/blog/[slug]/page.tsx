import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { notFound } from "next/navigation";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { blogArticles, getBlogArticle } from "../articles";
import styles from "../blog.module.css";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");

export function generateStaticParams() {
  return blogArticles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getBlogArticle(slug);

  if (!article) return {};

  return {
    title: `${article.title} | مجله رواج`,
    description: article.excerpt,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: {
      title: article.title,
      description: article.excerpt,
      url: `/blog/${article.slug}`,
      type: "article",
      siteName: "رواج",
      locale: "fa_IR",
    },
    twitter: {
      card: "summary",
      title: article.title,
      description: article.excerpt,
    },
    robots: { index: true, follow: true },
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getBlogArticle(slug);

  if (!article) notFound();

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.excerpt,
    inLanguage: "fa-IR",
    mainEntityOfPage: `${SITE_URL}/blog/${article.slug}`,
    author: {
      "@type": "Organization",
      name: "رواج",
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: "رواج",
      url: SITE_URL,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <RavajHeader />
      <main dir="rtl" lang="fa" className={`${styles.page} ${styles.articlePage}`}>
        <article className={styles.articleShell} data-category={article.categoryKey}>
          <Link href="/blog" className={styles.backLink}>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            برگشت به مجله
          </Link>

          <header className={styles.articleHeader}>
            <div className={styles.cardMeta}>
              <span className={styles.cardCategory}>{article.category}</span>
              <span>{article.readTime}</span>
            </div>
            <h1>{article.title}</h1>
            <p className={styles.articleIntro}>{article.excerpt}</p>
          </header>

          <div className={styles.articleImagePlaceholder} aria-hidden="true" />

          <div className={styles.articleBody}>
            {article.sections.map((section, index) => (
              <section key={`${article.slug}-${index}`} className={styles.articleSection}>
                {section.heading ? <h2>{section.heading}</h2> : null}
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </section>
            ))}
          </div>
        </article>
      </main>
      <RavajFooter />
    </>
  );
}
