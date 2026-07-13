"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

function classNames(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function faNumber(value: number) {
  return value.toLocaleString("fa-IR");
}

export function usePaginated<T>(items: T[], perPage: number) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / perPage));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * perPage;
  const pageItems = items.slice(start, start + perPage);
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);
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
