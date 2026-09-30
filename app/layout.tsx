import type { Metadata, Viewport } from "next";
import "./globals.css";
import ReferralCapture from "@/components/ReferralCapture";
import GlobalTooltip from "@/components/GlobalTooltip";
import ScrollManager from "@/components/ScrollManager";
import SmoothScroll from "@/components/SmoothScroll";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import PwaRegistrar from "@/components/PwaRegistrar";
import { MediaUploadProgress } from "@/components/media/MediaUploadProgress";
import ProductAnalyticsRuntime from "@/components/analytics/ProductAnalyticsRuntime";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  verification: { google: "o0xhVmx5hQ0-SZGG_XdhAChRz880rMSRsCOYdFGZNCI" },
  applicationName: "رواج",
  title: "رواج | کشف محصول، ثبت نیاز و همراهی با سازنده‌ها",
  description: "رواج پلتفرمی برای کشف و معرفی محصولات، ثبت نیازهای واقعی و همراهی با سازنده‌هاست؛ جایی که نیاز، سازنده و محصول به هم نزدیک می‌شوند.",
  keywords: ["رواج", "rawag", "ravaj", "rawag.ir", "محصول", "معرفی محصول", "ثبت نیاز"],
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "رواج | کشف محصول، ثبت نیاز و همراهی با سازنده‌ها",
    description: "محصولات تازه را کشف کنید، نیازهای واقعی را ببینید و با سازنده‌ها همراه شوید.",
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    url: SITE_URL,
    images: [{ url: "/images/rawag-og.webp", width: 1200, height: 630, alt: "رواج؛ کشف محصول، ثبت نیاز و همراهی با سازنده‌ها" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "رواج | کشف محصول، ثبت نیاز و همراهی با سازنده‌ها",
    description: "محصولات تازه را کشف کنید، نیازهای واقعی را ببینید و با سازنده‌ها همراه شوید.",
    images: ["/images/rawag-og.webp"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#6d28d9",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}#organization`,
    name: "رواج",
    alternateName: ["Rawag", "Ravaj", "Rawag.ir"],
    identifier: "rawag.ir",
    url: SITE_URL,
    description: "رواج (Rawag) پلتفرمی برای کشف و معرفی محصولات، ثبت نیازهای واقعی و همراهی با سازنده‌هاست.",
    logo: {
      "@type": "ImageObject",
      "@id": `${SITE_URL}#logo`,
      url: `${SITE_URL}/icons/ravaj.svg`,
      contentUrl: `${SITE_URL}/icons/ravaj.svg`,
      caption: "رواج",
    },
  };

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}#website`,
    name: "رواج",
    alternateName: ["Rawag", "Ravaj", "Rawag.ir"],
    url: SITE_URL,
    inLanguage: "fa-IR",
    publisher: { "@id": `${SITE_URL}#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <html lang="fa" dir="rtl">
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }} />
      </head>
      <body>
        <ReferralCapture />
        <ProductAnalyticsRuntime />
        <SmoothScroll />
        <ScrollManager />
        <PwaRegistrar />
        <MediaUploadProgress />
        {children}
        <GlobalTooltip />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
