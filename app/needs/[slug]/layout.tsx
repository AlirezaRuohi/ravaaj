import type { ReactNode } from "react";
import type { Metadata } from "next";
import PublicEntityContributors from "@/components/public-profiles/PublicEntityContributors";
import { dbGetNeedDetailBySlug } from "@/lib/data/needs";
import { prisma } from "@/lib/db/prisma";
import { getPublicEntityContributors } from "@/lib/public-profiles/entity-contributors";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { decodeSlug } from "@/lib/slugify";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");

// تایتل و متادیتای اختصاصی هر نیاز؛ قالب نام برند از needs/layout اعمال می‌شود.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const need = await dbGetNeedDetailBySlug(slug).catch(() => null);
  if (!need) return { title: "نیاز پیدا نشد", robots: { index: false, follow: false } };

  const description = (need.description || need.summary || `نیاز «${need.title}» در رواج.`).slice(0, 160);
  const canonical = `/needs/${need.slug}`;
  return {
    title: need.title,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${need.title} | رواج`,
      description,
      type: "article",
      url: canonical,
      images: need.cover ? [{ url: need.cover, alt: `تصویر نیاز ${need.title}` }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${need.title} | رواج`,
      description,
      images: need.cover ? [need.cover] : undefined,
    },
  };
}

export default async function NeedDetailLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const decodedSlug = decodeSlug(slug);
  const [need, contributorData, kindRow] = await Promise.all([
    dbGetNeedDetailBySlug(slug).catch(() => null),
    getPublicEntityContributors("need", slug).catch(() => null),
    prisma.need.findUnique({ where: { slug: decodedSlug }, select: { contentKind: true } }).catch(() => null),
  ]);
  const entityLabel = kindRow?.contentKind === "idea" ? "ایده" : "نیاز";
  const needUrl = need ? `${siteUrl}/needs/${need.slug}` : "";
  const attributedContributors = contributorData?.mode === "entity"
    ? contributorData.contributors
    : [];
  const schema = need
    ? {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CreativeWork",
            "@id": `${needUrl}#need`,
            name: need.title,
            description: need.description || need.summary,
            image: need.cover || undefined,
            url: needUrl,
            creator: need.author ? { "@type": "Person", name: need.author } : undefined,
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
            about: need.category,
            additionalProperty: [
              { "@type": "PropertyValue", name: "وضعیت راه‌حل", value: need.tag },
            ],
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "رواج", item: siteUrl },
              { "@type": "ListItem", position: 2, name: "نیازها", item: `${siteUrl}/needs` },
              { "@type": "ListItem", position: 3, name: need.title, item: needUrl },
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
        <PublicEntityContributors data={contributorData} entityLabel={entityLabel} />
      ) : null}
    </>
  );
}
