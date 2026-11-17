"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  Activity,
  Loader2,
  Trophy,
} from "lucide-react";
import { RankingVisualMedia } from "@/components/ranking/RankingVisualMedia";
import type { RankingItem } from "./RankingClient";
import type { PublicRankingHistoryWeek } from "@/lib/data/public-discovery-metrics";
import type { RankingArchiveRange } from "@/lib/data/ranking-archive-range";

const PAGE_SIZE = 4;
const RANGE_OPTIONS: Array<{ value: RankingArchiveRange; label: string }> = [
  { value: "1m", label: "۱ ماه گذشته" },
  { value: "3m", label: "۳ ماه گذشته" },
  { value: "6m", label: "۶ ماه گذشته" },
  { value: "all", label: "کل زمان" },
];
const TOP_PRODUCTS_PER_WEEK = 4;

type HistoryResponse = {
  weeks?: PublicRankingHistoryWeek[];
  nextOffset?: number;
  hasMore?: boolean;
  message?: string;
};

type HistoryItem = PublicRankingHistoryWeek["items"][number];

type DisplayWeek = PublicRankingHistoryWeek & {
  template: boolean;
};

function fa(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value);
}

function compact(value: number) {
  return new Intl.NumberFormat("fa-IR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Math.max(0, Number.isFinite(value) ? value : 0));
}

function weekTitle(offset: number) {
  if (offset === 1) return "هفته گذشته";
  return `${fa(offset)} هفته قبل`;
}

function productHref(item: RankingItem) {
  return item.href?.startsWith("/products/") ? item.href : "/products";
}

function productSlug(item: RankingItem) {
  const href = productHref(item);
  const slug = href.split("/").filter(Boolean).at(-1);
  return slug && slug !== "products" ? slug : `template-${item.id}`;
}

function buildTemplateItems(source: RankingItem[], offset: number): HistoryItem[] {
  const products = source
    .filter((item) => item.type === "product")
    .sort((a, b) => b.score - a.score || b.likes - a.likes);

  if (products.length === 0) return [];

  const start = (Math.max(1, offset) - 1) % products.length;
  const rotated = [...products.slice(start), ...products.slice(0, start)];

  return rotated.slice(0, TOP_PRODUCTS_PER_WEEK).map((item) => ({
    id: item.id,
    type: "product",
    slug: productSlug(item),
    href: productHref(item),
    title: item.title,
    creator: item.creator,
    description: item.description,
    likes: item.likes,
    comments: item.comments,
    buyIntent: item.buyIntent,
    growth: item.growth,
    growthTrend: item.growthTrend ?? "unknown",
    score: item.score,
    emoji: item.emoji,
    image: item.image,
    imageTone: item.imageTone,
  }));
}

export default function RankingHistory({
  templateItems = [],
}: {
  templateItems?: RankingItem[];
}) {
  const [range, setRange] = useState<RankingArchiveRange>("1m");
  const [weeks, setWeeks] = useState<PublicRankingHistoryWeek[]>([]);
  const [nextOffset, setNextOffset] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const requestRef = useRef<AbortController | null>(null);
  const [expandedWeeks, setExpandedWeeks] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const controller = new AbortController();
    requestRef.current = controller;

    const fetchFirstPage = async () => {
      try {
        const response = await fetch(
          `/api/ranking-history?range=${range}&offset=1&limit=${PAGE_SIZE}`,
          { credentials: "include", cache: "no-store", signal: controller.signal },
        );
        const payload = (await response.json()) as HistoryResponse;
        if (!response.ok) throw new Error(payload.message || "دریافت آرشیو ناموفق بود.");
        if (controller.signal.aborted) return;

        const incoming = Array.isArray(payload.weeks) ? payload.weeks : [];
        setWeeks(incoming);
        setNextOffset(Number(payload.nextOffset ?? 1 + incoming.length));
        setHasMore(Boolean(payload.hasMore));
        setExpandedWeeks(new Set(incoming.slice(0, 1).map((week) => week.key)));
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(loadError instanceof Error ? loadError.message : "دریافت آرشیو ناموفق بود.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void Promise.resolve().then(fetchFirstPage);
    return () => controller.abort();
  }, [range, retryCount]);

  function selectRange(nextRange: RankingArchiveRange) {
    if (nextRange === range) return;
    requestRef.current?.abort();
    setRange(nextRange);
    setWeeks([]);
    setNextOffset(1);
    setHasMore(false);
    setLoading(true);
    setError("");
    setExpandedWeeks(new Set());
  }

  function toggleWeek(key: string) {
    setExpandedWeeks((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }


  const displayWeeks = useMemo<DisplayWeek[]>(
    () =>
      weeks.map((week) => {
        const realProducts = week.items
          .filter((item) => item.type === "product")
          .sort((a, b) => b.score - a.score)
          .slice(0, TOP_PRODUCTS_PER_WEEK);
        const template = realProducts.length === 0;

        return {
          ...week,
          items: template ? buildTemplateItems(templateItems, week.offset) : realProducts,
          template,
        };
      }),
    [templateItems, weeks],
  );

  async function loadMore() {
    if (loading || !hasMore) return;

    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/ranking-history?range=${range}&offset=${nextOffset}&limit=${PAGE_SIZE}`,
        { credentials: "include", cache: "no-store", signal: controller.signal },
      );
      const payload = (await response.json()) as HistoryResponse;
      if (!response.ok) throw new Error(payload.message || "دریافت هفته‌های قبلی ناموفق بود.");
      if (controller.signal.aborted) return;

      const incoming = Array.isArray(payload.weeks) ? payload.weeks : [];
      setWeeks((current) => [...current, ...incoming]);
      setNextOffset(Number(payload.nextOffset ?? nextOffset + incoming.length));
      setHasMore(Boolean(payload.hasMore));
    } catch (loadError) {
      if (controller.signal.aborted) return;
      setError(loadError instanceof Error ? loadError.message : "دریافت هفته‌های قبلی ناموفق بود.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function retry() {
    if (weeks.length > 0) {
      void loadMore();
      return;
    }
    setLoading(true);
    setError("");
    setRetryCount((current) => current + 1);
  }

  return (
    <section dir="rtl" className="mx-auto w-full max-w-[1500px] px-3 pb-20 sm:px-5 lg:px-6 xl:px-10">
      <div className="mt-4 border-t border-violet-100 pt-7 sm:mt-6 sm:pt-9">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-sm font-black text-[#6426f3]">
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
              آرشیو رتبه‌بندی
            </div>
            <h2 className="mt-2 text-[23px] font-black tracking-[-0.03em] text-[#171421] min-[390px]:text-[25px] sm:text-[28px] lg:text-[30px] xl:text-[31px]">
              محصولات برتر هفته‌های قبل
            </h2>
            <p className="mt-2 max-w-2xl text-[13px] font-medium leading-7 text-slate-500 sm:text-sm">
              بازه زمانی دلخواهت را انتخاب کن و رتبه‌بندی هفته‌های گذشته را ببین.
            </p>
          </div>
          <span className="self-start rounded-full border border-violet-100 bg-white px-3 py-2 text-xs font-bold text-slate-500 sm:self-auto">
            هر بار {fa(PAGE_SIZE)} هفته
          </span>
        </div>

        <div role="group" aria-label="بازه زمانی آرشیو رتبه‌بندی" className="mt-6 flex flex-wrap gap-2 sm:mt-7">
          {RANGE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={range === option.value}
              onClick={() => selectRange(option.value)}
              className={`cursor-pointer rounded-full border px-4 py-2.5 text-xs font-black transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 sm:px-5 sm:text-sm ${
                range === option.value
                  ? "border-[#6426f3] bg-[#6426f3] text-white"
                  : "border-violet-100 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-[#6426f3]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="mt-7 space-y-5" aria-busy={loading}>
          {loading && displayWeeks.length === 0 ? (
            <div role="status" aria-label="در حال دریافت آرشیو رتبه‌بندی" className="space-y-4">
              {[0, 1, 2].map((index) => (
                <div key={index} className="flex animate-pulse items-center gap-3 rounded-[22px] border border-violet-100 bg-white p-4 sm:rounded-[28px] sm:p-5">
                  <div className="h-11 w-11 shrink-0 rounded-2xl bg-violet-100/80" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-4 w-36 max-w-[65%] rounded-full bg-violet-100" />
                    <div className="h-3 w-52 max-w-[80%] rounded-full bg-slate-100" />
                  </div>
                  <Loader2 className="h-5 w-5 animate-spin text-[#6426f3]" aria-hidden="true" />
                </div>
              ))}
              <span className="sr-only">در حال بارگذاری هفته‌های آرشیو...</span>
            </div>
          ) : null}
          {displayWeeks.map((week) => {
            const expanded = expandedWeeks.has(week.key);
            const panelId = `ranking-history-week-${week.offset}`;

            return (
              <article
                key={week.key}
                className="overflow-hidden rounded-[22px] border border-violet-100/90 bg-white shadow-[0_14px_46px_rgba(49,31,94,0.055)] sm:rounded-[28px]"
              >
                <button
                  type="button"
                  onClick={() => toggleWeek(week.key)}
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  className="group/week flex w-full cursor-pointer flex-col gap-3 border-b border-violet-50 bg-[linear-gradient(90deg,#fff,#fbf9ff)] px-3.5 py-3.5 text-right transition hover:bg-violet-50/40 focus-visible:outline focus-visible:outline-4 focus-visible:outline-violet-200 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-violet-50 text-[#6426f3]">
                      <Trophy className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-[#171421] sm:text-base">{weekTitle(week.offset)}</h3>
                      <p className="mt-0.5 text-xs font-bold text-slate-400">{week.dateRange}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {week.template && week.items.length > 0 ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-100 bg-violet-50 px-2.5 py-1.5 text-[10px] font-black text-violet-600">
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                        آرشیو در حال تکمیل
                      </span>
                    ) : null}
                    <span className="text-xs font-bold text-slate-400">
                      {week.items.length > 0 ? `${fa(week.items.length)} محصول برتر` : "بدون محصول ثبت‌شده"}
                    </span>
                    <span className="group/toggle grid h-8 w-8 place-items-center rounded-full border border-violet-100 bg-white text-violet-600 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:scale-110 hover:border-[#7C3AED] hover:bg-[#7C3AED] hover:text-white hover:shadow-[0_10px_24px_rgba(124,58,237,.28)] active:scale-95">
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-300 ease-out group-hover/toggle:scale-[1.15] ${expanded ? "rotate-180" : ""}`}
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </button>

                {expanded ? (
                  <div id={panelId}>
                    {week.items.length > 0 ? (
                      <div className="grid gap-3 p-2.5 sm:grid-cols-2 sm:p-4 xl:grid-cols-4">
                        {week.items.map((item, index) => (
                          <Link
                            key={`${week.key}-${item.id}-${index}`}
                            href={item.href || "/products"}
                            className="group min-w-0 overflow-hidden rounded-[16px] border border-violet-100/80 bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_14px_34px_rgba(100,38,243,0.08)] sm:flex sm:min-h-[156px] sm:rounded-[20px] xl:block xl:min-h-0"
                          >
                            <div className="relative aspect-[16/9] overflow-hidden bg-slate-100 sm:aspect-auto sm:w-[42%] sm:shrink-0 sm:self-stretch xl:aspect-[16/10] xl:w-full">
                              <RankingVisualMedia
                                key={item.image}
                                src={item.image}
                                alt={item.title}
                                imageClassName="h-full w-full object-cover p-0 transition-transform duration-500 group-hover:scale-[1.025]"
                              />
                              <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/95 text-xs font-black text-[#6426f3] shadow-sm backdrop-blur">
                                {fa(index + 1)}
                              </span>
                            </div>

                            <div className="flex min-w-0 flex-1 flex-col justify-center p-3.5 sm:p-3 xl:p-3.5">
                              <h4 className="truncate text-sm font-black text-[#171421]">{item.title}</h4>
                              <p className="mt-1 truncate text-xs font-bold text-slate-400">{item.creator || "سازنده رواج"}</p>
                              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-[10px] font-bold sm:mt-auto sm:pt-2 xl:mt-3 xl:pt-3 xl:text-[11px]">
                                <span className="inline-flex items-center gap-1 text-slate-400">
                                  <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                                  {compact(item.likes)} تعامل
                                </span>
                                <span className="font-black text-[#6426f3]">{fa(Math.round(item.score))} امتیاز</span>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div className="px-5 py-6 text-sm font-medium leading-7 text-slate-400">
                        برای این هفته هنوز محصولی برای نمایش در آرشیو وجود ندارد.
                      </div>
                    )}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>

        {!loading && !error && displayWeeks.length === 0 ? (
          <div className="mt-6 rounded-[22px] border border-violet-100 bg-white px-5 py-8 text-center text-sm font-bold text-slate-500">
            در این بازه زمانی، آرشیوی برای نمایش وجود ندارد.
          </div>
        ) : null}

        {error ? (
          <div role="alert" className="mt-5 flex flex-col items-center gap-3 text-center">
            <p className="text-sm font-bold text-rose-600">{error}</p>
            <button type="button" onClick={retry} className="cursor-pointer rounded-full border border-violet-200 bg-white px-5 py-2 text-xs font-black text-[#6426f3] hover:bg-violet-50">
              تلاش دوباره
            </button>
          </div>
        ) : null}

        {hasMore && !error ? (
          <div className="mt-7 flex justify-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={loading}
              className="group inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-violet-200 bg-white px-6 text-sm font-black text-[#6426f3] transition-all duration-300 hover:border-violet-300 hover:bg-violet-50 disabled:cursor-wait disabled:opacity-60 sm:w-auto"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden="true" />}
              {loading ? "در حال دریافت..." : "نمایش هفته‌های بیشتر"}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
