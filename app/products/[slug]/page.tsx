import { Suspense } from "react";
import { RouteLoading } from "@/components/navigation/RouteLoading";
import RavajProductDetailPage from "@/components/products/RavajProductDetailPage";
import { dbGetProductBySlug, dbGetPublicProductMetadata, getProductDetailInteractionCounts } from "@/lib/data/products";
import { getEntityState } from "@/lib/data/interactions";
import { getSessionUserId } from "@/lib/auth/session";
import { decodeSlug } from "@/lib/slugify";
import { notFound, permanentRedirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import ProductViewTracker from "@/components/analytics/ProductViewTracker";
import { productAnalyticsIngestionEnabled } from "@/lib/product-analytics/flags";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";
import ProductGrowthToolsPublic from "@/components/products/ProductGrowthToolsPublic";
import { getPublicProductGrowthTools } from "@/lib/revenue/growth-tools";
import { publicProductIndexingDecision } from "@/lib/seo/product-content-quality";
import { getPublicSiteUrl } from "@/lib/site-url";
import { getCanonicalProductUrl } from "@/lib/seo/product-url";
import { getQualifiedProductCategoryHub } from "@/lib/seo/product-category-data";
import { productCategoryHubForLabel } from "@/lib/seo/product-category-hubs";
import { listPublishedBlogArticlesByCategoryKeys } from "@/lib/blog/article-store";
import Link from "next/link";
import { getFeaturedProductSeo } from "@/lib/seo/featured-product-seo";
import { getProductMetadataOverride } from "@/lib/seo/product-metadata-overrides";
import { createBreadcrumbList, createDirectoryEntity } from "@/lib/seo/directory-structured-data";

export const dynamic = "force-dynamic";

type ProductPageParams = {
  slug: string;
};

type ProductPageProps = {
  params: ProductPageParams | Promise<ProductPageParams>;
};

export async function generateMetadata({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await dbGetPublicProductMetadata(decodeSlug(slug));

  if (!product) {
    // قالبِ سکشن «| رواج» را اضافه می‌کند؛ پس اینجا فقط بخشِ مخصوصِ صفحه را می‌دهیم.
    return { title: "محصول پیدا نشد", robots: { index: false, follow: false } };
  }

  const featuredSeo = getFeaturedProductSeo(product.slug, product.name);
  const metadataOverride = getProductMetadataOverride(product.slug);
  const tagline = product.tagline?.trim() ?? "";
  const longDescription = product.description?.trim() ?? "";
  const fallbackDescription = tagline.length >= 70 ? tagline : longDescription || tagline;
  const desc = featuredSeo?.description
    || metadataOverride?.description
    || fallbackDescription.slice(0, 160)
    || `«${product.name}» در رواج`;
  const canonical = getCanonicalProductUrl(product.slug);
  const title = featuredSeo?.title || `${product.name} | معرفی و بررسی محصول در رواج`;
  const socialImage = product.gallery?.[0]?.src || product.icon || undefined;
  const indexable = publicProductIndexingDecision(product).indexable;
  const keywords = Array.from(new Set([
    product.name,
    `${product.name} رواج`,
    product.category,
    product.kind,
    "معرفی محصول",
    "محصولات ایرانی",
    "محصولات دیجیتال ایرانی",
  ].filter((value): value is string => Boolean(value?.trim()))));

  return {
    title: { absolute: title },
    description: desc,
    keywords,
    category: product.category || product.kind || "محصول",
    alternates: { canonical: canonical },
    robots: {
      index: indexable,
      follow: true,
      googleBot: {
        index: indexable,
        follow: true,
        "max-image-preview": "large" as const,
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    openGraph: {
      title,
      description: desc,
      url: canonical,
      siteName: "رواج",
      locale: "fa_IR",
      type: "website",
      images: socialImage
        ? [{ url: socialImage, alt: `تصویر محصول ${product.name}` }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: socialImage ? [socialImage] : undefined,
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);

  // وضعیت تعامل کاربر را همین‌جا (سمت سرور) می‌خوانیم تا دکمه‌ها از همان اولین رندر درست باشند
  // و دیگر بعد از رفرش با تأخیر تغییر نکنند.
  const userId = await getSessionUserId();
  const product = await dbGetProductBySlug(slug, userId ?? undefined);

  if (!product) {
    const existing = await prisma.product.findUnique({ where: { slug }, select: { status: true } });
    if (existing?.status === "removed") {
      permanentRedirect(`/removed/products/${encodeURIComponent(slug)}`);
    }
    notFound();
  }

  return (
    <Suspense fallback={<RouteLoading kind="product-detail" label="در حال بارگذاری جزئیات محصول…" routeBoundary />}>
      <ProductPageContent slug={slug} userId={userId} product={product} />
    </Suspense>
  );
}

async function ProductPageContent({ slug, userId, product }: {
  slug: string;
  userId: string | null;
  product: NonNullable<Awaited<ReturnType<typeof dbGetProductBySlug>>>;
}) {
  const featuredSeo = getFeaturedProductSeo(product.slug, product.name);
  const seoDescription = featuredSeo?.description || getProductMetadataOverride(product.slug)?.description || product.description || product.tagline;

  const linkedHub = productCategoryHubForLabel(product.category);
  const [counts, state, growthTools, qualifiedHub, publicArticles] = await Promise.all([
    getProductDetailInteractionCounts(slug),
    userId ? getEntityState(userId, "product", slug) : Promise.resolve(undefined),
    getPublicProductGrowthTools(slug),
    linkedHub && publicProductIndexingDecision(product).indexable
      ? getQualifiedProductCategoryHub(linkedHub.slug)
      : Promise.resolve(null),
    linkedHub ? listPublishedBlogArticlesByCategoryKeys(linkedHub.blogKeys, 2) : Promise.resolve([]),
  ]);
  const relevantArticles = linkedHub
    ? publicArticles.filter((article) => linkedHub.blogKeys.some((key) => key === article.categoryKey)).slice(0, 2)
    : [];

  const siteUrl = getPublicSiteUrl();
  const productUrl = getCanonicalProductUrl(product.slug);
  const productImages = product.gallery.map((image) => image.src).filter(Boolean);
  if (!productImages.length && product.icon) productImages.push(product.icon);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ItemPage",
        "@id": `${productUrl}#webpage`,
        url: productUrl,
        name: product.name,
        description: seoDescription,
        inLanguage: "fa-IR",
        isPartOf: { "@id": `${siteUrl}#website` },
        publisher: { "@id": `${siteUrl}#organization` },
        mainEntity: { "@id": `${productUrl}#entity` },
        breadcrumb: { "@id": `${productUrl}#breadcrumb` },
      },
      createDirectoryEntity({
        name: product.name,
        description: seoDescription,
        url: productUrl,
        identifier: product.slug,
        images: productImages,
        category: product.category,
        kind: product.kind,
      }),
      createBreadcrumbList({
        id: `${productUrl}#breadcrumb`,
        name: `مسیر صفحه ${product.name}`,
        items: [
          { name: "رواج", url: siteUrl },
          { name: "محصولات", url: `${siteUrl}/products` },
          { name: product.name, url: productUrl },
        ],
      }),
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      {productAnalyticsIngestionEnabled() ? (
        <ProductViewTracker productSlug={product.slug} />
      ) : (
        <AnalyticsTracker eventType="PRODUCT_VIEW" entityType="product" entitySlug={product.slug} />
      )}
      <RavajProductDetailPage
        key={product.slug}
        product={product}
        initialInteraction={{ state, counts, loggedIn: Boolean(userId) }}
      />
      <ProductGrowthToolsPublic
        productSlug={product.slug}
        offers={growthTools.offers}
        feedbackForm={growthTools.feedbackForm}
      />
      {featuredSeo ? (
        <section dir="rtl" aria-labelledby="featured-product-seo-heading" className="mx-auto mb-6 max-w-6xl rounded-3xl border border-violet-100 bg-white p-5 sm:p-8">
          <h2 id="featured-product-seo-heading" className="text-xl font-black leading-9 text-slate-950">{featuredSeo.heading}</h2>
          <p className="mt-3 text-sm leading-8 text-slate-700">{featuredSeo.summary}</p>
          <h3 className="mt-5 text-base font-black text-slate-900">امکاناتی که در معرفی محصول آمده است</h3>
          <ul className="mt-2 list-disc space-y-1 pr-6 text-sm leading-8 text-slate-700">
            {featuredSeo.benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}
          </ul>
          <h3 className="mt-5 text-base font-black text-slate-900">پیش از انتخاب چه چیزی را بررسی کنیم؟</h3>
          <p className="mt-2 text-sm leading-8 text-slate-700">{featuredSeo.evaluation}</p>
          <nav aria-label="راهنمای انتخاب و کشف محصول" className="mt-5 flex flex-wrap gap-3 text-sm font-black text-violet-700">
            <Link className="rounded-xl bg-violet-50 px-4 py-3" href="/guide/discover-iranian-digital-tools#verified-product-examples">راهنمای انتخاب محصولات دیجیتال</Link>
            <Link className="rounded-xl bg-violet-50 px-4 py-3" href="/products">کشف محصولات دیگر در رواج</Link>
          </nav>
        </section>
      ) : null}
      {(qualifiedHub || relevantArticles.length) ? (
        <section dir="rtl" aria-label="مطالعه و کشف مرتبط با محصول" className="mx-auto mb-10 mt-6 max-w-6xl rounded-3xl border border-violet-100 bg-white p-5 sm:p-8">
          <h2 className="text-xl font-black text-slate-950">مسیرهای مرتبط برای شناخت بهتر این حوزه</h2>
          <p className="mt-2 text-sm leading-8 text-slate-600">برای بررسی گزینه‌های واقعی و آشنایی با نکته‌های ساخت و رشد محصول می‌توانید این مسیرها را دنبال کنید.</p>
          <div className="mt-5 flex flex-wrap gap-3 text-sm font-black text-violet-700">
            {qualifiedHub ? <Link className="rounded-xl bg-violet-50 px-4 py-3" href={qualifiedHub.hub.href}>محصولات {qualifiedHub.hub.title}</Link> : null}
            {relevantArticles.map((article) => (
              <Link className="rounded-xl bg-violet-50 px-4 py-3" key={article.slug} href={`/blog/${encodeURIComponent(article.slug)}`}>{article.title}</Link>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
