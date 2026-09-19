"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  Box,
  Eye,
  Flame,
  Lightbulb,
  Megaphone,
  MessageCircle,
  Search,
  Target,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";

export type RankingItemType = "product" | "idea" | "campaign";

export type RankingItem = {
  id: number;
  type: RankingItemType;
  title: string;
  creator: string;
  description: string;
  likes: number;
  views: number;
  comments: number;
  buyIntent: number;
  growth: number;
  score: number;
  emoji: string;
  image: string;
  imageTone: string;
  href?: string;
};

type FilterType = "all" | RankingItemType;
type RankingMode = "score" | "growth" | "engagement";

type Props = {
  initialItems: RankingItem[];
  period: {
    label: string;
    dateRange: string;
  };
  degraded?: boolean;
  loadError?: string;
};

const filterOptions: Array<{ key: FilterType; label: string; icon: LucideIcon }> = [
  { key: "all", label: "همه", icon: Trophy },
  { key: "product", label: "محصول‌ها", icon: Box },
  { key: "idea", label: "نیازها", icon: Lightbulb },
  { key: "campaign", label: "همراهی‌ها", icon: Megaphone },
];

const rankingModes: Array<{
  key: RankingMode;
  label: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    key: "score",
    label: "امتیاز رواج",
    description: "ترکیبی از دیده‌شدن و تعامل کاربران در همین هفته",
    icon: Trophy,
  },
  {
    key: "growth",
    label: "بیشترین رشد",
    description: "مواردی که در روزهای اخیر سریع‌تر رشد کرده‌اند",
    icon: TrendingUp,
  },
  {
    key: "engagement",
    label: "بیشترین تعامل",
    description: "مواردی که کاربران بیشتر با آن‌ها درگیر شده‌اند",
    icon: Users,
  },
];

const typeMeta: Record<RankingItemType, { label: string; badge: string }> = {
  product: {
    label: "محصول",
    badge: "border-violet-200 bg-violet-50 text-violet-700",
  },
  idea: {
    label: "نیاز",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  campaign: {
    label: "همراهی",
    badge: "border-amber-200 bg-amber-50 text-amber-700",
  },
};

function fa(value: number) {
  return new Intl.NumberFormat("fa-IR").format(
    Math.max(0, Number.isFinite(value) ? value : 0),
  );
}

function compact(value: number) {
  return new Intl.NumberFormat("fa-IR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Math.max(0, Number.isFinite(value) ? value : 0));
}

function getItemHref(item: RankingItem) {
  if (item.href) return item.href;
  if (item.type === "product") return "/products";
  if (item.type === "idea") return "/needs";
  return "/hamrahi";
}

function engagementScore(item: RankingItem) {
  return item.likes + item.comments * 2 + item.buyIntent * 3;
}

function sortItems(items: RankingItem[], mode: RankingMode) {
  const copy = [...items];
  if (mode === "growth") {
    return copy.sort((a, b) => b.growth - a.growth || b.score - a.score);
  }
  if (mode === "engagement") {
    return copy.sort(
      (a, b) => engagementScore(b) - engagementScore(a) || b.score - a.score,
    );
  }
  return copy.sort((a, b) => b.score - a.score || b.likes - a.likes);
}

function metricFor(item: RankingItem, mode: RankingMode) {
  if (mode === "growth") {
    return {
      label: "رشد",
      value: `${item.growth > 0 ? "+" : ""}${fa(Math.round(item.growth))}٪`,
    };
  }
  if (mode === "engagement") {
    return {
      label: "تعامل",
      value: compact(engagementScore(item)),
    };
  }
  return {
    label: "امتیاز",
    value: fa(Math.round(item.score)),
  };
}

export default function RankingClient({
  initialItems,
  period,
  degraded = false,
  loadError = "",
}: Props) {
  const [filter, setFilter] = useState<FilterType>("all");
  const [mode, setMode] = useState<RankingMode>("score");
  const [query, setQuery] = useState("");
  const heroRef = useRef<HTMLElement | null>(null);
  const heroFrameRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (heroFrameRef.current !== null) {
        cancelAnimationFrame(heroFrameRef.current);
      }
    };
  }, []);

  function updateHeroMotion(clientX: number, clientY: number, pointerType: string) {
    if (pointerType === "touch") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    if (heroFrameRef.current !== null) {
      cancelAnimationFrame(heroFrameRef.current);
    }

    heroFrameRef.current = requestAnimationFrame(() => {
      const hero = heroRef.current;
      if (!hero) return;

      const rect = hero.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width - 0.5) * 2));
      const y = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height - 0.5) * 2));

      hero.style.setProperty("--hero-content-x", `${x * 5}px`);
      hero.style.setProperty("--hero-content-y", `${y * 4}px`);
      hero.style.setProperty("--hero-bg-x", `${x * -16}px`);
      hero.style.setProperty("--hero-bg-y", `${y * -12}px`);
      hero.style.setProperty("--hero-float-x", `${x * 12}px`);
      hero.style.setProperty("--hero-float-y", `${y * 10}px`);
      hero.style.setProperty("--hero-float-x-reverse", `${x * -10}px`);
      hero.style.setProperty("--hero-float-y-reverse", `${y * -8}px`);
      hero.style.setProperty("--hero-glow-x", `${x * 72}px`);
      hero.style.setProperty("--hero-glow-y", `${y * 44}px`);
      hero.style.setProperty("--hero-rotate-x", `${y * -1.25}deg`);
      hero.style.setProperty("--hero-rotate-y", `${x * 1.6}deg`);
    });
  }

  function resetHeroMotion() {
    if (heroFrameRef.current !== null) {
      cancelAnimationFrame(heroFrameRef.current);
      heroFrameRef.current = null;
    }

    const hero = heroRef.current;
    if (!hero) return;

    hero.style.setProperty("--hero-content-x", "0px");
    hero.style.setProperty("--hero-content-y", "0px");
    hero.style.setProperty("--hero-bg-x", "0px");
    hero.style.setProperty("--hero-bg-y", "0px");
    hero.style.setProperty("--hero-float-x", "0px");
    hero.style.setProperty("--hero-float-y", "0px");
    hero.style.setProperty("--hero-float-x-reverse", "0px");
    hero.style.setProperty("--hero-float-y-reverse", "0px");
    hero.style.setProperty("--hero-glow-x", "0px");
    hero.style.setProperty("--hero-glow-y", "0px");
    hero.style.setProperty("--hero-rotate-x", "0deg");
    hero.style.setProperty("--hero-rotate-y", "0deg");
  }

  const visibleItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fa-IR");
    return sortItems(initialItems, mode).filter((item) => {
      if (filter !== "all" && item.type !== filter) return false;
      if (!normalizedQuery) return true;
      return [item.title, item.creator, item.description, typeMeta[item.type].label]
        .join(" ")
        .toLocaleLowerCase("fa-IR")
        .includes(normalizedQuery);
    });
  }, [filter, initialItems, mode, query]);

  const podium = visibleItems.slice(0, 3);
  const leaderboard = visibleItems.slice(3);
  const activeMode =
    rankingModes.find((item) => item.key === mode) || rankingModes[0];
  const productCount = initialItems.filter(
    (item) => item.type === "product",
  ).length;
  const ideaCount = initialItems.filter((item) => item.type === "idea").length;
  const campaignCount = initialItems.filter(
    (item) => item.type === "campaign",
  ).length;

  return (
    <div
      dir="rtl"
      style={{ direction: "rtl" }}
      className="relative min-h-screen w-full overflow-x-hidden bg-[#FBFAFF] text-right text-[#111827]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[680px] bg-[radial-gradient(circle_at_10%_0%,rgba(167,139,250,0.28)_0%,rgba(255,255,255,0)_34%),radial-gradient(circle_at_90%_18%,rgba(196,181,253,0.26)_0%,rgba(255,255,255,0)_31%),linear-gradient(180deg,#F6F1FF_0%,#FFFFFF_58%,rgba(251,250,255,0)_100%)]"
      />

      <div className="relative mx-auto w-full max-w-[1760px] px-3 pb-16 sm:px-5 lg:px-6 xl:px-10">
        <section
          ref={heroRef}
          onPointerMove={(event) => updateHeroMotion(event.clientX, event.clientY, event.pointerType)}
          onPointerLeave={resetHeroMotion}
          className="ranking-interactive-hero relative isolate overflow-hidden px-0 pb-10 pt-[104px] sm:px-3 sm:pb-12 sm:pt-[120px] lg:px-6 lg:pb-14 lg:pt-[136px] xl:pt-[152px]"
        >
          <div className="ranking-hero-motion-bg pointer-events-none absolute inset-x-0 bottom-0 top-[84px] z-0 overflow-hidden sm:top-[96px] lg:top-[106px] xl:top-[118px]">
            <span className="ranking-hero-pointer-glow absolute left-1/2 top-[46%] h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-300/18 blur-3xl sm:h-[460px] sm:w-[460px]" />

            <span className="ranking-hero-float-a absolute left-[3%] top-[23%] h-4 w-4 rotate-45 rounded-[4px] bg-violet-300/80 sm:left-[6%] sm:h-5 sm:w-5" />
            <span className="ranking-hero-float-b absolute right-[4%] top-[30%] h-3.5 w-3.5 rounded-full bg-violet-600/60 sm:right-[7%] sm:h-4 sm:w-4" />
            <span className="ranking-hero-float-c absolute bottom-[26%] left-[6%] h-3 w-3 rotate-45 rounded-[3px] bg-amber-300/90 shadow-[0_0_20px_rgba(251,191,36,.28)] sm:left-[10%]" />
            <span className="ranking-hero-float-d absolute bottom-[18%] right-[6%] h-3 w-3 rotate-45 rounded-[3px] bg-amber-200/90 sm:right-[12%]" />

            <span className="ranking-hero-float-e absolute left-[1.5%] top-[58%] hidden h-6 w-6 rounded-[7px] border border-violet-300/70 bg-white/90 shadow-[0_10px_24px_rgba(124,58,237,.12)] sm:block lg:left-[4%]" />
            <span className="ranking-hero-float-f absolute bottom-[8%] left-[20%] hidden h-3.5 w-3.5 rounded-full bg-violet-400/55 shadow-[0_0_18px_rgba(139,92,246,.20)] sm:block lg:left-[24%]" />
            <span className="ranking-hero-float-g absolute right-[1.5%] top-[58%] hidden h-5 w-5 rotate-45 rounded-[5px] border border-violet-300/80 bg-white/90 shadow-[0_10px_24px_rgba(124,58,237,.10)] sm:block lg:right-[4%]" />
            <span className="ranking-hero-float-h absolute bottom-[8%] right-[20%] hidden h-5 w-5 rounded-full border border-amber-300/65 bg-amber-100/85 shadow-[0_8px_22px_rgba(251,191,36,.14)] md:block lg:right-[24%]" />
          </div>

          <div className="ranking-hero-motion-content relative z-10 mx-auto max-w-[920px] px-2 text-center sm:px-4 lg:px-0">
            <div className="relative mx-auto inline-flex items-center gap-2 overflow-hidden rounded-full border border-violet-100 bg-white/70 px-4 py-2 text-xs font-black text-violet-700 sm:text-sm">
              <Trophy className="h-4 w-4" aria-hidden="true" />
              رتبه‌بندی این هفته رواج
            </div>

            <h1 className="mx-auto mt-5 max-w-4xl text-[28px] font-black leading-[1.48] tracking-[-0.035em] text-[#171421] min-[380px]:text-[31px] sm:text-[40px] sm:leading-[1.5] md:text-[46px] lg:text-[54px] xl:text-[60px]">
              این هفته چه چیزهایی
              <span className="mx-2 inline-block text-[#6426f3]">
                بیشتر دیده شده‌اند؟
              </span>
            </h1>

            <p className="mx-auto mt-4 max-w-3xl px-2 text-[13px] font-medium leading-7 text-slate-600 min-[390px]:text-[14px] sm:mt-5 sm:px-0 sm:text-[16px] sm:leading-9">
              محصول‌ها، نیازها و همراهی‌هایی که این هفته بیشتر مورد توجه
              کاربران رواج بوده‌اند.
            </p>

            <div className="mx-auto mt-5 flex max-w-[720px] flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-slate-500 sm:text-xs">
              <span className="rounded-full border border-violet-100 bg-white/80 px-3 py-2 shadow-sm">
                {period.label}
              </span>
              {period.dateRange ? (
                <span className="rounded-full border border-violet-100 bg-white/80 px-3 py-2 shadow-sm">
                  {period.dateRange}
                </span>
              ) : null}
              <Link
                href="/guide/ranking-score"
                className="group inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-white px-3 py-2 text-violet-700 shadow-sm transition hover:border-violet-300 hover:bg-violet-50"
                aria-label="نحوه محاسبه امتیاز رواج"
              >
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                نحوه محاسبه امتیاز
                <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="mx-auto mt-6 grid max-w-[620px] grid-cols-3 gap-1.5 sm:mt-7 sm:gap-3">
              <HeroStat value={fa(productCount)} label="محصول" icon={Box} />
              <HeroStat value={fa(ideaCount)} label="نیاز" icon={Lightbulb} />
              <HeroStat
                value={fa(campaignCount)}
                label="همراهی"
                icon={Megaphone}
              />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1500px]">
          <section className="relative z-20 isolate overflow-visible rounded-[24px] border border-violet-100/80 bg-white/95 sm:rounded-[28px] xl:rounded-[2.5rem]">
            <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[radial-gradient(circle_at_8%_0%,rgba(167,139,250,0.07)_0%,transparent_34%),radial-gradient(circle_at_92%_100%,rgba(124,58,237,0.055)_0%,transparent_32%)]" />

            <div className="relative space-y-3 px-3 py-3 sm:px-4 sm:py-4 lg:px-5 lg:py-4 xl:px-6">
              <div className="relative min-w-0">
                <Search
                  className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  type="search"
                  dir="rtl"
                  placeholder="جست‌وجو در رتبه‌بندی..."
                  className="h-11 w-full rounded-2xl border border-slate-200/90 bg-white pr-12 pl-4 text-xs font-extrabold text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100/80 sm:h-12 sm:text-sm"
                />
              </div>

              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:flex xl:flex-wrap">
                  {filterOptions.map((item) => {
                    const Icon = item.icon;
                    const active = item.key === filter;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setFilter(item.key)}
                        aria-pressed={active}
                        className={`inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border px-2 text-[11px] font-black transition-all duration-200 active:scale-[0.98] sm:w-full sm:justify-center sm:gap-2 sm:px-3 sm:text-xs xl:w-auto xl:justify-start xl:px-4 ${
                          active
                            ? "border-violet-300 bg-violet-50 text-violet-700 ring-4 ring-violet-100/60"
                            : "border-slate-200/90 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50/45 hover:text-violet-700"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2 xl:flex xl:flex-wrap xl:justify-end">
                  {rankingModes.map((item) => {
                    const Icon = item.icon;
                    const active = item.key === mode;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setMode(item.key)}
                        aria-pressed={active}
                        className={`inline-flex h-10 w-full items-center justify-center gap-1 rounded-2xl border px-1.5 text-[10px] font-black leading-4 transition-all duration-200 active:scale-[0.98] sm:w-full sm:gap-2 sm:px-2 sm:text-[11px] md:text-xs xl:w-auto xl:px-4 ${
                          active
                            ? "border-violet-700 bg-violet-700 text-white shadow-[0_10px_24px_rgba(109,40,217,0.18)]"
                            : "border-slate-200/90 bg-slate-50/70 text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <div className="mt-8 flex flex-col gap-3 sm:mt-9 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex items-center gap-2 text-[#6426f3]">
                <activeMode.icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-sm font-black">{activeMode.label}</span>
              </div>
              <h2 className="mt-2 text-[25px] font-black tracking-[-0.035em] text-[#171421] sm:text-[31px]">
                سه رتبه اول این هفته
              </h2>
              <p className="mt-2 text-sm font-medium leading-7 text-slate-500">
                {activeMode.description}
              </p>
            </div>
            {degraded ? (
              <span className="self-start rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-700 md:self-auto md:text-xs">
                رتبه‌بندی با آخرین داده‌های در دسترس
              </span>
            ) : null}
          </div>

          {loadError ? (
            <div className="mt-7 rounded-[24px] border border-rose-100 bg-rose-50/80 px-5 py-10 text-center text-sm font-bold text-rose-700">
              {loadError}
            </div>
          ) : visibleItems.length === 0 ? (
            <EmptyState hasFilter={filter !== "all" || Boolean(query.trim())} />
          ) : (
            <>
              <div className="mt-7 grid gap-4 md:grid-cols-2 md:items-stretch xl:grid-cols-3">
                {podium.map((item, index) => (
                  <PodiumCard
                    key={`${item.type}-${item.id}`}
                    item={item}
                    position={index + 1}
                    mode={mode}
                  />
                ))}
              </div>

              {leaderboard.length > 0 ? (
                <div className="mt-11">
                  <div className="mb-5 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-[23px] font-black tracking-[-0.03em] text-[#171421] sm:text-[28px]">
                        ادامه رتبه‌بندی
                      </h2>
                      <p className="mt-1 text-sm font-medium text-slate-500">
                        {fa(visibleItems.length)} مورد در این فهرست
                      </p>
                    </div>
                    <div className="hidden items-center gap-2 text-xs font-bold text-slate-400 sm:flex">
                      <Flame
                        className="h-4 w-4 text-amber-500"
                        aria-hidden="true"
                      />
                      رتبه‌ها با فعالیت کاربران تغییر می‌کنند
                    </div>
                  </div>

                  <div className="space-y-3">
                    {leaderboard.map((item, index) => (
                      <RankingRow
                        key={`${item.type}-${item.id}`}
                        item={item}
                        position={index + 4}
                        mode={mode}
                      />
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          )}

          <section className="mt-10 overflow-hidden rounded-[22px] border border-violet-100 bg-[linear-gradient(135deg,#ffffff_0%,#faf7ff_55%,#fffaf0_100%)] p-4 shadow-[0_22px_65px_rgba(73,47,126,0.07)] sm:mt-12 sm:rounded-[26px] sm:p-7 lg:p-9">
            <div className="grid gap-7 lg:grid-cols-[1fr_.8fr] lg:items-center">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-violet-100/70 px-3 py-1.5 text-xs font-black text-[#6426f3]">
                  <Target className="h-4 w-4" aria-hidden="true" />
                  رتبه‌بندی چطور کار می‌کند؟
                </div>
                <h2 className="mt-4 text-[24px] font-black tracking-[-0.03em] text-[#171421] sm:text-[30px]">
                  فقط تعداد بازدید مهم نیست
                </h2>
                <p className="mt-3 max-w-3xl text-sm font-medium leading-8 text-slate-600 sm:text-base">
                  رتبه هر مورد با توجه به میزان دیده‌شدن، واکنش کاربران،
                  گفت‌وگوها و رشد آن در طول هفته تغییر می‌کند.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Signal icon={Eye} title="بازدید" text="چند بار دیده شده" />
                <Signal icon={Users} title="تعامل" text="واکنش کاربران" />
                <Signal
                  icon={MessageCircle}
                  title="گفت‌وگو"
                  text="نظرها و مشارکت‌ها"
                />
                <Signal icon={TrendingUp} title="رشد" text="رشد در همین هفته" />
              </div>
            </div>
          </section>
        </section>
      </div>
    </div>
  );
}

function HeroStat({
  value,
  label,
  icon: Icon,
}: {
  value: string;
  label: string;
  icon: LucideIcon;
}) {
  return (
    <div className="rounded-[14px] border border-white/90 bg-white/85 px-1.5 py-2.5 text-center shadow-[0_12px_32px_rgba(49,31,94,0.06)] backdrop-blur-xl sm:rounded-[16px] sm:px-3 sm:py-3">
      <div className="mx-auto flex items-center justify-center gap-1.5 text-[#6426f3]">
        <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
        <span className="text-base font-black sm:text-lg">{value}</span>
      </div>
      <div className="mt-1 text-[9px] font-bold text-slate-500 min-[380px]:text-[10px] sm:text-xs">
        {label}
      </div>
    </div>
  );
}

function PodiumCard({
  item,
  position,
  mode,
}: {
  item: RankingItem;
  position: number;
  mode: RankingMode;
}) {
  const metric = metricFor(item, mode);
  const meta = typeMeta[item.type];
  const first = position === 1;

  return (
    <Link
      href={getItemHref(item)}
      className={`group relative h-full overflow-hidden rounded-[22px] border bg-white p-3.5 text-right shadow-[0_18px_55px_rgba(35,21,85,0.075)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_26px_70px_rgba(100,38,243,0.13)] sm:rounded-[24px] sm:p-4 ${
        first
          ? "flex min-h-[370px] flex-col md:col-span-2 md:grid md:min-h-[320px] md:grid-cols-[minmax(0,1.12fr)_minmax(280px,.88fr)] md:grid-rows-[auto_auto_auto_1fr_auto] md:gap-x-5 lg:min-h-[330px] xl:col-span-1 xl:flex xl:min-h-[430px] xl:flex-col xl:p-5"
          : "flex min-h-[370px] flex-col sm:min-h-[390px] md:min-h-[410px] xl:min-h-[430px] xl:p-5"
      } ${first ? "border-amber-200" : "border-violet-100"}`}
    >
      <div
        className={`flex items-center justify-between gap-3 ${
          first ? "md:col-start-2 md:row-start-1 xl:col-auto xl:row-auto" : ""
        }`}
      >
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-black ${meta.badge}`}
        >
          {meta.label}
        </span>
        <div
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] text-base font-black ${
            first
              ? "bg-amber-400 text-white"
              : position === 2
                ? "bg-slate-200 text-slate-700"
                : "bg-orange-100 text-orange-700"
          }`}
        >
          {fa(position)}
        </div>
      </div>

      <ItemVisual item={item} featured={first} />

      <h3
        className={`mt-4 line-clamp-1 text-[19px] font-black tracking-[-0.03em] text-[#171421] sm:text-[21px] ${
          first ? "md:col-start-2 md:row-start-2 md:mt-4 xl:col-auto xl:row-auto" : ""
        }`}
      >
        {item.title}
      </h3>
      <p
        className={`mt-1 line-clamp-1 text-xs font-bold text-slate-400 ${
          first ? "md:col-start-2 md:row-start-3 xl:col-auto xl:row-auto" : ""
        }`}
      >
        {item.creator || "جامعه رواج"}
      </p>
      <p
        className={`mt-3 line-clamp-2 min-h-14 text-sm font-medium leading-7 text-slate-500 ${
          first ? "md:col-start-2 md:row-start-4 md:self-center xl:col-auto xl:row-auto xl:self-auto" : ""
        }`}
      >
        {item.description}
      </p>

      <div
        className={`mt-auto grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 ${
          first ? "md:col-start-2 md:row-start-5 md:mt-4 xl:col-auto xl:row-auto xl:mt-auto" : ""
        }`}
      >
        <MiniStat label="بازدید" value={compact(item.views)} />
        <MiniStat label="تعامل" value={compact(item.likes)} />
        <MiniStat label={metric.label} value={metric.value} accent />
      </div>
    </Link>
  );
}

function RankingRow({
  item,
  position,
  mode,
}: {
  item: RankingItem;
  position: number;
  mode: RankingMode;
}) {
  const metric = metricFor(item, mode);
  const meta = typeMeta[item.type];

  return (
    <Link
      href={getItemHref(item)}
      className="group grid grid-cols-[40px_minmax(0,1fr)] gap-3 rounded-[18px] border border-violet-100/80 bg-white p-3 text-right shadow-[0_10px_36px_rgba(35,21,85,0.045)] transition duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_18px_48px_rgba(100,38,243,0.09)] sm:grid-cols-[48px_minmax(0,1fr)] sm:rounded-[20px] sm:p-4 lg:grid-cols-[52px_72px_minmax(0,1fr)_auto] lg:items-center xl:grid-cols-[56px_76px_minmax(0,1fr)_auto]"
    >
      <div className="grid h-10 w-10 place-items-center rounded-[12px] bg-[#F6F2FF] text-sm font-black text-[#6426f3] sm:h-12 sm:w-12 sm:rounded-[14px] sm:text-base lg:h-[52px] lg:w-[52px] xl:h-14 xl:w-14">
        {fa(position)}
      </div>

      <div className="hidden lg:block">
        <ItemVisual item={item} compactVisual />
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-[15px] font-black text-[#171421] sm:text-base">
            {item.title}
          </h3>
          <span
            className={`rounded-full border px-2 py-1 text-[10px] font-black ${meta.badge}`}
          >
            {meta.label}
          </span>
        </div>
        <p className="mt-1 truncate text-xs font-bold text-slate-400">
          {item.creator || "جامعه رواج"}
        </p>
        <p className="mt-2 line-clamp-1 text-xs font-medium text-slate-500 sm:text-sm">
          {item.description}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-bold text-slate-400 min-[390px]:text-[11px] lg:hidden">
          <span>{compact(item.views)} بازدید</span>
          <span>{compact(item.likes)} تعامل</span>
          <span className="text-[#6426f3]">
            {metric.value} {metric.label}
          </span>
        </div>
      </div>

      <div className="col-span-2 hidden items-center gap-3 lg:col-span-1 lg:flex xl:gap-5">
        <RowMetric icon={Eye} value={compact(item.views)} label="بازدید" />
        <RowMetric
          icon={MessageCircle}
          value={compact(item.comments)}
          label="گفت‌وگو"
        />
        <div className="min-w-[76px] rounded-[14px] bg-violet-50 px-2.5 py-2 text-center xl:min-w-[88px] xl:px-3">
          <div className="text-sm font-black text-[#6426f3]">
            {metric.value}
          </div>
          <div className="mt-0.5 text-[10px] font-bold text-violet-500">
            {metric.label}
          </div>
        </div>
        <ArrowLeft
          className="h-4 w-4 text-slate-300 transition duration-300 group-hover:-translate-x-1 group-hover:text-[#6426f3]"
          aria-hidden="true"
        />
      </div>
    </Link>
  );
}

function ItemVisual({
  item,
  compactVisual = false,
  featured = false,
}: {
  item: RankingItem;
  compactVisual?: boolean;
  featured?: boolean;
}) {
  const sizeClass = compactVisual
    ? "h-[68px] w-[68px] rounded-[16px]"
    : featured
      ? "h-[160px] rounded-[18px] min-[390px]:h-[175px] sm:h-[185px] sm:rounded-[20px] md:col-start-1 md:row-start-1 md:row-span-5 md:mt-0 md:h-full md:min-h-[280px] lg:min-h-[300px] xl:col-auto xl:row-auto xl:mt-4 xl:h-[205px] xl:min-h-0"
      : "h-[160px] rounded-[18px] min-[390px]:h-[175px] sm:h-[185px] sm:rounded-[20px] md:h-[170px] xl:h-[205px]";

  return (
    <div
      className={`relative mt-4 overflow-hidden bg-[radial-gradient(circle_at_50%_18%,rgba(255,255,255,.95),rgba(245,243,255,.72)_48%,rgba(124,58,237,.08)_100%)] ${sizeClass} ${compactVisual ? "mt-0" : ""}`}
    >
      {item.image ? (
        <RuntimeImage
          src={item.image}
          alt={item.title}
          loading="lazy"
          className="h-full w-full object-cover p-0 transition duration-500 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="grid h-full w-full place-items-center bg-violet-50 text-3xl font-black text-violet-600">
          {item.title.slice(0, 1)}
        </div>
      )}
    </div>
  );
}

function MiniStat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="text-center">
      <div
        className={`text-sm font-black ${accent ? "text-[#6426f3]" : "text-[#171421]"}`}
      >
        {value}
      </div>
      <div className="mt-1 text-[10px] font-bold text-slate-400">{label}</div>
    </div>
  );
}

function RowMetric({
  icon: Icon,
  value,
  label,
}: {
  icon: LucideIcon;
  value: string;
  label: string;
}) {
  return (
    <div className="min-w-[62px] text-center">
      <div className="flex items-center justify-center gap-1 text-sm font-black text-slate-700">
        <Icon className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        {value}
      </div>
      <div className="mt-1 text-[10px] font-bold text-slate-400">{label}</div>
    </div>
  );
}

function Signal({
  icon: Icon,
  title,
  text,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-[18px] border border-violet-100 bg-white/90 p-4 shadow-[0_10px_30px_rgba(49,31,94,0.045)]">
      <div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-50 text-[#6426f3]">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="mt-3 text-sm font-black text-[#171421]">{title}</div>
      <div className="mt-1 text-[11px] font-bold leading-6 text-slate-400">
        {text}
      </div>
    </div>
  );
}

function EmptyState({ hasFilter }: { hasFilter: boolean }) {
  return (
    <div className="mt-8 rounded-[26px] border border-dashed border-violet-200 bg-white/75 px-5 py-14 text-center shadow-sm">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-[18px] bg-violet-50 text-[#6426f3]">
        <Search className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-lg font-black text-[#171421]">
        {hasFilter ? "چیزی با این فیلتر پیدا نشد" : "هنوز رتبه‌ای ثبت نشده"}
      </h3>
      <p className="mx-auto mt-2 max-w-md text-sm font-medium leading-7 text-slate-500">
        فیلترها را تغییر بده یا کمی بعد دوباره سر بزن.
      </p>
    </div>
  );
}
