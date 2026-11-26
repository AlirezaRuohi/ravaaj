import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, ExternalLink } from "lucide-react";
import { notFound, permanentRedirect } from "next/navigation";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { ArticleRichContent } from "@/components/blog/ArticleRichContent";
import { ArticleComments } from "@/components/blog/ArticleComments";
import { ArticleReadingTracker } from "@/components/blog/ArticleReadingTracker";
import {
  getBlogArticleCoverPath,
  getBlogArticleRedirectBySlug,
  getPublicBlogArticleBySlug,
  listPublishedBlogArticles,
} from "@/lib/blog/article-store";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { blogCategoryHubSlug } from "@/lib/seo/product-category-hubs";
import { getQualifiedProductCategoryHub } from "@/lib/seo/product-category-data";
import { getPublicSiteUrl } from "@/lib/site-url";
import styles from "../blog.module.css";

const SITE_URL = getPublicSiteUrl();

const LEGACY_SEO_TITLES: Record<string, string> = {
  "get-useful-user-feedback": "چطور بازخورد مفید کاربران بگیریم؟",
  "introduce-your-product-clearly": "چطور محصول دیجیتال را شفاف معرفی کنیم؟",
  "pre-launch-product-checklist": "چک‌لیست پیش از انتشار محصول",
  "ship-consistently-with-a-small-team": "انتشار منظم محصول با تیم کوچک",
  "validate-problem-before-mvp": "اعتبارسنجی مسئله پیش از ساخت MVP",
};

const VERIFIED_PRODUCT_EXAMPLES = {
  "introduce-your-product-clearly": {
    heading: "دو مثال واقعی از معرفی شفاف محصول",
    note: "این مثال‌ها از اطلاعات عمومی محصولات منتشرشده در رواج انتخاب شده‌اند، نه ارزیابی مستقل کیفیت.",
    entries: [
      {
        name: "پیکسبان | Pixban",
        href: "/products/پیکسبان-pixban",
        text: "در معرفی پیکسبان، مسئله روشن است: پیش از انتشار تصویر یا اسکرین‌شات، اطلاعات حساس را پنهان کن. راه‌حل معرفی‌شده تشخیص متن و پوشاندن بخش‌های انتخابی با پردازش آفلاین روی دستگاه است.",
      },
      {
        name: "نمایشگاه مجازی ترنج | TPAN",
        href: "/products/toranj-virtual-exhibition",
        text: "ترنج به‌جای توصیف کلیِ یک پلتفرم، کاربرد مشخصی را نشان می‌دهد: ساخت تور و نمایشگاه مجازی برای معرفی بصری فضا و محصولات کسب‌وکار.",
      },
    ],
  },
  "validate-problem-before-mvp": {
    heading: "چطور مسئله یک محصول واقعی را به فرضیه آزمون‌پذیر تبدیل کنیم؟",
    note: "مثال زیر یک تمرین آموزشی بر اساس کاربرد اعلام‌شده محصول است؛ به معنای انجام مصاحبه یا اعتبارسنجی واقعی توسط سازنده نیست.",
    entries: [
      {
        name: "پیکسبان | Pixban",
        href: "/products/پیکسبان-pixban",
        text: "برای مسئله پنهان‌کردن داده حساس در تصویر، می‌توان از چند کاربر پرسید آخرین بار قبل از اشتراک‌گذاری اسکرین‌شات چه اطلاعاتی را پوشاندند، از چه روشی استفاده کردند و کجا خطا داشتند. سپس با یک تصویر نمونه، کیفیت و زمان انجام همان کار را سنجید.",
      },
    ],
  },
} as const;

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
  const articleUrl = `${SITE_URL}/blog/${encodeURIComponent(article.slug)}`;
  const seoTitle = article.source === "legacy"
    ? LEGACY_SEO_TITLES[article.slug] || article.seoTitle || article.title
    : article.seoTitle || article.title;

  return {
    title: `${seoTitle} | مجله رواج`,
    description: article.seoDescription || article.excerpt,
    keywords: article.seoKeywords,
    alternates: { canonical: articleUrl },
    openGraph: {
      title: seoTitle,
      description: article.seoDescription || article.excerpt,
      url: articleUrl,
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

  if (!article) {
    const newSlug = await getBlogArticleRedirectBySlug(slug);
    if (newSlug) permanentRedirect(`/blog/${encodeURIComponent(newSlug)}`);
    notFound();
  }

  const imagePath = getBlogArticleCoverPath(article);
  const imageUrl = absoluteUrl(imagePath);
  const articleUrl = `${SITE_URL}/blog/${encodeURIComponent(article.slug)}`;
  const publishedLabel = new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Tehran",
  }).format(new Date(article.publishedAt));

  const allArticles = await listPublishedBlogArticles();
  const associatedHubSlug = blogCategoryHubSlug(article.categoryKey);
  const qualifiedHub = associatedHubSlug ? await getQualifiedProductCategoryHub(associatedHubSlug) : null;
  const verifiedProductExamples = VERIFIED_PRODUCT_EXAMPLES[article.slug as keyof typeof VERIFIED_PRODUCT_EXAMPLES] ?? null;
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
        mainEntityOfPage: articleUrl,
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
          { "@type": "ListItem", position: 3, name: article.title, item: articleUrl },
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
      <ArticleReadingTracker articleId={article.id} />
      <main dir="rtl" lang="fa" className={`${styles.page} ${styles.articlePage}`}>
        <article className={styles.articleShell} data-category={article.categoryKey} data-article-reading-shell>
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

          <div className={styles.articleBody} data-article-reading-body>
            <ArticleRichContent document={article.richDocument} />
          </div>

          {verifiedProductExamples ? (
            <aside className="mt-10 rounded-3xl border border-violet-100 bg-violet-50/50 p-5 sm:p-8" aria-labelledby="blog-verified-product-examples-title">
              <h2 id="blog-verified-product-examples-title" className="text-xl font-black text-slate-950">
                {verifiedProductExamples.heading}
              </h2>
              <p className="mt-3 text-sm leading-8 text-slate-600">{verifiedProductExamples.note}</p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {verifiedProductExamples.entries.map((example) => (
                  <div key={example.href} className="rounded-2xl border border-violet-100 bg-white p-5">
                    <h3 className="text-sm font-black text-violet-800">
                      <Link href={example.href} className="underline underline-offset-4 hover:text-violet-600">{example.name}</Link>
                    </h3>
                    <p className="mt-3 text-sm font-medium leading-8 text-slate-700">{example.text}</p>
                  </div>
                ))}
              </div>
              <Link href="/guide/discover-iranian-digital-tools#verified-product-examples" className="mt-5 inline-flex text-sm font-black text-violet-700 underline underline-offset-4">
                مقایسه کاربرد، هزینه و نکات بررسی محصولات دیجیتال
              </Link>
            </aside>
          ) : null}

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

          <ArticleComments key={article.id} slug={article.slug} />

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
                  href={`/blog/${encodeURIComponent(related.slug)}`}
                  className="rounded-2xl border border-violet-100 bg-white p-4 text-sm font-black leading-7 text-slate-800 shadow-[0_10px_28px_rgba(43,31,93,.04)] transition hover:-translate-y-0.5 hover:border-violet-300 hover:text-violet-700"
                >
                  {related.title}
                  <span className={styles.relatedMeta}><time dateTime={related.publishedAt}>{new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Tehran" }).format(new Date(related.publishedAt))}</time><span>{related.readTime}</span></span>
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
