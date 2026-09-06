"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Copy,
  Database,
  HardDrive,
  KeyRound,
  Mail,
  MessageSquareText,
  RefreshCw,
  Search,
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
const PAGE_SIZE = 10;

type AlertFilter = "all" | AdminAlertSeverity;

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
  service: "Live Probe",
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
  const className = "h-4 w-4";
  if (id === "database") return <Database className={className} />;
  if (id === "auth") return <KeyRound className={className} />;
  if (id === "otp") return <MessageSquareText className={className} />;
  if (id === "storage") return <HardDrive className={className} />;
  if (id === "payments") return <WalletCards className={className} />;
  if (id === "email") return <Mail className={className} />;
  if (id === "jobs") return <Activity className={className} />;
  return <Server className={className} />;
}

function serviceLabel(service: AdminStatusService | undefined, serviceId: string) {
  return service?.name ?? serviceId;
}

function buildAlertReport(alert: AdminOperationalAlert, service?: AdminStatusService) {
  const detailLines = Object.entries(alert.details)
    .filter(([, value]) => value !== null && value !== "")
    .map(([key, value]) => `${key}: ${String(value)}`);

  return [
    `[${severityCopy[alert.severity].label}] ${alert.title}`,
    `Service: ${serviceLabel(service, alert.serviceId)} (${alert.serviceId})`,
    `Service status: ${service?.status ?? "unknown"}`,
    `Source: ${alert.source}`,
    `Type: ${kindLabel[alert.kind]}`,
    `Occurred at: ${alert.occurredAt}`,
    `Count: ${alert.count}`,
    `Alert ID: ${alert.id}`,
    "",
    "Error:",
    alert.message,
    ...(detailLines.length ? ["", "Details:", ...detailLines] : []),
  ].join("\n");
}

async function writeClipboard(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!copied) throw new Error("copy_failed");
}

function QueueStat({ label, value, tone = "slate" }: { label: string; value: number; tone?: "slate" | "rose" | "amber" }) {
  return (
    <div className="min-w-[92px] border-l border-slate-100 px-4 last:border-l-0 first:pr-0 sm:min-w-[110px]">
      <p className="text-[10px] font-black text-slate-400">{label}</p>
      <p className={cn(
        "mt-1 text-xl font-black tabular-nums",
        tone === "rose" ? "text-rose-700" : tone === "amber" ? "text-amber-700" : "text-slate-900",
      )}>{new Intl.NumberFormat("fa-IR").format(value)}</p>
    </div>
  );
}

function CopyButton({
  copyKey,
  copiedKey,
  label,
  onCopy,
}: {
  copyKey: string;
  copiedKey: string | null;
  label: string;
  onCopy: () => void;
}) {
  const copied = copiedKey === copyKey;
  return (
    <button
      type="button"
      onClick={onCopy}
      className={cn(
        "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 text-[10px] font-black transition",
        copied
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900",
      )}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "کپی شد" : label}
    </button>
  );
}

function AlertQueueItem({
  alert,
  service,
  copiedKey,
  onCopy,
}: {
  alert: AdminOperationalAlert;
  service?: AdminStatusService;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => void;
}) {
  const severity = severityCopy[alert.severity];
  const serviceStatus = service ? statusCopy[service.status] : null;
  const entries = Object.entries(alert.details).filter(([, value]) => value !== null && value !== "");
  const urgent = alert.severity === "critical";
  const report = buildAlertReport(alert, service);

  return (
    <article className={cn(
      "overflow-hidden rounded-2xl border bg-white",
      urgent ? "border-rose-200" : alert.severity === "warning" ? "border-amber-200" : "border-slate-200",
    )}>
      <div className="flex items-stretch">
        <div className={cn("w-1 shrink-0", urgent ? "bg-rose-500" : alert.severity === "warning" ? "bg-amber-400" : "bg-blue-400")} />

        <div className="min-w-0 flex-1 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={severity.tone}>{severity.label}</Badge>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-slate-600">
                  <span className={cn(
                    "grid h-6 w-6 place-items-center rounded-lg",
                    urgent ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-600",
                  )}>
                    <ServiceIcon id={alert.serviceId} />
                  </span>
                  {serviceLabel(service, alert.serviceId)}
                </span>
                <span className="text-[10px] font-bold text-slate-400">{kindLabel[alert.kind]}</span>
                {alert.count > 1 ? <Badge tone={urgent ? "rose" : "amber"}>{alert.count} بار تکرار</Badge> : null}
              </div>

              <h3 className="mt-2 text-sm font-black leading-6 text-slate-950 sm:text-base">{alert.title}</h3>
              <p dir="auto" className="mt-1.5 whitespace-pre-wrap break-words text-xs font-bold leading-6 text-slate-600">{alert.message}</p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 lg:max-w-[270px] lg:justify-end">
              <CopyButton
                copyKey={`message:${alert.id}`}
                copiedKey={copiedKey}
                label="کپی خطا"
                onCopy={() => onCopy(`message:${alert.id}`, alert.message)}
              />
              <CopyButton
                copyKey={`report:${alert.id}`}
                copiedKey={copiedKey}
                label="کپی گزارش"
                onCopy={() => onCopy(`report:${alert.id}`, report)}
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-bold text-slate-400">
            <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />{formatDate(alert.occurredAt)}</span>
            <span>منبع: <span dir="ltr" className="text-slate-500">{alert.source}</span></span>
            {serviceStatus ? (
              <span className="inline-flex items-center gap-1.5">
                <span className={cn("h-1.5 w-1.5 rounded-full", serviceStatus.dot)} />
                وضعیت سرویس: {serviceStatus.label}
              </span>
            ) : null}
            {service?.latencyMs != null ? <span dir="ltr">Latency: {formatLatency(service.latencyMs)}</span> : null}
          </div>

          <details className="group mt-3 border-t border-slate-100 pt-3">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-[11px] font-black text-slate-500 marker:hidden hover:text-slate-800">
              <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
              جزئیات تشخیصی
              <span className="font-bold text-slate-400">· شناسه <span dir="ltr">{alert.id}</span></span>
            </summary>

            <div className="mt-3 rounded-xl bg-slate-950 p-3.5 text-left" dir="ltr">
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">diagnostic context</span>
                <CopyButton
                  copyKey={`report-detail:${alert.id}`}
                  copiedKey={copiedKey}
                  label="Copy"
                  onCopy={() => onCopy(`report-detail:${alert.id}`, report)}
                />
              </div>
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-6 text-slate-300">
                {entries.length
                  ? entries.map(([key, value]) => `${key}: ${String(value)}`).join("\n")
                  : "No additional diagnostic fields."}
              </pre>
            </div>
          </details>
        </div>
      </div>
    </article>
  );
}

export function AdminSystemStatusClient({ initialData }: { initialData: AdminSystemStatus }) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<AlertFilter>("all");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);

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

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filter, query]);

  const servicesById = useMemo(
    () => new Map(data.services.map((service) => [service.id, service])),
    [data.services],
  );

  const alerts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fa-IR");
    return data.alerts.filter((alert) => {
      if (filter !== "all" && alert.severity !== filter) return false;
      if (!normalizedQuery) return true;
      const service = servicesById.get(alert.serviceId);
      const haystack = [
        alert.title,
        alert.message,
        alert.source,
        alert.id,
        alert.serviceId,
        service?.name ?? "",
        ...Object.entries(alert.details).flatMap(([key, value]) => [key, String(value ?? "")]),
      ].join(" ").toLocaleLowerCase("fa-IR");
      return haystack.includes(normalizedQuery);
    });
  }, [data.alerts, filter, query, servicesById]);

  const counts = useMemo(() => ({
    all: data.alerts.length,
    critical: data.alerts.filter((alert) => alert.severity === "critical").length,
    warning: data.alerts.filter((alert) => alert.severity === "warning").length,
    info: data.alerts.filter((alert) => alert.severity === "info").length,
  }), [data.alerts]);

  const affectedServices = useMemo(
    () => new Set(data.alerts.map((alert) => alert.serviceId)).size,
    [data.alerts],
  );

  const visibleAlerts = alerts.slice(0, visibleCount);
  const hasProblems = data.alerts.length > 0 || data.metrics.outageServices > 0 || data.metrics.degradedServices > 0;
  const hasCriticalProblems = data.metrics.outageServices > 0 || data.metrics.criticalAlerts > 0;

  const copyValue = useCallback(async (key: string, value: string) => {
    try {
      await writeClipboard(value);
      setCopiedKey(key);
      setCopyError(null);
      window.setTimeout(() => setCopiedKey((current) => current === key ? null : current), 1800);
    } catch {
      setCopyError("کپی خودکار ناموفق بود. مرورگر اجازه دسترسی به Clipboard را نداد.");
    }
  }, []);

  const copyVisibleReport = useCallback(() => {
    const value = alerts.map((alert) => buildAlertReport(alert, servicesById.get(alert.serviceId))).join("\n\n------------------------------\n\n");
    void copyValue("visible-report", value || "No active alerts.");
  }, [alerts, copyValue, servicesById]);

  return (
    <div dir="rtl" className="space-y-5">
      <PageHeader
        title="وضعیت سرویس‌ها"
        description="مرکز اقدام عملیات؛ فقط خطاها و هشدارهایی که نیاز به بررسی دارند نمایش داده می‌شوند."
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

      {copyError ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{copyError}</span>
        </div>
      ) : null}

      <section className={cn(
        "overflow-hidden rounded-2xl border bg-white",
        hasCriticalProblems ? "border-rose-200" : hasProblems ? "border-amber-200" : "border-emerald-200",
      )}>
        <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className={cn(
              "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
              hasCriticalProblems ? "bg-rose-50 text-rose-600" : hasProblems ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600",
            )}>
              {hasCriticalProblems ? <XCircle className="h-5 w-5" /> : hasProblems ? <AlertTriangle className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-black text-slate-950">
                  {hasCriticalProblems ? "اقدام فوری لازم است" : hasProblems ? "موارد نیازمند بررسی وجود دارد" : "وضعیت عادی است"}
                </h2>
                <Badge tone={hasCriticalProblems ? "rose" : hasProblems ? "amber" : "emerald"}>
                  {hasCriticalProblems ? "بحرانی" : hasProblems ? "نیازمند توجه" : "سالم"}
                </Badge>
              </div>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                {hasProblems
                  ? `${new Intl.NumberFormat("fa-IR").format(data.alerts.length)} Alert روی ${new Intl.NumberFormat("fa-IR").format(affectedServices)} سرویس نیاز به بررسی دارد.`
                  : "هیچ خطای عملیاتی یا Alert فعالی در آخرین بررسی شناسایی نشد."}
              </p>
            </div>
          </div>

          <div className="flex overflow-x-auto rounded-xl border border-slate-100 bg-slate-50 py-2">
            <QueueStat label="بحرانی" value={counts.critical} tone={counts.critical ? "rose" : "slate"} />
            <QueueStat label="هشدار" value={counts.warning} tone={counts.warning ? "amber" : "slate"} />
            <QueueStat label="سرویس درگیر" value={affectedServices} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-[10px] font-bold text-slate-400 sm:px-5">
          <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />آخرین بررسی: {formatDate(data.checkedAt)}</span>
          <span dir="ltr">Probe: {formatLatency(data.responseTimeMs)}</span>
          <span>به‌روزرسانی خودکار هر ۳۰ ثانیه</span>
        </div>
      </section>

      {hasProblems ? (
        <section className="space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h2 className="text-sm font-black text-slate-950">خطاها و هشدارهای عملیاتی</h2>
                <p className="mt-1 text-[11px] font-bold text-slate-400">صف اقدام بر اساس شدت و زمان رخداد مرتب شده است.</p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label className="relative block sm:w-72">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="جستجو در خطا، سرویس یا شناسه…"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-9 pl-3 text-xs font-bold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                  />
                </label>

                <CopyButton
                  copyKey="visible-report"
                  copiedKey={copiedKey}
                  label="کپی نتایج"
                  onCopy={copyVisibleReport}
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
              {([
                ["all", "همه", counts.all],
                ["critical", "بحرانی", counts.critical],
                ["warning", "هشدار", counts.warning],
                ["info", "اطلاع", counts.info],
              ] as Array<[AlertFilter, string, number]>).map(([value, label, count]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  className={cn(
                    "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[10px] font-black transition",
                    filter === value ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                  )}
                >
                  {label}
                  <span className={cn("tabular-nums", filter === value ? "text-slate-300" : "text-slate-400")}>{new Intl.NumberFormat("fa-IR").format(count)}</span>
                </button>
              ))}
            </div>
          </div>

          {visibleAlerts.length ? (
            <div className="space-y-2.5">
              {visibleAlerts.map((alert) => (
                <AlertQueueItem
                  key={alert.id}
                  alert={alert}
                  service={servicesById.get(alert.serviceId)}
                  copiedKey={copiedKey}
                  onCopy={(key, value) => void copyValue(key, value)}
                />
              ))}
            </div>
          ) : (
            <Card className="p-8 text-center shadow-none">
              <Search className="mx-auto h-5 w-5 text-slate-300" />
              <p className="mt-2 text-xs font-black text-slate-700">موردی با این فیلتر پیدا نشد</p>
              <button type="button" onClick={() => { setFilter("all"); setQuery(""); }} className="mt-2 cursor-pointer text-[11px] font-black text-violet-700 hover:text-violet-800">پاک کردن فیلترها</button>
            </Card>
          )}

          {alerts.length > visibleAlerts.length ? (
            <div className="flex justify-center pt-1">
              <Button variant="secondary" size="sm" onClick={() => setVisibleCount((current) => current + PAGE_SIZE)}>
                نمایش {new Intl.NumberFormat("fa-IR").format(Math.min(PAGE_SIZE, alerts.length - visibleAlerts.length))} مورد بعدی
              </Button>
            </div>
          ) : null}

          {alerts.length > 0 ? (
            <p className="text-center text-[10px] font-bold text-slate-400">
              نمایش {new Intl.NumberFormat("fa-IR").format(visibleAlerts.length)} از {new Intl.NumberFormat("fa-IR").format(alerts.length)} مورد مطابق فیلتر فعلی
            </p>
          ) : null}
        </section>
      ) : (
        <Card className="border-emerald-100 p-8 text-center shadow-none sm:p-10">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-black text-slate-950">موردی برای رسیدگی وجود ندارد</p>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">سرویس‌های سالم عمداً نمایش داده نمی‌شوند. این صفحه فقط در زمان نیاز، صف اقدام ایجاد می‌کند.</p>
        </Card>
      )}
    </div>
  );
}
