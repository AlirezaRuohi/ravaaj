"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";

import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

export type OwnerCampaignOrder = {
  id: string;
  amount: number;
  fulfillmentStatus: string;
  recipientName?: string | null;
  recipientPhone?: string | null;
  shippingProvince?: string | null;
  shippingCity?: string | null;
  shippingAddress?: string | null;
  postalCode?: string | null;
  trackingCode?: string | null;
  carrier?: string | null;
  fulfillmentNote?: string | null;
  reward?: { title: string; kind: string; requiresShipping: boolean; shippingCost?: number; pickupInstructions?: string | null; perUserLimit?: number | null } | null;
  payment: { orderCode: string };
};

const statusOptions = [
  ["pending_preparation", "در انتظار آماده‌سازی"],
  ["ready_to_ship", "آماده ارسال"],
  ["shipped", "ارسال‌شده"],
  ["delivered", "تحویل‌شده"],
  ["returned", "برگشتی"],
  ["canceled", "لغوشده"],
  ["digital_ready", "فایل آماده"],
  ["digital_delivered", "دیجیتال تحویل‌شده"],
  ["service_scheduled", "خدمت زمان‌بندی‌شده"],
  ["service_completed", "خدمت انجام‌شده"],
  ["ready_for_pickup", "آماده دریافت حضوری"],
  ["picked_up", "تحویل حضوری انجام شد"],
  ["no_fulfillment_required", "بدون نیاز به تحویل"],
] as const;

export function CampaignOwnerOperations({ campaign }: { campaign: { slug: string; lifecycleStatus?: string } }) {
  const [orders, setOrders] = useState<OwnerCampaignOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("all");
  const [message, setMessage] = useState("");
  const [stopOpen, setStopOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [refundDecision, setRefundDecision] = useState("review");
  const [drafts, setDrafts] = useState<Record<string, Partial<OwnerCampaignOrder>>>({});
  const [savingId, setSavingId] = useState("");

  const loadOrders = useCallback(async (cursor?: string | null, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    if (!append) setMessage("");
    try {
      const query = new URLSearchParams({ limit: "15", status: statusFilter });
      if (cursor) query.set("cursor", cursor);
      const response = await fetch(`/api/campaigns/${encodeURIComponent(campaign.slug)}/orders?${query}`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "دریافت سفارش‌ها ناموفق بود.");
      const incoming = Array.isArray(data.orders) ? data.orders : [];
      setOrders((current) => append ? [...current, ...incoming.filter((row: OwnerCampaignOrder) => !current.some((item) => item.id === row.id))] : incoming);
      setNextCursor(data.nextCursor ?? null);
      setTotal(Number(data.total) || incoming.length);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "دریافت سفارش‌ها ناموفق بود.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [campaign.slug, statusFilter]);

  useEffect(() => scheduleEffectTask(() => loadOrders(null, false)), [loadOrders]);

  const updateDraft = (id: string, patch: Partial<OwnerCampaignOrder>) => {
    setDrafts((current) => ({ ...current, [id]: { ...(current[id] ?? {}), ...patch } }));
  };

  async function saveOrder(order: OwnerCampaignOrder) {
    const draft = drafts[order.id] ?? {};
    const status = String(draft.fulfillmentStatus ?? order.fulfillmentStatus);
    setSavingId(order.id);
    setMessage("");
    try {
      const response = await fetch(`/api/campaigns/${encodeURIComponent(campaign.slug)}/orders/${encodeURIComponent(order.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status,
          trackingCode: draft.trackingCode ?? order.trackingCode ?? "",
          carrier: draft.carrier ?? order.carrier ?? "",
          note: draft.fulfillmentNote ?? order.fulfillmentNote ?? "",
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "به‌روزرسانی سفارش ناموفق بود.");
      if (statusFilter !== "all" && status !== statusFilter) {
        setOrders((current) => current.filter((item) => item.id !== order.id));
        setTotal((value) => Math.max(0, value - 1));
      } else {
        setOrders((current) => current.map((item) => item.id === order.id ? { ...item, ...data.order } : item));
      }
      setDrafts((current) => { const next = { ...current }; delete next[order.id]; return next; });
      setMessage("وضعیت سفارش ذخیره شد و به همراه اطلاع داده شد.");
      showDashboardToast({ type: "success", title: "وضعیت سفارش ذخیره شد", description: "وضعیت تحویل مطابق پاسخ سرور ثبت شد." });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "به‌روزرسانی سفارش ناموفق بود.";
      setMessage(reason);
      showDashboardToast({ type: "error", title: "ذخیره سفارش ناموفق بود", description: reason });
    } finally {
      setSavingId("");
    }
  }

  async function requestStop() {
    if (savingId) return;
    setSavingId("stop-request");
    try {
      const response = await fetch(`/api/campaigns/${encodeURIComponent(campaign.slug)}/stop-request`, {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ reason, refundDecision }),
      });
      const data = await response.json().catch(() => ({})) as { error?: string; message?: string; ok?: boolean };
      if (!response.ok || data.ok === false) throw new Error(data.message || data.error || "ثبت درخواست توقف ناموفق بود.");
      setStopOpen(false);
      setMessage("دریافت همراهی جدید متوقف شد و درخواست برای بررسی ادمین ارسال شد.");
      showDashboardToast({ type: "success", title: "درخواست توقف ثبت شد", description: "درخواست برای بررسی ارسال شد؛ تصمیم نهایی هنوز اعلام نشده است." });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "ثبت درخواست توقف ناموفق بود.";
      setMessage(reason);
      showDashboardToast({ type: "error", title: "درخواست توقف ناموفق بود", description: reason });
    } finally {
      setSavingId("");
    }
  }

  return (
    <section id="campaign-orders-management" className="section-card scroll-mt-24 rounded-[2rem] border border-violet-100 bg-white p-4 shadow-[0_18px_55px_rgba(76,29,149,0.055)] sm:p-6" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-black text-violet-600">عملیات سازنده</p><h2 className="mt-1 text-xl font-black text-slate-950">سفارش‌ها و وضعیت تحویل</h2><p className="mt-1 text-xs font-bold text-slate-500">{total.toLocaleString("fa-IR")} سفارش در این فیلتر</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-11 rounded-2xl border border-violet-100 bg-white px-3 text-xs font-black text-slate-700 outline-none focus:border-violet-400">
            <option value="all">همه وضعیت‌ها</option>
            {statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button type="button" onClick={() => loadOrders(null, false)} className="grid h-11 w-11 place-items-center rounded-2xl border border-violet-100 text-violet-700" aria-label="تازه‌سازی سفارش‌ها"><RefreshCw className="h-4 w-4" /></button>
          {campaign.lifecycleStatus === "active" ? <button type="button" onClick={() => setStopOpen((value) => !value)} className="rounded-2xl border border-rose-200 bg-white px-4 py-2.5 text-xs font-black text-rose-600 hover:bg-rose-50">درخواست توقف همراهی</button> : null}
        </div>
      </div>
      {message ? <p className="mt-4 rounded-2xl bg-violet-50 px-4 py-3 text-xs font-black leading-6 text-violet-700">{message}</p> : null}
      {stopOpen ? <div className="mt-4 grid gap-3 rounded-3xl border border-rose-100 bg-rose-50/40 p-4"><textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={4} maxLength={1200} placeholder="دلیل توقف و وضعیت اجرای پروژه را شفاف توضیح بده…" className="rounded-2xl border border-rose-100 bg-white p-3 text-sm font-bold outline-none focus:border-violet-300" /><select value={refundDecision} onChange={(event) => setRefundDecision(event.target.value)} className="h-12 rounded-2xl border border-rose-100 bg-white px-3 text-sm font-black"><option value="review">تعیین تکلیف با بررسی ادمین</option><option value="refund_all">درخواست بازپرداخت کامل</option><option value="settle_collected">درخواست تسویه مبلغ جمع‌شده</option></select><button type="button" disabled={reason.trim().length < 20 || Boolean(savingId)} onClick={requestStop} className="h-12 rounded-2xl bg-rose-600 px-5 text-sm font-black text-white disabled:opacity-40">ثبت درخواست توقف</button></div> : null}

      <div className="mt-5 space-y-3">
        {loading ? <div className="h-24 animate-pulse rounded-2xl bg-violet-50" /> : orders.length === 0 ? <p className="rounded-2xl border border-dashed border-violet-200 p-6 text-center text-sm font-bold text-slate-500">در این وضعیت سفارشی وجود ندارد.</p> : orders.map((order) => {
          const draft = drafts[order.id] ?? {};
          const requiresShipping = Boolean(order.reward?.requiresShipping);
          return <article key={order.id} className="rounded-2xl border border-violet-100 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-black text-slate-900">{order.reward?.title || "همراهی بدون هدیه"}</p><p className="mt-1 text-xs font-bold text-slate-400" dir="ltr">{order.payment.orderCode}</p></div><span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-black text-violet-700">{new Intl.NumberFormat("fa-IR").format(order.amount)} تومان</span></div>
            {requiresShipping ? <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-600"><p>{order.recipientName || "—"} · {order.recipientPhone || "—"}</p><p>{[order.shippingProvince, order.shippingCity, order.shippingAddress].filter(Boolean).join("، ") || "نشانی ثبت نشده"}</p>{order.postalCode ? <p dir="ltr">کد پستی: {order.postalCode}</p> : null}</div> : order.reward?.kind === "physical" ? <p className="mt-3 text-xs font-black text-sky-600">هدیه فیزیکی با تحویل حضوری؛ آدرس پستی لازم نیست.</p> : <p className="mt-3 text-xs font-black text-emerald-600">هدیه غیرفیزیکی؛ آدرس پستی لازم نیست.</p>}
            <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-4">
              <select value={String(draft.fulfillmentStatus ?? order.fulfillmentStatus)} onChange={(event) => updateDraft(order.id, { fulfillmentStatus: event.target.value })} className="h-11 rounded-xl border border-violet-100 bg-white px-3 text-xs font-black">{statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
              {requiresShipping ? <input value={String(draft.carrier ?? order.carrier ?? "")} onChange={(event) => updateDraft(order.id, { carrier: event.target.value })} placeholder="شرکت ارسال" className="h-11 rounded-xl border border-violet-100 px-3 text-xs font-bold outline-none focus:border-violet-400" /> : <span />}
              {requiresShipping ? <input value={String(draft.trackingCode ?? order.trackingCode ?? "")} onChange={(event) => updateDraft(order.id, { trackingCode: event.target.value })} placeholder="کد رهگیری" className="h-11 rounded-xl border border-violet-100 px-3 text-xs font-bold outline-none focus:border-violet-400" /> : <span />}
              <button type="button" disabled={savingId === order.id} onClick={() => saveOrder(order)} className="h-11 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-50">{savingId === order.id ? "در حال ذخیره…" : "ذخیره سفارش"}</button>
            </div>
            <textarea value={String(draft.fulfillmentNote ?? order.fulfillmentNote ?? "")} onChange={(event) => updateDraft(order.id, { fulfillmentNote: event.target.value })} placeholder="یادداشت آماده‌سازی یا تحویل" className="mt-2 min-h-16 w-full rounded-xl border border-violet-100 p-3 text-xs font-bold outline-none focus:border-violet-400" />
          </article>;
        })}
      </div>
      {nextCursor ? <button type="button" disabled={loadingMore} onClick={() => loadOrders(nextCursor, true)} className="mx-auto mt-5 flex h-11 items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-5 text-xs font-black text-violet-700 disabled:opacity-50">{loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : null} نمایش سفارش‌های بیشتر</button> : null}
    </section>
  );
}
