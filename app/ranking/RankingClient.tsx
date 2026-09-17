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

      <div className="relative mx-auto w-full max-w-[1760px] px-3 pb-16 sm:px-5 lg:px-8 xl:px-10">
        <section className="relative isolate min-h-[360px] px-0 pb-5 pt-24 sm:min-h-[420px] sm:px-3 sm:pb-7 sm:pt-28 lg:min-h-[500px] lg:px-6 lg:pb-9 lg:pt-32 xl:pt-36">
          <div className="pointer-events-none absolute inset-x-[-22vw] top-[-135px] bottom-[-2px] -z-10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_28%,rgba(167,139,250,0.34)_0%,rgba(167,139,250,0)_30%),radial-gradient(circle_at_82%_24%,rgba(221,214,254,0.54)_0%,rgba(221,214,254,0)_34%),radial-gradient(circle_at_50%_18%,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0)_44%)]" />
            <div className="absolute inset-0 opacity-45 [mask-image:radial-gradient(circle_at_center,black_38%,transparent_86%)] bg-[radial-gradient(circle,rgba(124,58,237,0.14)_2.1px,transparent_2.1px)] bg-[size:42px_42px]" />
            <div className="absolute left-[4%] top-[58px] h-[330px] w-[330px] rounded-full border border-violet-200/35 opacity-60" />
            <div className="absolute right-[3%] top-[150px] h-[300px] w-[300px] rounded-full border border-violet-100/65 opacity-65" />
          </div>

          <div className="pointer-events-none absolute inset-0 -z-10">
            <span className="absolute left-[9%] top-[27%] h-4 w-4 rotate-45 rounded-[4px] bg-violet-300/60" />
            <span className="absolute right-[13%] top-[24%] h-4 w-4 rounded-full bg-violet-600/55" />
            <span className="absolute left-[20%] bottom-[22%] h-3.5 w-3.5 rounded-full bg-violet-200/85" />
            <span className="absolute right-[24%] bottom-[19%] hidden h-4 w-4 rotate-45 rounded-[4px] bg-violet-200/75 sm:block" />
          </div>

          <div className="relative z-10 mx-auto max-w-6xl text-center">
            <div className="relative mx-auto inline-flex items-center gap-2 overflow-hidden rounded-full border border-violet-100 bg-white/68 px-4 py-2 text-xs font-black text-violet-700 sm:text-sm">
              <Trophy className="h-4 w-4" aria-hidden="true" />
              رتبه‌بندی هفتگی رواج
            </div>

            <h1 className="mt-5 text-[2.25rem] font-black leading-[1.16] tracking-[-0.055em] text-[#191247] sm:text-5xl md:text-6xl lg:text-[5rem] lg:leading-[1.07] xl:text-[5.7rem]">
              ببین چه چیزهایی{" "}
              <span className="bg-[linear-gradient(90deg,#5B21B6,#7C3AED,#4C1D95)] bg-clip-text text-transparent">
                این هفته جلو افتاده‌اند
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-3xl text-sm font-bold leading-7 text-slate-500 sm:text-lg sm:leading-8 lg:text-[1.35rem] lg:leading-10 xl:text-[1.55rem]">
              محصول‌ها، نیازها و همراهی‌هایی که این هفته بیشتر دیده شده‌اند،
              تعامل گرفته‌اند و رشد کرده‌اند.
            </p>

            <div className="mx-auto mt-5 grid max-w-[390px] grid-cols-3 gap-2 px-2 sm:mt-7 sm:flex sm:max-w-none sm:flex-wrap sm:items-center sm:justify-center sm:gap-4 sm:px-0 lg:gap-5">
              <HeroStat value={fa(productCount)} label="محصول" icon={Box} />
              <HeroStat value={fa(ideaCount)} label="نیاز" icon={Lightbulb} />
              <HeroStat value={fa(campaignCount)} label="همراهی" icon={Megaphone} />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-slate-500 sm:text-xs">
              <span className="rounded-full border border-violet-100 bg-white/80 px-3 py-2">
                {period.label}
              </span>
              {period.dateRange ? (
                <span className="rounded-full border border-violet-100 bg-white/80 px-3 py-2">
                  {period.dateRange}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-2 text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                داده واقعی رواج
              </span>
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
                        className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-2xl border px-3.5 text-xs font-black transition-all duration-200 active:scale-[0.98] sm:px-4 ${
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
                        className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-2xl border px-3.5 text-xs font-black transition-all duration-200 active:scale-[0.98] sm:px-4 ${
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

          <div className="mt-9 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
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
              <div className="mt-5 grid grid-cols-1 gap-3 overflow-visible sm:mt-6 sm:grid-cols-2 sm:gap-4 lg:mt-10 lg:grid-cols-3 lg:items-end lg:gap-5 xl:gap-6">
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

          <section className="mt-12 overflow-hidden rounded-[26px] border border-violet-100 bg-[linear-gradient(135deg,#ffffff_0%,#faf7ff_55%,#fffaf0_100%)] p-5 shadow-[0_22px_65px_rgba(73,47,126,0.07)] sm:p-8 lg:p-9">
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
    <div className="group relative isolate flex min-h-[76px] cursor-default flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[1.35rem] border border-violet-100/80 bg-white/65 px-2 py-2.5 text-center shadow-[0_8px_20px_rgba(76,29,149,.045)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-violet-200 hover:bg-white/82 sm:min-h-[50px] sm:flex-row sm:gap-3 sm:rounded-full sm:px-5 sm:py-2.5 lg:px-7">
      <span className="relative z-10 flex h-8 w-8 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 transition-colors duration-300 group-hover:bg-violet-50 sm:h-9 sm:w-9 sm:rounded-full">
        <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" aria-hidden="true" />
      </span>
      <span className="relative z-10 flex items-baseline gap-1.5">
        <b className="text-base font-black text-[#191247] sm:text-lg">{value}</b>
        <span className="text-[10px] font-black text-slate-600 sm:text-sm">{label}</span>
      </span>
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
  const rankLabel =
    position === 1
      ? "رتبه اول"
      : position === 2
        ? "رتبه دوم"
        : "رتبه سوم";

  const podiumPosition = first
    ? "sm:col-span-2 lg:col-span-1 lg:order-2 lg:-translate-y-5"
    : position === 2
      ? "lg:order-1"
      : "lg:order-3";

  const shellTone = first
    ? "border-violet-200/90 shadow-[0_20px_55px_rgba(109,40,217,0.13)] hover:shadow-[0_24px_65px_rgba(109,40,217,0.18)]"
    : position === 2
      ? "border-slate-200/90 shadow-[0_14px_38px_rgba(15,23,42,0.07)] hover:shadow-[0_20px_48px_rgba(15,23,42,0.11)]"
      : "border-[#E8C0AA] shadow-[0_14px_38px_rgba(154,77,45,0.09)] hover:shadow-[0_20px_48px_rgba(154,77,45,0.14)]";

  const badgeTone = first
    ? "border-amber-200 bg-amber-400 text-amber-950 shadow-[0_8px_22px_rgba(245,158,11,0.28)]"
    : position === 2
      ? "border-slate-200 bg-slate-200 text-slate-700 shadow-[0_8px_20px_rgba(100,116,139,0.18)]"
      : "border-[#C8754D] bg-[#D98A62] text-white shadow-[0_8px_20px_rgba(180,83,45,0.22)]";

  const mediaHeight = first
    ? "h-[230px] min-[420px]:h-[250px] sm:h-[292px] lg:h-[300px] xl:h-[325px]"
    : "h-[220px] sm:h-[235px] lg:h-[250px] xl:h-[270px]";

  return (
    <article
      className={[
        "group relative overflow-visible transition-transform duration-300 ease-out hover:-translate-y-1",
        podiumPosition,
      ].join(" ")}
    >
      <Link
        href={getItemHref(item)}
        aria-label={`${rankLabel}: ${item.title}`}
        className={[
          "block overflow-hidden rounded-[1.55rem] border bg-white transition-all duration-300 sm:rounded-[1.8rem]",
          shellTone,
        ].join(" ")}
      >
        <div className={["relative overflow-hidden bg-slate-100", mediaHeight].join(" ")}>
          {item.image ? (
            <RuntimeImage
              src={item.image}
              alt={item.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
            />
          ) : (
            <div className="grid h-full w-full place-items-center bg-gradient-to-br from-violet-100 to-violet-50 text-5xl font-black text-violet-700">
              {item.emoji || "ر"}
            </div>
          )}

          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.02)_32%,rgba(15,23,42,0.62)_100%)]" />
          <div className="absolute inset-x-0 top-0 h-24 bg-[linear-gradient(180deg,rgba(255,255,255,0.34),transparent)]" />

          <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-3 sm:inset-x-4 sm:top-4">
            <span
              className={[
                "inline-flex h-11 min-w-11 items-center justify-center rounded-2xl border-2 px-2.5 text-lg font-black backdrop-blur-sm sm:h-12 sm:min-w-12 sm:text-xl",
                badgeTone,
              ].join(" ")}
            >
              {fa(position)}
            </span>

            {first ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/65 bg-white/88 px-2.5 py-1.5 text-[10px] font-black text-amber-700 shadow-sm backdrop-blur sm:text-[11px]">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                انتخاب اول این هفته
              </span>
            ) : null}
          </div>

          <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-3 sm:inset-x-5 sm:bottom-4">
            <span className="rounded-full border border-white/25 bg-slate-950/35 px-2.5 py-1 text-[10px] font-black text-white backdrop-blur-md sm:text-[11px]">
              {meta.label}
            </span>
            <span className="text-[11px] font-black text-white/95 drop-shadow sm:text-xs">
              {rankLabel}
            </span>
          </div>
        </div>

        <div className={first ? "p-4 sm:p-5 lg:px-6 lg:pb-4 lg:pt-5" : "p-4 sm:p-5"}>
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0">
              <h3
                className={[
                  "truncate font-black tracking-[-0.025em] text-slate-950",
                  first ? "text-xl sm:text-2xl" : "text-lg sm:text-xl",
                ].join(" ")}
              >
                {item.title}
              </h3>
              <p className="mt-1.5 line-clamp-2 text-xs font-bold leading-6 text-slate-500 sm:text-sm">
                {item.description}
              </p>
            </div>

            <span className="mt-0.5 shrink-0 rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-700 ring-1 ring-violet-100 sm:text-[11px]">
              {metric.value} {metric.label}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
            <div className="flex min-w-0 items-center gap-4 text-[11px] font-black text-slate-500 sm:text-xs">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Eye className="h-4 w-4 text-violet-500" aria-hidden="true" />
                <b className="text-slate-800">{compact(item.views)}</b> بازدید
              </span>
              <span className="hidden items-center gap-1.5 whitespace-nowrap min-[420px]:inline-flex">
                <MessageCircle className="h-4 w-4 text-violet-500" aria-hidden="true" />
                <b className="text-slate-800">{compact(item.comments)}</b> گفت‌وگو
              </span>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-black text-violet-700 transition group-hover:text-violet-900 sm:text-xs">
              مشاهده
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />
            </span>
          </div>
        </div>
      </Link>

      <div
        aria-hidden="true"
        className={[
          "mx-auto h-1.5 rounded-b-full opacity-80 transition-opacity duration-300 group-hover:opacity-100",
          first
            ? "w-[84%] bg-amber-300/85"
            : position === 2
              ? "w-[72%] bg-slate-300/85"
              : "w-[62%] bg-[#CF7B55]/80",
        ].join(" ")}
      />
    </article>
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
          {item.emoji || "ر"}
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
