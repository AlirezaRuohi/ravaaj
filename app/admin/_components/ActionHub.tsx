"use client";

import MoneyInput from "@/components/forms/MoneyInput";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  CreditCard,
  FileText,
  Loader2,
  ReceiptText,
  ShieldAlert,
  UserCog,
  WalletCards,
  X,
  Zap,
} from "lucide-react";
import type { ComponentType } from "react";
import type { EntityKind } from "../_data/ravaj-template-db";
import type { AnyRecord } from "../_lib/admin-config";
import {
  ACTION_GROUP_META,
  actionsFor,
  type ActionGroup,
  type ActionTone,
  type AdminAction,
  type OperationField,
} from "../_lib/admin-operations";
import { Badge, Button, Card, cn } from "./AdminPrimitives";

// آیکن‌ها فقط از مجموعهٔ تأییدشده (تا خالی نمانند)
const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  CreditCard, WalletCards, UserCog, BellRing, ShieldAlert, FileText, ReceiptText, Zap,
};
function Icon({ name, className }: { name: string; className?: string }) {
  const C = ICONS[name] ?? Zap;
  return <C className={className} />;
}

const TONE_CARD: Record<ActionTone, string> = {
  approve: "hover:border-emerald-300 hover:bg-emerald-50/60",
  reject: "hover:border-rose-300 hover:bg-rose-50/60",
  warn: "hover:border-amber-300 hover:bg-amber-50/60",
  neutral: "hover:border-violet-300 hover:bg-violet-50/60",
};
const TONE_ICON: Record<ActionTone, string> = {
  approve: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  reject: "bg-rose-50 text-rose-700 ring-rose-100",
  warn: "bg-amber-50 text-amber-700 ring-amber-100",
  neutral: "bg-violet-50 text-violet-700 ring-violet-100",
};

export function ActionHub({
  entity,
  record,
  onDone,
  compact = false,
}: {
  slug: string;
  entity: EntityKind;
  record: AnyRecord;
  onDone?: () => void | Promise<void>;
  compact?: boolean;
}) {
  const actions = useMemo(() => actionsFor(entity), [entity]);
  const [active, setActive] = useState<AdminAction | null>(null);
  if (!actions.length) return null;

  // گروه‌بندیِ عملیات
  const groups = actions.reduce<Record<string, AdminAction[]>>((acc, a) => {
    (acc[a.group] ??= []).push(a);
    return acc;
  }, {});

  return (
    <Card className="overflow-hidden">
      <div className="admin-section-heading">
        <div>
          <p className="flex items-center gap-2 text-sm font-black text-slate-900">
            <Zap className="h-4 w-4 text-violet-700" /> عملیات این صفحه
          </p>
          <p className="mt-1 text-xs font-bold text-slate-400">
            فقط عملیات مرتبط با این رکورد نمایش داده می‌شود؛ نتیجه هر تغییر در گزارش ممیزی قابل پیگیری است.
          </p>
        </div>
        <Badge tone="violet">{actions.length} عملیات</Badge>
      </div>

      <div className="space-y-4 p-4">
        {Object.entries(groups).map(([group, items]) => {
          const meta = ACTION_GROUP_META[group as ActionGroup];
          return (
            <div key={group}>
              <p className="mb-2 flex items-center gap-2 text-xs font-black text-slate-500">
                <Icon name={meta.icon} className="h-3.5 w-3.5" /> {meta.label}
              </p>
              <div className={cn("grid gap-2.5", compact ? "grid-cols-1" : "md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4")}>
                {items.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => setActive(a)}
                    className={cn(
                      compact
                        ? "group flex min-h-0 h-full flex-row items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-right transition-colors"
                        : "group flex min-h-28 h-full flex-col items-start gap-2 rounded-xl border border-slate-200 bg-white p-3.5 text-right transition-colors",
                      TONE_CARD[a.tone],
                    )}
                  >
                    <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1", TONE_ICON[a.tone])}>
                      <Icon name={a.icon} className="h-5 w-5" />
                    </span>
                    <span className={compact ? "min-w-0 flex-1" : "contents"}>
                      <span className="block text-sm font-black leading-6 text-slate-900">{a.label}</span>
                      <span className="mt-0.5 block text-xs font-bold leading-5 text-slate-500">{a.description}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {active ? (
        <OperationFormModal
          action={active}
          record={record}
          onClose={() => setActive(null)}
          onDone={onDone}
        />
      ) : null}
    </Card>
  );
}

function fieldDefault(field: OperationField, record: AnyRecord): string {
  if (field.prefill && record[field.prefill] != null) return String(record[field.prefill]);
  return field.default ?? "";
}

function OperationFormModal({
  action,
  record,
  onClose,
  onDone,
}: {
  action: AdminAction;
  record: AnyRecord;
  onClose: () => void;
  onDone?: () => void | Promise<void>;
}) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const f of action.fields) init[f.name] = fieldDefault(f, record);
    return init;
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; pending?: boolean; message: string } | null>(null);

  const set = (name: string, v: string) => setValues((prev) => ({ ...prev, [name]: v }));

  async function submit() {
    // اعتبارسنجیِ فیلدهای اجباری در کلاینت
    for (const f of action.fields) {
      if (f.required && !String(values[f.name] ?? "").trim()) {
        setResult({ ok: false, message: `«${f.label}» الزامی است.` });
        return;
      }
    }
    setBusy(true);
    setResult(null);
    try {
      const payload = { ...(action.context?.(record) ?? {}), ...values };
      const res = await fetch("/api/admin/op", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: action.op, payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status === "error") {
        setResult({ ok: false, message: data.error ?? "اجرای عملیات ناموفق بود." });
      } else {
        const pending = res.status === 202 || data.status === "pending_approval" || Boolean(data?.data?.pendingApproval);
        setResult({ ok: true, pending, message: data.message ?? (pending ? "برای تأیید ادمین دوم ثبت شد." : "انجام شد.") });
        if (!pending) await onDone?.();
      }
    } catch {
      setResult({ ok: false, message: "ارتباط با سرور برقرار نشد." });
    } finally {
      setBusy(false);
    }
  }

  const done = result?.ok;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true">
      <button aria-label="بستن" className="absolute inset-0" onClick={onClose} />
      <div className="relative flex max-h-[calc(100dvh-48px)] w-full max-w-[520px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 p-4">
          <div className="min-w-0">
            <p className="text-xs font-black text-violet-700">عملیات</p>
            <h2 className="mt-1 text-lg font-black text-slate-950">{action.label}</h2>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-400">{action.description}</p>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 admin-scrollbar">
          {action.confirm ? (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {action.confirm}
            </div>
          ) : null}

          {done ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <span className={`grid h-14 w-14 place-items-center rounded-full ring-1 ${result?.pending ? "bg-amber-50 text-amber-600 ring-amber-100" : "bg-emerald-50 text-emerald-600 ring-emerald-100"}`}>
                {result?.pending ? <AlertTriangle className="h-7 w-7" /> : <CheckCircle2 className="h-7 w-7" />}
              </span>
              <p className={`text-sm font-black ${result?.pending ? "text-amber-700" : "text-emerald-700"}`}>{result?.message}</p>
              <p className="text-xs font-bold text-slate-400">
                {result?.pending ? "تا تأیید ادمین دوم هیچ تغییری روی دادهٔ واقعی اعمال نشده است." : "تغییرات روی دادهٔ واقعی اعمال شد."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {action.fields.map((f) => (
                <label key={f.name} className="block">
                  <span className="mb-1.5 block text-xs font-black text-slate-500">
                    {f.label}{f.required ? <span className="text-rose-500"> *</span> : null}
                  </span>
                  {f.type === "textarea" ? (
                    <textarea value={values[f.name] ?? ""} onChange={(e) => set(f.name, e.target.value)} className="admin-textarea" placeholder={f.placeholder} />
                  ) : f.type === "select" ? (
                    <select value={values[f.name] ?? ""} onChange={(e) => set(f.name, e.target.value)} className="admin-select">
                      {(f.options ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  ) : f.type === "amount" ? (
                    <MoneyInput
                      value={values[f.name] ?? ""}
                      onValueChange={(value) => set(f.name, value)}
                      className="admin-input"
                      placeholder={f.placeholder}
                    />
                  ) : (
                    <input
                      value={values[f.name] ?? ""}
                      onChange={(e) => set(f.name, e.target.value)}
                      inputMode={f.type === "amount" || f.type === "number" ? "numeric" : undefined}
                      className="admin-input"
                      placeholder={f.placeholder}
                    />
                  )}
                  {f.help ? <span className="mt-1 block text-[11px] font-bold text-slate-400">{f.help}</span> : null}
                </label>
              ))}
              {result && !result.ok ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-black text-rose-700">{result.message}</div>
              ) : null}
            </div>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 p-4">
          {done ? (
            <Button className="w-full" onClick={onClose}>بستن</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={onClose} disabled={busy}>انصراف</Button>
              <Button onClick={submit} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {action.submitLabel ?? "اجرا"}
              </Button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
