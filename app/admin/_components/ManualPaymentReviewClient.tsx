"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
type Order = { id: string; orderCode: string; userId: string; workspaceId: string;
 amount: number; currency: string; createdAt: string; status: string; reviewStatus: string;
 reference?: string; receiptUrl: string | null; submittedAt?: string; };
export default function ManualPaymentReviewClient() {
 const [orders,setOrders] = useState<Order[]>([]);
 const [active,setActive] = useState("");
 const [reason,setReason] = useState("");
 const [bankReference,setBankReference] = useState("");
 const [message,setMessage] = useState("");
 const [loading,setLoading] = useState(true);
 const [busy,setBusy] = useState(false);
 const refresh = useCallback(async () => {
  setLoading(true);
  try {
   const r = await fetch("/api/admin/manual-payments", {credentials:"same-origin",cache:"no-store"});
   const d = await r.json() as {ok?:boolean;requests?:Order[];code?:string};
   if(!r.ok || !d.ok) throw Error(d.code || "دریافت درخواست‌ها ناموفق بود.");
   setOrders(d.requests||[]);
  } catch(e) {setMessage(e instanceof Error?e.message:"دریافت ناموفق بود.");}
  finally {setLoading(false);}
 },[]);
 useEffect(()=>{const t=window.setTimeout(()=>{void refresh()},0);return()=>window.clearTimeout(t)},[refresh]);
 async function decide(action:"approve"|"reject",id:string) {
  if(busy || reason.trim().length<8 || (action==="approve" && bankReference.trim().length<6)) return;
  setBusy(true);setMessage("");
  try {
   const r=await fetch("/api/admin/manual-payments",{method:"PATCH",credentials:"same-origin",
    headers:{"Content-Type":"application/json"},body:JSON.stringify({paymentId:id,action,reason,bankReference})});
   const d=await r.json() as {ok?:boolean;message?:string;code?:string};
   if(!r.ok || !d.ok) throw Error(d.message||d.code||"ثبت تصمیم ممکن نشد.");
   setMessage(d.message||"تصمیم ثبت شد.");setReason("");setBankReference("");setActive("");await refresh();
  }catch(e){setMessage(e instanceof Error?e.message:"خطا در بررسی");}
  finally{setBusy(false);}
 }
 return <main dir="rtl" className="mx-auto w-full max-w-6xl min-w-0 overflow-x-clip px-3 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-6 sm:px-6">
  <header className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
   <Link href="/admin/payment-gateways" className="cursor-pointer text-xs font-bold text-violet-700 hover:underline">بازگشت به تنظیمات پرداخت</Link>
   <h1 className="mt-3 text-xl font-black text-slate-900">بررسی دستی رسیدهای کارت‌به‌کارت</h1>
   <p className="mt-2 text-xs font-semibold leading-7 text-slate-600">تصویر رسید اثبات واریز نیست. قبل از تأیید، مبلغ و شناسه تراکنش را از گردش حساب بانکی مقصد مستقلاً بررسی کن. پس از تأیید، اشتراک به‌صورت خودکار و اتمیک فعال می‌شود.</p>
   <button type="button" onClick={()=>void refresh()} className="mt-3 min-h-11 cursor-pointer rounded-xl border border-violet-200 px-4 text-xs font-bold text-violet-700 hover:bg-violet-50">به‌روزرسانی</button>
  </header>
  {message&&<p role="status" className="mt-4 rounded-xl bg-violet-50 p-4 text-sm font-bold text-violet-800">{message}</p>}
  {loading?<p role="status" className="mt-4">در حال دریافت...</p>:null}
  <div className="mt-5 space-y-3">
   {!loading&&!orders.length?<p className="rounded-xl bg-white p-6 text-sm">درخواستی وجود ندارد.</p>:null}
   {orders.map(o=><article key={o.id} className="min-w-0 max-w-full rounded-2xl border border-violet-100 bg-white p-4 shadow-sm sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
     <h2 className="break-all text-sm font-black">{o.orderCode}</h2>
     <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-800">{o.reviewStatus||o.status}</span>
    </div>
    <p className="mt-2 break-words text-xs leading-7 text-slate-600 [overflow-wrap:anywhere]">کاربر: {o.userId} · مبلغ: {o.amount.toLocaleString("fa-IR")} تومان · درخواست: {new Date(o.createdAt).toLocaleString("fa-IR")}</p>
    <p className="mt-1 text-xs text-slate-600">مرجع اعلام‌شده توسط مشتری: {o.reference||"ثبت نشده"}</p>
    {o.receiptUrl&&<a href={o.receiptUrl} target="_blank" rel="noopener noreferrer"
     className="mt-3 inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-violet-200 px-4 text-xs font-black text-violet-700 hover:bg-violet-50">مشاهده امن رسید</a>}
    {o.reviewStatus==="pending_admin"&&o.status==="pending_gateway"&&<div className="mt-3 border-t border-slate-100 pt-4">
     {active!==o.id?<button type="button" onClick={()=>{setActive(o.id);setReason("");setBankReference("")}}
       className="min-h-11 cursor-pointer rounded-xl bg-violet-700 px-4 text-xs font-black text-white hover:bg-violet-800">بررسی این درخواست</button>:
       <div className="space-y-3">
        <label className="block text-xs font-bold">شناسه تراکنش مشاهده‌شده در گردش حساب بانک
         <input dir="ltr" value={bankReference} onChange={e=>setBankReference(e.target.value)}
          maxLength={90} className="mt-2 min-h-11 w-full min-w-0 max-w-full rounded-xl border border-violet-200 px-3 text-base outline-none focus:ring-2 focus:ring-violet-300"/></label>
        <label className="block text-xs font-bold">دلیل تصمیم
         <textarea value={reason} onChange={e=>setReason(e.target.value)} maxLength={400}
          rows={2} className="mt-2 w-full min-w-0 max-w-full rounded-xl border border-violet-200 px-3 py-2 text-base outline-none focus:ring-2 focus:ring-violet-300"/></label>
        <div className="flex flex-wrap gap-2">
         <button type="button" disabled={busy||reason.trim().length<8||bankReference.length<6}
          onClick={()=>void decide("approve",o.id)}
          className="min-h-11 cursor-pointer rounded-xl bg-violet-700 px-4 text-xs font-bold text-white transition hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none">تأیید واریز بانکی و فعال‌سازی</button>
         <button type="button" disabled={busy||reason.trim().length<8}
          onClick={()=>void decide("reject",o.id)}
          className="min-h-11 cursor-pointer rounded-xl border border-rose-200 px-4 text-xs font-bold text-rose-700 disabled:opacity-40">رد رسید</button>
         <button type="button" disabled={busy} onClick={()=>setActive("")}
          className="min-h-11 cursor-pointer rounded-xl border px-4 text-xs font-bold">انصراف</button>
        </div>
       </div>}
    </div>}
   </article>)}
  </div>
 </main>;
}
