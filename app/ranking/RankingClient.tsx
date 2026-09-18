"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  BarChart3,
  Box,
  CalendarDays,
  Eye,
  Heart,
  Lightbulb,
  Megaphone,
  MessageCircle,
  Search,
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

const filterOptions: Array<{
  key: FilterType;
  label: string;
  icon: LucideIcon;
}> = [
  { key: "all", label: "همه", icon: Trophy },
  { key: "product", label: "محصول‌ها", icon: Box },
  { key: "idea", label: "نیازها", icon: Lightbulb },
  { key: "campaign", label: "همراهی‌ها", icon: Users },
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
    description: "ترکیبی از دیده‌شدن، واکنش کاربران و رشد همین هفته",
    icon: Trophy,
  },
  {
    key: "growth",
    label: "بیشترین رشد",
    description: "مواردی که نسبت به هفته قبل بیشتر رشد کرده‌اند",
    icon: TrendingUp,
  },
  {
    key: "engagement",
    label: "بیشترین تعامل",
    description: "مواردی که بیشتر واکنش و گفت‌وگو گرفته‌اند",
    icon: Users,
  },
];

const typeMeta: Record<
  RankingItemType,
  { label: string; icon: LucideIcon; badge: string }
> = {
  product: {
    label: "محصول",
    icon: Box,
    badge: "border-violet-100 bg-violet-50 text-violet-700",
  },
  idea: {
    label: "نیاز",
    icon: Lightbulb,
    badge: "border-sky-100 bg-sky-50 text-sky-700",
  },
  campaign: {
    label: "همراهی",
    icon: Megaphone,
    badge: "border-amber-100 bg-amber-50 text-amber-700",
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

  return copy.sort((a, b) => b.score - a.score || b.views - a.views);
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
    label: "امتیاز رواج",
    value: fa(Math.round(item.score)),
  };
}

function rankTone(position: number) {
  if (position === 1) {
    return {
      badge: "bg-amber-400 text-amber-950 ring-4 ring-amber-100",
      border: "border-amber-200",
      score: "bg-amber-50 text-amber-700",
    };
  }
  if (position === 2) {
    return {
      badge: "bg-slate-200 text-slate-700 ring-4 ring-slate-100",
      border: "border-violet-100",
      score: "bg-violet-50 text-violet-700",
    };
  }
  return {
    badge: "bg-[#E7A77F] text-white ring-4 ring-orange-50",
    border: "border-violet-100",
    score: "bg-violet-50 text-violet-700",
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

  const heroPreview = useMemo(
    () => sortItems(initialItems, "score").slice(0, 3),
    [initialItems],
  );
  const podium = visibleItems.slice(0, 3);
  const leaderboard = visibleItems.slice(3);
  const activeMode =
    rankingModes.find((item) => item.key === mode) || rankingModes[0];

  return (
    <div
      dir="rtl"
      className="relative min-h-screen overflow-hidden bg-[#FCFBFF] text-right text-slate-950"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(circle_at_10%_4%,rgba(167,139,250,.22),transparent_33%),radial-gradient(circle_at_88%_10%,rgba(221,214,254,.72),transparent_31%),linear-gradient(180deg,#F7F3FF_0%,rgba(252,251,255,.4)_75%,rgba(252,251,255,0)_100%)]"
      />

      <div className="relative mx-auto w-full max-w-[1760px] px-3 pb-8 sm:px-5 lg:px-8 xl:px-10">
        <HeroBanner
          items={heroPreview}
          period={period}
          totalItems={initialItems.length}
        />

        <section className="mx-auto max-w-[1500px]">
          <RankingToolbar
            filter={filter}
            setFilter={setFilter}
            mode={mode}
            setMode={setMode}
            query={query}
            setQuery={setQuery}
          />

          <div className="mt-8 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-violet-100 text-violet-700">
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="text-[24px] font-black tracking-[-0.035em] text-[#171421] sm:text-[30px]">
                  سه رتبه اول این هفته
                </h2>
              </div>
              <p className="mt-2 max-w-2xl text-sm font-bold leading-7 text-slate-500">
                {activeMode.description}
              </p>
            </div>

            {degraded ? (
              <span className="self-start rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 sm:self-auto">
                داده‌ها از مسیر پشتیبان نمایش داده می‌شوند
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
              <div className="mt-6 grid gap-4 lg:grid-cols-3 lg:gap-5">
                {podium.map((item, index) => (
                  <TopRankCard
                    key={`${item.type}-${item.id}`}
                    item={item}
                    position={index + 1}
                    mode={mode}
                  />
                ))}
              </div>

              {leaderboard.length > 0 ? (
                <section className="mt-12">
                  <div className="mb-5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                        <BarChart3 className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="text-[24px] font-black tracking-[-0.03em] text-[#171421] sm:text-[29px]">
                          بقیه رتبه‌ها
                        </h2>
                        <p className="mt-0.5 text-xs font-bold text-slate-400">
                          {fa(visibleItems.length)} مورد در رتبه‌بندی این هفته
                        </p>
                      </div>
                    </div>
                  </div>

                  <LeaderboardTable items={leaderboard} mode={mode} />
                </section>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function HeroBanner({
  items,
  period,
  totalItems,
}: {
  items: RankingItem[];
  period: Props["period"];
  totalItems: number;
}) {
  return (
    <section className="px-0 pb-6 pt-24 sm:px-2 sm:pb-8 sm:pt-28 lg:px-4 lg:pt-32 xl:pt-36">
      <div className="relative mx-auto max-w-[1500px] overflow-hidden rounded-[30px] border border-violet-100/90 bg-white shadow-[0_26px_75px_rgba(73,51,118,.08)] sm:rounded-[36px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_10%_16%,rgba(167,139,250,.20),transparent_26%),radial-gradient(circle_at_89%_22%,rgba(221,214,254,.80),transparent_30%),linear-gradient(135deg,#fff_0%,#FBF9FF_53%,#F5F0FF_100%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-28 -top-32 h-[360px] w-[360px] rounded-full border border-violet-100/80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 bottom-[-180px] h-[420px] w-[420px] rounded-full bg-violet-100/35 blur-3xl"
        />

        <div className="relative grid min-h-[430px] items-stretch lg:grid-cols-[minmax(280px,.82fr)_minmax(0,1.15fr)_minmax(300px,.88fr)]">
          <HeroGlance items={items} />

          <div className="flex flex-col justify-center px-5 py-9 text-center sm:px-8 lg:px-9 lg:text-right xl:px-12">
            <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-violet-100 bg-white/85 px-3.5 py-2 text-[11px] font-black text-violet-700 shadow-sm lg:mx-0 lg:self-start sm:text-xs">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
              آنچه این هفته در رواج بیشتر دیده شده
            </div>

            <h1 className="mx-auto mt-5 max-w-2xl text-[34px] font-black leading-[1.42] tracking-[-0.05em] text-[#171421] sm:text-[44px] lg:mx-0 lg:text-[52px]">
              رتبه‌بندی هفتگی
              <span className="mr-2 text-[#6426F3]">رواج</span>
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm font-semibold leading-8 text-slate-500 lg:mx-0 sm:text-[15px]">
              ببین کدام محصول‌ها، نیازها و همراهی‌ها این هفته بیشتر دیده شده‌اند،
              واکنش گرفته‌اند و رشد کرده‌اند.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
              <span className="inline-flex items-center gap-2 rounded-[16px] border border-violet-100 bg-white/90 px-4 py-3 text-xs font-black text-violet-700 shadow-sm">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                {period.label}
              </span>
              {period.dateRange ? (
                <span className="rounded-[16px] border border-slate-200/90 bg-white/90 px-4 py-3 text-xs font-bold text-slate-500 shadow-sm">
                  {period.dateRange}
                </span>
              ) : null}
            </div>

            <div className="mt-6 grid grid-cols-3 gap-2 rounded-[20px] border border-violet-100/90 bg-white/75 p-2.5 shadow-[0_12px_34px_rgba(49,31,94,.045)] backdrop-blur-sm">
              <HeroNumber label="مورد رتبه‌بندی‌شده" value={fa(totalItems)} />
              <HeroNumber
                label="تعامل هفته"
                value={compact(items.reduce((sum, item) => sum + engagementScore(item), 0))}
              />
              <HeroNumber
                label="بازدید سه رتبه اول"
                value={compact(items.reduce((sum, item) => sum + item.views, 0))}
              />
            </div>
          </div>

          <HeroPodium />
        </div>
      </div>
    </section>
  );
}

function HeroGlance({ items }: { items: RankingItem[] }) {
  return (
    <div className="order-3 border-t border-violet-100/80 bg-white/62 p-4 sm:p-5 lg:order-none lg:border-l lg:border-t-0 lg:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-black text-violet-700 sm:text-xs">
            نگاهی به این هفته
          </p>
          <h2 className="mt-1 text-base font-black text-[#171421] sm:text-lg">
            سه مورد اول
          </h2>
        </div>
        <span className="grid h-9 w-9 place-items-center rounded-[13px] bg-violet-50 text-violet-700">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      <div className="mt-4 space-y-2.5">
        {items.map((item, index) => {
          const meta = typeMeta[item.type];
          const Icon = meta.icon;
          const tone = rankTone(index + 1);

          return (
            <Link
              key={`glance-${item.type}-${item.id}`}
              href={getItemHref(item)}
              className="group grid grid-cols-[36px_50px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[18px] border border-violet-100/80 bg-white/90 p-2.5 transition duration-250 hover:border-violet-200 hover:shadow-[0_12px_32px_rgba(100,38,243,.07)]"
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-[12px] text-xs font-black leading-none ${tone.badge}`}
              >
                {fa(index + 1)}
              </span>

              <span className="relative h-12 w-12 overflow-hidden rounded-[12px] bg-violet-50">
                {item.image ? (
                  <RuntimeImage
                    src={item.image}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="grid h-full w-full place-items-center font-black text-violet-700">
                    {item.title.slice(0, 1)}
                  </span>
                )}
              </span>

              <span className="min-w-0">
                <span className="block truncate text-xs font-black text-slate-900 sm:text-sm">
                  {item.title}
                </span>
                <span className="mt-1 flex items-center gap-1 text-[10px] font-bold text-slate-400">
                  <Icon className="h-3 w-3" aria-hidden="true" />
                  {meta.label}
                </span>
              </span>

              <span className="rounded-[12px] bg-violet-50 px-2 py-1.5 text-center">
                <b className="block text-xs font-black text-violet-700">
                  {fa(Math.round(item.score))}
                </b>
                <span className="text-[8px] font-bold text-violet-400">امتیاز</span>
              </span>
            </Link>
          );
        })}

        {items.length === 0 ? (
          <div className="rounded-[18px] border border-dashed border-violet-200 bg-white/75 px-4 py-8 text-center text-xs font-bold text-slate-400">
            هنوز موردی برای رتبه‌بندی این هفته ثبت نشده.
          </div>
        ) : null}
      </div>
    </div>
  );
}

function HeroPodium() {
  return (
    <div className="relative order-2 flex min-h-[310px] items-center justify-center overflow-hidden px-5 py-8 lg:order-none lg:min-h-0 lg:px-6">
      <div
        aria-hidden="true"
        className="absolute h-[300px] w-[300px] rounded-full border border-violet-200/55"
      />
      <div
        aria-hidden="true"
        className="absolute h-[220px] w-[220px] rounded-full bg-violet-200/35 blur-3xl"
      />

      <div className="relative h-[258px] w-[310px] max-w-full">
        <div className="absolute bottom-2 left-1/2 h-9 w-[260px] -translate-x-1/2 rounded-[50%] bg-violet-300/20 blur-xl" />

        <div className="absolute bottom-2 left-[8px] flex h-[108px] w-[86px] items-center justify-center rounded-[22px_22px_15px_15px] border border-violet-200/80 bg-[linear-gradient(180deg,#F0EBFF,#DCD1FF)] text-4xl font-black text-violet-700 shadow-[0_18px_45px_rgba(109,40,217,.15)]">
          ۲
        </div>

        <div className="absolute bottom-2 left-1/2 flex h-[168px] w-[116px] -translate-x-1/2 items-center justify-center rounded-[26px_26px_17px_17px] border border-violet-200 bg-[linear-gradient(180deg,#F6F2FF,#D7CAFF)] text-5xl font-black text-violet-700 shadow-[0_26px_60px_rgba(109,40,217,.20)]">
          ۱
        </div>

        <div className="absolute bottom-2 right-[8px] flex h-[86px] w-[82px] items-center justify-center rounded-[20px_20px_15px_15px] border border-violet-200/80 bg-[linear-gradient(180deg,#EFE9FF,#DDD3FF)] text-3xl font-black text-violet-700 shadow-[0_16px_38px_rgba(109,40,217,.13)]">
          ۳
        </div>

        <div className="absolute left-1/2 top-[8px] grid h-[108px] w-[108px] -translate-x-1/2 place-items-center rounded-[30px] border border-violet-300/60 bg-[linear-gradient(145deg,#8B5CF6,#5B21B6)] shadow-[0_22px_55px_rgba(91,33,182,.32)]">
          <RuntimeImage
            src="/icons/ravaj.svg"
            alt="رواج"
            loading="eager"
            className="h-[72px] w-[72px] object-contain"
          />
        </div>
      </div>
    </div>
  );
}

function HeroNumber({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[14px] px-2 py-2.5 text-center">
      <div className="text-sm font-black text-[#171421] sm:text-base">{value}</div>
      <div className="mt-1 line-clamp-1 text-[9px] font-bold text-slate-400 sm:text-[10px]">
        {label}
      </div>
    </div>
  );
}

function RankingToolbar({
  filter,
  setFilter,
  mode,
  setMode,
  query,
  setQuery,
}: {
  filter: FilterType;
  setFilter: (value: FilterType) => void;
  mode: RankingMode;
  setMode: (value: RankingMode) => void;
  query: string;
  setQuery: (value: string) => void;
}) {
  return (
    <section className="relative z-20 rounded-[24px] border border-violet-100/90 bg-white/95 p-3 shadow-[0_14px_42px_rgba(49,31,94,.05)] sm:rounded-[28px] sm:p-4">
      <div className="grid gap-3 xl:grid-cols-[minmax(280px,1fr)_auto_auto] xl:items-center">
        <div className="relative min-w-0">
          <Search
            className="pointer-events-none absolute right-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-violet-500"
            aria-hidden="true"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            type="search"
            dir="rtl"
            placeholder="جست‌وجو در رتبه‌بندی..."
            className="h-11 w-full rounded-full border border-violet-100 bg-[#FCFBFF] pr-11 pl-4 text-xs font-bold text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:bg-white focus:ring-4 focus:ring-violet-100/70 sm:h-12 sm:text-sm"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {filterOptions.map((item) => {
            const active = item.key === filter;
            const Icon = item.icon;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                aria-pressed={active}
                className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-black transition-all duration-300 sm:h-11 ${
                  active
                    ? "border-violet-600 bg-violet-600 text-white shadow-[0_8px_20px_rgba(100,38,243,.16)]"
                    : "border-violet-100 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:justify-end">
          {rankingModes.map((item) => {
            const active = item.key === mode;
            const Icon = item.icon;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setMode(item.key)}
                aria-pressed={active}
                className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-black transition-all duration-300 sm:h-11 ${
                  active
                    ? "border-violet-200 bg-violet-50 text-violet-700 shadow-[0_8px_22px_rgba(100,38,243,.08)]"
                    : "border-slate-200 bg-white text-slate-500 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function TopRankCard({
  item,
  position,
  mode,
}: {
  item: RankingItem;
  position: number;
  mode: RankingMode;
}) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;
  const metric = metricFor(item, mode);
  const tone = rankTone(position);

  return (
    <Link
      href={getItemHref(item)}
      className={`group flex min-h-[420px] flex-col overflow-hidden rounded-[25px] border bg-white p-3.5 shadow-[0_16px_46px_rgba(49,31,94,.055)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(100,38,243,.10)] sm:p-4 ${tone.border}`}
    >
      <div className="relative h-[205px] overflow-hidden rounded-[19px] bg-violet-50 sm:h-[220px]">
        {item.image ? (
          <RuntimeImage
            src={item.image}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-gradient-to-br from-violet-100 to-violet-50 text-5xl font-black text-violet-700">
            {item.title.slice(0, 1)}
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/20 via-transparent to-transparent" />

        <span
          className={`absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-[15px] text-base font-black leading-none shadow-sm ${tone.badge}`}
        >
          {fa(position)}
        </span>

        <span
          className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-black backdrop-blur ${meta.badge}`}
        >
          <TypeIcon className="h-3 w-3" aria-hidden="true" />
          {meta.label}
        </span>
      </div>

      <div className="flex flex-1 flex-col px-1 pb-1 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-black tracking-[-0.025em] text-[#171421] sm:text-xl">
              {item.title}
            </h3>
            <p className="mt-1 truncate text-xs font-bold text-slate-400">
              {item.creator || "جامعه رواج"}
            </p>
          </div>

          <span
            className={`shrink-0 rounded-[14px] px-2.5 py-2 text-center ${tone.score}`}
          >
            <b className="block text-sm font-black">{metric.value}</b>
            <span className="mt-0.5 block text-[9px] font-bold opacity-75">
              {metric.label}
            </span>
          </span>
        </div>

        <p className="mt-3 line-clamp-2 min-h-[48px] text-xs font-semibold leading-6 text-slate-500 sm:text-sm">
          {item.description}
        </p>

        <div className="mt-auto grid grid-cols-3 gap-2 border-t border-slate-100 pt-4">
          <CardMetric icon={Eye} label="بازدید" value={compact(item.views)} />
          <CardMetric icon={Heart} label="واکنش" value={compact(item.likes)} />
          <CardMetric
            icon={MessageCircle}
            label="گفت‌وگو"
            value={compact(item.comments)}
          />
        </div>

        <div className="mt-4 flex h-11 items-center justify-center gap-2 rounded-[15px] border border-violet-100 bg-violet-50/55 text-xs font-black text-violet-700 transition duration-300 group-hover:border-violet-200 group-hover:bg-violet-600 group-hover:text-white">
          مشاهده
          <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
        </div>
      </div>
    </Link>
  );
}

function CardMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[13px] bg-[#FCFBFF] px-2 py-2.5 text-center">
      <div className="flex items-center justify-center gap-1 text-xs font-black text-slate-700">
        <Icon className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
        {value}
      </div>
      <div className="mt-1 text-[9px] font-bold text-slate-400">{label}</div>
    </div>
  );
}

function LeaderboardTable({
  items,
  mode,
}: {
  items: RankingItem[];
  mode: RankingMode;
}) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-[24px] border border-violet-100/90 bg-white shadow-[0_16px_46px_rgba(49,31,94,.045)] md:block">
        <div className="grid grid-cols-[56px_minmax(220px,1.4fr)_120px_minmax(140px,.8fr)_100px_100px_100px] items-center gap-3 border-b border-violet-100 bg-[#FAF8FF] px-4 py-3 text-[11px] font-black text-slate-500">
          <span>#</span>
          <span>عنوان</span>
          <span>دسته‌بندی</span>
          <span>سازنده / ارائه‌دهنده</span>
          <span className="text-center">بازدید</span>
          <span className="text-center">رشد هفته</span>
          <span className="text-center">امتیاز</span>
        </div>

        {items.map((item, index) => (
          <LeaderboardRow
            key={`table-${item.type}-${item.id}`}
            item={item}
            position={index + 4}
            mode={mode}
          />
        ))}
      </div>

      <div className="space-y-3 md:hidden">
        {items.map((item, index) => (
          <LeaderboardMobileCard
            key={`mobile-${item.type}-${item.id}`}
            item={item}
            position={index + 4}
            mode={mode}
          />
        ))}
      </div>
    </>
  );
}

function LeaderboardRow({
  item,
  position,
  mode,
}: {
  item: RankingItem;
  position: number;
  mode: RankingMode;
}) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;
  const metric = metricFor(item, mode);

  return (
    <Link
      href={getItemHref(item)}
      className="group grid grid-cols-[56px_minmax(220px,1.4fr)_120px_minmax(140px,.8fr)_100px_100px_100px] items-center gap-3 border-b border-slate-100 px-4 py-3.5 text-xs transition duration-200 last:border-b-0 hover:bg-violet-50/45"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-slate-100 font-black text-slate-600">
        {fa(position)}
      </span>

      <span className="flex min-w-0 items-center gap-3">
        <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[11px] bg-violet-50">
          {item.image ? (
            <RuntimeImage
              src={item.image}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="grid h-full w-full place-items-center font-black text-violet-700">
              {item.title.slice(0, 1)}
            </span>
          )}
        </span>
        <span className="min-w-0">
          <b className="block truncate text-sm font-black text-slate-900">
            {item.title}
          </b>
          <span className="mt-1 block truncate text-[10px] font-bold text-slate-400">
            {item.description}
          </span>
        </span>
      </span>

      <span
        className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-black ${meta.badge}`}
      >
        <TypeIcon className="h-3 w-3" aria-hidden="true" />
        {meta.label}
      </span>

      <span className="truncate font-bold text-slate-500">
        {item.creator || "جامعه رواج"}
      </span>

      <span className="text-center font-black text-slate-700">
        {compact(item.views)}
      </span>

      <span className="text-center font-black text-emerald-600">
        {item.growth > 0 ? "+" : ""}
        {fa(Math.round(item.growth))}٪
      </span>

      <span className="text-center">
        <b className="inline-flex min-w-[48px] justify-center rounded-full bg-violet-50 px-2.5 py-1.5 font-black text-violet-700">
          {metric.value}
        </b>
      </span>
    </Link>
  );
}

function LeaderboardMobileCard({
  item,
  position,
  mode,
}: {
  item: RankingItem;
  position: number;
  mode: RankingMode;
}) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;
  const metric = metricFor(item, mode);

  return (
    <Link
      href={getItemHref(item)}
      className="block rounded-[22px] border border-violet-100 bg-white p-3.5 shadow-[0_10px_30px_rgba(49,31,94,.045)]"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-slate-100 text-xs font-black text-slate-600">
          {fa(position)}
        </span>

        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-[12px] bg-violet-50">
          {item.image ? (
            <RuntimeImage
              src={item.image}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="grid h-full w-full place-items-center font-black text-violet-700">
              {item.title.slice(0, 1)}
            </span>
          )}
        </span>

        <span className="min-w-0 flex-1">
          <b className="block truncate text-sm font-black text-slate-900">
            {item.title}
          </b>
          <span
            className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-black ${meta.badge}`}
          >
            <TypeIcon className="h-3 w-3" aria-hidden="true" />
            {meta.label}
          </span>
        </span>

        <span className="rounded-[12px] bg-violet-50 px-2.5 py-1.5 text-center text-violet-700">
          <b className="block text-xs font-black">{metric.value}</b>
          <span className="text-[8px] font-bold">{metric.label}</span>
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3">
        <MiniValue label="بازدید" value={compact(item.views)} />
        <MiniValue label="رشد" value={`${item.growth > 0 ? "+" : ""}${fa(Math.round(item.growth))}٪`} />
        <MiniValue label="سازنده" value={item.creator || "رواج"} />
      </div>
    </Link>
  );
}

function MiniValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 text-center">
      <div className="truncate text-xs font-black text-slate-700">{value}</div>
      <div className="mt-1 text-[9px] font-bold text-slate-400">{label}</div>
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
