"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminTable, AdminToast, AuditDetailDrawer, AuditLogTable, Button, DecisionDrawer, EmptyState, FilterBar, MetricCard, PageHeader, PermissionNotice } from "./AdminPrimitives";
import { AdminPagination } from "./AdminPagination";
import { useDebouncedValue } from "../_hooks/useDebouncedValue";
import { getRisk, getStatus, routeBySlug, type AnyRecord } from "../_lib/admin-config";
import type { EntityKind } from "../_data/ravaj-template-db";
import { submitAdminDecisionRequest } from "../_lib/admin-decision-client";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { RefreshCw } from "lucide-react";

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
  const debouncedQuery = useDebouncedValue(query.trim(), 300);
  const [message, setMessage] = useState<{ type: "ok" | "error" | "warning"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (debouncedQuery) params.set("q", debouncedQuery);
      if (status !== "all") params.set("status", status);
      if (risk !== "all") params.set("risk", risk);
      const res = await fetch(`/api/admin/${slug}?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "خطا در دریافت داده");
      setRows(json.data ?? []);
      const nextTotal = Number(json.total ?? 0);
      setTotal(nextTotal);
      const nextPageCount = Math.max(1, Math.ceil(nextTotal / pageSize));
      if (page > nextPageCount) setPage(nextPageCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, page, pageSize, risk, slug, status]);

  useEffect(() => scheduleEffectTask(load), [load]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  const criticalCount = rows.filter((row) => getRisk(row) === "critical" || getRisk(row) === "high").length;
  const queueCount = rows.filter((row) => ["open", "pending_review", "pending_finance_review", "in_review", "requested", "flagged"].some((value) => getStatus(row).includes(value))).length;
  const blockedCount = rows.filter((row) => ["blocked", "paused", "suspicious", "failed", "rejected", "escalated"].some((value) => getStatus(row).includes(value))).length;

  async function submitDecision(payload: AnyRecord) {
    try {
      setMessage(null);
      const res = await submitAdminDecisionRequest(payload);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || json?.message || "ثبت تصمیم ناموفق بود");
      const pendingApproval = res.status === 202 || Boolean(json?.data?.pendingApproval || json?.data?.approvalId);
      setMessage({
        type: pendingApproval ? "warning" : "ok",
        text: json?.message || (pendingApproval
          ? "تصمیم برای تأیید دوم ثبت شد و هنوز اجرا نشده است."
          : "تصمیم ثبت شد و در Audit قابل پیگیری است."),
      });
      if (!pendingApproval) await load();
      return true;
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "ثبت تصمیم ناموفق بود" });
      return false;
    }
  }

  return (
    <div>
      <PageHeader
        title={config.title}
        description={config.description}
        badge={config.badge}
        action={<div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={load}><RefreshCw className="h-4 w-4" /> به‌روزرسانی</Button>{rows[0] && entity !== "organizations" ? <Button onClick={() => setSelected(rows[0])}>{config.primaryAction ?? "ثبت تصمیم"}</Button> : null}</div>}
      />
      <PermissionNotice critical={config.critical} />
      <AdminToast message={message} onClose={() => setMessage(null)} />

      {entity === "auditLogs" ? (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard title="کل رویدادها" value={total} description="تعداد رویدادهای ثبت‌شده" />
          <MetricCard title="نمایش این صفحه" value={rows.length} description="آخرین رویدادهای بازیابی‌شده" tone="violet" />
          <MetricCard title="هدف بررسی" value="قبل ← بعد" description="تغییرات قابل فهم برای ادمین" tone="emerald" />
        </div>
      ) : (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard title="کل آیتم‌ها" value={total} description="تعداد نتایج این بخش" />
          <MetricCard title="نیازمند اقدام" value={queueCount} description="در انتظار بررسی یا پاسخ" tone="amber" />
          <MetricCard title="ریسک بالا" value={criticalCount} description="High / Critical" tone={criticalCount ? "rose" : "emerald"} />
          <MetricCard title="متوقف یا مسدود" value={blockedCount} description="نیازمند تصمیم یا پیگیری" tone={blockedCount ? "rose" : "slate"} />
        </div>
      )}

      <FilterBar
        query={query}
        onQuery={(value) => { setQuery(value); setPage(1); }}
        status={status}
        onStatus={(value) => { setStatus(value); setPage(1); }}
        risk={risk}
        onRisk={(value) => { setRisk(value); setPage(1); }}
        mode={entity === "auditLogs" ? "audit" : "default"}
      />

      {loading ? <ListLoadingState /> : null}
      {error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-black text-rose-800">{error}</div> : null}
      {!loading && !error ? rows.length ? (entity === "auditLogs" ? <AuditLogTable rows={rows} onAction={setSelected} /> : <AdminTable entity={entity} slug={slug} rows={rows} onAction={setSelected} />) : <EmptyState title="آیتمی برای نمایش وجود ندارد" description="فیلترها را تغییر دهید یا بعداً دوباره بررسی کنید." action={<Button variant="secondary" onClick={() => { setQuery(""); setStatus("all"); setRisk("all"); setPage(1); }}>پاک‌کردن فیلترها</Button>} /> : null}
      {!error ? <AdminPagination page={safePage} pageSize={pageSize} total={total} disabled={loading} onPageChange={setPage} /> : null}
      {entity === "auditLogs" ? <AuditDetailDrawer open={!!selected} onClose={() => setSelected(null)} log={selected} /> : <DecisionDrawer open={!!selected} onClose={() => setSelected(null)} entity={entity} record={selected} onSubmit={submitDecision} />}
    </div>
  );
}

function ListLoadingState() {
  return (
    <div className="admin-card overflow-hidden" aria-busy="true" aria-label="در حال دریافت داده‌ها">
      <div className="h-12 animate-pulse border-b border-slate-100 bg-slate-100/70" />
      <div className="space-y-3 p-4">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-12 animate-pulse rounded-xl bg-slate-100" />)}</div>
    </div>
  );
}
