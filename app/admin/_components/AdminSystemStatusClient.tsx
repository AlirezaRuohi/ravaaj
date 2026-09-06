"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Database,
  HardDrive,
  KeyRound,
  Mail,
  MessageSquareText,
  RefreshCw,
  Server,
  ShieldCheck,
  WalletCards,
  XCircle,
} from "lucide-react";
import { Badge, Button, Card, PageHeader, cn } from "./AdminPrimitives";
import type {
  AdminAlertSeverity,
  AdminOperationalAlert,
  AdminStatusService,
  AdminSystemStatus,
} from "@/lib/observability/admin-system-status";

const REFRESH_MS = 30_000;

const statusCopy = {
  operational: { label: "Operational", tone: "emerald" as const, dot: "bg-emerald-500" },
  degraded: { label: "Degraded", tone: "amber" as const, dot: "bg-amber-500" },
  outage: { label: "Outage", tone: "rose" as const, dot: "bg-rose-500" },
  maintenance: { label: "Maintenance", tone: "blue" as const, dot: "bg-blue-500" },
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

function SummaryStat({ label, value, tone = "slate" }: { label: string; value: string | number; tone?: "slate" | "amber" | "rose" }) {
  return (
    <div className={cn(
      "rounded-2xl border px-4 py-3",
      tone === "rose" ? "border-rose-100 bg-rose-50/70" : tone === "amber" ? "border-amber-100 bg-amber-50/70" : "border-slate-200 bg-slate-50/70",
    )}>
      <p className="text-[11px] font-black text-slate-400">{label}</p>
      <p className={cn(
        "mt-1 text-lg font-black",
        tone === "rose" ? "text-rose-700" : tone === "amber" ? "text-amber-700" : "text-slate-900",
      )}>{value}</p>
    </div>
  );
}

function AlertDetails({ alert }: { alert: AdminOperationalAlert }) {
  const severity = severityCopy[alert.severity];
  const entries = Object.entries(alert.details).filter(([, value]) => value !== null && value !== "");

  return (
    <details className="group rounded-2xl border border-slate-200 bg-white">
      <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3.5 marker:hidden">
        <div className={cn(
          "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl",
          alert.severity === "critical" ? "bg-rose-50 text-rose-600" : alert.severity === "warning" ? "bg-amber-50 text-amber-600" : "bg-blue-50 text-blue-600",
        )}>
          {alert.severity === "critical" ? <XCircle className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={severity.tone}>{severity.label}</Badge>
            <span className="text-[10px] font-black text-slate-400">{kindLabel[alert.kind]}</span>
            {alert.count > 1 ? <span className="text-[10px] font-black text-rose-600">{alert.count} بار تکرار</span> : null}
          </div>
          <p className="mt-1.5 text-xs font-black leading-6 text-slate-800">{alert.title}</p>
          <p className="mt-0.5 line-clamp-1 text-[11px] font-bold leading-5 text-slate-500">{alert.message}</p>
        </div>

        <ChevronDown className="mt-2 h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180" />
      </summary>

      <div className="border-t border-slate-100 px-4 pb-4 pt-3">
        <p className="whitespace-pre-wrap break-words text-xs font-bold leading-7 text-slate-600">{alert.message}</p>

        <div className="mt-3 flex flex-wrap gap-2 text-[10px] font-bold text-slate-500">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5">
            <Clock3 className="h-3.5 w-3.5" />{formatDate(alert.occurredAt)}
          </span>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1.5">منبع: {alert.source}</span>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1.5">شناسه: <span dir="ltr">{alert.id}</span></span>
        </div>

        {entries.length ? (
          <dl className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {entries.map(([key, value]) => (
              <div key={key} className="min-w-0 rounded-xl bg-slate-50 p-3">
                <dt className="text-[9px] font-black uppercase tracking-wide text-slate-400">{key}</dt>
                <dd dir="auto" className="mt-1 break-words text-[11px] font-bold leading-5 text-slate-700">{String(value)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </details>
  );
}

function ProblemServiceCard({ service, alerts }: { service: AdminStatusService; alerts: AdminOperationalAlert[] }) {
  const copy = statusCopy[service.status];
  const criticalCount = alerts.filter((alert) => alert.severity === "critical").length;
  const hasServiceOutage = service.status === "outage";

  return (
    <Card className={cn(
      "overflow-hidden border p-0 shadow-none",
      hasServiceOutage || criticalCount > 0 ? "border-rose-200" : "border-amber-200",
    )}>
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
            hasServiceOutage || criticalCount > 0 ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600",
          )}>
            <ServiceIcon id={service.id} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-black text-slate-950 sm:text-base">{service.name}</h3>
              <Badge tone={copy.tone}><span className={cn("h-1.5 w-1.5 rounded-full", copy.dot)} />{copy.label}</Badge>
              {alerts.length ? <Badge tone={criticalCount > 0 ? "rose" : "amber"}>{alerts.length} هشدار</Badge> : null}
            </div>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{service.description}</p>
          </div>

          <span dir="ltr" className="shrink-0 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px] font-black text-slate-500 ring-1 ring-slate-100">
            {formatLatency(service.latencyMs)}
          </span>
        </div>

        <div className={cn(
          "mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-bold leading-6",
          hasServiceOutage ? "border-rose-100 bg-rose-50/70 text-rose-900" : "border-amber-100 bg-amber-50/70 text-amber-900",
        )}>
          {service.detail}
        </div>

        {alerts.length ? (
          <div className="mt-3 space-y-2">
            {alerts.map((alert) => <AlertDetails key={alert.id} alert={alert} />)}
          </div>
        ) : null}
      </div>
    </Card>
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

  const problemServices = useMemo(
    () => data.services.filter((service) => service.status !== "operational" || (alertsByService.get(service.id)?.length ?? 0) > 0),
    [alertsByService, data.services],
  );

  const knownServiceIds = useMemo(() => new Set(data.services.map((service) => service.id)), [data.services]);
  const orphanAlerts = useMemo(() => data.alerts.filter((alert) => !knownServiceIds.has(alert.serviceId)), [data.alerts, knownServiceIds]);

  const hasProblems = problemServices.length > 0 || orphanAlerts.length > 0;
  const hasCriticalProblems = data.metrics.outageServices > 0 || data.metrics.criticalAlerts > 0;

  return (
    <div dir="rtl" className="space-y-5">
      <PageHeader
        title="وضعیت سرویس‌ها"
        description="نمای مدیریتی برای مشاهده اختلال‌ها و هشدارهایی که نیاز به رسیدگی دارند. سرویس‌های سالم از این صفحه حذف شده‌اند تا تمرکز روی موارد مهم بماند."
        badge="Operations"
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
        "rounded-3xl border bg-white p-5 shadow-[0_12px_34px_rgba(15,23,42,0.04)] sm:p-6",
        hasCriticalProblems ? "border-rose-200" : hasProblems ? "border-amber-200" : "border-emerald-200",
      )}>
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className={cn(
              "grid h-11 w-11 shrink-0 place-items-center rounded-2xl",
              hasCriticalProblems ? "bg-rose-50 text-rose-600" : hasProblems ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600",
            )}>
              {hasCriticalProblems ? <XCircle className="h-5 w-5" /> : hasProblems ? <AlertTriangle className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-black text-slate-950">
                  {hasCriticalProblems ? "اختلال جدی نیازمند اقدام است" : hasProblems ? "مواردی نیازمند بررسی هستند" : "همه سرویس‌ها در وضعیت عادی هستند"}
                </h2>
                <Badge tone={hasCriticalProblems ? "rose" : hasProblems ? "amber" : "emerald"}>
                  {hasCriticalProblems ? "بحرانی" : hasProblems ? "نیازمند توجه" : "سالم"}
                </Badge>
              </div>
              <p className="mt-1 max-w-2xl text-sm font-bold leading-7 text-slate-500">
                {hasProblems
                  ? "فقط سرویس‌ها و Alertهایی که نیاز به اقدام یا بررسی دارند در ادامه نمایش داده می‌شوند."
                  : "در آخرین بررسی هیچ اختلال، خطای عملیاتی یا Alert فعالی شناسایی نشده است."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:min-w-[520px]">
            <SummaryStat label="نیازمند رسیدگی" value={problemServices.length + orphanAlerts.length} tone={hasProblems ? "amber" : "slate"} />
            <SummaryStat label="بحرانی" value={data.metrics.criticalAlerts + data.metrics.outageServices} tone={hasCriticalProblems ? "rose" : "slate"} />
            <SummaryStat label="Alert فعال" value={data.metrics.activeAlerts} tone={data.metrics.activeAlerts > 0 ? "amber" : "slate"} />
            <SummaryStat label="کل سرویس‌ها" value={data.metrics.totalServices} />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-4 text-[11px] font-bold text-slate-400">
          <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />آخرین بررسی: {formatDate(data.checkedAt)}</span>
          <span dir="ltr">Probe: {formatLatency(data.responseTimeMs)}</span>
          <span>به‌روزرسانی خودکار هر ۳۰ ثانیه</span>
        </div>
      </section>

      {problemServices.length ? (
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-slate-950">موارد نیازمند رسیدگی</h2>
              <p className="mt-1 text-xs font-bold text-slate-400">سرویس‌های سالم در این لیست نمایش داده نمی‌شوند.</p>
            </div>
            <Badge tone={hasCriticalProblems ? "rose" : "amber"}>{problemServices.length} سرویس</Badge>
          </div>

          <div className="space-y-3">
            {problemServices.map((service) => (
              <ProblemServiceCard key={service.id} service={service} alerts={alertsByService.get(service.id) ?? []} />
            ))}
          </div>
        </section>
      ) : null}

      {orphanAlerts.length ? (
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-slate-950">خطاها و هشدارهای عملیاتی</h2>
              <p className="mt-1 text-xs font-bold text-slate-400">هشدارهایی که به سرویس مشخصی متصل نشده‌اند.</p>
            </div>
            <Badge tone={orphanAlerts.some((alert) => alert.severity === "critical") ? "rose" : "amber"}>{orphanAlerts.length} مورد</Badge>
          </div>
          <div className="space-y-2">
            {orphanAlerts.map((alert) => <AlertDetails key={alert.id} alert={alert} />)}
          </div>
        </section>
      ) : null}

      {!hasProblems ? (
        <Card className="border-emerald-100 p-8 text-center shadow-none sm:p-10">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-black text-slate-950">موردی برای رسیدگی وجود ندارد</p>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">این صفحه زمانی شلوغ می‌شود که واقعاً سرویس، Job، Cron یا Incident نیازمند توجه باشد.</p>
        </Card>
      ) : null}
    </div>
  );
}
