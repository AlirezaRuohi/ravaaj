"use client";

import { type ReactNode, useState } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, Menu, Search } from "lucide-react";

function classNames(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function faNumber(value: number) {
  return value.toLocaleString("fa-IR");
}

export type DashboardCollectionView = "grid" | "list";

export type DashboardCollectionTab = {
  value: string;
  label: string;
  count?: number;
};

export function usePersistentCollectionView(
  storageKey: string,
  fallback: DashboardCollectionView = "grid",
) {
  const [view, setViewState] = useState<DashboardCollectionView>(() => {
    if (typeof window === "undefined") return fallback;
    try {
      return window.localStorage.getItem(storageKey) === "list" ? "list" : fallback;
    } catch {
      return fallback;
    }
  });

  function setView(nextView: DashboardCollectionView) {
    setViewState(nextView);
    try {
      window.localStorage.setItem(storageKey, nextView);
    } catch {
      // Local state still works when persistent storage is unavailable.
    }
  }

  return [view, setView] as const;
}

export function DashboardCollectionToolbar({
  query,
  onQueryChange,
  searchPlaceholder,
  tabs = [],
  activeTab,
  onTabChange,
  view,
  onViewChange,
  resultCount,
  resultLabel = "نتیجه",
  extra,
}: {
  query: string;
  onQueryChange: (query: string) => void;
  searchPlaceholder: string;
  tabs?: DashboardCollectionTab[];
  activeTab?: string;
  onTabChange?: (tab: string) => void;
  view: DashboardCollectionView;
  onViewChange: (view: DashboardCollectionView) => void;
  resultCount: number;
  resultLabel?: string;
  extra?: ReactNode;
}) {
  return (
    <div className="mb-5 min-w-0 max-w-full rounded-3xl border border-violet-100 bg-gradient-to-l from-violet-50/80 to-white p-3 sm:p-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <label className="relative min-w-0 flex-1 xl:max-w-xl">
          <span className="sr-only">جست‌وجو</span>
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={searchPlaceholder}
            className="h-12 w-full rounded-2xl border border-violet-100 bg-white pl-11 pr-4 text-sm font-bold text-slate-700 outline-none placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
          />
          <Search className="pointer-events-none absolute left-4 top-4 h-4 w-4 text-slate-400" />
        </label>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {extra}
          <div className="inline-flex rounded-2xl bg-white p-1 ring-1 ring-violet-100" aria-label="نوع نمایش">
            <button
              type="button"
              title="نمایش شبکه‌ای"
              aria-label="نمایش شبکه‌ای"
              aria-pressed={view === "grid"}
              onClick={() => onViewChange("grid")}
              className={classNames(
                "grid h-10 w-10 place-items-center rounded-xl transition",
                view === "grid" ? "bg-violet-700 text-white shadow-sm" : "text-slate-500 hover:bg-violet-50 hover:text-violet-700",
              )}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="نمایش خطی"
              aria-label="نمایش خطی"
              aria-pressed={view === "list"}
              onClick={() => onViewChange("list")}
              className={classNames(
                "grid h-10 w-10 place-items-center rounded-xl transition",
                view === "list" ? "bg-violet-700 text-white shadow-sm" : "text-slate-500 hover:bg-violet-50 hover:text-violet-700",
              )}
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {tabs.length ? (
        <div className="mt-3 -mx-1 flex w-[calc(100%+0.5rem)] min-w-0 gap-2 overflow-x-auto overscroll-x-contain border-t border-violet-100 px-3 pb-4 pt-4 [scroll-padding-inline:0.75rem] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="فیلتر فهرست">
          {tabs.map((tab) => {
            const selected = activeTab === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onTabChange?.(tab.value)}
                className={classNames(
                  "inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl px-4 py-2 text-[11px] font-black leading-5 transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500",
                  selected ? "bg-violet-600 text-white shadow-lg shadow-violet-100" : "bg-white text-slate-500 ring-1 ring-violet-100 hover:bg-violet-50 hover:text-violet-700",
                )}
              >
                {tab.label}
                {typeof tab.count === "number" ? (
                  <span className={classNames("rounded-full px-1.5 py-0.5 text-[9px]", selected ? "bg-white/15" : "bg-slate-50")}>{faNumber(tab.count)}</span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="mt-3 border-t border-violet-100 pt-3 text-[11px] font-bold text-slate-400">
        <span>{faNumber(resultCount)} {resultLabel}</span>
      </div>
    </div>
  );
}

export function usePaginated<T>(items: T[], perPage: number) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / perPage));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * perPage;
  const pageItems = items.slice(start, start + perPage);
  return { page: safePage, setPage, pageCount, pageItems, start, total: items.length };
}

export function Paginator({
  page,
  pageCount,
  onChange,
  total,
  perPage,
}: {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
  total: number;
  perPage: number;
}) {
  if (pageCount <= 1) return null;
  const from = (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, total);
  const visiblePages = Array.from({ length: pageCount }, (_, index) => index + 1).filter(
    (value) => value === 1 || value === pageCount || Math.abs(value - page) <= 2,
  );
  return (
    <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl border border-violet-100 bg-white px-4 py-3 sm:flex-row">
      <p className="text-[11px] font-black text-slate-500">نمایش {faNumber(from)} تا {faNumber(to)} از {faNumber(total)} مورد</p>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button type="button" disabled={page === 1} onClick={() => onChange(page - 1)} className="grid h-8 w-8 place-items-center rounded-xl border border-violet-100 bg-white text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
        {visiblePages.map((value, index) => {
          const previous = visiblePages[index - 1];
          return (
            <span key={value} className="contents">
              {previous && value - previous > 1 ? <span className="px-1 text-xs font-black text-slate-300">…</span> : null}
              <button type="button" onClick={() => onChange(value)} className={classNames("h-8 min-w-8 rounded-xl px-2 text-xs font-black transition", value === page ? "bg-[#35108E] text-white" : "border border-violet-100 bg-white text-violet-700 hover:bg-violet-50")}>{faNumber(value)}</button>
            </span>
          );
        })}
        <button type="button" disabled={page === pageCount} onClick={() => onChange(page + 1)} className="grid h-8 w-8 place-items-center rounded-xl border border-violet-100 bg-white text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export function CardGridSkeleton({ count = 3, compact = false }: { count?: number; compact?: boolean }) {
  if (compact) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: count }).map((_, index) => (
          <div key={index} className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4">
            <span className="h-10 w-10 shrink-0 animate-pulse rounded-2xl bg-slate-100" />
            <div className="min-w-0 flex-1 space-y-2"><span className="block h-3.5 w-2/3 animate-pulse rounded bg-slate-100" /><span className="block h-3 w-1/3 animate-pulse rounded bg-slate-100" /></div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="grid items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex h-full min-h-[150px] flex-col rounded-2xl border border-slate-100 bg-white p-4">
          <div className="mb-2 flex items-center gap-2"><span className="h-9 w-9 shrink-0 animate-pulse rounded-xl bg-slate-100" /><span className="h-4 w-14 animate-pulse rounded-full bg-slate-100" /></div>
          <span className="h-3.5 w-3/4 animate-pulse rounded bg-slate-100" /><span className="mt-2 h-3 w-full animate-pulse rounded bg-slate-100" /><span className="mt-1.5 h-3 w-2/3 animate-pulse rounded bg-slate-100" /><span className="mt-auto block h-3 w-16 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
