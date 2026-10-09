import type { Metadata } from "next";
import RavajHeader from "@/components/layout/PublicHeader";
import RavajFooter from "@/components/layout/Footer";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import ServicesClient from "./ServicesClient";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const TITLE = "خدمات رواج | طراحی سایت، سئو، برندینگ و خدمات کسب‌وکار";
const DESCRIPTION = "برای توسعه محصول، سئو، طراحی، امور حقوقی و رشد کسب‌وکار به خدمات تخصصی نیاز داری؟ در رواج خدمت مورد نظرت را پیدا کن و درخواستت را ثبت کن.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/services" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/services",
    siteName: "رواج",
    type: "website",
    locale: "fa_IR",
    images: [{
      url: "/images/services/services-hero.webp",
      alt: "خدمات تخصصی رواج",
    }],
  },
  robots: { index: true, follow: true },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "@id": `${SITE_URL}/services#webpage`,
  url: `${SITE_URL}/services`,
  name: TITLE,
  description: DESCRIPTION,
  inLanguage: "fa-IR",
  isPartOf: { "@id": `${SITE_URL}#website` },
  about: { "@id": `${SITE_URL}#organization` },
};

export default function ServicesPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <RavajHeader />
      <ServicesClient />
      <RavajFooter showCta={false} />
    </>
  );
}
