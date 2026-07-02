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
import { Analytics } from "@vercel/analytics/next";

export default function Home() {
  return (
    <>
      <RavajHeader/>
      <RavajHeroBanner />
      <RecommendedProductsSection/>
      <DasteBandiSection />
      <UpcomingLaunchesSection />
      <IdeasToProductsSection />
      <KashYekiMisakhtSection />
      <RavajHowItWorksSection />
      <RavajPromoCardsSection />
      <RavajCommunitySection />
      <RavajFooter />
      <Analytics />
    </>
  );
}