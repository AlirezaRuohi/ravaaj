"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Clock3,
  CreditCard,
  MessageSquareWarning,
  Package,
  RefreshCw,
  ShieldAlert,
  Users,
  WalletCards,
} from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { entityDisplayName, formatMoney, type AnyRecord } from "../_lib/admin-config";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { Badge, Button, Card, MetricCard, PageHeader, RiskBadge, StatusBadge, cn } from "./AdminPrimitives";

type DashboardData = {
  queue?: number;
  risk?: number;
  campaignAmount?: number;
  finance?: number;
  products?: number;
  complaints?: number;
  queues?: AnyRecord[];
};

type Shortcut = { slug: string; title: string; description: string; icon: ComponentType<{ className?: string }>; count?: number; tone?: "violet" | "amber" | "rose" | "slate" };

export function DashboardClient() {
  const [db, setDb] = useState<DashboardData | null>(null);
  const [allowedSlugs, setAllowedSlugs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error ?? json?.message ?? "دریافت وضعیت پنل ناموفق بود.");
      setDb(json.data ?? {});
      setAllowedSlugs(json.meta?.allowedSlugs ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "دریافت وضعیت پنل ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(loadDashboard), [loadDashboard]);

  const metrics = useMemo(() => ({
    queue: Number(db?.queue ?? 0),
    risk: Number(db?.risk ?? 0),
    revenue: Number(db?.campaignAmount ?? 0),
    finance: Number(db?.finance ?? 0),
    products: Number(db?.products ?? 0),
    complaints: Number(db?.complaints ?? 0),
  }), [db]);

  const shortcuts = useMemo<Shortcut[]>(() => {
    const items: Shortcut[] = [
      { slug: "queues", title: "صف‌های کاری", description: "آیتم‌های نیازمند اقدام", icon: Clock3, count: metrics.queue, tone: metrics.queue ? "amber" : "slate" },
      { slug: "risks", title: "اعتماد و ایمنی", description: "پرچم‌های ریسک بالا", icon: ShieldAlert, count: metrics.risk, tone: metrics.risk ? "rose" : "slate" },
      { slug: "payments", title: "عملیات مالی", description: "پرداخت، بازپرداخت و تسویه", icon: CreditCard, count: metrics.finance, tone: metrics.finance ? "amber" : "slate" },
      { slug: "complaints", title: "شکایت‌ها", description: "پرونده‌های باز پشتیبانی", icon: MessageSquareWarning, count: metrics.complaints, tone: metrics.complaints ? "rose" : "slate" },
      { slug: "products", title: "محصولات", description: "بررسی و مدیریت محتوا", icon: Package, count: metrics.products, tone: "violet" },
      { slug: "users", title: "کاربران", description: "پرونده کامل و دسترسی‌ها", icon: Users, tone: "slate" },
    ];

    return items.filter((item) => allowedSlugs.includes(item.slug));
  }, [allowedSlugs, metrics]);

  if (loading) return <DashboardSkeleton />;
  if (error) {
    return (
      <div>
        <PageHeader title="مرکز عملیات" description="نمای روزانه برای تصمیم‌های مهم، صف‌های کاری، ریسک، مالی و وضعیت محتوای رواج." badge="امروز" />
        <Card className="border-rose-200 bg-rose-50 p-5" role="alert">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="text-sm font-black text-rose-800">اطلاعات پنل دریافت نشد</p><p className="mt-1 text-xs font-bold leading-6 text-rose-700">{error}</p></div>
            <Button variant="secondary" onClick={loadDashboard}><RefreshCw className="h-4 w-4" /> تلاش دوباره</Button>
          </div>
        </Card>
      </div>
    );
  }

  const primaryHref = allowedSlugs.includes("queues") ? "/admin/queues" : allowedSlugs[0] ? `/admin/${allowedSlugs[0]}` : "/admin";
  const primaryLabel = allowedSlugs.includes("queues") ? "مشاهده صف‌های کاری" : "رفتن به اولین بخش مجاز";

  return (
    <div>
      <PageHeader
        title="مرکز عملیات"
        description="نمای روزانه برای تصمیم‌های مهم، صف‌های کاری، ریسک، مالی و وضعیت محتوای رواج."
        badge="امروز"
        action={<div className="flex flex-wrap items-center gap-2"><Button variant="secondary" onClick={loadDashboard}><RefreshCw className="h-4 w-4" /> به‌روزرسانی</Button><Link href={primaryHref} className="admin-primary-link">{primaryLabel}<ArrowLeft className="h-4 w-4" /></Link></div>}
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <MetricCard title="صف‌های باز" value={metrics.queue} description="نیازمند بررسی یا تخصیص" icon={<Clock3 className="h-5 w-5" />} />
        <MetricCard title="ریسک بالا" value={metrics.risk} description="پرچم‌های ریسک بالا و بحرانی" tone="rose" icon={<AlertTriangle className="h-5 w-5" />} />
        <MetricCard title="جذب همراهی" value={formatMoney(metrics.revenue)} description="مبلغ ثبت‌شده همراهی‌ها" tone="emerald" icon={<BarChart3 className="h-5 w-5" />} />
        <MetricCard title="کار مالی فوری" value={metrics.finance} description="پرداخت، بازپرداخت و تسویه" tone="amber" icon={<WalletCards className="h-5 w-5" />} />
        <MetricCard title="محصولات" value={metrics.products} description="آیتم‌های موجود در سیستم" tone="slate" icon={<Package className="h-5 w-5" />} />
        <MetricCard title="شکایت باز" value={metrics.complaints} description="نیازمند رسیدگی پشتیبانی" tone="rose" icon={<MessageSquareWarning className="h-5 w-5" />} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-hidden">
          <div className="admin-section-heading">
            <div>
              <h2>اولویت‌های امروز</h2>
              <p>صف‌هایی که بهتر است زودتر بررسی شوند.</p>
            </div>
            <Badge tone="violet">{(db?.queues ?? []).length} آیتم</Badge>
          </div>
          <div className="divide-y divide-slate-100">
            {(db?.queues ?? []).slice(0, 8).length ? (db?.queues ?? []).slice(0, 8).map((q: AnyRecord) => (
              <Link key={q.id} href={`/admin/queues/${q.id}`} className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:px-5">
                <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", q.riskLevel === "critical" || q.riskLevel === "high" ? "bg-rose-500" : q.riskLevel === "medium" ? "bg-amber-500" : "bg-emerald-500")} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="min-w-0 truncate text-sm font-black text-slate-900">{entityDisplayName(q)}</p>
                    <RiskBadge risk={q.riskLevel} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-400">
                    <span>{q.queueType ?? "صف عمومی"}</span><span aria-hidden="true">•</span><span>{q.assignedTeam ?? "بدون تیم"}</span><StatusBadge status={q.status} />
                  </div>
                </div>
                <ArrowLeft className="h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-violet-600" />
              </Link>
            )) : <div className="px-5 py-10 text-center text-sm font-bold text-slate-500">در حال حاضر صف فوری ثبت نشده است.</div>}
          </div>
          {allowedSlugs.includes("queues") ? <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5"><Link href="/admin/queues" className="inline-flex items-center gap-2 text-xs font-black text-violet-700 hover:text-violet-900">مشاهده همه صف‌ها <ArrowLeft className="h-4 w-4" /></Link></div> : null}
        </Card>

        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="admin-section-heading"><div><h2>دسترسی سریع</h2><p>بخش‌های پرکاربرد همین شیفت.</p></div></div>
            <div className="grid gap-1.5 p-2.5">
              {shortcuts.map((item) => <ShortcutRow key={item.slug} {...item} />)}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><ShieldAlert className="h-4 w-4" /></span>
              <div className="min-w-0">
                <h2 className="text-sm font-black text-slate-900">تصمیم‌های حساس</h2>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">عملیات حساس با دلیل، ثبت ممیزی و در موارد تعریف‌شده با تأیید دوم انجام می‌شوند.</p>
                {allowedSlugs.includes("approvals") ? <Link href="/admin/approvals" className="mt-3 inline-flex items-center gap-1.5 text-xs font-black text-violet-700">مشاهده تأییدهای در انتظار <ArrowLeft className="h-3.5 w-3.5" /></Link> : null}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function ShortcutRow({ slug, title, description, icon: Icon, count, tone = "slate" }: Shortcut) {
  const countTone = tone === "rose" ? "rose" : tone === "amber" ? "amber" : tone === "violet" ? "violet" : "slate";
  return (
    <Link href={`/admin/${slug}`} className="group flex min-h-14 items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-slate-50">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 transition-colors group-hover:bg-violet-50 group-hover:text-violet-700"><Icon className="h-4 w-4" /></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-black text-slate-800">{title}</span><span className="mt-0.5 block truncate text-[11px] font-bold text-slate-400">{description}</span></span>
      {typeof count === "number" ? <Badge tone={countTone}>{count}</Badge> : <ArrowLeft className="h-4 w-4 shrink-0 text-slate-300" />}
    </Link>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-label="در حال آماده‌سازی داشبورد" aria-busy="true">
      <div className="mb-5 h-28 animate-pulse rounded-2xl bg-slate-200/70" />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">{Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-28 animate-pulse rounded-2xl bg-slate-200/60" />)}</div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]"><div className="h-96 animate-pulse rounded-2xl bg-slate-200/60" /><div className="h-72 animate-pulse rounded-2xl bg-slate-200/60" /></div>
    </div>
  );
}

