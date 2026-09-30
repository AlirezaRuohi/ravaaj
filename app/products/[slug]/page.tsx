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
import { getPublicProductGrowthTools } from "@/lib/revenue/growth-tools";

export const dynamic = "force-dynamic";

type ProductPageParams = {
  slug: string;
};

type ProductPageProps = {
  params: ProductPageParams | Promise<ProductPageParams>;
};

export async function generateMetadata({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await dbGetProductBySlug(slug);

  if (!product) {
    // قالبِ سکشن «| رواج» را اضافه می‌کند؛ پس اینجا فقط بخشِ مخصوصِ صفحه را می‌دهیم.
    return { title: "محصول پیدا نشد" };
  }

  const desc = product.tagline || product.description?.slice(0, 160) || `«${product.name}» در رواج`;
  return {
    title: product.name,
    description: desc,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: `${product.name} | رواج`,
      description: desc,
      type: "website",
      images: product.gallery?.[0]?.src ? [{ url: product.gallery[0].src }] : undefined,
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


  const [counts, state, growthTools] = await Promise.all([
    getEntityCounts("product", slug),
    userId ? getEntityState(userId, "product", slug) : Promise.resolve(undefined),
    getPublicProductGrowthTools(slug),
  ]);

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
  const productUrl = `${siteUrl}/products/${encodeURIComponent(product.slug)}`;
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
        mainEntity: { "@id": `${productUrl}#product` },
      },
      {
        "@type": "Thing",
        "@id": `${productUrl}#product`,
        additionalType: "https://schema.org/Product",
        name: product.name,
        description: product.description || product.tagline,
        url: productUrl,
        identifier: product.slug,
        image: product.gallery.map((image) => image.src).filter(Boolean),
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
    </>
  );
}
