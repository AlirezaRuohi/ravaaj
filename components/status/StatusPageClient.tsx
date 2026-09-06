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
      weekday: "short",
      month: "short",
      day: "numeric",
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
  const columns = Math.max(service.history.length, 1);

  return (
    <div className="mt-4 sm:mt-5">
      <div
        dir="ltr"
        className="grid h-7 w-full gap-px overflow-visible sm:h-9 sm:gap-[3px]"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        aria-label={`تاریخچه وضعیت ${service.name}`}
      >
        {service.history.map((point) => {
          const meta = historyMeta[point.status];
          return (
            <span
              key={`${service.id}-${point.at}`}
              className={`relative block h-full min-w-0 cursor-default rounded-[2px] transition-all duration-200 ease-out motion-safe:md:hover:z-10 motion-safe:md:hover:-translate-y-0.5 motion-safe:md:hover:scale-x-[1.14] motion-safe:md:hover:scale-y-[1.18] motion-safe:md:hover:rounded-[2px] motion-safe:md:hover:shadow-[0_8px_18px_rgba(15,23,42,.14)] ${meta.className}`}
              title={`${formatHistoryAt(point.at)} — ${meta.label}`}
              aria-label={`${formatHistoryAt(point.at)}: ${meta.label}`}
            />
          );
        })}
      </div>
      <div dir="ltr" className="mt-2 flex items-center justify-between text-[9px] font-bold text-slate-400 sm:text-[11px]">
        <span dir="rtl">۳۰ روز گذشته</span>
        <span dir="rtl">امروز</span>
      </div>
    </div>
  );
}

function ServiceRow({ service }: { service: PublicStatusService }) {
  const meta = statusMeta[service.status];
  const Icon = serviceIcons[service.id] ?? Cloud;

  return (
    <article className="min-w-0 rounded-[18px] border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_rgba(15,23,42,.035)] transition-shadow duration-200 hover:shadow-[0_16px_40px_rgba(15,23,42,.055)] sm:rounded-[20px] sm:p-5">
      <div className="flex min-w-0 items-start gap-3 sm:gap-3.5">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-violet-100 bg-violet-50/70 text-violet-700 sm:h-11 sm:w-11">
          <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <h3 className="text-[14px] font-black leading-6 text-slate-950 sm:text-base">{service.name}</h3>
              <p className="mt-0.5 text-[10.5px] font-bold leading-5 text-slate-500 sm:mt-1 sm:text-xs">{service.description}</p>
            </div>
            <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[9px] font-black sm:gap-2 sm:px-2.5 sm:text-[11px] ${meta.badge}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
              {meta.label}
            </span>
          </div>
        </div>
      </div>

      <StatusHistory service={service} />

      <div className="mt-3 flex min-w-0 items-end justify-between gap-3 text-[10px] font-bold leading-5 text-slate-500 sm:text-[11px]">
        <span className="min-w-0 flex-1">{service.detail}</span>
        {typeof service.latencyMs === "number" ? (
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-slate-400">
            <Clock3 className="h-3.5 w-3.5" />
            {service.latencyMs}ms
          </span>
        ) : null}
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
    <main dir="rtl" className="min-h-[70vh] bg-[#fbfcff] px-3 pb-12 pt-20 text-right sm:px-6 sm:pb-16 sm:pt-24 lg:px-8 lg:pb-24 lg:pt-28">
      <div className="mx-auto w-full max-w-[1560px]">
        <section className={`relative overflow-hidden rounded-[22px] border px-4 py-5 shadow-[0_18px_54px_rgba(15,23,42,.055)] sm:rounded-[30px] sm:px-8 sm:py-8 sm:shadow-[0_24px_80px_rgba(15,23,42,.06)] ${overallTone}`}>
          <div className="pointer-events-none absolute -left-20 -top-20 h-52 w-52 rounded-full bg-violet-300/15 blur-3xl" />

          <div className="relative">
            <div className="relative flex min-h-11 items-center justify-center sm:hidden">
              <p className="absolute right-0 text-[9px] font-black tracking-[.2em] text-slate-400">RAWAG STATUS</p>
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-white/90 p-2.5 shadow-[0_8px_24px_rgba(15,23,42,.07)]">
                <OverallIcon status={data.status} />
              </div>
            </div>

            <div className="mt-3 sm:mt-0 sm:flex sm:items-center sm:justify-between sm:gap-6">
              <div className="min-w-0 sm:flex sm:items-start sm:gap-4">
                <div className="hidden h-14 w-14 shrink-0 place-items-center rounded-[18px] bg-white/90 p-3 shadow-[0_10px_30px_rgba(15,23,42,.07)] sm:grid">
                  <OverallIcon status={data.status} />
                </div>
                <div className="min-w-0">
                  <p className="hidden text-[10px] font-black tracking-[.18em] text-slate-400 sm:block">RAWAG STATUS</p>
                  <h1 className="text-[22px] font-black leading-[1.55] tracking-[-.025em] text-slate-950 sm:mt-1.5 sm:text-[30px] sm:leading-normal sm:tracking-[-.035em]">{data.headline}</h1>
                  <p className="mt-2 max-w-[700px] text-[11px] font-bold leading-6 text-slate-600 sm:text-sm">{data.summary}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void refresh()}
                disabled={refreshing}
                className="mt-4 inline-flex h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-[11px] font-black text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:text-violet-700 hover:shadow-md disabled:cursor-wait disabled:opacity-60 sm:mt-0 sm:h-11 sm:w-auto sm:text-xs"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                {refreshing ? "در حال بررسی..." : "بروزرسانی وضعیت"}
              </button>
            </div>
          </div>

          <div className="relative mt-4 grid grid-cols-2 gap-2 border-t border-slate-900/5 pt-4 text-[9px] font-bold leading-5 text-slate-500 sm:mt-6 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-2 sm:text-[11px]">
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-white/55 px-2 py-1.5 sm:bg-transparent sm:px-0 sm:py-0">
              <Clock3 className="h-3.5 w-3.5" />
              آخرین بررسی زیرساخت: {formatClock(data.checkedAt)}
            </span>
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-white/55 px-2 py-1.5 sm:bg-transparent sm:px-0 sm:py-0">
              <Gauge className="h-3.5 w-3.5" />
              زمان بررسی: {data.responseTimeMs}ms
            </span>
            <span className="rounded-lg bg-white/55 px-2 py-1.5 sm:bg-transparent sm:px-0 sm:py-0">بروزرسانی خودکار هر ۶۰ ثانیه</span>
            {lastSyncedAt ? <span className="rounded-lg bg-white/55 px-2 py-1.5 text-slate-400 sm:bg-transparent sm:px-0 sm:py-0">آخرین همگام‌سازی صفحه: {formatClock(lastSyncedAt)}</span> : null}
          </div>

          {refreshError ? (
            <div className="relative mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800" role="status">
              بروزرسانی جدید دریافت نشد؛ آخرین وضعیت معتبر همچنان نمایش داده می‌شود.
            </div>
          ) : null}
        </section>

        <section className="mt-6 sm:mt-8">
          <div className="mb-3 flex flex-col gap-3 px-1 sm:mb-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
            <div>
              <h2 className="text-[17px] font-black text-slate-950 sm:text-xl">وضعیت سیستم</h2>
              <p className="mt-1 text-[10.5px] font-bold leading-5 text-slate-500 sm:text-xs">وضعیت زنده و تاریخچه واقعی ۳۰ روز گذشته سرویس‌های اصلی رواج</p>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[9.5px] font-bold text-slate-500 sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:text-[10px]">
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-emerald-500" /> عملیاتی</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-amber-400" /> اختلال جزئی</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-rose-500" /> اختلال</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-slate-200" /> بدون داده</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:gap-5">
            {data.services.map((service) => <ServiceRow key={service.id} service={service} />)}
          </div>
        </section>

        <section className="mt-6 rounded-[20px] border border-slate-200/80 bg-white p-4 shadow-[0_12px_40px_rgba(15,23,42,.04)] sm:mt-8 sm:rounded-[24px] sm:p-6 sm:shadow-[0_14px_50px_rgba(15,23,42,.04)]">
          <div className="flex items-center gap-3">
            <div className={`grid h-10 w-10 place-items-center rounded-xl ${activeIssues.length ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600"}`}>
              {activeIssues.length ? <CircleAlert className="h-5 w-5" /> : <Check className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-[15px] font-black text-slate-950 sm:text-base">اختلال‌های فعال</h2>
              <p className="mt-0.5 text-[10px] font-bold leading-5 text-slate-500 sm:text-[11px]">آخرین وضعیت تاییدشده سرویس‌های رواج</p>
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
