import type { Metadata } from "next";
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

function HomeSectionTransition({
  from,
  via,
  to,
}: {
  from: string;
  via: string;
  to: string;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative z-[1] -my-3 h-6 w-full sm:-my-4 sm:h-8 lg:-my-5 lg:h-10"
      style={{
        backgroundImage: `linear-gradient(180deg, ${from} 0%, ${via} 52%, ${to} 100%)`,
      }}
    />
  );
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
      <main>
        <RavajHeroBanner visualSrc={cms.hero?.visualSrc} />
        <HomeSectionTransition from="#ffffff" via="#fdfcff" to="#fbfbff" />
        <HomeCmsHighlightsSection todayItems={cms.todayItems} promotions={cms.promotions} />
        <HomeSectionTransition from="#fbfbff" via="#faf9fe" to="#f8f7fc" />
        <RecommendedProductsSection />
        <HomeSectionTransition from="#f8f7fc" via="#faf9fe" to="#fbfbff" />
        {cms.sections.categories.visible !== false ? <DasteBandiSection config={cms.sections.categories} /> : null}
        <UpcomingLaunchesSection />
        <HomeSectionTransition from="#fbfbff" via="#fdfcff" to="#ffffff" />
        <HamrahiHighlightsSection items={initialHamrahi} />
        <KashYekiMisakhtSection initialNeeds={initialNeeds} />
        <HomeSectionTransition from="#ffffff" via="#fdfcff" to="#fbfbff" />
        {cms.sections.howItWorks.visible !== false ? <RavajHowItWorksSection /> : null}
        {cms.sections.promoCards.visible !== false ? <RavajPromoCardsSection config={cms.sections.promoCards} /> : null}
        <HomeCommunityStatsSection stats={cms.communityStats} config={cms.sections.community} />
      </main>
      <RavajFooter />
    </>
  );
}
