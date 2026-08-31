"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Check,
  CircleAlert,
  Clock3,
  Cloud,
  CreditCard,
  Database,
  Gauge,
  HardDrive,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  TriangleAlert,
  WifiOff,
} from "lucide-react";
import type {
  PublicHistoryStatus,
  PublicServiceStatus,
  PublicStatusService,
  PublicSystemStatus,
} from "@/lib/observability/public-system-status";

type Props = {
  initialStatus: PublicSystemStatus;
};

const serviceIcons: Record<string, typeof Activity> = {
  web: Activity,
  database: Database,
  auth: ShieldCheck,
  otp: Smartphone,
  storage: HardDrive,
  payments: CreditCard,
  jobs: Gauge,
  email: Mail,
};

const statusMeta: Record<PublicServiceStatus, { label: string; dot: string; badge: string }> = {
  operational: {
    label: "عملیاتی",
    dot: "bg-emerald-500",
    badge: "border-emerald-100 bg-emerald-50 text-emerald-700",
  },
  degraded: {
    label: "اختلال جزئی",
    dot: "bg-amber-500",
    badge: "border-amber-100 bg-amber-50 text-amber-700",
  },
  outage: {
    label: "اختلال",
    dot: "bg-rose-500",
    badge: "border-rose-100 bg-rose-50 text-rose-700",
  },
  maintenance: {
    label: "غیرفعال",
    dot: "bg-slate-400",
    badge: "border-slate-200 bg-slate-50 text-slate-600",
  },
};

const historyMeta: Record<PublicHistoryStatus, { label: string; className: string }> = {
  operational: { label: "عملیاتی", className: "bg-emerald-500/70 hover:bg-emerald-500" },
  degraded: { label: "اختلال جزئی", className: "bg-amber-400/90 hover:bg-amber-500" },
  outage: { label: "اختلال", className: "bg-rose-500/85 hover:bg-rose-600" },
  maintenance: { label: "غیرفعال", className: "bg-slate-400/80 hover:bg-slate-500" },
  unknown: { label: "داده ثبت نشده", className: "bg-slate-200 hover:bg-slate-300" },
};

function formatClock(value: string) {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date(value));
  } catch {
    return "همین حالا";
  }
}

function formatHistoryAt(value: string) {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  } catch {
    return "زمان نامشخص";
  }
}

function OverallIcon({ status }: { status: PublicSystemStatus["status"] }) {
  if (status === "operational") return <Check className="h-7 w-7" strokeWidth={2.6} />;
  if (status === "degraded") return <TriangleAlert className="h-7 w-7" />;
  return <WifiOff className="h-7 w-7" />;
}

function StatusHistory({ service }: { service: PublicStatusService }) {
  return (
    <div className="mt-5">
      <div
        dir="ltr"
        className="flex h-9 w-full items-stretch gap-0.5 overflow-visible sm:gap-[3px]"
        aria-label={`تاریخچه وضعیت ${service.name}`}
      >
        {service.history.map((point) => {
          const meta = historyMeta[point.status];
          return (
            <span
              key={`${service.id}-${point.at}`}
              className={`relative min-w-[3px] flex-1 cursor-pointer rounded-[4px] transition-all duration-200 ease-out will-change-transform hover:z-10 hover:-translate-y-0.5 hover:scale-x-[1.14] hover:scale-y-[1.18] hover:rounded-[2px] hover:shadow-[0_8px_18px_rgba(15,23,42,.14)] focus-visible:z-10 focus-visible:-translate-y-0.5 focus-visible:scale-x-[1.14] focus-visible:scale-y-[1.18] focus-visible:rounded-[2px] focus-visible:shadow-[0_8px_18px_rgba(15,23,42,.14)] ${meta.className}`}
              title={`${formatHistoryAt(point.at)} — ${meta.label}`}
              aria-label={`${formatHistoryAt(point.at)}: ${meta.label}`}
            />
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-slate-400 sm:text-[11px]">
        <span>۲۴ ساعت پیش</span>
        <span>اکنون</span>
      </div>
    </div>
  );
}

function ServiceRow({ service }: { service: PublicStatusService }) {
  const meta = statusMeta[service.status];
  const Icon = serviceIcons[service.id] ?? Cloud;

  return (
    <article className="rounded-[20px] border border-slate-200/80 bg-white px-4 py-5 shadow-[0_10px_34px_rgba(15,23,42,.035)] transition-shadow duration-200 hover:shadow-[0_16px_40px_rgba(15,23,42,.055)] sm:px-5 sm:py-5">
      <div className="flex items-start gap-3.5">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-violet-100 bg-violet-50/70 text-violet-700">
          <Icon className="h-[18px] w-[18px]" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-black text-slate-950 sm:text-base">{service.name}</h3>
              <p className="mt-1 text-[11px] font-bold leading-5 text-slate-500 sm:text-xs">{service.description}</p>
            </div>
            <span className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-black sm:text-[11px] ${meta.badge}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
              {meta.label}
            </span>
          </div>

          <StatusHistory service={service} />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-slate-500 sm:text-[11px]">
            <span>{service.detail}</span>
            {typeof service.latencyMs === "number" ? (
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-slate-400">
                <Clock3 className="h-3.5 w-3.5" />
                {service.latencyMs}ms
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function StatusPageClient({ initialStatus }: Props) {
  const [data, setData] = useState(initialStatus);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState(false);
  const inFlightRef = useRef(false);

  async function refresh() {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setRefreshing(true);
    setRefreshError(false);

    try {
      const response = await fetch("/api/status", { cache: "no-store" });
      if (!response.ok) throw new Error("status-refresh-failed");
      const next = (await response.json()) as PublicSystemStatus;
      setData(next);
      setLastSyncedAt(new Date().toISOString());
    } catch {
      setRefreshError(true);
    } finally {
      inFlightRef.current = false;
      setRefreshing(false);
    }
  }

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void refresh();
    }, 1_000);
    const timer = window.setInterval(() => {
      void refresh();
    }, 60_000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
    // refresh is intentionally invoked only from scheduled callbacks. The API
    // itself deduplicates expensive probes globally for one minute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeIssues = useMemo(
    () => data.services.filter((service) => service.status === "outage" || service.status === "degraded"),
    [data.services],
  );

  const overallTone = data.status === "operational"
    ? "border-emerald-200 bg-[linear-gradient(135deg,#f0fdf4_0%,#ffffff_52%,#faf8ff_100%)] text-emerald-700"
    : data.status === "degraded"
      ? "border-amber-200 bg-[linear-gradient(135deg,#fffbeb_0%,#ffffff_52%,#faf8ff_100%)] text-amber-700"
      : "border-rose-200 bg-[linear-gradient(135deg,#fff1f2_0%,#ffffff_52%,#faf8ff_100%)] text-rose-700";

  return (
    <main dir="rtl" className="min-h-[70vh] bg-[#fbfcff] px-4 pb-16 pt-24 text-right sm:px-6 lg:px-8 lg:pb-24 lg:pt-28">
      <div className="mx-auto w-full max-w-[1560px]">
        <section className={`relative overflow-hidden rounded-[30px] border px-5 py-7 shadow-[0_24px_80px_rgba(15,23,42,.06)] sm:px-8 sm:py-8 ${overallTone}`}>
          <div className="pointer-events-none absolute -left-20 -top-20 h-52 w-52 rounded-full bg-violet-300/15 blur-3xl" />

          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-[18px] bg-white/90 p-3 shadow-[0_10px_30px_rgba(15,23,42,.07)]">
                <OverallIcon status={data.status} />
              </div>
              <div>
                <p className="text-[10px] font-black tracking-[.18em] text-slate-400">RAWAG STATUS</p>
                <h1 className="mt-1.5 text-2xl font-black tracking-[-.035em] text-slate-950 sm:text-[30px]">{data.headline}</h1>
                <p className="mt-2 max-w-[650px] text-xs font-bold leading-6 text-slate-600 sm:text-sm">{data.summary}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:text-violet-700 hover:shadow-md disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "در حال بررسی..." : "بروزرسانی وضعیت"}
            </button>
          </div>

          <div className="relative mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-900/5 pt-4 text-[10px] font-bold text-slate-500 sm:text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5" />
              آخرین بررسی زیرساخت: {formatClock(data.checkedAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Gauge className="h-3.5 w-3.5" />
              زمان بررسی: {data.responseTimeMs}ms
            </span>
            <span>بروزرسانی خودکار هر ۶۰ ثانیه</span>
            {lastSyncedAt ? <span className="text-slate-400">آخرین همگام‌سازی صفحه: {formatClock(lastSyncedAt)}</span> : null}
          </div>

          {refreshError ? (
            <div className="relative mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800" role="status">
              بروزرسانی جدید دریافت نشد؛ آخرین وضعیت معتبر همچنان نمایش داده می‌شود.
            </div>
          ) : null}
        </section>

        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3 px-1">
            <div>
              <h2 className="text-lg font-black text-slate-950 sm:text-xl">وضعیت سیستم</h2>
              <p className="mt-1 text-[11px] font-bold text-slate-500 sm:text-xs">وضعیت زنده و تاریخچه واقعی ۲۴ ساعت گذشته سرویس‌های اصلی رواج</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold text-slate-500">
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-emerald-500" /> عملیاتی</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-amber-400" /> اختلال جزئی</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-rose-500" /> اختلال</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-slate-200" /> بدون داده</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:gap-5 md:grid-cols-2">
            {data.services.map((service) => <ServiceRow key={service.id} service={service} />)}
          </div>
        </section>

        <section className="mt-8 rounded-[24px] border border-slate-200/80 bg-white p-5 shadow-[0_14px_50px_rgba(15,23,42,.04)] sm:p-6">
          <div className="flex items-center gap-3">
            <div className={`grid h-10 w-10 place-items-center rounded-xl ${activeIssues.length ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600"}`}>
              {activeIssues.length ? <CircleAlert className="h-5 w-5" /> : <Check className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-base font-black text-slate-950">اختلال‌های فعال</h2>
              <p className="mt-0.5 text-[11px] font-bold text-slate-500">آخرین وضعیت تاییدشده سرویس‌های رواج</p>
            </div>
          </div>

          {activeIssues.length ? (
            <div className="mt-5 space-y-2.5">
              {activeIssues.map((issue) => (
                <div key={issue.id} className="flex items-start gap-3 rounded-xl border border-amber-100 bg-amber-50/60 px-4 py-3">
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="text-xs font-black text-slate-800">{issue.name}</p>
                    <p className="mt-1 text-[11px] font-bold leading-5 text-slate-600">{issue.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50/55 px-4 py-4 text-xs font-bold leading-6 text-emerald-800">
              در حال حاضر اختلال فعالی گزارش نشده است.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
