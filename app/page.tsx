import type { Metadata } from "next";
import RavajHeroBanner from "@/components/Banner/banner";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import DasteBandiSection from "@/components/Sections/DasteBandiSection";
import HomeCmsHighlightsSection from "@/components/Sections/HomeCmsHighlightsSection";
import HomeCommunityStatsSection from "@/components/Sections/HomeCommunityStatsSection";
import KashYekiMisakhtSection from "@/components/Sections/KashYekiMisakhtSection";
import RavajCoreEntitiesSection from "@/components/Sections/RavajCoreEntitiesSection";
import RavajHowItWorksSection from "@/components/Sections/RavajHowItWorksSection";
import RavajPromoCardsSection from "@/components/Sections/RavajPromoCardsSection";
import RecommendedProductsSection from "@/components/Sections/RecommendedProductsSection";
import UpcomingLaunchesSection from "@/components/Sections/UpcomingLaunchesSection";
import { getHomeLandingConfig } from "@/lib/data/homepage-cms";
import { serializeJsonLd } from "@/lib/seo/json-ld";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const PAGE_TITLE = "رواج | معرفی و کشف محصولات تازه";
const PAGE_DESCRIPTION =
  "در رواج محصولات تازه را کشف و دنبال کنید، نیازهایتان را مطرح کنید و در همراهی‌های منتخب مشارکت داشته باشید. سازنده‌ها نیز می‌توانند محصولات خود را معرفی کنند و بازخورد بگیرند.";
const SOCIAL_IMAGE = "/images/rawag-og.webp";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/",
    type: "website",
    siteName: "رواج",
    locale: "fa_IR",
    images: [
      {
        url: SOCIAL_IMAGE,
        width: 1200,
        height: 630,
        alt: "رواج؛ سکوی معرفی و کشف محصولات تازه",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: [SOCIAL_IMAGE],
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
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}#organization`,
      name: "رواج",
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/icons/ravaj.svg`,
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}#website`,
      name: "رواج",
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
    },
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}#webpage`,
      url: SITE_URL,
      name: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      inLanguage: "fa-IR",
      isPartOf: { "@id": `${SITE_URL}#website` },
      about: ["معرفی و کشف محصولات", "ثبت نیاز", "همراهی با سازنده‌ها"],
    },
  ],
};

export const dynamic = "force-dynamic";

export default async function Home() {
  const cms = await getHomeLandingConfig();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <RavajHeader />
      <main>
        <RavajHeroBanner visualSrc={cms.hero?.visualSrc} />
        <RavajCoreEntitiesSection />
        <HomeCmsHighlightsSection todayItems={cms.todayItems} promotions={cms.promotions} />
        <RecommendedProductsSection />
        {cms.sections.categories.visible !== false ? <DasteBandiSection config={cms.sections.categories} /> : null}
        <UpcomingLaunchesSection />
        <KashYekiMisakhtSection />
        {cms.sections.howItWorks.visible !== false ? <RavajHowItWorksSection /> : null}
        {cms.sections.promoCards.visible !== false ? <RavajPromoCardsSection config={cms.sections.promoCards} /> : null}
        <HomeCommunityStatsSection stats={cms.communityStats} config={cms.sections.community} />
      </main>
      <RavajFooter />
    </>
  );
}
