"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type PaymentRecord={id:string;orderCode:string;amount:number;currency:string;method:string;
 status:string;reviewStatus:string;expiresAt:string;expired:boolean;receiptSubmitted:boolean;mock:boolean;cardSnapshot?:{number:string;holder:string;bank:string}|null};
type Status={ok?:boolean;methods?:{manual:{enabled:boolean;durationSeconds:number};demo:{enabled:boolean;requiresCode:boolean};
 zarinpal:{enabled:boolean};behpardakht:{enabled:boolean}};card?:{number:string;holder:string;bank:string}|null;
 requests?:PaymentRecord[];code?:string};
type Started={ok?:boolean;method?:string;paymentId?:string;orderCode?:string;amount?:number;currency?:string;
 expiresAt?:string|null;card?:{number:string;holder:string;bank:string}|null;message?:string;code?:string};
const terms=[1,3,6,12];
const plans=[{key:"discover",title:"کشف"},{key:"growth",title:"رشد"},{key:"peak",title:"اوج"}];
export default function PaymentMethodV71Client({workspaceId,initialPlanKey,initialTermMonths}:{workspaceId?:string;initialPlanKey?:string;initialTermMonths?:string}) {
 const [status,setStatus]=useState<Status|null>(null);
 const [plan,setPlan]=useState(plans.some(p=>p.key===initialPlanKey)?initialPlanKey!:"discover");
 const [term,setTerm]=useState(terms.includes(Number(initialTermMonths))?Number(initialTermMonths):1);
 const [code,setCode]=useState(""),[chosen,setChosen]=useState<"manual"|"demo">("manual");
 const [current,setCurrent]=useState<Started|null>(null);
 const [reference,setReference]=useState("");
 const [file,setFile]=useState<File|null>(null);
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const [clock,setClock]=useState(0);
 const refresh=useCallback(async()=>{
  try {
   const r=await fetch("/api/me/revenue/plus-v2/payment-methods",{credentials:"same-origin",cache:"no-store"});
   const data=await r.json() as Status;
   if(!r.ok || !data.ok)throw Error(data.code||"دریافت روش‌های پرداخت ممکن نشد.");
   setStatus(data);
  }catch(e){setNotice(e instanceof Error?e.message:"خطا در دریافت روش‌های پرداخت")}
 },[]);
 useEffect(()=>{const t=window.setTimeout(()=>{void refresh()},0);return()=>window.clearTimeout(t)},[refresh]);
 useEffect(()=>{const start=window.setTimeout(()=>setClock(Date.now()),0);const t=window.setInterval(()=>setClock(Date.now()),1000);return()=>{window.clearTimeout(start);window.clearInterval(t)}},[]);
 async function start() {
  if(busy)return;setBusy(true);setNotice("");setCurrent(null);
  try {
   const r=await fetch("/api/me/revenue/plus-v2/payment-methods",{method:"POST",credentials:"same-origin",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({planKey:plan,termMonths:term,workspaceId:workspaceId||undefined,method:chosen,testCode:chosen==="demo"?code:undefined})});
   const data=await r.json() as Started;
   if(!r.ok || !data.ok)throw Error(data.code==="PRICE_NOT_APPROVED"?"قیمت این دوره توسط مدیر هنوز تصویب نشده است.":data.code||"ثبت درخواست ناموفق بود.");
   setCurrent(data);setCode("");setNotice(data.message||"درخواست ثبت شد.");await refresh();
  }catch(e){setNotice(e instanceof Error?e.message:"خطای درخواست")}
  finally{setBusy(false);}
 }
 async function upload() {
  if(!current?.paymentId||!file||!reference.trim()||busy)return;
  setBusy(true);setNotice("");
  try{
   const fd=new FormData();fd.set("paymentId",current.paymentId);fd.set("receipt",file);fd.set("reference",reference.trim());
   const r=await fetch("/api/me/revenue/plus-v2/payment-methods/receipt",{method:"POST",credentials:"same-origin",body:fd});
   const data=await r.json() as {ok?:boolean;code?:string;message?:string};
   if(!r.ok||!data.ok)throw Error(data.message||data.code||"ارسال رسید ناموفق بود.");
   setNotice(data.message||"رسید دریافت شد.");setCurrent(null);setFile(null);setReference("");await refresh();
  }catch(e){setNotice(e instanceof Error?e.message:"ارسال ناموفق بود")}
  finally{setBusy(false);}
 }
 const seconds=current?.expiresAt?Math.max(0,Math.ceil((Date.parse(current.expiresAt)-clock)/1000)):0;
 const label=(seconds:number)=>`${String(Math.floor(seconds/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`;
 const button="min-h-11 cursor-pointer rounded-xl border px-3 text-xs font-bold transition hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-500";
 return <main dir="rtl" className="rawag-plus-ui w-full min-w-0 space-y-5 overflow-x-clip pb-[calc(5rem+env(safe-area-inset-bottom))]">
  <section className="rounded-[24px] border border-violet-100 bg-gradient-to-l from-violet-50 to-white p-5 shadow-sm sm:p-7">
   
   <h1 className="mt-3 text-xl font-black text-slate-900">روش‌های پرداخت رواج پلاس</h1>
   <p className="mt-2 text-xs font-semibold leading-7 text-slate-600">قیمت از کاتالوگ مصوب مدیر گرفته می‌شود. پرداخت تستی واقعی نیست؛ کارت‌به‌کارت فقط پس از تأیید واریز توسط مدیر فعال می‌شود.</p>
  </section>
  {notice&&<p role="status" aria-live="polite" className="rounded-xl border border-violet-100 bg-white p-4 text-sm font-bold text-violet-800">{notice}</p>}
  <section className="min-w-0 max-w-full rounded-2xl border border-violet-100 bg-white p-4 shadow-sm sm:p-5">
   <h2 className="text-sm font-black">انتخاب پلن و دوره</h2>
   <div role="group" aria-label="پلن" className="mt-3 flex flex-wrap gap-2">
    {plans.map(o=><button key={o.key} type="button" aria-pressed={plan===o.key} onClick={()=>setPlan(o.key)}
     className={`${button} ${plan===o.key?"border-violet-600 bg-violet-50 text-violet-800":"border-slate-200 text-slate-600"}`}>{o.title}</button>)}
   </div>
   <div role="group" aria-label="مدت" className="mt-3 flex flex-wrap gap-2">
    {terms.map(t=><button key={t} type="button" aria-pressed={term===t} onClick={()=>setTerm(t)}
     className={`${button} ${term===t?"border-violet-600 bg-violet-50 text-violet-800":"border-slate-200 text-slate-600"}`}>{t.toLocaleString("fa-IR")} ماه</button>)}
   </div>
   <h3 className="mt-5 text-sm font-black">روش پرداخت</h3>
   <div className="mt-3 grid gap-3 sm:grid-cols-2">
    <button type="button" disabled={!status?.methods?.manual.enabled} onClick={()=>setChosen("manual")}
     className={`${button} p-4 text-right disabled:cursor-not-allowed disabled:opacity-50 ${chosen==="manual"?"border-violet-600 bg-violet-50":"border-slate-200"}`}>کارت‌به‌کارت · ۱۵ دقیقه · تأیید ادمین</button>
    <button type="button" disabled={!status?.methods?.demo.enabled} onClick={()=>setChosen("demo")}
     className={`${button} p-4 text-right disabled:cursor-not-allowed disabled:opacity-50 ${chosen==="demo"?"border-violet-600 bg-violet-50":"border-slate-200"}`}>درگاه تستی با کد محرمانه · بدون انتقال وجه</button>
    {["زرین‌پال","به‌پرداخت ملت"].map(n=><div key={n} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs font-semibold text-slate-500">{n} · فعلاً غیرفعال</div>)}
   </div>
   {chosen==="demo"&&<label className="mt-3 block text-xs font-bold">کد محرمانه تست
    <input type="password" autoComplete="off" value={code} maxLength={128} onChange={e=>setCode(e.target.value)}
      className="mt-2 min-h-11 w-full min-w-0 max-w-full rounded-xl border border-violet-200 px-3 text-base outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-violet-300 motion-reduce:transition-none"/></label>}
   <button type="button" disabled={busy||(chosen==="manual"?!status?.methods?.manual.enabled:!status?.methods?.demo.enabled)}
    onClick={()=>void start()} className="mt-4 min-h-12 cursor-pointer rounded-xl bg-violet-700 px-5 text-sm font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-40">ثبت درخواست با قیمت مصوب</button>
  </section>
  {current&&<section className="rounded-2xl border border-violet-100 bg-white p-5">
   <h2 className="text-sm font-black">درخواست {current.orderCode}</h2>
   <p className="mt-2 text-sm font-bold">مبلغ: {current.amount?.toLocaleString("fa-IR")} تومان</p>
   {current.method==="manual"&&<><p role="timer" className="mt-2 text-lg font-black text-violet-700">زمان باقی‌مانده: {label(seconds)}</p>
    {current.card&&<div className="mt-3 min-w-0 break-words rounded-xl bg-slate-50 p-4 text-xs leading-7 text-slate-700">
     <p>شماره کارت: <span dir="ltr" className="inline-block max-w-full break-all font-black tabular-nums">{current.card.number}</span></p>
     <p>به نام: {current.card.holder} · بانک: {current.card.bank}</p>
    </div>}
    <p className="mt-3 text-xs font-bold text-amber-800">اگر مبلغ را واریز کردی، قبل از پایان مهلت ۱۵ دقیقه‌ای تصویر رسید را بفرست. تا تأیید مستقل ادمین دسترسی فعال نمی‌شود.</p>
    <label className="mt-3 block text-xs font-bold">شماره پیگیری روی رسید
     <input value={reference} onChange={e=>setReference(e.target.value)} maxLength={80}
      className="mt-2 min-h-11 w-full rounded-xl border border-violet-200 px-3 text-base outline-none focus:ring-2 focus:ring-violet-300"/></label>
    <label className="mt-3 block text-xs font-bold">تصویر رسید (PNG، JPG یا WebP تا ۲ مگابایت)
     <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setFile(e.target.files?.[0]||null)}
      className="mt-2 block w-full min-w-0 max-w-full cursor-pointer text-base file:mr-3 file:cursor-pointer file:rounded-xl file:border-0 file:bg-violet-50 file:px-3 file:py-2 file:text-sm file:font-bold file:text-violet-700"/></label>
    <button type="button" disabled={busy||seconds<=0||!file||reference.trim().length<4}
      onClick={()=>void upload()} className="mt-3 min-h-12 cursor-pointer rounded-xl bg-violet-700 px-5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">ارسال خصوصی رسید</button>
   </>}
   {current.method==="demo"&&<p className="mt-3 text-xs font-bold text-violet-700">شبیه‌سازی انجام شد؛ هیچ پولی منتقل و هیچ اشتراک پولی صادر نشد.</p>}
  </section>}
  <section className="rounded-2xl border border-violet-100 bg-white p-5">
   <h2 className="text-sm font-black">پیگیری درخواست‌ها</h2>
   <button type="button" onClick={()=>void refresh()} className="mt-2 min-h-11 cursor-pointer rounded-xl border border-violet-200 px-4 text-xs font-bold text-violet-700 hover:bg-violet-50">به‌روزرسانی وضعیت</button>
   <div className="mt-3 space-y-3">{(status?.requests||[]).map(o=><div key={o.id} className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs leading-7 [overflow-wrap:anywhere]">
    <p className="break-words font-black">{o.orderCode} · {o.amount.toLocaleString("fa-IR")} تومان</p>
    <p>وضعیت: {o.mock?"تست (بدون پرداخت) ":o.reviewStatus==="approved"?"تأیید بانکی":o.reviewStatus==="rejected"?"رد شده":o.receiptSubmitted?"در انتظار بررسی مدیر":o.expired?"مهلت پایان یافته":"در انتظار رسید"}</p>
    {!o.mock&&!o.receiptSubmitted&&!o.expired&&<button type="button" className="cursor-pointer text-violet-700 hover:underline"
      onClick={()=>{setCurrent({ok:true,method:"manual",paymentId:o.id,orderCode:o.orderCode,amount:o.amount,expiresAt:o.expiresAt,card:o.cardSnapshot||null});setReference("");setFile(null)}}>بارگذاری رسید برای این سفارش</button>}
   </div>)}
   </div>
  </section>
 </main>;
}
