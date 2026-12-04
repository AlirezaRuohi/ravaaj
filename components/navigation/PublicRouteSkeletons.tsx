import type { ReactNode } from "react";
import { HomeHeroColumns, homeHeroActions, homeHeroSpacing } from "@/components/Banner/HomeHeroColumns";

export type PublicSkeletonKind = "list" | "needs-list" | "campaigns" | "blog-list" | "article" | "product-detail" | "need-detail" | "campaign-detail" | "services" | "categories" | "search" | "weekly" | "home";

function Block({ className = "" }: { className?: string }) {
  return <div className={`rounded-xl bg-violet-100/80 motion-safe:animate-pulse ${className}`} />;
}
function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`min-w-0 rounded-3xl border border-violet-100 bg-white p-4 sm:p-5 ${className}`}>{children}</div>;
}
function Repeat({ count, children }: { count: number; children: (index: number) => ReactNode }) {
  return <>{Array.from({ length: count }, (_, index) => <div key={index} className="min-w-0">{children(index)}</div>)}</>;
}
function Lines({ count = 3 }: { count?: number }) {
  return <div className="space-y-3">{Array.from({ length: count }, (_, index) => <Block key={index} className={index === count - 1 ? "h-4 w-2/3" : "h-4 w-full"} />)}</div>;
}
function Chips({ count = 4 }: { count?: number }) {
  return <div className="flex flex-wrap gap-2">{Array.from({ length: count }, (_, index) => <Block key={index} className="h-9 w-20 rounded-full" />)}</div>;
}
function SplitHero({ art = "h-56 sm:h-80 lg:h-96" }: { art?: string }) {
  return <div className="grid items-center gap-6 py-4 lg:grid-cols-2 lg:gap-12">
    <div className="space-y-5"><Block className="h-7 w-28" /><Block className="h-12 w-11/12 sm:h-16" /><Block className="h-8 w-3/4" /><Lines count={2} /><div className="flex gap-3"><Block className="h-12 w-32" /><Block className="h-12 w-28" /></div></div>
    <Block className={`w-full rounded-3xl ${art}`} />
  </div>;
}
function Filters() {
  return <Panel><Block className="mb-3 h-12 w-full" /><Chips count={5} /></Panel>;
}
function MetricStrip({ count = 3 }: { count?: number }) {
  return <div className="flex gap-2">{Array.from({ length: count }, (_, i) => <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-2 rounded-xl border border-violet-100 p-2"><Block className="h-4 w-2/3" /><Block className="h-3 w-1/2" /></div>)}</div>;
}
function ProductCard() {
  return <Panel className="space-y-3 !p-3"><Block className="h-36 w-full sm:h-44" /><div className="flex gap-3"><Block className="h-12 w-12 shrink-0" /><div className="flex-1 space-y-2"><Block className="h-5 w-4/5" /><Block className="h-3 w-1/2" /></div></div><Lines count={2} /><Chips count={2} /><MetricStrip count={3} /><Block className="h-10 w-full" /></Panel>;
}
function NeedCard() {
  return <Panel className="space-y-3 !p-3"><Block className="h-36 w-full sm:h-44" /><div className="flex justify-between"><Block className="h-6 w-20" /><Block className="h-6 w-16" /></div><Block className="h-6 w-4/5" /><Lines count={2} /><Block className="h-6 w-28" /><Block className="h-12 w-full" /><MetricStrip count={2} /><div className="flex gap-2"><Block className="h-10 flex-1" /><Block className="h-10 flex-1" /></div></Panel>;
}
function CampaignCard() {
  return <Panel className="space-y-4 !p-3"><Block className="h-[178px] w-full sm:h-[186px]" /><Chips count={2} /><Block className="h-6 w-4/5" /><Lines count={2} /><MetricStrip /><div className="space-y-2" data-skeleton-part="funding-progress"><Block className="h-4 w-1/2" /><Block className="h-2 w-full rounded-full" /><Block className="h-4 w-3/4" /></div><div className="flex gap-2"><Block className="h-11 w-2/5" /><Block className="h-11 flex-1" /></div></Panel>;
}
function BlogCard() {
  return <Panel className="space-y-4 !p-3"><Block className="aspect-video w-full" /><Block className="h-7 w-24 rounded-full" /><Block className="h-7 w-4/5" /><Lines count={3} /><div className="flex gap-3 border-t border-violet-100 pt-3"><Block className="h-4 flex-1" /><Block className="h-4 flex-1" /><Block className="h-4 flex-1" /></div></Panel>;
}
function Breadcrumb() { return <Block className="h-4 w-44 max-w-full" />; }
function DetailTabs() { return <Panel className="!p-3"><Chips count={5} /></Panel>; }

export function isPublicSkeleton(kind: string): kind is PublicSkeletonKind {
  return ["list", "needs-list", "campaigns", "blog-list", "article", "product-detail", "need-detail", "campaign-detail", "services", "categories", "search", "weekly", "home"].includes(kind);
}

export function PublicRouteSkeleton({ kind }: { kind: PublicSkeletonKind }) {
  switch (kind) {
    case "list":
      return <div data-skeleton-layout="products-grid" className="space-y-5"><div className="mx-auto flex min-h-[260px] max-w-3xl flex-col items-center justify-center gap-5 text-center sm:min-h-[340px]"><Block className="h-8 w-36" /><Block className="h-14 w-full sm:h-20" /><Block className="h-6 w-4/5" /><Block className="h-5 w-2/3" /><Chips count={3} /></div><Filters /><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"><Repeat count={5}>{() => <ProductCard />}</Repeat></div></div>;
    case "needs-list":
      return <div data-skeleton-layout="needs-grid" className="space-y-5"><SplitHero art="h-48 sm:h-72 lg:h-80" /><Filters /><Block className="h-7 w-40" /><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"><Repeat count={4}>{() => <NeedCard />}</Repeat></div></div>;
    case "campaigns":
      return <div data-skeleton-layout="campaign-grid" className="space-y-5"><SplitHero /><div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5"><Repeat count={5}>{() => <Panel><Block className="mb-3 h-6 w-20" /><Block className="h-4 w-2/3" /></Panel>}</Repeat></div><Filters /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"><Repeat count={4}>{() => <CampaignCard />}</Repeat></div></div>;
    case "blog-list":
      return <div data-skeleton-layout="magazine-grid" className="space-y-5"><SplitHero art="h-48 sm:h-72 lg:h-80" /><Filters /><div className="grid gap-4 min-[721px]:grid-cols-2 min-[1101px]:grid-cols-3"><Repeat count={3}>{() => <BlogCard />}</Repeat></div></div>;
    case "article":
      return <div data-skeleton-layout="article-reading" className="mx-auto space-y-5"><Breadcrumb /><Block className="h-10 w-4/5 sm:h-14" /><Block className="h-5 w-48" /><Lines count={2} /><Block className="aspect-[16/8.5] w-full rounded-3xl" /><Panel><Block className="mb-5 h-8 w-1/2" /><Lines count={5} /></Panel><Panel><Block className="mb-4 h-7 w-40" /><Block className="h-24 w-full" /></Panel></div>;
    case "product-detail":
      return <div data-skeleton-layout="product-gallery" className="space-y-4"><Breadcrumb /><div className="grid gap-4 lg:grid-cols-[430px_minmax(0,1fr)]"><Panel className="space-y-4"><div className="flex gap-3"><Block className="h-16 w-16 shrink-0" /><Block className="h-10 flex-1" /></div><Chips count={2} /><Lines /><MetricStrip count={2} /><Block className="h-12 w-full" /></Panel><Panel className="space-y-3"><Block className="aspect-video w-full" /><div className="grid grid-cols-4 gap-2"><Repeat count={4}>{() => <Block className="aspect-video w-full" />}</Repeat></div></Panel></div><DetailTabs /><div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]"><Panel><Lines count={5} /></Panel><Panel><Lines count={3} /></Panel></div></div>;
    case "need-detail":
      return <div data-skeleton-layout="need-problem" className="space-y-4"><Breadcrumb /><Panel className="space-y-4"><Chips count={2} /><Block className="h-12 w-4/5" /><Lines /><Block className="h-6 w-36" /><MetricStrip count={3} /><div className="flex gap-3"><Block className="h-12 flex-1" /><Block className="h-12 flex-1" /></div></Panel><div className="grid grid-cols-2 gap-2 lg:grid-cols-6"><Repeat count={6}>{() => <Panel><Block className="mb-2 h-6 w-3/4" /><Block className="h-4 w-1/2" /></Panel>}</Repeat></div><div className="grid gap-4 lg:grid-cols-2"><Panel><Block className="mb-4 h-7 w-1/2" /><Lines count={5} /></Panel><Panel><Block className="mb-4 h-7 w-2/3" /><Lines count={4} /></Panel></div></div>;
    case "campaign-detail":
      return <div data-skeleton-layout="campaign-funding" className="space-y-4"><Breadcrumb /><div className="grid gap-4 lg:grid-cols-[minmax(320px,420px)_minmax(0,1fr)]"><Panel className="space-y-4"><Chips count={2} /><Block className="h-10 w-full" /><Lines count={2} /><div data-skeleton-part="funding-progress" className="space-y-3"><Block className="h-8 w-3/4" /><Block className="h-3 w-full rounded-full" /></div><MetricStrip /><Block className="h-14 w-full" /></Panel><Panel className="space-y-3"><Block className="aspect-video w-full" /><div className="flex gap-2"><Repeat count={4}>{() => <Block className="h-14 w-20" />}</Repeat></div></Panel></div><DetailTabs /><Panel><Block className="mb-4 h-7 w-40" /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Repeat count={4}>{() => <Panel><Block className="mb-3 h-24 w-full" /><Lines count={2} /></Panel>}</Repeat></div></Panel></div>;
    case "services":
      return <div data-skeleton-layout="service-categories" className="space-y-5"><SplitHero /><Block className="h-8 w-48" /><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Repeat count={6}>{() => <Panel><div className="flex items-center gap-4"><Block className="h-24 w-24 shrink-0" /><div className="flex-1 space-y-3"><Block className="h-6 w-3/4" /><Lines count={2} /></div></div></Panel>}</Repeat></div><div className="grid gap-3 sm:grid-cols-3"><Repeat count={3}>{() => <Panel><Block className="mb-3 h-10 w-10" /><Lines count={2} /></Panel>}</Repeat></div></div>;
    case "categories":
      return <div data-skeleton-layout="category-explorer" className="space-y-5"><SplitHero art="h-48 sm:h-64" /><Panel><Chips count={3} /><Block className="my-4 h-12 w-full" /><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"><Repeat count={8}>{() => <Panel className="space-y-3"><Block className="h-12 w-12" /><Block className="h-5 w-4/5" /></Panel>}</Repeat></div></Panel></div>;
    case "search":
      return <div data-skeleton-layout="search-results" className="space-y-5"><SplitHero art="h-36 sm:h-48" /><Filters /><div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]"><div className="space-y-4"><Panel><Block className="mb-4 h-7 w-1/2" /><div className="flex gap-3"><Block className="h-24 w-24 shrink-0" /><div className="flex-1"><Lines /></div></div></Panel><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><Repeat count={3}>{() => <ProductCard />}</Repeat></div></div><Panel className="hidden space-y-5 lg:block"><Block className="h-6 w-28" /><Repeat count={4}>{() => <Block className="h-11 w-full" />}</Repeat></Panel></div></div>;
    case "weekly":
      return <div data-skeleton-layout="weekly-ranking" className="space-y-5"><SplitHero /><Panel className="space-y-4"><Block className="h-8 w-40" /><Chips count={3} /><div className="grid gap-4 md:grid-cols-3"><Repeat count={3}>{(i) => <Panel className="space-y-4"><Block className="h-10 w-10 rounded-full" /><Block className={i === 0 ? "h-44 w-full" : "h-36 w-full"} /><Block className="h-6 w-3/4" /><MetricStrip /></Panel>}</Repeat></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><Repeat count={5}>{() => <Panel><Lines count={2} /></Panel>}</Repeat></div></Panel></div>;
    case "home":
      return (
        <div data-skeleton-layout="home-discovery" className={homeHeroSpacing}>
          <HomeHeroColumns visual={<Block className="absolute inset-0 rounded-3xl" />}>
            <Block className="mb-3 h-11 w-72 max-w-full rounded-full bg-amber-100! sm:mb-4 sm:h-12 xl:mb-5" />
            <div className="flex w-full max-w-[760px] flex-col items-center gap-3 xl:max-w-[640px] xl:items-start">
              <Block className="h-7 w-full sm:h-10 lg:h-12" />
              <Block className="h-7 w-4/5 sm:h-10 lg:h-12" />
              <Block className="h-7 w-2/3 min-[420px]:hidden xl:block xl:h-12" />
            </div>
            <div className="mt-5 flex w-full max-w-[720px] flex-col items-center gap-3 sm:mt-6 xl:max-w-[600px] xl:items-start">
              <Block className="h-4 w-full sm:h-5" />
              <Block className="h-4 w-11/12 sm:h-5" />
              <Block className="h-4 w-4/5 sm:h-5" />
              <Block className="h-4 w-2/3 sm:hidden" />
            </div>
            <div className={homeHeroActions}>
              <Block className="min-h-[58px] flex-1 rounded-2xl sm:min-h-[64px]" />
              <Block className="min-h-[58px] flex-1 rounded-2xl sm:min-h-[64px]" />
            </div>
          </HomeHeroColumns>
        </div>
      );
  }
}
