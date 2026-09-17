import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import RavajHeader from "@/components/layout/PublicHeader";
import RavajFooter from "@/components/layout/Footer";
import { serializeJsonLd } from "@/lib/seo/json-ld";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const RANKING_PATH = "/ranking";

const pageTitle = "رتبه‌بندی محصولات رواج | برترین‌ها و محصولات در حال رشد";
const pageDescription =
  "رتبه‌بندی زنده محصولات رواج بر اساس رأی، حمایت، گفت‌وگو و تعامل واقعی کاربران؛ برترین محصولات و محصول‌های در حال رشد را کشف کنید.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "رواج",
  title: pageTitle,
  description: pageDescription,
  keywords: [
    "رواج",
    "رتبه بندی رواج",
    "برترین محصولات",
    "محصولات ایرانی",
    "کشف محصول",
    "محصولات در حال رشد",
  ],
  alternates: { canonical: RANKING_PATH },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: RANKING_PATH,
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    images: [
      {
        url: "/images/og/products.png",
        width: 1200,
        height: 630,
        alt: "رتبه‌بندی محصولات رواج",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
    images: ["/images/og/products.png"],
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
      "@id": `${SITE_URL}${RANKING_PATH}#webpage`,
      url: `${SITE_URL}${RANKING_PATH}`,
      name: pageTitle,
      description: pageDescription,
      inLanguage: "fa-IR",
      isPartOf: {
        "@type": "WebSite",
        "@id": `${SITE_URL}#website`,
        name: "رواج",
        url: SITE_URL,
      },
      about: "رتبه‌بندی محصولات بر اساس تعامل کاربران رواج",
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${SITE_URL}${RANKING_PATH}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
        {
          "@type": "ListItem",
          position: 2,
          name: "رتبه‌بندی",
          item: `${SITE_URL}${RANKING_PATH}`,
        },
      ],
    },
  ],
};

export default function RankingLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <section dir="rtl" className="min-h-screen bg-[#FBFAFF] text-[#111827] antialiased">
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
