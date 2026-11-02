import { Suspense } from "react";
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
import SessionExpiryToast from "@/components/auth/SessionExpiryToast";
import ProductAnalyticsRuntime from "@/components/analytics/ProductAnalyticsRuntime";
import { getPublicSiteUrl } from "@/lib/site-url";

const SITE_URL = getPublicSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  verification: { google: "o0xhVmx5hQ0-SZGG_XdhAChRz880rMSRsCOYdFGZNCI" },
  applicationName: "رواج",
  title: "رواج | معرفی و رشد استارتاپ‌ها و محصولات دیجیتال",
  description: "رواج فضایی برای معرفی و رشد استارتاپ‌ها و محصولات دیجیتال ایرانی است؛ از اعتبارسنجی ایده و ثبت نیاز تا لانچ محصول، دریافت بازخورد و جذب کاربران اولیه.",
  keywords: ["رواج", "rawag", "ravaaj", "استارتاپ", "معرفی استارتاپ", "رشد استارتاپ", "لانچ محصول", "معرفی محصول", "ثبت نیاز"],
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "رواج | معرفی و رشد استارتاپ‌ها و محصولات دیجیتال",
    description: "استارتاپ‌ها و محصولات دیجیتال ایرانی را کشف کنید، ایده‌ها را با نیازهای واقعی بسنجید و برای لانچ و رشد محصول همراه پیدا کنید.",
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    url: SITE_URL,
    images: [{ url: "/images/rawag-og.webp", width: 1200, height: 630, alt: "رواج؛ کشف محصول، ثبت نیاز و همراهی با سازنده‌ها" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "رواج | معرفی و رشد استارتاپ‌ها و محصولات دیجیتال",
    description: "استارتاپ‌ها و محصولات دیجیتال ایرانی را کشف کنید، ایده‌ها را با نیازهای واقعی بسنجید و برای لانچ و رشد محصول همراه پیدا کنید.",
    images: ["/images/rawag-og.webp"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}#organization`,
    name: "رواج",
    alternateName: ["Rawag", "Ravaaj"],
    url: SITE_URL,
    description: "پلتفرمی برای معرفی و رشد استارتاپ‌ها و محصولات دیجیتال ایرانی، اعتبارسنجی ایده، بازخورد کاربران اولیه و همراهی با سازندگان.",
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "support@ravaaj.ir",
      availableLanguage: "fa",
    },
    sameAs: ["https://instagram.com/ravaj_platform"],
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
    alternateName: ["Rawag", "Ravaaj"],
    url: SITE_URL,
    inLanguage: "fa-IR",
    publisher: { "@id": `${SITE_URL}#organization` },
  };

  return (
    <html lang="fa" dir="rtl">
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }} />
      </head>
      <body>
        <Suspense fallback={null}><ReferralCapture /></Suspense>
        <ProductAnalyticsRuntime />
        <SmoothScroll />
        <ScrollManager />
        <PwaRegistrar />
        <MediaUploadProgress />
        {children}
        <SessionExpiryToast />
        <GlobalTooltip />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
