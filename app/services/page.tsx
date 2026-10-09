import type { Metadata } from "next";
import RavajHeader from "@/components/layout/PublicHeader";
import RavajFooter from "@/components/layout/Footer";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import ServicesClient from "./ServicesClient";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const TITLE = "خدمات رواج | طراحی سایت، سئو، برندینگ و خدمات کسب‌وکار";
const DESCRIPTION = "خدمات رواج برای استارتاپ‌ها و کسب‌وکارها؛ از طراحی سایت و توسعه نرم‌افزار تا سئو، برندینگ و خدمات حقوقی. خدمت مورد نیازت را پیدا کن و بدون الزام به ثبت محصول، درخواستت را برای بررسی بفرست.";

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
