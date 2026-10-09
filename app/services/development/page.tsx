import type { Metadata } from "next";
import PublicHeader from "@/components/layout/PublicHeader";
import Footer from "@/components/layout/Footer";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import DevelopmentDetailClient from "./DevelopmentDetailClient";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const title = "برنامه‌نویسی و توسعه محصول | خدمات رواج";
const description = "طراحی سایت و فروشگاه، توسعه اپلیکیشن، ساخت MVP، سامانه‌های اختصاصی و اتصال API برای استارتاپ‌ها و کسب‌وکارها؛ مسیر توسعه محصول را با رواج شروع کن.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/services/development" },
  openGraph: {
    title,
    description,
    url: "/services/development",
    siteName: "رواج",
    type: "website",
    locale: "fa_IR",
    images: [{ url: "/images/services/service-development.webp", alt: "برنامه‌نویسی و توسعه محصول در رواج" }],
  },
};

const schema = {
  "@context": "https://schema.org",
  "@type": "Service",
  "@id": `${SITE_URL}/services/development#service`,
  name: "برنامه‌نویسی و توسعه محصول",
  serviceType: "توسعه نرم‌افزار و محصول دیجیتال",
  description,
  url: `${SITE_URL}/services/development`,
  provider: { "@id": `${SITE_URL}#organization` },
  areaServed: { "@type": "Country", name: "Iran" },
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "خدمات برنامه‌نویسی",
    itemListElement: [
      "طراحی سایت و فروشگاه",
      "توسعه اپلیکیشن موبایل",
      "ساخت MVP",
      "سامانه و نرم‌افزار اختصاصی",
      "اتصال API و یکپارچه‌سازی",
      "بازطراحی و ارتقای محصول",
    ].map((name) => ({ "@type": "OfferCatalog", name })),
  },
};

export default function DevelopmentServicePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
      <PublicHeader />
      <DevelopmentDetailClient />
      <Footer showCta={false} />
    </>
  );
}
