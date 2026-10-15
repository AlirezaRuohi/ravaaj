import RavajProductDetailPage from "@/components/products/RavajProductDetailPage";
import { dbGetProductBySlug } from "@/lib/data/products";
import { getEntityCounts, getEntityState } from "@/lib/data/interactions";
import { getSessionUserId } from "@/lib/auth/session";
import { decodeSlug } from "@/lib/slugify";
import { notFound, permanentRedirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import ProductViewTracker from "@/components/analytics/ProductViewTracker";
import ProductGrowthToolsPublic from "@/components/products/ProductGrowthToolsPublic";
import PlusV2FeedbackPanel from "@/components/revenue/PlusV2FeedbackPanel";
import PlusV2EarlyChatPanel from "@/components/revenue/PlusV2EarlyChatPanel";
import PlusV2GrowthConsentPanel from "@/components/revenue/PlusV2GrowthConsentPanel";
import { getPublicProductGrowthTools } from "@/lib/revenue/growth-tools";
import { isIndexableDigitalProduct } from "@/lib/seo/digital-products";

export const dynamic = "force-dynamic";

type ProductPageParams = {
  slug: string;
};

type ProductPageProps = {
  params: ProductPageParams | Promise<ProductPageParams>;
};

export async function generateMetadata({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await dbGetProductBySlug(decodeSlug(slug));

  if (!product) {
    // قالبِ سکشن «| رواج» را اضافه می‌کند؛ پس اینجا فقط بخشِ مخصوصِ صفحه را می‌دهیم.
    return { title: "محصول پیدا نشد", robots: { index: false, follow: false } };
  }

  const desc = product.tagline || product.description?.slice(0, 160) || `«${product.name}» در رواج`;
  const canonical = `/products/${product.slug}`;
  const title = `${product.name} | معرفی و بررسی محصول در رواج`;
  const socialImage = product.gallery?.[0]?.src || product.icon || undefined;
  const indexable = isIndexableDigitalProduct(product);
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
    alternates: { canonical: `/products/${product.slug}` },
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
  const ownerWorkspaceId = process.env.RAWAG_PLUS_V2_GROWTH_ENABLED === "true" && userId
    ? (await prisma.product.findFirst({ where: { slug, status: "published" }, select: { ownerWorkspaceId: true } }))?.ownerWorkspaceId ?? null
    : null;

  if (!product) {
    const existing = await prisma.product.findUnique({ where: { slug }, select: { status: true } });
    if (existing?.status === "removed") {
      permanentRedirect(`/removed/products/${encodeURIComponent(slug)}`);
    }
    notFound();
  }


  const [counts, state, growthTools] = await Promise.all([
    getEntityCounts("product", slug),
    userId ? getEntityState(userId, "product", slug) : Promise.resolve(undefined),
    getPublicProductGrowthTools(slug),
  ]);

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
  const productUrl = `${siteUrl}/products/${encodeURIComponent(product.slug)}`;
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
        description: product.description || product.tagline,
        inLanguage: "fa-IR",
        isPartOf: { "@id": `${siteUrl}#website` },
        publisher: { "@id": `${siteUrl}#organization` },
        mainEntity: { "@id": `${productUrl}#product` },
        breadcrumb: { "@id": `${productUrl}#breadcrumb` },
      },
      {
        "@type": "Product",
        "@id": `${productUrl}#product`,
        name: product.name,
        description: product.description || product.tagline,
        url: productUrl,
        identifier: product.slug,
        image: productImages.length ? productImages : undefined,
        category: product.category || product.kind || undefined,
        mainEntityOfPage: { "@id": `${productUrl}#webpage` },
        disambiguatingDescription:
          [product.category, product.kind].filter(Boolean).join(" — ") || undefined,
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${productUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "رواج", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "محصولات", item: `${siteUrl}/products` },
          { "@type": "ListItem", position: 3, name: product.name, item: productUrl },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      <ProductViewTracker productSlug={product.slug} />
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
      <PlusV2FeedbackPanel targetType="product" targetId={product.slug} />
      <PlusV2EarlyChatPanel slug={product.slug} />
      {process.env.RAWAG_PLUS_V2_GROWTH_ENABLED === "true" && userId && ownerWorkspaceId ?
        <PlusV2GrowthConsentPanel workspaceId={ownerWorkspaceId} /> : null}
    </>
  );
}
