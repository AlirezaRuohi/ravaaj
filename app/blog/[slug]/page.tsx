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
  listRelatedPublicBlogCards,
} from "@/lib/blog/article-store";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getArticleSeoDescription, normalizeArticleSeoTitle } from "@/lib/seo/article-metadata";
import { blogCategoryHubSlug } from "@/lib/seo/product-category-hubs";
import { getQualifiedProductCategoryHub } from "@/lib/seo/product-category-data";
import { getPublicSiteUrl } from "@/lib/site-url";
import { legacyPublicArticleReplacement } from "@/lib/seo/blog-links";
import { getEditorialSupplement } from "@/lib/seo/blog-editorial-supplements";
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
  const rawSeoTitle = article.source === "legacy"
    ? LEGACY_SEO_TITLES[article.slug] || article.seoTitle || article.title
    : article.seoTitle || article.title;
  const seoTitle = normalizeArticleSeoTitle(rawSeoTitle) || article.title;
  const seoDescription = getArticleSeoDescription(article.slug, article.seoDescription, article.excerpt);

  return {
    title: { absolute: `${seoTitle} | مجله رواج` },
    description: seoDescription,
    keywords: article.seoKeywords,
    alternates: { canonical: articleUrl },
    openGraph: {
      title: seoTitle,
      description: seoDescription,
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
      description: seoDescription,
      images: [imagePath],
    },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large", "max-video-preview": -1 } },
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
    const replacement = legacyPublicArticleReplacement(slug);
    if (replacement && await getPublicBlogArticleBySlug(replacement)) permanentRedirect(`/blog/${encodeURIComponent(replacement)}`);
    notFound();
  }

  const imagePath = getBlogArticleCoverPath(article);
  const imageUrl = absoluteUrl(imagePath);
  const seoDescription = getArticleSeoDescription(article.slug, article.seoDescription, article.excerpt);
  const articleUrl = `${SITE_URL}/blog/${encodeURIComponent(article.slug)}`;
  const publishedLabel = new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Tehran",
  }).format(new Date(article.publishedAt));

  const associatedHubSlug = blogCategoryHubSlug(article.categoryKey);
  const [relatedArticles, qualifiedHub] = await Promise.all([
    listRelatedPublicBlogCards(article.slug, article.categoryKey).catch(() => []),
    associatedHubSlug ? getQualifiedProductCategoryHub(associatedHubSlug).catch(() => null) : Promise.resolve(null),
  ]);
  const verifiedProductExamples = VERIFIED_PRODUCT_EXAMPLES[article.slug as keyof typeof VERIFIED_PRODUCT_EXAMPLES] ?? null;
  const supplement = getEditorialSupplement(article.slug);

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${articleUrl}#article`,
        url: articleUrl,
        headline: article.title,
        description: seoDescription,
        image: [imageUrl],
        datePublished: article.publishedAt,
        dateModified: article.updatedAt,
        inLanguage: "fa-IR",
        mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
        isPartOf: { "@id": `${SITE_URL}#website` },
        articleSection: article.category,
        keywords: article.seoKeywords.join(", "),
        author: { "@type": "Organization", "@id": `${SITE_URL}#organization`, name: "رواج", url: SITE_URL },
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
              <span aria-hidden="true">·</span>
              <Link href="/about" className="underline underline-offset-4">ناشر: رواج</Link>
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
            {supplement ? <section aria-labelledby="article-direct-answer">
              <h2 id="article-direct-answer">{supplement.question}</h2>
              <p>{supplement.answer}</p>
              {supplement.steps ? <ol>{supplement.steps.map(step => <li key={step}>{step}</li>)}</ol> : null}
              {supplement.sources ? <p>برای مطالعه بیشتر: {supplement.sources.map((source, index) => <span key={source.url}>{index > 0 ? "؛ " : ""}<a href={source.url} rel="noopener noreferrer" target="_blank">{source.title}</a></span>)}</p> : null}
              <p><Link href={supplement.related.href}>{supplement.related.label}</Link></p>
            </section> : null}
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

          {article.slug === "get-first-100-users" ? (
            <aside dir="rtl" aria-labelledby="first-users-cta-title" className="my-10 overflow-hidden rounded-2xl border-2 border-[#202020] bg-[#fbf5e8] p-5 text-[#202020] shadow-[5px_5px_0_#202020] sm:p-8">
              <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:gap-8 sm:text-right">
                <svg aria-hidden="true" viewBox="0 0 180 130" fill="none" className="h-auto w-40 shrink-0 sm:w-44">
                  <path d="M90 65 23 23M90 65 23 105M90 65 157 23M90 65 157 105" stroke="#202020" strokeWidth="2" strokeDasharray="5 4"/>
                  {[ [23,23],[23,105],[157,23],[157,105] ].map(([x,y],i) => (
                    <g key={i}>
                      <circle cx={x+3} cy={y+3} r="15" fill="#202020"/>
                      <circle cx={x} cy={y} r="15" fill={i%2===0?"#f7ce65":"#caddae"} stroke="#202020" strokeWidth="2"/>
                      <circle cx={x} cy={y-4} r="4" fill="#202020"/>
                      <path d={`M ${x-7} ${y+7} Q ${x} ${y-4} ${x+7} ${y+7} Z`} fill="#202020"/>
                    </g>
                  ))}
                  <rect x="60" y="38" width="65" height="64" rx="8" fill="#202020"/>
                  <rect x="55" y="33" width="65" height="64" rx="8" fill="#caddae" stroke="#202020" strokeWidth="2.5"/>
                  <path d="m66 82 13-16 10 7 18-24m-11 0h11v11" stroke="#202020" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-bold text-[#46563b]">از ساختن تا دیده‌شدن</span>
                  <h2 id="first-users-cta-title" className="mt-2 text-xl font-black leading-relaxed sm:text-2xl">محصولت را ساخته‌ای. حالا وقت دیده‌شدن است.</h2>
                  <p className="mt-3 text-sm leading-8 text-[#404940]">محصول دیجیتال خودت را در رواج معرفی کن و فرصتی برای دیده‌شدن و دریافت بازخورد از کاربران ایجاد کن.</p>
                  <Link href="/me?view=product-submit" className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border-2 border-[#202020] bg-[#caddae] px-5 py-3 text-sm font-black text-[#202020] shadow-[3px_3px_0_#202020] transition hover:bg-[#d8e8be] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#202020] sm:w-auto">
                    محصولم را معرفی می‌کنم
                    <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                  </Link>
                  <p className="mt-4 text-xs leading-6 text-[#565656]">رواج؛ مرجع معرفی و کشف محصولات دیجیتال ایران</p>
                </div>
              </div>
            </aside>
          ) : null}

          {article.slug === "ai-era-product-success" ? (
            <aside dir="rtl" aria-labelledby="ai-era-product-success-cta-title" className="my-10 overflow-hidden rounded-2xl border-2 border-[#202020] bg-[#fbf5e8] text-[#202020] shadow-[5px_5px_0_#202020]">
              <div className="grid items-center gap-6 p-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:p-8">
                <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-[2rem] border-2 border-[#202020] bg-[#caddae] shadow-[4px_4px_0_#202020]">
                  <svg aria-hidden="true" viewBox="0 0 160 140" fill="none" className="h-28 w-28">
                    <rect x="15" y="24" width="88" height="76" rx="10" fill="#fbf5e8" stroke="#202020" strokeWidth="3"/>
                    <path d="M29 78 48 58l14 12 23-29m-11 0h11v11" stroke="#202020" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
                    <circle cx="119" cy="35" r="17" fill="#f7ce65" stroke="#202020" strokeWidth="3"/>
                    <path d="M119 26v18m-7-9h14" stroke="#202020" strokeWidth="3" strokeLinecap="round"/>
                    <circle cx="121" cy="93" r="19" fill="#f7ce65" stroke="#202020" strokeWidth="3"/>
                    <path d="M111 93h20m-10-10v20" stroke="#202020" strokeWidth="3" strokeLinecap="round"/>
                    <path d="M104 59h15m-7-7 7 7-7 7" stroke="#202020" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M34 111h64" stroke="#202020" strokeWidth="3" strokeLinecap="round"/>
                  </svg>
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-bold text-[#46563b]">از ساختن تا دیده‌شدن</span>
                  <h2 id="ai-era-product-success-cta-title" className="mt-2 text-xl font-black leading-relaxed sm:text-2xl">محصولت را فقط نساز؛ کاری کن دیده شود.</h2>
                  <p className="mt-3 text-sm leading-8 text-[#404940]">هوش مصنوعی می‌تواند ساخت محصول را سریع‌تر کند؛ اما برای رسیدن به مخاطب مناسب، باید آن را درست معرفی کنی. محصول دیجیتالت را در رواج ثبت کن تا در کنار دیگر محصولات ایرانی قابل کشف باشد.</p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link href="/me?view=product-submit" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border-2 border-[#202020] bg-[#caddae] px-5 py-3 text-sm font-black text-[#202020] shadow-[3px_3px_0_#202020] transition hover:bg-[#d8e8be] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#202020]">
                      محصولم را معرفی می‌کنم
                      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                    </Link>
                    <Link href="/products" className="inline-flex min-h-12 items-center justify-center rounded-lg border-2 border-[#202020] bg-white px-5 py-3 text-sm font-black text-[#202020] transition hover:bg-[#f2f2ed] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#202020]">
                      محصولات دیجیتال را کشف می‌کنم
                    </Link>
                  </div>
                  <p className="mt-4 text-xs leading-6 text-[#565656]">رواج؛ مرجع معرفی و کشف محصولات دیجیتال ایران</p>
                </div>
              </div>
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
