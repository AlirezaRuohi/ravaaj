"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, ChevronDown, Loader2, Trophy } from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import type { RankingHistoryWeek } from "@/lib/data/ranking-history";

const PAGE_SIZE = 5;

type HistoryResponse = {
  weeks?: RankingHistoryWeek[];
  nextOffset?: number;
  hasMore?: boolean;
  message?: string;
};

function fa(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value);
}

function weekTitle(offset: number) {
  if (offset === 1) return "هفته گذشته";
  return `${fa(offset)} هفته قبل`;
}

export default function RankingHistory({ initialWeeks }: { initialWeeks: RankingHistoryWeek[] }) {
  const [weeks, setWeeks] = useState(initialWeeks);
  const [nextOffset, setNextOffset] = useState(1 + initialWeeks.length);
  const [hasMore, setHasMore] = useState(initialWeeks.length === PAGE_SIZE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
    <section dir="rtl" className="mx-auto w-full max-w-[1500px] px-3 pb-20 sm:px-5 lg:px-8 xl:px-10">
      <div className="mt-14 border-t border-violet-100 pt-10 sm:mt-16 sm:pt-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-sm font-black text-[#6426f3]">
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
              آرشیو رتبه‌بندی
            </div>
            <h2 className="mt-2 text-[25px] font-black tracking-[-0.035em] text-[#171421] sm:text-[31px]">
              هفته‌های قبل رواج
            </h2>
            <p className="mt-2 max-w-2xl text-sm font-medium leading-7 text-slate-500">
              نتیجه هفته‌های گذشته را ببین و تغییر جایگاه‌ها را در طول زمان دنبال کن.
            </p>
          </div>
          <span className="self-start rounded-full border border-violet-100 bg-white px-3 py-2 text-xs font-bold text-slate-500 sm:self-auto">
            هر بار {fa(PAGE_SIZE)} هفته
          </span>
        </div>

        <div className="mt-7 space-y-4">
          {weeks.map((week) => (
            <article
              key={week.key}
              className="overflow-hidden rounded-[26px] border border-violet-100/90 bg-white shadow-[0_14px_46px_rgba(49,31,94,0.055)]"
            >
              <div className="flex flex-col gap-2 border-b border-violet-50 bg-[linear-gradient(90deg,#fff,#fbf9ff)] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-violet-50 text-[#6426f3]">
                    <Trophy className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-[#171421] sm:text-base">{weekTitle(week.offset)}</h3>
                    <p className="mt-0.5 text-xs font-bold text-slate-400">{week.dateRange}</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-400">
                  {week.items.length > 0 ? `${fa(week.items.length)} مورد رتبه‌بندی‌شده` : "بدون فعالیت ثبت‌شده"}
                </span>
              </div>

              {week.items.length > 0 ? (
                <div className="grid gap-0 divide-y divide-violet-50 md:grid-cols-3 md:divide-x md:divide-y-0 md:divide-x-reverse">
                  {week.items.slice(0, 3).map((item, index) => (
                    <Link
                      key={`${week.key}-${item.type}-${item.id}`}
                      href={item.href || "/ranking"}
                      className="group flex min-w-0 items-center gap-3 px-4 py-4 transition-colors duration-300 hover:bg-violet-50/55"
                    >
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[16px] bg-slate-100">
                        {item.image ? (
                          <RuntimeImage
                            src={item.image}
                            alt={item.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.035]"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-2xl">{item.emoji || "✨"}</div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-50 text-xs font-black text-[#6426f3]">
                            {fa(index + 1)}
                          </span>
                          <h4 className="truncate text-sm font-black text-[#171421]">{item.title}</h4>
                        </div>
                        <p className="mt-1.5 truncate text-xs font-bold text-slate-400">{item.creator}</p>
                        <p className="mt-1 text-xs font-black text-[#6426f3]">{fa(Math.round(item.score))} امتیاز</p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="px-5 py-6 text-sm font-medium leading-7 text-slate-400">
                  برای این هفته داده کافی برای ساخت رتبه‌بندی ثبت نشده است.
                </div>
              )}
            </article>
          ))}
        </div>

        {error ? <p className="mt-4 text-center text-sm font-bold text-rose-600">{error}</p> : null}

        {hasMore ? (
          <div className="mt-7 flex justify-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={loading}
              className="group inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-violet-200 bg-white px-6 text-sm font-black text-[#6426f3] transition-all duration-300 hover:border-violet-300 hover:bg-violet-50 disabled:cursor-wait disabled:opacity-60"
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
