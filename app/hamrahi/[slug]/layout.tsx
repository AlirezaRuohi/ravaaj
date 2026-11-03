import type { ReactNode } from "react";
import type { Metadata } from "next";
import { dbGetHamrahiBySlug } from "@/lib/data/campaigns";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { isTestCampaignSlug } from "@/lib/seo/indexing-policy";
import { getPublicSiteUrl } from "@/lib/site-url";

const siteUrl = getPublicSiteUrl();

// تایتل و متادیتای اختصاصی هر همراهی؛ قالب نام برند از hamrahi/layout اعمال می‌شود.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = await dbGetHamrahiBySlug(slug).catch(() => null);
  if (!item) return { title: { absolute: "رواج | همراهی پیدا نشد" }, robots: { index: false, follow: false } };

  const seoTitle = `رواج | ${item.title}`;
  const description = (item.description || item.subtitle || `همراهی با «${item.title}» در رواج.`).slice(0, 160);
  const canonical = `/hamrahi/${item.slug}`;
  return {
    title: { absolute: seoTitle },
    description,
    alternates: { canonical },
    robots: { index: !isTestCampaignSlug(item.slug), follow: true },
    openGraph: {
      title: seoTitle,
      description,
      type: "article",
      url: canonical,
      images: item.image ? [{ url: item.image, alt: `تصویر همراهی ${item.title}` }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description,
      images: item.image ? [item.image] : undefined,
    },
  };
}

export default async function HamrahiDetailLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await dbGetHamrahiBySlug(slug).catch(() => null);
  const itemUrl = item ? `${siteUrl}/hamrahi/${item.slug}` : "";
  const schema = item
    ? {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CreativeWork",
            "@id": `${itemUrl}#hamrahi`,
            name: item.title,
            description: item.description || item.subtitle,
            image: item.image || undefined,
            url: itemUrl,
            dateCreated: item.createdAt,
            creator: item.maker ? { "@type": "Person", name: item.maker } : undefined,
            additionalProperty: [
              { "@type": "PropertyValue", name: "مرحله همراهی", value: item.stage },
              { "@type": "PropertyValue", name: "وضعیت همراهی", value: item.lifecycleStatus },
            ],
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "رواج", item: siteUrl },
              { "@type": "ListItem", position: 2, name: "همراهی‌ها", item: `${siteUrl}/hamrahi` },
              { "@type": "ListItem", position: 3, name: item.title, item: itemUrl },
            ],
          },
        ],
      }
    : null;

  return (
    <>
      {schema ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} /> : null}
      {children}
    </>
  );
}
