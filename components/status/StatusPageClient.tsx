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
  ScanSearch,
  ShieldCheck,
  Smartphone,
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

type OverallStatus = PublicSystemStatus["status"];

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
  operational: { label: "عملیاتی", dot: "bg-emerald-500", badge: "border-emerald-100 bg-emerald-50 text-emerald-700" },
  degraded: { label: "اختلال جزئی", dot: "bg-amber-500", badge: "border-amber-100 bg-amber-50 text-amber-700" },
  outage: { label: "اختلال", dot: "bg-rose-500", badge: "border-rose-100 bg-rose-50 text-rose-700" },
  maintenance: { label: "غیرفعال", dot: "bg-slate-400", badge: "border-slate-200 bg-slate-50 text-slate-600" },
};

const serviceTone: Record<PublicServiceStatus, { icon: string; accent: string }> = {
  operational: { icon: "border-emerald-100 bg-emerald-50/80 text-emerald-700", accent: "before:bg-emerald-400" },
  degraded: { icon: "border-amber-100 bg-amber-50/80 text-amber-700", accent: "before:bg-amber-400" },
  outage: { icon: "border-rose-100 bg-rose-50/80 text-rose-700", accent: "before:bg-rose-500" },
  maintenance: { icon: "border-slate-200 bg-slate-50 text-slate-600", accent: "before:bg-slate-400" },
};

const historyMeta: Record<PublicHistoryStatus, { label: string; className: string }> = {
  operational: { label: "عملیاتی", className: "bg-emerald-500/75 hover:bg-emerald-500" },
  degraded: { label: "اختلال جزئی", className: "bg-amber-400/90 hover:bg-amber-500" },
  outage: { label: "اختلال", className: "bg-rose-500/85 hover:bg-rose-600" },
  maintenance: { label: "غیرفعال", className: "bg-slate-400/80 hover:bg-slate-500" },
  unknown: { label: "ثبت نشده", className: "bg-slate-200/90 hover:bg-slate-300" },
};

const overallPresentation: Record<OverallStatus, { badge: string; badgeLabel: string; iconSurface: string; rail: string; trace: string }> = {
  operational: {
    badge: "border-emerald-200 bg-emerald-50/90 text-emerald-700",
    badgeLabel: "همه‌چیز عادی است",
    iconSurface: "border-emerald-100 bg-emerald-50/80 text-emerald-600",
    rail: "bg-emerald-500",
    trace: "text-emerald-500",
  },
  degraded: {
    badge: "border-amber-200 bg-amber-50/90 text-amber-800",
    badgeLabel: "چند سرویس نیاز به بررسی دارد",
    iconSurface: "border-amber-100 bg-amber-50/80 text-amber-600",
    rail: "bg-amber-500",
    trace: "text-amber-500",
  },
  major_outage: {
    badge: "border-rose-200 bg-rose-50/90 text-rose-700",
    badgeLabel: "اختلال در بعضی سرویس‌ها",
    iconSurface: "border-rose-100 bg-rose-50/80 text-rose-600",
    rail: "bg-rose-500",
    trace: "text-rose-500",
  },
};

function formatClock(value: string) {
  try {
    return new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(value));
  } catch {
    return "همین حالا";
  }
}

function formatHistoryAt(value: string) {
  try {
    return new Intl.DateTimeFormat("fa-IR", { weekday: "short", month: "short", day: "numeric" }).format(new Date(value));
  } catch {
    return "زمان نامشخص";
  }
}

function faNumber(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value);
}

function MonitoringEmblem() {
  return (
    <span
      aria-hidden="true"
      className="relative grid h-11 w-11 shrink-0 place-items-center rounded-[15px] bg-violet-600 text-white shadow-[0_10px_24px_rgba(109,40,217,.2)] before:absolute before:inset-1 before:rounded-[11px] before:border before:border-white/20 sm:h-12 sm:w-12 sm:rounded-[17px] sm:before:rounded-[13px]"
    >
      <ScanSearch className="relative h-[22px] w-[22px] sm:h-6 sm:w-6" strokeWidth={2} />
    </span>
  );
}

function HeartbeatSignal({ status }: { status: OverallStatus }) {
  const meta = overallPresentation[status];
  return (
    <div
      className={`relative grid shrink-0 place-items-center overflow-hidden border ${meta.iconSurface} h-12 w-[70px] rounded-2xl sm:h-14 sm:w-20`}
      aria-hidden="true"
    >
      <span className={`absolute h-3 w-3 rounded-full opacity-20 motion-safe:animate-ping ${meta.rail}`} />
      <svg viewBox="0 0 72 28" className={`relative z-10 w-[78%] ${meta.trace}`} fill="none">
        <path d="M2 14h13l4-8 7 16 7-18 7 14 5-7 5 3h20" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.2" />
        <path
          d="M2 14h13l4-8 7 16 7-18 7 14 5-7 5 3h20"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="18 54"
          className="motion-reduce:hidden"
        >
          <animate attributeName="stroke-dashoffset" from="72" to="-72" dur="1.9s" repeatCount="indefinite" />
        </path>
      </svg>
    </div>
  );
}

function StatusHistory({ service }: { service: PublicStatusService }) {
  const columns = Math.max(service.history.length, 1);
  const recordedDays = service.history.filter((point) => point.status !== "unknown").length;

  return (
    <div className="mt-4 rounded-[14px] border border-slate-100 bg-slate-50/75 p-2.5 sm:mt-5 sm:rounded-2xl sm:p-3">
      <div
        dir="ltr"
        className="grid h-7 w-full gap-px overflow-visible sm:h-9 sm:gap-[3px]"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        aria-label={`سابقه وضعیت ${service.name}`}
      >
        {service.history.map((point) => {
          const meta = historyMeta[point.status];
          return (
            <span
              key={`${service.id}-${point.at}`}
              className={`relative block h-full min-w-0 cursor-default rounded-[3px] ring-1 ring-black/[0.02] transition-all duration-200 ease-out motion-safe:md:hover:z-10 motion-safe:md:hover:-translate-y-0.5 motion-safe:md:hover:scale-x-[1.12] motion-safe:md:hover:scale-y-[1.15] motion-safe:md:hover:shadow-[0_8px_18px_rgba(15,23,42,.14)] ${meta.className}`}
              title={`${formatHistoryAt(point.at)} — ${meta.label}`}
              aria-label={`${formatHistoryAt(point.at)}: ${meta.label}`}
            />
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 text-[9px] font-bold text-slate-400 sm:text-[10.5px]">
        <span>{recordedDays ? `${faNumber(recordedDays)} روز ثبت شده` : "هنوز سابقه‌ای ثبت نشده"}</span>
        <span>۳۰ روز اخیر</span>
      </div>
    </div>
  );
}

function ServiceRow({ service }: { service: PublicStatusService }) {
  const meta = statusMeta[service.status];
  const tone = serviceTone[service.status];
  const Icon = serviceIcons[service.id] ?? Cloud;

  return (
    <article className={`group relative min-w-0 overflow-hidden rounded-[20px] border border-slate-200/80 bg-white p-4 shadow-[0_10px_35px_rgba(15,23,42,.04)] transition-all duration-300 before:absolute before:inset-y-5 before:right-0 before:w-[3px] before:rounded-l-full before:opacity-70 hover:-translate-y-0.5 hover:border-violet-200/70 hover:shadow-[0_20px_55px_rgba(76,29,149,.075)] sm:rounded-[24px] sm:p-5 ${tone.accent}`}>
      <div className="flex min-w-0 items-start gap-3 sm:gap-3.5">
        <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border shadow-[0_7px_18px_rgba(15,23,42,.04)] transition-transform duration-300 group-hover:scale-105 sm:h-12 sm:w-12 sm:rounded-2xl ${tone.icon}`}>
          <Icon className="block h-[19px] w-[19px] sm:h-[21px] sm:w-[21px]" strokeWidth={2.1} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <h3 className="text-[14px] font-black leading-6 tracking-[-.01em] text-slate-950 sm:text-base">{service.name}</h3>
              <p className="mt-0.5 text-[10.5px] font-bold leading-5 text-slate-500 sm:mt-1 sm:text-xs">{service.description}</p>
            </div>
            <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[9px] font-black shadow-[0_3px_10px_rgba(15,23,42,.025)] sm:gap-2 sm:px-2.5 sm:text-[10.5px] ${meta.badge}`}>
              <span className={`h-1.5 w-1.5 rounded-full shadow-[0_0_0_3px_rgba(255,255,255,.7)] ${meta.dot}`} />
              {meta.label}
            </span>
          </div>
        </div>
      </div>

      <StatusHistory service={service} />

      <div className="mt-3 flex min-w-0 items-center justify-between gap-3 border-t border-slate-100 pt-3 text-[10px] font-bold leading-5 text-slate-500 sm:text-[11px]">
        <span className="min-w-0 flex-1">{service.detail}</span>
        {typeof service.latencyMs === "number" ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-50 px-2 py-1 text-slate-400 ring-1 ring-slate-100">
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
      const response = await fetch("/api/status");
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
    const initialTimer = window.setTimeout(() => void refresh(), 1_000);
    const timer = window.setInterval(() => void refresh(), 5 * 60_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
    // The edge response and server Data Cache absorb repeated checks for five minutes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeIssues = useMemo(
    () => data.services.filter((service) => service.status === "outage" || service.status === "degraded"),
    [data.services],
  );
  const operationalCount = useMemo(
    () => data.services.filter((service) => service.status === "operational").length,
    [data.services],
  );
  const recordedDays = useMemo(
    () => Math.max(0, ...data.services.map((service) => service.history.filter((point) => point.status !== "unknown").length)),
    [data.services],
  );

  const presentation = overallPresentation[data.status];
  const hasIntentionallyDisabledService = data.services.some((service) => service.status === "maintenance");
  const friendlyCopy = data.status === "operational"
    ? hasIntentionallyDisabledService
      ? { headline: "سرویس‌های فعال بدون اختلال‌اند", summary: "سرویس‌های فعال رواج در دسترس‌اند؛ برخی قابلیت‌ها طبق تنظیمات فعلی عمداً غیرفعال هستند." }
      : { headline: "همه سرویس‌های پیکربندی‌شده در دسترس‌اند", summary: "در حال حاضر مشکلی در سرویس‌های فعال رواج دیده نمی‌شود." }
    : data.status === "degraded"
      ? { headline: "چند سرویس نیاز به بررسی دارد", summary: "ممکن است بعضی بخش‌ها کند یا ناپایدار باشند. وضعیت در حال بررسی است." }
      : { headline: "در بخشی از رواج اختلال داریم", summary: "بعضی قابلیت‌ها ممکن است موقتاً در دسترس نباشند. در حال رفع مشکل هستیم." };
  const heroTone = data.status === "operational"
    ? "border-emerald-200/80 bg-[linear-gradient(135deg,#effdf5_0%,#ffffff_48%,#faf8ff_100%)]"
    : data.status === "degraded"
      ? "border-amber-200/80 bg-[linear-gradient(135deg,#fff9e8_0%,#ffffff_48%,#faf8ff_100%)]"
      : "border-rose-200/80 bg-[linear-gradient(135deg,#fff1f3_0%,#ffffff_48%,#faf8ff_100%)]";

  return (
    <main dir="rtl" className="relative min-h-[70vh] overflow-hidden bg-[#fafbff] px-3 pb-12 pt-20 text-right sm:px-6 sm:pb-16 sm:pt-24 lg:px-8 lg:pb-24 lg:pt-28">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[460px] bg-[radial-gradient(circle_at_78%_8%,rgba(124,58,237,.09),transparent_34%),radial-gradient(circle_at_12%_24%,rgba(16,185,129,.06),transparent_28%)]" />
      <div className="relative mx-auto w-full max-w-[1560px]">
        <section className={`relative overflow-hidden rounded-[24px] border px-4 py-5 shadow-[0_24px_70px_-28px_rgba(15,23,42,.18)] sm:rounded-[32px] sm:px-8 sm:py-8 ${heroTone}`}>
          <div className="pointer-events-none absolute -left-16 -top-24 h-64 w-64 rounded-full bg-violet-300/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 right-[18%] h-56 w-56 rounded-full bg-emerald-300/10 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(110deg,rgba(255,255,255,.52),transparent_35%,rgba(255,255,255,.25))]" />

          <div className="relative">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
              <div className="flex items-center gap-3">
                <MonitoringEmblem />
                <div>
                  <p className="text-[10px] font-black text-slate-400 sm:text-[11px]">وضعیت سرویس‌ها</p>
                  <p className="mt-0.5 text-[12px] font-black text-slate-800 sm:text-[13px]">پایش خودکار رواج</p>
                </div>
              </div>
              <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-[10px] font-black shadow-[0_7px_20px_rgba(15,23,42,.04)] backdrop-blur-sm sm:text-[11px] ${presentation.badge}`}>
                <span className="relative flex h-2.5 w-2.5 items-center justify-center">
                  <span className={`absolute h-full w-full rounded-full opacity-25 motion-safe:animate-ping ${presentation.rail}`} />
                  <span className={`relative h-2 w-2 rounded-full ${presentation.rail}`} />
                </span>
                {presentation.badgeLabel}
              </span>
            </div>

            <div className="sm:flex sm:items-start sm:justify-between sm:gap-7">
              <div className="min-w-0 sm:flex sm:items-start sm:gap-5">
                <div className="hidden sm:block"><HeartbeatSignal status={data.status} /></div>
                <div className="min-w-0">
                  <h1 className="text-[23px] font-black leading-[1.55] tracking-[-.03em] text-slate-950 sm:text-[31px] sm:leading-normal sm:tracking-[-.04em]">{friendlyCopy.headline}</h1>
                  <p className="mt-2 max-w-[760px] text-[11px] font-bold leading-6 text-slate-600 sm:text-sm sm:leading-7">{friendlyCopy.summary}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void refresh()}
                disabled={refreshing}
                className="mt-4 inline-flex h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/90 bg-white/90 px-4 text-[11px] font-black text-slate-700 shadow-[0_8px_24px_rgba(15,23,42,.06)] backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:text-violet-700 hover:shadow-[0_12px_30px_rgba(76,29,149,.10)] disabled:cursor-wait disabled:opacity-60 sm:mt-0 sm:h-11 sm:w-auto sm:rounded-[14px] sm:text-xs"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                {refreshing ? "در حال بررسی..." : "بررسی دوباره"}
              </button>
            </div>

            <div className="mt-5 grid grid-cols-4 gap-2 sm:mt-7 sm:max-w-[760px] sm:gap-3">
              {[
                { label: "کل سرویس‌ها", value: data.services.length, valueClass: "text-slate-900" },
                { label: "عملیاتی", value: operationalCount, valueClass: "text-emerald-600" },
                { label: "اختلال فعال", value: activeIssues.length, valueClass: activeIssues.length ? "text-amber-600" : "text-slate-900" },
                { label: "روز ثبت‌شده", value: recordedDays, valueClass: "text-violet-700" },
              ].map((item) => (
                <div key={item.label} className="min-w-0 rounded-[14px] border border-white/80 bg-white/55 px-2.5 py-2.5 shadow-[0_8px_24px_rgba(15,23,42,.035)] backdrop-blur-sm sm:rounded-2xl sm:px-4 sm:py-3">
                  <p className="truncate text-[8.5px] font-black text-slate-400 sm:text-[10px]">{item.label}</p>
                  <p className={`mt-1 text-lg font-black leading-none sm:text-xl ${item.valueClass}`}>{faNumber(item.value)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative mt-5 grid grid-cols-2 gap-2 border-t border-slate-900/5 pt-4 text-[9px] font-bold leading-5 text-slate-500 sm:mt-7 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-2 sm:text-[11px]">
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-white/55 px-2 py-1.5 sm:bg-transparent sm:px-0 sm:py-0"><Clock3 className="h-3.5 w-3.5" /> آخرین بررسی: {formatClock(data.checkedAt)}</span>
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-white/55 px-2 py-1.5 sm:bg-transparent sm:px-0 sm:py-0"><Gauge className="h-3.5 w-3.5" /> زمان پاسخ: {data.responseTimeMs}ms</span>
            <span className="rounded-lg bg-white/55 px-2 py-1.5 sm:bg-transparent sm:px-0 sm:py-0">بررسی خودکار هر ۵ دقیقه</span>
            {lastSyncedAt ? <span className="rounded-lg bg-white/55 px-2 py-1.5 text-slate-400 sm:bg-transparent sm:px-0 sm:py-0">بروزرسانی صفحه: {formatClock(lastSyncedAt)}</span> : null}
          </div>

          {refreshError ? (
            <div className="relative mt-4 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-[11px] font-bold text-amber-800 shadow-sm" role="status">
              وضعیت تازه دریافت نشد؛ آخرین اطلاعات معتبر را نمایش می‌دهیم.
            </div>
          ) : null}
        </section>

        <section className="mt-7 sm:mt-10">
          <div className="mb-4 flex flex-col gap-3 px-1 sm:mb-5 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="relative mt-0.5 h-9 w-1.5 shrink-0 rounded-full bg-violet-200/80">
                <span className="absolute inset-x-0 bottom-0 h-2/3 rounded-full bg-violet-600 motion-safe:animate-pulse" />
                <span className="absolute -inset-1 rounded-full bg-violet-500/10 motion-safe:animate-ping" />
              </span>
              <div>
                <h2 className="text-[17px] font-black tracking-[-.02em] text-slate-950 sm:text-xl">وضعیت سیستم</h2>
                <p className="mt-1 text-[10.5px] font-bold leading-5 text-slate-500 sm:text-xs">وضعیت امروز و سابقه ۳۰ روز اخیر</p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/70 bg-white/85 px-3 py-2.5 shadow-[0_8px_24px_rgba(15,23,42,.03)]">
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[9.5px] font-bold text-slate-500 sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:text-[10px]">
                <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-emerald-500" /> عملیاتی</span>
                <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-amber-400" /> اختلال جزئی</span>
                <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-rose-500" /> اختلال</span>
                <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-slate-200" /> ثبت نشده</span>
              </div>
              <p className="mt-2 border-t border-slate-100 pt-2 text-[9px] font-bold text-slate-400 sm:text-[10px]">
                تاریخچه از زمان فعال‌شدن پایش تکمیل می‌شود؛ روزهای قبل از آن خاکستری می‌مانند.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 md:gap-4 xl:gap-5">
            {data.services.map((service) => <ServiceRow key={service.id} service={service} />)}
          </div>
        </section>

        <section className="mt-7 overflow-hidden rounded-[22px] border border-slate-200/80 bg-white shadow-[0_16px_50px_rgba(15,23,42,.045)] sm:mt-9 sm:rounded-[26px]">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6 sm:py-5">
            <div className="flex items-center gap-3">
              <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-[13px] border sm:h-11 sm:w-11 sm:rounded-[15px] ${activeIssues.length ? "border-amber-100 bg-amber-50 text-amber-600" : "border-emerald-100 bg-emerald-50 text-emerald-600"}`}>
                {activeIssues.length ? <Activity className="h-5 w-5 motion-safe:animate-pulse" /> : <Check className="h-5 w-5 translate-y-px" />}
              </div>
              <div>
                <h2 className="text-[15px] font-black text-slate-950 sm:text-base">اختلال‌های فعال</h2>
                <p className="mt-0.5 text-[10px] font-bold leading-5 text-slate-500 sm:text-[11px]">مواردی که همین حالا نیاز به توجه دارند</p>
              </div>
            </div>
            <span className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-[10px] font-black ${activeIssues.length ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{faNumber(activeIssues.length)}</span>
          </div>

          {activeIssues.length ? (
            <div className="space-y-2.5 p-4 sm:p-6">
              {activeIssues.map((issue) => (
                <div key={issue.id} className="flex items-start gap-3 rounded-[14px] border border-amber-100 bg-amber-50/55 px-4 py-3.5">
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="text-xs font-black text-slate-800">{issue.name}</p>
                    <p className="mt-1 text-[11px] font-bold leading-5 text-slate-600">{issue.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 sm:p-6">
              <div className="rounded-[14px] border border-emerald-100 bg-emerald-50/55 px-4 py-4 text-xs font-bold leading-6 text-emerald-800">
                در حال حاضر اختلال فعالی گزارش نشده است.
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
