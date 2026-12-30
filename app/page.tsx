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
import { dbListProducts } from "@/lib/data/products";
import { selectRecommendedProducts, toRecommendedProduct } from "@/lib/products/recommended-products";
import { dbListNeeds } from "@/lib/data/needs";
import { dbListHamrahiPage } from "@/lib/data/campaigns";
import { resolvePublisherIdentities, toPublicPublisherSummary } from "@/lib/public-profiles/publisher-identity";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getPublicSiteUrl } from "@/lib/site-url";

const SITE_URL = getPublicSiteUrl();
const PAGE_TITLE = "رواج | کشف محصولات دیجیتال، ثبت نیاز و همراهی با سازنده‌ها";
const PAGE_DESCRIPTION =
  "رواج پلتفرمی برای کشف و معرفی محصولات دیجیتال ایرانی، ثبت نیازهای واقعی و همراهی با سازنده‌هاست؛ از اپلیکیشن و SaaS تا ابزارهای آنلاین، بازخورد و لانچ محصول.";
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
        alt: "رواج؛ سکوی معرفی و کشف محصولات دیجیتال ایرانی",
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
  "@type": "WebPage",
  "@id": `${SITE_URL}#webpage`,
  url: SITE_URL,
  name: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  inLanguage: "fa-IR",
  isPartOf: { "@id": `${SITE_URL}#website` },
  about: { "@id": `${SITE_URL}#organization` },
  mainEntity: {
    "@type": "ItemList",
    name: "مسیرهای اصلی رواج",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "کشف محصولات دیجیتال", url: `${SITE_URL}/products` },
      { "@type": "ListItem", position: 2, name: "نیازهای واقعی", url: `${SITE_URL}/needs` },
      { "@type": "ListItem", position: 3, name: "همراهی با سازنده‌ها", url: `${SITE_URL}/hamrahi` },
    ],
  },
};

// Public landing data may be up to one minute old so the rendered page can be
// served from ISR/CDN instead of rebuilding the full DB-backed landing on every request.
export const revalidate = 60;

function normalizePublicNeedDescription(value: string | null | undefined) {
  const text = value?.trim() || "";
  if (!text) return "یک نیاز واقعی ثبت‌شده در رواج که کاربران می‌توانند درباره آن نظر بدهند و برای حل آن همراه شوند.";

  const compact = text.replace(/\s+/g, " ");
  const tokens = compact.split(" ").filter(Boolean);
  const uniqueTokens = new Set(tokens.map((token) => token.toLocaleLowerCase("fa")));
  const looksLikePlaceholder =
    /^توضیح(?:\s+توضیح){2,}[.!؟]?$/u.test(compact) ||
    (tokens.length >= 3 && uniqueTokens.size === 1);

  return looksLikePlaceholder
    ? "یک نیاز واقعی ثبت‌شده در رواج که کاربران می‌توانند درباره آن نظر بدهند و برای حل آن همراه شوند."
    : compact;
}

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
    const rows = await dbListNeeds({ limit: 3 });
    const selected = rows.slice(0, 3);
    const publishers = await resolvePublisherIdentities(
      selected.map((need) => need.ownerWorkspaceId).filter((id): id is string => Boolean(id)),
    ).catch(() => new Map());
    return selected.map((need) => {
        const metadata = need.metadata && typeof need.metadata === "object" && !Array.isArray(need.metadata)
          ? need.metadata as Record<string, unknown>
          : {};
        const cover = [metadata.coverImage, metadata.cover, metadata.image]
          .find((value): value is string => typeof value === "string" && value.trim().length > 0);
        return {
          slug: need.slug,
          title: need.title,
          description: normalizePublicNeedDescription(need.description),
          category: need.category ?? null,
          cover: cover?.trim() || null,
          supportCount: need.wantsCount,
          readyCount: need.testersCount,
          collectedAmount: need.collectedAmount,
          reviewStatus: String(need.status),
          isOwner: false,
          visibility: "public" as const,
          publisher: need.ownerWorkspaceId && publishers.get(need.ownerWorkspaceId)
            ? toPublicPublisherSummary(publishers.get(need.ownerWorkspaceId)!)
            : null,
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
      quick: "active",
      includeTotal: false,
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
  const [cms, initialNeeds, initialHamrahi, initialProducts, initialTopProducts] = await Promise.all([
    getHomeLandingConfig(),
    getInitialHomeNeeds(),
    getInitialHomeHamrahi(),
    dbListProducts({ page: 1, pageSize: 24, sort: "newest" })
      .then(selectRecommendedProducts)
      .catch((error) => {
        console.error("[home:products] initial server render failed", error);
        return null;
      }),
    dbListProducts({ page: 1, pageSize: 5, sort: "popular" })
      .then((products) => products.map(toRecommendedProduct))
      .catch((error) => {
        console.error("[home:top-products] initial server render failed", error);
        return null;
      }),
  ]);
  return (
    <>
      <link rel="preload" as="font" type="font/woff2" href="/font/Vazir-Bold.woff2" crossOrigin="anonymous" />
      <link rel="preload" as="font" type="font/woff2" href="/font/Vazir.woff2" crossOrigin="anonymous" media="(min-width: 1280px)" />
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
          <RecommendedProductsSection initialProducts={initialProducts} initialTopProducts={initialTopProducts} />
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
