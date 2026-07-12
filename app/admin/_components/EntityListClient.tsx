"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminTable, AdminToast, Badge, Button, Card, DecisionDrawer, EmptyState, FilterBar, MetricCard, PageHeader, PermissionNotice, RiskBadge, StatusBadge } from "./AdminPrimitives";
import { getRisk, getStatus, routeBySlug, type AnyRecord } from "../_lib/admin-config";
import type { EntityKind } from "../_data/ravaj-template-db";

export function EntityListClient({ slug }: { slug: string }) {
  const config = routeBySlug[slug];
  const entity = config.entity as EntityKind;
  const [rows, setRows] = useState<AnyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [risk, setRisk] = useState("all");
  const [selected, setSelected] = useState<AnyRecord | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(50);
  const [total, setTotal] = useState(0);
  const [message, setMessage] = useState<{ type: "ok" | "error" | "warning"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (query.trim()) params.set("q", query.trim());
      if (status !== "all") params.set("status", status);
      if (risk !== "all") params.set("risk", risk);
      const res = await fetch(`/api/admin/${slug}?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "خطا در دریافت داده");
      setRows(json.data ?? []);
      setTotal(Number(json.total ?? 0));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, query, risk, slug, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, query.trim() ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [load, query]);

  const filtered = rows;
  const criticalCount = filtered.filter((row) => getRisk(row) === "critical" || getRisk(row) === "high").length;
  const queueCount = filtered.filter((row) => ["open", "pending_review", "pending_finance_review", "in_review", "requested", "flagged"].some((value) => getStatus(row).includes(value))).length;
  const doneCount = filtered.filter((row) => ["approved", "published", "paid", "completed", "resolved", "sent", "verified"].some((value) => getStatus(row).includes(value))).length;
  const blockedCount = filtered.filter((row) => ["blocked", "paused", "suspicious", "failed", "rejected", "escalated"].some((value) => getStatus(row).includes(value))).length;

  async function submitDecision(payload: AnyRecord) {
    try {
      setMessage(null);
      const res = await fetch("/api/admin/actions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || json?.message || "ثبت تصمیم ناموفق بود");
      const pendingApproval = res.status === 202 || Boolean(json?.data?.pendingApproval || json?.data?.approvalId);
      setMessage({
        type: pendingApproval ? "warning" : "ok",
        text: json?.message || (pendingApproval
          ? "تصمیم حساس برای تأیید ادمین دوم ثبت شد و هنوز اجرا نشده است."
          : "تصمیم با موفقیت ثبت شد و در Audit ذخیره شد."),
      });
      if (!pendingApproval) await load();
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "ثبت تصمیم ناموفق بود" });
    }
  }

  return (
    <div>
      <PageHeader
        title={config.title}
        description={config.description}
        badge={config.badge}
        action={<div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={load}>به‌روزرسانی</Button><Button onClick={() => rows[0] && setSelected(rows[0])}>{config.primaryAction ?? "تصمیم جدید"}</Button></div>}
      />
      <PermissionNotice critical={config.critical} />
      <AdminToast message={message} onClose={() => setMessage(null)} />
      <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="کل آیتم‌ها" value={total} description="نتیجه واقعی سمت سرور" />
        <MetricCard title="صف فعال" value={queueCount} description="نیازمند بررسی یا اقدام" tone="amber" />
        <MetricCard title="ریسک بالا" value={criticalCount} description="High/Critical برای Trust یا مالی" tone={criticalCount ? "rose" : "emerald"} />
        <MetricCard title="مسدود/متوقف" value={blockedCount} description="نیازمند Escalation یا تصمیم" tone={blockedCount ? "rose" : "slate"} />
      </div>

      <ListWorkbench slug={slug} rows={filtered} queueCount={queueCount} doneCount={doneCount} blockedCount={blockedCount} onPick={setSelected} />
      <FilterBar
        query={query}
        onQuery={(value) => { setQuery(value); setPage(1); }}
        status={status}
        onStatus={(value) => { setStatus(value); setPage(1); }}
        risk={risk}
        onRisk={(value) => { setRisk(value); setPage(1); }}
      />

      {loading ? <div className="rounded-2xl bg-white p-10 text-center text-sm font-black text-slate-400">در حال دریافت داده‌ها…</div> : null}
      {error ? <div className="rounded-2xl bg-rose-50 p-4 text-sm font-black text-rose-700">{error}</div> : null}
      {!loading && !error ? filtered.length ? <AdminTable entity={entity} slug={slug} rows={filtered} onAction={setSelected} /> : <EmptyState title="آیتمی برای نمایش وجود ندارد" description="فیلترها را تغییر بده." action={<Button variant="secondary" onClick={() => { setQuery(""); setStatus("all"); setRisk("all"); setPage(1); }}>پاک‌کردن فیلتر</Button>} /> : null}
      {!loading && !error && total > 0 ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-100">
          <span className="text-xs font-black text-slate-500">صفحه {page} از {Math.max(1, Math.ceil(total / pageSize))} — نمایش {rows.length} از {total}</span>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1}>قبلی</Button>
            <Button variant="secondary" onClick={() => setPage((value) => value + 1)} disabled={page * pageSize >= total}>بعدی</Button>
          </div>
        </div>
      ) : null}
      <DecisionDrawer open={!!selected} onClose={() => setSelected(null)} entity={entity} record={selected} onSubmit={submitDecision} />
    </div>
  );
}

function ListWorkbench({ slug, rows, queueCount, doneCount, blockedCount, onPick }: { slug: string; rows: AnyRecord[]; queueCount: number; doneCount: number; blockedCount: number; onPick: (row: AnyRecord) => void }) {
  const firstCritical = rows.find((row) => ["critical", "high"].includes(getRisk(row))) ?? rows[0];
  const savedViews = [
    ["نیازمند اقدام", queueCount, "pending_review / open / flagged"],
    ["پرریسک", rows.filter((r) => ["critical", "high"].includes(getRisk(r))).length, "high + critical"],
    ["متوقف/مسدود", blockedCount, "blocked / paused / suspicious"],
    ["تکمیل‌شده", doneCount, "approved / paid / resolved"],
  ] as const;
  const statusBuckets = bucketStatuses(rows);

  return (
    <Card className="mb-4 overflow-hidden">
      <div className="border-b border-slate-100 bg-white p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <p className="text-sm font-black text-slate-950">Workbench عملیاتی این ماژول</p>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">Saved View، Snapshot وضعیت، Bulk-safe action و لینک مستقیم به Detail برای کنترل صفحه‌به‌صفحه.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="violet">{slug}</Badge>
            <Badge tone="emerald">API فعال</Badge>
            <Badge tone="amber">Audit-ready</Badge>
          </div>
        </div>
      </div>
      <div className="grid gap-4 p-4 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {savedViews.map(([title, count, desc]) => (
              <div key={title} className="rounded-3xl border border-slate-100 bg-slate-50 p-3">
                <p className="text-[11px] font-black text-slate-400">{desc}</p>
                <div className="mt-2 flex items-center justify-between gap-3"><span className="text-sm font-black text-slate-800">{title}</span><Badge tone={count ? "violet" : "slate"}>{count}</Badge></div>
              </div>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {statusBuckets.map(([status, count]) => <div key={status} className="flex items-center justify-between rounded-2xl bg-white p-3 ring-1 ring-slate-100"><StatusBadge status={status} /><span className="text-sm font-black text-slate-800">{count}</span></div>)}
          </div>
        </div>
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-black text-amber-900">اکشن پیشنهادی</p>
          <p className="mt-2 text-xs font-bold leading-6 text-amber-800">برای اکشن‌های حساس Bulk Action مستقیم نداریم؛ تصمیم باید تک‌به‌تک با دلیل، Evidence و Audit ثبت شود.</p>
          {firstCritical ? <div className="mt-3 rounded-2xl bg-white p-3"><div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-black text-slate-800">{firstCritical.title ?? firstCritical.name ?? firstCritical.id}</p><RiskBadge risk={getRisk(firstCritical)} /></div><div className="mt-3 flex gap-2"><Link href={`/admin/${slug}/${firstCritical.id}`} className="inline-flex h-8 items-center rounded-xl bg-slate-100 px-3 text-xs font-black text-slate-700">Detail</Link><Button size="sm" onClick={() => onPick(firstCritical)}>تصمیم</Button></div></div> : null}
        </div>
      </div>
    </Card>
  );
}

function bucketStatuses(rows: AnyRecord[]): Array<[string, number]> {
  const map = new Map<string, number>();
  rows.forEach((row) => map.set(getStatus(row), (map.get(getStatus(row)) ?? 0) + 1));
  const values = Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return values.length ? values : [["empty", 0]];
}
