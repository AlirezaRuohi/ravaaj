import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const RANKING_PATH = "/ranking";
const OG_IMAGE = "/images/rawag-og.webp";

const pageTitle = "رتبه‌بندی رواج | محصول‌ها، نیازها و همراهی‌های برتر";
const pageDescription =
  "رتبه‌بندی هفتگی رواج بر اساس بازدید، تعامل، گفت‌وگو، قصد اقدام و رشد واقعی محصول‌ها، نیازها و همراهی‌ها.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "رواج",
  title: pageTitle,
  description: pageDescription,
  keywords: ["رواج", "رتبه‌بندی رواج", "محصولات برتر", "نیازها", "همراهی", "کشف هفتگی"],
  alternates: { canonical: RANKING_PATH },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: RANKING_PATH,
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: "رتبه‌بندی هفتگی رواج" }],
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
      about: "رتبه‌بندی هفتگی محتوای رواج بر اساس تعامل واقعی کاربران",
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${SITE_URL}${RANKING_PATH}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "رتبه‌بندی", item: `${SITE_URL}${RANKING_PATH}` },
      ],
    },
  ],
};

export default function RankingLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <section
      dir="rtl"
      style={{ direction: "rtl" }}
      className="min-h-screen bg-[#FBFAFF] text-right text-[#111827] antialiased"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <style>{`
        .ravaj-ranking-main button[aria-pressed] {
          position: relative;
          border-radius: 9999px !important;
          overflow: hidden;
          background-clip: padding-box;
          cursor: pointer;
          transform: translate3d(0, 0, 0);
          transition:
            transform 320ms cubic-bezier(0.22, 1, 0.36, 1),
            background-color 360ms ease,
            border-color 360ms ease,
            color 360ms ease,
            box-shadow 360ms ease;
        }

        .ravaj-ranking-main button[aria-pressed]::before,
        .ravaj-ranking-main button[aria-pressed]::after {
          border-radius: inherit !important;
        }

        .ravaj-ranking-main button[aria-pressed="true"] {
          --tw-ring-offset-shadow: 0 0 #0000 !important;
          --tw-ring-shadow: 0 0 #0000 !important;
        }

        .ravaj-ranking-main button[aria-pressed] svg {
          transition:
            transform 360ms cubic-bezier(0.22, 1, 0.36, 1),
            color 360ms ease;
          transform-origin: center;
        }

        @media (hover: hover) and (pointer: fine) {
          .ravaj-ranking-main button[aria-pressed]:hover {
            transform: translate3d(0, -2px, 0);
          }

          .ravaj-ranking-main button[aria-pressed="false"]:hover {
            border-color: rgb(196 181 253 / 0.95) !important;
            background-color: rgb(245 243 255 / 0.96) !important;
            color: #6426f3 !important;
            box-shadow: 0 10px 24px rgba(100, 38, 243, 0.09);
          }

          .ravaj-ranking-main button[aria-pressed="true"]:hover {
            border-color: #5b21b6 !important;
            background-color: #5b21b6 !important;
            box-shadow: 0 12px 28px rgba(91, 33, 182, 0.22) !important;
          }

          .ravaj-ranking-main button[aria-pressed]:hover svg {
            transform: translate3d(0, -1px, 0) rotate(-4deg) scale(1.06);
          }
        }

        .ravaj-ranking-main button[aria-pressed]:focus-visible {
          outline: 2px solid rgba(124, 58, 237, 0.48);
          outline-offset: 3px;
        }

        .ravaj-ranking-main input[type="search"] {
          border-radius: 9999px !important;
        }

        @media (prefers-reduced-motion: reduce) {
          .ravaj-ranking-main button[aria-pressed],
          .ravaj-ranking-main button[aria-pressed] svg {
            transition-duration: 0.01ms !important;
          }

          .ravaj-ranking-main button[aria-pressed]:hover,
          .ravaj-ranking-main button[aria-pressed]:hover svg {
            transform: none !important;
          }
        }
      `}</style>
      <RavajHeader />
      <main dir="rtl" className="ravaj-ranking-main relative isolate text-right">{children}</main>
      <RavajFooter />
    </section>
  );
}
