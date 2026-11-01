"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeftRight, ArrowRight, Check, CheckCircle2, ChevronDown, ClipboardList, Clock3, Eye, FileText, Layers3, Lock, Search, ShieldAlert, UserRound, X } from "lucide-react";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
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
import { auditActionLabel, auditSubjectTitle, auditSummary, auditTargetLabel, summarizeAuditChanges } from "@/lib/admin/audit-labels";
import { AdminUserIdTooltip } from "./AdminUserIdTooltip";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function Card({ children, className = "", ...props }: HTMLAttributes<HTMLElement>) {
  return <section {...props} className={cn("admin-card", className)}>{children}</section>;
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "success" | "warning" | "info" | "danger" | "ghost"; size?: "sm" | "md" | "lg" }) {
  const variants = {
    primary: "bg-violet-700 text-white hover:bg-violet-800",
    secondary: "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
    success: "bg-emerald-600 text-white hover:bg-emerald-700",
    warning: "bg-amber-500 text-slate-950 hover:bg-amber-400",
    info: "bg-blue-600 text-white hover:bg-blue-700",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
    ghost: "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  };
  const sizes = { sm: "h-9 rounded-xl px-3 text-xs", md: "h-11 rounded-xl px-4 text-sm", lg: "h-12 rounded-xl px-5 text-sm" };
  return (
    <button {...props} className={cn("inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap font-black transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50", variants[variant], sizes[size], className)}>
      {children}
    </button>
  );
}

export function Badge({ children, tone = "slate", className = "" }: { children: ReactNode; tone?: "slate" | "violet" | "emerald" | "amber" | "rose" | "blue"; className?: string }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700 ring-slate-200",
    violet: "bg-violet-50 text-violet-700 ring-violet-200",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    rose: "bg-rose-50 text-rose-700 ring-rose-200",
    blue: "bg-blue-50 text-blue-700 ring-blue-200",
  };
  return <span className={cn("inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[10px] font-black ring-1 ring-inset", tones[tone], className)}>{children}</span>;
}

export function StatusBadge({ status }: { status?: string }) {
  const s = status ?? "active";
  const danger = ["rejected", "removed", "blocked", "critical", "failed", "suspicious", "dispute", "paused", "hidden", "recovery_due"];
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

export function PageHeader({ title, description, badge, action, parent, back }: { title: string; description?: string; badge?: string; action?: ReactNode; parent?: { href: string; label: string }; back?: { href: string; label: string } }) {
  return (
    <header className="admin-page-header">
      <div className="min-w-0 flex-1">
        {back ? (
          <div className="mb-2 flex justify-start">
            <Link href={back.href} className="ravaj-back-link">
              <ArrowRight className="h-4 w-4" />
              {back.label}
            </Link>
          </div>
        ) : null}
        <nav aria-label="مسیر صفحه" className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-400">
          <Link href="/admin" className="text-slate-500 transition-colors hover:text-violet-700">مدیریت</Link>
          <span aria-hidden="true">/</span>
          {parent ? <><Link href={parent.href} className="text-slate-500 transition-colors hover:text-violet-700">{parent.label}</Link><span aria-hidden="true">/</span></> : null}
          <span aria-current="page">{title}</span>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl">{title}</h1>
          {badge ? <Badge tone="violet">{badge}</Badge> : null}
        </div>
        {description ? <p className="mt-2 max-w-4xl text-sm font-bold leading-7 text-slate-500">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function MetricCard({ title, value, description, tone = "violet", icon }: { title: string; value: ReactNode; description?: string; tone?: "violet" | "emerald" | "amber" | "rose" | "slate"; icon?: ReactNode }) {
  const accents = {
    violet: "bg-violet-50 text-violet-700 ring-violet-100",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    rose: "bg-rose-50 text-rose-700 ring-rose-100",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
  };
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-1 ring-inset", accents[tone])}>{icon ?? <Layers3 className="h-4 w-4" />}</div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-black text-slate-500">{title}</p>
          <div className="mt-1 min-h-7 truncate text-xl font-black tabular-nums text-slate-950">{value}</div>
          {description ? <p className="mt-1 truncate text-[11px] font-bold text-slate-400">{description}</p> : null}
        </div>
      </div>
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

export function FilterBar({ query, onQuery, status, onStatus, risk, onRisk, mode = "default" }: { query: string; onQuery: (v: string) => void; status: string; onStatus: (v: string) => void; risk: string; onRisk: (v: string) => void; mode?: "default" | "audit" }) {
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
  const hasFilters = Boolean(query.trim()) || status !== "all" || risk !== "all";
  return (
    <Card className="mb-4 overflow-visible p-3">
      <div className={cn("grid gap-3 lg:items-end", mode === "audit" ? "lg:grid-cols-[minmax(320px,1fr)_auto]" : "lg:grid-cols-[minmax(280px,1.4fr)_minmax(180px,.7fr)_minmax(180px,.7fr)_auto]")}>
        <label className="relative block min-w-0">
          <span className="mb-1.5 block text-[11px] font-black text-slate-500">{mode === "audit" ? "جستجوی رویداد" : "جستجو"}</span>
          <Search className="pointer-events-none absolute right-3 bottom-3.5 h-4 w-4 text-slate-400" />
          <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder={mode === "audit" ? "شناسه رویداد، ادمین، نوع عملیات، موجودیت یا دلیل…" : "عنوان، شناسه یا مالک…"} className="admin-search-input pr-9" />
        </label>
        {mode !== "audit" ? <><FilterSelect label="وضعیت" value={status} onChange={onStatus} options={statuses} /><FilterSelect label="ریسک" value={risk} onChange={onRisk} options={risks} /></> : <p className="text-xs font-bold leading-6 text-slate-400">برای Audit فقط متن جستجو معنا دارد؛ وضعیت و ریسکِ خودِ موجودیت اینجا فیلتر نمی‌شوند.</p>}
        <Button variant="ghost" size="sm" type="button" disabled={!hasFilters} className="h-11 px-3" onClick={() => { onQuery(""); onStatus("all"); onRisk("all"); }}>پاک‌کردن</Button>
      </div>
    </Card>
  );
}

export function AuditLogTable({ rows, onAction }: { rows: AnyRecord[]; onAction?: (record: AnyRecord) => void }) {
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-slate-100 bg-slate-50/75 px-4 py-4 sm:px-5">
        <p className="text-sm font-black text-slate-950">چه اتفاقی افتاده؟</p>
        <p className="mt-1 text-xs font-bold leading-6 text-slate-500">هر رویداد به زبان ساده توضیح می‌دهد چه کسی، چه کاری را روی کدام مورد انجام داده و چه چیزی تغییر کرده است.</p>
      </div>
      <div className="divide-y divide-slate-100">
        {rows.map((log) => <AuditLogCard key={String(log.id)} log={log} onOpen={onAction} />)}
      </div>
    </Card>
  );
}

function AuditLogCard({ log, onOpen }: { log: AnyRecord; onOpen?: (record: AnyRecord) => void }) {
  const changes = Array.isArray(log.changes) && log.changes.length ? log.changes : summarizeAuditChanges(log.beforeValue, log.afterValue);
  const action = String(log.actionLabel ?? auditActionLabel(String(log.actionType ?? "")));
  const target = String(log.targetLabel ?? auditTargetLabel(String(log.targetEntity ?? "")));
  const subject = String(log.subjectTitle ?? auditSubjectTitle(String(log.targetId ?? ""), log.beforeValue, log.afterValue));
  const summary = String(log.summary ?? auditSummary({ actionType: String(log.actionType ?? ""), targetEntity: String(log.targetEntity ?? ""), targetId: String(log.targetId ?? ""), before: log.beforeValue, after: log.afterValue, actorEmail: log.actorEmail }));
  const actor = String(log.actorEmail ?? log.actorAdminId ?? "ادمین سیستم");
  return (
    <article className="p-4 sm:p-5 hover:bg-slate-50/60">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        <div className="flex min-w-0 flex-1 gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100"><ArrowLeftRight className="h-5 w-5" /></div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-black text-slate-950">{action}</span>
              <Badge tone="violet">{target}</Badge>
            </div>
            <p className="mt-2 text-sm font-bold leading-7 text-slate-700">{summary}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold text-slate-500">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1.5"><UserRound className="h-3.5 w-3.5" /> {actor}</span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1.5"><Clock3 className="h-3.5 w-3.5" /> {String(log.createdAt ?? "—")}</span>
              <span className="rounded-xl bg-slate-100 px-2.5 py-1.5">شناسه: {String(log.targetId ?? "—")}</span>
            </div>
            {log.reason ? <div className="mt-3 rounded-2xl border border-amber-100 bg-amber-50/70 px-3.5 py-3"><p className="text-[11px] font-black text-amber-700">دلیل / یادداشت ادمین</p><p className="mt-1 text-xs font-bold leading-6 text-amber-900">{String(log.reason)}</p></div> : null}
            {changes.length ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {changes.slice(0, 6).map((change: AnyRecord) => (
                  <div key={String(change.key)} className="rounded-2xl border border-slate-100 bg-white p-3 ring-1 ring-slate-100">
                    <p className="text-[11px] font-black text-slate-400">{String(change.label)}</p>
                    <div className="mt-2 flex items-center gap-2 text-xs font-black">
                      <span className="min-w-0 flex-1 truncate text-slate-400" title={String(change.before)}>{String(change.before)}</span>
                      <span className="text-slate-300">←</span>
                      <span className="min-w-0 flex-1 truncate text-slate-800" title={String(change.after)}>{String(change.after)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="mt-3 text-xs font-bold text-slate-400">تغییر مقداری ثبت نشده؛ این رویداد بیشتر جنبه عملیاتی یا مشاهده‌ای دارد.</p>}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 xl:w-36 xl:justify-end">
          {onOpen ? <Button variant="secondary" size="sm" onClick={() => onOpen(log)}><Eye className="h-4 w-4" /> جزئیات رویداد</Button> : null}
        </div>
      </div>
    </article>
  );
}

export function AdminTable({ slug, rows, onAction }: { entity: EntityKind; slug: string; rows: AnyRecord[]; onAction?: (record: AnyRecord) => void }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/75 px-4 py-3">
        <div>
          <p className="text-sm font-black text-slate-950">فهرست نتایج</p>
          <p className="mt-1 text-xs font-bold text-slate-400">برای مشاهده اطلاعات کامل یا ثبت تصمیم، هر ردیف را باز کنید.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{rows.length} نتیجه</Badge>
        </div>
      </div>
      <div className="overflow-x-auto admin-scrollbar">
        <table className="w-full min-w-[1040px] text-right text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-black text-slate-500">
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
                <tr key={recordId} className="bg-white transition-colors hover:bg-slate-50/80">
                  <td className="px-4 py-3 align-top">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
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
                      <Link href={`/admin/${slug}/${encodeURIComponent(recordId)}`} className="inline-flex h-8 items-center justify-center gap-1 rounded-xl bg-slate-100 px-3 text-xs font-black text-slate-700 transition hover:bg-slate-200"><Eye className="h-4 w-4" /> جزئیات</Link>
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
  const id = String(record.creatorId ?? record.userId ?? record.authorUserId ?? "");
  const shouldResolve = id && !record.ownerName && !record.brandName && !record.assignedTeam;
  return <div><p className="text-sm font-black text-slate-700">{shouldResolve ? <AdminUserIdTooltip userId={id} /> : owner}</p><p className="mt-1 text-xs font-bold text-slate-400">{record.assignedAdminId ?? record.assigned_admin_id ?? "بدون مسئول"}</p></div>;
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
    record.organizationType ? ["نوع", ({ startup: "استارتاپ", company: "شرکت", brand: "برند", team: "تیم", other: "سایر" } as Record<string, string>)[String(record.organizationType)] ?? String(record.organizationType)] : null,
    record.memberCount != null ? ["اعضا", String(record.memberCount)] : null,
    record.verificationStatus ? ["احراز", ({ verified: "تأییدشده", pending: "در انتظار", rejected: "ردشده", unverified: "تأییدنشده" } as Record<string, string>)[String(record.verificationStatus)] ?? String(record.verificationStatus)] : null,
    record.payoutStatus ? ["تسویه", ({ verified: "تأییدشده", pending: "در انتظار", rejected: "ردشده", unverified: "تأییدنشده" } as Record<string, string>)[String(record.payoutStatus)] ?? String(record.payoutStatus)] : null,
  ].filter(Boolean) as string[][];
  return <div className="flex max-w-[340px] flex-wrap gap-1.5">{fields.length ? fields.slice(0, 4).map(([k, v]) => <Badge key={k}>{k}: {v}</Badge>) : <span className="text-xs font-bold text-slate-400">اطلاعات تکمیلی در جزئیات</span>}</div>;
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="mx-auto max-w-md rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center"><span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-white text-slate-400 ring-1 ring-slate-200"><ClipboardList className="h-5 w-5" /></span><h3 className="mt-3 text-sm font-black text-slate-800">{title}</h3>{description ? <p className="mt-1.5 text-xs font-bold leading-6 text-slate-500">{description}</p> : null}{action ? <div className="mt-4">{action}</div> : null}</div>;
}

export function DetailShell({ entity, slug, record, children, onAction }: { entity: EntityKind; slug: string; record: AnyRecord; children: ReactNode; onAction?: () => void }) {
  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-400">
              <Link href={`/admin/${slug}`} className="ravaj-back-link ravaj-back-link--compact"><ArrowRight className="h-3.5 w-3.5" />بازگشت به فهرست</Link>
              <span aria-hidden="true">/</span>
              <span>{record.id}</span>
            </div>
            <h1 className="text-xl font-black text-slate-950 sm:text-2xl">{entityDisplayName(record)}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2"><StatusBadge status={getStatus(record)} /><RiskBadge risk={getRisk(record)} />{record.ownerName ? <Badge>{record.ownerName}</Badge> : null}{record.updatedAt ? <Badge>آخرین تغییر: {record.updatedAt}</Badge> : null}</div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" type="button"><Eye className="h-4 w-4" /> پیش‌نمایش عمومی</Button>
            {onAction ? <Button type="button" onClick={onAction}><ShieldAlert className="h-4 w-4" /> ثبت تصمیم</Button> : null}
          </div>
        </div>
      </Card>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">{children}</div>
        <RightRail entity={entity} record={record} onAction={onAction} />
      </div>
    </div>
  );
}

function RightRail({ entity, record, onAction }: { entity: EntityKind; record: AnyRecord; onAction?: () => void }) {
  const checks = [
    ["دلیل تصمیم", true],
    ["ثبت در ممیزی", true],
    ["مدرک در صورت حساسیت", getRisk(record) !== "low"],
    ["تأیید دوم", ["refunds", "settlements", "manualPayments", "campaigns"].includes(entity)],
  ] as const;
  return (
    <aside className="admin-right-rail space-y-4">
      <Card className="p-4">
        <p className="text-sm font-black text-slate-950">کنترل عملیات</p>
        <p className="mt-1 text-xs font-bold leading-6 text-slate-500">پیش از ثبت تصمیم، الزامات همین پرونده را بررسی کنید.</p>
        <div className="mt-4 space-y-2">
          {checks.map(([label, ok]) => <div key={label} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-xs font-black text-slate-700"><span>{label}</span><Badge tone={ok ? "emerald" : "slate"}>{ok ? "لازم" : "اختیاری"}</Badge></div>)}
        </div>
        {onAction ? <Button className="mt-4 w-full" onClick={onAction}>ثبت تصمیم</Button> : null}
      </Card>
      <Card className="p-4">
        <p className="text-sm font-black text-slate-950">پیش‌نمایش ممیزی</p>
        <div className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-6 text-slate-200 admin-scrollbar">
          target={entity}:{record.id}<br />before={getStatus(record)}<br />risk={getRisk(record)}<br />actor=admin-session
        </div>
      </Card>
    </aside>
  );
}

export function SummaryGrid({ record }: { record: AnyRecord }) {
  const metrics = [
    { title: "وضعیت", value: <StatusBadge status={getStatus(record)} />, description: "چرخه وضعیت کنترل‌شده", tone: "violet" as const },
    { title: "ریسک", value: <RiskBadge risk={getRisk(record)} />, description: "سطح ریسک و پرچم‌ها", tone: getRisk(record) === "low" ? "emerald" as const : "amber" as const },
    { title: "مسئول", value: record.assignedAdminId ?? record.assignedTeam ?? "—", description: "مسئول و وضعیت قفل", tone: "slate" as const },
    { title: "اثر مالی", value: record.amount ? formatMoney(record.amount) : record.currentAmount ? formatMoney(record.currentAmount) : "—", description: "اثر ثبت‌شده در مالی", tone: "emerald" as const },
  ];
  return <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-4">{metrics.map((m) => <MetricCard key={m.title} {...m} />)}</div>;
}

export function DetailTabs({ record, related }: { record: AnyRecord; related?: Record<string, AnyRecord[]> }) {
  const [active, setActive] = useState("خلاصه");
  const tabs = ["خلاصه", "تصمیم", "اتصالات", "مدارک", "تاریخچه", "ممیزی"];
  return (
    <Card className="overflow-hidden">
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/80 p-1.5 admin-scrollbar">{tabs.map((tab) => <button key={tab} onClick={() => setActive(tab)} className={cn("h-9 shrink-0 rounded-lg px-3.5 text-xs font-black transition-colors", active === tab ? "bg-white text-violet-700 ring-1 ring-slate-200" : "text-slate-500 hover:bg-white hover:text-slate-800")}>{tab}</button>)}</div>
      <div className="p-4">
        {active === "خلاصه" && <KeyValueGrid record={record} />}
        {active === "تصمیم" && <DecisionPreview record={record} />}
        {active === "اتصالات" && <RelatedBlock related={related} />}
        {active === "مدارک" && <EvidenceBlock related={related} />}
        {active === "تاریخچه" && <TimelineBlock record={record} related={related} />}
        {active === "ممیزی" && <AuditPreview related={related} />}
      </div>
    </Card>
  );
}

function KeyValueGrid({ record }: { record: AnyRecord }) {
  const rows = Object.entries(record).filter(([_, v]) => typeof v !== "object" || v === null).slice(0, 24);
  return <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{rows.map(([k, v]) => <div key={k} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-[11px] font-black text-slate-400">{k}</p><p className="mt-1 truncate text-sm font-black text-slate-800">{String(v ?? "—")}</p></div>)}</div>;
}

function DecisionPreview({ record }: { record: AnyRecord }) {
  const next = nextStatusFor("products" as EntityKind, getStatus(record));
  return <div className="grid gap-3 lg:grid-cols-3"><div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-black text-slate-400">وضعیت فعلی</p><div className="mt-2"><StatusBadge status={getStatus(record)} /></div></div><div className="rounded-2xl bg-violet-50 p-4"><p className="text-xs font-black text-violet-500">وضعیت پیشنهادی</p><div className="mt-2"><StatusBadge status={next} /></div></div><div className="rounded-2xl bg-amber-50 p-4"><p className="text-xs font-black text-amber-600">قاعده</p><p className="mt-1 text-sm font-bold leading-7 text-amber-800">هر تصمیم حساس به دلیل، پیام قابل نمایش، مدرک، ثبت ممیزی و در صورت نیاز تأیید دوم نیاز دارد.</p></div></div>;
}

function RelatedBlock({ related }: { related?: Record<string, AnyRecord[]> }) {
  const entries = Object.entries(related ?? {}).filter(([_, arr]) => Array.isArray(arr) && arr.length);
  if (!entries.length) return <EmptyState title="اتصال مستقیم پیدا نشد" description="برای این موجودیت هنوز اتصال محصول، نیاز، ایده، کمپین یا پرونده مالی ثبت نشده است." />;
  return <div className="grid gap-3 lg:grid-cols-2">{entries.map(([key, rows]) => <div key={key} className="rounded-2xl border border-slate-100 bg-slate-50 p-3"><p className="mb-2 text-sm font-black text-slate-700">{key}</p><div className="space-y-2">{rows.slice(0,5).map((row) => <div key={row.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-2"><span className="truncate text-sm font-bold text-slate-700">{entityDisplayName(row)}</span><Badge>{row.id}</Badge></div>)}</div></div>)}</div>;
}

function EvidenceBlock({ related }: { related?: Record<string, AnyRecord[]> }) {
  const evidence = related?.evidenceVault ?? [];
  if (!evidence.length) return <EmptyState title="مدرکی ثبت نشده" description="مدارک پرداخت، شکایت، تسویه، احراز یا رسانه در این بخش نمایش داده می‌شوند." />;
  return <div className="grid gap-3 lg:grid-cols-2">{evidence.map((e) => <div key={e.id} className="rounded-2xl border border-slate-100 bg-white p-4"><div className="flex items-center justify-between"><Badge tone="blue">{e.evidenceType}</Badge><StatusBadge status={e.reviewStatus} /></div><p className="mt-3 text-sm font-black text-slate-800">{entityDisplayName(e)}</p><p className="mt-1 text-xs font-bold text-slate-500">visibility: {e.visibility} · confidentiality: {e.confidentiality}</p></div>)}</div>;
}

function TimelineBlock({ record, related }: { record: AnyRecord; related?: Record<string, AnyRecord[]> }) {
  const items = [...(related?.auditLogs ?? []), ...(related?.adminDecisions ?? [])].slice(0, 8);
  return <div className="space-y-3">{items.length ? items.map((item) => {
    const action = item.actionType ? auditActionLabel(String(item.actionType)) : String(item.decisionType ?? "تصمیم");
    const target = item.targetEntity ? auditTargetLabel(String(item.targetEntity)) : "";
    return <div key={item.id} className="flex gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3"><div className="mt-1 h-3 w-3 shrink-0 rounded-full bg-violet-600" /><div className="min-w-0"><p className="text-sm font-black text-slate-800">{action}{target ? ` · ${target}` : ""}</p><p className="mt-1 text-xs font-bold leading-6 text-slate-500">{item.createdAt ?? record.updatedAt} · {item.reason ?? item.internalNote ?? "بدون توضیح ثبت‌شده"}</p></div></div>;
  }) : <EmptyState title="تاریخچه خالی است" description="بعد از اجرای عملیات، رویدادها اینجا نمایش داده می‌شوند." />}</div>;
}

function AuditPreview({ related }: { related?: Record<string, AnyRecord[]> }) {
  const logs = related?.auditLogs ?? [];
  return logs.length ? <div className="space-y-3">{logs.map((log) => {
    const action = auditActionLabel(String(log.actionType ?? ""));
    const target = auditTargetLabel(String(log.targetEntity ?? ""));
    const summary = auditSummary({ actionType: String(log.actionType ?? ""), targetEntity: String(log.targetEntity ?? ""), targetId: String(log.targetId ?? ""), before: log.beforeValue, after: log.afterValue, actorEmail: log.actorEmail });
    return <div key={log.id} className="rounded-2xl border border-slate-100 bg-white p-3 ring-1 ring-slate-100"><div className="flex flex-wrap items-center gap-2"><Badge tone="violet">{action}</Badge><Badge>{target}</Badge><span className="text-[11px] font-bold text-slate-400">{String(log.createdAt ?? "—")}</span></div><p className="mt-2 text-sm font-bold leading-7 text-slate-700">{summary}</p>{log.reason ? <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold leading-6 text-amber-900">دلیل: {String(log.reason)}</p> : null}<p className="mt-2 text-[10px] font-mono text-slate-400">شناسه رویداد: {String(log.id ?? "—")}</p></div>;
  })}</div> : <EmptyState title="ممیزی مستقیمی وجود ندارد" description="هر تصمیم جدید در گزارش ممیزی ثبت می‌شود." />;
}

export function AuditDetailDrawer({ open, onClose, log }: { open: boolean; onClose: () => void; log?: AnyRecord | null }) {
  if (!open || !log) return null;
  const changes = Array.isArray(log.changes) && log.changes.length ? log.changes : summarizeAuditChanges(log.beforeValue, log.afterValue, 20);
  const action = String(log.actionLabel ?? auditActionLabel(String(log.actionType ?? "")));
  const target = String(log.targetLabel ?? auditTargetLabel(String(log.targetEntity ?? "")));
  const subject = String(log.subjectTitle ?? auditSubjectTitle(String(log.targetId ?? ""), log.beforeValue, log.afterValue));
  return (
    <div className="fixed inset-0 z-[85] flex justify-end bg-slate-950/45 p-3 backdrop-blur-[2px] sm:p-4" role="dialog" aria-modal="true" aria-label="جزئیات رویداد ممیزی">
      <button aria-label="بستن" className="absolute inset-0" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-[620px] flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200">
        <header className="shrink-0 border-b border-slate-100 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-black text-violet-700">جزئیات رویداد ممیزی</p>
              <h2 className="mt-1 text-xl font-black text-slate-950">{action}</h2>
              <p className="mt-2 text-sm font-bold leading-6 text-slate-500">{auditSummary({ actionType: String(log.actionType ?? ""), targetEntity: String(log.targetEntity ?? ""), targetId: String(log.targetId ?? ""), before: log.beforeValue, after: log.afterValue, actorEmail: log.actorEmail })}</p>
            </div>
            <button onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"><X className="h-5 w-5" /></button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge tone="violet">{target}</Badge>
            <Badge>{subject}</Badge>
            <Badge>{String(log.createdAt ?? "—")}</Badge>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5 admin-scrollbar">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-3"><p className="text-[11px] font-black text-slate-400">انجام‌دهنده</p><p className="mt-1 text-sm font-black text-slate-800">{String(log.actorEmail ?? log.actorAdminId ?? "ادمین سیستم")}</p></div>
            <div className="rounded-2xl bg-slate-50 p-3"><p className="text-[11px] font-black text-slate-400">شناسه رویداد</p><p className="mt-1 break-all text-xs font-black text-slate-700">{String(log.id ?? "—")}</p></div>
          </div>
          {log.reason ? <div className="mt-4 rounded-2xl border border-amber-100 bg-amber-50 p-4"><p className="text-xs font-black text-amber-700">دلیل / یادداشت ثبت‌شده</p><p className="mt-1 text-sm font-bold leading-7 text-amber-950">{String(log.reason)}</p></div> : null}
          <section className="mt-4 rounded-2xl border border-slate-100 bg-white p-4 ring-1 ring-slate-100">
            <div className="flex items-center justify-between gap-3"><div><p className="text-sm font-black text-slate-950">چه چیزی تغییر کرد؟</p><p className="mt-1 text-xs font-bold text-slate-400">مقایسه وضعیت ثبت‌شده قبل و بعد از عملیات</p></div><ArrowLeftRight className="h-5 w-5 text-slate-300" /></div>
            {changes.length ? <div className="mt-4 space-y-2">{changes.map((change: AnyRecord) => <div key={String(change.key)} className="rounded-2xl bg-slate-50 p-3"><p className="text-xs font-black text-slate-500">{String(change.label)}</p><div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center"><div className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-500 ring-1 ring-slate-100"><span className="block text-[10px] font-black text-slate-300">قبل</span>{String(change.before)}</div><span className="hidden text-slate-300 sm:block">←</span><div className="rounded-xl bg-violet-50 px-3 py-2 text-xs font-black text-violet-800 ring-1 ring-violet-100"><span className="block text-[10px] font-black text-violet-400">بعد</span>{String(change.after)}</div></div></div>)}</div> : <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-500">این رویداد تغییر مقداری ندارد یا تغییر آن در سطح جزئیات فنی ثبت شده است.</p>}
          </section>
          <section className="mt-4 rounded-2xl border border-slate-100 bg-slate-950 p-4 text-slate-100">
            <p className="text-xs font-black text-slate-300">اطلاعات فنی</p>
            <div className="mt-3 space-y-2 text-xs font-mono text-slate-300">
              <p>actionType = {String(log.actionType ?? "—")}</p>
              <p>targetEntity = {String(log.targetEntity ?? "—")}</p>
              <p>targetId = {String(log.targetId ?? "—")}</p>
              <p>ip = {String(log.ipAddress ?? "—")}</p>
              <p className="break-all">hash = {String(log.hash ?? "—")}</p>
              <p className="break-all">previousHash = {String(log.previousHash ?? "—")}</p>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}

export function DecisionDrawer({ open, onClose, entity, record, operation, onSubmit }: { open: boolean; onClose: () => void; entity: EntityKind; record?: AnyRecord | null; operation?: AdminOperation | null; onSubmit: (payload: AnyRecord) => Promise<void | boolean> | void | boolean }) {
  const [form, setForm] = useState({ decisionType: "approve", reasonCode: "quality_review", internalNote: "", publicMessage: "", sourceChannel: "پنل ادمین", consentStatus: "لازم نیست", visibleToUser: true, evidenceIds: "", financialReference: "" });
  if (!open || !record) return null;
  const current = getStatus(record);
  // اثرِ این عملیاتِ مشخص (نه auto-advanceِ عمومی)
  const decisionType = operation?.key ?? form.decisionType;
  const next = operation?.destructive ? "حذف‌شده" : operation?.nextStatus ?? (decisionType === "reject" ? "rejected" : decisionType === "request_edit" ? "needs_edit" : nextStatusFor(entity, current));
  const reasonRequired = operation ? Boolean(operation.needsReason) : true;
  return (
    <div className="fixed inset-0 z-[80] flex justify-end bg-slate-950/45 p-3 backdrop-blur-[2px] sm:p-4" role="dialog" aria-modal="true">
      <button aria-label="بستن" className="absolute inset-0" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-[500px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 p-4">
          <div className="min-w-0"><p className="text-xs font-black text-violet-700">ثبت تصمیم · پیش‌نمایش ممیزی</p><h2 className="mt-1 truncate text-lg font-black text-slate-950">{entityDisplayName(record)}</h2><p className="mt-1 text-xs font-bold text-slate-400">{record.id} · {entity}</p></div>
          <button onClick={onClose} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200"><X className="h-5 w-5" /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 admin-scrollbar">
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-3"><p className="text-xs font-black text-slate-400">وضعیت فعلی</p><div className="mt-2"><StatusBadge status={current} /></div></div>
            <div className="rounded-2xl bg-violet-50 p-3"><p className="text-xs font-black text-violet-500">اثر پیشنهادی</p><div className="mt-2"><StatusBadge status={next} /></div></div>
          </div>
          {operation ? (
            <div className={cn("mb-3 rounded-2xl border p-3", operation.destructive ? "border-rose-200 bg-rose-50" : "border-violet-200 bg-violet-50")}>
              <p className="text-xs font-black text-slate-500">عملیات انتخاب‌شده</p>
              <p className={cn("mt-1 text-base font-black", operation.destructive ? "text-rose-700" : "text-violet-700")}>{operation.label}</p>
              {operation.destructive ? <p className="mt-1 text-xs font-bold leading-6 text-rose-700">{entity === "users" ? "حساب کاربر به‌صورت حذف نرم از دسترس خارج می‌شود و سوابق مالی و ممیزی برای پیگیری حفظ می‌شوند." : "این عملیات مخرب است؛ قبل از اجرا اثر آن روی رکورد و وابستگی‌ها را بررسی کنید."}</p> : null}
            </div>
          ) : null}
          <div className="space-y-3">
            {operation ? null : (
              <Field label="نوع تصمیم"><select value={form.decisionType} onChange={(e) => setForm({ ...form, decisionType: e.target.value })} className="admin-select"><option value="approve">تأیید</option><option value="reject">رد</option><option value="request_edit">درخواست اصلاح</option><option value="pause">توقف</option><option value="redact">ویرایش امن</option><option value="refund">بازپرداخت</option><option value="settle">تسویه</option><option value="escalate">ارجاع</option></select></Field>
            )}
            <Field label="کد دلیل"><select value={form.reasonCode} onChange={(e) => setForm({ ...form, reasonCode: e.target.value })} className="admin-select"><option value="quality_review">بررسی کیفیت</option><option value="financial_review">بررسی مالی</option><option value="risk_policy">ریسک / سیاست</option><option value="user_request">درخواست کاربر/سازنده</option><option value="external_payment_risk">ریسک پرداخت خارج رواج</option></select></Field>
            <Field label={reasonRequired ? "یادداشت داخلی (اجباری)" : "یادداشت داخلی (اختیاری)"}><textarea value={form.internalNote} onChange={(e) => setForm({ ...form, internalNote: e.target.value })} className="admin-textarea" placeholder="دلیل داخلی، اثر سیستم و مستندات تصمیم را بنویسید..." /></Field>
            {entity === "settlements" && decisionType === "settle" ? <Field label="شماره مرجع یا پیگیری تسویه"><input value={form.financialReference} onChange={(e) => setForm({ ...form, financialReference: e.target.value })} className="admin-input" placeholder="مثلاً TRX-1405-0001" /></Field> : null}
            <Field label="دلیل قابل نمایش برای کاربر (در رد و درخواست اصلاح الزامی)"><textarea value={form.publicMessage} onChange={(e) => setForm({ ...form, publicMessage: e.target.value })} className="admin-textarea" placeholder="متن قابل نمایش برای کاربر/سازنده در صورت نیاز..." /></Field>
            <div className="grid gap-3 sm:grid-cols-2"><Field label="منبع درخواست"><input value={form.sourceChannel} onChange={(e) => setForm({ ...form, sourceChannel: e.target.value })} className="admin-input" /></Field><Field label="وضعیت رضایت"><select value={form.consentStatus} onChange={(e) => setForm({ ...form, consentStatus: e.target.value })} className="admin-select"><option>تأییدشده</option><option>شفاهی</option><option>در انتظار</option><option>لازم نیست</option></select></Field></div>
            <Field label="شناسه مدارک"><input value={form.evidenceIds} onChange={(e) => setForm({ ...form, evidenceIds: e.target.value })} className="admin-input" placeholder="EV-1, EV-2" /></Field>
            <p className="rounded-2xl border border-violet-100 bg-violet-50 p-3 text-xs font-bold leading-6 text-violet-800">نتیجه تصمیم از طریق اعلان به صاحب پرونده اطلاع داده می‌شود. فقط متن «دلیل قابل نمایش» به کاربر ارسال می‌شود؛ یادداشت داخلی محرمانه می‌ماند.</p>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-800"><AlertTriangle className="mb-1 inline h-4 w-4" /> در صورت نیاز به تأیید دوم، تصمیم ابتدا ثبت می‌شود و تا زمان تأیید اجرا نخواهد شد. همه تغییرات در گزارش ممیزی ثبت می‌شوند.</div>
          </div>
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 p-4">
          <Button variant="secondary" onClick={onClose}>انصراف</Button>
          <Button onClick={async () => { if (reasonRequired && !form.internalNote.trim()) return alert("برای این عملیات، یادداشت داخلی الزامی است."); if (["products", "needs", "campaigns", "productEditRequests"].includes(String(entity)) && ["reject", "request_edit", "request_changes"].includes(decisionType) && form.publicMessage.trim().length < 8) return alert("دلیل قابل نمایش برای کاربر باید حداقل ۸ کاراکتر باشد."); if (entity === "settlements" && decisionType === "settle" && form.financialReference.trim().length < 4) return alert("شماره مرجع یا پیگیری تسویه را وارد کن."); const result = await onSubmit({ ...form, decisionType, targetType: entity, targetId: record.id, nextStatus: operation?.destructive ? undefined : next, evidenceIds: form.evidenceIds.split(",").map((x) => x.trim()).filter(Boolean) }); if (result !== false) onClose(); }}><CheckCircle2 className="h-4 w-4" /> {operation ? `اجرای «${operation.label}»` : "ثبت تصمیم"}</Button>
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
  return <div className={cn("mb-4 flex items-center gap-3 rounded-2xl border p-3 text-xs font-bold leading-6", critical ? "border-amber-200 bg-amber-50 text-amber-800" : "border-violet-100 bg-violet-50 text-violet-800")}><Lock className="h-4 w-4 shrink-0" /> {critical ? "این صفحه شامل عملیات حساس است؛ تغییرات مهم باید با دسترسی ادمین، دلیل تصمیم و ثبت ممیزی قابل پیگیری انجام شوند." : "همه عملیات این بخش از مسیر کنترل‌شده ادمین عبور می‌کنند و قابل پیگیری هستند."}</div>;
}
