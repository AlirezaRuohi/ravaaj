import type { Metadata } from "next";

import { FaqPageClient } from "../../components/faq/faq-page-client";
import { faqItems } from "../../data/faq-data";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getPublicSiteUrl } from "@/lib/site-url";

const SITE_URL = getPublicSiteUrl();

const FAQ_PATH = "/faq";
const FAQ_URL = `${SITE_URL}${FAQ_PATH}`;
const OG_IMAGE_PATH = "/images/faq/faq-og.jpg";
const OG_IMAGE_URL = `${SITE_URL}${OG_IMAGE_PATH}`;

const PAGE_TITLE = "پرسش‌های متداول رواج | راهنمای کاربران و سازنده‌ها";
const PAGE_DESCRIPTION =
  "پاسخ شفاف به پرسش‌های متداول رواج درباره کشف و معرفی محصول، رونمایی‌ها، همراهی و هدیه، پرداخت، بازگشت وجه، امنیت و ثبت محصول.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    absolute: PAGE_TITLE,
  },
  description: PAGE_DESCRIPTION,
  applicationName: "رواج",
  creator: "رواج",
  publisher: "رواج",
  category: "راهنما و پشتیبانی",
  alternates: {
    canonical: FAQ_PATH,
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: FAQ_PATH,
    siteName: "رواج",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: [
      {
        url: OG_IMAGE_PATH,
        secureUrl: OG_IMAGE_URL,
        width: 1200,
        height: 630,
        alt: "راهنمای پرسش‌های متداول رواج",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: [
      {
        url: OG_IMAGE_PATH,
        alt: "راهنمای پرسش‌های متداول رواج",
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}#website`,
      url: `${SITE_URL}/`,
      name: "رواج",
      alternateName: ["Rawag", "Ravaaj"],
      inLanguage: "fa-IR",
      publisher: { "@id": `${SITE_URL}#organization` },
    },
    {
      "@type": "ImageObject",
      "@id": `${FAQ_URL}#primary-image`,
      url: OG_IMAGE_URL,
      contentUrl: OG_IMAGE_URL,
      width: 1200,
      height: 630,
      caption: "پرسش‌های متداول رواج",
      inLanguage: "fa-IR",
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${FAQ_URL}#breadcrumb`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "رواج",
          item: `${SITE_URL}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "پرسش‌های متداول",
          item: FAQ_URL,
        },
      ],
    },
    {
      "@type": "FAQPage",
      "@id": `${FAQ_URL}#webpage`,
      url: FAQ_URL,
      name: PAGE_TITLE,
      headline: "پرسش‌های متداول رواج",
      description: PAGE_DESCRIPTION,
      inLanguage: "fa-IR",
      isPartOf: {
        "@id": `${SITE_URL}#website`,
      },
      primaryImageOfPage: {
        "@id": `${FAQ_URL}#primary-image`,
      },
      breadcrumb: {
        "@id": `${FAQ_URL}#breadcrumb`,
      },
      mainEntity: faqItems.map((item) => ({
        "@type": "Question",
        "@id": `${FAQ_URL}#question-${item.id}`,
        url: `${FAQ_URL}#faq-${item.id}`,
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
          inLanguage: "fa-IR",
        },
      })),
    },
  ],
};

export default function FaqPage() {
  return (
    <>
      <link rel="preload" as="font" type="font/woff2" href="/font/Vazir-Bold.woff2" crossOrigin="anonymous" />
      <link rel="preload" as="font" type="font/woff2" href="/font/Vazir.woff2" crossOrigin="anonymous" />
      <script
        id="faq-structured-data"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(structuredData),
        }}
      />

      <FaqPageClient items={faqItems} />
    </>
  );
}
