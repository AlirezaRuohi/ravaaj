import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { serializeJsonLd } from "@/lib/seo/json-ld";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const PRODUCTS_PATH = "/products";
const OG_IMAGE = "/images/og/products.png";

const pageTitle = "محصول‌های تازه را کشف کن | رواج";
const pageDescription =
  "در صفحه محصولات رواج، محصول‌های ایرانی تازه، کاربردی و در مسیر دیده‌شدن را کشف کن؛ از ابزارهای دیجیتال و اپلیکیشن‌ها تا محصول‌های فیزیکی و مستقل.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "رواج",
  title: {
    default: pageTitle,
    template: "%s | رواج",
  },
  description: pageDescription,
  keywords: [
    "رواج",
    "محصولات رواج",
    "محصول‌های تازه",
    "محصول ایرانی",
    "کشف محصول",
    "معرفی محصول ایرانی",
    "محصولات ایرانی تازه",
    "ابزار دیجیتال ایرانی",
    "اپلیکیشن ایرانی",
    "محصول فیزیکی ایرانی",
  ],
  alternates: {
    canonical: PRODUCTS_PATH,
    languages: {
      "fa-IR": PRODUCTS_PATH,
    },
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: PRODUCTS_PATH,
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "محصول‌های تازه در رواج",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
    images: [OG_IMAGE],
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
  formatDetection: {
    telephone: false,
    address: false,
    email: false,
  },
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
      "@type": "WebPage",
      "@id": `${SITE_URL}${PRODUCTS_PATH}#webpage`,
      url: `${SITE_URL}${PRODUCTS_PATH}`,
      name: pageTitle,
      description: pageDescription,
      inLanguage: "fa-IR",
      isPartOf: {
        "@type": "WebSite",
        "@id": `${SITE_URL}#website`,
        name: "رواج",
        url: SITE_URL,
      },
    },
    {
      "@type": "CollectionPage",
      "@id": `${SITE_URL}${PRODUCTS_PATH}#collection`,
      url: `${SITE_URL}${PRODUCTS_PATH}`,
      name: "محصولات رواج",
      description: pageDescription,
      inLanguage: "fa-IR",
      about: "کشف و معرفی محصول‌های تازه ایرانی",
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${SITE_URL}${PRODUCTS_PATH}#breadcrumb`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "رواج",
          item: SITE_URL,
        },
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

export default function ProductsLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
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
      <div className="relative isolate ">{children}</div>
      <RavajFooter />
    </section>
  );
}
