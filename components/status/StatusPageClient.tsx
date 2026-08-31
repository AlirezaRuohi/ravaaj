"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  BellRing,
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
  PublicStatusService,
  PublicSystemStatus,
  PublicServiceStatus,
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

const statusMeta: Record<PublicServiceStatus, { label: string; dot: string; badge: string; bar: string }> = {
  operational: {
    label: "فعال",
    dot: "bg-emerald-500 shadow-[0_0_0_5px_rgba(16,185,129,.10)]",
    badge: "border-emerald-100 bg-emerald-50 text-emerald-700",
    bar: "bg-emerald-500",
  },
  degraded: {
    label: "اختلال جزئی",
    dot: "bg-amber-500 shadow-[0_0_0_5px_rgba(245,158,11,.10)]",
    badge: "border-amber-100 bg-amber-50 text-amber-700",
    bar: "bg-amber-500",
  },
  outage: {
    label: "اختلال",
    dot: "bg-rose-500 shadow-[0_0_0_5px_rgba(244,63,94,.10)]",
    badge: "border-rose-100 bg-rose-50 text-rose-700",
    bar: "bg-rose-500",
  },
  maintenance: {
    label: "غیرفعال",
    dot: "bg-slate-400 shadow-[0_0_0_5px_rgba(100,116,139,.09)]",
    badge: "border-slate-200 bg-slate-50 text-slate-600",
    bar: "bg-slate-400",
  },
};

function formatCheckedAt(value: string) {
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

function OverallIcon({ status }: { status: PublicSystemStatus["status"] }) {
  if (status === "operational") return <Check className="h-8 w-8" strokeWidth={2.7} />;
  if (status === "degraded") return <TriangleAlert className="h-8 w-8" />;
  return <WifiOff className="h-8 w-8" />;
}

function ServiceRow({ service }: { service: PublicStatusService }) {
  const meta = statusMeta[service.status];
  const Icon = serviceIcons[service.id] ?? Cloud;

  return (
    <article className="group relative overflow-hidden rounded-[22px] border border-slate-200/80 bg-white px-4 py-4 shadow-[0_12px_40px_rgba(15,23,42,.045)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_18px_54px_rgba(76,29,149,.08)] sm:px-5">
      <div className="flex items-start gap-3.5">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-violet-100 bg-violet-50/70 text-violet-700">
          <Icon className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-black text-slate-900 sm:text-base">{service.name}</h3>
              <p className="mt-1 text-[11px] font-bold leading-5 text-slate-500 sm:text-xs">{service.description}</p>
            </div>
            <span className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-black sm:text-[11px] ${meta.badge}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
              {meta.label}
            </span>
          </div>

          <div className="mt-3.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full w-full rounded-full ${meta.bar}`} />
          </div>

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

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const response = await fetch("/api/status");
      if (response.ok) {
        const next = (await response.json()) as PublicSystemStatus;
        setData(next);
      }
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    const timer = window.setInterval(() => {
      void refresh();
    }, 60_000);
    return () => window.clearInterval(timer);
    // refresh intentionally omitted to keep a single stable interval.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeIssues = useMemo(
    () => data.services.filter((service) => service.status === "outage" || service.status === "degraded"),
    [data.services],
  );

  const overallTone = data.status === "operational"
    ? "border-emerald-200 bg-[linear-gradient(135deg,#f0fdf4_0%,#ffffff_45%,#f5f3ff_100%)] text-emerald-700"
    : data.status === "degraded"
      ? "border-amber-200 bg-[linear-gradient(135deg,#fffbeb_0%,#ffffff_50%,#f5f3ff_100%)] text-amber-700"
      : "border-rose-200 bg-[linear-gradient(135deg,#fff1f2_0%,#ffffff_50%,#f5f3ff_100%)] text-rose-700";

  return (
    <main dir="rtl" className="min-h-[70vh] bg-[#fbfcff] px-4 pb-16 pt-24 text-right sm:px-6 lg:px-8 lg:pb-24 lg:pt-28">
      <div className="mx-auto w-full max-w-[1120px]">
        <section className={`relative overflow-hidden rounded-[32px] border px-5 py-7 shadow-[0_24px_80px_rgba(15,23,42,.07)] sm:px-8 sm:py-9 ${overallTone}`}>
          <div className="pointer-events-none absolute inset-0 opacity-60 [background-image:linear-gradient(rgba(124,58,237,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(124,58,237,.035)_1px,transparent_1px)] [background-size:34px_34px]" />
          <div className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full bg-violet-300/20 blur-3xl" />

          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-[20px] bg-white/90 shadow-[0_12px_34px_rgba(15,23,42,.08)]">
                <OverallIcon status={data.status} />
              </div>
              <div>
                <p className="text-[11px] font-black tracking-[.16em] text-slate-400">RAWAG STATUS</p>
                <h1 className="mt-1.5 text-2xl font-black tracking-[-.035em] text-slate-950 sm:text-3xl">{data.headline}</h1>
                <p className="mt-2 max-w-[680px] text-xs font-bold leading-6 text-slate-600 sm:text-sm">{data.summary}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-white/80 bg-white/85 px-4 text-xs font-black text-slate-700 shadow-[0_10px_30px_rgba(15,23,42,.07)] transition hover:-translate-y-0.5 hover:bg-white disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              بروزرسانی وضعیت
            </button>
          </div>

          <div className="relative mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-900/5 pt-4 text-[10px] font-bold text-slate-500 sm:text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5" />
              آخرین بررسی: {formatCheckedAt(data.checkedAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Gauge className="h-3.5 w-3.5" />
              تکمیل بررسی در {data.responseTimeMs}ms
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BellRing className="h-3.5 w-3.5" />
              بروزرسانی خودکار هر ۶۰ ثانیه
            </span>
          </div>
        </section>

        <section className="mt-7">
          <div className="mb-4 flex items-end justify-between gap-3 px-1">
            <div>
              <h2 className="text-lg font-black text-slate-950 sm:text-xl">وضعیت سرویس‌ها</h2>
              <p className="mt-1 text-[11px] font-bold text-slate-500 sm:text-xs">بررسی زنده سرویس‌های اصلی و وابستگی‌های عملیاتی رواج</p>
            </div>
            <Activity className="hidden h-5 w-5 text-violet-500 sm:block" />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {data.services.map((service) => <ServiceRow key={service.id} service={service} />)}
          </div>
        </section>

        <section className="mt-7 rounded-[26px] border border-slate-200/80 bg-white p-5 shadow-[0_14px_50px_rgba(15,23,42,.04)] sm:p-6">
          <div className="flex items-center gap-3">
            <div className={`grid h-10 w-10 place-items-center rounded-2xl ${activeIssues.length ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600"}`}>
              {activeIssues.length ? <CircleAlert className="h-5 w-5" /> : <Check className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-base font-black text-slate-950">اختلال‌های فعال</h2>
              <p className="mt-0.5 text-[11px] font-bold text-slate-500">این بخش فقط وضعیت اندازه‌گیری‌شده فعلی را نشان می‌دهد و تاریخچه ساختگی نمایش داده نمی‌شود.</p>
            </div>
          </div>

          {activeIssues.length ? (
            <div className="mt-5 space-y-2.5">
              {activeIssues.map((issue) => (
                <div key={issue.id} className="flex items-start gap-3 rounded-2xl border border-amber-100 bg-amber-50/60 px-4 py-3">
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="text-xs font-black text-slate-800">{issue.name}</p>
                    <p className="mt-1 text-[11px] font-bold leading-5 text-slate-600">{issue.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50/55 px-4 py-4 text-xs font-bold leading-6 text-emerald-800">
              در حال حاضر هیچ اختلال فعالی در سرویس‌های اصلی شناسایی نشده است.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
