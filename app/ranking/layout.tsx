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

        /* Ranking hero: data-led motion, no decorative stars/sparkles. */
        .ravaj-ranking-main > div > div > section:first-child {
          position: relative;
          min-height: 610px;
          display: flex;
          align-items: center;
          overflow: hidden;
          border-radius: 0 0 42px 42px;
        }

        .ravaj-ranking-main > div > div > section:first-child::before {
          content: "";
          position: absolute;
          inset: 5.5rem 0 0;
          z-index: -2;
          border: 1px solid rgba(124,58,237,.08);
          border-radius: 40px;
          background:
            linear-gradient(90deg, rgba(124,58,237,.045) 1px, transparent 1px),
            linear-gradient(rgba(124,58,237,.04) 1px, transparent 1px),
            radial-gradient(circle at 18% 24%, rgba(124,58,237,.13), transparent 30%),
            radial-gradient(circle at 82% 72%, rgba(245,158,11,.08), transparent 24%),
            linear-gradient(145deg, rgba(255,255,255,.94), rgba(249,246,255,.9));
          background-size: 58px 58px, 58px 58px, auto, auto, auto;
          box-shadow: 0 28px 90px rgba(78,54,126,.075);
          animation: rankingHeroGrid 18s linear infinite;
        }

        .ravaj-ranking-main > div > div > section:first-child::after {
          content: "";
          position: absolute;
          left: 7%;
          top: 30%;
          z-index: -1;
          width: 280px;
          height: 280px;
          border-radius: 9999px;
          border: 1px solid rgba(124,58,237,.1);
          box-shadow:
            0 0 0 42px rgba(124,58,237,.025),
            0 0 0 84px rgba(124,58,237,.018);
          opacity: .8;
          animation: rankingHeroOrbit 10s cubic-bezier(.45,0,.55,1) infinite alternate;
        }

        .ravaj-ranking-main > div > div > section:first-child > div:first-child {
          display: none !important;
        }

        .ravaj-ranking-main > div > div > section:first-child > div:last-child {
          position: relative;
          z-index: 2;
          max-width: 980px;
          padding: 2rem 1rem 1.5rem;
        }

        .ravaj-ranking-main > div > div > section:first-child > div:last-child > div:first-child {
          border-color: rgba(124,58,237,.16) !important;
          background: rgba(255,255,255,.88) !important;
          box-shadow: 0 10px 30px rgba(87,58,152,.08);
          animation: rankingHeroEnter .62s cubic-bezier(.22,1,.36,1) both;
        }

        .ravaj-ranking-main > div > div > section:first-child > div:last-child > div:first-child svg {
          display: none !important;
        }

        .ravaj-ranking-main > div > div > section:first-child h1 {
          animation: rankingHeroEnter .72s .08s cubic-bezier(.22,1,.36,1) both;
        }

        .ravaj-ranking-main > div > div > section:first-child h1 span {
          position: relative;
          z-index: 0;
        }

        .ravaj-ranking-main > div > div > section:first-child h1 span::after {
          content: "";
          position: absolute;
          right: -.08em;
          left: -.08em;
          bottom: .14em;
          z-index: -1;
          height: .3em;
          border-radius: 9999px;
          background: linear-gradient(90deg, rgba(245,158,11,.18), rgba(100,38,243,.16));
          transform: scaleX(0);
          transform-origin: right center;
          animation: rankingHeroUnderline .82s .58s cubic-bezier(.22,1,.36,1) forwards;
        }

        .ravaj-ranking-main > div > div > section:first-child h1 + p {
          animation: rankingHeroEnter .76s .16s cubic-bezier(.22,1,.36,1) both;
        }

        .ravaj-ranking-main > div > div > section:first-child h1 + p + div {
          animation: rankingHeroEnter .78s .24s cubic-bezier(.22,1,.36,1) both;
        }

        .ravaj-ranking-main > div > div > section:first-child h1 + p + div + div {
          animation: rankingHeroEnter .8s .32s cubic-bezier(.22,1,.36,1) both;
        }

        .ravaj-ranking-main > div > div > section:first-child h1 + p + div + div > div {
          transition: transform 360ms cubic-bezier(.22,1,.36,1), border-color 360ms ease, box-shadow 360ms ease;
        }

        .ravaj-ranking-main > div > div > section:first-child h1 + p + div + div > div:nth-child(1) {
          animation: rankingStatFloat 5.8s .4s ease-in-out infinite alternate;
        }

        .ravaj-ranking-main > div > div > section:first-child h1 + p + div + div > div:nth-child(2) {
          animation: rankingStatFloat 6.2s 1.1s ease-in-out infinite alternate;
        }

        .ravaj-ranking-main > div > div > section:first-child h1 + p + div + div > div:nth-child(3) {
          animation: rankingStatFloat 5.5s .75s ease-in-out infinite alternate;
        }

        @media (hover: hover) and (pointer: fine) {
          .ravaj-ranking-main > div > div > section:first-child h1 + p + div + div > div:hover {
            transform: translateY(-4px);
            border-color: rgba(124,58,237,.18);
            box-shadow: 0 18px 42px rgba(100,38,243,.1);
          }
        }

        @keyframes rankingHeroEnter {
          from { opacity: 0; transform: translateY(18px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes rankingHeroUnderline {
          to { transform: scaleX(1); }
        }

        @keyframes rankingHeroGrid {
          from { background-position: 0 0, 0 0, 0 0, 0 0, 0 0; }
          to { background-position: 58px 0, 0 58px, 0 0, 0 0, 0 0; }
        }

        @keyframes rankingHeroOrbit {
          from { transform: translate3d(0, -10px, 0) scale(.96); opacity: .55; }
          to { transform: translate3d(24px, 14px, 0) scale(1.04); opacity: .9; }
        }

        @keyframes rankingStatFloat {
          from { transform: translateY(0); }
          to { transform: translateY(-5px); }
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

        @media (max-width: 767px) {
          .ravaj-ranking-main > div > div > section:first-child {
            min-height: 560px;
            border-radius: 0 0 28px 28px;
          }

          .ravaj-ranking-main > div > div > section:first-child::before {
            inset: 5rem 0 0;
            border-radius: 28px;
            background-size: 44px 44px, 44px 44px, auto, auto, auto;
          }

          .ravaj-ranking-main > div > div > section:first-child::after {
            width: 180px;
            height: 180px;
            left: -10%;
            top: 35%;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .ravaj-ranking-main button[aria-pressed],
          .ravaj-ranking-main button[aria-pressed] svg {
            transition-duration: .01ms !important;
          }

          .ravaj-ranking-main > div > div > section:first-child::before,
          .ravaj-ranking-main > div > div > section:first-child::after,
          .ravaj-ranking-main > div > div > section:first-child > div:last-child > div:first-child,
          .ravaj-ranking-main > div > div > section:first-child h1,
          .ravaj-ranking-main > div > div > section:first-child h1 span::after,
          .ravaj-ranking-main > div > div > section:first-child h1 + p,
          .ravaj-ranking-main > div > div > section:first-child h1 + p + div,
          .ravaj-ranking-main > div > div > section:first-child h1 + p + div + div,
          .ravaj-ranking-main > div > div > section:first-child h1 + p + div + div > div {
            animation: none !important;
            transform: none !important;
            opacity: 1 !important;
          }

          .ravaj-ranking-main > div > div > section:first-child h1 span::after {
            transform: scaleX(1) !important;
          }
        }
      `}</style>
      <RavajHeader />
      <main dir="rtl" className="ravaj-ranking-main relative isolate text-right">{children}</main>
      <RavajFooter />
    </section>
  );
}
