"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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
  ShieldCheck,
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
    description: "بر اساس میزان دیده‌شدن و واکنش‌هایی که همین هفته گرفته‌اند",
    icon: Trophy,
  },
  {
    key: "growth",
    label: "بیشترین رشد",
    description: "مواردی که نسبت به قبل بیشتر بالا آمده‌اند",
    icon: TrendingUp,
  },
  {
    key: "engagement",
    label: "بیشترین تعامل",
    description: "مواردی که بیشتر حمایت، گفت‌وگو و واکنش گرفته‌اند",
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
  const heroPreview = useMemo(
    () => sortItems(initialItems, "score").slice(0, 3),
    [initialItems],
  );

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

      <div className="relative mx-auto w-full max-w-[1760px] px-3 pb-4 pt-0 sm:px-5 sm:pb-5 sm:pt-0 lg:px-8 xl:px-10">
        <section className="relative px-0 pb-8 pt-24 sm:px-3 sm:pb-10 sm:pt-28 lg:px-6 lg:pb-12 lg:pt-32 xl:pt-36">
          <div className="mx-auto max-w-[1500px] overflow-hidden rounded-[28px] border border-violet-100/90 bg-white/92 shadow-[0_24px_70px_rgba(61,42,108,0.07)] sm:rounded-[34px]">
            <div className="grid lg:grid-cols-[minmax(0,1.08fr)_minmax(340px,.92fr)]">
              <div className="relative px-5 py-9 text-right sm:px-8 sm:py-11 lg:px-10 lg:py-14 xl:px-12">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_88%_12%,rgba(124,58,237,0.10),transparent_34%),linear-gradient(180deg,#fff_0%,#fdfcff_100%)]"
                />

                <div className="inline-flex items-center gap-2 rounded-full border border-violet-100 bg-violet-50/75 px-4 py-2 text-xs font-black text-violet-700 sm:text-sm">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  رتبه‌بندی هفتگی
                </div>

                <h1 className="mt-5 max-w-4xl text-[34px] font-black leading-[1.5] tracking-[-0.045em] text-[#191247] sm:text-[44px] lg:text-[50px] lg:leading-[1.4]">
                  این هفته چه چیزهایی بیشتر
                  <span className="mr-2 text-[#6426f3]">توجه گرفته‌اند؟</span>
                </h1>

                <p className="mt-4 max-w-2xl text-sm font-semibold leading-8 text-slate-500 sm:text-base sm:leading-9">
                  هر هفته محصول‌ها، نیازها و همراهی‌هایی را که بیشتر دیده
                  شده‌اند و واکنش گرفته‌اند، یک‌جا جمع می‌کنیم.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-500 sm:text-xs">
                  <span className="rounded-full border border-slate-200 bg-white px-3 py-2">
                    {period.label}
                  </span>
                  {period.dateRange ? (
                    <span className="rounded-full border border-slate-200 bg-white px-3 py-2">
                      {period.dateRange}
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-2 text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    به‌روزرسانی هفتگی
                  </span>
                </div>

                <div className="mt-7 grid max-w-xl grid-cols-3 gap-2 sm:gap-3">
                  <HeroStat value={fa(productCount)} label="محصول" icon={Box} />
                  <HeroStat value={fa(ideaCount)} label="نیاز" icon={Lightbulb} />
                  <HeroStat value={fa(campaignCount)} label="همراهی" icon={Megaphone} />
                </div>
              </div>

              <div className="border-t border-violet-100 bg-[#FAF8FF] p-5 sm:p-6 lg:border-r lg:border-t-0 lg:p-7">
                <div className="flex items-center justify-between gap-3 px-1">
                  <div>
                    <div className="text-xs font-black text-violet-700">این هفته در یک نگاه</div>
                    <div className="mt-1 text-sm font-black text-slate-900 sm:text-base">
                      سه مورد اول
                    </div>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1.5 text-[10px] font-bold text-slate-400 ring-1 ring-violet-100">
                    {fa(initialItems.length)} مورد
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {heroPreview.map((item, index) => (
                    <Link
                      key={`hero-${item.type}-${item.id}`}
                      href={getItemHref(item)}
                      className="group grid w-full grid-cols-[40px_48px_minmax(0,1fr)_auto] items-center gap-3 rounded-[18px] border border-violet-100/80 bg-white px-3 py-3 transition duration-200 hover:border-violet-200 hover:shadow-[0_10px_28px_rgba(100,38,243,0.07)]"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-violet-50 text-sm font-black leading-none text-violet-700">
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
                          <span className="grid h-full w-full place-items-center text-sm font-black text-violet-700">
                            {item.title.slice(0, 1)}
                          </span>
                        )}
                      </span>

                      <span className="min-w-0">
                        <span className="block truncate text-sm font-black text-slate-900">
                          {item.title}
                        </span>
                        <span className="mt-1 block truncate text-[10px] font-bold text-slate-400">
                          {typeMeta[item.type].label}
                          {item.creator ? ` · ${item.creator}` : ""}
                        </span>
                      </span>

                      <span className="shrink-0 text-left">
                        <b className="block text-xs font-black text-violet-700">
                          {fa(Math.round(item.score))}
                        </b>
                        <span className="text-[9px] font-bold text-slate-400">امتیاز</span>
                      </span>
                    </Link>
                  ))}

                  {heroPreview.length === 0 ? (
                    <div className="rounded-[18px] border border-dashed border-violet-200 bg-white/70 px-4 py-8 text-center text-sm font-bold text-slate-400">
                      هنوز چیزی برای رتبه‌بندی این هفته ثبت نشده.
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="mx-auto max-w-[1500px]">
          <section className="relative z-20 isolate overflow-visible rounded-[2rem] border border-violet-100/80 bg-white/95 sm:rounded-[2.5rem]">
            <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[radial-gradient(circle_at_8%_0%,rgba(167,139,250,0.07)_0%,transparent_34%),radial-gradient(circle_at_92%_100%,rgba(124,58,237,0.055)_0%,transparent_32%)]" />

            <div className="relative space-y-3 px-3 py-3 sm:px-4 sm:py-4 lg:px-6 lg:py-4">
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

              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {filterOptions.map((item) => {
                    const Icon = item.icon;
                    const active = item.key === filter;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setFilter(item.key)}
                        aria-pressed={active}
                        className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs font-black transition-all duration-200 active:scale-[0.98] sm:px-4 ${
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

                <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:justify-end">
                  {rankingModes.map((item) => {
                    const Icon = item.icon;
                    const active = item.key === mode;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setMode(item.key)}
                        aria-pressed={active}
                        className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs font-black transition-all duration-200 active:scale-[0.98] sm:px-4 ${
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

          <div className="mt-7 flex flex-col gap-2 sm:mt-9 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 text-right">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-100 sm:h-10 sm:w-10"
                >
                  <Trophy className="h-5 w-5" />
                </span>
                <h2 className="text-xl font-black tracking-[-0.035em] text-slate-950 sm:text-2xl lg:text-[2rem]">
                  سه رتبه اول این هفته
                </h2>
              </div>
              <p className="mt-2 max-w-2xl text-xs font-bold leading-6 text-slate-500 sm:text-sm sm:leading-7">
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
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-5">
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
                        بقیه رتبه‌ها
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
                      این فهرست تا پایان هفته می‌تواند جابه‌جا شود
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
    <div className="rounded-[18px] border border-violet-100 bg-white px-3 py-3.5 text-center shadow-[0_8px_24px_rgba(76,29,149,0.04)]">
      <div className="flex items-center justify-center gap-1.5 text-violet-700">
        <Icon className="h-4 w-4" aria-hidden="true" />
        <span className="text-base font-black sm:text-lg">{value}</span>
      </div>
      <div className="mt-1 text-[10px] font-bold text-slate-500 sm:text-xs">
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

  const rankTone =
    position === 1
      ? "bg-amber-400 text-amber-950"
      : position === 2
        ? "bg-slate-200 text-slate-700"
        : "bg-[#D98A62] text-white";

  return (
    <Link
      href={getItemHref(item)}
      className="group flex h-full min-h-[420px] flex-col overflow-hidden rounded-[24px] border border-violet-100 bg-white p-3.5 text-right shadow-[0_16px_48px_rgba(49,31,94,0.055)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_22px_56px_rgba(100,38,243,0.09)] sm:p-4"
    >
      <div className="flex items-center justify-between gap-3 px-0.5 pb-3">
        <div className="flex items-center gap-2">
          <span className={`grid h-9 w-9 place-items-center rounded-[12px] text-sm font-black ${rankTone}`}>
            {fa(position)}
          </span>
          <div>
            <div className="text-xs font-black text-slate-900">
              رتبه {fa(position)}
            </div>
            <div className="mt-0.5 text-[10px] font-bold text-slate-400">
              {metric.value} {metric.label}
            </div>
          </div>
        </div>

        <span className={`rounded-full border px-2.5 py-1 text-[10px] font-black ${meta.badge}`}>
          {meta.label}
        </span>
      </div>

      <div className="relative h-[190px] overflow-hidden rounded-[19px] bg-violet-50 sm:h-[210px]">
        {item.image ? (
          <RuntimeImage
            src={item.image}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.025]"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-gradient-to-br from-violet-100 to-violet-50 text-4xl font-black text-violet-700">
            {item.title.slice(0, 1)}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/20 via-transparent to-transparent" />
      </div>

      <h3 className="mt-4 line-clamp-1 text-lg font-black tracking-[-0.025em] text-slate-950 sm:text-xl">
        {item.title}
      </h3>
      <p className="mt-1 line-clamp-1 text-xs font-bold text-slate-400">
        {item.creator || "جامعه رواج"}
      </p>
      <p className="mt-2.5 line-clamp-2 min-h-[52px] text-sm font-medium leading-6 text-slate-500">
        {item.description}
      </p>

      <div className="mt-auto grid grid-cols-3 gap-2 border-t border-slate-100 pt-4">
        <MiniStat label="بازدید" value={compact(item.views)} />
        <MiniStat label="واکنش" value={compact(item.likes)} />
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
      className="group grid grid-cols-[48px_1fr] gap-3 rounded-[20px] border border-violet-100/80 bg-white p-3 text-right shadow-[0_10px_36px_rgba(35,21,85,0.045)] transition duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_18px_48px_rgba(100,38,243,0.09)] sm:grid-cols-[56px_76px_minmax(0,1fr)_auto] sm:items-center sm:p-4"
    >
      <div className="grid h-12 w-12 place-items-center rounded-[14px] bg-[#F6F2FF] text-base font-black text-[#6426f3] sm:h-14 sm:w-14">
        {fa(position)}
      </div>
      <div className="hidden sm:block">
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
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-bold text-slate-400 sm:hidden">
          <span>{compact(item.views)} بازدید</span>
          <span>{compact(item.likes)} تعامل</span>
          <span className="text-[#6426f3]">
            {metric.value} {metric.label}
          </span>
        </div>
      </div>

      <div className="col-span-2 hidden items-center gap-5 sm:col-span-1 sm:flex">
        <RowMetric icon={Eye} value={compact(item.views)} label="بازدید" />
        <RowMetric
          icon={MessageCircle}
          value={compact(item.comments)}
          label="گفت‌وگو"
        />
        <div className="min-w-[88px] rounded-[14px] bg-violet-50 px-3 py-2 text-center">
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
}: {
  item: RankingItem;
  compactVisual?: boolean;
}) {
  const sizeClass = compactVisual
    ? "h-[68px] w-[68px] rounded-[16px]"
    : "h-[190px] rounded-[20px] sm:h-[205px]";

  return (
    <div
      className={`relative mt-4 overflow-hidden bg-[radial-gradient(circle_at_50%_18%,rgba(255,255,255,.95),rgba(245,243,255,.72)_48%,rgba(124,58,237,.08)_100%)] ${sizeClass} ${compactVisual ? "mt-0" : ""}`}
    >
      {item.image ? (
        <RuntimeImage
          src={item.image}
          alt={item.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
        />
      ) : (
        <div className="grid h-full w-full place-items-center text-4xl">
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
