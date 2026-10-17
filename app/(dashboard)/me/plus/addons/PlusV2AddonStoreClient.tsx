"use client";

import { useEffect, useState } from "react";
import { PlusDetailsDialog } from "@/components/plus/PlusDetailsDialog";
import Link from "next/link";
import { PLUS_ADDONS } from "@/lib/revenue/plus-v2-addons";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { AlertCircle, RefreshCw, ShieldCheck } from "lucide-react";

type Price = { code: string; units: number; termMonths: number; amount: number; currency: string };
type Usage = { id: string; units: number; reason: string; resourceId: string | null; createdAt: string };
type Order = { id: string; code: string; status: string; units: number; remainingUnits: number; priceAmount: number;
  currency: string; createdAt: string; startsAt: string | null; expiresAt: string | null; refundedAt: string | null;
  canceledAt: string | null; usages: Usage[]; payment: { status: string; orderCode: string; verifiedAt: string | null } | null };
type Overview = { enabled: boolean; catalogAvailable?: boolean; checkoutAvailable: boolean; prices: Price[]; orders: Order[] };
type Quote = { ok?: boolean; checkoutAvailable: boolean;
  allowance?: { needed: boolean; reason?: string; includedRemaining?: number; unitsToBuy?: number };
  amount?: number; billableUnits?: number; reason?: string; message?: string; currency?: string };
const formatAmount = (n: number) => n.toLocaleString("fa-IR");

export default function PlusV2AddonStoreClient({ workspaceId, workspaceName, initialCode, initialProductId }: { workspaceId: string; workspaceName: string; initialCode?: string; initialProductId?: string }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [offerSelections, setOfferSelections] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [detailCode, setDetailCode] = useState<string | null>(null);
  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/me/revenue/plus-v2/addons?workspaceId=${encodeURIComponent(workspaceId)}`,
        { credentials: "same-origin", cache: "no-store" });
      const body = await res.json();
      if (!res.ok || !body.ok) throw Error(body.message || "اطلاعات فروشگاه در دسترس نیست.");
      setOverview(body);
      setNotice("");
    } catch (error) { setNotice(error instanceof Error ? error.message : "دریافت اطلاعات ناموفق بود."); }
    finally { setLoading(false); }
  };
  useEffect(() => scheduleEffectTask(() => { void load(); }), [workspaceId]);
  async function check(code: string, termMonths: number, units: number) {
    try {
      const q = new URLSearchParams({ workspaceId, code, termMonths: String(termMonths), units: String(units) });
      const res = await fetch(`/api/me/revenue/plus-v2/addons?${q.toString()}`,
        { credentials: "same-origin", cache: "no-store" });
      const value = await res.json();
      setQuotes(old => ({ ...old, [code]: res.ok ? value : { checkoutAvailable: false, message: value.message || "قیمت هنوز تأیید نشده است." } }));
    } catch { setQuotes(old => ({ ...old, [code]: { checkoutAvailable: false, message: "استعلام قیمت در دسترس نیست." } })); }
  }
  return <main dir="rtl" className="rawag-plus-ui w-full min-w-0 space-y-6 pb-16">
    <section className="rounded-[26px] border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-white p-6 sm:p-9">
      <p className="text-xs font-black text-violet-700">رواج پلاس / فاز ۵</p>
      <h1 className="mt-2 text-2xl font-black text-slate-950">خدمات افزوده، متناسب با نیازت</h1>
      <p className="mt-3 max-w-3xl text-sm font-semibold leading-8 text-slate-600">{initialCode ? "جزئیات و وضعیت سفارش خدمت انتخاب‌شده را بررسی کن." : `${PLUS_ADDONS.length.toLocaleString("fa-IR")} خدمت ثبت‌شده در کاتالوگ؛ شرایط هر خدمت قبل از اقدام بررسی می‌شود.`}</p>
      <p className="mt-2 text-xs font-bold text-slate-500">فضای کاری انتخاب‌شده: {workspaceName}</p>
      
    </section>
    <section role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold leading-7 text-amber-900">
      <div className="flex items-center gap-2"><ShieldCheck size={19}/> فروش زنده هنوز فعال نشده است</div>
      کاتالوگ قابل بررسی است، اما تا تأیید درگاه واقعی، قیمت‌ها، تست بازپرداخت و گیت‌های انتشار امکان پرداخت وجود ندارد. هیچ وجهی از این صفحه دریافت نمی‌شود.
    </section>
    {loading && <p className="text-xs font-bold text-slate-500">در حال بارگذاری وضعیت فروشگاه...</p>}
    {notice && <p role="alert" className="text-xs font-bold text-rose-700">{notice}</p>}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {PLUS_ADDONS.filter(item => !initialCode || !PLUS_ADDONS.some(x => x.id === initialCode) || item.id === initialCode).map(item => {
        const offers = overview?.prices.filter(p => p.code === item.id) ?? [];
        const offer = offerSelections[item.id];
        const price = offers.find(p => `${p.termMonths}:${p.units}` === offer) ?? offers[0];
        const quote = quotes[item.id];
        return <article key={item.id} className="rawag-plus-card flex min-w-0 flex-col rounded-[23px] border border-violet-100 bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><item.Icon size={23}/></span>
            <div><h2 className="text-sm font-black text-slate-900">{item.title}</h2><p className="mt-1 text-xs font-bold text-slate-500">{item.description}</p></div>
          </div>
          <div className="flex-1" />
          <div className="mt-4 border-t border-slate-100 pt-4">
            <p className="text-xs font-bold text-slate-500">واحد خدمت: {item.unit}</p>
            <p className="mt-2 text-xs font-black text-slate-800">{price ? `قیمت مصوب: ${formatAmount(price.amount)} تومان برای ${price.units} واحد / ${price.termMonths} ماه` : "قیمت تأییدشده منتشر نشده است"}</p>
            {offers.length > 1 && <div className="ravaj-connection-scroll mt-3 flex max-w-full gap-2 overflow-x-auto pb-2" role="group" aria-label={`بسته‌های ${item.title}`}>
              {offers.map(p => {
                const key = `${p.termMonths}:${p.units}`;
                const selected = price?.termMonths === p.termMonths && price.units === p.units;
                return <button key={key} type="button" aria-pressed={selected} onClick={() => {
                  setOfferSelections(old => ({ ...old, [item.id]: key }));
                  setQuotes(old => { const next = { ...old }; delete next[item.id]; return next; });
                }} className={`min-h-10 shrink-0 cursor-pointer rounded-xl border px-3 text-xs font-bold transition hover:bg-violet-50 ${selected ? "border-violet-500 bg-violet-50 text-violet-800" : "border-slate-200 text-slate-600"}`}>
                  {p.units.toLocaleString("fa-IR")} واحد · {p.termMonths.toLocaleString("fa-IR")} ماه
                </button>;
              })}
            </div>}
            {quote?.message && <p className="mt-2 text-xs font-bold text-amber-800">{quote.message}</p>}
            {quote?.allowance?.needed === false && <p className="mt-2 text-xs font-bold text-emerald-800">این تعداد در سهمیه پلن تو موجود است و به خرید اضافه نیاز ندارد.</p>}
            {quote?.allowance?.needed === true && quote.billableUnits !== undefined && <p className="mt-2 text-xs font-bold text-violet-800">تعداد نیازمند خرید: {formatAmount(quote.billableUnits)} واحد · مبلغ استعلامی: {formatAmount(quote.amount ?? 0)} تومان (پرداخت غیرفعال)</p>}
            {quote?.allowance?.needed === true && <p className="mt-2 text-xs font-bold text-slate-500">سهمیه اضافه نیاز است؛ پرداخت تا پایان آزمون فعال نمی‌شود.</p>}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setDetailCode(item.id)}
                className="rawag-plus-action min-h-11 cursor-pointer rounded-xl border border-violet-200 px-2 text-xs font-black text-violet-700 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-600">
                جزئیات
              </button>
              {quote?.ok ? (
                <Link href={`/me/services?service=${encodeURIComponent(item.id)}&workspaceId=${encodeURIComponent(workspaceId)}${initialProductId ? "&productId=" + encodeURIComponent(initialProductId) : ""}`}
                  className="rawag-plus-action flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-violet-700 px-2 text-xs font-black text-white hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-violet-500">ثبت درخواست بررسی</Link>
              ) : price ? (
                <button type="button" onClick={() => { void check(item.id, price.termMonths, price.units); }}
                  className="rawag-plus-action min-h-11 cursor-pointer rounded-xl bg-violet-700 px-2 text-xs font-black text-white hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-violet-500">
                  استعلام سهمیه
                </button>
              ) : <span className="flex min-h-11 items-center justify-center rounded-xl bg-slate-100 px-2 text-xs font-bold text-slate-500">قیمت نامشخص</span>}
            </div>
          </div>
        </article>;
      })}
    </div>
    <section className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap justify-between gap-3"><h2 className="text-lg font-black text-slate-900">تاریخچه سفارش‌ها و رسید پرداخت</h2>
        <button type="button" onClick={() => void load()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-violet-200 px-4 text-xs font-black text-violet-700"><RefreshCw size={15}/> به‌روزرسانی</button></div>
      {!overview?.orders.length && <p className="mt-4 text-xs font-semibold text-slate-500">سفارشی در این حساب ثبت نشده است.</p>}
      <div className="mt-4 space-y-3">
        {(overview?.orders ?? []).map(order => <article key={order.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs leading-7 text-slate-700">
          <div className="flex flex-wrap justify-between gap-2"><strong>{PLUS_ADDONS.find(x => x.id === order.code)?.title ?? order.code}</strong><span>{order.status}</span></div>
          <p>پرداخت: {order.payment?.status || "ناموجود"} · مبلغ: {formatAmount(order.priceAmount)} تومان · اعتبار باقی‌مانده: {formatAmount(order.remainingUnits)} از {formatAmount(order.units)}</p>
          <p>شناسه سفارش: {order.payment?.orderCode || order.id}</p>
          {order.payment?.verifiedAt && <p>زمان تأیید پرداخت: {new Date(order.payment.verifiedAt).toLocaleString("fa-IR")}</p>}
          {order.refundedAt && <p className="text-rose-700">بازپرداخت ثبت‌شده؛ این اعتبار دیگر قابل استفاده نیست.</p>}
          {order.usages?.length > 0 && <div className="mt-2 border-t border-slate-200 pt-2">
            <strong className="block text-xs text-slate-700">سوابق مصرف اعتبار</strong>
            {order.usages.map(usage => <p key={usage.id} className="break-words text-xs text-slate-600">
              {new Date(usage.createdAt).toLocaleDateString("fa-IR")} · {formatAmount(usage.units)} واحد · {usage.reason}
            </p>)}
          </div>}
          {order.expiresAt && <p>اعتبار تا: {new Date(order.expiresAt).toLocaleDateString("fa-IR")}</p>}
          {order.canceledAt && <p>سفارش لغو شده است.</p>}
        </article>)}
      </div>
    </section>
    <p className="flex items-center gap-2 text-xs font-bold text-slate-500"><AlertCircle size={16}/> نتیجه تبلیغ، فروش، بازدید یا رتبه موتور جست‌وجو تضمین‌شده نیست.</p>
    {detailCode && (() => {
      const service = PLUS_ADDONS.find(item => item.id === detailCode);
      if (!service) return null;
      return <PlusDetailsDialog key={service.id} title={service.title} description={service.details}
        lines={["واحد خدمت: " + service.unit, "ثبت درخواست به معنی خرید قطعی نیست."]}
        onClose={() => setDetailCode(null)} />;
    })()}
  </main>;
}
