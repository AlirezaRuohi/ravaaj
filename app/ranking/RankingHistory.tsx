"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, ChevronDown, Eye, Loader2, Trophy } from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import type { RankingItem } from "./RankingClient";
import type { RankingHistoryWeek } from "@/lib/data/ranking-history";

const PAGE_SIZE = 5;
const TOP_PRODUCTS_PER_WEEK = 3;

type HistoryResponse = {
  weeks?: RankingHistoryWeek[];
  nextOffset?: number;
  hasMore?: boolean;
  message?: string;
};

type HistoryItem = RankingHistoryWeek["items"][number];
type DisplayWeek = RankingHistoryWeek & { template: boolean };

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
      const response = await fetch(
        `/api/ranking-history?offset=${nextOffset}&limit=${PAGE_SIZE}`,
        { credentials: "include", cache: "no-store" },
      );
      const payload = (await response.json()) as HistoryResponse;
      if (!response.ok) {
        throw new Error(payload.message || "دریافت هفته‌های قبلی ناموفق بود.");
      }

      const incoming = Array.isArray(payload.weeks) ? payload.weeks : [];
      setWeeks((current) => [...current, ...incoming]);
      setNextOffset(Number(payload.nextOffset ?? nextOffset + incoming.length));
      setHasMore(Boolean(payload.hasMore));
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "دریافت هفته‌های قبلی ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section dir="rtl" className="mx-auto w-full max-w-[1560px] px-3 pb-20 sm:px-5 lg:px-8 xl:px-10">
      <div className="mt-12 border-t border-violet-100 pt-10 sm:mt-14 sm:pt-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-violet-50 text-violet-700 ring-1 ring-violet-100">
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[24px] font-black tracking-[-0.035em] text-[#171421] sm:text-[30px]">هفته‌های قبل</h2>
              <p className="mt-0.5 text-xs font-bold text-slate-400 sm:text-sm">مرور رتبه‌بندی هفته‌های گذشته</p>
            </div>
          </div>

          <span className="self-start rounded-full border border-violet-100 bg-white px-3 py-2 text-[11px] font-bold text-slate-500 shadow-sm sm:self-auto">
            هر بار {fa(PAGE_SIZE)} هفته
          </span>
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {displayWeeks.map((week) => (
            <WeekCard key={week.key} week={week} />
          ))}
        </div>

        {error ? <p className="mt-4 text-center text-sm font-bold text-rose-600">{error}</p> : null}

        {hasMore ? (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={loading}
              className="group inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-violet-200 bg-white px-6 text-sm font-black text-violet-700 shadow-[0_10px_28px_rgba(100,38,243,.06)] transition-all duration-300 hover:border-violet-300 hover:bg-violet-50 disabled:cursor-wait disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden="true" />
              )}
              {loading ? "در حال دریافت..." : "هفته‌های قدیمی‌تر"}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function WeekCard({ week }: { week: DisplayWeek }) {
  return (
    <article className="group overflow-hidden rounded-[22px] border border-violet-100/90 bg-white p-3.5 shadow-[0_12px_36px_rgba(49,31,94,.045)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_18px_42px_rgba(100,38,243,.08)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-[#171421] sm:text-base">{weekTitle(week.offset)}</h3>
          <p className="mt-1 text-[10px] font-bold text-slate-400 sm:text-[11px]">{week.dateRange}</p>
        </div>
        <span className="grid h-8 w-8 place-items-center rounded-[11px] bg-violet-50 text-violet-700">
          <Trophy className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      {week.items.length > 0 ? (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {week.items.map((item, index) => (
              <Link
                key={`${week.key}-${item.id}-${index}`}
                href={item.href || "/products"}
                className="group/item min-w-0"
                aria-label={item.title}
              >
                <div className="relative aspect-square overflow-hidden rounded-[15px] bg-violet-50">
                  {item.image ? (
                    <RuntimeImage
                      src={item.image}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover/item:scale-[1.04]"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-lg font-black text-violet-700">
                      {item.title.slice(0, 1)}
                    </div>
                  )}
                  <span
                    className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-[9px] text-[10px] font-black leading-none shadow-sm ${
                      index === 0
                        ? "bg-amber-400 text-amber-950"
                        : index === 1
                          ? "bg-slate-200 text-slate-700"
                          : "bg-[#E7A77F] text-white"
                    }`}
                  >
                    {fa(index + 1)}
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-[12px] bg-[#FCFBFF] px-2 py-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[11px] font-black text-slate-700">
                <Eye className="h-3 w-3 text-violet-500" aria-hidden="true" />
                {compact(week.items.reduce((sum, item) => sum + item.views, 0))}
              </div>
              <div className="mt-1 text-[8px] font-bold text-slate-400">مجموع بازدید</div>
            </div>

            <div className="rounded-[12px] bg-violet-50 px-2 py-2 text-center text-violet-700">
              <div className="text-[11px] font-black">{fa(Math.round(week.items[0]?.score || 0))}</div>
              <div className="mt-1 text-[8px] font-bold text-violet-400">امتیاز رتبه اول</div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="text-[9px] font-bold text-slate-400">
              {week.template ? "نمونه آرشیو" : `${fa(week.items.length)} مورد برتر`}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-black text-violet-700">
              مشاهده جزئیات
              <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-x-0.5" aria-hidden="true" />
            </span>
          </div>
        </>
      ) : (
        <div className="mt-4 rounded-[16px] border border-dashed border-violet-200 bg-violet-50/35 px-3 py-7 text-center text-xs font-bold text-slate-400">
          داده‌ای برای این هفته ثبت نشده.
        </div>
      )}
    </article>
  );
}
