"use client";

import Link from "next/link";
import { RefreshCw, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { RawagSelect, type RawagSelectOption } from "@/components/forms/RawagSelect";
import { Button } from "../_components/AdminPrimitives";

export function MonitoringFilters({
  tab, query, queryHint, days, initialKind, options, clearHref, user,
}: {
  tab: "activity" | "interactions";
  query: string;
  queryHint: string;
  days: number;
  initialKind: string;
  options: RawagSelectOption[];
  clearHref?: string;
  user?: string;
}) {
  const [kind, setKind] = useState(initialKind);

  return (
    <form action="/admin/monitoring" method="get" className="grid min-w-0 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
      <input type="hidden" name="tab" value={tab} />
      <input type="hidden" name="days" value={days} />
      <input type="hidden" name="kind" value={kind} />
      {user ? <input type="hidden" name="user" value={user} /> : null}
      <label className="block min-w-0 space-y-1.5">
        <span className="block text-xs font-bold text-slate-700">جست‌وجوی لاگ</span>
        <input name="q" dir="auto" defaultValue={query} maxLength={160} className="admin-input w-full" placeholder={queryHint} />
      </label>
      <div className="min-w-0">
        <RawagSelect label="نوع رویداد" value={kind} options={options} onChange={setKind} />
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-1">
        <Button type="submit" variant="primary"><Search className="h-4 w-4" aria-hidden="true" /> جست‌وجو</Button>
        {clearHref ? <Link className="admin-soft-link" href={clearHref}>پاک کردن فیلترها</Link> : null}
      </div>
    </form>
  );
}

export function RefreshMonitoring() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <Button type="button" variant="secondary" size="sm" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
    <RefreshCw className={pending ? "h-4 w-4 motion-safe:animate-spin" : "h-4 w-4"} aria-hidden="true" />
    {pending ? "در حال دریافت…" : "به‌روزرسانی"}
  </Button>;
}
