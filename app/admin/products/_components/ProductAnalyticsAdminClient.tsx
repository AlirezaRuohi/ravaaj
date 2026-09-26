"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Growth = {
  state: "new" | "unchanged" | "comparable" | "insufficient" | string;
  delta: number;
  percent: number | null;
};

type Row = {
  id: string;
  slug: string;
  title: string;
  category: string | null;
  status: string;
  ownerName: string | null;
  publishedAt?: string | null;
  updatedAt?: string;
  validViews: number;
  uniqueVisitors: number;
  sessions: number;
  outboundClicks: number;
  activeFollowers: number;
  growth: Growth;
};

type Payload = {
  items: Row[];
  totalFiltered: number;
  page: number;
  pageSize: number;
  summary: {
    validViews: number;
    uniqueVisitors: number;
    sessions: number;
    outboundClicks: number;
  };
  metadata: {
    timezone: string;
    range: { from: string; to: string };
    comparisonRange: { from: string; to: string };
    coverage: string;
    dataStartAt: string | null;
    lastEventReceivedAt: string | null;
    lastAggregatedAt: string | null;
  };
  capabilities: {
    bulkApprove: boolean;
    bulkPause: boolean;
    bulkCategory: boolean;
  };
};

type SavedView = { id: string; name: string; query: string };
type TablePrefs = {
  density: "compact" | "comfortable";
  optionalColumns: Array<"uniqueVisitors" | "sessions">;
};
type BulkState = {
  id: string;
  status: string;
  total: number;
  processed: number;
  updated: number;
  approvalRequested: number;
  failed: number;
  remaining: number;
  results: Array<{ id: string; status: string; message?: string }>;
};

const SAVED_VIEWS_KEY = "rawag.admin.products.saved-views.v1";
const TABLE_PREFS_KEY = "rawag.admin.products.table-prefs.v1";

const statusLabel: Record<string, string> = {
  draft: "پیش‌نویس",
  pending_review: "در انتظار",
  needs_edit: "نیازمند اصلاح",
  approved: "تأییدشده",
  published: "منتشرشده",
  paused: "متوقف",
  rejected: "ردشده",
  removed: "حذف‌شده",
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" });
}

function growthLabel(growth: Growth) {
  if (growth.state === "new") return "جدید";
  if (growth.state === "insufficient") return "داده ناکافی";
  if (growth.state === "unchanged") return "بدون تغییر";
  if (growth.percent == null) return "—";
  return `${growth.percent > 0 ? "+" : ""}${growth.percent.toFixed(1)}٪`;
}

function loadSavedViews(): SavedView[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(SAVED_VIEWS_KEY) || "[]");
    return Array.isArray(value)
      ? value.filter((item) => item && typeof item.id === "string" && typeof item.name === "string" && typeof item.query === "string").slice(0, 12)
      : [];
  } catch {
    return [];
  }
}

function loadTablePrefs(): TablePrefs {
  if (typeof window === "undefined") {
    return { density: "comfortable", optionalColumns: ["uniqueVisitors", "sessions"] };
  }
  try {
    const value = JSON.parse(window.localStorage.getItem(TABLE_PREFS_KEY) || "{}") as Partial<TablePrefs>;
    const columns = Array.isArray(value.optionalColumns)
      ? value.optionalColumns.filter((item): item is "uniqueVisitors" | "sessions" => item === "uniqueVisitors" || item === "sessions")
      : ["uniqueVisitors", "sessions"];
    return {
      density: value.density === "compact" ? "compact" : "comfortable",
      optionalColumns: columns,
    };
  } catch {
    return { density: "comfortable", optionalColumns: ["uniqueVisitors", "sessions"] };
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export default function ProductAnalyticsAdminClient() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState(sp.get("q") || "");
  const [owner, setOwner] = useState(sp.get("owner") || "");
  const [reloadKey, setReloadKey] = useState(0);
  const [savedViews, setSavedViews] = useState<SavedView[]>(loadSavedViews);
  const [tablePrefs, setTablePrefs] = useState<TablePrefs>(loadTablePrefs);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [allFilteredSelected, setAllFilteredSelected] = useState(false);
  const [bulkCategory, setBulkCategory] = useState("");
  const [bulkState, setBulkState] = useState<BulkState | null>(null);
  const [bulkError, setBulkError] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);

  const params = useMemo(() => {
    const p = new URLSearchParams(sp.toString());
    if (!p.get("page")) p.set("page", "1");
    if (!p.get("pageSize")) p.set("pageSize", "25");
    if (!p.get("sort")) p.set("sort", "updatedAt");
    if (!p.get("direction")) p.set("direction", "desc");
    p.set("timezone", "Asia/Tehran");
    return p;
  }, [sp]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/products/analytics?${params.toString()}`, {
      signal: controller.signal,
      credentials: "include",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error((await response.json().catch(() => ({}))).error || "خطا در دریافت گزارش");
        }
        return response.json() as Promise<Payload>;
      })
      .then((payload) => {
        setError("");
        setData(payload);
      })
      .catch((cause) => {
        if (cause instanceof Error && cause.name !== "AbortError") setError(cause.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [params, reloadKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const p = new URLSearchParams(sp.toString());
      if (query.trim()) p.set("q", query.trim());
      else p.delete("q");
      p.set("page", "1");
      if (p.toString() !== sp.toString()) {
        router.replace(`${pathname}?${p.toString()}`, { scroll: false });
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [pathname, query, router, sp]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const p = new URLSearchParams(sp.toString());
      if (owner.trim()) p.set("owner", owner.trim());
      else p.delete("owner");
      p.set("page", "1");
      if (p.toString() !== sp.toString()) {
        router.replace(`${pathname}?${p.toString()}`, { scroll: false });
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [owner, pathname, router, sp]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(savedViews));
    } catch {}
  }, [savedViews]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TABLE_PREFS_KEY, JSON.stringify(tablePrefs));
    } catch {}
  }, [tablePrefs]);

  const setParam = (key: string, value: string) => {
    const p = new URLSearchParams(sp.toString());
    if (value) p.set(key, value);
    else p.delete(key);
    if (key !== "page") p.set("page", "1");
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };

  const clearFilters = () => {
    const p = new URLSearchParams();
    p.set("page", "1");
    p.set("pageSize", String(sp.get("pageSize") || 25));
    p.set("sort", "updatedAt");
    p.set("direction", "desc");
    setQuery("");
    setOwner("");
    setSelectedIds(new Set());
    setAllFilteredSelected(false);
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };

  const saveCurrentView = () => {
    const name = window.prompt("نام این نمای ذخیره‌شده را وارد کن:")?.trim();
    if (!name) return;
    const p = new URLSearchParams(sp.toString());
    p.set("page", "1");
    const view: SavedView = {
      id: crypto.randomUUID(),
      name: name.slice(0, 60),
      query: p.toString(),
    };
    setSavedViews((current) => [view, ...current].slice(0, 12));
  };

  const applySavedView = (view: SavedView) => {
    const p = new URLSearchParams(view.query);
    setQuery(p.get("q") || "");
    setOwner(p.get("owner") || "");
    setSelectedIds(new Set());
    setAllFilteredSelected(false);
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };

  const page = Number(sp.get("page") || 1);
  const pageSize = Number(sp.get("pageSize") || 25);
  const pages = Math.max(1, Math.ceil((data?.totalFiltered || 0) / pageSize));
  const returnTo = `${pathname}?${sp.toString()}`;
  const pageIds = (data?.items || []).map((row) => row.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const selectionCount = allFilteredSelected ? data?.totalFiltered || 0 : selectedIds.size;
  const hasActiveFilter = ["q", "status", "category", "owner", "metricFilter", "source", "coverage", "publishedFrom", "publishedTo"]
    .some((key) => Boolean(sp.get(key)));
  const showUnique = tablePrefs.optionalColumns.includes("uniqueVisitors");
  const showSessions = tablePrefs.optionalColumns.includes("sessions");
  const tableColumnCount = 11 + Number(showUnique) + Number(showSessions);
  const cellPadding = tablePrefs.density === "compact" ? "px-3 py-2" : "px-4 py-3";

  const togglePageSelection = () => {
    setAllFilteredSelected(false);
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allPageSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const toggleRow = (id: string) => {
    setAllFilteredSelected(false);
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  async function postBulk(body: Record<string, unknown>) {
    const response = await fetch("/api/admin/products/bulk", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "عملیات گروهی ناموفق بود.");
    return payload as BulkState;
  }

  async function finishBulkJob(initial: BulkState) {
    let state = initial;
    setBulkState(state);
    for (let step = 0; step < 500 && state.status !== "completed"; step += 1) {
      if (state.status === "failed" || state.status === "canceled") break;
      await sleep(250);
      state = await postBulk({ jobId: state.id });
      setBulkState(state);
    }
    if (state.status === "completed") {
      setSelectedIds(new Set());
      setAllFilteredSelected(false);
      setReloadKey((value) => value + 1);
    }
    return state;
  }

  async function startBulk(action: "approve" | "pause" | "category") {
    if (!data || selectionCount < 1 || bulkBusy) return;
    const actionLabel = action === "approve" ? "تأیید" : action === "pause" ? "توقف" : `تغییر دسته به «${bulkCategory.trim()}»`;
    if (action === "category" && !bulkCategory.trim()) {
      setBulkError("برای تغییر گروهی دسته‌بندی، نام دسته را وارد کن.");
      return;
    }
    const scopeLabel = allFilteredSelected
      ? `تمام ${selectionCount.toLocaleString("fa-IR")} نتیجه فیلترشده`
      : `${selectionCount.toLocaleString("fa-IR")} محصول انتخاب‌شده`;
    if (!window.confirm(`${actionLabel} برای ${scopeLabel} انجام شود؟ مجموعه هدف در همین لحظه snapshot می‌شود.`)) return;

    setBulkBusy(true);
    setBulkError("");
    try {
      const filters = Object.fromEntries(params.entries());
      const initial = await postBulk({
        requestId: crypto.randomUUID(),
        action,
        category: action === "category" ? bulkCategory.trim() : undefined,
        selectionMode: allFilteredSelected ? "all_filtered" : "page",
        ids: allFilteredSelected ? undefined : Array.from(selectedIds),
        filters,
      });
      await finishBulkJob(initial);
    } catch (cause) {
      setBulkError(cause instanceof Error ? cause.message : "عملیات گروهی ناموفق بود.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function retryBulkFailures() {
    if (!bulkState?.id || bulkState.failed < 1 || bulkBusy) return;
    setBulkBusy(true);
    setBulkError("");
    try {
      const initial = await postBulk({
        retryFailedJobId: bulkState.id,
        requestId: crypto.randomUUID(),
      });
      await finishBulkJob(initial);
    } catch (cause) {
      setBulkError(cause instanceof Error ? cause.message : "تلاش دوباره ناموفق بود.");
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <main dir="rtl" className="p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1500px] space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-black text-slate-950">محصولات</h1>
            <p className="mt-1 text-sm font-bold text-slate-500">
              {data ? `${data.totalFiltered.toLocaleString("fa-IR")} نتیجه فیلترشده` : "مدیریت و تحلیل محصولات"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={saveCurrentView} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700">
              ذخیره این نما
            </button>
            <Link href="/admin/products/new" className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-black text-white no-underline">
              افزودن محصول
            </Link>
          </div>
        </div>

        {data ? (
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {[
              ["محصولات نتیجه", data.totalFiltered],
              ["بازدید معتبر", data.summary.validViews],
              ["بازدیدکننده یکتا", data.summary.uniqueVisitors],
              ["نشست", data.summary.sessions],
              ["کلیک خروجی", data.summary.outboundClicks],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-xs font-black text-slate-500">{label}</div>
                <div className="mt-2 text-2xl font-black text-slate-950">{Number(value).toLocaleString("fa-IR")}</div>
              </div>
            ))}
          </section>
        ) : null}

        {data?.metadata ? (
          <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-500">
            <span className="rounded-full bg-slate-100 px-3 py-1.5">
              پوشش: {data.metadata.coverage === "complete" ? "کامل" : data.metadata.coverage === "partial" ? "ناقص" : "هنوز داده‌ای نیست"}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1.5">بازه: {formatDate(data.metadata.range.from)} تا {formatDate(data.metadata.range.to)}</span>
            <span className="rounded-full bg-slate-100 px-3 py-1.5">مقایسه: {formatDate(data.metadata.comparisonRange.from)} تا {formatDate(data.metadata.comparisonRange.to)}</span>
            <span className="rounded-full bg-slate-100 px-3 py-1.5">منطقه زمانی: {data.metadata.timezone}</span>
            {data.metadata.dataStartAt ? <span className="rounded-full bg-slate-100 px-3 py-1.5">شروع داده معتبر: {formatDate(data.metadata.dataStartAt)}</span> : null}
            {data.metadata.lastEventReceivedAt ? <span className="rounded-full bg-slate-100 px-3 py-1.5">آخرین رویداد: {formatDate(data.metadata.lastEventReceivedAt)}</span> : null}
            {data.metadata.lastAggregatedAt ? <span className="rounded-full bg-slate-100 px-3 py-1.5">آخرین تجمیع: {formatDate(data.metadata.lastAggregatedAt)}</span> : null}
          </div>
        ) : null}

        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          {savedViews.length ? (
            <div className="mb-4 flex flex-wrap gap-2">
              <span className="self-center text-xs font-black text-slate-500">نماهای ذخیره‌شده:</span>
              {savedViews.map((view) => (
                <span key={view.id} className="inline-flex overflow-hidden rounded-xl border border-violet-100 bg-violet-50">
                  <button type="button" onClick={() => applySavedView(view)} className="px-3 py-2 text-xs font-black text-violet-700">{view.name}</button>
                  <button type="button" aria-label={`حذف نمای ${view.name}`} onClick={() => setSavedViews((current) => current.filter((item) => item.id !== view.id))} className="border-r border-violet-100 px-2 text-xs font-black text-rose-600">×</button>
                </span>
              ))}
            </div>
          ) : null}

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجو نام، slug یا ID" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400" />
            <input value={owner} onChange={(event) => setOwner(event.target.value)} placeholder="مالک یا workspace" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400" />
            <select value={sp.get("status") || ""} onChange={(event) => setParam("status", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              <option value="">همه وضعیت‌ها</option>
              {Object.entries(statusLabel).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
            </select>
            <input value={sp.get("category") || ""} onChange={(event) => setParam("category", event.target.value)} placeholder="دسته‌بندی" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />

            <select value={sp.get("metricFilter") || ""} onChange={(event) => setParam("metricFilter", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              <option value="">همه وضعیت‌های تحلیلی</option>
              <option value="growing">در حال رشد</option>
              <option value="declining">در حال افت</option>
              <option value="no_views">بدون بازدید</option>
              <option value="no_clicks">بدون کلیک خروجی</option>
            </select>
            <select value={sp.get("source") || ""} onChange={(event) => setParam("source", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              <option value="">همه منابع ورود</option>
              <option value="search">جست‌وجو</option>
              <option value="social">شبکه اجتماعی</option>
              <option value="referral">ارجاع</option>
              <option value="campaign">کمپین</option>
              <option value="direct_or_unknown">مستقیم/نامشخص</option>
            </select>
            <select value={sp.get("coverage") || ""} onChange={(event) => setParam("coverage", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              <option value="">همه وضعیت‌های پوشش</option>
              <option value="insufficient">پوشش ناکافی برای مقایسه</option>
            </select>
            <select value={sp.get("sort") || "updatedAt"} onChange={(event) => setParam("sort", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              <option value="updatedAt">آخرین ویرایش</option>
              <option value="publishedAt">زمان انتشار</option>
              <option value="views">بازدید بازه</option>
              <option value="outbound">کلیک خروجی</option>
              <option value="followers">دنبال‌کننده فعال</option>
              <option value="growth">رشد/افت</option>
              <option value="title">نام محصول</option>
            </select>

            <select value={sp.get("direction") || "desc"} onChange={(event) => setParam("direction", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              <option value="desc">نزولی</option>
              <option value="asc">صعودی</option>
            </select>
            <select value={String(pageSize)} onChange={(event) => setParam("pageSize", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              {[25, 50, 100].map((value) => <option key={value} value={value}>{value.toLocaleString("fa-IR")} ردیف</option>)}
            </select>
            <label className="grid gap-1 text-xs font-black text-slate-500">شروع بازه گزارش<input type="date" value={sp.get("from") || ""} onChange={(event) => setParam("from", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-800" /></label>
            <label className="grid gap-1 text-xs font-black text-slate-500">پایان بازه گزارش<input type="date" value={sp.get("to") || ""} onChange={(event) => setParam("to", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-800" /></label>
            <label className="grid gap-1 text-xs font-black text-slate-500">انتشار از<input type="date" value={sp.get("publishedFrom") || ""} onChange={(event) => setParam("publishedFrom", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-800" /></label>
            <label className="grid gap-1 text-xs font-black text-slate-500">انتشار تا<input type="date" value={sp.get("publishedTo") || ""} onChange={(event) => setParam("publishedTo", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-800" /></label>
            <button type="button" onClick={clearFilters} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-black text-slate-600 hover:bg-slate-50">پاک کردن فیلترها</button>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={!pageIds.length} onClick={togglePageSelection} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-black disabled:opacity-40">
              {allPageSelected ? "لغو انتخاب این صفحه" : "انتخاب این صفحه"}
            </button>
            <button type="button" disabled={!data?.totalFiltered} onClick={() => { setAllFilteredSelected(true); setSelectedIds(new Set()); }} className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 disabled:opacity-40">
              انتخاب همه {data?.totalFiltered.toLocaleString("fa-IR") || "۰"} نتیجه فیلترشده
            </button>
            {selectionCount ? (
              <button type="button" onClick={() => { setAllFilteredSelected(false); setSelectedIds(new Set()); }} className="rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-black text-rose-600">
                لغو {selectionCount.toLocaleString("fa-IR")} انتخاب
              </button>
            ) : null}
            <span className="text-xs font-bold text-slate-500">
              {allFilteredSelected ? "حالت انتخاب: snapshot همه نتایج فیلترشده" : "حالت انتخاب: ردیف‌های انتخاب‌شده"}
            </span>
          </div>

          {selectionCount > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              {data?.capabilities.bulkApprove ? <button type="button" disabled={bulkBusy} onClick={() => void startBulk("approve")} className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50">تأیید گروهی</button> : null}
              {data?.capabilities.bulkPause ? <button type="button" disabled={bulkBusy} onClick={() => void startBulk("pause")} className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-black text-white disabled:opacity-50">توقف گروهی</button> : null}
              {data?.capabilities.bulkCategory ? (
                <>
                  <input value={bulkCategory} onChange={(event) => setBulkCategory(event.target.value)} placeholder="دسته جدید" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                  <button type="button" disabled={bulkBusy || !bulkCategory.trim()} onClick={() => void startBulk("category")} className="rounded-xl bg-violet-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50">تغییر دسته گروهی</button>
                </>
              ) : null}
            </div>
          ) : null}

          {bulkState ? (
            <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs font-bold text-slate-600">
              <div className="flex flex-wrap justify-between gap-2">
                <span>پردازش: {bulkState.processed.toLocaleString("fa-IR")} / {bulkState.total.toLocaleString("fa-IR")}</span>
                <span>موفق: {bulkState.updated.toLocaleString("fa-IR")} · درخواست تأیید دوم: {bulkState.approvalRequested.toLocaleString("fa-IR")} · خطا: {bulkState.failed.toLocaleString("fa-IR")}</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-violet-600" style={{ width: `${bulkState.total ? Math.round((bulkState.processed / bulkState.total) * 100) : 0}%` }} /></div>
              {bulkState.results.length ? (
                <details className="mt-3 rounded-xl border border-slate-200 bg-white p-2">
                  <summary className="cursor-pointer text-[11px] font-black text-slate-600">
                    نتیجه ردیف‌ها ({bulkState.results.length.toLocaleString("fa-IR")})
                  </summary>
                  <div className="mt-2 max-h-52 space-y-1 overflow-auto">
                    {bulkState.results.slice(-100).map((result) => (
                      <div key={`${result.id}-${result.status}`} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 px-2.5 py-2">
                        <span dir="ltr" className="font-mono text-[10px] text-slate-500">{result.id}</span>
                        <span className={`text-[10px] font-black ${result.status === "failed" ? "text-rose-600" : result.status === "approval_requested" ? "text-amber-600" : "text-emerald-600"}`}>
                          {result.status === "failed" ? `خطا${result.message ? `: ${result.message}` : ""}` : result.status === "approval_requested" ? "درخواست تأیید دوم ثبت شد" : "اعمال شد"}
                        </span>
                      </div>
                    ))}
                  </div>
                </details>
              ) : null}
              {bulkState.failed > 0 && bulkState.status === "completed" ? <button type="button" disabled={bulkBusy} onClick={() => void retryBulkFailures()} className="mt-2 rounded-lg border border-rose-200 bg-white px-3 py-1.5 font-black text-rose-600">تلاش دوباره فقط برای خطاها</button> : null}
            </div>
          ) : null}
          {bulkError ? <p role="alert" className="mt-3 text-xs font-black text-rose-600">{bulkError}</p> : null}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <details className="relative">
            <summary className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-600">نمایش جدول</summary>
            <div className="absolute left-0 z-20 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
              <p className="mb-2 text-xs font-black text-slate-500">تراکم</p>
              <div className="flex gap-2">
                {(["comfortable", "compact"] as const).map((density) => <button key={density} type="button" onClick={() => setTablePrefs((current) => ({ ...current, density }))} className={`rounded-lg px-2 py-1.5 text-xs font-black ${tablePrefs.density === density ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-600"}`}>{density === "compact" ? "فشرده" : "راحت"}</button>)}
              </div>
              <p className="mb-2 mt-3 text-xs font-black text-slate-500">ستون‌های اختیاری</p>
              {([
                ["uniqueVisitors", "بازدیدکننده یکتا"],
                ["sessions", "نشست"],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 py-1 text-xs font-bold text-slate-600">
                  <input type="checkbox" checked={tablePrefs.optionalColumns.includes(key)} onChange={() => setTablePrefs((current) => ({ ...current, optionalColumns: current.optionalColumns.includes(key) ? current.optionalColumns.filter((item) => item !== key) : [...current.optionalColumns, key] }))} />
                  {label}
                </label>
              ))}
            </div>
          </details>
          <span className="text-xs font-bold text-slate-400">تنظیمات نمایش در همین مرورگر نگهداری می‌شود.</span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {error ? (
            <div className="flex flex-wrap items-center justify-between gap-3 p-6 text-sm font-bold text-rose-600">
              <span>{error}</span>
              <button type="button" onClick={() => { setLoading(true); setReloadKey((value) => value + 1); }} className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-black">تلاش دوباره</button>
            </div>
          ) : null}
          <div className="overflow-x-auto">
            <table className="min-w-[1220px] w-full text-right text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-black text-slate-500">
                <tr>
                  <th className={cellPadding}><input type="checkbox" aria-label="انتخاب ردیف‌های این صفحه" checked={allPageSelected || allFilteredSelected} onChange={togglePageSelection} /></th>
                  <th className={cellPadding}>محصول</th>
                  <th className={cellPadding}>وضعیت</th>
                  <th className={cellPadding}>مالک</th>
                  <th className={cellPadding}>دسته</th>
                  <th className={cellPadding}>بازدید معتبر</th>
                  {showUnique ? <th className={cellPadding}>یکتا</th> : null}
                  {showSessions ? <th className={cellPadding}>نشست</th> : null}
                  <th className={cellPadding}>کلیک خروجی</th>
                  <th className={cellPadding}>رشد/افت</th>
                  <th className={cellPadding}>دنبال‌کننده فعال</th>
                  <th className={cellPadding}>زمان مرتبط</th>
                  <th className={cellPadding}>عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && !data ? (
                  <tr><td colSpan={tableColumnCount} className="p-8 text-center text-slate-400">در حال بارگذاری…</td></tr>
                ) : (data?.items || []).length === 0 ? (
                  <tr>
                    <td colSpan={tableColumnCount} className="p-10 text-center">
                      <p className="font-black text-slate-600">{hasActiveFilter ? "هیچ محصولی با فیلترهای فعلی پیدا نشد." : "هنوز محصولی برای مدیریت وجود ندارد."}</p>
                      <p className="mt-2 text-xs font-bold text-slate-400">{hasActiveFilter ? "فیلترها را تغییر بده یا پاک کن." : "پس از ثبت اولین محصول، فهرست اینجا نمایش داده می‌شود."}</p>
                    </td>
                  </tr>
                ) : (data?.items || []).map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className={cellPadding}><input type="checkbox" aria-label={`انتخاب ${row.title}`} checked={allFilteredSelected || selectedIds.has(row.id)} onChange={() => toggleRow(row.id)} /></td>
                    <td className={cellPadding}><div className="font-black text-slate-900">{row.title}</div><div className="mt-1 text-[11px] font-mono text-slate-400">{row.slug}</div></td>
                    <td className={`${cellPadding} font-bold`}>{statusLabel[row.status] || row.status}</td>
                    <td className={cellPadding}>{row.ownerName || "—"}</td>
                    <td className={cellPadding}>{row.category || "—"}</td>
                    <td className={`${cellPadding} font-black`}>{row.validViews.toLocaleString("fa-IR")}</td>
                    {showUnique ? <td className={cellPadding}>{row.uniqueVisitors.toLocaleString("fa-IR")}</td> : null}
                    {showSessions ? <td className={cellPadding}>{row.sessions.toLocaleString("fa-IR")}</td> : null}
                    <td className={cellPadding}>{row.outboundClicks.toLocaleString("fa-IR")}</td>
                    <td className={cellPadding}>{growthLabel(row.growth)}</td>
                    <td className={cellPadding}>{row.activeFollowers.toLocaleString("fa-IR")}</td>
                    <td className={cellPadding}>{formatDate(row.publishedAt || row.updatedAt)}</td>
                    <td className={cellPadding}>
                      <div className="flex gap-2">
                        <Link href={`/admin/products/${row.id}/analytics?returnTo=${encodeURIComponent(returnTo)}`} className="font-black text-violet-700">تحلیل</Link>
                        <Link href={`/admin/products/${row.id}`} className="font-black text-slate-600">ویرایش</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
            <button disabled={page <= 1} onClick={() => setParam("page", String(page - 1))} className="rounded-lg border px-3 py-1.5 disabled:opacity-40">قبلی</button>
            <span className="font-bold text-slate-500">صفحه {page.toLocaleString("fa-IR")} از {pages.toLocaleString("fa-IR")}</span>
            <button disabled={page >= pages} onClick={() => setParam("page", String(page + 1))} className="rounded-lg border px-3 py-1.5 disabled:opacity-40">بعدی</button>
          </div>
        </div>
      </div>
    </main>
  );
}
