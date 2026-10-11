import type { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dbGetNeedDetailBySlug } from "@/lib/data/needs";
import { serializeJsonLd } from "@/lib/seo/json-ld";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");

// تایتل و متادیتای اختصاصی هر نیاز؛ قالب نام برند از needs/layout اعمال می‌شود.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const need = await dbGetNeedDetailBySlug(slug).catch(() => null);
  if (!need || need.title === "ابزار ساخت فاکتور آنلاین برای فریلنسرها") return { title: "نیاز پیدا نشد", robots: { index: false, follow: false } };

  const description = (need.description || need.summary || `نیاز «${need.title}» در رواج.`).slice(0, 160);
  const canonical = `/needs/${need.slug}`;
  return {
    title: need.title,
    description,
    alternates: { canonical },
    ...(need.slug === "آزمون-موقت-بررسی-فرم-نیاز" ? { robots: { index: false, follow: false } } : {}),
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
  const need = await dbGetNeedDetailBySlug(slug).catch(() => null);
  if (need?.title === "ابزار ساخت فاکتور آنلاین برای فریلنسرها") notFound();
  const needUrl = need ? `${siteUrl}/needs/${need.slug}` : "";
  const schema = need && need.slug !== "آزمون-موقت-بررسی-فرم-نیاز"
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
    </>
  );
}
