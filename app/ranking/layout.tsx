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
          border-radius: 9999px !important;
          cursor: pointer;
          overflow: hidden;
          outline: none;
          transform: translateZ(0);
          box-shadow: none !important;
          transition:
            background-color 420ms cubic-bezier(.22,1,.36,1),
            border-color 420ms cubic-bezier(.22,1,.36,1),
            color 360ms ease,
            filter 420ms ease !important;
        }

        .ravaj-ranking-main button[aria-pressed] svg {
          transition: transform 420ms cubic-bezier(.22,1,.36,1), color 360ms ease;
        }

        .ravaj-ranking-main button[aria-pressed="true"] {
          --tw-ring-offset-shadow: 0 0 #0000 !important;
          --tw-ring-shadow: 0 0 #0000 !important;
        }

        @media (hover: hover) and (pointer: fine) {
          .ravaj-ranking-main button[aria-pressed="false"]:hover {
            border-color: #c4b5fd !important;
            background-color: #f4f0ff !important;
            color: #6426f3 !important;
            filter: brightness(1.01);
          }

          .ravaj-ranking-main button[aria-pressed="true"]:hover {
            border-color: #5b21b6 !important;
            background-color: #5b21b6 !important;
            filter: saturate(1.08) brightness(.98);
          }

          .ravaj-ranking-main button[aria-pressed]:hover svg {
            transform: translateX(-2px) scale(1.04);
          }
        }

        .ravaj-ranking-main button[aria-pressed]:focus-visible {
          outline: 3px solid rgba(124,58,237,.24);
          outline-offset: 3px;
        }

        .ravaj-ranking-main input[type="search"] {
          border-radius: 9999px !important;
        }

        @keyframes rankingFloatA {
          0%, 100% { translate: 0 0; }
          24% { translate: 22px -18px; }
          52% { translate: -10px -30px; }
          76% { translate: -20px 12px; }
        }

        @keyframes rankingFloatB {
          0%, 100% { translate: 0 0; }
          28% { translate: -24px 14px; }
          56% { translate: 12px 28px; }
          82% { translate: 18px -12px; }
        }

        @keyframes rankingFloatC {
          0%, 100% { translate: 0 0; }
          30% { translate: 16px 18px; }
          58% { translate: 30px -10px; }
          80% { translate: -12px -22px; }
        }

        @keyframes rankingFloatD {
          0%, 100% { translate: 0 0; }
          22% { translate: -18px -16px; }
          50% { translate: -30px 10px; }
          78% { translate: 14px 20px; }
        }

        @keyframes rankingGlowBreath {
          0%, 100% { opacity: .16; scale: .92; }
          50% { opacity: .28; scale: 1.08; }
        }

        .ranking-interactive-hero {
          --hero-content-x: 0px;
          --hero-content-y: 0px;
          --hero-bg-x: 0px;
          --hero-bg-y: 0px;
          --hero-float-x: 0px;
          --hero-float-y: 0px;
          --hero-float-x-reverse: 0px;
          --hero-float-y-reverse: 0px;
          --hero-glow-x: 0px;
          --hero-glow-y: 0px;
          --hero-rotate-x: 0deg;
          --hero-rotate-y: 0deg;
          perspective: 1200px;
        }

        .ranking-hero-motion-content {
          transform:
            perspective(1200px)
            rotateX(var(--hero-rotate-x))
            rotateY(var(--hero-rotate-y))
            translate3d(var(--hero-content-x), var(--hero-content-y), 0);
          transform-style: preserve-3d;
          transition: transform 180ms cubic-bezier(.22,1,.36,1);
          will-change: transform;
        }

        .ranking-hero-motion-bg {
          transform: translate3d(var(--hero-bg-x), var(--hero-bg-y), 0) scale(1.04);
          transition: transform 220ms cubic-bezier(.22,1,.36,1);
          will-change: transform;
        }

        .ranking-hero-pointer-glow {
          transform:
            translate3d(var(--hero-glow-x), var(--hero-glow-y), 0)
            translate(-50%, -50%);
          transition: transform 240ms cubic-bezier(.22,1,.36,1);
          will-change: transform;
        }

        .ranking-hero-float-a,
        .ranking-hero-float-c,
        .ranking-hero-float-e,
        .ranking-hero-float-g {
          transform: translate3d(var(--hero-float-x), var(--hero-float-y), 0) rotate(45deg);
          transition: transform 260ms cubic-bezier(.22,1,.36,1);
          will-change: transform;
        }

        .ranking-hero-float-b,
        .ranking-hero-float-f,
        .ranking-hero-float-h {
          transform: translate3d(var(--hero-float-x-reverse), var(--hero-float-y-reverse), 0);
          transition: transform 280ms cubic-bezier(.22,1,.36,1);
          will-change: transform;
        }

        .ranking-hero-float-d {
          transform: translate3d(var(--hero-float-x-reverse), var(--hero-float-y-reverse), 0) rotate(45deg);
          transition: transform 300ms cubic-bezier(.22,1,.36,1);
          will-change: transform;
        }

        @media (prefers-reduced-motion: no-preference) {
          .ranking-hero-float-a {
            animation: rankingFloatA 8.5s ease-in-out infinite;
          }

          .ranking-hero-float-b {
            animation: rankingFloatB 10.5s ease-in-out -1.5s infinite;
          }

          .ranking-hero-float-c {
            animation: rankingFloatC 9.25s ease-in-out -3s infinite;
          }

          .ranking-hero-float-d {
            animation: rankingFloatD 11.5s ease-in-out -2s infinite;
          }

          .ranking-hero-float-e {
            animation: rankingFloatB 12.5s ease-in-out -4s infinite;
          }

          .ranking-hero-float-f {
            animation: rankingFloatC 9.8s ease-in-out -2.5s infinite;
          }

          .ranking-hero-float-g {
            animation: rankingFloatD 13.25s ease-in-out -5.5s infinite;
          }

          .ranking-hero-float-h {
            animation: rankingFloatA 14s ease-in-out -6s infinite;
          }

          .ranking-hero-pointer-glow {
            animation: rankingGlowBreath 6.5s ease-in-out infinite;
          }
        }

        @media (hover: hover) and (pointer: fine) {
          .ranking-interactive-hero:hover .ranking-hero-motion-content {
            filter: saturate(1.015);
          }
        }

        @media (max-width: 1023px) {
          .ranking-interactive-hero {
            perspective: none;
          }

          .ranking-hero-motion-content {
            transform: none !important;
            transition: none !important;
          }

          .ranking-hero-motion-bg {
            transform: none !important;
            transition: none !important;
          }
        }

        @media (max-width: 639px) {
          .ranking-hero-pointer-glow {
            width: 280px;
            height: 280px;
            opacity: .14;
          }

          .ranking-hero-float-a,
          .ranking-hero-float-b,
          .ranking-hero-float-c,
          .ranking-hero-float-d {
            opacity: .82;
          }
        }

        @media (min-width: 640px) and (max-width: 1023px) {
          .ranking-hero-pointer-glow {
            width: 360px;
            height: 360px;
            opacity: .16;
          }

          .ranking-hero-float-e,
          .ranking-hero-float-f,
          .ranking-hero-float-g,
          .ranking-hero-float-h {
            opacity: .78;
          }
        }

        /* The explanatory panel was intentionally removed from the ranking page. */
        .ravaj-ranking-main section.mt-12 {
          display: none !important;
        }

        /* Ranking media should use the same cover treatment as Rawag product cards.
           Keep this scoped to main content so header/footer branding is untouched. */
        .ravaj-ranking-main img {
          object-fit: cover !important;
          padding: 0 !important;
        }

        @media (prefers-reduced-motion: reduce) {
          .ravaj-ranking-main button[aria-pressed],
          .ravaj-ranking-main button[aria-pressed] svg,
          .ranking-hero-motion-content,
          .ranking-hero-motion-bg,
          .ranking-hero-pointer-glow,
          .ranking-hero-float-a,
          .ranking-hero-float-b,
          .ranking-hero-float-c,
          .ranking-hero-float-d,
          .ranking-hero-float-e,
          .ranking-hero-float-f,
          .ranking-hero-float-g,
          .ranking-hero-float-h {
            transition-duration: .01ms !important;
          }

          .ranking-hero-motion-content,
          .ranking-hero-motion-bg,
          .ranking-hero-pointer-glow,
          .ranking-hero-float-a,
          .ranking-hero-float-b,
          .ranking-hero-float-c,
          .ranking-hero-float-d,
          .ranking-hero-float-e,
          .ranking-hero-float-f,
          .ranking-hero-float-g,
          .ranking-hero-float-h {
            transform: none !important;
            animation: none !important;
            translate: none !important;
            scale: none !important;
          }
        }
      `}</style>
      <RavajHeader />
      <main dir="rtl" className="ravaj-ranking-main relative isolate text-right">{children}</main>
      <RavajFooter />
    </section>
  );
}
