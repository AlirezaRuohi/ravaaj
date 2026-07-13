"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Eye,
  FileText,
  History,
  Layers3,
  Lock,
  MessageSquareText,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  entityDisplayName,
  formatMoney,
  getRisk,
  getStatus,
  mapStatusToFa,
  nextStatusFor,
  type AdminOperation,
  type AnyRecord,
} from "../_lib/admin-config";
import type { EntityKind } from "../_data/ravaj-template-db";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[1.35rem] border border-slate-200/80 bg-white shadow-[0_14px_40px_rgba(15,23,42,0.045)]", className)}>
      {children}
    </section>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "success" | "warning" | "info" | "danger" | "ghost"; size?: "sm" | "md" | "lg" }) {
  const variants = {
    primary: "bg-violet-700 text-white hover:bg-violet-800 shadow-lg shadow-violet-100",
    secondary: "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 shadow-sm",
    success: "bg-emerald-600 text-white hover:bg-emerald-700 shadow-lg shadow-emerald-100",
    warning: "bg-amber-500 text-white hover:bg-amber-600 shadow-lg shadow-amber-100",
    info: "bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-100",
    danger: "bg-rose-600 text-white hover:bg-rose-700 shadow-lg shadow-rose-100",
    ghost: "bg-transparent text-slate-600 hover:bg-slate-100",
  };
  const sizes = { sm: "h-8 rounded-xl px-3 text-xs", md: "h-10 rounded-2xl px-4 text-sm", lg: "h-11 rounded-2xl px-5 text-sm" };
  return (
    <button {...props} className={cn("inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap font-black transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-50", variants[variant], sizes[size], className)}>
      {children}
    </button>
  );
}

export function Badge({ children, tone = "slate", className = "" }: { children: ReactNode; tone?: "slate" | "violet" | "emerald" | "amber" | "rose" | "blue"; className?: string }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700 ring-slate-200",
    violet: "bg-violet-50 text-violet-700 ring-violet-100",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    rose: "bg-rose-50 text-rose-700 ring-rose-100",
    blue: "bg-blue-50 text-blue-700 ring-blue-100",
  };
  return <span className={cn("inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-black ring-1", tones[tone], className)}>{children}</span>;
}

export function StatusBadge({ status }: { status?: string }) {
  const s = status ?? "active";
  const danger = ["rejected", "removed", "blocked", "critical", "failed", "suspicious", "dispute", "paused", "hidden"];
  const warn = ["pending", "pending_review", "pending_finance_review", "needs_edit", "in_review", "requested", "processing", "flagged", "assigned", "open", "escalated"];
  const ok = ["active", "approved", "published", "verified", "success", "completed", "paid", "resolved", "sent"];
  const tone = danger.some((x) => s.includes(x)) ? "rose" : warn.some((x) => s.includes(x)) ? "amber" : ok.some((x) => s.includes(x)) ? "emerald" : "slate";
  return <Badge tone={tone}>{mapStatusToFa(s)}</Badge>;
}

export function RiskBadge({ risk }: { risk?: string }) {
  const r = risk ?? "low";
  const tone = r === "critical" || r === "high" ? "rose" : r === "medium" ? "amber" : "emerald";
  return <Badge tone={tone}>ریسک {mapStatusToFa(r)}</Badge>;
}

export function PageHeader({ title, description, badge, action, parent }: { title: string; description?: string; badge?: string; action?: ReactNode; parent?: { href: string; label: string } }) {
  return (
    <div className="mb-5 overflow-hidden rounded-[1.6rem] border border-violet-100 bg-white shadow-[0_20px_60px_rgba(91,33,182,0.07)]">
      <div className="h-1.5 bg-gradient-to-l from-violet-700 via-fuchsia-500 to-amber-300" />
      <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-black text-slate-400">
            <Link href="/admin" className="cursor-pointer text-violet-700 transition hover:text-violet-900">پنل ادمین</Link>
            <span>/</span>
            {parent ? (
              <>
                <Link href={parent.href} className="cursor-pointer text-violet-700 transition hover:text-violet-900">{parent.label}</Link>
                <span>/</span>
              </>
            ) : null}
            <span>{title}</span>
            {badge ? <Badge tone="violet">{badge}</Badge> : null}
          </div>
          <h1 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl">{title}</h1>
          {description ? <p className="mt-2 max-w-4xl text-sm font-bold leading-7 text-slate-500">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </div>
  );
}

export function MetricCard({ title, value, description, tone = "violet", icon }: { title: string; value: ReactNode; description?: string; tone?: "violet" | "emerald" | "amber" | "rose" | "slate"; icon?: ReactNode }) {
  const accents = {
    violet: "bg-violet-50 text-violet-700 ring-violet-100",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    rose: "bg-rose-50 text-rose-700 ring-rose-100",
    slate: "bg-slate-50 text-slate-700 ring-slate-100",
  };
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-black text-slate-500">{title}</p>
          <div className="mt-2 min-h-8 text-2xl font-black text-slate-950">{value}</div>
        </div>
        <div className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl ring-1", accents[tone])}>{icon ?? <Layers3 className="h-5 w-5" />}</div>
      </div>
      {description ? <p className="mt-2 line-clamp-2 text-xs font-bold leading-6 text-slate-500">{description}</p> : null}
    </Card>
  );
}

type FilterSelectOption = { value: string; label: string; hint?: string };

export function FilterSelect({ label, value, onChange, options, className = "" }: { label: string; value: string; onChange: (value: string) => void; options: FilterSelectOption[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent | TouchEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn("admin-filter-select-field relative", open && "admin-filter-select-field-open", className)}>
      <span>{label}</span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={cn("admin-filter-trigger", open && "admin-filter-trigger-open")}
      >
        <span className="min-w-0 flex-1 truncate text-right">{selected?.label ?? "انتخاب کنید"}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition duration-200", open && "rotate-180")} />
      </button>
      {open ? (
        <div className="admin-filter-menu" role="listbox">
          {options.map((option) => {
            const active = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => { onChange(option.value); setOpen(false); }}
                className={cn("admin-filter-option", active && "admin-filter-option-active")}
              >
                <span className="min-w-0 flex-1 text-right">
                  <span className="block truncate">{option.label}</span>
                  {option.hint ? <span className="mt-0.5 block truncate text-[10px] font-bold opacity-60">{option.hint}</span> : null}
                </span>
                <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-lg", active ? "bg-violet-700 text-white" : "bg-slate-100 text-transparent")}> <Check className="h-3.5 w-3.5" /> </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function FilterBar({ query, onQuery, status, onStatus, risk, onRisk }: { query: string; onQuery: (v: string) => void; status: string; onStatus: (v: string) => void; risk: string; onRisk: (v: string) => void }) {
  const statuses = [
    { value: "all", label: "همه وضعیت‌ها" },
    { value: "pending", label: "در انتظار" },
    { value: "pending_review", label: "در بررسی" },
    { value: "approved", label: "تأییدشده" },
    { value: "published", label: "منتشرشده" },
    { value: "needs_edit", label: "اصلاح" },
    { value: "paused", label: "متوقف" },
    { value: "rejected", label: "ردشده" },
  ];
  const risks = [
    { value: "all", label: "همه ریسک‌ها" },
    { value: "low", label: "کم" },
    { value: "medium", label: "متوسط" },
    { value: "high", label: "بالا" },
    { value: "critical", label: "بحرانی" },
  ];
  return (
    <Card className="mb-4 overflow-visible">
      <div className="border-b border-slate-100 bg-white p-4">
        <label className="relative block min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="جستجو در عنوان، شناسه، مالک یا وضعیت…" className="admin-search-input" />
        </label>
      </div>
      <div className="bg-slate-50/70 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
          <FilterSelect label="وضعیت" value={status} onChange={onStatus} options={statuses} />
          <FilterSelect label="ریسک" value={risk} onChange={onRisk} options={risks} />
          <Button variant="secondary" size="sm" type="button" className="h-10 sm:col-span-2 lg:col-span-1" onClick={() => { onQuery(""); onStatus("all"); onRisk("all"); }}>پاک‌کردن فیلترها</Button>
        </div>
      </div>
    </Card>
  );
}

export function AdminTable({ entity, slug, rows, onAction }: { entity: EntityKind; slug: string; rows: AnyRecord[]; onAction?: (record: AnyRecord) => void }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/75 px-4 py-3">
        <div>
          <p className="text-sm font-black text-slate-950">جدول عملیاتی</p>
          <p className="mt-1 text-xs font-bold text-slate-400">مرتب‌سازی و صفحه‌بندی برای مرور سریع داده‌ها آماده است</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{rows.length} نتیجه</Badge>
          <Badge tone="emerald">Audit-ready</Badge>
        </div>
      </div>
      <div className="overflow-x-auto admin-scrollbar">
        <table className="w-full min-w-[1060px] text-right text-sm">
          <thead className="border-b border-slate-200 bg-white text-[11px] font-black text-slate-500">
            <tr>
              <th className="px-4 py-3">موجودیت</th>
              <th className="px-4 py-3">وضعیت</th>
              <th className="px-4 py-3">ریسک</th>
              <th className="px-4 py-3">مالک / مسئول</th>
              <th className="px-4 py-3">SLA / تاریخ</th>
              <th className="px-4 py-3">اطلاعات عملیاتی</th>
              <th className="sticky left-0 bg-white px-4 py-3">اکشن</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-12 text-center"><EmptyState title="آیتمی برای نمایش وجود ندارد" description="ممکن است فیلترها باعث خالی شدن جدول شده باشند." /></td></tr>
            ) : rows.map((record) => {
              const recordId = String(record.id ?? record.role ?? record.key ?? entityDisplayName(record));
              return (
                <tr key={recordId} className="bg-white transition hover:bg-violet-50/35">
                  <td className="px-4 py-3 align-top">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-50 to-fuchsia-50 text-violet-700 ring-1 ring-violet-100">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <Link href={`/admin/${slug}/${encodeURIComponent(recordId)}`} className="block max-w-[280px] truncate text-sm font-black text-slate-950 hover:text-violet-700">{entityDisplayName(record)}</Link>
                        <p className="mt-1 text-xs font-bold text-slate-400">{recordId}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 align-top"><StatusBadge status={getStatus(record)} /></td>
                  <td className="px-4 py-3 align-top"><RiskBadge risk={getRisk(record)} /></td>
                  <td className="px-4 py-3 align-top"><OwnerCell record={record} /></td>
                  <td className="px-4 py-3 align-top"><SlaCell record={record} /></td>
                  <td className="px-4 py-3 align-top"><InfoCell record={record} /></td>
                  <td className="sticky left-0 bg-white px-4 py-3 align-top shadow-[-14px_0_20px_rgba(15,23,42,0.03)]">
                    <div className="flex items-center gap-2">
                      <Link href={`/admin/${slug}/${encodeURIComponent(recordId)}`} className="inline-flex h-8 items-center justify-center gap-1 rounded-xl bg-slate-100 px-3 text-xs font-black text-slate-700 transition hover:bg-slate-200"><Eye className="h-4 w-4" /> Detail</Link>
                      {onAction ? <Button type="button" size="sm" onClick={() => onAction(record)}>تصمیم</Button> : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function OwnerCell({ record }: { record: AnyRecord }) {
  const owner = record.ownerName ?? record.brandName ?? record.assignedTeam ?? record.creatorId ?? record.userId ?? record.authorUserId ?? "—";
  return <div><p className="text-sm font-black text-slate-700">{owner}</p><p className="mt-1 text-xs font-bold text-slate-400">{record.assignedAdminId ?? record.assigned_admin_id ?? "بدون مسئول"}</p></div>;
}

function SlaCell({ record }: { record: AnyRecord }) {
  const tone = String(record.slaStatus ?? "").includes("تأخیر") || String(record.slaStatus ?? "").includes("overdue") ? "rose" : "slate";
  return <div className="space-y-1"><Badge tone={tone}>{record.slaStatus ?? record.dueAt ?? record.updatedAt ?? "—"}</Badge><p className="text-xs font-bold text-slate-400">آخرین تغییر: {record.updatedAt ?? record.createdAt ?? "—"}</p></div>;
}

function InfoCell({ record }: { record: AnyRecord }) {
  const fields = [
    record.amount ? ["مبلغ", formatMoney(record.amount)] : null,
    record.currentAmount ? ["جذب", formatMoney(record.currentAmount)] : null,
    record.category ? ["دسته", record.category] : null,
    record.paymentMode ? ["پرداخت", record.paymentMode] : null,
    record.method ? ["روش", record.method] : null,
    record.reportCount ? ["گزارش", `${record.reportCount}`] : null,
  ].filter(Boolean) as string[][];
  return <div className="flex max-w-[340px] flex-wrap gap-1.5">{fields.length ? fields.slice(0, 4).map(([k, v]) => <Badge key={k}>{k}: {v}</Badge>) : <span className="text-xs font-bold text-slate-400">اطلاعات تکمیلی در Detail</span>}</div>;
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="mx-auto max-w-md rounded-3xl border border-dashed border-slate-200 bg-slate-50/65 p-6 text-center"><ClipboardList className="mx-auto h-8 w-8 text-slate-300" /><h3 className="mt-3 text-sm font-black text-slate-700">{title}</h3>{description ? <p className="mt-2 text-xs font-bold leading-6 text-slate-500">{description}</p> : null}{action ? <div className="mt-4">{action}</div> : null}</div>;
}

export function DetailShell({ entity, slug, record, children, onAction }: { entity: EntityKind; slug: string; record: AnyRecord; children: ReactNode; onAction?: () => void }) {
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="h-1 bg-gradient-to-l from-violet-700 via-fuchsia-500 to-amber-300" />
        <div className="flex flex-col gap-4 p-5 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Link href={`/admin/${slug}`} className="text-xs font-black text-violet-700">بازگشت به لیست</Link>
              <ArrowLeft className="h-4 w-4 text-slate-300" />
              <span className="text-xs font-black text-slate-400">{record.id}</span>
            </div>
            <h1 className="text-2xl font-black text-slate-950">{entityDisplayName(record)}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2"><StatusBadge status={getStatus(record)} /><RiskBadge risk={getRisk(record)} />{record.ownerName ? <Badge>{record.ownerName}</Badge> : null}{record.updatedAt ? <Badge>آخرین تغییر: {record.updatedAt}</Badge> : null}</div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" type="button"><Eye className="h-4 w-4" /> پیش‌نمایش عمومی</Button>
            {onAction ? <Button type="button" onClick={onAction}><ShieldAlert className="h-4 w-4" /> تصمیم ادمین</Button> : null}
          </div>
        </div>
      </Card>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-4">{children}</div>
        <RightRail entity={entity} record={record} onAction={onAction} />
      </div>
    </div>
  );
}

function RightRail({ entity, record, onAction }: { entity: EntityKind; record: AnyRecord; onAction?: () => void }) {
  const checks = [
    ["دلیل تصمیم", true],
    ["Audit Preview", true],
    ["Evidence در صورت حساسیت", getRisk(record) !== "low"],
    ["تأیید دوم", ["refunds", "settlements", "manualPayments", "campaigns"].includes(entity)],
  ] as const;
  return (
    <aside className="space-y-4">
      <Card className="p-4">
        <p className="text-sm font-black text-slate-950">Right Rail عملیاتی</p>
        <p className="mt-1 text-xs font-bold leading-6 text-slate-500">چک‌لیست، هشدار، SLA و اکشن بعدی برای تصمیم سریع‌تر ادمین.</p>
        <div className="mt-4 space-y-2">
          {checks.map(([label, ok]) => <div key={label} className="flex items-center justify-between rounded-2xl bg-slate-50 p-2 text-xs font-black"><span>{label}</span><Badge tone={ok ? "emerald" : "slate"}>{ok ? "لازم" : "اختیاری"}</Badge></div>)}
        </div>
        {onAction ? <Button className="mt-4 w-full" onClick={onAction}>ثبت تصمیم استاندارد</Button> : null}
      </Card>
      <Card className="p-4">
        <p className="text-sm font-black text-slate-950">Audit Preview</p>
        <div className="mt-3 rounded-2xl bg-slate-950 p-3 font-mono text-[11px] leading-6 text-slate-100">
          target={entity}:{record.id}<br />before={getStatus(record)}<br />risk={getRisk(record)}<br />actor=admin-session
        </div>
      </Card>
    </aside>
  );
}

export function SummaryGrid({ record }: { record: AnyRecord }) {
  const metrics = [
    { title: "وضعیت", value: <StatusBadge status={getStatus(record)} />, description: "State Machine محدود", tone: "violet" as const },
    { title: "ریسک", value: <RiskBadge risk={getRisk(record)} />, description: "Risk Score و Flagها", tone: getRisk(record) === "low" ? "emerald" as const : "amber" as const },
    { title: "مسئول", value: record.assignedAdminId ?? record.assignedTeam ?? "—", description: "Assignment / Locking", tone: "slate" as const },
    { title: "اثر مالی", value: record.amount ? formatMoney(record.amount) : record.currentAmount ? formatMoney(record.currentAmount) : "—", description: "Ledger در Detail مالی", tone: "emerald" as const },
  ];
  return <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-4">{metrics.map((m) => <MetricCard key={m.title} {...m} />)}</div>;
}

export function DetailTabs({ record, related }: { record: AnyRecord; related?: Record<string, AnyRecord[]> }) {
  const [active, setActive] = useState("خلاصه");
  const tabs = ["خلاصه", "تصمیم", "اتصالات", "Evidence", "Timeline", "Audit"];
  return (
    <Card className="overflow-hidden">
      <div className="flex gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50 p-2 admin-scrollbar">{tabs.map((tab) => <button key={tab} onClick={() => setActive(tab)} className={cn("h-9 shrink-0 rounded-2xl px-4 text-sm font-black transition", active === tab ? "bg-violet-700 text-white shadow-lg shadow-violet-100" : "text-slate-600 hover:bg-white")}>{tab}</button>)}</div>
      <div className="p-4">
        {active === "خلاصه" && <KeyValueGrid record={record} />}
        {active === "تصمیم" && <DecisionPreview record={record} />}
        {active === "اتصالات" && <RelatedBlock related={related} />}
        {active === "Evidence" && <EvidenceBlock related={related} />}
        {active === "Timeline" && <TimelineBlock record={record} related={related} />}
        {active === "Audit" && <AuditPreview related={related} />}
      </div>
    </Card>
  );
}

function KeyValueGrid({ record }: { record: AnyRecord }) {
  const rows = Object.entries(record).filter(([_, v]) => typeof v !== "object" || v === null).slice(0, 24);
  return <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{rows.map(([k, v]) => <div key={k} className="min-w-0 rounded-2xl border border-slate-100 bg-slate-50 p-3"><p className="text-[11px] font-black text-slate-400">{k}</p><p className="mt-1 truncate text-sm font-black text-slate-800">{String(v ?? "—")}</p></div>)}</div>;
}

function DecisionPreview({ record }: { record: AnyRecord }) {
  const next = nextStatusFor("products" as EntityKind, getStatus(record));
  return <div className="grid gap-3 lg:grid-cols-3"><div className="rounded-3xl bg-slate-50 p-4"><p className="text-xs font-black text-slate-400">وضعیت فعلی</p><div className="mt-2"><StatusBadge status={getStatus(record)} /></div></div><div className="rounded-3xl bg-violet-50 p-4"><p className="text-xs font-black text-violet-500">وضعیت پیشنهادی</p><div className="mt-2"><StatusBadge status={next} /></div></div><div className="rounded-3xl bg-amber-50 p-4"><p className="text-xs font-black text-amber-600">قاعده</p><p className="mt-1 text-sm font-bold leading-7 text-amber-800">هر تصمیم حساس دلیل، پیام قابل نمایش، Evidence، Audit و در صورت نیاز Approval می‌خواهد.</p></div></div>;
}

function RelatedBlock({ related }: { related?: Record<string, AnyRecord[]> }) {
  const entries = Object.entries(related ?? {}).filter(([_, arr]) => Array.isArray(arr) && arr.length);
  if (!entries.length) return <EmptyState title="اتصال مستقیم پیدا نشد" description="برای این موجودیت هنوز اتصال محصول، نیاز، ایده، کمپین یا پرونده مالی ثبت نشده است." />;
  return <div className="grid gap-3 lg:grid-cols-2">{entries.map(([key, rows]) => <div key={key} className="rounded-3xl border border-slate-100 bg-slate-50 p-3"><p className="mb-2 text-sm font-black text-slate-700">{key}</p><div className="space-y-2">{rows.slice(0,5).map((row) => <div key={row.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-2"><span className="truncate text-sm font-bold text-slate-700">{entityDisplayName(row)}</span><Badge>{row.id}</Badge></div>)}</div></div>)}</div>;
}

function EvidenceBlock({ related }: { related?: Record<string, AnyRecord[]> }) {
  const evidence = related?.evidenceVault ?? [];
  if (!evidence.length) return <EmptyState title="مدرکی ثبت نشده" description="Evidence برای پرداخت، شکایت، تسویه، احراز یا رسانه در این بخش نمایش داده می‌شود." />;
  return <div className="grid gap-3 lg:grid-cols-2">{evidence.map((e) => <div key={e.id} className="rounded-3xl border border-slate-100 bg-white p-4"><div className="flex items-center justify-between"><Badge tone="blue">{e.evidenceType}</Badge><StatusBadge status={e.reviewStatus} /></div><p className="mt-3 text-sm font-black text-slate-800">{entityDisplayName(e)}</p><p className="mt-1 text-xs font-bold text-slate-500">visibility: {e.visibility} · confidentiality: {e.confidentiality}</p></div>)}</div>;
}

function TimelineBlock({ record, related }: { record: AnyRecord; related?: Record<string, AnyRecord[]> }) {
  const items = [...(related?.auditLogs ?? []), ...(related?.adminDecisions ?? [])].slice(0, 8);
  return <div className="space-y-3">{items.length ? items.map((item) => <div key={item.id} className="flex gap-3 rounded-3xl border border-slate-100 bg-slate-50 p-3"><div className="mt-1 h-3 w-3 shrink-0 rounded-full bg-violet-600" /><div><p className="text-sm font-black text-slate-800">{item.actionType ?? item.decisionType ?? "رویداد"}</p><p className="text-xs font-bold text-slate-500">{item.createdAt ?? record.updatedAt} · {item.reason ?? item.internalNote ?? "بدون توضیح"}</p></div></div>) : <EmptyState title="Timeline خالی است" description="بعد از اجرای اکشن‌ها، رویدادها اینجا نمایش داده می‌شوند." />}</div>;
}

function AuditPreview({ related }: { related?: Record<string, AnyRecord[]> }) {
  const logs = related?.auditLogs ?? [];
  return logs.length ? <div className="space-y-2">{logs.map((log) => <div key={log.id} className="rounded-2xl bg-slate-950 p-3 font-mono text-xs text-slate-100"><p>{log.id} · {log.actionType}</p><p className="text-slate-400">target={log.targetType}:{log.targetId} · hash={log.hash ?? "—"}</p></div>)}</div> : <EmptyState title="Audit مستقیم ندارد" description="هر تصمیم جدید در مسیر Audit ثبت می‌شود." />;
}

export function DecisionDrawer({ open, onClose, entity, record, operation, onSubmit }: { open: boolean; onClose: () => void; entity: EntityKind; record?: AnyRecord | null; operation?: AdminOperation | null; onSubmit: (payload: AnyRecord) => Promise<void> | void }) {
  const [form, setForm] = useState({ decisionType: "approve", reasonCode: "quality_review", internalNote: "", publicMessage: "", sourceChannel: "پنل ادمین", consentStatus: "لازم نیست", visibleToUser: true, evidenceIds: "", financialReference: "" });
  if (!open || !record) return null;
  const current = getStatus(record);
  // اثرِ این عملیاتِ مشخص (نه auto-advanceِ عمومی)
  const next = operation?.destructive ? "حذف‌شده" : operation?.nextStatus ?? nextStatusFor(entity, current);
  const decisionType = operation?.key ?? form.decisionType;
  const reasonRequired = operation ? Boolean(operation.needsReason) : true;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 p-2 backdrop-blur-sm" role="dialog" aria-modal="true">
      <button aria-label="بستن" className="absolute inset-0" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-[500px] flex-col overflow-hidden rounded-[1.55rem] bg-white shadow-2xl ring-1 ring-slate-200 sm:m-3">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 p-4">
          <div className="min-w-0"><p className="text-xs font-black text-violet-700">Decision Drawer · Audit Preview</p><h2 className="mt-1 truncate text-lg font-black text-slate-950">{entityDisplayName(record)}</h2><p className="mt-1 text-xs font-bold text-slate-400">{record.id} · {entity}</p></div>
          <button onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-600"><X className="h-5 w-5" /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 admin-scrollbar">
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-3xl bg-slate-50 p-3"><p className="text-xs font-black text-slate-400">وضعیت فعلی</p><div className="mt-2"><StatusBadge status={current} /></div></div>
            <div className="rounded-3xl bg-violet-50 p-3"><p className="text-xs font-black text-violet-500">اثر پیشنهادی</p><div className="mt-2"><StatusBadge status={next} /></div></div>
          </div>
          {operation ? (
            <div className={cn("mb-3 rounded-3xl border p-3", operation.destructive ? "border-rose-200 bg-rose-50" : "border-violet-200 bg-violet-50")}>
              <p className="text-xs font-black text-slate-500">عملیات انتخاب‌شده</p>
              <p className={cn("mt-1 text-base font-black", operation.destructive ? "text-rose-700" : "text-violet-700")}>{operation.label}</p>
              {operation.destructive ? <p className="mt-1 text-xs font-bold leading-6 text-rose-700">این عملیات غیرقابل بازگشت است؛ رکورد حذف می‌شود.</p> : null}
            </div>
          ) : null}
          <div className="space-y-3">
            {operation ? null : (
              <Field label="نوع تصمیم"><select value={form.decisionType} onChange={(e) => setForm({ ...form, decisionType: e.target.value })} className="admin-select"><option value="approve">تأیید</option><option value="reject">رد</option><option value="request_edit">درخواست اصلاح</option><option value="pause">توقف</option><option value="redact">Redact</option><option value="refund">Refund</option><option value="settle">تسویه</option><option value="escalate">Escalate</option></select></Field>
            )}
            <Field label="کد دلیل"><select value={form.reasonCode} onChange={(e) => setForm({ ...form, reasonCode: e.target.value })} className="admin-select"><option value="quality_review">بررسی کیفیت</option><option value="financial_review">بررسی مالی</option><option value="risk_policy">ریسک/Policy</option><option value="user_request">درخواست کاربر/سازنده</option><option value="external_payment_risk">ریسک پرداخت خارج رواج</option></select></Field>
            <Field label={reasonRequired ? "یادداشت داخلی (اجباری)" : "یادداشت داخلی (اختیاری)"}><textarea value={form.internalNote} onChange={(e) => setForm({ ...form, internalNote: e.target.value })} className="admin-textarea" placeholder="دلیل داخلی، اثر سیستم و مستندات تصمیم را بنویسید..." /></Field>
            {entity === "settlements" && decisionType === "settle" ? <Field label="شماره مرجع یا پیگیری تسویه"><input value={form.financialReference} onChange={(e) => setForm({ ...form, financialReference: e.target.value })} className="admin-input" placeholder="مثلاً TRX-1405-0001" /></Field> : null}
            <Field label="پیام قابل نمایش"><textarea value={form.publicMessage} onChange={(e) => setForm({ ...form, publicMessage: e.target.value })} className="admin-textarea" placeholder="متن قابل نمایش برای کاربر/سازنده در صورت نیاز..." /></Field>
            <div className="grid gap-3 sm:grid-cols-2"><Field label="منبع درخواست"><input value={form.sourceChannel} onChange={(e) => setForm({ ...form, sourceChannel: e.target.value })} className="admin-input" /></Field><Field label="وضعیت رضایت"><select value={form.consentStatus} onChange={(e) => setForm({ ...form, consentStatus: e.target.value })} className="admin-select"><option>تأییدشده</option><option>شفاهی</option><option>در انتظار</option><option>لازم نیست</option></select></Field></div>
            <Field label="Evidence IDs"><input value={form.evidenceIds} onChange={(e) => setForm({ ...form, evidenceIds: e.target.value })} className="admin-input" placeholder="EV-1, EV-2" /></Field>
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-slate-50 p-3 text-sm font-black text-slate-700"><span>برای کاربر/سازنده قابل مشاهده باشد</span><input type="checkbox" checked={form.visibleToUser} onChange={(e) => setForm({ ...form, visibleToUser: e.target.checked })} className="h-5 w-5 accent-violet-700" /></label>
            <div className="rounded-3xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-800"><AlertTriangle className="mb-1 inline h-4 w-4" /> عملیات حساس به ApprovalRequest تبدیل می‌شود و در Audit Log ذخیره می‌گردد.</div>
          </div>
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 p-4">
          <Button variant="secondary" onClick={onClose}>انصراف</Button>
          <Button onClick={async () => { if (reasonRequired && !form.internalNote.trim()) return alert("برای این عملیات، یادداشت داخلی الزامی است."); if (entity === "settlements" && decisionType === "settle" && form.financialReference.trim().length < 4) return alert("شماره مرجع یا پیگیری تسویه را وارد کن."); await onSubmit({ ...form, decisionType, targetType: entity, targetId: record.id, nextStatus: operation?.destructive ? undefined : operation?.nextStatus ?? next, evidenceIds: form.evidenceIds.split(",").map((x) => x.trim()).filter(Boolean) }); onClose(); }}><CheckCircle2 className="h-4 w-4" /> {operation ? `اجرای «${operation.label}»` : "ثبت تصمیم"}</Button>
        </footer>
      </aside>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-black text-slate-500">{label}</span>{children}</label>;
}

export function AdminToast({ message, onClose }: { message: { type: "ok" | "error" | "warning"; text: string } | null; onClose: () => void }) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onClose, 4200);
    return () => window.clearTimeout(timer);
  }, [message, onClose]);

  if (!message) return null;

  const isOk = message.type === "ok";
  const isWarning = message.type === "warning";
  return (
    <div className="admin-toast fixed bottom-6 left-6 z-[80] max-w-[calc(100vw-3rem)] sm:max-w-md" role="status" aria-live="polite">
      <div className={cn("flex items-start gap-3 rounded-[1.25rem] border bg-white/95 p-4 text-sm font-black shadow-[0_24px_70px_rgba(15,23,42,0.18)] backdrop-blur-xl", isOk ? "border-emerald-100 text-emerald-800" : isWarning ? "border-amber-100 text-amber-800" : "border-rose-100 text-rose-800")}>
        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-2xl", isOk ? "bg-emerald-50 text-emerald-600" : isWarning ? "bg-amber-50 text-amber-600" : "bg-rose-50 text-rose-600")}>
          {isOk ? <CheckCircle2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-400">{isOk ? "عملیات موفق" : isWarning ? "نیازمند توجه" : "خطا در عملیات"}</p>
          <p className="mt-1 leading-6 text-slate-800">{message.text}</p>
        </div>
        <button type="button" onClick={onClose} className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export function PermissionNotice({ critical }: { critical?: boolean }) {
  return <div className={cn("mb-4 flex items-center gap-3 rounded-3xl border p-3 text-xs font-bold leading-6", critical ? "border-amber-200 bg-amber-50 text-amber-800" : "border-violet-100 bg-violet-50 text-violet-800")}><Lock className="h-4 w-4 shrink-0" /> {critical ? "این صفحه شامل عملیات حساس است؛ تغییرات مهم باید با دسترسی ادمین، دلیل تصمیم و Audit قابل پیگیری انجام شوند." : "همه اکشن‌های این بخش از مسیر سرویس ادمین و ثبت Audit عبور می‌کنند."}</div>;
}
