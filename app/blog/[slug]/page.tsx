import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import {
  getBlogArticleCoverPath,
  getPublicBlogArticleBySlug,
  listPublishedBlogArticles,
} from "@/lib/blog/article-store";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { blogCategoryHubSlug } from "@/lib/seo/product-category-hubs";
import { getQualifiedProductCategoryHub } from "@/lib/seo/product-category-data";
import styles from "../blog.module.css";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.ravaaj.ir").replace(/\/$/, "");

const LEGACY_SEO_TITLES: Record<string, string> = {
  "get-useful-user-feedback": "چطور بازخورد مفید کاربران بگیریم؟",
  "introduce-your-product-clearly": "چطور محصول دیجیتال را شفاف معرفی کنیم؟",
  "pre-launch-product-checklist": "چک‌لیست پیش از انتشار محصول",
  "ship-consistently-with-a-small-team": "انتشار منظم محصول با تیم کوچک",
  "validate-problem-before-mvp": "اعتبارسنجی مسئله پیش از ساخت MVP",
};

export const dynamic = "force-dynamic";

function absoluteUrl(path: string) {
  return /^https?:\/\//i.test(path) ? path : `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublicBlogArticleBySlug(slug);

  if (!article) return {};

  const imagePath = getBlogArticleCoverPath(article);
  const seoTitle = article.source === "legacy"
    ? LEGACY_SEO_TITLES[article.slug] || article.seoTitle || article.title
    : article.seoTitle || article.title;

  return {
    title: `${seoTitle} | مجله رواج`,
    description: article.seoDescription || article.excerpt,
    keywords: article.seoKeywords,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: {
      title: seoTitle,
      description: article.seoDescription || article.excerpt,
      url: `/blog/${article.slug}`,
      type: "article",
      siteName: "رواج",
      locale: "fa_IR",
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [SITE_URL],
      images: [
        {
          url: imagePath,
          width: 1200,
          height: 630,
          alt: `کاور مقاله «${article.title}» در مجله رواج`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description: article.seoDescription || article.excerpt,
      images: [imagePath],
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
  const article = await getPublicBlogArticleBySlug(slug);

  if (!article) notFound();

  const imagePath = getBlogArticleCoverPath(article);
  const imageUrl = absoluteUrl(imagePath);
  const publishedLabel = new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Tehran",
  }).format(new Date(article.publishedAt));

  const allArticles = await listPublishedBlogArticles();
  const associatedHubSlug = blogCategoryHubSlug(article.categoryKey);
  const qualifiedHub = associatedHubSlug ? await getQualifiedProductCategoryHub(associatedHubSlug) : null;
  const relatedArticles = [
    ...allArticles.filter(
      (candidate) =>
        candidate.slug !== article.slug && candidate.categoryKey === article.categoryKey,
    ),
    ...allArticles.filter(
      (candidate) =>
        candidate.slug !== article.slug && candidate.categoryKey !== article.categoryKey,
    ),
  ].slice(0, 3);

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: article.title,
        description: article.seoDescription || article.excerpt,
        image: [imageUrl],
        datePublished: article.publishedAt,
        dateModified: article.updatedAt,
        inLanguage: "fa-IR",
        mainEntityOfPage: `${SITE_URL}/blog/${article.slug}`,
        articleSection: article.category,
        keywords: article.seoKeywords.join(", "),
        author: { "@id": `${SITE_URL}#organization` },
        publisher: { "@id": `${SITE_URL}#organization` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "خانه", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "مجله رواج", item: `${SITE_URL}/blog` },
          { "@type": "ListItem", position: 3, name: article.title, item: `${SITE_URL}/blog/${article.slug}` },
        ],
      },
    ],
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
          <nav aria-label="مسیر صفحه" className="mb-5 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-500">
            <Link href="/" className="transition hover:text-violet-700">خانه</Link>
            <span aria-hidden="true">/</span>
            <Link href="/blog" className="transition hover:text-violet-700">مجله رواج</Link>
            <span aria-hidden="true">/</span>
            <span className="max-w-full truncate text-slate-700" aria-current="page">{article.title}</span>
          </nav>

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
            <div className="mt-5 flex items-center gap-2 text-xs font-extrabold text-slate-500">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              <time dateTime={article.publishedAt}>انتشار: {publishedLabel}</time>
            </div>
          </header>

          <RuntimeImage
            src={imagePath}
            alt={`کاور مقاله «${article.title}»`}
            width={1200}
            height={630}
            className={styles.articleImagePlaceholder}
            fetchPriority="high"
          />

          <div className={styles.articleBody}>
            {article.sections.map((section, index) => (
              <section key={`${article.slug}-${index}`} className={styles.articleSection}>
                {section.heading ? <h2>{section.heading}</h2> : null}
                {section.paragraphs.map((paragraph, paragraphIndex) => (
                  <p key={`${article.slug}-${index}-${paragraphIndex}`}>{paragraph}</p>
                ))}
                {section.links.length ? (
                  <div className="mt-5 flex flex-wrap gap-2" aria-label="لینک‌های مرتبط با این بخش">
                    {section.links.map((link) => {
                      const external = /^https?:\/\//i.test(link.url);
                      return (
                        <Link
                          key={`${link.label}-${link.url}`}
                          href={link.url}
                          target={external ? "_blank" : undefined}
                          rel={external ? "noopener noreferrer" : undefined}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-violet-100 bg-violet-50/70 px-3 py-2 text-xs font-black text-violet-700 transition hover:border-violet-300 hover:bg-violet-100"
                        >
                          {link.label}
                          {external ? <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            ))}
          </div>

          {qualifiedHub ? (
            <aside className="mt-10 rounded-3xl border border-violet-100 bg-violet-50/50 p-5 sm:p-8" aria-labelledby="blog-related-products-title">
              <h2 id="blog-related-products-title" className="text-xl font-black text-slate-950">محصولات منتشرشده در حوزهٔ مرتبط</h2>
              <p className="mt-3 text-sm leading-8 text-slate-600">برای دیدن نمونه‌های معرفی‌شده در این موضوع می‌توانید محصولات زیر را بررسی کنید. ارتباط موضوعی، به معنی تأیید کیفیت محصول نیست.</p>
              <ul className="mt-5 grid gap-3 sm:grid-cols-3">
                {qualifiedHub.products.slice(0, 3).map((product) => (
                  <li key={product.slug}>
                    <Link href={`/products/${encodeURIComponent(product.slug)}`} className="block rounded-2xl border border-violet-100 bg-white p-4 text-sm font-black leading-7 text-violet-800 hover:border-violet-300">{product.title}</Link>
                  </li>
                ))}
              </ul>
              <Link href={qualifiedHub.hub.href} className="mt-5 inline-flex text-sm font-black text-violet-700 underline underline-offset-4">همهٔ محصولات {qualifiedHub.hub.title}</Link>
            </aside>
          ) : null}

          <aside className="mt-14 border-t border-[#ebe7f3] pt-9" aria-labelledby="related-articles-title">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="text-xs font-black text-violet-700">ادامه مطالعه</span>
                <h2 id="related-articles-title" className="mt-2 text-2xl font-black tracking-[-0.035em] text-slate-950">مقاله‌های مرتبط</h2>
              </div>
              <Link href="/blog" className="inline-flex items-center gap-2 text-xs font-black text-violet-700">
                همه مقاله‌ها
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {relatedArticles.map((related) => (
                <Link
                  key={related.slug}
                  href={`/blog/${related.slug}`}
                  className="rounded-2xl border border-violet-100 bg-white p-4 text-sm font-black leading-7 text-slate-800 shadow-[0_10px_28px_rgba(43,31,93,.04)] transition hover:-translate-y-0.5 hover:border-violet-300 hover:text-violet-700"
                >
                  {related.title}
                </Link>
              ))}
            </div>

            <nav aria-label="مسیرهای مرتبط در رواج" className="mt-6 flex flex-wrap gap-2 rounded-2xl border border-violet-100 bg-violet-50/60 p-4">
              <span className="ml-1 text-xs font-black text-slate-600">مسیرهای مرتبط:</span>
              <Link href="/products" className="text-xs font-black text-violet-700 underline-offset-4 hover:underline">کشف محصولات تازه</Link>
              <span aria-hidden="true" className="text-violet-300">•</span>
              <Link href="/needs" className="text-xs font-black text-violet-700 underline-offset-4 hover:underline">نیازهای واقعی کاربران</Link>
              <span aria-hidden="true" className="text-violet-300">•</span>
              <Link href="/weekly-discovery" className="text-xs font-black text-violet-700 underline-offset-4 hover:underline">جعبه کشف هفتگی</Link>
            </nav>
          </aside>
        </article>
      </main>
      <RavajFooter />
    </>
  );
}
