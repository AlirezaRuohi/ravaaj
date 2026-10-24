"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  CircleUserRound,
  ExternalLink,
  Globe2,
  Info,
  LayoutGrid,
  Lightbulb,
  MapPin,
  Package,
  Rocket,
  Settings2,
  Sparkles,
  Tag,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { UserAvatar } from "@/components/UserAvatar";
import { EntityBreadcrumb } from "@/components/shared/EntityBreadcrumb";
import MakerFollowButton from "@/components/workspaces/MakerFollowButton";
import { PlusBadge } from "@/components/identity/PlusBadge";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { useProductCardAnalytics } from "@/lib/hooks/useProductCardAnalytics";
import type {
  PublicMakerProfileData,
  PublicMakerRecentActivity,
} from "@/lib/public-profiles/types";

type MakerTabId = "overview" | "products" | "campaigns" | "needs" | "team" | "about";

type MakerProfileClientProps = {
  profile: PublicMakerProfileData;
  linkedTeamMemberCount: number;
};

const OVERVIEW_ITEM_LIMIT = 3;
const OVERVIEW_TEAM_LIMIT = 4;
const OVERVIEW_ACTIVITY_LIMIT = 6;

const numberFa = new Intl.NumberFormat("fa-IR");

const tabItems: Array<{ id: MakerTabId; label: string; icon: LucideIcon }> = [
  { id: "overview", label: "نمای کلی", icon: LayoutGrid },
  { id: "products", label: "محصولات", icon: Package },
  { id: "campaigns", label: "همراهی‌ها", icon: Rocket },
  { id: "needs", label: "نیازها", icon: Lightbulb },
  { id: "team", label: "تیم", icon: Users },
  { id: "about", label: "معرفی", icon: Info },
];

const makerTypeLabels: Record<string, string> = {
  startup: "استارتاپ",
  company: "شرکت",
  brand: "برند",
  team: "تیم",
  other: "کسب‌وکار",
};

const socialLabels: Record<string, string> = {
  instagram: "اینستاگرام",
  linkedin: "لینکدین",
  github: "گیت‌هاب",
  x: "X",
  telegram: "تلگرام",
  youtube: "یوتیوب",
  aparat: "آپارات",
  other: "لینک دیگر",
};

const activityLabels: Record<PublicMakerRecentActivity["type"], { label: string; icon: LucideIcon }> = {
  product_published: { label: "محصول تازه منتشر شد", icon: Package },
  need_published: { label: "نیاز تازه منتشر شد", icon: Lightbulb },
  campaign_started: { label: "همراهی تازه آغاز شد", icon: Rocket },
  campaign_update_published: { label: "به‌روزرسانی همراهی منتشر شد", icon: Activity },
};

export default function MakerProfileClient({ profile, linkedTeamMemberCount }: MakerProfileClientProps) {
  const [activeTab, setActiveTab] = useState<MakerTabId>("overview");
  const maker = profile.maker;
  const kind = maker.type === "organization"
    ? makerTypeLabels[maker.organizationType ?? "other"] ?? "کسب‌وکار"
    : "سازنده مستقل";

  const selectTab = (tab: MakerTabId) => {
    setActiveTab(tab);
    window.requestAnimationFrame(() => {
      document.getElementById("maker-tab-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowLeft") nextIndex = (index + 1) % tabItems.length;
    if (event.key === "ArrowRight") nextIndex = (index - 1 + tabItems.length) % tabItems.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabItems.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = tabItems[nextIndex];
    selectTab(nextTab.id);
    document.getElementById(`maker-tab-${nextTab.id}`)?.focus();
  };

  return (
    <main dir="rtl" lang="fa" className="min-h-screen bg-[#fbfaff] pb-16 text-right text-slate-950">
      <div className="mx-auto max-w-[1500px] px-3 pb-8 pt-8 sm:px-5 sm:pt-10 lg:px-8">
        <EntityBreadcrumb
          className="mb-4 sm:mb-5"
          items={[
            { label: "خانه", href: "/" },
            { label: "سازندگان", href: "/search" },
            { label: maker.displayName },
          ]}
        />

        <MakerHero
          profile={profile}
          kind={kind}
        />

        <StatsStrip profile={profile} />

        <section id="maker-profile-content" className="mt-5 sm:mt-6" aria-label="محتوای پروفایل سازنده">
          <div
            role="tablist"
            aria-label="بخش‌های پروفایل سازنده"
            className="sticky top-3 z-20 rounded-[24px] border border-violet-100 bg-white/95 p-1.5 shadow-[0_16px_45px_rgba(76,29,149,0.08)] backdrop-blur"
          >
            <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex min-w-max items-center gap-1">
                {tabItems.map((tab, index) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  const count = tabCount(tab.id, profile);
                  return (
                    <button
                      key={tab.id}
                      id={`maker-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls={`maker-panel-${tab.id}`}
                      tabIndex={active ? 0 : -1}
                      onClick={() => selectTab(tab.id)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                      className={active
                        ? "inline-flex h-11 items-center gap-2 rounded-[18px] bg-gradient-to-l from-violet-700 to-purple-500 px-4 text-xs font-black text-white shadow-[0_10px_24px_rgba(109,40,217,.2)] transition sm:px-5"
                        : "inline-flex h-11 items-center gap-2 rounded-[18px] px-4 text-xs font-black text-slate-500 transition hover:bg-violet-50 hover:text-violet-700 sm:px-5"}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {tab.label}
                      {count !== null ? (
                        <span className={active ? "rounded-full bg-white/20 px-2 py-0.5 text-[10px]" : "rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500"}>
                          {numberFa.format(count)}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div
            id="maker-tab-panel"
            className="scroll-mt-24 pt-5 sm:pt-6"
          >
            <div
              id={`maker-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`maker-tab-${activeTab}`}
              tabIndex={0}
              className="focus:outline-none"
            >
              {renderActiveTab(activeTab, profile, linkedTeamMemberCount, selectTab)}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function MakerHero({ profile, kind }: { profile: PublicMakerProfileData; kind: string }) {
  const maker = profile.maker;
  const showFollow = !profile.viewerState.loggedIn || profile.viewerState.canFollow || profile.viewerState.following;

  return (
    <section className="relative overflow-hidden rounded-[34px] border border-violet-100 bg-white shadow-[0_24px_80px_rgba(76,29,149,0.08)]">
      <div className="relative h-36 overflow-hidden bg-[radial-gradient(circle_at_78%_16%,rgba(124,58,237,.32),transparent_35%),radial-gradient(circle_at_15%_0%,rgba(250,204,21,.18),transparent_30%),linear-gradient(120deg,#ede9fe,#faf5ff)] sm:h-48">
        {maker.coverImageUrl ? (
          <RuntimeImage
            src={maker.coverImageUrl}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 opacity-60 [background-image:linear-gradient(135deg,rgba(255,255,255,.26)_25%,transparent_25%,transparent_50%,rgba(255,255,255,.26)_50%,rgba(255,255,255,.26)_75%,transparent_75%,transparent)] [background-size:42px_42px]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/20 via-transparent to-white/10" />
      </div>

      <div className="relative px-5 pb-6 sm:px-8 sm:pb-8">
        <div className="-mt-12 flex flex-col gap-5 md:-mt-14 md:flex-row md:items-end md:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end">
            <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-[30px] border-4 border-white bg-violet-50 shadow-[0_18px_46px_rgba(76,29,149,0.18)] sm:h-28 sm:w-28">
              {maker.avatarUrl ? (
                <UserAvatar avatar={maker.avatarUrl} name={maker.displayName} className="h-full w-full" />
              ) : maker.type === "organization" ? (
                <Building2 className="h-10 w-10 text-violet-700" aria-hidden="true" />
              ) : (
                <Users className="h-10 w-10 text-violet-700" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-4xl">{maker.displayName}</h1>
                {maker.plusBadge ? <PlusBadge /> : null}
                {maker.verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black text-emerald-700 ring-1 ring-emerald-100">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> تأییدشده
                  </span>
                ) : null}
              </div>
              {maker.type === "organization" ? (
                <p className="mt-1 text-xs font-black text-violet-700">{kind}{maker.industry ? ` · ${maker.industry}` : ""}</p>
              ) : null}
              {maker.headline ? <p className="mt-3 max-w-3xl text-sm font-bold leading-7 text-slate-600 sm:text-base">{maker.headline}</p> : null}
              {maker.bio ? <p className="mt-3 line-clamp-5 max-w-3xl whitespace-pre-line text-sm font-semibold leading-7 text-slate-600">{maker.bio}</p> : null}
              {maker.publicLocation ? (
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500">
                  <MapPin className="h-4 w-4 text-violet-600" aria-hidden="true" />{maker.publicLocation}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 md:justify-end">
            {showFollow ? (
              <MakerFollowButton
                slug={maker.slug}
                initialActive={profile.viewerState.following}
                initialCount={profile.followers}
              />
            ) : null}
            {profile.viewerState.canManage ? (
              <Link href="/me/workspaces" className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 no-underline transition hover:-translate-y-0.5 hover:bg-violet-50">
                <Settings2 className="h-4 w-4" aria-hidden="true" /> مدیریت پروفایل
              </Link>
            ) : null}
            {maker.websiteUrl ? (
              <a href={maker.websiteUrl} target="_blank" rel="ugc nofollow noopener noreferrer" referrerPolicy="no-referrer" className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 no-underline transition hover:-translate-y-0.5 hover:bg-violet-50">
                <ExternalLink className="h-4 w-4" aria-hidden="true" /> وب‌سایت
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function StatsStrip({ profile }: { profile: PublicMakerProfileData }) {
  const stats: Array<{ label: string; value: number; icon: LucideIcon }> = [
    { label: "محصول", value: profile.stats.products, icon: Package },
    { label: "همراهی", value: profile.stats.campaigns, icon: Rocket },
    { label: "نیاز", value: profile.stats.needs, icon: Lightbulb },
    { label: "همکار", value: profile.stats.team, icon: Users },
    { label: "دنبال‌کننده", value: profile.stats.followers, icon: CircleUserRound },
  ];

  return (
    <dl className="mt-4 grid grid-cols-2 gap-2 rounded-[28px] border border-violet-100 bg-white p-2.5 shadow-sm sm:mt-5 sm:grid-cols-5 sm:gap-0 sm:p-3">
      {stats.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <div key={stat.label} className={`flex items-center gap-3 rounded-2xl px-3 py-3 sm:justify-center sm:rounded-none sm:px-4 ${index > 0 ? "sm:border-r sm:border-violet-50" : ""}`}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Icon className="h-4.5 w-4.5" aria-hidden="true" /></span>
            <div className="flex flex-col"><dt className="order-2 mt-0.5 text-[10px] font-black text-slate-400">{stat.label}</dt><dd className="order-1 text-lg font-black text-slate-950">{numberFa.format(stat.value)}</dd></div>
          </div>
        );
      })}
    </dl>
  );
}

function renderActiveTab(
  activeTab: MakerTabId,
  profile: PublicMakerProfileData,
  linkedTeamMemberCount: number,
  onTabChange: (tab: MakerTabId) => void,
) {
  if (activeTab === "products") return <ProductsGrid items={profile.products} />;
  if (activeTab === "campaigns") return <CampaignsGrid items={profile.campaigns} />;
  if (activeTab === "needs") return <NeedsGrid items={profile.needs} />;
  if (activeTab === "team") return <TeamGrid items={profile.team} linkedCount={linkedTeamMemberCount} />;
  if (activeTab === "about") return <AboutPanel profile={profile} />;
  return <OverviewPanel profile={profile} onTabChange={onTabChange} />;
}

function OverviewPanel({ profile, onTabChange }: { profile: PublicMakerProfileData; onTabChange: (tab: MakerTabId) => void }) {
  const hasPublishedContent = profile.products.length + profile.campaigns.length + profile.needs.length > 0;

  return (
    <div className="space-y-6">
      {!hasPublishedContent && profile.team.length === 0 && profile.recentActivity.length === 0 ? (
        <EmptyState icon={Sparkles} title="این پروفایل تازه شروع کرده است" description="محتوای عمومی این سازنده پس از انتشار در همین صفحه دیده می‌شود." />
      ) : null}

      {profile.products.length ? (
        <OverviewSection title="محصولات شاخص" icon={Package} count={profile.products.length} onShowAll={() => onTabChange("products")}>
          <ProductsGrid items={profile.products.slice(0, OVERVIEW_ITEM_LIMIT)} compact />
        </OverviewSection>
      ) : null}

      {profile.campaigns.length ? (
        <OverviewSection title="همراهی‌های فعال و اخیر" icon={Rocket} count={profile.campaigns.length} onShowAll={() => onTabChange("campaigns")}>
          <CampaignsGrid items={profile.campaigns.slice(0, OVERVIEW_ITEM_LIMIT)} compact />
        </OverviewSection>
      ) : null}

      {profile.needs.length ? (
        <OverviewSection title="نیازهای اخیر" icon={Lightbulb} count={profile.needs.length} onShowAll={() => onTabChange("needs")}>
          <NeedsGrid items={profile.needs.slice(0, OVERVIEW_ITEM_LIMIT)} compact />
        </OverviewSection>
      ) : null}

      {profile.team.length ? (
        <OverviewSection title="تیم" icon={Users} count={profile.team.length} onShowAll={() => onTabChange("team")}>
          <TeamGrid items={profile.team.slice(0, OVERVIEW_TEAM_LIMIT)} compact />
        </OverviewSection>
      ) : null}

      {profile.recentActivity.length ? (
        <OverviewSection title="فعالیت اخیر" icon={Activity} count={profile.recentActivity.length}>
          <ActivityList items={profile.recentActivity.slice(0, OVERVIEW_ACTIVITY_LIMIT)} />
        </OverviewSection>
      ) : null}
    </div>
  );
}

function OverviewSection({ title, icon: Icon, count, onShowAll, children }: { title: string; icon: LucideIcon; count: number; onShowAll?: () => void; children: ReactNode }) {
  return (
    <section className="rounded-[30px] border border-violet-100 bg-white p-4 shadow-sm sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Icon className="h-5 w-5" aria-hidden="true" /></span>
          <div><h2 className="text-base font-black text-slate-950 sm:text-lg">{title}</h2><p className="mt-0.5 text-[10px] font-bold text-slate-400">{numberFa.format(count)} مورد عمومی</p></div>
        </div>
        {onShowAll ? (
          <button type="button" onClick={onShowAll} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-50">
            مشاهده همه <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function MakerProductCard({ item }: { item: PublicMakerProfileData["products"][number] }) {
  const { setAnalyticsNode, trackClick } = useProductCardAnalytics({
    productId: item.id,
    productSlug: item.slug,
    placement: "maker",
    placementId: "maker-products",
  });
  return (
    <Link
      ref={setAnalyticsNode}
      href={`/products/${encodeURIComponent(item.slug)}`}
      onClick={trackClick}
      onAuxClick={trackClick}
      data-product-id={item.id}
      data-product-placement="maker"
      data-product-placement-id="maker-products"
      className="group overflow-hidden rounded-[24px] border border-violet-100 bg-[#fdfcff] no-underline transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-lg"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-violet-50">
        {item.coverImage ? <RuntimeImage src={item.coverImage} alt={item.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /> : <div className="grid h-full place-items-center"><Package className="h-9 w-9 text-violet-300" aria-hidden="true" /></div>}
        {item.category ? <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-black text-violet-700 shadow-sm backdrop-blur">{item.category}</span> : null}
      </div>
      <div className="p-4"><h3 className="line-clamp-1 text-sm font-black text-slate-900">{item.title}</h3><p className="mt-2 line-clamp-2 min-h-12 text-xs font-semibold leading-6 text-slate-500">{item.tagline || item.description || "مشاهده محصول در رواج"}</p><span className="mt-3 inline-flex items-center gap-1 text-[11px] font-black text-violet-700">مشاهده محصول <ArrowLeft className="h-3.5 w-3.5 transition group-hover:-translate-x-1" aria-hidden="true" /></span></div>
    </Link>
  );
}

function ProductsGrid({ items, compact = false }: { items: PublicMakerProfileData["products"]; compact?: boolean }) {
  if (!items.length) return <EmptyState icon={Package} title="هنوز محصول عمومی ندارد" description="محصولات تأییدشده و منتشرشده اینجا نمایش داده می‌شوند." />;
  return (
    <div className={compact ? "grid gap-3 md:grid-cols-3" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"}>
      {items.map((item) => <MakerProductCard key={item.id} item={item} />)}
    </div>
  );
}

export function CampaignsGrid({ items, compact = false }: { items: PublicMakerProfileData["campaigns"]; compact?: boolean }) {
  if (!items.length) return <EmptyState icon={Rocket} title="هنوز همراهی عمومی ندارد" description="همراهی‌های فعال و منتشرشده اینجا نمایش داده می‌شوند." />;
  return (
    <div className={compact ? "grid gap-3 md:grid-cols-3" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"}>
      {items.map((item) => {
        const progress = item.targetAmount && item.targetAmount > 0 ? Math.min(100, Math.max(0, Math.round((item.currentAmount / item.targetAmount) * 100))) : null;
        return (
          <Link key={item.id} href={`/hamrahi/${encodeURIComponent(item.slug)}`} className="group rounded-[24px] border border-violet-100 bg-white p-4 no-underline transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-lg">
            <div className="flex items-start justify-between gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Rocket className="h-5 w-5" aria-hidden="true" /></span><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black text-emerald-700">{campaignStatusLabel(item.lifecycleStatus)}</span></div>
            <h3 className="mt-4 line-clamp-1 text-sm font-black text-slate-900">{item.title}</h3>
            <p className="mt-2 line-clamp-2 min-h-12 text-xs font-semibold leading-6 text-slate-500">{item.summary || "مشاهده جزئیات این همراهی در رواج"}</p>
            <div className="mt-4 border-t border-violet-50 pt-3"><div className="flex items-center justify-between gap-3 text-[10px] font-black"><span className="text-violet-700">{numberFa.format(item.currentAmount)} تومان</span><span className="text-slate-400">{numberFa.format(item.supporterCount)} همراه</span></div>{progress !== null ? <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-violet-50"><div className="h-full rounded-full bg-gradient-to-l from-violet-700 to-fuchsia-500" style={{ width: `${progress}%` }} /></div> : null}</div>
          </Link>
        );
      })}
    </div>
  );
}

export function NeedsGrid({ items, compact = false }: { items: PublicMakerProfileData["needs"]; compact?: boolean }) {
  if (!items.length) return <EmptyState icon={Lightbulb} title="هنوز نیاز عمومی ندارد" description="نیازهای تأییدشده و منتشرشده اینجا نمایش داده می‌شوند." />;
  return (
    <div className={compact ? "grid gap-3 md:grid-cols-3" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"}>
      {items.map((item) => (
        <Link key={item.id} href={`/needs/${encodeURIComponent(item.slug)}`} className="group rounded-[24px] border border-violet-100 bg-white p-4 no-underline transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-lg">
          <div className="flex items-center justify-between gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-50 text-amber-600"><Lightbulb className="h-5 w-5" aria-hidden="true" /></span>{item.category ? <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-black text-slate-500"><Tag className="h-3 w-3" aria-hidden="true" />{item.category}</span> : null}</div>
          <h3 className="mt-4 line-clamp-1 text-sm font-black text-slate-900">{item.title}</h3><p className="mt-2 line-clamp-3 min-h-[4.5rem] text-xs font-semibold leading-6 text-slate-500">{item.description}</p>
          <div className="mt-3 flex items-center justify-between border-t border-violet-50 pt-3 text-[10px] font-black text-slate-400"><span>{numberFa.format(item.wantsCount)} علاقه‌مند</span><span>{numberFa.format(item.followerCount)} دنبال‌کننده</span></div>
        </Link>
      ))}
    </div>
  );
}

function TeamGrid({ items, linkedCount, compact = false }: { items: PublicMakerProfileData["team"]; linkedCount?: number; compact?: boolean }) {
  if (!items.length) return <EmptyState icon={Users} title="هنوز همکار عمومی معرفی نشده است" description="فقط اعضایی که خودشان و مدیر تیم با نمایش عمومی موافقت کرده‌اند اینجا دیده می‌شوند." />;
  return (
    <div>
      {!compact && linkedCount !== undefined && linkedCount > 0 ? <p className="mb-4 text-xs font-bold text-slate-400">{numberFa.format(linkedCount)} عضو دارای مقصد عمومی قابل مشاهده است.</p> : null}
      <div className={compact ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-4" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"}>
        {items.map((member) => {
          const card = (
            <article className="h-full rounded-[24px] border border-violet-100 bg-white p-4 text-right transition group-hover:-translate-y-0.5 group-hover:border-violet-200 group-hover:shadow-lg">
              <div className="flex items-start gap-3"><IdentityAvatar avatar={member.avatarUrl} name={member.displayName} plusBadge={member.plusBadge} className="h-14 w-14" avatarClassName="rounded-2xl bg-violet-50 text-sm font-black text-violet-700" imgClassName="h-full w-full object-cover" /><div className="min-w-0 flex-1"><h3 className="truncate text-sm font-black text-slate-900">{member.displayName}</h3><p className="mt-1 text-xs font-black text-violet-700">{member.publicTitle}</p><span className="mt-2 inline-flex rounded-full bg-slate-50 px-2 py-1 text-[9px] font-black text-slate-500">{member.memberType === "registered" ? "عضو رواج" : "همکار خارجی"}</span></div></div>
              {member.publicBio ? <p className="mt-3 line-clamp-3 text-xs font-semibold leading-6 text-slate-500">{member.publicBio}</p> : null}
              {member.destination ? <span className="mt-4 inline-flex items-center gap-1 text-[10px] font-black text-violet-700">{destinationLabel(member.destination.kind)} <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /></span> : null}
            </article>
          );
          if (!member.destination) return <div key={member.id} className="group">{card}</div>;
          if (member.destination.kind === "internal") return <Link key={member.id} href={member.destination.href} className="group no-underline">{card}</Link>;
          return <a key={member.id} href={member.destination.href} target="_blank" rel="ugc nofollow noopener noreferrer" referrerPolicy="no-referrer" className="group no-underline">{card}</a>;
        })}
      </div>
    </div>
  );
}

function ActivityList({ items }: { items: PublicMakerRecentActivity[] }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-2">
      {items.map((item) => {
        const meta = activityLabels[item.type];
        const Icon = meta.icon;
        return (
          <li key={item.id}>
            <Link href={activityHref(item)} className="group flex h-full items-start gap-3 rounded-[20px] border border-violet-50 bg-[#fdfcff] p-3.5 no-underline transition hover:border-violet-200 hover:bg-white">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Icon className="h-4.5 w-4.5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1"><span className="block text-[10px] font-black text-violet-700">{meta.label}</span><strong className="mt-1 line-clamp-1 block text-xs font-black text-slate-800">{item.title}</strong>{item.parentTitle ? <span className="mt-1 block truncate text-[10px] font-bold text-slate-400">{item.parentTitle}</span> : null}<span className="mt-2 inline-flex items-center gap-1 text-[9px] font-bold text-slate-400"><CalendarDays className="h-3 w-3" aria-hidden="true" />{formatDate(item.occurredAt)}</span></span>
              <ArrowLeft className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition group-hover:-translate-x-1 group-hover:text-violet-600" aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function AboutPanel({ profile }: { profile: PublicMakerProfileData }) {
  const maker = profile.maker;
  const hasDetails = Boolean(maker.bio || maker.publicLocation || maker.websiteUrl || profile.specialties.length || profile.socialLinks.length);
  if (!hasDetails) return <EmptyState icon={Info} title="هنوز معرفی عمومی تکمیل نشده است" description="این بخش فقط اطلاعاتی را نشان می‌دهد که سازنده برای انتشار عمومی انتخاب کرده است." />;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="rounded-[30px] border border-violet-100 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex items-center gap-2.5"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Info className="h-5 w-5" aria-hidden="true" /></span><h2 className="text-lg font-black text-slate-950">درباره {maker.displayName}</h2></div>
        {maker.bio ? <p className="mt-5 whitespace-pre-line text-sm font-semibold leading-8 text-slate-600 sm:text-[15px]">{maker.bio}</p> : <p className="mt-5 text-sm font-bold text-slate-400">توضیح عمومی ثبت نشده است.</p>}
        {profile.specialties.length ? <div className="mt-6 border-t border-violet-50 pt-5"><h3 className="flex items-center gap-2 text-sm font-black text-slate-800"><Sparkles className="h-4 w-4 text-violet-600" aria-hidden="true" /> تخصص‌ها</h3><div className="mt-3 flex flex-wrap gap-2">{profile.specialties.map((specialty) => <span key={specialty} className="rounded-full border border-violet-100 bg-violet-50/70 px-3 py-2 text-[11px] font-black text-violet-700">{specialty}</span>)}</div></div> : null}
      </section>

      <aside className="rounded-[30px] border border-violet-100 bg-[linear-gradient(145deg,#ffffff,#faf7ff)] p-5 shadow-sm sm:p-6">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-100 text-violet-700"><Globe2 className="h-5 w-5" aria-hidden="true" /></span>
        <h2 className="mt-4 text-base font-black text-slate-950">راه‌های ارتباط عمومی</h2>
        <div className="mt-4 space-y-2">
          {maker.publicLocation ? <p className="flex items-center gap-2 rounded-2xl bg-white px-3 py-3 text-xs font-bold text-slate-600 ring-1 ring-violet-50"><MapPin className="h-4 w-4 text-violet-600" aria-hidden="true" />{maker.publicLocation}</p> : null}
          {maker.websiteUrl ? <ExternalAboutLink href={maker.websiteUrl} label="وب‌سایت رسمی" /> : null}
          {profile.socialLinks.map((social) => <ExternalAboutLink key={`${social.kind}-${social.url}`} href={social.url} label={socialLabels[social.kind] ?? "لینک عمومی"} />)}
        </div>
        <p className="mt-5 border-t border-violet-100 pt-4 text-[10px] font-bold leading-6 text-slate-400">لینک‌های خارجی محتوای عمومی سازنده هستند و خارج از رواج باز می‌شوند.</p>
      </aside>
    </div>
  );
}

function ExternalAboutLink({ href, label }: { href: string; label: string }) {
  return <a href={href} target="_blank" rel="ugc nofollow noopener noreferrer" referrerPolicy="no-referrer" className="group flex items-center justify-between gap-3 rounded-2xl bg-white px-3 py-3 text-xs font-black text-violet-700 no-underline ring-1 ring-violet-50 transition hover:ring-violet-200"><span className="inline-flex items-center gap-2"><Globe2 className="h-4 w-4" aria-hidden="true" />{label}</span><ExternalLink className="h-3.5 w-3.5 text-slate-300 transition group-hover:text-violet-600" aria-hidden="true" /></a>;
}

function EmptyState({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return (
    <div className="rounded-[28px] border border-dashed border-violet-200 bg-white/70 px-5 py-10 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-500"><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <h2 className="mt-4 text-sm font-black text-slate-800">{title}</h2><p className="mx-auto mt-2 max-w-md text-xs font-semibold leading-6 text-slate-400">{description}</p>
    </div>
  );
}

function tabCount(tab: MakerTabId, profile: PublicMakerProfileData) {
  if (tab === "products") return profile.stats.products;
  if (tab === "campaigns") return profile.stats.campaigns;
  if (tab === "needs") return profile.stats.needs;
  if (tab === "team") return profile.stats.team;
  return null;
}

function destinationLabel(kind: "internal" | "portfolio" | "website") {
  if (kind === "internal") return "مشاهده پروفایل در رواج";
  if (kind === "portfolio") return "مشاهده نمونه‌کار";
  return "مشاهده وب‌سایت";
}

function campaignStatusLabel(status: string) {
  const labels: Record<string, string> = { active: "فعال", successful: "موفق", completed: "تکمیل‌شده", ended: "پایان‌یافته", building: "در حال ساخت", stopped: "متوقف" };
  return labels[status] ?? "منتشرشده";
}

function activityHref(item: PublicMakerRecentActivity) {
  if (item.entityType === "product") return `/products/${encodeURIComponent(item.slug)}`;
  if (item.entityType === "need") return `/needs/${encodeURIComponent(item.slug)}`;
  return `/hamrahi/${encodeURIComponent(item.slug)}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "تاریخ نامشخص" : date.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
}
