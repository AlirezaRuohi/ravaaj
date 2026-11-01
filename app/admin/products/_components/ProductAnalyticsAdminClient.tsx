"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { RuntimeImage } from "@/components/media/RuntimeImage";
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
  coverImage: string | null;
  category: string | null;
  status: string;
  ownerName: string | null;
  publishedAt?: string | null;
  updatedAt?: string;
  scheduledApprovalAt?: string | null;
  validViews: number;
  uniqueVisitors: number;
  sessions: number;
  outboundClicks: number;
  cardImpressions: number;
  cardClicks: number;
  cardCtr: number | null;
  sessionOutboundRate: number | null;
  activeFollowers: number;
  activeSaves: number;
  activeSupports: number;
  activeVotes: number;
  reactionCount: number;
  discussionCount: number;
  dominantSource: string | null;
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
    coverage: "complete" | "partial" | "no_data";
    comparisonCoverage: "complete" | "partial" | "no_data";
    dataStartAt: string | null;
    lastEventReceivedAt: string | null;
    lastAggregatedAt: string | null;
    aggregationLagMinutes: number | null;
    dataQuality: { state: "complete" | "incomplete" | "no_data"; reasons: string[] };
    collectionHealth: {
      state: "healthy" | "degraded" | "unknown";
      reason: string;
      errorCount: number;
      observedCount: number;
    };
  };
  capabilities: {
    bulkApprove: boolean;
    bulkPause: boolean;
    bulkCategory: boolean;
    deleteProduct: boolean;
  };
};

type OptionalColumn =
  | "uniqueVisitors"
  | "sessions"
  | "cardImpressions"
  | "cardClicks"
  | "cardCtr"
  | "activeSaves"
  | "activeSupports"
  | "activeVotes"
  | "reactions"
  | "discussions"
  | "dominantSource"
  | "sessionOutboundRate";

type SavedView = { id: string; name: string; query: string; version: 1 };
type TablePrefs = {
  density: "compact" | "comfortable";
  optionalColumns: OptionalColumn[];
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

const SAVED_VIEWS_KEY = "rawag.admin.products.saved-views.v2";
const TABLE_PREFS_KEY = "rawag.admin.products.table-prefs.v2";

const OPTIONAL_COLUMNS: ReadonlyArray<{ key: OptionalColumn; label: string }> = [
  { key: "uniqueVisitors", label: "بازدیدکننده یکتا" },
  { key: "sessions", label: "نشست" },
  { key: "cardImpressions", label: "نمایش کارت" },
  { key: "cardClicks", label: "کلیک کارت" },
  { key: "cardCtr", label: "CTR کارت" },
  { key: "activeSaves", label: "ذخیره فعال" },
  { key: "activeSupports", label: "حمایت فعال" },
  { key: "activeVotes", label: "رأی فعال" },
  { key: "reactions", label: "واکنش" },
  { key: "discussions", label: "بحث" },
  { key: "dominantSource", label: "منبع غالب" },
  { key: "sessionOutboundRate", label: "نرخ خروج از نشست" },
];

const OPTIONAL_COLUMN_KEYS = new Set<OptionalColumn>(OPTIONAL_COLUMNS.map((item) => item.key));
const SAVED_VIEW_QUERY_KEYS = new Set([
  "q", "status", "category", "owner", "metricFilter", "source", "coverage",
  "publishedFrom", "publishedTo", "from", "to", "sort", "direction", "pageSize", "timeField",
]);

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

function formatRate(value: number | null) {
  return value == null ? "—" : `${(value * 100).toLocaleString("fa-IR", { maximumFractionDigits: 1 })}٪`;
}

function coverageLabel(value: "complete" | "partial" | "no_data") {
  if (value === "complete") return "کامل";
  if (value === "partial") return "داده ناقص";
  return "فاقد پوشش";
}

function qualityLabel(value: "complete" | "incomplete" | "no_data") {
  if (value === "complete") return "کامل";
  if (value === "incomplete") return "داده ناقص";
  return "فاقد داده";
}

function healthLabel(value: "healthy" | "degraded" | "unknown") {
  if (value === "healthy") return "سالم";
  if (value === "degraded") return "اختلال ثبت‌شده";
  return "نامشخص";
}

function collectionHealthMessage(health: {
  state: "healthy" | "degraded" | "unknown";
  reason: string;
  errorCount: number;
}) {
  if (health.reason === "ingestion_disabled") {
    return "جمع‌آوری Analytics در حال حاضر غیرفعال است؛ بخش بدون پوشش به‌عنوان صفر واقعی تفسیر نمی‌شود.";
  }
  if (health.reason === "ingestion_errors") {
    return `در ۲۴ ساعت اخیر ${health.errorCount.toLocaleString("fa-IR")} خطای ingestion ثبت شده است؛ بخش مشکوک از پوشش داده خارج می‌شود.`;
  }
  if (health.reason === "no_recent_accepted_signal") {
    return "در ۲۴ ساعت اخیر سیگنال پذیرفته‌شده‌ای برای اثبات تداوم جمع‌آوری نداریم؛ داده پس از آخرین رویداد معتبر ناقص در نظر گرفته می‌شود.";
  }
  return null;
}

function dominantSourceLabel(value: string | null) {
  const labels: Record<string, string> = {
    search: "جست‌وجو",
    social: "شبکه اجتماعی",
    referral: "ارجاع",
    campaign: "کمپین",
    direct_or_unknown: "مستقیم/نامشخص",
  };
  return value ? labels[value] || value : "—";
}

function displayStatus(row: Row) {
  return row.scheduledApprovalAt ? "زمان‌بندی‌شده" : statusLabel[row.status] || row.status;
}

function sanitizeSavedViewQuery(query: string) {
  const source = new URLSearchParams(query);
  const safe = new URLSearchParams();
  for (const [key, value] of source.entries()) {
    if (!SAVED_VIEW_QUERY_KEYS.has(key)) continue;
    const normalized = value.trim().slice(0, 160);
    if (normalized) safe.set(key, normalized);
  }
  safe.set("page", "1");
  return safe.toString();
}

function isOptionalColumn(value: unknown): value is OptionalColumn {
  return typeof value === "string" && OPTIONAL_COLUMN_KEYS.has(value as OptionalColumn);
}

function loadSavedViews(): SavedView[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(SAVED_VIEWS_KEY) || "[]");
    return Array.isArray(value)
      ? value
          .filter(
            (item): item is SavedView =>
              Boolean(
                item &&
                item.version === 1 &&
                typeof item.id === "string" &&
                typeof item.name === "string" &&
                typeof item.query === "string",
              ),
          )
          .map((item) => ({ ...item, query: sanitizeSavedViewQuery(item.query) }))
          .slice(0, 12)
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
    const columns: OptionalColumn[] = Array.isArray(value.optionalColumns)
      ? Array.from(new Set(value.optionalColumns.filter(isOptionalColumn)))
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
  const [deleteCandidate, setDeleteCandidate] = useState<Row | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleteNotice, setDeleteNotice] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);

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
      query: sanitizeSavedViewQuery(p.toString()),
      version: 1,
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
  const resumableBulkJobId = sp.get("bulkJob") || "";
  const pageIds = (data?.items || []).map((row) => row.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const selectionCount = allFilteredSelected ? data?.totalFiltered || 0 : selectedIds.size;
  const hasActiveFilter = ["q", "status", "category", "owner", "metricFilter", "source", "coverage", "publishedFrom", "publishedTo", "from", "to"]
    .some((key) => Boolean(sp.get(key)));
  const showOptional = (key: OptionalColumn) => tablePrefs.optionalColumns.includes(key);
  const tableColumnCount = 11 + tablePrefs.optionalColumns.length;
  const cellPadding = tablePrefs.density === "compact" ? "px-3 py-2" : "px-4 py-3";
  const analyticsAvailable = data?.metadata.coverage !== "no_data";
  const analyticsPartial = data?.metadata.coverage === "partial";
  const timeField = sp.get("timeField") === "publishedAt" ? "publishedAt" : "updatedAt";
  const metricNumber = (value: number) => {
    if (!analyticsAvailable) return "فاقد پوشش";
    const formatted = value.toLocaleString("fa-IR");
    return analyticsPartial ? `${formatted} · ناقص` : formatted;
  };
  const metricRate = (value: number | null) => {
    if (!analyticsAvailable) return "فاقد پوشش";
    const formatted = formatRate(value);
    return analyticsPartial && value != null ? `${formatted} · ناقص` : formatted;
  };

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

  const setBulkJobUrl = (jobId: string | null) => {
    const p = new URLSearchParams(sp.toString());
    if (jobId) p.set("bulkJob", jobId);
    else p.delete("bulkJob");
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };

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
      setBulkJobUrl(null);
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
      setBulkJobUrl(initial.id);
      await finishBulkJob(initial);
    } catch (cause) {
      setBulkError(cause instanceof Error ? cause.message : "عملیات گروهی ناموفق بود.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function resumePersistedBulkJob() {
    if (!resumableBulkJobId || bulkBusy) return;
    setBulkBusy(true);
    setBulkError("");
    try {
      const current = await postBulk({ jobId: resumableBulkJobId });
      await finishBulkJob(current);
    } catch (cause) {
      setBulkError(cause instanceof Error ? cause.message : "ادامه عملیات ذخیره‌شده ناموفق بود.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function resumeBulkJob() {
    if (!bulkState?.id || bulkBusy || bulkState.status === "completed") return;
    setBulkBusy(true);
    setBulkError("");
    try {
      const current = await postBulk({ jobId: bulkState.id });
      await finishBulkJob(current);
    } catch (cause) {
      setBulkError(cause instanceof Error ? cause.message : "ادامه عملیات گروهی ناموفق بود.");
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
      setBulkJobUrl(initial.id);
      await finishBulkJob(initial);
    } catch (cause) {
      setBulkError(cause instanceof Error ? cause.message : "تلاش دوباره ناموفق بود.");
    } finally {
      setBulkBusy(false);
    }
  }


  function openDelete(row: Row) {
    setDeleteCandidate(row);
    setDeleteReason("");
    setDeleteError("");
    setDeleteNotice("");
  }

  async function confirmDelete() {
    if (!deleteCandidate || deleteBusy || deleteReason.trim().length < 5) return;
    setDeleteBusy(true);
    setDeleteError("");
    const target = deleteCandidate;
    try {
      const response = await fetch(`/api/admin/products/${encodeURIComponent(target.id)}`, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: deleteReason.trim(), mode: "soft" }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.status === "error") {
        throw new Error(result.error || result.message || "انتقال محصول به بایگانی انجام نشد.");
      }
      if (result.data?.pendingApproval) {
        setDeleteNotice(result.message || "درخواست حذف برای تأیید دوم ثبت شد.");
      } else {
        setDeleteNotice(result.message || "محصول به بایگانی حذف‌شده‌ها منتقل شد.");
        setSelectedIds((current) => {
          const next = new Set(current);
          next.delete(target.id);
          return next;
        });
        setAllFilteredSelected(false);
        if (data?.items.length === 1 && page > 1) {
          setParam("page", String(page - 1));
        } else {
          setReloadKey((value) => value + 1);
        }
      }
      setDeleteCandidate(null);
      setDeleteReason("");
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : "حذف محصول ناموفق بود.");
    } finally {
      setDeleteBusy(false);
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
            <Link href="/admin/deletion-archive" className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-black text-violet-800 no-underline hover:bg-violet-100">
              بایگانی حذف‌شده‌ها
            </Link>
            <button type="button" onClick={saveCurrentView} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700">
              ذخیره این نما
            </button>
            <Link href="/admin/products/new" className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-black text-white no-underline">
              افزودن محصول
            </Link>
          </div>
        </div>

        {deleteNotice ? <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{deleteNotice}</div> : null}

        {data ? (
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {[
              { label: "محصولات نتیجه", value: data.totalFiltered, analytics: false },
              { label: "بازدید معتبر", value: data.summary.validViews, analytics: true },
              { label: "بازدیدکننده یکتا", value: data.summary.uniqueVisitors, analytics: true },
              { label: "نشست", value: data.summary.sessions, analytics: true },
              { label: "کلیک خروجی", value: data.summary.outboundClicks, analytics: true },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-xs font-black text-slate-500">{item.label}</div>
                <div className="mt-2 text-2xl font-black text-slate-950">
                  {item.analytics && data.metadata.coverage === "no_data"
                    ? "هنوز داده‌ای نیست"
                    : item.value.toLocaleString("fa-IR")}
                </div>
              </div>
            ))}
          </section>
        ) : null}

        {data?.metadata ? (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-500">
              <span className="rounded-full bg-slate-100 px-3 py-1.5">کیفیت داده: {qualityLabel(data.metadata.dataQuality.state)}</span>
              <span className="rounded-full bg-slate-100 px-3 py-1.5">پوشش بازه: {coverageLabel(data.metadata.coverage)}</span>
              <span className="rounded-full bg-slate-100 px-3 py-1.5">پوشش مقایسه: {coverageLabel(data.metadata.comparisonCoverage)}</span>
              <span className="rounded-full bg-slate-100 px-3 py-1.5">سلامت ثبت: {healthLabel(data.metadata.collectionHealth.state)}</span>
              <span className="rounded-full bg-slate-100 px-3 py-1.5">بازه: {formatDate(data.metadata.range.from)} تا {formatDate(data.metadata.range.to)}</span>
              <span className="rounded-full bg-slate-100 px-3 py-1.5">مقایسه: {formatDate(data.metadata.comparisonRange.from)} تا {formatDate(data.metadata.comparisonRange.to)}</span>
              <span className="rounded-full bg-slate-100 px-3 py-1.5">منطقه زمانی: {data.metadata.timezone}</span>
              {data.metadata.dataStartAt ? <span className="rounded-full bg-slate-100 px-3 py-1.5">شروع داده معتبر: {formatDate(data.metadata.dataStartAt)}</span> : null}
              {data.metadata.lastEventReceivedAt ? <span className="rounded-full bg-slate-100 px-3 py-1.5">آخرین رویداد: {formatDate(data.metadata.lastEventReceivedAt)}</span> : null}
              {data.metadata.lastAggregatedAt ? <span className="rounded-full bg-slate-100 px-3 py-1.5">آخرین تجمیع: {formatDate(data.metadata.lastAggregatedAt)}</span> : null}
              {data.metadata.aggregationLagMinutes != null ? <span className="rounded-full bg-slate-100 px-3 py-1.5">فاصله از آخرین تجمیع: {data.metadata.aggregationLagMinutes.toLocaleString("fa-IR")} دقیقه</span> : null}
            </div>
            {data.metadata.dataQuality.state === "incomplete" ? (
              <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold leading-6 text-amber-800">
                داده ناقص است؛ درصد رشد فقط برای ردیف‌هایی نمایش داده می‌شود که بازه قبلی واقعاً قابل مقایسه باشد. صفر برای بخش‌های قبل از شروع جمع‌آوری ساخته نمی‌شود.
              </div>
            ) : null}
            {collectionHealthMessage(data.metadata.collectionHealth) ? (
              <div
                role={data.metadata.collectionHealth.state === "degraded" ? "alert" : "status"}
                className={`rounded-2xl border px-4 py-3 text-xs font-bold leading-6 ${
                  data.metadata.collectionHealth.state === "degraded"
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {collectionHealthMessage(data.metadata.collectionHealth)}
              </div>
            ) : null}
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
              {Object.entries(statusLabel).filter(([key]) => key !== "removed").map(([key, value]) => <option key={key} value={key}>{value}</option>)}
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
              <option value="partial">داده ناقص در بازه فعلی</option>
              <option value="no_data">فاقد پوشش در بازه فعلی</option>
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
            <select value={timeField} onChange={(event) => setParam("timeField", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              <option value="updatedAt">ستون زمان: آخرین ویرایش</option>
              <option value="publishedAt">ستون زمان: انتشار</option>
            </select>
            <select value={String(pageSize)} onChange={(event) => setParam("pageSize", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              {[25, 50, 100].map((value) => <option key={value} value={value}>{value.toLocaleString("fa-IR")} ردیف</option>)}
            </select>
            <label className="grid gap-1 text-xs font-black text-slate-500">شروع بازه گزارش<input type="date" value={sp.get("from") || ""} onChange={(event) => setParam("from", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-800" /></label>
            <label className="grid gap-1 text-xs font-black text-slate-500">پایان بازه گزارش (غیرشامل)<input type="date" value={sp.get("to") || ""} onChange={(event) => setParam("to", event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-800" /></label>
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

          {resumableBulkJobId && !bulkState ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <span className="text-xs font-bold text-slate-500">یک عملیات گروهی ناتمام برای این صفحه ذخیره شده است.</span>
              <button type="button" disabled={bulkBusy} onClick={() => void resumePersistedBulkJob()} className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 disabled:opacity-50">
                ادامه عملیات قبلی
              </button>
              <button type="button" disabled={bulkBusy} onClick={() => setBulkJobUrl(null)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-black text-slate-500 disabled:opacity-50">
                فراموش کردن شناسه job
              </button>
            </div>
          ) : null}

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
              {bulkState.status !== "completed" ? (
                <button type="button" disabled={bulkBusy} onClick={() => void resumeBulkJob()} className="mt-2 rounded-lg border border-violet-200 bg-white px-3 py-1.5 font-black text-violet-700">
                  ادامه پردازش همین job
                </button>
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
              {OPTIONAL_COLUMNS.map(({ key, label }) => (
                <label key={key} className="flex items-center gap-2 py-1 text-xs font-bold text-slate-600">
                  <input
                    type="checkbox"
                    checked={tablePrefs.optionalColumns.includes(key)}
                    onChange={() =>
                      setTablePrefs((current) => ({
                        ...current,
                        optionalColumns: current.optionalColumns.includes(key)
                          ? current.optionalColumns.filter((item) => item !== key)
                          : [...current.optionalColumns, key],
                      }))
                    }
                  />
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
                  {showOptional("uniqueVisitors") ? <th className={cellPadding}>یکتا</th> : null}
                  {showOptional("sessions") ? <th className={cellPadding}>نشست</th> : null}
                  {showOptional("cardImpressions") ? <th className={cellPadding}>نمایش کارت</th> : null}
                  {showOptional("cardClicks") ? <th className={cellPadding}>کلیک کارت</th> : null}
                  {showOptional("cardCtr") ? <th className={cellPadding}>CTR کارت</th> : null}
                  {showOptional("activeSaves") ? <th className={cellPadding}>ذخیره فعال</th> : null}
                  {showOptional("activeSupports") ? <th className={cellPadding}>حمایت فعال</th> : null}
                  {showOptional("activeVotes") ? <th className={cellPadding}>رأی فعال</th> : null}
                  {showOptional("reactions") ? <th className={cellPadding}>واکنش</th> : null}
                  {showOptional("discussions") ? <th className={cellPadding}>بحث</th> : null}
                  {showOptional("dominantSource") ? <th className={cellPadding}>منبع غالب</th> : null}
                  {showOptional("sessionOutboundRate") ? <th className={cellPadding}>نرخ خروج نشست</th> : null}
                  <th className={cellPadding}>کلیک خروجی</th>
                  <th className={cellPadding}>رشد/افت</th>
                  <th className={cellPadding}>دنبال‌کننده فعال</th>
                  <th className={cellPadding}>{timeField === "publishedAt" ? "زمان انتشار" : "آخرین ویرایش"}</th>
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
                    <td className={cellPadding}>
                      <div className="flex min-w-0 items-center gap-3">
                        {row.coverImage ? (
                          <RuntimeImage src={row.coverImage} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl object-cover" />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-black text-slate-500">
                            {row.title.slice(0, 1)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate font-black text-slate-900">{row.title}</div>
                          <div className="mt-1 truncate text-[11px] font-mono text-slate-400">{row.slug}</div>
                          {data?.capabilities.deleteProduct ? (
                            <button type="button" onClick={() => openDelete(row)}
                              className="mt-2 inline-flex min-h-8 items-center rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-black text-rose-700 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300">
                              حذف محصول
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className={`${cellPadding} font-bold`}>{displayStatus(row)}</td>
                    <td className={cellPadding}>{row.ownerName || "—"}</td>
                    <td className={cellPadding}>{row.category || "—"}</td>
                    <td className={`${cellPadding} font-black`}>{metricNumber(row.validViews)}</td>
                    {showOptional("uniqueVisitors") ? <td className={cellPadding}>{metricNumber(row.uniqueVisitors)}</td> : null}
                    {showOptional("sessions") ? <td className={cellPadding}>{metricNumber(row.sessions)}</td> : null}
                    {showOptional("cardImpressions") ? <td className={cellPadding}>{metricNumber(row.cardImpressions)}</td> : null}
                    {showOptional("cardClicks") ? <td className={cellPadding}>{metricNumber(row.cardClicks)}</td> : null}
                    {showOptional("cardCtr") ? <td className={cellPadding}>{metricRate(row.cardCtr)}</td> : null}
                    {showOptional("activeSaves") ? <td className={cellPadding}>{row.activeSaves.toLocaleString("fa-IR")}</td> : null}
                    {showOptional("activeSupports") ? <td className={cellPadding}>{row.activeSupports.toLocaleString("fa-IR")}</td> : null}
                    {showOptional("activeVotes") ? <td className={cellPadding}>{row.activeVotes.toLocaleString("fa-IR")}</td> : null}
                    {showOptional("reactions") ? <td className={cellPadding}>{row.reactionCount.toLocaleString("fa-IR")}</td> : null}
                    {showOptional("discussions") ? <td className={cellPadding}>{row.discussionCount.toLocaleString("fa-IR")}</td> : null}
                    {showOptional("dominantSource") ? <td className={cellPadding}>{analyticsAvailable ? `${dominantSourceLabel(row.dominantSource)}${analyticsPartial ? " · ناقص" : ""}` : "فاقد پوشش"}</td> : null}
                    {showOptional("sessionOutboundRate") ? <td className={cellPadding}>{metricRate(row.sessionOutboundRate)}</td> : null}
                    <td className={cellPadding}>{metricNumber(row.outboundClicks)}</td>
                    <td className={cellPadding}>{growthLabel(row.growth)}</td>
                    <td className={cellPadding}>{row.activeFollowers.toLocaleString("fa-IR")}</td>
                    <td className={cellPadding}>{formatDate(timeField === "publishedAt" ? row.publishedAt : row.updatedAt)}</td>
                    <td className={cellPadding}>
                      <div className="flex gap-2">
                        <Link href={`/admin/products/${row.id}/analytics?returnTo=${encodeURIComponent(returnTo)}`} className="font-black text-violet-700">تحلیل</Link>
                        <Link href={`/admin/products/${row.id}`} className="font-black text-slate-600">ویرایش</Link>
                        {data?.capabilities.deleteProduct ? (
                          <button type="button" onClick={() => openDelete(row)} className="font-black text-rose-700 hover:text-rose-900">
                            حذف
                          </button>
                        ) : null}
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

      {deleteCandidate ? (
        <div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-sm"
          role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleteBusy) setDeleteCandidate(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="admin-product-archive-title"
            onKeyDown={(event) => { if (event.key === "Escape" && !deleteBusy) setDeleteCandidate(null); }}
            className="w-full max-w-lg rounded-3xl border border-rose-100 bg-white p-5 text-right shadow-2xl sm:p-6">
            <h2 id="admin-product-archive-title" className="text-lg font-black text-slate-950">انتقال محصول به بایگانی</h2>
            <p className="mt-3 break-words text-sm font-bold leading-7 text-slate-700">
              محصول «{deleteCandidate.title}» از فهرست محصولات خارج می‌شود و در بایگانی حذف‌شده‌ها قابل بازیابی خواهد بود.
            </p>
            <label className="mt-4 block space-y-2">
              <span className="text-xs font-black text-slate-700">دلیل حذف (حداقل ۵ نویسه)</span>
              <textarea value={deleteReason} onChange={(event) => setDeleteReason(event.target.value)}
                className="admin-textarea min-h-24 w-full" maxLength={1200} rows={3} autoFocus
                placeholder="دلیل انتقال به بایگانی را وارد کن..." />
            </label>
            {deleteError ? <p role="alert" className="mt-3 text-xs font-bold leading-6 text-rose-700">{deleteError}</p> : null}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" disabled={deleteBusy} onClick={() => setDeleteCandidate(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 disabled:opacity-50">
                انصراف
              </button>
              <button type="button" disabled={deleteBusy || deleteReason.trim().length < 5}
                onClick={() => void confirmDelete()}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50">
                {deleteBusy ? "در حال انتقال…" : "تأیید و انتقال به بایگانی"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
