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
  ClipboardCopy,
  Clock3,
  Copy,
  Database,
  Download,
  FileJson2,
  FileText,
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

type ViewMode = "all" | "problems";
type GroupId = "core" | "access" | "operations" | "finance";

type ServiceGroupDefinition = {
  id: GroupId;
  label: string;
  description: string;
  serviceIds: string[];
};

const SERVICE_GROUPS: ServiceGroupDefinition[] = [
  {
    id: "core",
    label: "زیرساخت اصلی",
    description: "وب، API، پایگاه داده و فضای نگهداری فایل",
    serviceIds: ["web", "database", "storage"],
  },
  {
    id: "access",
    label: "دسترسی و ارتباطات",
    description: "ورود، نشست، OTP، پیامک، ایمیل و اعلان‌ها",
    serviceIds: ["auth", "otp", "email"],
  },
  {
    id: "operations",
    label: "پردازش و عملیات",
    description: "Jobها، Queueها، Cronها و پردازش‌های غیرهمزمان",
    serviceIds: ["jobs"],
  },
  {
    id: "finance",
    label: "مالی و پرداخت",
    description: "درگاه‌ها، پرداخت، کیف پول، Refund و Settlement",
    serviceIds: ["payments"],
  },
];

const statusCopy = {
  operational: { label: "سالم", tone: "emerald" as const, dot: "bg-emerald-500" },
  degraded: { label: "اختلال", tone: "amber" as const, dot: "bg-amber-500" },
  outage: { label: "قطعی", tone: "rose" as const, dot: "bg-rose-500" },
  maintenance: { label: "نگهداری", tone: "blue" as const, dot: "bg-blue-500" },
};

const severityCopy: Record<AdminAlertSeverity, { label: string; tone: "rose" | "amber" | "blue" }> = {
  critical: { label: "بحرانی", tone: "rose" },
  warning: { label: "هشدار", tone: "amber" },
  info: { label: "اطلاع", tone: "blue" },
};

const kindLabel: Record<AdminOperationalAlert["kind"], string> = {
  incident: "رخداد",
  background_job: "پردازش پس‌زمینه",
  cron: "زمان‌بندی",
  media: "رسانه",
  service: "بررسی سلامت",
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

function safeFileStamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "status";
  return date.toISOString().replace(/[:.]/g, "-");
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

function GroupIcon({ id }: { id: GroupId }) {
  const className = "h-5 w-5";
  if (id === "core") return <Database className={className} />;
  if (id === "access") return <ShieldCheck className={className} />;
  if (id === "operations") return <Activity className={className} />;
  return <WalletCards className={className} />;
}

function isProblemService(service: AdminStatusService) {
  return service.status !== "operational" || service.alertCount > 0;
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

function buildServiceReport(service: AdminStatusService, alerts: AdminOperationalAlert[]) {
  const status = statusCopy[service.status];
  return [
    `## ${service.name}`,
    `ID: ${service.id}`,
    `Status: ${status.label} (${service.status})`,
    `Latency: ${formatLatency(service.latencyMs)}`,
    `Description: ${service.description}`,
    `Probe detail: ${service.detail}`,
    `Active alerts: ${alerts.length}`,
    ...(alerts.length
      ? ["", "Alerts:", ...alerts.map((alert, index) => `\n[${index + 1}] ${buildAlertReport(alert, service)}`)]
      : []),
  ].join("\n");
}

function buildGroupReport(group: ServiceGroupDefinition, services: AdminStatusService[], alerts: AdminOperationalAlert[]) {
  const alertMap = new Map<string, AdminOperationalAlert[]>();
  for (const alert of alerts) {
    const current = alertMap.get(alert.serviceId) ?? [];
    current.push(alert);
    alertMap.set(alert.serviceId, current);
  }

  return [
    `# ${group.label}`,
    group.description,
    "",
    ...services.map((service) => buildServiceReport(service, alertMap.get(service.id) ?? [])),
  ].join("\n\n----------------------------------------\n\n");
}

function buildSystemReport(data: AdminSystemStatus) {
  const alertsByService = new Map<string, AdminOperationalAlert[]>();
  for (const alert of data.alerts) {
    const current = alertsByService.get(alert.serviceId) ?? [];
    current.push(alert);
    alertsByService.set(alert.serviceId, current);
  }

  return [
    "# Ravaj Admin System Status",
    `Checked at: ${data.checkedAt}`,
    `Overall status: ${data.status}`,
    `Probe response time: ${formatLatency(data.responseTimeMs)}`,
    `Services: ${data.metrics.totalServices}`,
    `Active alerts: ${data.metrics.activeAlerts}`,
    `Critical alerts: ${data.metrics.criticalAlerts}`,
    "",
    ...data.services.map((service) => buildServiceReport(service, alertsByService.get(service.id) ?? [])),
  ].join("\n\n========================================\n\n");
}

function buildAllErrorsReport(data: AdminSystemStatus) {
  const servicesById = new Map(data.services.map((service) => [service.id, service]));
  if (!data.alerts.length) return "No active operational alerts.";
  return data.alerts
    .map((alert) => buildAlertReport(alert, servicesById.get(alert.serviceId)))
    .join("\n\n----------------------------------------\n\n");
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

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function CopyButton({
  copyKey,
  copiedKey,
  label,
  onCopy,
  compact = false,
}: {
  copyKey: string;
  copiedKey: string | null;
  label: string;
  onCopy: () => void;
  compact?: boolean;
}) {
  const copied = copiedKey === copyKey;
  return (
    <button
      type="button"
      onClick={onCopy}
      className={cn(
        "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border font-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2",
        compact ? "px-3 text-xs" : "px-4 text-sm",
        copied
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900",
      )}
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? "کپی شد" : label}
    </button>
  );
}

function ExportMenu({
  onTxt,
  onJson,
  label = "خروجی",
}: {
  onTxt: () => void;
  onJson: () => void;
  label?: string;
}) {
  return (
    <details className="group/export relative">
      <summary className="inline-flex h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-600 transition marker:hidden hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2">
        <Download className="h-4 w-4" />
        {label}
        <ChevronDown className="h-4 w-4 transition group-open/export:rotate-180" />
      </summary>
      <div className="absolute left-0 top-[calc(100%+6px)] z-30 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10">
        <button
          type="button"
          onClick={(event) => {
            onTxt();
            event.currentTarget.closest("details")?.removeAttribute("open");
          }}
          className="flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-right text-xs font-black text-slate-700 hover:bg-slate-50"
        >
          <FileText className="h-4 w-4 text-slate-400" />
          فایل TXT
        </button>
        <button
          type="button"
          onClick={(event) => {
            onJson();
            event.currentTarget.closest("details")?.removeAttribute("open");
          }}
          className="flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-right text-xs font-black text-slate-700 hover:bg-slate-50"
        >
          <FileJson2 className="h-4 w-4 text-slate-400" />
          فایل JSON
        </button>
      </div>
    </details>
  );
}

function AlertItem({
  alert,
  service,
  copiedKey,
  onCopy,
}: {
  alert: AdminOperationalAlert;
  service: AdminStatusService;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => void;
}) {
  const severity = severityCopy[alert.severity];
  const entries = Object.entries(alert.details).filter(([, value]) => value !== null && value !== "");
  const report = buildAlertReport(alert, service);

  return (
    <article className={cn(
      "rounded-2xl border p-3.5 sm:p-4",
      alert.severity === "critical"
        ? "border-rose-200 bg-rose-50/40"
        : alert.severity === "warning"
          ? "border-amber-200 bg-amber-50/35"
          : "border-blue-100 bg-blue-50/30",
    )}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={severity.tone}>{severity.label}</Badge>
            <span className="text-xs font-bold text-slate-400">{kindLabel[alert.kind]}</span>
            {alert.count > 1 ? <Badge tone={alert.severity === "critical" ? "rose" : "amber"}>{alert.count} بار تکرار</Badge> : null}
          </div>
          <h4 className="mt-2 text-sm font-black leading-6 text-slate-950">{alert.title}</h4>
          <p dir="auto" className="mt-1 whitespace-pre-wrap break-words text-xs font-bold leading-6 text-slate-600">{alert.message}</p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <CopyButton
            compact
            copyKey={`message:${alert.id}`}
            copiedKey={copiedKey}
            label="کپی خطا"
            onCopy={() => onCopy(`message:${alert.id}`, alert.message)}
          />
          <CopyButton
            compact
            copyKey={`report:${alert.id}`}
            copiedKey={copiedKey}
            label="کپی گزارش"
            onCopy={() => onCopy(`report:${alert.id}`, report)}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-bold text-slate-400">
        <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />{formatDate(alert.occurredAt)}</span>
        <span>منبع: <span dir="ltr" className="text-slate-500">{alert.source}</span></span>
        <span>شناسه: <span dir="ltr" className="text-slate-500">{alert.id}</span></span>
      </div>

      {entries.length ? (
        <details className="group mt-3 border-t border-slate-200/70 pt-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs font-black text-slate-500 marker:hidden hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2">
            <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
            جزئیات تشخیصی
          </summary>
          <div dir="ltr" className="mt-2 overflow-hidden rounded-xl bg-slate-950 p-3.5 text-left">
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-[12px] leading-6 text-slate-200">
              {entries.map(([key, value]) => `${key}: ${String(value)}`).join("\n")}
            </pre>
          </div>
        </details>
      ) : null}
    </article>
  );
}

function ServicePanel({
  service,
  alerts,
  open,
  onToggle,
  copiedKey,
  onCopy,
  checkedAt,
}: {
  service: AdminStatusService;
  alerts: AdminOperationalAlert[];
  open: boolean;
  onToggle: () => void;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => void;
  checkedAt: string;
}) {
  const status = statusCopy[service.status];
  const serviceReport = buildServiceReport(service, alerts);
  const problem = isProblemService(service);
  const critical = service.status === "outage" || service.criticalAlertCount > 0;
  const panelId = `service-panel-${service.id}`;

  return (
    <section className={cn(
      "overflow-hidden rounded-2xl border",
      critical ? "border-rose-200" : problem ? "border-amber-200" : "border-slate-200",
    )}>
      <div className="flex items-stretch bg-white">
        <div className={cn("w-1 shrink-0", critical ? "bg-rose-500" : problem ? "bg-amber-400" : "bg-emerald-500")} />
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex min-h-[72px] min-w-0 flex-1 cursor-pointer items-center gap-3 px-3.5 py-3 text-right transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 sm:px-4"
        >
          <span className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
            critical ? "bg-rose-50 text-rose-600" : problem ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600",
          )}>
            <ServiceIcon id={service.id} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-black text-slate-950">{service.name}</span>
              <Badge tone={status.tone}>{status.label}</Badge>
              {alerts.length ? <Badge tone={critical ? "rose" : "amber"}>{alerts.length} هشدار</Badge> : null}
            </span>
            <span className="mt-1 block truncate text-xs font-bold text-slate-400">{service.description}</span>
          </span>
          <span className="hidden shrink-0 text-left sm:block" dir="ltr">
            <span className="block text-xs font-black text-slate-700">{formatLatency(service.latencyMs)}</span>
            <span className="mt-1 block text-[11px] font-bold text-slate-400">تأخیر</span>
          </span>
          <ChevronDown className={cn("h-5 w-5 shrink-0 text-slate-400 transition", open && "rotate-180")} />
        </button>
      </div>

      {open ? (
        <div id={panelId} className="border-t border-slate-100 bg-slate-50/60 p-3.5 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black text-slate-500">آخرین بررسی سلامت</p>
              <p dir="auto" className="mt-1 text-xs font-bold leading-6 text-slate-700">{service.detail}</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-slate-400">
                <span>تأخیر: <span dir="ltr" className="text-slate-600">{formatLatency(service.latencyMs)}</span></span>
                <span>آخرین بررسی: {formatDate(checkedAt)}</span>
              </div>
            </div>
            <CopyButton
              compact
              copyKey={`service:${service.id}`}
              copiedKey={copiedKey}
              label="کپی این سرویس"
              onCopy={() => onCopy(`service:${service.id}`, serviceReport)}
            />
          </div>

          {alerts.length ? (
            <div className="mt-4 border-t border-slate-200 pt-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-black text-slate-900">هشدارهای فعال</h3>
                  <Badge tone={critical ? "rose" : "amber"}>{alerts.length}</Badge>
                </div>
                <CopyButton
                  compact
                  copyKey={`service-alerts:${service.id}`}
                  copiedKey={copiedKey}
                  label="کپی خطاهای سرویس"
                  onCopy={() => onCopy(`service-alerts:${service.id}`, alerts.map((alert) => buildAlertReport(alert, service)).join("\n\n---\n\n"))}
                />
              </div>

              <div className="space-y-2.5">
                {alerts.map((alert) => (
                  <AlertItem key={alert.id} alert={alert} service={service} copiedKey={copiedKey} onCopy={onCopy} />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function GroupAccordion({
  group,
  services,
  alerts,
  open,
  openServices,
  onToggleGroup,
  onToggleService,
  copiedKey,
  onCopy,
  onExport,
  checkedAt,
}: {
  group: ServiceGroupDefinition;
  services: AdminStatusService[];
  alerts: AdminOperationalAlert[];
  open: boolean;
  openServices: Set<string>;
  onToggleGroup: () => void;
  onToggleService: (serviceId: string) => void;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => void;
  onExport: (format: "txt" | "json", group: ServiceGroupDefinition, services: AdminStatusService[], alerts: AdminOperationalAlert[]) => void;
  checkedAt: string;
}) {
  const critical = services.some((service) => service.status === "outage" || service.criticalAlertCount > 0)
    || alerts.some((alert) => alert.severity === "critical");
  const warning = services.some((service) => service.status === "degraded" || service.status === "maintenance")
    || alerts.some((alert) => alert.severity === "warning");
  const problemServices = services.filter((service) => isProblemService(service)).length;
  const healthyServices = services.length - problemServices;
  const groupReport = buildGroupReport(group, services, alerts);
  const panelId = `system-group-${group.id}`;

  return (
    <Card className={cn(
      "relative overflow-visible rounded-2xl border bg-white shadow-none",
      critical ? "border-rose-200" : warning ? "border-amber-200" : "border-slate-200",
    )}>
      <div className={cn("flex items-stretch rounded-2xl bg-white", open && "rounded-b-none")}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggleGroup}
          className={cn(
            "flex min-h-[84px] min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-3 text-right transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 sm:px-5",
            open ? "rounded-tr-2xl" : "rounded-r-2xl",
          )}
        >
          <span className={cn(
            "grid h-11 w-11 shrink-0 place-items-center rounded-xl",
            critical ? "bg-rose-50 text-rose-600" : warning ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600",
          )}>
            <GroupIcon id={group.id} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-black text-slate-950 sm:text-base">{group.label}</span>
              {critical ? <Badge tone="rose">بحرانی</Badge> : warning ? <Badge tone="amber">اختلال</Badge> : <Badge tone="emerald">سالم</Badge>}
            </span>
            <span className="mt-1 block text-xs font-bold leading-5 text-slate-400">{group.description}</span>
            <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold text-slate-500">
              <span>{services.length} منبع</span>
              <span>{healthyServices} سالم</span>
              {problemServices ? <span className="text-amber-700">{problemServices} دارای اختلال</span> : null}
              {alerts.length ? <span className={critical ? "text-rose-700" : "text-amber-700"}>{alerts.length} هشدار</span> : null}
            </span>
          </span>
          <ChevronDown className={cn("h-5 w-5 shrink-0 text-slate-400 transition", open && "rotate-180")} />
        </button>

        <div className={cn(
          "flex shrink-0 items-center gap-2 border-r border-slate-100 px-2 sm:px-3",
          open ? "rounded-tl-2xl" : "rounded-l-2xl",
        )}>
          <ExportMenu
            label="خروجی"
            onTxt={() => onExport("txt", group, services, alerts)}
            onJson={() => onExport("json", group, services, alerts)}
          />
          <button
            type="button"
            onClick={() => onCopy(`group:${group.id}`, groupReport)}
            aria-label={`کپی گزارش بخش ${group.label}`}
            title={`کپی گزارش بخش ${group.label}`}
            className={cn(
              "grid h-11 w-11 cursor-pointer place-items-center rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2",
              copiedKey === `group:${group.id}`
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900",
            )}
          >
            {copiedKey === `group:${group.id}` ? <Check className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open ? (
        <div id={panelId} className="rounded-b-2xl border-t border-slate-100 bg-slate-50/50 p-3 sm:p-4">
          <div className="space-y-2.5">
            {services.map((service) => (
              <ServicePanel
                key={service.id}
                service={service}
                alerts={alerts.filter((alert) => alert.serviceId === service.id)}
                open={openServices.has(service.id)}
                onToggle={() => onToggleService(service.id)}
                copiedKey={copiedKey}
                onCopy={onCopy}
                checkedAt={checkedAt}
              />
            ))}
          </div>
        </div>
      ) : null}
    </Card>
  );
}

export function AdminSystemStatusClient({ initialData }: { initialData: AdminSystemStatus }) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<ViewMode>("all");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Set<GroupId>>(() => {
    const problemServiceIds = new Set(initialData.services.filter(isProblemService).map((service) => service.id));
    const problemGroups = SERVICE_GROUPS.filter((group) => group.serviceIds.some((serviceId) => problemServiceIds.has(serviceId))).map((group) => group.id);
    return new Set(problemGroups.length ? problemGroups : ["core"]);
  });
  const [openServices, setOpenServices] = useState<Set<string>>(new Set());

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
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh(true);
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const servicesById = useMemo(() => new Map(data.services.map((service) => [service.id, service])), [data.services]);

  const alertsByService = useMemo(() => {
    const map = new Map<string, AdminOperationalAlert[]>();
    for (const alert of data.alerts) {
      const current = map.get(alert.serviceId) ?? [];
      current.push(alert);
      map.set(alert.serviceId, current);
    }
    return map;
  }, [data.alerts]);

  const grouped = useMemo(() => SERVICE_GROUPS.map((group) => {
    const allServices = group.serviceIds
      .map((serviceId) => servicesById.get(serviceId))
      .filter((service): service is AdminStatusService => Boolean(service));
    const services = mode === "problems" ? allServices.filter(isProblemService) : allServices;
    const serviceIds = new Set(services.map((service) => service.id));
    const alerts = data.alerts.filter((alert) => serviceIds.has(alert.serviceId));
    return { group, services, alerts };
  }).filter((entry) => entry.services.length > 0), [data.alerts, mode, servicesById]);

  const affectedServices = useMemo(() => data.services.filter(isProblemService).length, [data.services]);
  const healthyServices = data.services.length - affectedServices;
  const hasProblems = affectedServices > 0 || data.alerts.length > 0;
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

  const switchMode = useCallback((nextMode: ViewMode) => {
    setMode(nextMode);
    if (nextMode === "problems") {
      const problemServiceIds = new Set(data.services.filter(isProblemService).map((service) => service.id));
      setOpenGroups(new Set(SERVICE_GROUPS.filter((group) => group.serviceIds.some((id) => problemServiceIds.has(id))).map((group) => group.id)));
    }
  }, [data.services]);

  const toggleGroup = useCallback((groupId: GroupId) => {
    setOpenGroups((current) => {
      const next = new Set(current);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }, []);

  const toggleService = useCallback((serviceId: string) => {
    setOpenServices((current) => {
      const next = new Set(current);
      if (next.has(serviceId)) next.delete(serviceId);
      else next.add(serviceId);
      return next;
    });
  }, []);

  const exportGroup = useCallback((format: "txt" | "json", group: ServiceGroupDefinition, services: AdminStatusService[], alerts: AdminOperationalAlert[]) => {
    const stamp = safeFileStamp(data.checkedAt);
    if (format === "txt") {
      downloadFile(`ravaj-status-${group.id}-${stamp}.txt`, buildGroupReport(group, services, alerts), "text/plain;charset=utf-8");
      return;
    }
    downloadFile(
      `ravaj-status-${group.id}-${stamp}.json`,
      JSON.stringify({ checkedAt: data.checkedAt, group, services, alerts }, null, 2),
      "application/json;charset=utf-8",
    );
  }, [data.checkedAt]);

  const exportAll = useCallback((format: "txt" | "json") => {
    const stamp = safeFileStamp(data.checkedAt);
    if (format === "txt") {
      downloadFile(`ravaj-system-status-${stamp}.txt`, buildSystemReport(data), "text/plain;charset=utf-8");
      return;
    }
    downloadFile(`ravaj-system-status-${stamp}.json`, JSON.stringify(data, null, 2), "application/json;charset=utf-8");
  }, [data]);

  return (
    <div dir="rtl" className="space-y-5">
      <PageHeader
        title="وضعیت سرویس‌ها"
        description="پایش زنده وضعیت سرویس‌ها و زیرساخت"
        badge="پایش زنده"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/incidents" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2">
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

      <Card className="overflow-visible rounded-2xl p-0 shadow-none">
        <div className="flex flex-col gap-4 p-4 sm:p-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className={cn(
              "grid h-11 w-11 shrink-0 place-items-center rounded-xl",
              hasCriticalProblems ? "bg-rose-50 text-rose-600" : hasProblems ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-600",
            )}>
              {hasCriticalProblems ? <XCircle className="h-5 w-5" /> : hasProblems ? <AlertTriangle className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-black text-slate-950">
                  {hasCriticalProblems ? "اختلال بحرانی شناسایی شد" : hasProblems ? "اختلال یا هشدار فعال شناسایی شد" : "وضعیت سیستم پایدار است"}
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-black text-emerald-700 ring-1 ring-inset ring-emerald-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
                  زنده · ۳۰ ثانیه
                </span>
              </div>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                {healthyServices} منبع سالم · {affectedServices} منبع دارای اختلال · {data.alerts.length} هشدار فعال
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CopyButton
              compact
              copyKey="all-errors"
              copiedKey={copiedKey}
              label="کپی همه خطاها"
              onCopy={() => void copyValue("all-errors", buildAllErrorsReport(data))}
            />
            <CopyButton
              compact
              copyKey="system-report"
              copiedKey={copiedKey}
              label="کپی گزارش کامل"
              onCopy={() => void copyValue("system-report", buildSystemReport(data))}
            />
            <ExportMenu onTxt={() => exportAll("txt")} onJson={() => exportAll("json")} label="خروجی کامل" />
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="inline-flex w-full rounded-xl border border-slate-200 bg-white p-1 sm:w-auto" role="group" aria-label="نحوه نمایش منابع">
            <button
              type="button"
              aria-pressed={mode === "all"}
              onClick={() => switchMode("all")}
              className={cn(
                "min-h-11 flex-1 cursor-pointer rounded-lg px-4 text-xs font-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:flex-none",
                mode === "all" ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
              )}
            >
              همه منابع · {data.metrics.totalServices}
            </button>
            <button
              type="button"
              aria-pressed={mode === "problems"}
              onClick={() => switchMode("problems")}
              className={cn(
                "min-h-11 flex-1 cursor-pointer rounded-lg px-4 text-xs font-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:flex-none",
                mode === "problems" ? "bg-rose-600 text-white shadow-sm" : "text-slate-600 hover:bg-rose-50 hover:text-rose-700",
              )}
            >
              موارد دارای اختلال · {affectedServices}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-slate-400">
            <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />آخرین بررسی: {formatDate(data.checkedAt)}</span>
            <span>زمان پاسخ بررسی: <span dir="ltr">{formatLatency(data.responseTimeMs)}</span></span>
          </div>
        </div>
      </Card>

      {data.maintenanceSchedule && (
        <Card className="space-y-3 p-4 shadow-none">
          <h2 className="text-sm font-black text-slate-950">اجرای روزانه</h2>
          {data.maintenanceSchedule.missed && (
            <p role="status" className="text-sm font-bold text-rose-700">اجرای موفق در موعد ثبت نشده است.</p>
          )}
          <dl className="grid gap-3 text-xs sm:grid-cols-3">
            <div><dt className="text-slate-500">آخرین اجرای موفق</dt><dd className="mt-1 font-bold">{data.maintenanceSchedule.lastSuccessAt ? formatDate(data.maintenanceSchedule.lastSuccessAt) : "ثبت نشده"}</dd></div>
            <div><dt className="text-slate-500">آخرین تلاش</dt><dd className="mt-1 font-bold">{data.maintenanceSchedule.lastAttemptAt ? formatDate(data.maintenanceSchedule.lastAttemptAt) : "ثبت نشده"}</dd></div>
            <div><dt className="text-slate-500">موعد اجرای بعدی</dt><dd className="mt-1 font-bold">{formatDate(data.maintenanceSchedule.nextRunAt)}</dd></div>
          </dl>
        </Card>
      )}

      {grouped.length ? (
        <section className="space-y-3" aria-label="منابع سیستم به تفکیک دسته">
          {grouped.map(({ group, services, alerts }) => (
            <GroupAccordion
              key={group.id}
              group={group}
              services={services}
              alerts={alerts}
              open={openGroups.has(group.id)}
              openServices={openServices}
              onToggleGroup={() => toggleGroup(group.id)}
              onToggleService={toggleService}
              copiedKey={copiedKey}
              onCopy={(key, value) => void copyValue(key, value)}
              onExport={exportGroup}
              checkedAt={data.checkedAt}
            />
          ))}
        </section>
      ) : (
        <Card className="border-emerald-100 p-8 text-center shadow-none sm:p-10">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-black text-slate-950">اختلال فعالی شناسایی نشد</p>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">همه منابع پایش‌شده در وضعیت عادی هستند.</p>
          <button
            type="button"
            onClick={() => switchMode("all")}
            className="mt-4 min-h-11 cursor-pointer rounded-xl bg-slate-900 px-4 text-xs font-black text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
          >
            نمایش همه منابع
          </button>
        </Card>
      )}
    </div>
  );
}
