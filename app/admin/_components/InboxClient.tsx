"use client";

import Link from "next/link";
import { AlertTriangle, Inbox, Mail, MessageSquareWarning, RefreshCw, Search, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AdminPagination } from "./AdminPagination";
import { Badge, Button, Card, EmptyState, FilterSelect, MetricCard, PageHeader, cn } from "./AdminPrimitives";
import {
  InboxStatusBadge,
  formatInboxDateTime,
  inboxSortOptions,
  inboxStatusOptions,
  type InboxListResponse,
} from "./ContactInboxShared";
import { useDebouncedValue } from "../_hooks/useDebouncedValue";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

const faNumber = (value: number) => Math.max(0, value).toLocaleString("fa-IR");

export function InboxClient() {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 300);
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("newest");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<InboxListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const requestId = useRef(0);

  useEffect(() => scheduleEffectTask(() => {
    setPage(1);
  }), [debouncedQuery, status, sort, from, to]);

  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), pageSize: "20", sort });
    if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
    if (status !== "all") params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    try {
      const response = await fetch(`/api/admin/inbox?${params.toString()}`, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      const payload = (await response.json().catch(() => null)) as (InboxListResponse & { error?: string }) | null;
      if (current !== requestId.current) return;
      if (!response.ok || !payload || !Array.isArray(payload.items)) {
        setError(payload?.error || "دریافت صندوق پیام‌ها ناموفق بود.");
        setData(null);
        return;
      }
      setData(payload);
    } catch {
      if (current !== requestId.current) return;
      setError("ارتباط با سرور برقرار نشد.");
      setData(null);
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [debouncedQuery, from, page, sort, status, to]);

  useEffect(() => scheduleEffectTask(() => {
    void load();
  }), [load, refreshKey]);

  const counts = data?.counts;
  const hasFilters = Boolean(debouncedQuery.trim() || from || to || status !== "all");
  const newCount = counts?.new ?? 0;

  function clearFilters() {
    setQuery("");
    setStatus("all");
    setFrom("");
    setTo("");
    setSort("newest");
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="صندوق پیام‌ها"
        description="همه پیام‌های فرم تماس کاربران در یک صندوق ورودی؛ وضعیت هر پیام را پیگیری کن، یادداشت داخلی بنویس و پاسخ را ابتدا به‌صورت پیش‌نویس ذخیره کن."
        badge={newCount ? `${faNumber(newCount)} جدید` : undefined}
        action={
          <Button variant="secondary" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            به‌روزرسانی
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="کل پیام‌ها" value={faNumber(counts?.total ?? 0)} description="همه پیام‌های فرم تماس" icon={<Inbox className="h-4 w-4" />} tone="violet" />
        <MetricCard title="پیام‌های جدید" value={faNumber(newCount)} description="خوانده‌نشده و در انتظار بررسی" icon={<Mail className="h-4 w-4" />} tone="rose" />
        <MetricCard title="در انتظار پاسخ" value={faNumber(counts?.byStatus?.awaiting_reply ?? 0)} description="نیازمند پاسخ تیم پشتیبانی" icon={<MessageSquareWarning className="h-4 w-4" />} tone="amber" />
        <MetricCard title="پاسخ‌داده‌شده" value={faNumber(counts?.byStatus?.replied ?? 0)} description="پاسخ برای کاربر ثبت شده است" icon={<Mail className="h-4 w-4" />} tone="emerald" />
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                type="search"
                className="admin-search-input pr-10"
                placeholder="جست‌وجو در نام، ایمیل، موضوع و متن پیام…"
                aria-label="جست‌وجو در پیام‌ها"
              />
            </div>
            <FilterSelect label="وضعیت" value={status} onChange={setStatus} options={inboxStatusOptions} className="w-full sm:w-[190px]" />
            <FilterSelect label="مرتب‌سازی" value={sort} onChange={setSort} options={inboxSortOptions} className="w-full sm:w-[190px]" />
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-[150px] flex-1 flex-col gap-1 text-[11px] font-black text-slate-500">
              از تاریخ
              <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="admin-input" max={to || undefined} aria-label="فیلتر از تاریخ" />
            </label>
            <label className="flex min-w-[150px] flex-1 flex-col gap-1 text-[11px] font-black text-slate-500">
              تا تاریخ
              <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="admin-input" min={from || undefined} aria-label="فیلتر تا تاریخ" />
            </label>
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-11">
                <SlidersHorizontal className="h-4 w-4" />
                پاک‌کردن فیلترها
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      {error ? (
        <Card className="p-5">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-sm font-bold text-rose-700">
              <AlertTriangle className="h-4 w-4" />
              {error}
            </p>
            <Button variant="secondary" size="sm" onClick={() => setRefreshKey((value) => value + 1)}>تلاش دوباره</Button>
          </div>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        {loading && !data ? (
          <div className="space-y-3 p-4" aria-busy="true" aria-label="در حال بارگذاری پیام‌ها">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-20 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : data && data.items.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title={hasFilters ? "پیامی با این فیلترها پیدا نشد" : "هنوز پیامی ثبت نشده است"}
              description={hasFilters ? "عبارت جست‌وجو یا بازه تاریخ را تغییر بده." : "پیام‌های ارسالی از فرم تماس سایت در این صندوق نمایش داده می‌شوند."}
              action={hasFilters ? <Button variant="secondary" size="sm" onClick={clearFilters}>پاک‌کردن فیلترها</Button> : undefined}
            />
          </div>
        ) : data ? (
          <ul className="divide-y divide-slate-100">
            {data.items.map((item) => {
              const isNew = item.status === "new";
              return (
                <li key={item.id}>
                  <Link
                    href={`/admin/inbox/${encodeURIComponent(item.id)}`}
                    className={cn(
                      "flex flex-col gap-3 border-r-4 px-4 py-4 transition-colors hover:bg-[#FBFAFF] sm:flex-row sm:items-center sm:gap-4",
                      isNew ? "border-r-violet-600 bg-violet-50/40" : "border-r-transparent",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {isNew ? <span className="h-2 w-2 shrink-0 rounded-full bg-violet-600" aria-label="پیام جدید" /> : null}
                        <span className={cn("truncate text-sm", isNew ? "font-black text-slate-950" : "font-bold text-slate-800")}>{item.name}</span>
                        <span dir="ltr" className="truncate text-[11px] font-bold text-slate-400">{item.contact}</span>
                        {item.replyCount ? <Badge tone="blue">{faNumber(item.replyCount)} پاسخ</Badge> : null}
                        {item.noteCount ? <Badge tone="slate">{faNumber(item.noteCount)} یادداشت</Badge> : null}
                      </div>
                      <p className={cn("mt-1.5 truncate text-[13px]", isNew ? "font-black text-slate-900" : "font-bold text-slate-700")}>{item.subject || "بدون موضوع"}</p>
                      <p className="mt-1 line-clamp-2 text-xs font-medium leading-6 text-slate-500">{item.excerpt || "بدون متن"}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-2">
                      <InboxStatusBadge status={item.status} />
                      <time dateTime={item.createdAt} className="text-[11px] font-bold text-slate-400">{formatInboxDateTime(item.createdAt)}</time>
                      <span dir="ltr" className="hidden text-[10px] font-bold text-slate-300 sm:block">{item.id}</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
        {data && data.items.length > 0 ? (
          <div className="border-t border-slate-100 px-3 pb-3">
            <AdminPagination page={data.meta.page} pageSize={data.meta.pageSize} total={data.meta.total} onPageChange={setPage} disabled={loading} />
          </div>
        ) : null}
      </Card>
    </div>
  );
}
