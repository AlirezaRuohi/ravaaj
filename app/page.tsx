import RavajHeroBanner from "@/components/Banner/banner";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import DasteBandiSection from "@/components/Sections/DasteBandiSection";
import HomeCmsHighlightsSection from "@/components/Sections/HomeCmsHighlightsSection";
import HomeCommunityStatsSection from "@/components/Sections/HomeCommunityStatsSection";
import IdeasToProductsSection from "@/components/Sections/IdeasToProductsSection";
import KashYekiMisakhtSection from "@/components/Sections/KashYekiMisakhtSection";
import RavajHowItWorksSection from "@/components/Sections/RavajHowItWorksSection";
import RavajPromoCardsSection from "@/components/Sections/RavajPromoCardsSection";
import RecommendedProductsSection from "@/components/Sections/RecommendedProductsSection";
import UpcomingLaunchesSection from "@/components/Sections/UpcomingLaunchesSection";
import { getHomeLandingConfig } from "@/lib/data/homepage-cms";

export const dynamic = "force-dynamic";

export default async function Home() {
  const cms = await getHomeLandingConfig();
  return (
    <>
      <RavajHeader />
      <RavajHeroBanner {...(cms.hero ?? {})} />
      <HomeCmsHighlightsSection todayItems={cms.todayItems} promotions={cms.promotions} />
      <RecommendedProductsSection />
      {cms.sections.categories.visible !== false ? <DasteBandiSection config={cms.sections.categories} /> : null}
      <UpcomingLaunchesSection />
      <IdeasToProductsSection />
      <KashYekiMisakhtSection />
      {cms.sections.howItWorks.visible !== false ? <RavajHowItWorksSection config={cms.sections.howItWorks} /> : null}
      {cms.sections.promoCards.visible !== false ? <RavajPromoCardsSection config={cms.sections.promoCards} /> : null}
      <HomeCommunityStatsSection stats={cms.communityStats} config={cms.sections.community} />
      <RavajFooter />
    </>
  );
}
