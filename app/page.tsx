import RavajHeroBanner from "@/components/Banner/banner";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/Header";
import DasteBandiSection from "@/components/Sections/DasteBandiSection";
import IdeasToProductsSection from "@/components/Sections/IdeasToProductsSection";
import KashYekiMisakhtSection from "@/components/Sections/KashYekiMisakhtSection";
import RavajCommunitySection from "@/components/Sections/RavajCommunitySection";
import RavajHowItWorksSection from "@/components/Sections/RavajHowItWorksSection";
import RavajPromoCardsSection from "@/components/Sections/RavajPromoCardsSection";
import RecommendedProductsSection from "@/components/Sections/RecommendedProductsSection";
import UpcomingLaunchesSection from "@/components/Sections/UpcomingLaunchesSection";
import { getHomeHeroConfig } from "@/lib/data/homepage-cms";

export const dynamic = "force-dynamic";

export default async function Home() {
  const hero = await getHomeHeroConfig();
  return (
    <>
      <RavajHeader/>
      <RavajHeroBanner {...(hero ?? {})} />
      <RecommendedProductsSection/>
      <DasteBandiSection />
      <UpcomingLaunchesSection />
      <IdeasToProductsSection />
      <KashYekiMisakhtSection />
      <RavajHowItWorksSection />
      <RavajPromoCardsSection />
      <RavajCommunitySection />
      <RavajFooter />
    </>
  );
}
