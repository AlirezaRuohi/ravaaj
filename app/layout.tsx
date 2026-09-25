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

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  verification: { google: "o0xhVmx5hQ0-SZGG_XdhAChRz880rMSRsCOYdFGZNCI" },
  applicationName: "رواج",
  title: "رواج | معرفی و کشف محصولات تازه",
  description: "رواج سکویی برای معرفی و کشف محصولات، ثبت نیازها و همراهی با سازنده‌ها است.",
  keywords: ["رواج", "rawag", "محصول", "معرفی محصول", "ثبت نیاز"],
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "رواج | معرفی و کشف محصولات تازه",
    description: "کشف محصولات جدید و ارتباط با سازنده‌ها در رواج.",
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    url: SITE_URL,
    images: [{ url: "/ravaj2.svg", width: 1200, height: 630, alt: "رواج" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "رواج",
    description: "معرفی و کشف محصولات تازه",
    images: ["/ravaj2.svg"],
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
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      "@id": `${SITE_URL}#logo`,
      url: `${SITE_URL}/ravaj2.svg`,
      contentUrl: `${SITE_URL}/ravaj2.svg`,
      caption: "رواج",
    },
  };

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}#website`,
    name: "رواج",
    url: SITE_URL,
    publisher: { "@id": `${SITE_URL}#organization` },
  };

  return (
    <html lang="fa" dir="rtl">
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }} />
      </head>
      <body>
        <ReferralCapture />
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
