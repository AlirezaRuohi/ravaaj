"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, CreditCard, Loader2, RefreshCw, XCircle } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type AddonInfo = {
  addonId?: string; title?: string; quantity?: number; productTitle?: string | null;
  receiptMediaId?: string | null; receiptStatus?: string;
  fulfillmentStatus?: string; option?: string | null;
};
type Order = {
  id: string; orderCode: string; title: string; amount: number; status: string;
  createdAt: string; userId: string | null; billingWorkspaceId: string | null;
  addon: AddonInfo;
};
const money = (value: number) => value.toLocaleString("fa-IR") + " تومان";
const date = (value: string) => new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(value));
const paymentLabels: Record<string, string> = {
  created: "در انتظار ارسال رسید", pending_gateway: "رسید در انتظار بررسی",
  success: "پرداخت تأییدشده", failed: "ردشده", refunded: "بازگشت وجه",
};
const fulfillmentLabels: Record<string, string> = {
  awaiting_payment: "در انتظار پرداخت", pending_fulfillment: "در صف انجام",
  completed: "انجام‌شده", cancelled: "لغوشده",
};

export default function PlusOrdersAdminClient() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/rawag-plus/orders", { cache: "no-store", credentials: "same-origin" });
      const body = await response.json() as { ok: boolean; orders?: Order[]; message?: string };
      if (!response.ok || !body.ok || !body.orders) throw Error(body.message || "خواندن سفارش‌ها ناموفق بود.");
      setOrders(body.orders);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "سفارش‌ها دریافت نشدند.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => scheduleEffectTask(() => refresh()), [refresh]);
  async function act(id: string, action: "approve" | "reject" | "fulfill") {
    if (busyId) return;
    setBusyId(id);
    setFeedback((old) => ({ ...old, [id]: "" }));
    try {
      const response = await fetch("/api/admin/rawag-plus/orders", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, reason: reasons[id] ?? "" }),
      });
      const body = await response.json() as { ok: boolean; message?: string; order?: { status: string; addon: AddonInfo } };
      if (!response.ok || !body.ok || !body.order) throw Error(body.message || "ثبت نتیجه ناموفق بود.");
      setOrders((items) => items.map((item) => item.id === id
        ? { ...item, status: body.order!.status, addon: body.order!.addon } : item));
      setFeedback((old) => ({ ...old, [id]: action === "approve" ? "پرداخت تأیید شد و خدمت در صف انجام قرار گرفت." : action === "fulfill" ? "انجام خدمت ثبت شد." : "رسید رد شد." }));
    } catch (cause) {
      setFeedback((old) => ({ ...old, [id]: cause instanceof Error ? cause.message : "خطای نامشخص" }));
    } finally { setBusyId(null); }
  }
  return <section className="min-w-0 rounded-3xl border border-violet-100 bg-white p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-base font-black text-slate-950"><CreditCard className="h-5 w-5 text-violet-700" /> سفارش‌های تکی و بررسی رسید</h2>
        <p className="mt-2 text-xs font-bold text-slate-500">ارسال رسید فقط درخواست بررسی است؛ تأیید مالی و ثبت انجام خدمت، دو مرحله مستقل هستند.</p>
      </div>
      <button className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-violet-200 px-3 text-xs font-black text-violet-700 hover:bg-violet-50 disabled:opacity-50" type="button" disabled={loading || !!busyId} onClick={() => void refresh()}>
        <RefreshCw className="h-4 w-4" /> تازه‌سازی
      </button>
    </div>
    {error ? <p role="alert" className="mt-3 text-sm font-bold text-rose-700">{error}</p> : null}
    {loading ? <p role="status" className="mt-4 flex gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> در حال دریافت سفارش‌ها…</p> : null}
    {!loading && !error && !orders.length ? <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm font-bold text-slate-600">هنوز سفارش تکی ثبت نشده است.</p> : null}
    {!loading && !error ? <div className="mt-4 grid min-w-0 gap-3">
      {orders.map((order) => <article key={order.id} className="min-w-0 rounded-2xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900">{order.addon.title || order.title}</h3>
            <p className="mt-1 text-xs font-bold text-slate-500">{money(order.amount)} · {date(order.createdAt)}</p>
            <p className="mt-1 text-xs text-slate-500">تعداد: {(order.addon.quantity ?? 1).toLocaleString("fa-IR")}{order.addon.productTitle ? " · محصول: " + order.addon.productTitle : ""}</p>
            <p dir="ltr" className="mt-2 w-fit max-w-full break-all font-mono text-[11px] text-slate-500">{order.orderCode}</p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-black">
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">{paymentLabels[order.status] || "در حال بررسی"}</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{fulfillmentLabels[order.addon.fulfillmentStatus || ""] || "نامشخص"}</span>
          </div>
        </div>
        {order.addon.receiptMediaId ? <a className="mt-3 inline-flex text-xs font-black text-violet-700 underline" href={"/api/media/private/" + encodeURIComponent(order.addon.receiptMediaId)} target="_blank" rel="noopener noreferrer">مشاهده رسید خصوصی</a> : <p className="mt-3 text-xs text-slate-500">رسیدی ثبت نشده است.</p>}
        {order.status === "pending_gateway" ? <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="min-w-[180px] flex-1 text-xs font-bold text-slate-600">دلیل رد (حداقل ۸ نویسه)
            <input className="admin-input mt-1 w-full" maxLength={500} value={reasons[order.id] ?? ""} onChange={(event) => setReasons((old) => ({ ...old, [order.id]: event.target.value }))} placeholder="در صورت رد رسید…" />
          </label>
          <button type="button" disabled={!!busyId} onClick={() => void act(order.id, "approve")} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-3 text-xs font-black text-white disabled:opacity-50"><CheckCircle2 className="h-4 w-4" /> تأیید پرداخت</button>
          <button type="button" disabled={!!busyId || (reasons[order.id]?.trim().length ?? 0) < 8} onClick={() => void act(order.id, "reject")} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-rose-200 px-3 text-xs font-black text-rose-700 disabled:opacity-50"><XCircle className="h-4 w-4" /> رد رسید</button>
        </div> : null}
        {order.status === "success" && order.addon.fulfillmentStatus !== "completed" ? <button type="button" disabled={!!busyId} onClick={() => void act(order.id, "fulfill")} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-violet-200 px-3 text-xs font-black text-violet-700 disabled:opacity-50">ثبت انجام خدمت</button> : null}
        {busyId === order.id ? <p className="mt-2 flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> در حال ثبت نتیجه…</p> : null}
        {feedback[order.id] ? <p role="status" className="mt-2 rounded-lg bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800">{feedback[order.id]}</p> : null}
      </article>)}
    </div> : null}
  </section>;
}
