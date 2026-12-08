import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import ReferralCapture from "@/components/ReferralCapture";
import { NavigationProgress } from "@/components/navigation/NavigationProgress";
import PwaRegistrar from "@/components/PwaRegistrar";
import { MediaUploadProgress } from "@/components/media/MediaUploadProgress";
import DeferredEnhancements from "@/components/layout/DeferredEnhancements";
import ScrollManager from "@/components/ScrollManager";
import ProductSubmissionEntryTracker from "@/components/analytics/ProductSubmissionEntryTracker";
import SmoothScroll from "@/components/SmoothScroll";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import ConnectivityMonitor from "@/components/connectivity/ConnectivityMonitor";
import SessionExpiryToast from "@/components/auth/SessionExpiryToast";
import { SiteNoticeBanner } from "@/components/notifications/SiteNoticeBanner";
import ProductAnalyticsRuntime from "@/components/analytics/ProductAnalyticsRuntime";
import { getPublicSiteUrl } from "@/lib/site-url";
import { RAVAAJ_BRAND_NAME, RAVAAJ_BRAND_ALIASES, RAVAAJ_BRAND_DEFINITION } from "@/lib/seo/brand-facts";

const SITE_URL = getPublicSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  verification: { google: "o0xhVmx5hQ0-SZGG_XdhAChRz880rMSRsCOYdFGZNCI" },
  applicationName: "رواج",
  title: "رواج | کشف محصول، ثبت نیاز و همراهی با سازنده‌ها",
  description: "رواج پلتفرمی برای کشف و معرفی محصولات دیجیتال ایرانی، ثبت نیازهای واقعی و همراهی با سازندگان اپلیکیشن‌ها، وب‌سایت‌ها و سرویس‌های آنلاین است.",
  keywords: ["رواج", "rawag", "محصول", "معرفی محصول", "ثبت نیاز"],
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "رواج | کشف محصول، ثبت نیاز و همراهی با سازنده‌ها",
    description: "محصولات دیجیتال ایرانی را کشف کنید، نیازهای واقعی را ببینید و با سازندگان اپلیکیشن‌ها و سرویس‌های آنلاین همراه شوید.",
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    url: SITE_URL,
    images: [{ url: "/images/rawag-og.webp", width: 1200, height: 630, alt: "رواج؛ کشف محصول، ثبت نیاز و همراهی با سازنده‌ها" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "رواج | کشف محصول، ثبت نیاز و همراهی با سازنده‌ها",
    description: "محصولات دیجیتال ایرانی را کشف کنید، نیازهای واقعی را ببینید و با سازندگان اپلیکیشن‌ها و سرویس‌های آنلاین همراه شوید.",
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
    founder: { "@id": `${SITE_URL}/about#alireza-rohi` },
    name: RAVAAJ_BRAND_NAME,
    alternateName: RAVAAJ_BRAND_ALIASES,
    url: SITE_URL,
    description: RAVAAJ_BRAND_DEFINITION,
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
    name: RAVAAJ_BRAND_NAME,
    alternateName: RAVAAJ_BRAND_ALIASES,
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
        <NavigationProgress />
        <PwaRegistrar />
        <Suspense fallback={null}><ReferralCapture /></Suspense>
        <ProductAnalyticsRuntime />
        <ProductSubmissionEntryTracker />
        <SmoothScroll />
        <ScrollManager />
        <DeferredEnhancements />
        <MediaUploadProgress />
        <ConnectivityMonitor />
        {children}
        <SiteNoticeBanner />
        <SessionExpiryToast />
        {process.env.VERCEL === "1" ? (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        ) : null}
      </body>
    </html>
  );
}
