import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PublicHeader from "@/components/layout/PublicHeader";
import Footer from "@/components/layout/Footer";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import ServiceDetailClient from "./ServiceDetailClient";
import { detailIds, serviceDetails } from "./service-data";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
type ServiceParams = { params: Promise<{ service: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return detailIds.map((service) => ({ service }));
}
export async function generateMetadata({ params }: ServiceParams): Promise<Metadata> {
  const { service } = await params;
  const item = serviceDetails[service];
  if (!item) return { title: "خدمت پیدا نشد | رواج", robots: { index: false } };
  const description = `${item.lead}. ${item.intro}`;
  return {
    title: `${item.title} | خدمات رواج`,
    description,
    alternates: { canonical: `/services/${item.id}` },
    openGraph: {
      title: `${item.title} | رواج`,
      description,
      url: `/services/${item.id}`,
      type: "website",
      siteName: "رواج",
      locale: "fa_IR",
      images: [{ url: item.image, alt: item.title }],
    },
    robots: { index: false, follow: false },
  };
}
export default async function ServiceDetailPage({ params }: ServiceParams) {
  const { service } = await params;
  const item = serviceDetails[service];
  if (!item) notFound();
  const url = `${SITE_URL}/services/${item.id}`;
  const schema = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${url}#service`,
    name: item.title,
    description: item.intro,
    serviceType: item.title,
    url,
    provider: { "@id": `${SITE_URL}#organization` },
    areaServed: { "@type": "Country", name: "Iran" },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: item.title,
      itemListElement: item.offers.map((offer) => ({ "@type": "OfferCatalog", name: offer.title })),
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
      <PublicHeader />
      <ServiceDetailClient service={item} />
      <Footer showCta={false} />
    </>
  );
}
