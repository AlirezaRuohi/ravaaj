import RavajHeroBanner from "@/components/Banner/banner";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/Header";
import DasteBandiSection from "@/components/Sections/DasteBandiSection";
import IdeasToProductsSection from "@/components/Sections/IdeasToProductsSection";
import KashYekiMisakhtSection from "@/components/Sections/KashYekiMisakhtSection ";
import RavajCommunitySection from "@/components/Sections/RavajCommunitySection";
import RavajEducationSection from "@/components/Sections/RavajEducationSection";
import RavajHowItWorksSection from "@/components/Sections/RavajHowItWorksSection";
import RavajPromoCardsSection from "@/components/Sections/RavajPromoCardsSection";
import RecommendedProductsSection from "@/components/Sections/RecommendedProductsSection";
import UpcomingLaunchesSection from "@/components/Sections/UpcomingLaunchesSection";

export default function Home() {
  return (
    <>
      <RavajHeader/>
      <RavajHeroBanner />
      <RecommendedProductsSection/>
      <DasteBandiSection />
      <UpcomingLaunchesSection />
      <KashYekiMisakhtSection />
      <IdeasToProductsSection />
      <RavajHowItWorksSection />
      <RavajPromoCardsSection />
      {/* <RavajEducationSection /> */}
      <RavajCommunitySection />
      {/* <RavajFooter showCta={false} /> */}
      <RavajFooter />
    </>
  );
}