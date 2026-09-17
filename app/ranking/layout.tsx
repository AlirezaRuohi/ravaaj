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
          cursor: pointer;
          overflow: hidden;
          outline: none;
          transition:
            background-color 300ms cubic-bezier(.22,1,.36,1),
            border-color 300ms cubic-bezier(.22,1,.36,1),
            color 260ms ease,
            transform 220ms ease;
        }

        .ravaj-ranking-main button[aria-pressed] svg {
          transition: transform 300ms cubic-bezier(.22,1,.36,1), color 260ms ease;
        }

        @media (hover: hover) and (pointer: fine) {
          .ravaj-ranking-main button[aria-pressed="false"]:hover {
            border-color: #c4b5fd;
            background-color: #f5f3ff;
            color: #6426f3;
          }

          .ravaj-ranking-main button[aria-pressed="true"]:hover {
            border-color: #5b21b6;
            background-color: #5b21b6;
          }

          .ravaj-ranking-main button[aria-pressed]:hover svg {
            transform: translateX(-2px);
          }
        }

        .ravaj-ranking-main button[aria-pressed]:focus-visible {
          outline: 3px solid rgba(124,58,237,.22);
          outline-offset: 3px;
        }

        .ravaj-ranking-main img {
          object-fit: cover !important;
          padding: 0 !important;
        }

        @media (prefers-reduced-motion: reduce) {
          .ravaj-ranking-main button[aria-pressed],
          .ravaj-ranking-main button[aria-pressed] svg {
            transition-duration: .01ms !important;
          }
        }
      `}</style>
      <RavajHeader />
      <main dir="rtl" className="ravaj-ranking-main relative isolate text-right">{children}</main>
      <RavajFooter />
    </section>
  );
}
