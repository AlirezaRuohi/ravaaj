"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  Eye,
  Loader2,
  Trophy,
} from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import type { RankingItem } from "./RankingClient";
import type { RankingHistoryWeek } from "@/lib/data/ranking-history";

const PAGE_SIZE = 5;
const TOP_PRODUCTS_PER_WEEK = 4;

type HistoryResponse = {
  weeks?: RankingHistoryWeek[];
  nextOffset?: number;
  hasMore?: boolean;
  message?: string;
};

type HistoryItem = RankingHistoryWeek["items"][number];

type DisplayWeek = RankingHistoryWeek & {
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
    .sort((a, b) => b.score - a.score || b.views - a.views);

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
    views: item.views,
    comments: item.comments,
    buyIntent: item.buyIntent,
    growth: item.growth,
    score: item.score,
    emoji: item.emoji,
    image: item.image,
    imageTone: item.imageTone,
  }));
}

export default function RankingHistory({
  initialWeeks,
  templateItems = [],
}: {
  initialWeeks: RankingHistoryWeek[];
  templateItems?: RankingItem[];
}) {
  const [weeks, setWeeks] = useState(initialWeeks);
  const [nextOffset, setNextOffset] = useState(1 + initialWeeks.length);
  const [hasMore, setHasMore] = useState(initialWeeks.length === PAGE_SIZE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expandedWeeks, setExpandedWeeks] = useState<Set<string>>(
    () => new Set(initialWeeks.slice(0, 1).map((week) => week.key)),
  );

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
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/ranking-history?offset=${nextOffset}&limit=${PAGE_SIZE}`, {
        credentials: "include",
        cache: "no-store",
      });
      const payload = (await response.json()) as HistoryResponse;
      if (!response.ok) throw new Error(payload.message || "دریافت هفته‌های قبلی ناموفق بود.");
      const incoming = Array.isArray(payload.weeks) ? payload.weeks : [];
      setWeeks((current) => [...current, ...incoming]);
      setNextOffset(Number(payload.nextOffset ?? nextOffset + incoming.length));
      setHasMore(Boolean(payload.hasMore));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "دریافت هفته‌های قبلی ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section dir="rtl" className="mx-auto w-full max-w-[1500px] px-3 pb-20 sm:px-5 lg:px-6 xl:px-10">
      <div className="mt-8 border-t border-violet-100 pt-8 sm:mt-12 sm:pt-12">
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
              هر هفته را جداگانه باز یا جمع کن؛ هفته‌های قدیمی‌تر هم با دکمه پایین به آرشیو اضافه می‌شوند.
            </p>
          </div>
          <span className="self-start rounded-full border border-violet-100 bg-white px-3 py-2 text-xs font-bold text-slate-500 sm:self-auto">
            هر بار {fa(PAGE_SIZE)} هفته
          </span>
        </div>

        <div className="mt-7 space-y-5">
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
                    <span className="grid h-8 w-8 place-items-center rounded-full border border-violet-100 bg-white text-violet-600 shadow-sm transition-all duration-300 ease-out group-hover/week:-translate-y-0.5 group-hover/week:scale-110 group-hover/week:border-violet-500 group-hover/week:bg-violet-600 group-hover/week:text-white group-hover/week:shadow-[0_10px_24px_rgba(109,40,217,.24)] group-active/week:scale-95">
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-300 ease-out group-hover/week:scale-110 ${expanded ? "rotate-180" : ""}`}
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
                              {item.image ? (
                                <RuntimeImage
                                  src={item.image}
                                  alt={item.title}
                                  loading="lazy"
                                  className="h-full w-full object-cover p-0 transition-transform duration-500 group-hover:scale-[1.025]"
                                />
                              ) : (
                                <div className="grid h-full w-full place-items-center bg-violet-50 text-3xl font-black text-violet-600">
                                  {item.title.slice(0, 1)}
                                </div>
                              )}
                              <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/95 text-xs font-black text-[#6426f3] shadow-sm backdrop-blur">
                                {fa(index + 1)}
                              </span>
                            </div>

                            <div className="flex min-w-0 flex-1 flex-col justify-center p-3.5 sm:p-3 xl:p-3.5">
                              <h4 className="truncate text-sm font-black text-[#171421]">{item.title}</h4>
                              <p className="mt-1 truncate text-xs font-bold text-slate-400">{item.creator || "سازنده رواج"}</p>
                              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-[10px] font-bold sm:mt-auto sm:pt-2 xl:mt-3 xl:pt-3 xl:text-[11px]">
                                <span className="inline-flex items-center gap-1 text-slate-400">
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  {compact(item.views)} بازدید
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

        {error ? <p className="mt-4 text-center text-sm font-bold text-rose-600">{error}</p> : null}

        {hasMore ? (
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
