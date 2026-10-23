"use client";

import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  Award,
  BadgeCheck,
  Building2,
  ExternalLink,
  Globe2,
  Mail,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import CreatorDiscussionsTab from "@/components/creator/CreatorDiscussionsTab";
import { apiToProduct, ProductCard } from "@/app/products/ProductListClient";
import { CampaignsGrid, NeedsGrid } from "@/app/makers/[slug]/MakerProfileClient";
import type { CreatorDiscussion } from "@/lib/data/creator-discussions";
import type { ProductSummary } from "@/lib/data/products";
import type { PublicMakerProfileData } from "@/lib/public-profiles/types";

export type CreatorBadgeKind = "license" | "badge" | "award";

export type CreatorBadge = {
  label: string;
  description: string;
  kind: CreatorBadgeKind;
  /** تصویر نشان/مجوز (اگر سازنده برای محصولش بارگذاری کرده باشد). */
  imageUrl?: string;
};

type CreatorTabId = "products" | "campaigns" | "needs" | "badges" | "discussions";

type CreatorPageClientProps = {
  profile: PublicMakerProfileData;
  products: ProductSummary[];
  discussions: CreatorDiscussion[];
  badges: CreatorBadge[];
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

const makerTypeLabels: Record<string, string> = {
  startup: "استارتاپ",
  company: "شرکت",
  brand: "برند",
  team: "تیم",
  other: "کسب‌وکار",
};

const badgeKindLabels: Record<CreatorBadgeKind, string> = {
  license: "مجوز",
  badge: "نشان",
  award: "افتخار",
};

const badgeKindIcons: Record<CreatorBadgeKind, LucideIcon> = {
  license: ShieldCheck,
  badge: BadgeCheck,
  award: Award,
};

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export default function CreatorPageClient({
  profile,
  products,
  discussions,
  badges,
}: CreatorPageClientProps) {
  const maker = profile.maker;
  const productCards = useMemo(() => products.map(apiToProduct), [products]);

  // تب‌های خالی نمایش داده نمی‌شوند؛ فقط «گفت‌وگوها» همیشه هست.
  const tabs = useMemo(() => {
    const items: Array<{ id: CreatorTabId; label: string }> = [];
    if (productCards.length) items.push({ id: "products", label: "محصولات" });
    if (profile.campaigns.length) items.push({ id: "campaigns", label: "همراهی‌ها" });
    if (profile.needs.length) items.push({ id: "needs", label: "نیازها" });
    if (badges.length) items.push({ id: "badges", label: "نشان و مجوزها" });
    items.push({ id: "discussions", label: "گفت‌وگوها" });
    return items;
  }, [badges.length, productCards.length, profile.campaigns.length, profile.needs.length]);

  const [activeTab, setActiveTab] = useState<CreatorTabId>(tabs[0]?.id ?? "discussions");

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowLeft") nextIndex = (index + 1) % tabs.length;
    if (event.key === "ArrowRight") nextIndex = (index - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabs.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = tabs[nextIndex];
    setActiveTab(nextTab.id);
    document.getElementById(`creator-tab-${nextTab.id}`)?.focus();
  };

  const socialLinks = useMemo(
    () => [...profile.socialLinks].sort((a, b) => Number(b.kind === "linkedin") - Number(a.kind === "linkedin")),
    [profile.socialLinks],
  );

  const sectionTitle =
    activeTab === "products"
      ? `محصولات ${maker.displayName}`
      : activeTab === "campaigns"
        ? `همراهی‌های ${maker.displayName}`
        : activeTab === "needs"
          ? `نیازهای ${maker.displayName}`
          : activeTab === "badges"
            ? `نشان‌ها و مجوزهای ${maker.displayName}`
            : `گفت‌وگوهای ${maker.displayName}`;

  return (
    <div dir="rtl" lang="fa" className="w-full pb-10 text-right text-slate-950">
      <div className="mx-auto mt-17 w-full max-w-[1500px] px-3 pt-4 sm:px-5 sm:pt-6 lg:px-8 lg:pt-8">
        <CreatorHero
          profile={profile}
          socialLinks={socialLinks}
          onOpenDiscussions={() => setActiveTab("discussions")}
        />

        <nav
          role="tablist"
          aria-label="بخش‌های سازنده"
          className="mt-6 flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 pb-2 shadow-[0_12px_32px_rgba(88,28,135,0.05)] [scrollbar-color:#a78bfa_#f1f5f9] [scrollbar-width:thin] sm:mt-7 sm:rounded-3xl sm:p-2 sm:shadow-[0_16px_45px_rgba(88,28,135,0.06)] sm:[scrollbar-width:none] sm:[&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab, index) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`creator-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`creator-panel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={cn(
                  "h-10 shrink-0 cursor-pointer rounded-xl px-4 text-xs font-black transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-violet-100 sm:h-11 sm:rounded-2xl sm:px-5 sm:text-sm",
                  active
                    ? "bg-violet-600 text-white shadow-[0_10px_24px_rgba(109,40,217,0.18)]"
                    : "text-slate-500 hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <section
          id="creator-tab-panel"
          className="mt-6 rounded-[1.5rem] border border-slate-200 bg-white p-4 shadow-[0_14px_38px_rgba(88,28,135,0.05)] sm:mt-7 sm:rounded-[1.75rem] sm:p-5 sm:shadow-[0_18px_55px_rgba(88,28,135,0.06)] lg:p-6"
        >
          <h2 className="mb-4 text-xl font-black tracking-[-0.02em] text-slate-950 sm:mb-5 sm:text-2xl">
            {sectionTitle}
          </h2>

          <div
            id={`creator-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`creator-tab-${activeTab}`}
            tabIndex={0}
            className="focus:outline-none"
          >
            {activeTab === "products" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
                {productCards.map((product) => (
                  <ProductCard key={product.slug} product={product} placement="maker" />
                ))}
              </div>
            ) : null}

            {activeTab === "campaigns" ? <CampaignsGrid items={profile.campaigns} /> : null}

            {activeTab === "needs" ? <NeedsGrid items={profile.needs} /> : null}

            {activeTab === "badges" ? <BadgesGrid badges={badges} /> : null}

            {activeTab === "discussions" ? <CreatorDiscussionsTab slug={maker.slug} discussions={discussions} /> : null}
          </div>
        </section>
      </div>
    </div>
  );
}

function CreatorHero({
  profile,
  socialLinks,
  onOpenDiscussions,
}: {
  profile: PublicMakerProfileData;
  socialLinks: PublicMakerProfileData["socialLinks"];
  onOpenDiscussions: () => void;
}) {
  const maker = profile.maker;
  const kind = maker.type === "organization"
    ? makerTypeLabels[maker.organizationType ?? "other"] ?? "کسب‌وکار"
    : "سازنده مستقل";
  const kindLine = [kind, maker.industry].filter(Boolean).join(" · ");
  const subtitle = maker.headline || kindLine;

  return (
    <section className="rounded-[1.5rem] border border-slate-200 bg-white p-5 shadow-[0_14px_38px_rgba(88,28,135,0.05)] sm:rounded-[1.75rem] sm:p-6 sm:shadow-[0_18px_55px_rgba(88,28,135,0.06)] lg:p-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
        <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl border border-violet-100 bg-[radial-gradient(circle_at_70%_18%,rgba(124,58,237,.18),transparent_42%),linear-gradient(140deg,#f5f3ff,#ede9fe)] shadow-[0_14px_34px_rgba(76,29,149,0.12)] sm:h-28 sm:w-28 lg:h-32 lg:w-32">
          {maker.avatarUrl ? (
            <RuntimeImage
              src={maker.avatarUrl}
              alt={maker.displayName}
              width={128}
              height={128}
              className="h-full w-full object-cover"
            />
          ) : maker.type === "organization" ? (
            <Building2 className="h-11 w-11 text-violet-700" aria-hidden="true" />
          ) : (
            <Users className="h-11 w-11 text-violet-700" aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-black tracking-[-0.03em] text-slate-950 sm:text-3xl lg:text-4xl">
            {maker.displayName}
          </h1>

          <p className="mt-2 text-sm font-bold leading-7 text-slate-500 sm:text-base">{subtitle}</p>

          {maker.bio ? (
            <p className="mt-4 whitespace-pre-line text-sm font-semibold leading-8 text-slate-600">{maker.bio}</p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-2 sm:mt-6">
            <HeroAction as="button" onClick={onOpenDiscussions} icon={<Mail className="h-4 w-4" aria-hidden="true" />}>
              گفتگو با سازنده
            </HeroAction>

            {maker.websiteUrl ? (
              <HeroAction
                as="a"
                href={maker.websiteUrl}
                target="_blank"
                rel="ugc nofollow noopener noreferrer"
                referrerPolicy="no-referrer"
                icon={<Globe2 className="h-4 w-4" aria-hidden="true" />}
              >
                وب‌سایت
              </HeroAction>
            ) : null}

            {socialLinks.slice(0, 2).map((social) => (
              <HeroAction
                key={`${social.kind}-${social.url}`}
                as="a"
                href={social.url}
                target="_blank"
                rel="ugc nofollow noopener noreferrer"
                referrerPolicy="no-referrer"
                icon={social.kind === "linkedin" ? <LinkedInIcon className="h-4 w-4" /> : <ExternalLink className="h-4 w-4" aria-hidden="true" />}
              >
                {socialLabels[social.kind] ?? "لینک عمومی"}
              </HeroAction>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroAction({
  as,
  children,
  icon,
  ...props
}: {
  as: "a" | "button";
  children: ReactNode;
  icon: ReactNode;
} & React.AnchorHTMLAttributes<HTMLAnchorElement> & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const className = "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-violet-100 bg-[#f7f5ff] px-4 text-xs font-black text-violet-700 no-underline transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 sm:px-5";

  if (as === "a") {
    return (
      <a {...(props as React.AnchorHTMLAttributes<HTMLAnchorElement>)} className={className}>
        {icon}
        {children}
      </a>
    );
  }

  return (
    <button type="button" {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)} className={className}>
      {icon}
      {children}
    </button>
  );
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M4.98 3.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM3 9.75h4v11.25H3V9.75Zm6.5 0h3.83v1.54h.05a4.2 4.2 0 0 1 3.78-2.08c4.04 0 4.79 2.66 4.79 6.12v5.67h-4v-5.03c0-1.2-.02-2.74-1.67-2.74-1.67 0-1.93 1.3-1.93 2.65v5.12h-4V9.75Z" />
    </svg>
  );
}

function BadgesGrid({ badges }: { badges: CreatorBadge[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {badges.map((badge, index) => {
        const Icon = badgeKindIcons[badge.kind];
        return (
          <article
            key={`${badge.kind}-${badge.label}-${index}`}
            className="rounded-[1.35rem] border border-slate-200 bg-white p-4 text-right shadow-[0_10px_28px_rgba(15,23,42,0.035)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-100 hover:shadow-[0_16px_36px_rgba(88,28,135,0.07)] sm:rounded-[1.5rem]"
          >
            {badge.imageUrl ? (
              <div className="mb-3 overflow-hidden rounded-[1.15rem] border border-slate-100 bg-slate-50/80 p-2 ring-1 ring-white">
                <div className="flex h-36 items-center justify-center rounded-xl bg-white p-2 sm:h-40">
                  <RuntimeImage
                    src={badge.imageUrl}
                    alt={badge.label}
                    className="h-full w-full rounded-lg object-contain"
                  />
                </div>
              </div>
            ) : null}
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="break-words text-sm font-black text-slate-950 sm:text-base">{badge.label}</h3>
                <span className="mt-2 inline-flex h-6 items-center rounded-full bg-slate-50 px-2.5 text-[10px] font-black text-slate-500 ring-1 ring-slate-200/80">
                  {badgeKindLabels[badge.kind]}
                </span>
              </div>
            </div>
            <p className="mt-3 text-xs font-semibold leading-6 text-slate-500">{badge.description}</p>
          </article>
        );
      })}
    </div>
  );
}
