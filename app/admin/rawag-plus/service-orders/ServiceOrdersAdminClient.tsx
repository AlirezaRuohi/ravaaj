"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Loader2, RefreshCw, Save } from "lucide-react";
import { SERVICE_ORDER_STATUS_LABELS, SERVICE_ORDER_TRANSITIONS, type ServiceOrderData, type ServiceOrderStatus } from "@/lib/revenue/plus-service-orders";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type Order = ServiceOrderData & { id: string };
type Reply = { ok: boolean; orders?: Order[]; order?: Order; nextCursor?: string | null; message?: string };
const input = "rounded-xl border border-violet-100 bg-white p-3 text-sm outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-50";
export default function ServiceOrdersAdminClient() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState<Record<string, ServiceOrderStatus>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);

  const load = useCallback(async (nextCursor?: string | null) => {
    setLoading(true); setError("");
    try {
      const query = nextCursor ? `?cursor=${encodeURIComponent(nextCursor)}` : "";
      const response = await fetch("/api/admin/rawag-plus/service-orders" + query, { cache: "no-store", credentials: "same-origin" });
      const data = await response.json() as Reply;
      if (!response.ok || !data.ok) throw Error(data.message || "دریافت سفارش‌ها ناموفق بود.");
      const items = data.orders ?? [];
      setOrders((prev) => nextCursor ? [...prev, ...items] : items);
      setStatus((prev) => ({ ...prev, ...Object.fromEntries(items.map((x) => [x.id, x.status])) }));
      setNotes((prev) => ({ ...prev, ...Object.fromEntries(items.map((x) => [x.id, x.adminNote ?? ""])) }));
      setCursor(data.nextCursor ?? null);
    } catch (e) { setError(e instanceof Error ? e.message : "خطا در بارگذاری"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => scheduleEffectTask(() => load()), [load]);

  async function save(order: Order) {
    if (busy) return;
    setBusy(order.id); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/rawag-plus/service-orders", {
        method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: order.id, status: status[order.id], adminNote: notes[order.id] ?? "", expectedUpdatedAt: order.updatedAt }),
      });
      const data = await response.json() as Reply;
      if (!response.ok || !data.ok || !data.order) throw Error(data.message || "ثبت وضعیت ناموفق بود.");
      const saved = data.order;
      setOrders((items) => items.map((x) => x.id === saved.id ? saved : x));
      setMessage("وضعیت درخواست ذخیره شد و در پنل کاربر قابل مشاهده است.");
    } catch (e) { setError(e instanceof Error ? e.message : "خطا در ثبت وضعیت"); }
    finally { setBusy(""); }
  }

  return <main dir="rtl" className="mx-auto max-w-6xl space-y-5 pb-16">
    <div className="rounded-3xl border border-violet-100 bg-violet-50 p-5">
      <Link className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-violet-700 hover:underline" href="/admin/rawag-plus/addons"><ArrowRight size={14}/> مدیریت خدمات</Link>
      <h1 className="mt-2 text-2xl font-black text-slate-900">صف رسیدگی به خدمات رواج پلاس</h1>
      <p className="mt-2 text-sm text-slate-600">این صف صرفاً درخواست بررسی است، نه پرداخت موفق یا سفارش قطعی. وضعیت انجام فقط پس از ارزیابی دستی و احراز شرایط ثبت شود.</p>
      <button type="button" onClick={() => void load()} disabled={loading || !!busy} className="mt-3 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-sm font-bold text-violet-700 hover:bg-violet-50"><RefreshCw size={16}/> تازه‌سازی</button>
    </div>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}
    {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700">{message}</p>}
    <div className="grid gap-3">
      {orders.map((order) => <article key={order.id} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-black text-slate-900">{order.serviceTitle}</h2>
          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">{SERVICE_ORDER_STATUS_LABELS[order.status]}</span></div>
        <p className="mt-2 break-all text-xs text-slate-400">فضای کاری: {order.workspaceId} · درخواست: {order.id}</p>
        <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">{order.description}</p>
        {order.referenceUrl && <a href={order.referenceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block break-all text-xs text-violet-600 underline">مشاهده لینک ارسالی</a>}
        <p className="mt-2 text-xs text-slate-500">{order.quantity} واحد · {new Date(order.requestedAt).toLocaleDateString("fa-IR")} · {order.unitPriceToman ? `نرخ مرجع ${order.unitPriceToman.toLocaleString("fa-IR")} تومان / واحد` : "نیازمند استعلام قیمت"}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[220px_1fr_auto] sm:items-end">
          <div><span className="mb-2 block text-xs font-bold text-slate-500">وضعیت جدید</span>
            <div className="flex flex-wrap gap-1.5">
              {SERVICE_ORDER_TRANSITIONS[order.status].map((next) => <button key={next} type="button" onClick={() => setStatus((s) => ({ ...s, [order.id]: next }))} className={`min-h-9 cursor-pointer rounded-lg px-2 text-xs font-bold transition ${status[order.id] === next ? "bg-violet-700 text-white" : "bg-violet-50 text-violet-700 hover:bg-violet-100"}`}>{SERVICE_ORDER_STATUS_LABELS[next]}</button>)}
            </div>
          </div>
          <label className="text-xs font-bold text-slate-500">یادداشت برای کاربر
            <textarea maxLength={1000} rows={2} value={notes[order.id] ?? ""} onChange={(e) => setNotes((v) => ({ ...v, [order.id]: e.target.value }))} className={input + " mt-2 block w-full max-h-40 resize-y"} />
          </label>
          <button type="button" disabled={!!busy || status[order.id] === order.status} onClick={() => void save(order)}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-bold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50">
            {busy === order.id ? <Loader2 size={16} className="animate-spin"/> : <Save size={16}/>} ذخیره
          </button>
        </div>
      </article>)}
      {!loading && orders.length === 0 && <div className="rounded-xl bg-white p-8 text-center text-sm text-slate-500">درخواستی ثبت نشده است.</div>}
      {cursor && <button type="button" onClick={() => void load(cursor)} disabled={loading} className="min-h-11 cursor-pointer rounded-xl border border-violet-100 bg-white text-sm font-bold text-violet-700 hover:bg-violet-50">نمایش درخواست‌های قدیمی‌تر</button>}
      {loading && <p className="flex items-center justify-center gap-2 text-sm text-violet-700"><Loader2 size={17} className="animate-spin"/> در حال بارگذاری…</p>}
    </div>
  </main>;
}
