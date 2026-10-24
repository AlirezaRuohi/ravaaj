"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock3, RefreshCw, Search, ShieldCheck, XCircle } from "lucide-react";

type Scope = "identity" | "settlement";
type Item = { id: string; kind: string; title: string; status: string; updatedAt: string; requestedAt?: string;
  phone?: string | null; email?: string | null; city?: string | null; phoneVerified?: boolean; emailVerified?: boolean;
  holderName?: string; ibanMasked?: string; lastReason?: string };
type Payload = { items: Item[]; total: number; pageSize: number; error?: string };
type Decision = "approve" | "reject" | "request_changes";
const btn = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600";
const date = (value: string) => new Date(value).toLocaleString("fa-IR", {dateStyle:"medium",timeStyle:"short"});

export function CreatorVerificationAdminClient() {
  const params=useSearchParams();
  const [scope,setScope]=useState<Scope>(params.get("scope")==="settlement"?"settlement":"identity");
  const [status,setStatus]=useState("pending");
  const [search,setSearch]=useState(params.get("focus")||"");
  const [query,setQuery]=useState(params.get("focus")||"");
  const [page,setPage]=useState(1);
  const [data,setData]=useState<Payload>({items:[],total:0,pageSize:20});
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [selected,setSelected]=useState<Item|null>(null);
  const [decision,setDecision]=useState<Decision>("approve");
  const [reason,setReason]=useState("");
  const [saving,setSaving]=useState(false);
  const [reload,setReload]=useState(0);
  const load=useCallback(async()=>{
    setBusy(true);setError("");
    try{
      const p=new URLSearchParams({scope,status,page:String(page)});
      if(query)p.set("q",query);
      const res=await fetch("/api/admin/creator-verifications?"+p,{cache:"no-store"});
      const body=await res.json() as Payload;
      if(!res.ok)throw new Error(body.error||"دریافت درخواست‌ها ناموفق بود.");
      setData(body);
    }catch(cause){setError(cause instanceof Error?cause.message:"خطا در دریافت");}
    finally{setBusy(false);}
  },[scope,status,page,query,reload]);
  useEffect(()=>scheduleEffectTask(load),[load]);
  async function submit(){
    if(!selected||saving||(decision!=="approve"&&reason.trim().length<8))return;
    setSaving(true);setMessage("");
    try{
      const res=await fetch("/api/admin/creator-verifications",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({scope,id:selected.id,action:decision,reason})});
      const body=await res.json();
      if(!res.ok)throw new Error(body.error||"ثبت تصمیم انجام نشد.");
      setSelected(null);setReason("");setMessage(body.message||"تصمیم ثبت شد.");setReload(v=>v+1);
    }catch(cause){setMessage(cause instanceof Error?cause.message:"ثبت تصمیم ناموفق بود.");}
    finally{setSaving(false);}
  }
  return <main dir="rtl" className="space-y-5 pb-12">
    <header className="rounded-3xl bg-gradient-to-l from-violet-950 to-violet-800 p-5 text-white shadow-lg shadow-violet-100">
      <div className="flex items-center gap-3"><ShieldCheck className="h-7 w-7 text-violet-200"/><div><h1 className="text-xl font-black">درخواست‌های احراز و تسویه</h1><p className="mt-1 text-xs text-violet-100">بررسی، تصمیم مستند و ثبت سابقه ادمین</p></div></div>
    </header>
    <div className="flex flex-wrap gap-2">
      {([{key:"identity",label:"احراز سازنده"},{key:"settlement",label:"حساب تسویه"}] as const).map(item=><button type="button" key={item.key} onClick={()=>{setScope(item.key);setStatus("pending");setPage(1);setQuery("");setSearch("");setSelected(null)}} className={btn+" "+(scope===item.key?"bg-violet-700 text-white":"bg-violet-50 text-violet-700 hover:bg-violet-100")}>{item.label}</button>)}
      <Link href="/admin/queues" className={btn+" mr-auto border border-violet-200 text-violet-700 no-underline"}>صف کاری</Link>
    </div>
    <section className="rounded-3xl border border-violet-100 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap gap-2">
        {[{key:"pending",label:"در انتظار"},{key:"verified",label:"تأییدشده"},{key:"rejected",label:"ردشده"},{key:"all",label:"همه"}].map(item=><button type="button" key={item.key} onClick={()=>{setStatus(item.key);setPage(1)}} className={btn+" "+(status===item.key?"bg-violet-700 text-white":"bg-slate-50 text-slate-600 hover:bg-violet-50")}>{item.label}</button>)}
        <button type="button" onClick={()=>setReload(v=>v+1)} className={btn+" mr-auto bg-slate-50 text-slate-700 hover:bg-violet-50"}><RefreshCw className="h-4 w-4"/> به‌روزرسانی</button>
      </div>
      <form className="mt-4 flex min-w-0 items-center gap-2" onSubmit={e=>{e.preventDefault();setQuery(search);setPage(1)}}>
        <input className="admin-input min-w-0 flex-1" placeholder="جست‌وجوی نام یا شناسه" aria-label="جست‌وجوی درخواست" value={search} onChange={e=>setSearch(e.target.value)}/>
        <button type="submit" className={btn+" bg-violet-700 text-white"}><Search className="h-4 w-4"/> جست‌وجو</button>
      </form>
      <p className="mt-3 text-xs font-bold text-slate-500">{busy?"در حال دریافت…":data.total.toLocaleString("fa-IR")+" درخواست"}</p>
      {error?<p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>:null}
      {message?<p role="status" className="mt-3 rounded-xl bg-violet-50 p-3 text-sm font-bold text-violet-800">{message}</p>:null}
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {!busy&&!error&&!data.items.length?<p className="rounded-xl bg-slate-50 p-5 text-sm font-bold text-slate-500">درخواستی در این وضعیت وجود ندارد.</p>:null}
        {data.items.map(item=><article key={item.id} className="min-w-0 rounded-2xl border border-slate-200 p-4 transition-colors hover:border-violet-200">
          <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="truncate text-sm font-black text-slate-900">{item.title}</h2><p className="mt-1 text-xs font-bold text-slate-500">{item.kind==="organization"?"شرکتی":"شخصی"} · {item.status}</p></div><span className="text-[11px] font-bold text-slate-400">{date(item.requestedAt||item.updatedAt)}</span></div>
          <div className="mt-3 space-y-1 text-xs font-bold leading-6 text-slate-600">
            {scope==="identity"?<><p>{item.phone||"موبایل نامشخص"} · {item.email||"ایمیل نامشخص"}</p><p>موبایل: {item.phoneVerified?"تأیید شده":"تأیید نشده"} · ایمیل: {item.emailVerified?"تأیید شده":"تأیید نشده"}</p><p>شهر: {item.city||"ثبت نشده"}</p></>:<><p>صاحب حساب: {item.holderName}</p><p dir="ltr" className="text-right">{item.ibanMasked}</p></>}
            {item.lastReason?<p className="text-rose-700">دلیل قبلی: {item.lastReason}</p>:null}
          </div>
          {item.status==="pending"?<button type="button" onClick={()=>{setSelected(item);setDecision("approve");setReason("");setMessage("")}} className={btn+" mt-3 bg-violet-700 text-white hover:bg-violet-800"}>بررسی و ثبت تصمیم</button>:null}
        </article>)}
      </div>
      <div className="mt-5 flex items-center justify-between gap-3 text-xs font-bold text-slate-600"><button type="button" disabled={busy||page<=1} onClick={()=>setPage(v=>Math.max(1,v-1))} className={btn+" bg-slate-100 disabled:opacity-40"}>قبلی</button><span>صفحه {page.toLocaleString("fa-IR")} از {Math.max(1,Math.ceil(data.total/data.pageSize)).toLocaleString("fa-IR")}</span><button type="button" disabled={busy||page*data.pageSize>=data.total} onClick={()=>setPage(v=>v+1)} className={btn+" bg-slate-100 disabled:opacity-40"}>بعدی</button></div>
    </section>
    {selected?<div role="dialog" aria-modal="true" aria-label="رسیدگی به درخواست" className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl">
        <h2 className="text-lg font-black text-slate-900">بررسی {selected.title}</h2>
        <p className="mt-2 text-xs font-bold leading-6 text-amber-800">تأیید فقط پس از بررسی واقعی مشخصات و مدارک. استعلام خودکار هویت و مالکیت شبا در این مرحله انجام نمی‌شود.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {([{key:"approve",label:"تأیید",Icon:CheckCircle2},{key:"reject",label:"رد",Icon:XCircle},...(scope==="identity"?[{key:"request_changes",label:"درخواست اصلاح",Icon:Clock3}]:[])] as const).map(({key,label,Icon})=><button type="button" key={key} className={btn+" "+(decision===key?"bg-violet-700 text-white":"bg-slate-100 text-slate-700")} onClick={()=>setDecision(key as Decision)}><Icon className="h-4 w-4"/>{label}</button>)}
        </div>
        <label className="mt-4 block text-xs font-black text-slate-700">دلیل قابل نمایش برای کاربر {decision==="approve"?"(اختیاری)":"(اجباری)"}</label>
        <textarea className="admin-textarea mt-2 min-h-24 w-full" placeholder="دلیل عمومی را وارد کن؛ این متن در اعلان کاربر نمایش داده می‌شود." value={reason} onChange={e=>setReason(e.target.value)}/>
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={()=>setSelected(null)} className={btn+" bg-slate-100 text-slate-700"}>انصراف</button><button type="button" disabled={saving||(decision!=="approve"&&reason.trim().length<8)} onClick={()=>void submit()} className={btn+" bg-violet-700 text-white disabled:opacity-50"}>{saving?"در حال ثبت…":"ثبت تصمیم"}</button></div>
      </div>
    </div>:null}
  </main>;
}
