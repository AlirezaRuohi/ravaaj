"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock3,
  Database,
  HardDrive,
  KeyRound,
  Mail,
  MessageSquareText,
  RefreshCw,
  Server,
  WalletCards,
  XCircle,
} from "lucide-react";
import { Badge, Button, Card, MetricCard, PageHeader, cn } from "./AdminPrimitives";
import type {
  AdminAlertSeverity,
  AdminOperationalAlert,
  AdminStatusService,
  AdminSystemStatus,
} from "@/lib/observability/admin-system-status";

const REFRESH_MS = 30_000;

const statusCopy = {
  operational: { label: "Operational", tone: "emerald" as const, dot: "bg-emerald-500", border: "border-emerald-100" },
  degraded: { label: "Degraded", tone: "amber" as const, dot: "bg-amber-500", border: "border-amber-100" },
  outage: { label: "Outage", tone: "rose" as const, dot: "bg-rose-500", border: "border-rose-100" },
  maintenance: { label: "Maintenance", tone: "blue" as const, dot: "bg-blue-500", border: "border-blue-100" },
};

const severityCopy: Record<AdminAlertSeverity, { label: string; tone: "rose" | "amber" | "blue" }> = {
  critical: { label: "بحرانی", tone: "rose" },
  warning: { label: "هشدار", tone: "amber" },
  info: { label: "اطلاع", tone: "blue" },
};

const kindLabel: Record<AdminOperationalAlert["kind"], string> = {
  incident: "Incident",
  background_job: "Background Job",
  cron: "Cron",
  media: "Media",
  service: "Service",
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function formatLatency(value: number | null) {
  if (value == null) return "—";
  return `${new Intl.NumberFormat("fa-IR").format(value)} ms`;
}

function ServiceIcon({ id }: { id: string }) {
  const className = "h-5 w-5";
  if (id === "database") return <Database className={className} />;
  if (id === "auth") return <KeyRound className={className} />;
  if (id === "otp") return <MessageSquareText className={className} />;
  if (id === "storage") return <HardDrive className={className} />;
  if (id === "payments") return <WalletCards className={className} />;
  if (id === "email") return <Mail className={className} />;
  if (id === "jobs") return <Activity className={className} />;
  return <Server className={className} />;
}

function HistoryStrip({ service }: { service: AdminStatusService }) {
  return (
    <div className="mt-4">
      <div className="mb-2 flex items-center justify-between gap-2 text-[10px] font-black text-slate-400">
        <span>تاریخچه ۳۰ روزه</span>
        <span>امروز</span>
      </div>
      <div className="grid grid-cols-[repeat(30,minmax(3px,1fr))] gap-1" aria-label={`تاریخچه وضعیت ${service.name}`}>
        {service.history.map((point) => {
          const color = point.status === "operational"
            ? "bg-emerald-400"
            : point.status === "degraded"
              ? "bg-amber-400"
              : point.status === "outage"
                ? "bg-rose-500"
                : point.status === "maintenance"
                  ? "bg-blue-400"
                  : "bg-slate-200";
          return <span key={point.at} title={`${formatDate(point.at)} · ${point.status}`} className={cn("h-5 rounded-md", color)} />;
        })}
      </div>
    </div>
  );
}

function ServiceCard({ service, alerts }: { service: AdminStatusService; alerts: AdminOperationalAlert[] }) {
  const copy = statusCopy[service.status];
  return (
    <Card className={cn("overflow-hidden border p-0", copy.border)}>
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-slate-950 text-white shadow-[0_10px_24px_rgba(15,23,42,0.12)]">
            <ServiceIcon id={service.id} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-black text-slate-950">{service.name}</h2>
              <Badge tone={copy.tone}><span className={cn("h-1.5 w-1.5 rounded-full", copy.dot)} />{copy.label}</Badge>
              {service.alertCount > 0 ? <Badge tone={service.criticalAlertCount > 0 ? "rose" : "amber"}>{service.alertCount} هشدار</Badge> : null}
            </div>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{service.description}</p>
          </div>
          <div dir="ltr" className="shrink-0 rounded-xl bg-slate-50 px-2.5 py-1.5 text-[11px] font-black text-slate-500 ring-1 ring-slate-100">
            {formatLatency(service.latencyMs)}
          </div>
        </div>

        <div className={cn(
          "mt-4 rounded-2xl border px-3.5 py-3 text-xs font-bold leading-6",
          service.status === "operational" ? "border-emerald-100 bg-emerald-50/60 text-emerald-900" :
            service.status === "outage" ? "border-rose-100 bg-rose-50/70 text-rose-900" :
              "border-amber-100 bg-amber-50/70 text-amber-900",
        )}>
          {service.detail}
        </div>

        {alerts.length ? (
          <div className="mt-4 space-y-2">
            {alerts.slice(0, 3).map((alert) => (
              <div key={alert.id} className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={severityCopy[alert.severity].tone}>{severityCopy[alert.severity].label}</Badge>
                  <span className="text-[11px] font-black text-slate-400">{alert.source}</span>
                </div>
                <p className="mt-2 text-xs font-black leading-6 text-slate-800">{alert.title}</p>
                <p className="mt-1 line-clamp-2 text-[11px] font-bold leading-6 text-slate-500">{alert.message}</p>
              </div>
            ))}
          </div>
        ) : null}

        <HistoryStrip service={service} />
      </div>
    </Card>
  );
}

function AlertCard({ alert }: { alert: AdminOperationalAlert }) {
  const severity = severityCopy[alert.severity];
  const iconClass = alert.severity === "critical" ? "bg-rose-50 text-rose-600" : alert.severity === "warning" ? "bg-amber-50 text-amber-600" : "bg-blue-50 text-blue-600";
  const entries = Object.entries(alert.details).filter(([, value]) => value !== null && value !== "");

  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.035)] sm:p-5">
      <div className="flex items-start gap-3">
        <div className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", iconClass)}>
          {alert.severity === "critical" ? <XCircle className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={severity.tone}>{severity.label}</Badge>
            <Badge>{kindLabel[alert.kind]}</Badge>
            <span className="text-[11px] font-black text-slate-400">{alert.source}</span>
          </div>
          <h3 className="mt-2 text-sm font-black leading-7 text-slate-950 sm:text-base">{alert.title}</h3>
          <p className="mt-1 whitespace-pre-wrap break-words text-xs font-bold leading-7 text-slate-600">{alert.message}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-bold text-slate-500">
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1.5"><Clock3 className="h-3.5 w-3.5" />{formatDate(alert.occurredAt)}</span>
        <span className="rounded-xl bg-slate-100 px-2.5 py-1.5">شناسه: <span dir="ltr">{alert.id}</span></span>
        {alert.count > 1 ? <span className="rounded-xl bg-rose-50 px-2.5 py-1.5 text-rose-700">{alert.count} بار تکرار</span> : null}
      </div>

      {entries.length ? (
        <dl className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {entries.map(([key, value]) => (
            <div key={key} className="min-w-0 rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
              <dt className="text-[10px] font-black uppercase tracking-wide text-slate-400">{key}</dt>
              <dd dir="auto" className="mt-1 break-words text-[11px] font-bold leading-6 text-slate-700">{String(value)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </article>
  );
}

export function AdminSystemStatusClient({ initialData }: { initialData: AdminSystemStatus }) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const response = await fetch("/api/admin/system-status", { cache: "no-store", credentials: "same-origin" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.data) throw new Error(payload?.error ?? "دریافت وضعیت سرویس‌ها ناموفق بود.");
      setData(payload.data as AdminSystemStatus);
      setError(null);
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : "دریافت وضعیت سرویس‌ها ناموفق بود.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => void refresh(true), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const alertsByService = useMemo(() => {
    const map = new Map<string, AdminOperationalAlert[]>();
    for (const alert of data.alerts) {
      const current = map.get(alert.serviceId) ?? [];
      current.push(alert);
      map.set(alert.serviceId, current);
    }
    return map;
  }, [data.alerts]);

  const overallTone = data.metrics.outageServices > 0 || data.metrics.criticalAlerts > 0
    ? "rose"
    : data.metrics.degradedServices > 0 || data.metrics.activeAlerts > 0
      ? "amber"
      : "emerald";

  return (
    <div dir="rtl" className="space-y-5">
      <PageHeader
        title="وضعیت سرویس‌ها"
        description="مانیتورینگ داخلی سرویس‌های اصلی، وابستگی‌های زیرساختی، Jobها، Cronها و رخدادهای عملیاتی. این اطلاعات فقط برای نقش‌های مجاز پنل مدیریت قابل مشاهده است."
        badge="Live Operations"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/incidents" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-700 transition hover:bg-slate-50">
              <BellRing className="h-4 w-4" /> رخدادها
            </Link>
            <Button variant="secondary" onClick={() => void refresh(false)} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
              {loading ? "در حال بررسی…" : "بررسی مجدد"}
            </Button>
          </div>
        }
      />

      {error ? (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <section className={cn(
        "overflow-hidden rounded-[28px] border bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.05)] sm:p-6",
        overallTone === "rose" ? "border-rose-200" : overallTone === "amber" ? "border-amber-200" : "border-emerald-200",
      )}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className={cn(
              "grid h-12 w-12 shrink-0 place-items-center rounded-2xl",
              overallTone === "rose" ? "bg-rose-50 text-rose-600" : overallTone === "amber" ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600",
            )}>
              {overallTone === "emerald" ? <CheckCircle2 className="h-6 w-6" /> : <Activity className="h-6 w-6" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-lg font-black text-slate-950">{data.headline}</p>
                <Badge tone={overallTone}>{overallTone === "emerald" ? "سالم" : overallTone === "amber" ? "نیازمند توجه" : "اختلال جدی"}</Badge>
              </div>
              <p className="mt-1 max-w-3xl text-sm font-bold leading-7 text-slate-500">{data.summary}</p>
            </div>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-2 text-xs font-bold text-slate-500 sm:flex sm:flex-wrap">
            <span className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-100">آخرین بررسی: {formatDate(data.checkedAt)}</span>
            <span dir="ltr" className="rounded-xl bg-slate-50 px-3 py-2 text-center ring-1 ring-slate-100">Probe: {formatLatency(data.responseTimeMs)}</span>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="سرویس‌های سالم" value={data.metrics.operationalServices} description={`از ${data.metrics.totalServices} سرویس`} tone="emerald" icon={<CheckCircle2 className="h-5 w-5" />} />
        <MetricCard title="اختلال / نگهداری" value={data.metrics.degradedServices} description="سرویس‌های نیازمند توجه" tone="amber" icon={<AlertTriangle className="h-5 w-5" />} />
        <MetricCard title="Outage" value={data.metrics.outageServices} description="سرویس‌های از دسترس خارج" tone="rose" icon={<XCircle className="h-5 w-5" />} />
        <MetricCard title="Alert فعال" value={data.metrics.activeAlerts} description={`${data.metrics.criticalAlerts} هشدار بحرانی`} tone={data.metrics.criticalAlerts > 0 ? "rose" : data.metrics.activeAlerts > 0 ? "amber" : "slate"} icon={<BellRing className="h-5 w-5" />} />
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-950">سرویس‌ها و وابستگی‌ها</h2>
            <p className="mt-1 text-xs font-bold text-slate-400">وضعیت لحظه‌ای هر سرویس همراه با latency، تاریخچه و هشدارهای مرتبط</p>
          </div>
          <Badge>به‌روزرسانی خودکار هر ۳۰ ثانیه</Badge>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {data.services.map((service) => (
            <ServiceCard key={service.id} service={service} alerts={alertsByService.get(service.id) ?? []} />
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-950">خطاها و هشدارهای عملیاتی</h2>
            <p className="mt-1 text-xs font-bold text-slate-400">Incidentهای باز، Jobهای شکست‌خورده یا گیرکرده، Cronهای ناموفق و خطاهای پردازش رسانه</p>
          </div>
          <Badge tone={data.metrics.criticalAlerts > 0 ? "rose" : data.alerts.length > 0 ? "amber" : "emerald"}>{data.alerts.length} مورد</Badge>
        </div>

        {data.alerts.length ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {data.alerts.map((alert) => <AlertCard key={alert.id} alert={alert} />)}
          </div>
        ) : (
          <Card className="p-8 text-center sm:p-10">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-7 w-7" /></div>
            <p className="mt-4 text-base font-black text-slate-950">هشدار فعالی ثبت نشده است</p>
            <p className="mt-2 text-sm font-bold text-slate-500">در حال حاضر Incident باز یا خطای عملیاتی اخیر برای نمایش وجود ندارد.</p>
          </Card>
        )}
      </section>
    </div>
  );
}
