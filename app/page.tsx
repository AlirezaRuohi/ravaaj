import type { Metadata } from "next";
import type { ReactNode } from "react";
import RavajHeroBanner from "@/components/Banner/banner";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import DasteBandiSection from "@/components/Sections/DasteBandiSection";
import HomeCmsHighlightsSection from "@/components/Sections/HomeCmsHighlightsSection";
import HomeCommunityStatsSection from "@/components/Sections/HomeCommunityStatsSection";
import KashYekiMisakhtSection, { type ApiNeedItem } from "@/components/Sections/KashYekiMisakhtSection";
import HamrahiHighlightsSection, { type HomeHamrahiItem } from "@/components/Sections/HamrahiHighlightsSection";
import RavajHowItWorksSection from "@/components/Sections/RavajHowItWorksSection";
import RavajPromoCardsSection from "@/components/Sections/RavajPromoCardsSection";
import RecommendedProductsSection from "@/components/Sections/RecommendedProductsSection";
import SponsoredProductsSection from "@/components/promotions/SponsoredProductsSection";
import UpcomingLaunchesSection from "@/components/Sections/UpcomingLaunchesSection";
import { getHomeLandingConfig } from "@/lib/data/homepage-cms";
import { dbListNeeds } from "@/lib/data/needs";
import { dbListHamrahiPage } from "@/lib/data/campaigns";
import { serializeJsonLd } from "@/lib/seo/json-ld";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const PAGE_TITLE = "رواج | معرفی و کشف محصولات تازه";
const PAGE_DESCRIPTION =
  "در رواج محصولات تازه را کشف و دنبال کنید، نیازهایتان را مطرح کنید و در همراهی‌های منتخب مشارکت داشته باشید. سازنده‌ها نیز می‌توانند محصولات خود را معرفی کنند و بازخورد بگیرند.";
const SOCIAL_IMAGE = "/images/rawag-og.webp";

export const metadata: Metadata = {
  // Temporary Enamad verification title. Restore PAGE_TITLE after approval.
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

// Public landing data may be up to one minute old so the rendered page can be
// served from ISR/CDN instead of rebuilding the full DB-backed landing on every request.
export const revalidate = 60;

function HomeAmbientBand({
  tone,
  children,
}: {
  tone: "violet" | "lilac" | "neutral" | "soft";
  children: ReactNode;
}) {
  return <div className={`home-ambient-band home-ambient-band--${tone}`}>{children}</div>;
}

async function getInitialHomeNeeds(): Promise<ApiNeedItem[]> {
  try {
    const rows = await dbListNeeds();
    return rows
      .slice()
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
      .slice(0, 6)
      .map((need) => {
        const metadata = need.metadata && typeof need.metadata === "object" && !Array.isArray(need.metadata)
          ? need.metadata as Record<string, unknown>
          : {};
        const cover = [metadata.coverImage, metadata.cover, metadata.image]
          .find((value): value is string => typeof value === "string" && value.trim().length > 0);
        return {
          slug: need.slug,
          title: need.title,
          description: need.description,
          category: need.category ?? null,
          cover: cover?.trim() || null,
          supportCount: need.wantsCount,
          readyCount: need.testersCount,
          collectedAmount: need.collectedAmount,
          reviewStatus: String(need.status),
          isOwner: false,
          visibility: "public" as const,
        };
      });
  } catch (error) {
    console.error("[home:needs] initial server render failed", error);
    return [];
  }
}

async function getInitialHomeHamrahi(): Promise<HomeHamrahiItem[]> {
  try {
    const result = await dbListHamrahiPage({
      page: 1,
      limit: 3,
      sort: "suggested",
    });

    return result.items.map((item) => ({
      slug: item.slug,
      title: item.title,
      subtitle: item.subtitle,
      description: item.description,
      stage: item.stage,
      image: item.image,
      collected: item.collected,
      goal: item.goal,
      companions: item.companions,
      gift: item.gift,
      badges: item.badges.map((badge) =>
        badge === "دعوت فعال" ? "همراهی فعال" : badge,
      ),
    }));
  } catch (error) {
    console.error("[home:hamrahi] initial server render failed", error);
    return [];
  }
}

export default async function Home() {
  const [cms, initialNeeds, initialHamrahi] = await Promise.all([
    getHomeLandingConfig(),
    getInitialHomeNeeds(),
    getInitialHomeHamrahi(),
  ]);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <RavajHeader />
      <main className="home-landing-canvas">
        <RavajHeroBanner visualSrc={cms.hero?.visualSrc} />

        <HomeAmbientBand tone="violet">
          <HomeCmsHighlightsSection todayItems={cms.todayItems} promotions={cms.promotions} />
          <SponsoredProductsSection />
          <RecommendedProductsSection />
        </HomeAmbientBand>

        <HomeAmbientBand tone="lilac">
          {cms.sections.categories.visible !== false ? <DasteBandiSection config={cms.sections.categories} /> : null}
          <UpcomingLaunchesSection />
        </HomeAmbientBand>

        <HomeAmbientBand tone="neutral">
          <HamrahiHighlightsSection items={initialHamrahi} />
          <KashYekiMisakhtSection initialNeeds={initialNeeds} />
        </HomeAmbientBand>

        <HomeAmbientBand tone="soft">
          {cms.sections.howItWorks.visible !== false ? <RavajHowItWorksSection /> : null}
          {cms.sections.promoCards.visible !== false ? <RavajPromoCardsSection config={cms.sections.promoCards} /> : null}
          <HomeCommunityStatsSection stats={cms.communityStats} config={cms.sections.community} />
        </HomeAmbientBand>
      </main>
      <RavajFooter />
    </>
  );
}
