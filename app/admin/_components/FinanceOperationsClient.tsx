"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, RefreshCcw, ShieldAlert, WalletCards } from "lucide-react";
import { Badge, Button, Card, EmptyState, MetricCard, PageHeader, PermissionNotice, StatusBadge } from "./AdminPrimitives";
import { formatMoney, getStatus, type AnyRecord } from "../_lib/admin-config";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type FinanceSlug = "payments" | "refunds" | "settlements";

const copy: Record<FinanceSlug, { title: string; description: string; amount: string }> = {
  payments: { title: "مرکز عملیات پرداخت", description: "تراکنش، مرجع درگاه، تطبیق و اثر مالی هر پرداخت", amount: "مبلغ تراکنش" },
  refunds: { title: "مرکز Refund و بازگشت وجه", description: "دلیل، مبلغ، روش برگشت و وضعیت پردازش Refund", amount: "مبلغ بازگشت" },
  settlements: { title: "مرکز تسویه حساب‌ها", description: "مبلغ تأمین مالی، کارمزد، هزینه ارسال و مبلغ نهایی پرداخت به مالک Workspace", amount: "مبلغ پرداخت نهایی" },
};

function number(value: unknown) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function FinanceOperationsClient({ slug }: { slug: FinanceSlug }) {
  const [rows, setRows] = useState<AnyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/admin/${slug}?pageSize=250`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "دریافت داده مالی ناموفق بود.");
      setRows(Array.isArray(payload.data) ? payload.data : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "دریافت داده مالی ناموفق بود.");
    } finally { setLoading(false); }
  }, [slug]);

  useEffect(() => scheduleEffectTask(load), [load]);
  const filtered = useMemo(() => rows.filter((row) => {
    const matchesQuery = !query.trim() || JSON.stringify(row).toLowerCase().includes(query.trim().toLowerCase());
    return matchesQuery && (status === "all" || getStatus(row) === status);
  }), [rows, query, status]);
  const statuses = useMemo(() => [...new Set(rows.map(getStatus).filter(Boolean))], [rows]);
  const total = rows.reduce((sum, row) => sum + number(getStatus(row) === "recovery_due" ? row.recoveryAmount : row.payoutAmount ?? row.netAmount ?? row.amount ?? row.grossAmount), 0);
  const pending = rows.filter((row) => ["created", "pending", "eligible", "requested", "in_review", "processing", "recovery_due"].includes(getStatus(row))).length;
  const failed = rows.filter((row) => ["failed", "rejected", "blocked", "paused", "recovery_due"].includes(getStatus(row))).length;

  return <div>
    <PageHeader title={copy[slug].title} description={copy[slug].description} badge="عملیاتی" action={<Button variant="secondary" onClick={load}><RefreshCcw className="h-4 w-4" />به‌روزرسانی</Button>} />
    <PermissionNotice critical />
    <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      <MetricCard title="کل پرونده‌ها" value={rows.length} description="داده واقعی سامانه" icon={<WalletCards className="h-5 w-5" />} />
      <MetricCard title={copy[slug].amount} value={`${formatMoney(total)} تومان`} description="جمع رکوردهای فعلی" tone="emerald" />
      <MetricCard title="نیازمند اقدام" value={pending} description="صف بررسی مالی" tone={pending ? "amber" : "emerald"} />
      <MetricCard title="متوقف یا ناموفق" value={failed} description="نیازمند بررسی ریسک" tone={failed ? "rose" : "slate"} icon={<ShieldAlert className="h-5 w-5" />} />
    </div>
    <Card className="mb-4 p-4">
      <div className="grid gap-3 md:grid-cols-[1fr_220px]">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجو در شناسه، عنوان، کمپین یا مرجع..." className="admin-input" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="admin-input">
          <option value="all">همه وضعیت‌ها</option>{statuses.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
    </Card>
    {loading ? <Card className="p-10 text-center text-sm font-black text-slate-400">در حال بارگذاری عملیات مالی…</Card> : null}
    {error ? <div className="rounded-2xl bg-rose-50 p-4 text-sm font-black text-rose-700">{error}</div> : null}
    {!loading && !error && !filtered.length ? <EmptyState title="پرونده مالی پیدا نشد" description="فیلترها را تغییر بده." /> : null}
    {!loading && !error && filtered.length ? <Card className="overflow-x-auto">
      <table className="w-full min-w-[900px] text-right text-sm">
        <thead className="bg-slate-50 text-xs font-black text-slate-500"><tr><th className="p-4">پرونده</th><th className="p-4">وضعیت</th><th className="p-4">مبلغ</th><th className="p-4">کمپین / پرداخت</th><th className="p-4">مرجع</th><th className="p-4">عملیات</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{filtered.map((row) => <tr key={String(row.id)} className="hover:bg-violet-50/30">
          <td className="p-4"><p className="font-black text-slate-900">{String(row.title ?? row.id)}</p><p dir="ltr" className="mt-1 text-[11px] font-bold text-slate-400">{String(row.id)}</p></td>
          <td className="p-4"><StatusBadge status={getStatus(row)} /></td>
          <td className="p-4 font-black text-slate-800">{formatMoney(number(getStatus(row) === "recovery_due" ? row.recoveryAmount : row.payoutAmount ?? row.netAmount ?? row.amount ?? row.grossAmount))} تومان</td>
          <td className="p-4"><Badge>{String(row.campaignId ?? row.paymentId ?? "—")}</Badge></td>
          <td className="p-4 text-xs font-bold text-slate-500">{String(row.gatewayRef ?? row.referenceCode ?? row.financialDocumentNumber ?? "—")}</td>
          <td className="p-4"><Link href={`/admin/${slug}/${encodeURIComponent(String(row.id))}`} className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-3 py-2 text-xs font-black text-white">بررسی پرونده<ArrowLeft className="h-4 w-4" /></Link></td>
        </tr>)}</tbody>
      </table>
    </Card> : null}
  </div>;
}
