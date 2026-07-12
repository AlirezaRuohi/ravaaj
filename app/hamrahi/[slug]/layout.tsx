import type { ReactNode } from "react";
import type { Metadata } from "next";
import { dbGetHamrahiBySlug } from "@/lib/data/campaigns";
import { serializeJsonLd } from "@/lib/seo/json-ld";

// تایتل/متاِ مخصوصِ هر همراهی (نامِ خودِ کمپین). قالبِ «%s | رواج» از hamrahi/layout اضافه می‌شود.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = await dbGetHamrahiBySlug(slug).catch(() => null);
  if (!item) return { title: "همراهی پیدا نشد" };
  const desc = (item.description || item.subtitle || `همراهی با «${item.title}» در رواج.`).slice(0, 160);
  return {
    title: item.title,
    description: desc,
    alternates: { canonical: `/hamrahi/${item.slug}` },
    openGraph: { title: `${item.title} | رواج`, description: desc, type: "article", url: `/hamrahi/${item.slug}`, images: item.image ? [{ url: item.image, alt: item.title }] : undefined },
    twitter: { card: "summary_large_image", title: item.title, description: desc, images: item.image ? [item.image] : undefined },
  };
}

export default async function HamrahiDetailLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await dbGetHamrahiBySlug(slug).catch(() => null);
  const schema = item ? {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: item.title,
    description: item.description,
    image: item.image || undefined,
    url: `${process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir"}/hamrahi/${item.slug}`,
    dateCreated: item.createdAt,
    creator: { "@type": item.verified ? "Organization" : "Person", name: item.maker },
    funding: { "@type": "MonetaryGrant", amount: item.goal, currency: "IRT" },
  } : null;
  return <>{schema ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} /> : null}{children}</>;
}
