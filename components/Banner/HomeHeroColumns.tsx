import type { ReactNode } from "react";

export const homeHeroSpacing = "pt-[calc(var(--site-header-height)_+_20px)] pb-10 sm:pt-[calc(var(--site-header-height)_+_24px)] sm:pb-12 lg:pb-14 xl:pt-[calc(var(--site-header-height)_+_28px)]";
export const homeHeroActions = "mt-7 flex w-full max-w-[560px] flex-col-reverse gap-4 sm:mt-8 sm:max-w-[620px] sm:flex-row lg:max-w-[640px] xl:max-w-[560px]";

export function HomeHeroColumns({ visual, children }: { visual: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 items-start gap-8 px-5 sm:px-6 md:gap-10 lg:gap-12 lg:px-8 xl:grid-cols-[1.04fr_0.96fr] xl:gap-8 xl:px-10 xl:[direction:ltr]">
      <div data-home-hero-visual className="relative order-2 min-h-[340px] w-full min-w-0 sm:min-h-[500px] lg:min-h-[560px] xl:order-1 xl:min-h-[640px]">
        {visual}
      </div>
      <div data-home-hero-copy dir="rtl" className="order-1 flex w-full min-w-0 flex-col items-center text-center xl:order-2 xl:items-start xl:text-right">
        {children}
      </div>
    </div>
  );
}
