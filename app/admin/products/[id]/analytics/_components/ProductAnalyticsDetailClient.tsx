"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type MetricKey = "validViews" | "outboundClicks" | "interactionEvents";
type DetailTab = "performance" | "sources" | "audience" | "discussions";

type CoverageState = "complete" | "partial" | "no_data";

type SeriesPoint = {
  day: string;
  covered: boolean;
  eventCoverage: CoverageState;
  interactionCoverage: CoverageState;
  validViews: number | null;
  outboundClicks: number | null;
  interactionEvents: number | null;
  previous: {
    day: string;
    covered: boolean;
    eventCoverage: CoverageState;
    interactionCoverage: CoverageState;
    validViews: number | null;
    outboundClicks: number | null;
    interactionEvents: number | null;
  };
};

type SummaryPayload = {
  product: {
    id: string;
    slug: string;
    title: string;
    status: string;
    ownerName: string | null;
  };
  summary: {
    validViews: number;
    uniqueVisitors: number;
    sessions: number;
    outboundClicks: number;
    cardImpressions: number;
    cardClicks: number;
    cardCtr: number | null;
    sessionOutboundRate: number | null;
    active: Record<string, number>;
    interactions: Record<string, {
      adds: number;
      removes: number;
      uniqueAddUsers: number;
      uniqueRemoveUsers: number;
      net: number;
      activeCurrent: number;
    }>;
    shares: {
      intents: number;
      copySuccess: number;
      nativeSuccess: number;
      successful: number;
    };
    reactions: Record<string, number>;
    discussions: { published: number; pending: number; deleted: number; likes: number };
    growth: { state: string; delta: number; percent: number | null };
  };
  series: SeriesPoint[];
  metadata: {
    timezone: string;
    range: { from: string; to: string };
    comparisonRange: { from: string; to: string };
    coverage: CoverageState;
    comparisonCoverage: CoverageState;
    interactionCoverage: CoverageState;
    interactionComparisonCoverage: CoverageState;
    dataStartAt: string | null;
    interactionDataStartAt: string | null;
    coverageIncidents: {
      current: Array<{
        id: string;
        reason: string;
        status: string;
        startedAt: string;
        startUpperBoundAt: string | null;
        endedAt: string | null;
        startPrecision: string;
        endPrecision: string | null;
        certainty: string;
        source: string;
      }>;
      comparison: Array<{
        id: string;
        reason: string;
        status: string;
        startedAt: string;
        startUpperBoundAt: string | null;
        endedAt: string | null;
        startPrecision: string;
        endPrecision: string | null;
        certainty: string;
        source: string;
      }>;
    };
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
};

type SourceRow = {
  key: string;
  sessions: number;
  views: number;
  outboundClicks: number;
  interactionSessions: number;
  interactionActions: number;
  sessionShare: number | null;
  conversionRate: number | null;
};

type SourcePayload = {
  items: SourceRow[];
  total: number;
  totalSessions: number;
  page: number;
  pageSize: number;
  view: "acquisition" | "discovery";
  dimension: string;
  metadata: {
    coverage: CoverageState;
    dataQuality: { state: "complete" | "incomplete" | "no_data"; reasons: string[] };
    coverageIncidents: Array<{ id: string; reason: string; startedAt: string; endedAt: string | null }>;
  };
};

type AudienceRow = {
  id: string;
  type: string;
  reactionType: string | null;
  occurredAt: string;
  transition: string;
  acquisitionChannel: string | null;
  discoveryPlacement: string | null;
  user: { id: string; name?: string | null; username?: string | null };
};

type AudiencePayload = {
  items: AudienceRow[];
  total: number;
  page: number;
  pageSize: number;
  state: "active" | "history";
  coverage?: CoverageState;
};

type DiscussionRow = {
  id: string;
  userId: string | null;
  displayName: string;
  question: string;
  tag: string | null;
  moderationStatus: string;
  createdAt: string;
  deletedAt: string | null;
  likes: number;
};

type DiscussionPayload = {
  items: DiscussionRow[];
  total: number;
  page: number;
  pageSize: number;
  status: string;
};

const REACTION_LABELS: Record<string, string> = {
  interesting: "جالب است",
  use: "استفاده می‌کنم",
  want: "می‌خواهم",
  later: "بعداً",
  more: "بیشتر بگو",
};

const TYPE_LABELS: Record<string, string> = {
  save: "ذخیره",
  support: "حمایت",
  follow: "دنبال‌کردن",
  vote: "رأی",
  reaction: "واکنش",
};

const METRIC_LABELS: Record<MetricKey, string> = {
  validViews: "بازدید معتبر",
  outboundClicks: "کلیک خروجی",
  interactionEvents: "رخداد تعامل",
};

function formatNumber(value: number | null | undefined) {
  return value == null ? "—" : value.toLocaleString("fa-IR");
}

function formatRate(value: number | null | undefined) {
  return value == null ? "—" : `${(value * 100).toLocaleString("fa-IR", { maximumFractionDigits: 1 })}٪`;
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("fa-IR", { timeZone: "Asia/Tehran" });
}

function formatDate(value: string) {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" });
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

function coverageValueLabel(
  coverage: CoverageState,
  value: number | null | undefined,
) {
  if (coverage === "no_data") return "فاقد پوشش";
  if (coverage === "partial") {
    return value == null ? "داده ناقص" : `${formatNumber(value)} · ناقص`;
  }
  return formatNumber(value);
}

function incidentReasonLabel(reason: string) {
  if (reason === "ingestion_disabled") return "ثبت غیرفعال بوده";
  if (reason === "ingestion_error") return "خطای ثبت";
  if (reason === "continuity_unknown") return "تداوم نامشخص";
  return reason;
}

function addOneDay(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  const date = new Date(Date.UTC(year, month - 1, day + 1));
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function rangeQuery(from: string, to: string) {
  const params = new URLSearchParams({ timezone: "Asia/Tehran" });
  if (from && to) {
    params.set("from", from);
    params.set("to", addOneDay(to));
  }
  return params.toString();
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { credentials: "include", signal });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(body.error || `HTTP_${response.status}`);
  }
  return response.json() as Promise<T>;
}

function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs font-bold text-slate-500">
      <span>
        صفحه {page.toLocaleString("fa-IR")} از {pages.toLocaleString("fa-IR")} · {total.toLocaleString("fa-IR")} ردیف
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 font-black text-slate-700 disabled:opacity-40"
        >
          قبلی
        </button>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 font-black text-slate-700 disabled:opacity-40"
        >
          بعدی
        </button>
      </div>
    </div>
  );
}

function segmentPaths(
  values: Array<number | null>,
  width: number,
  height: number,
  padding: number,
  max: number,
) {
  const usableWidth = width - padding * 2;
  const usableHeight = height - padding * 2;
  const x = (index: number) =>
    padding + (values.length <= 1 ? usableWidth / 2 : (index / (values.length - 1)) * usableWidth);
  const y = (value: number) => padding + usableHeight - (value / max) * usableHeight;
  const segments: string[] = [];
  let current: string[] = [];

  values.forEach((value, index) => {
    if (value == null) {
      if (current.length) segments.push(current.join(" "));
      current = [];
      return;
    }
    current.push(`${x(index).toFixed(1)},${y(value).toFixed(1)}`);
  });
  if (current.length) segments.push(current.join(" "));
  return { segments, x, y };
}

function MetricChart({ series, metric }: { series: SeriesPoint[]; metric: MetricKey }) {
  const width = 860;
  const height = 280;
  const padding = 30;
  const coverageFor = (item: SeriesPoint | SeriesPoint["previous"]) =>
    metric === "interactionEvents"
      ? item.interactionCoverage
      : item.eventCoverage;
  const current = series.map((item) => item[metric]);
  const previous = series.map((item) => item.previous[metric]);
  const max = Math.max(1, ...current.filter((value): value is number => value != null), ...previous.filter((value): value is number => value != null));
  const currentGeometry = segmentPaths(current, width, height, padding, max);
  const previousGeometry = segmentPaths(previous, width, height, padding, max);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-black text-slate-900">روند {METRIC_LABELS[metric]}</h2>
        <div className="flex items-center gap-4 text-[11px] font-bold text-slate-500">
          <span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-5 bg-violet-600" />بازه فعلی</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-5 border-t-2 border-dashed border-slate-400" />بازه قبل</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[260px] min-w-[680px] w-full"
          role="img"
          aria-label={`نمودار ${METRIC_LABELS[metric]} در بازه فعلی و دوره قبل`}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padding + (height - padding * 2) * ratio;
            return <line key={ratio} x1={padding} x2={width - padding} y1={y} y2={y} stroke="currentColor" className="text-slate-100" />;
          })}
          {previousGeometry.segments.map((points, index) => (
            <polyline key={`previous-${index}`} points={points} fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="7 6" className="text-slate-400" />
          ))}
          {currentGeometry.segments.map((points, index) => (
            <polyline key={`current-${index}`} points={points} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="text-violet-600" />
          ))}
          {series.map((item, index) => {
            const value = item[metric];
            if (value == null) return null;
            const previousValue = item.previous[metric];
            return (
              <circle
                key={item.day}
                cx={currentGeometry.x(index)}
                cy={currentGeometry.y(value)}
                r="4"
                fill="currentColor"
                className="text-violet-600"
              >
                <title>
                  {formatDate(item.day)}: {coverageValueLabel(coverageFor(item), value)} · دوره قبل ({formatDate(item.previous.day)}): {coverageValueLabel(coverageFor(item.previous), previousValue)}
                </title>
              </circle>
            );
          })}
        </svg>
      </div>

      <details className="mt-3 rounded-xl bg-slate-50 p-3">
        <summary className="cursor-pointer text-xs font-black text-slate-700">جدول قابل خواندن نمودار</summary>
        <div className="mt-3 max-h-[320px] overflow-auto">
          <table className="w-full min-w-[560px] text-xs">
            <thead><tr className="text-slate-500"><th className="p-2 text-right">تاریخ</th><th className="p-2 text-right">بازه فعلی</th><th className="p-2 text-right">تاریخ مقایسه</th><th className="p-2 text-right">دوره قبل</th></tr></thead>
            <tbody>
              {series.map((item) => (
                <tr key={item.day} className="border-t border-slate-200">
                  <td className="p-2">{formatDate(item.day)}</td>
                  <td className="p-2">{coverageValueLabel(coverageFor(item), item[metric])}</td>
                  <td className="p-2">{formatDate(item.previous.day)}</td>
                  <td className="p-2">{coverageValueLabel(coverageFor(item.previous), item.previous[metric])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

export default function ProductAnalyticsDetailClient({ id, returnTo }: { id: string; returnTo: string }) {
  const [data, setData] = useState<SummaryPayload | null>(null);
  const [summaryError, setSummaryError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState<DetailTab>("performance");
  const [metric, setMetric] = useState<MetricKey>("validViews");
  const [rangeFromDraft, setRangeFromDraft] = useState("");
  const [rangeToDraft, setRangeToDraft] = useState("");
  const [activeFrom, setActiveFrom] = useState("");
  const [activeTo, setActiveTo] = useState("");

  const [sourceView, setSourceView] = useState<"acquisition" | "discovery">("acquisition");
  const [sourceDimension, setSourceDimension] = useState("channel");
  const [sourcePage, setSourcePage] = useState(1);
  const [sourceData, setSourceData] = useState<SourcePayload | null>(null);
  const [sourceError, setSourceError] = useState("");

  const [audienceState, setAudienceState] = useState<"active" | "history">("active");
  const [audienceType, setAudienceType] = useState("");
  const [audienceReaction, setAudienceReaction] = useState("");
  const [audiencePage, setAudiencePage] = useState(1);
  const [audienceData, setAudienceData] = useState<AudiencePayload | null>(null);
  const [audienceForbidden, setAudienceForbidden] = useState(false);
  const [audienceError, setAudienceError] = useState("");

  const [discussionStatus, setDiscussionStatus] = useState("");
  const [discussionPage, setDiscussionPage] = useState(1);
  const [discussionData, setDiscussionData] = useState<DiscussionPayload | null>(null);
  const [discussionForbidden, setDiscussionForbidden] = useState(false);
  const [discussionError, setDiscussionError] = useState("");

  const analyticsRange = useMemo(() => rangeQuery(activeFrom, activeTo), [activeFrom, activeTo]);

  useEffect(() => {
    const controller = new AbortController();
    getJson<SummaryPayload>(`/api/admin/products/${id}/analytics?${analyticsRange}`, controller.signal)
      .then((payload) => {
        setData(payload);
        setSummaryError("");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setSummaryError(error instanceof Error ? error.message : "REPORT_LOAD_FAILED");
      });
    return () => controller.abort();
  }, [analyticsRange, id, reloadKey]);

  useEffect(() => {
    if (tab !== "sources") return;
    const controller = new AbortController();
    const params = new URLSearchParams(analyticsRange);
    params.set("view", sourceView);
    params.set("dimension", sourceView === "discovery" ? "placement" : sourceDimension);
    params.set("page", String(sourcePage));
    params.set("pageSize", "25");
    getJson<SourcePayload>(`/api/admin/products/${id}/analytics/sources?${params.toString()}`, controller.signal)
      .then((payload) => {
        setSourceData(payload);
        setSourceError("");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setSourceError(error instanceof Error ? error.message : "SOURCE_LOAD_FAILED");
      });
    return () => controller.abort();
  }, [analyticsRange, id, sourceDimension, sourcePage, sourceView, tab]);

  useEffect(() => {
    if (tab !== "audience") return;
    const controller = new AbortController();
    const params = new URLSearchParams(analyticsRange);
    params.set("state", audienceState);
    if (audienceType) params.set("type", audienceType);
    if (audienceType === "reaction" && audienceReaction) params.set("reactionType", audienceReaction);
    params.set("page", String(audiencePage));
    params.set("pageSize", "25");
    fetch(`/api/admin/products/${id}/analytics/audience?${params.toString()}`, { credentials: "include", signal: controller.signal })
      .then(async (response) => {
        if (response.status === 403) {
          setAudienceForbidden(true);
          return null;
        }
        if (!response.ok) throw new Error((await response.json().catch(() => ({})) as { error?: string }).error || `HTTP_${response.status}`);
        return response.json() as Promise<AudiencePayload>;
      })
      .then((payload) => {
        if (!payload) return;
        setAudienceForbidden(false);
        setAudienceData(payload);
        setAudienceError("");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setAudienceError(error instanceof Error ? error.message : "AUDIENCE_LOAD_FAILED");
      });
    return () => controller.abort();
  }, [analyticsRange, audiencePage, audienceReaction, audienceState, audienceType, id, tab]);

  useEffect(() => {
    if (tab !== "discussions") return;
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (discussionStatus) params.set("status", discussionStatus);
    params.set("page", String(discussionPage));
    params.set("pageSize", "20");
    fetch(`/api/admin/products/${id}/analytics/discussions?${params.toString()}`, { credentials: "include", signal: controller.signal })
      .then(async (response) => {
        if (response.status === 403) {
          setDiscussionForbidden(true);
          return null;
        }
        if (!response.ok) throw new Error((await response.json().catch(() => ({})) as { error?: string }).error || `HTTP_${response.status}`);
        return response.json() as Promise<DiscussionPayload>;
      })
      .then((payload) => {
        if (!payload) return;
        setDiscussionForbidden(false);
        setDiscussionData(payload);
        setDiscussionError("");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setDiscussionError(error instanceof Error ? error.message : "DISCUSSION_LOAD_FAILED");
      });
    return () => controller.abort();
  }, [discussionPage, discussionStatus, id, tab]);

  if (!data && !summaryError) {
    return <div dir="rtl" className="p-8 font-bold text-slate-500">در حال دریافت گزارش…</div>;
  }

  if (!data) {
    return (
      <div dir="rtl" className="p-8">
        <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm font-bold text-rose-700">
          دریافت گزارش ناموفق بود: {summaryError}
          <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="mr-3 rounded-xl bg-white px-3 py-2 font-black text-rose-700">تلاش دوباره</button>
        </div>
      </div>
    );
  }

  const summary = data.summary;
  const growthLabel =
    summary.growth.state === "new"
      ? "جدید"
      : summary.growth.state === "insufficient"
        ? "داده ناکافی"
        : summary.growth.state === "unchanged"
          ? "بدون تغییر"
          : summary.growth.percent == null
            ? "—"
            : `${summary.growth.percent > 0 ? "+" : ""}${summary.growth.percent.toFixed(1)}٪`;

  const applyRange = () => {
    if (!rangeFromDraft || !rangeToDraft || rangeFromDraft > rangeToDraft) return;
    setActiveFrom(rangeFromDraft);
    setActiveTo(rangeToDraft);
    setSourcePage(1);
    setAudiencePage(1);
  };

  const clearRange = () => {
    setRangeFromDraft("");
    setRangeToDraft("");
    setActiveFrom("");
    setActiveTo("");
    setSourcePage(1);
    setAudiencePage(1);
  };

  const sourceDimensions = [
    ["channel", "کانال ورود"],
    ["referrer", "دامنه ارجاع"],
    ["source", "UTM source"],
    ["medium", "UTM medium"],
    ["campaign", "UTM campaign"],
  ] as const;

  return (
    <main dir="rtl" className="p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
            <div>
              <Link href={returnTo} className="text-xs font-black text-violet-600">بازگشت به محصولات</Link>
              <h1 className="mt-2 text-2xl font-black text-slate-950">{data.product.title}</h1>
              <p className="mt-1 text-sm font-bold text-slate-500">{data.product.ownerName || "بدون مالک"} · {data.product.status}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href={`/products/${data.product.slug}`} target="_blank" rel="noreferrer" className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-black text-slate-700">صفحه عمومی</a>
            </div>
          </div>

          <div className="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-black text-slate-600">
                از تاریخ
                <input type="date" value={rangeFromDraft} onChange={(event) => setRangeFromDraft(event.target.value)} className="mt-1 block h-10 w-full rounded-xl border border-slate-200 px-3 font-bold" />
              </label>
              <label className="text-xs font-black text-slate-600">
                تا تاریخ (شامل)
                <input type="date" value={rangeToDraft} onChange={(event) => setRangeToDraft(event.target.value)} className="mt-1 block h-10 w-full rounded-xl border border-slate-200 px-3 font-bold" />
              </label>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={applyRange} disabled={!rangeFromDraft || !rangeToDraft || rangeFromDraft > rangeToDraft} className="h-10 rounded-xl bg-violet-600 px-4 text-xs font-black text-white disabled:opacity-40">اعمال بازه</button>
              <button type="button" onClick={clearRange} className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-black text-slate-600">۳۰ روز پیش‌فرض</button>
            </div>
          </div>

          <div className="mt-4 grid gap-2 rounded-2xl bg-slate-50 p-3 text-[11px] font-bold text-slate-500 sm:grid-cols-2 xl:grid-cols-4">
            <span>بازه فعلی: {formatDateTime(data.metadata.range.from)} تا {formatDateTime(data.metadata.range.to)}</span>
            <span>بازه مقایسه: {formatDateTime(data.metadata.comparisonRange.from)} تا {formatDateTime(data.metadata.comparisonRange.to)}</span>
            <span>منطقه زمانی: {data.metadata.timezone}</span>
            <span>آخرین رویداد: {formatDateTime(data.metadata.lastEventReceivedAt)}</span>
            <span>آخرین تجمیع: {formatDateTime(data.metadata.lastAggregatedAt)}</span>
            <span>پوشش رویداد فعلی: {coverageLabel(data.metadata.coverage)}</span>
            <span>پوشش رویداد مقایسه: {coverageLabel(data.metadata.comparisonCoverage)}</span>
            <span>پوشش تعامل فعلی: {coverageLabel(data.metadata.interactionCoverage)}</span>
            <span>سلامت جاری ثبت: {healthLabel(data.metadata.collectionHealth.state)}</span>
          </div>
          {data.metadata.dataQuality.state === "incomplete" ? (
            <div role="status" className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold leading-6 text-amber-800">
              وضعیت «داده ناقص» فعال است. بخش فاقد پوشش صفر واقعی محسوب نمی‌شود و درصد رشد فقط وقتی هر دو دوره کامل باشند نمایش داده می‌شود.
              {data.metadata.coverageIncidents.current.length ? (
                <div className="mt-2 space-y-1">
                  {data.metadata.coverageIncidents.current.slice(0, 4).map((incident) => (
                    <div key={incident.id}>
                      {incidentReasonLabel(incident.reason)}: {formatDateTime(incident.startedAt)} تا {formatDateTime(incident.endedAt)}
                      {incident.startPrecision === "bucket_5m" ? " · شروع با دقت پنج‌دقیقه‌ای" : ""}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          {collectionHealthMessage(data.metadata.collectionHealth) ? (
            <div
              role={data.metadata.collectionHealth.state === "degraded" ? "alert" : "status"}
              className={`mt-3 rounded-2xl border px-4 py-3 text-xs font-bold leading-6 ${
                data.metadata.collectionHealth.state === "degraded"
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              {collectionHealthMessage(data.metadata.collectionHealth)}
            </div>
          ) : null}
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["بازدید معتبر", summary.validViews, "بازه انتخاب‌شده"],
            ["بازدیدکننده یکتا", summary.uniqueVisitors, "بازه انتخاب‌شده"],
            ["کلیک خروجی", summary.outboundClicks, "بازه انتخاب‌شده"],
            ["دنبال‌کننده فعال", summary.active.follow || 0, "موجودی فعلی"],
            ["رشد بازدید", growthLabel, "مقایسه با بازه قبل"],
          ].map(([label, value, scope]) => (
            <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-bold text-slate-500">{label}</div>
              <div className="mt-2 text-2xl font-black text-slate-950">{typeof value === "number" ? value.toLocaleString("fa-IR") : value}</div>
              <div className="mt-2 text-[10px] font-bold text-slate-400">{scope}</div>
            </div>
          ))}
        </section>

        <nav className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-2">
          {([
            ["performance", "عملکرد"],
            ["sources", "منابع ورود"],
            ["audience", "تعامل‌کنندگان و واکنش‌ها"],
            ["discussions", "بحث‌ها و لایک بحث"],
          ] as Array<[DetailTab, string]>).map(([key, label]) => (
            <button key={key} type="button" onClick={() => setTab(key)} className={`shrink-0 rounded-xl px-4 py-2 text-sm font-black ${tab === key ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-600"}`}>
              {label}
            </button>
          ))}
        </nav>

        {tab === "performance" ? (
          <section className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(METRIC_LABELS) as MetricKey[]).map((key) => (
                <button key={key} type="button" onClick={() => setMetric(key)} className={`rounded-xl px-3 py-2 text-xs font-black ${metric === key ? "bg-violet-100 text-violet-700" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>
                  {METRIC_LABELS[key]}
                </button>
              ))}
            </div>
            <MetricChart series={data.series} metric={metric} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["قصد اشتراک", summary.shares.intents, "کلیک/اقدام شروع اشتراک"],
                ["موفقیت کپی", summary.shares.copySuccess, "کپی لینک موفق"],
                ["موفقیت اشتراک مرورگر", summary.shares.nativeSuccess, "Web Share API موفق"],
                ["اشتراک موفق ثبت‌شده", summary.shares.successful, "کپی + Web Share؛ لینک شبکه اجتماعی موفقیت محسوب نمی‌شود"],
              ].map(([label, value, scope]) => (
                <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-bold text-slate-500">{label}</div>
                  <div className="mt-2 text-2xl font-black">{Number(value).toLocaleString("fa-IR")}</div>
                  <div className="mt-2 text-[10px] font-bold leading-5 text-slate-400">{scope}</div>
                </div>
              ))}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="font-black">رشد بازه</h2>
                <p className="mt-3 text-3xl font-black">{growthLabel}</p>
                <p className="mt-2 text-xs font-bold text-slate-500">اختلاف مطلق: {summary.growth.delta.toLocaleString("fa-IR")}</p>
                {summary.growth.state === "new" ? <p className="mt-2 text-[11px] font-bold text-violet-600">خط مبنا صفر است؛ درصد عددی ساخته نمی‌شود.</p> : null}
                {summary.growth.state === "insufficient" ? <p className="mt-2 text-[11px] font-bold text-amber-700">بازه قبلی پوشش یا عمر محصول کافی ندارد؛ درصد رشد نمایش داده نمی‌شود.</p> : null}
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="font-black">کیفیت و پوشش داده</h2>
                <p className="mt-3 text-sm font-bold text-slate-700">وضعیت: {qualityLabel(data.metadata.dataQuality.state)}</p>
                <p className="mt-2 text-xs text-slate-500">رویدادها: {coverageLabel(data.metadata.coverage)} · مقایسه: {coverageLabel(data.metadata.comparisonCoverage)}</p>
                <p className="mt-2 text-xs text-slate-500">تعامل‌های سروری: {coverageLabel(data.metadata.interactionCoverage)} · مقایسه: {coverageLabel(data.metadata.interactionComparisonCoverage)}</p>
                <p className="mt-2 text-xs text-slate-500">شروع رویدادها: {formatDateTime(data.metadata.dataStartAt)} · شروع تاریخچه تعامل: {formatDateTime(data.metadata.interactionDataStartAt)}</p>
                <p className="mt-2 text-xs text-slate-500">آخرین تجمیع: {formatDateTime(data.metadata.lastAggregatedAt)}{data.metadata.aggregationLagMinutes != null ? ` · ${data.metadata.aggregationLagMinutes.toLocaleString("fa-IR")} دقیقه قبل` : ""}</p>
                <p className="mt-2 text-xs text-slate-500">CTR کارت: {formatRate(summary.cardCtr)} · نرخ خروج نشست: {formatRate(summary.sessionOutboundRate)}</p>
              </div>
            </div>
          </section>
        ) : null}

        {tab === "sources" ? (
          <section className="space-y-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex rounded-xl bg-slate-100 p-1">
                  <button type="button" onClick={() => { setSourceView("acquisition"); setSourceDimension("channel"); setSourcePage(1); }} className={`rounded-lg px-3 py-2 text-xs font-black ${sourceView === "acquisition" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500"}`}>ورود به سایت</button>
                  <button type="button" onClick={() => { setSourceView("discovery"); setSourcePage(1); }} className={`rounded-lg px-3 py-2 text-xs font-black ${sourceView === "discovery" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500"}`}>کشف داخل رواج</button>
                </div>
                {sourceView === "acquisition" ? (
                  <label className="text-xs font-black text-slate-600">
                    سطح تحلیل
                    <select value={sourceDimension} onChange={(event) => { setSourceDimension(event.target.value); setSourcePage(1); }} className="mr-2 rounded-xl border border-slate-200 px-3 py-2 font-bold">
                      {sourceDimensions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                ) : (
                  <span className="text-xs font-bold text-slate-500">جایگاه داخلی (placement)</span>
                )}
              </div>
              <p className="mt-3 text-[11px] font-bold leading-6 text-slate-500">
                تبدیل منبع بر اساس نشست‌های دارای بازدید همان محصول در همین بازه و تعامل‌های موفق همان نشست محاسبه می‌شود؛ تعداد اقدام‌ها جداگانه نمایش داده شده است.
              </p>
            </div>

            {sourceData?.metadata.coverage && sourceData.metadata.coverage !== "complete" ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold leading-6 text-amber-800">
                گزارش منابع در این بازه {coverageLabel(sourceData.metadata.coverage)} است؛ نرخ‌ها فقط از داده مشاهده‌شده محاسبه شده‌اند و بخش فاقد پوشش صفر فرض نشده است.
              </div>
            ) : null}
                        {sourceError ? <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-700">{sourceError}</div> : null}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-sm">
                  <thead className="bg-slate-50 text-slate-600"><tr><th className="p-3 text-right">گروه</th><th className="p-3">نشست</th><th className="p-3">سهم نشست</th><th className="p-3">بازدید</th><th className="p-3">کلیک خروجی</th><th className="p-3">نشستِ دارای تعامل</th><th className="p-3">اقدام تعاملی</th><th className="p-3">نرخ تبدیل</th></tr></thead>
                  <tbody>
                    {(sourceData?.items || []).map((row) => (
                      <tr key={row.key} className="border-t border-slate-100">
                        <td className="p-3 font-black text-slate-800">{row.key}</td>
                        <td className="p-3 text-center">{formatNumber(row.sessions)}</td>
                        <td className="p-3 text-center">{formatRate(row.sessionShare)}</td>
                        <td className="p-3 text-center">{formatNumber(row.views)}</td>
                        <td className="p-3 text-center">{formatNumber(row.outboundClicks)}</td>
                        <td className="p-3 text-center">{formatNumber(row.interactionSessions)}</td>
                        <td className="p-3 text-center">{formatNumber(row.interactionActions)}</td>
                        <td className="p-3 text-center">{formatRate(row.conversionRate)}</td>
                      </tr>
                    ))}
                    {sourceData && sourceData.items.length === 0 ? <tr><td colSpan={8} className="p-8 text-center font-bold text-slate-400">برای این بازه منبعی ثبت نشده است.</td></tr> : null}
                  </tbody>
                </table>
              </div>
              {sourceData ? <Pagination page={sourceData.page} pageSize={sourceData.pageSize} total={sourceData.total} onPage={setSourcePage} /> : null}
            </div>
          </section>
        ) : null}

        {tab === "audience" ? (
          <section className="space-y-3">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-100 px-4 py-3">
                <h2 className="text-sm font-black text-slate-900">تعامل‌های بازه و موجودی فعال فعلی</h2>
                <p className="mt-1 text-[11px] font-bold text-slate-500">رسیدهای unchanged در این اعداد شمرده نمی‌شوند. «کاربر یکتا» برای اضافه و حذف جدا محاسبه شده است.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-3 text-right">نوع</th>
                      <th className="p-3">اضافه‌شدن</th>
                      <th className="p-3">حذف‌شدن</th>
                      <th className="p-3">کاربر یکتای اضافه</th>
                      <th className="p-3">کاربر یکتای حذف</th>
                      <th className="p-3">تغییر خالص</th>
                      <th className="p-3">فعال فعلی</th>
                    </tr>
                  </thead>
                  <tbody>
                    {["follow", "save", "support", "vote"].map((type) => {
                      const item = summary.interactions[type] || {
                        adds: 0,
                        removes: 0,
                        uniqueAddUsers: 0,
                        uniqueRemoveUsers: 0,
                        net: 0,
                        activeCurrent: 0,
                      };
                      return (
                        <tr key={type} className="border-t border-slate-100">
                          <td className="p-3 font-black">{TYPE_LABELS[type] || type}</td>
                          <td className="p-3 text-center">{formatNumber(item.adds)}</td>
                          <td className="p-3 text-center">{formatNumber(item.removes)}</td>
                          <td className="p-3 text-center">{formatNumber(item.uniqueAddUsers)}</td>
                          <td className="p-3 text-center">{formatNumber(item.uniqueRemoveUsers)}</td>
                          <td className="p-3 text-center">{item.net > 0 ? "+" : ""}{formatNumber(item.net)}</td>
                          <td className="p-3 text-center font-black">{formatNumber(item.activeCurrent)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {audienceState === "history" && audienceData?.coverage && audienceData.coverage !== "complete" ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-800">
                تاریخچه تعامل در این بازه {coverageLabel(audienceData.coverage)} است؛ این وضعیت مستقل از قطعی جمع‌آوری بازدید محاسبه می‌شود.
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {Object.keys(REACTION_LABELS).map((key) => (
                <div key={key} className="rounded-2xl border border-slate-200 bg-white p-3">
                  <div className="text-[11px] font-bold text-slate-500">{REACTION_LABELS[key]}</div>
                  <div className="mt-1 text-xl font-black">{formatNumber(summary.reactions[key] || 0)}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex rounded-xl bg-slate-100 p-1">
                <button type="button" onClick={() => { setAudienceState("active"); setAudiencePage(1); }} className={`rounded-lg px-3 py-2 text-xs font-black ${audienceState === "active" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500"}`}>فعال فعلی</button>
                <button type="button" onClick={() => { setAudienceState("history"); setAudiencePage(1); }} className={`rounded-lg px-3 py-2 text-xs font-black ${audienceState === "history" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500"}`}>تاریخچه بازه</button>
              </div>
              <select value={audienceType} onChange={(event) => { setAudienceType(event.target.value); setAudienceReaction(""); setAudiencePage(1); }} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold">
                <option value="">همه تعامل‌ها</option>
                {Object.entries(TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              {audienceType === "reaction" && audienceState === "active" ? (
                <select value={audienceReaction} onChange={(event) => { setAudienceReaction(event.target.value); setAudiencePage(1); }} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold">
                  <option value="">همه واکنش‌ها</option>
                  {Object.entries(REACTION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              ) : null}
            </div>

            {audienceForbidden ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-bold text-amber-800">
                نقش فعلی مجوز مشاهده فهرست اشخاص را ندارد. توزیع تجمیعی واکنش‌ها همچنان بدون اطلاعات هویتی نمایش داده می‌شود.
              </div>
            ) : null}
            {audienceError ? <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-700">{audienceError}</div> : null}
            {!audienceForbidden ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-sm">
                    <thead className="bg-slate-50 text-slate-600"><tr><th className="p-3 text-right">کاربر</th><th className="p-3">نوع</th><th className="p-3">وضعیت</th><th className="p-3">زمان</th><th className="p-3">منبع</th><th className="p-3">جایگاه</th></tr></thead>
                    <tbody>
                      {(audienceData?.items || []).map((row) => (
                        <tr key={row.id} className="border-t border-slate-100">
                          <td className="p-3"><div className="font-black">{row.user.name || row.user.username || "کاربر"}</div><div className="mt-1 font-mono text-[10px] text-slate-400">{row.user.id}</div></td>
                          <td className="p-3 text-center">{row.type === "reaction" ? `واکنش · ${REACTION_LABELS[row.reactionType || ""] || row.reactionType || "نامشخص"}` : TYPE_LABELS[row.type] || row.type}</td>
                          <td className="p-3 text-center">{row.transition === "active" ? "فعال" : row.transition}</td>
                          <td className="p-3 text-center">{formatDateTime(row.occurredAt)}</td>
                          <td className="p-3 text-center">{row.acquisitionChannel || "—"}</td>
                          <td className="p-3 text-center">{row.discoveryPlacement || "—"}</td>
                        </tr>
                      ))}
                      {audienceData && audienceData.items.length === 0 ? <tr><td colSpan={6} className="p-8 text-center font-bold text-slate-400">تعامل قابل شناسایی در این حالت وجود ندارد.</td></tr> : null}
                    </tbody>
                  </table>
                </div>
                {audienceData ? <Pagination page={audienceData.page} pageSize={audienceData.pageSize} total={audienceData.total} onPage={setAudiencePage} /> : null}
              </div>
            ) : null}
          </section>
        ) : null}

        {tab === "discussions" ? (
          <section className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["منتشرشده", summary.discussions.published],
                ["در انتظار/غیرمنتشر", summary.discussions.pending],
                ["حذف‌شده", summary.discussions.deleted],
                ["لایک فعال بحث", summary.discussions.likes],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4"><div className="text-xs font-bold text-slate-500">{label}</div><div className="mt-2 text-2xl font-black">{Number(value).toLocaleString("fa-IR")}</div></div>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <select value={discussionStatus} onChange={(event) => { setDiscussionStatus(event.target.value); setDiscussionPage(1); }} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold">
                <option value="">همه بحث‌ها</option>
                <option value="published">منتشرشده</option>
                <option value="pending">در انتظار/غیرمنتشر</option>
                <option value="deleted">حذف‌شده</option>
              </select>
            </div>

            {discussionForbidden ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-bold text-amber-800">
                نقش فعلی مجوز مشاهده فهرست اشخاص و متن بحث‌ها را ندارد؛ آمار تجمیعی بالا بدون اطلاعات هویتی در دسترس است.
              </div>
            ) : null}
            {discussionError ? <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-700">{discussionError}</div> : null}
            {!discussionForbidden ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-sm">
                    <thead className="bg-slate-50 text-slate-600"><tr><th className="p-3 text-right">کاربر</th><th className="p-3 text-right">بحث</th><th className="p-3">وضعیت</th><th className="p-3">لایک</th><th className="p-3">زمان</th></tr></thead>
                    <tbody>
                      {(discussionData?.items || []).map((row) => (
                        <tr key={row.id} className="border-t border-slate-100 align-top">
                          <td className="p-3"><div className="font-black">{row.displayName}</div><div className="mt-1 font-mono text-[10px] text-slate-400">{row.userId || "anonymous/deleted"}</div></td>
                          <td className="max-w-xl p-3"><div className="font-bold leading-6">{row.question}</div>{row.tag ? <span className="mt-2 inline-block rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-black text-slate-500">{row.tag}</span> : null}</td>
                          <td className="p-3 text-center">{row.deletedAt ? "حذف‌شده" : row.moderationStatus}</td>
                          <td className="p-3 text-center">{row.likes.toLocaleString("fa-IR")}</td>
                          <td className="p-3 text-center">{formatDateTime(row.createdAt)}</td>
                        </tr>
                      ))}
                      {discussionData && discussionData.items.length === 0 ? <tr><td colSpan={5} className="p-8 text-center font-bold text-slate-400">بحثی در این وضعیت وجود ندارد.</td></tr> : null}
                    </tbody>
                  </table>
                </div>
                {discussionData ? <Pagination page={discussionData.page} pageSize={discussionData.pageSize} total={discussionData.total} onPage={setDiscussionPage} /> : null}
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </main>
  );
}
