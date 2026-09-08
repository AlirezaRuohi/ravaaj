import type { ReactNode } from "react";
import type { Metadata } from "next";
import PublicEntityContributors from "@/components/public-profiles/PublicEntityContributors";
import { dbGetHamrahiBySlug } from "@/lib/data/campaigns";
import { getPublicEntityContributors } from "@/lib/public-profiles/entity-contributors";
import { serializeJsonLd } from "@/lib/seo/json-ld";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");

// تایتل و متادیتای اختصاصی هر همراهی؛ قالب نام برند از hamrahi/layout اعمال می‌شود.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = await dbGetHamrahiBySlug(slug).catch(() => null);
  if (!item) return { title: "همراهی پیدا نشد", robots: { index: false, follow: false } };

  const description = (item.description || item.subtitle || `همراهی با «${item.title}» در رواج.`).slice(0, 160);
  const canonical = `/hamrahi/${item.slug}`;
  return {
    title: item.title,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${item.title} | رواج`,
      description,
      type: "article",
      url: canonical,
      images: item.image ? [{ url: item.image, alt: `تصویر همراهی ${item.title}` }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${item.title} | رواج`,
      description,
      images: item.image ? [item.image] : undefined,
    },
  };
}

export default async function HamrahiDetailLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [item, contributorData] = await Promise.all([
    dbGetHamrahiBySlug(slug).catch(() => null),
    getPublicEntityContributors("campaign", slug).catch(() => null),
  ]);
  const itemUrl = item ? `${siteUrl}/hamrahi/${item.slug}` : "";
  const attributedContributors = contributorData?.mode === "entity"
    ? contributorData.contributors
    : [];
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
            contributor: attributedContributors.length
              ? attributedContributors.map((person) => ({
                  "@type": "Person",
                  name: person.displayName,
                  jobTitle: person.roleTitle,
                  url: person.destination?.kind === "internal"
                    ? `${siteUrl}${person.destination.href}`
                    : person.destination?.href,
                }))
              : undefined,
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
      {contributorData ? (
        <PublicEntityContributors data={contributorData} entityLabel="همراهی" />
      ) : null}
    </>
  );
}
