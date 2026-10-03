import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import {
  PRODUCTS_FAQS,
  PRODUCTS_KEYWORDS,
  PRODUCTS_OG_IMAGE,
  PRODUCTS_PAGE_DESCRIPTION,
  PRODUCTS_PAGE_TITLE,
  PRODUCTS_PATH,
} from "./seo-data";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "رواج",
  title: PRODUCTS_PAGE_TITLE,
  description: PRODUCTS_PAGE_DESCRIPTION,
  keywords: [...PRODUCTS_KEYWORDS],
  alternates: { canonical: PRODUCTS_PATH },
  openGraph: {
    title: PRODUCTS_PAGE_TITLE,
    description: PRODUCTS_PAGE_DESCRIPTION,
    url: PRODUCTS_PATH,
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    images: [
      {
        url: PRODUCTS_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "کشف محصولات دیجیتال ایرانی و محصولات تازه در رواج",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: PRODUCTS_PAGE_TITLE,
    description: PRODUCTS_PAGE_DESCRIPTION,
    images: [PRODUCTS_OG_IMAGE],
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
  category: "products",
  creator: "رواج",
  publisher: "رواج",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#6D28D9",
  colorScheme: "light",
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": ["WebPage", "CollectionPage"],
      "@id": `${SITE_URL}${PRODUCTS_PATH}#webpage`,
      url: `${SITE_URL}${PRODUCTS_PATH}`,
      name: PRODUCTS_PAGE_TITLE,
      description: PRODUCTS_PAGE_DESCRIPTION,
      inLanguage: "fa-IR",
      isPartOf: {
        "@type": "WebSite",
        "@id": `${SITE_URL}#website`,
        name: "رواج",
        url: SITE_URL,
      },
      about: [
        { "@type": "Thing", name: "محصولات دیجیتال ایرانی" },
        { "@type": "Thing", name: "کشف محصولات دیجیتال" },
        { "@type": "Thing", name: "معرفی و لانچ محصول" },
        { "@type": "Thing", name: "رشد محصول و بازخورد کاربران" },
      ],
      keywords: PRODUCTS_KEYWORDS.join(", "),
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}${PRODUCTS_PATH}#faq`,
      inLanguage: "fa-IR",
      mainEntity: PRODUCTS_FAQS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${SITE_URL}${PRODUCTS_PATH}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
        {
          "@type": "ListItem",
          position: 2,
          name: "محصولات",
          item: `${SITE_URL}${PRODUCTS_PATH}`,
        },
      ],
    },
  ],
};

export default function ProductsLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <section
      dir="rtl"
      className="min-h-screen bg-[#FBFAFF] text-[#111827] antialiased"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <RavajHeader />
      <main className="relative isolate">{children}</main>
      <RavajFooter />
    </section>
  );
}
