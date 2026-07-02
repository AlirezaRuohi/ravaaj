"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, BarChart3, Clock, Database, Landmark, MessageSquareWarning, Palette, ShieldCheck, WalletCards } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { adminRoutes, entityDisplayName, formatMoney, type AnyRecord } from "../_lib/admin-config";
import { Badge, Card, MetricCard, PageHeader, RiskBadge, StatusBadge } from "./AdminPrimitives";

export function DashboardClient() {
  const [db, setDb] = useState<any>(null);
  const [allowedSlugs, setAllowedSlugs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/db", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        setDb(json.data);
        setAllowedSlugs(json.meta?.allowedSlugs ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const metrics = useMemo(() => {
    const products = db?.products ?? [];
    const campaigns = db?.campaigns ?? [];
    const manualPayments = db?.manualPayments ?? [];
    const refunds = db?.refunds ?? [];
    const settlements = db?.settlements ?? [];
    const complaints = db?.complaints ?? [];
    return {
      queue: db?.reviewQueues?.filter((q: AnyRecord) => ["open", "assigned", "in_review", "escalated"].includes(q.status)).length ?? 0,
      risk: db?.riskFlags?.filter((r: AnyRecord) => ["high", "critical"].includes(r.severity)).length ?? 0,
      revenue: campaigns.reduce((sum: number, item: AnyRecord) => sum + (item.currentAmount ?? 0), 0),
      finance: manualPayments.filter((p: AnyRecord) => p.status === "pending_finance_review" || p.status === "suspicious").length + refunds.filter((r: AnyRecord) => ["requested", "in_review"].includes(r.status)).length + settlements.filter((s: AnyRecord) => ["pending", "paused", "blocked"].includes(s.status)).length,
      products: products.length,
      complaints: complaints.filter((c: AnyRecord) => ["open", "escalated", "in_review"].includes(c.status)).length,
    };
  }, [db]);

  if (loading) return <div className="rounded-3xl bg-white p-10 text-center text-sm font-black text-slate-400">در حال آماده‌سازی Command Center...</div>;

  const primaryHref = allowedSlugs.includes("queues") ? "/admin/queues" : allowedSlugs[0] ? `/admin/${allowedSlugs[0]}` : "/admin";
  const primaryLabel = allowedSlugs.includes("queues") ? "رفتن به صف‌ها" : "اولین بخش مجاز";

  return (
    <div>
      <PageHeader
        title="داشبورد عملیات رواج"
        description="مرکز کنترل روزانه برای صف‌ها، پرداخت، بازپرداخت، تسویه، شکایت، Trust & Safety و Audit."
        badge="عملیات ادمین"
        action={<Link href={primaryHref} className="inline-flex h-10 items-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white shadow-lg shadow-violet-100">{primaryLabel} <ArrowLeft className="h-4 w-4" /></Link>}
      />

      <div className="mb-5 grid gap-3 md:grid-cols-2 2xl:grid-cols-6">
        <MetricCard title="صف‌های باز" value={metrics.queue} description="SLA، Assignment و Locking" icon={<Clock className="h-5 w-5" />} />
        <MetricCard title="ریسک بالا" value={metrics.risk} description="Trust & Safety" tone="rose" icon={<AlertTriangle className="h-5 w-5" />} />
        <MetricCard title="جذب کمپین" value={formatMoney(metrics.revenue)} description="درآمد در انتظار شناسایی" tone="emerald" icon={<BarChart3 className="h-5 w-5" />} />
        <MetricCard title="کار مالی فوری" value={metrics.finance} description="پرداخت، Refund، تسویه" tone="amber" icon={<WalletCards className="h-5 w-5" />} />
        <MetricCard title="محصولات" value={metrics.products} description="Review، رسانه، Diff" tone="slate" icon={<Database className="h-5 w-5" />} />
        <MetricCard title="شکایت باز" value={metrics.complaints} description="Complaint / Enforcement" tone="rose" icon={<MessageSquareWarning className="h-5 w-5" />} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_370px]">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/75 px-4 py-3">
            <div>
              <p className="text-base font-black text-slate-950">صف‌های حیاتی امروز</p>
              <p className="mt-1 text-xs font-bold text-slate-400">هر آیتم باید owner، SLA، risk و مسیر تصمیم داشته باشد.</p>
            </div>
            <Badge tone="violet">Queue Health</Badge>
          </div>
          <div className="grid gap-3 p-4 lg:grid-cols-2">
            {(db?.reviewQueues ?? []).slice(0, 8).map((q: AnyRecord) => (
              <Link key={q.id} href={`/admin/queues/${q.id}`} className="group rounded-3xl border border-slate-100 bg-white p-3 shadow-sm transition hover:border-violet-200 hover:bg-violet-50/50">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-slate-900">{entityDisplayName(q)}</p>
                    <p className="mt-1 text-xs font-bold text-slate-400">{q.id} · {q.queueType}</p>
                  </div>
                  <RiskBadge risk={q.riskLevel} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2"><StatusBadge status={q.status} /><Badge tone={q.priority === "critical" ? "rose" : "amber"}>{q.slaStatus}</Badge><Badge>{q.assignedTeam}</Badge></div>
              </Link>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-4">
            <div className="mb-4 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-violet-700" /><h2 className="text-base font-black text-slate-950">Production Gates</h2></div>
            <div className="space-y-2 text-sm font-bold text-slate-600">
              <Gate label="Design System و Layout" done />
              <Gate label="سرویس‌های عملیاتی" done />
              <Gate label="Decision + Audit" done />
              <Gate label="RBAC واقعی" done />
              <Gate label="DB، Backup، Monitoring" />
            </div>
          </Card>
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-br from-violet-700 to-fuchsia-600 p-4 text-white">
              <Palette className="h-5 w-5" />
              <h2 className="mt-2 text-base font-black">حس بصری رواج</h2>
              <p className="mt-1 text-xs font-bold leading-6 text-violet-100">فضای روشن، کارت‌های نرم، بنفش/طلایی و تصمیم‌محوری به‌جای داشبورد شلوغ.</p>
            </div>
            <div className="p-4 text-xs font-bold leading-6 text-slate-500">این نسخه UI را به سند نزدیک‌تر کرده: Sidebar ثابت، Topbar، FilterBar، AdminTable، Detail Header، Right Rail و DecisionDrawer استاندارد.</div>
          </Card>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        {allowedSlugs.includes("roles") ? <ModuleCard icon={<Database className="h-5 w-5" />} title="مدل داده" description="مدل داده قابل Migration شامل موجودیت‌های عملیاتی، مالی، اعتماد، رشد، Audit و تنظیمات." href="/api/admin/db" /> : null}
        {allowedSlugs.includes("ledger") ? <ModuleCard icon={<Landmark className="h-5 w-5" />} title="مالی و Ledger" description="پرداخت، Manual Payment، Refund، Settlement، Reconciliation و Ledger." href="/admin/ledger" /> : null}
        {allowedSlugs.includes("reports") ? <ModuleCard icon={<BarChart3 className="h-5 w-5" />} title="گزارش و سلامت عملیات" description="Saved Views، KPIهای عملیات، Audit، Sensitive Logs و Incident Response." href="/admin/reports" /> : null}
      </div>

      <Card className="mt-4 p-4">
        <div className="mb-3 flex items-center gap-2"><Database className="h-5 w-5 text-violet-700" /><h2 className="text-base font-black text-slate-950">نقشه صفحات پنل</h2></div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {adminRoutes.filter((route) => allowedSlugs.includes(route.slug)).map((route) => <Link key={route.slug} href={`/admin/${route.slug}`} className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3 transition hover:border-violet-200 hover:bg-violet-50"><div className="min-w-0"><p className="truncate text-sm font-black text-slate-800">{route.title}</p><p className="truncate text-xs font-bold text-slate-400">{route.group}</p></div><ArrowLeft className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-violet-700" /></Link>)}
        </div>
      </Card>
    </div>
  );
}

function Gate({ label, done }: { label: string; done?: boolean }) {
  return <div className="flex items-center justify-between rounded-2xl bg-slate-50 p-2"><span>{label}</span><Badge tone={done ? "emerald" : "amber"}>{done ? "آماده" : "نیازمند تکمیل"}</Badge></div>;
}

function ModuleCard({ icon, title, description, href }: { icon: ReactNode; title: string; description: string; href: string }) {
  return <Link href={href} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-[0_12px_30px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50"><div className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700">{icon}</div><h3 className="mt-3 text-base font-black text-slate-950">{title}</h3><p className="mt-2 text-sm font-bold leading-7 text-slate-500">{description}</p></Link>;
}
