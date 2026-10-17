"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, Loader2, RefreshCw, Send, X } from "lucide-react";
import { PLUS_ADDONS } from "@/lib/revenue/plus-v2-addons";
import { SERVICE_ORDER_FIELD_HINTS, SERVICE_ORDER_STATUS_LABELS, type ServiceOrderData } from "@/lib/revenue/plus-service-orders";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { SERVICE_ORDER_PRODUCT_REQUIRED } from "@/lib/revenue/plus-service-orders";
import ServiceProductPicker from "@/components/services/ServiceProductPicker";

type Order = ServiceOrderData & { id: string };
type Reply = { ok: boolean; orders?: Order[]; order?: Order; workspaceId?: string; message?: string };

const panel = "rounded-3xl border border-violet-100 bg-white p-4 shadow-[0_12px_32px_rgba(76,29,149,.055)] sm:p-6";
const field = "w-full rounded-2xl border border-violet-100 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100";

export default function ServiceOrdersClient({ initialServiceId, initialWorkspaceId, initialProductId="" }: { initialServiceId: string; initialWorkspaceId: string; initialProductId?: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [showNewRequest, setShowNewRequest] = useState(Boolean(initialServiceId));
  const [workspaceId, setWorkspaceId] = useState("");
  const [serviceId, setServiceId] = useState(PLUS_ADDONS.some((a) => a.id === initialServiceId) ? initialServiceId : PLUS_ADDONS[0].id);
  const [chooseOpen, setChooseOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [description, setDescription] = useState("");
  const [referenceUrl, setReferenceUrl] = useState("");
  const [productId, setProductId] = useState(initialProductId);
  const [quantity, setQuantity] = useState(1);
  const [requestKey, setRequestKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const query = initialWorkspaceId ? `?workspaceId=${encodeURIComponent(initialWorkspaceId)}` : "";
      const response = await fetch("/api/me/services" + query, { cache: "no-store", credentials: "same-origin" });
      const data = await response.json() as Reply;
      if (!response.ok || !data.ok) throw Error(data.message || "خواندن درخواست‌ها ناموفق بود.");
      setOrders(data.orders ?? []);
      setWorkspaceId(data.workspaceId ?? "");
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "درخواست‌ها بارگذاری نشدند."); }
    finally { setLoading(false); }
  }, [initialWorkspaceId]);

  useEffect(() => scheduleEffectTask(() => refresh()), [refresh]);

  const filtered = useMemo(() => PLUS_ADDONS.filter((a) => a.title.includes(search.trim()) || a.description.includes(search.trim())), [search]);
  const addon = PLUS_ADDONS.find((a) => a.id === serviceId)!;
  const changeService = (id: string) => { setServiceId(id); setProductId(""); setRequestKey(null); setChooseOpen(false); setSearch(""); setFeedback(""); };

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !workspaceId) return;
    setError(""); setFeedback(""); setBusy(true);
    const key = requestKey ?? crypto.randomUUID();
    setRequestKey(key);
    try {
      const response = await fetch("/api/me/services", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, serviceId, description, quantity, referenceUrl, productId:productId||undefined, requestKey: key }),
      });
      const data = await response.json() as Reply;
      if (!response.ok || !data.ok) throw Error(data.message || "ثبت درخواست ناموفق بود.");
      setFeedback("درخواست ثبت شد؛ بعد از بررسی تیم رواج، وضعیت آن از همین صفحه قابل پیگیری است. پرداختی انجام نشده است.");
      setDescription(""); setReferenceUrl(""); setProductId(""); setQuantity(1); setRequestKey(null);
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "ثبت درخواست ناموفق بود."); }
    finally { setBusy(false); }
  }

  async function cancel(id: string) {
    if (busy) return;
    setBusy(true); setFeedback(""); setError("");
    try {
      const response = await fetch("/api/me/services", {
        method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, workspaceId }),
      });
      const data = await response.json() as Reply;
      if (!response.ok || !data.ok) throw Error(data.message || "لغو درخواست ممکن نشد.");
      setFeedback("درخواست لغو شد."); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "لغو درخواست ممکن نشد."); }
    finally { setBusy(false); }
  }

  return <main dir="rtl" className="rawag-plus-ui w-full min-w-0 space-y-5 pb-12">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-xs font-black text-violet-700">رواج پلاس · خدمات جانبی</p>
        <h1 className="mt-1 text-2xl font-black text-slate-900">پیگیری خدمات</h1>
        <p className="mt-2 text-sm leading-7 text-slate-600">وضعیت درخواست‌های اجرایی، نتیجه و پیام‌های تیم رواج را اینجا پیگیری کن.</p>
      </div>
      <button type="button" onClick={() => setShowNewRequest(value => !value)} aria-expanded={showNewRequest} aria-controls="plus-service-request-form"
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-sm font-bold text-violet-700 transition-colors hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-600">
        {showNewRequest ? "بستن فرم درخواست" : "درخواست خدمت جدید"}</button>
    </div>
    {error && <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}
    {feedback && <p role="status" className="flex items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 p-3 text-sm font-bold text-emerald-700"><CheckCircle2 size={18}/>{feedback}</p>}
    <section className={panel}>
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg font-black text-slate-900">درخواست‌های ثبت شده</h2>
        <button type="button" onClick={() => void refresh()} disabled={busy || loading} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-violet-100 px-3 text-xs font-bold text-violet-700 hover:bg-violet-50"><RefreshCw size={15}/> به‌روزرسانی</button></div>
      {loading ? <p className="text-sm text-slate-500">در حال دریافت درخواست‌ها…</p> : error ? <p className="text-sm font-bold text-rose-600">بارگذاری درخواست‌ها ناموفق بود.</p> : orders.length === 0 ?
        <p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">هنوز درخواستی ثبت نکرده‌ای.</p> :
        <div className="space-y-3">{orders.map((order) => <article key={order.id} className="rounded-2xl border border-slate-100 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-black text-slate-800">{order.serviceTitle}</h3>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">{SERVICE_ORDER_STATUS_LABELS[order.status]}</span></div>
          {order.productTitle && <p className="mt-2 text-xs font-bold text-violet-700">محصول: {order.productTitle}</p>}
          {order.description && <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{order.description}</p>}
          <p className="mt-2 text-xs text-slate-400">{new Date(order.requestedAt).toLocaleDateString("fa-IR")} · {order.quantity} واحد · {order.pricingMode === "quote" || !order.unitPriceToman ? "قیمت پس از استعلام" : `نرخ مرجع ثبت درخواست: ${order.unitPriceToman.toLocaleString("fa-IR")} تومان برای هر واحد`}</p>
          {order.adminNote && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">پیام تیم رواج: {order.adminNote}</p>}
          {order.status === "submitted" && <button type="button" onClick={() => void cancel(order.id)} disabled={busy} className="mt-3 inline-flex min-h-10 cursor-pointer items-center gap-1 text-xs font-bold text-rose-600 hover:underline"><X size={15}/> لغو درخواست</button>}
        </article>)}</div>}
    </section>
    {showNewRequest ? (
    <form id="plus-service-request-form" className={panel + " space-y-4"} onSubmit={(e) => void submit(e)}>
      <h2 className="text-lg font-black text-slate-900">انتخاب و بررسی خدمت</h2>
      <div className="relative">
        <label className="mb-2 block text-xs font-bold text-slate-600">خدمت مورد نظر</label>
        <button type="button" aria-expanded={chooseOpen} aria-controls="rawag-service-chooser" onClick={() => setChooseOpen((v) => !v)} className={field + " flex cursor-pointer items-center justify-between text-right font-bold"}>
          <span>{addon.title}</span><ChevronDown size={17} className={chooseOpen ? "rotate-180 transition" : "transition"}/>
        </button>
        {chooseOpen && <div id="rawag-service-chooser" className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border border-violet-100 bg-white p-2 shadow-xl">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جست‌وجو بین خدمات" aria-label="جست‌وجوی خدمات" className={field + " mb-2"}/>
          <div className="ravaj-connection-scroll max-h-60 space-y-1 overflow-y-auto overscroll-contain">
            {filtered.map((a) => <button key={a.id} type="button" onClick={() => changeService(a.id)}
              className={`block w-full cursor-pointer rounded-xl px-3 py-2 text-right text-sm font-bold transition hover:bg-violet-50 ${a.id === serviceId ? "bg-violet-50 text-violet-700" : "text-slate-700"}`}>{a.title}</button>)}
            {filtered.length === 0 && <p className="p-3 text-sm text-slate-500">خدمتی پیدا نشد.</p>}
          </div>
        </div>}
      </div>
      <p className="rounded-2xl bg-violet-50 p-3 text-sm leading-7 text-violet-800">{SERVICE_ORDER_FIELD_HINTS[serviceId]}</p>
      {SERVICE_ORDER_PRODUCT_REQUIRED.has(serviceId) && <ServiceProductPicker workspaceId={workspaceId} value={productId}
        onChange={id=>{setProductId(id);setRequestKey(null);}}/>}
      <div><label htmlFor="service-details" className="mb-2 block text-xs font-bold text-slate-600">توضیح تکمیلی (اختیاری)</label>
        <textarea id="service-details" rows={3} maxLength={2500} value={description} onChange={(e) => { setDescription(e.target.value); setRequestKey(null); }}
          placeholder="فقط اطلاعات ضروری که در حساب یا محصول ثبت نکرده‌ای" className={field + " max-h-52 min-h-20 resize-y"}/></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-bold text-slate-600">لینک مرتبط (اختیاری)
          <input type="url" inputMode="url" dir="ltr" value={referenceUrl} onChange={(e) => { setReferenceUrl(e.target.value); setRequestKey(null); }} placeholder="https://..." className={field + " mt-2 text-left"}/></label>
        <label className="text-xs font-bold text-slate-600">تعداد واحد
          <input type="number" min={1} max={20} value={quantity} onChange={(e) => { setQuantity(Number(e.target.value)); setRequestKey(null); }} className={field + " mt-2"}/></label>
      </div>
      <p className="text-xs leading-6 text-slate-500">پس از ثبت درخواست، هزینه و ظرفیت توسط تیم رواج بررسی می‌شود. تا زمان اعلام و تأیید شرایط، هیچ پرداخت یا مصرف سهمیه‌ای رخ نمی‌دهد.</p>
      <button type="submit" disabled={busy || !workspaceId || (SERVICE_ORDER_PRODUCT_REQUIRED.has(serviceId) && !productId) || quantity < 1 || quantity > 20}
        className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white transition hover:bg-violet-800 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50">
        {busy ? <Loader2 size={18} className="animate-spin"/> : <Send size={18}/>} ثبت درخواست بررسی (بدون پرداخت)
      </button>
    </form>
    ) : null}
  </main>;
}
