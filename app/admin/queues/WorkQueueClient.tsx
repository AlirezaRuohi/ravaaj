"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { AlertTriangle, ArrowLeft, ClipboardList, RefreshCw, Search } from "lucide-react";

type Task={id:string;category:string;label:string;title:string;description:string;href:string;status:string;updatedAt:string;priority:"normal"|"high"};
type Queue={items:Task[];total:number;page:number;pageSize:number;counts:Record<string,number>;categories:{key:string;label:string}[];error?:string;degraded?:boolean;failedCategories?:string[]};
const btn="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600";
const date=(s:string)=>new Date(s).toLocaleString("fa-IR",{dateStyle:"medium",timeStyle:"short"});
export function WorkQueueClient(){
  const [category,setCategory]=useState("all");
  const [search,setSearch]=useState("");
  const [query,setQuery]=useState("");
  const [page,setPage]=useState(1);
  const [data,setData]=useState<Queue>({items:[],total:0,page:1,pageSize:24,counts:{},categories:[]});
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [reload,setReload]=useState(0);
  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const p=new URLSearchParams({category,page:String(page)});
      if(query.trim())p.set("q",query.trim());
      const res=await fetch("/api/admin/work-queue?"+p,{cache:"no-store"});
      const body=await res.json() as Queue;
      if(!res.ok)throw new Error(body.error||"دریافت صف کاری ناموفق بود.");
      setData(body);
    }catch(cause){setError(cause instanceof Error?cause.message:"خطا در دریافت صف");}
    finally{setLoading(false);}
  },[category,page,query,reload]);
  useEffect(()=>scheduleEffectTask(load),[load]);
  return <main dir="rtl" className="space-y-5 pb-12">
    <header className="rounded-3xl bg-gradient-to-l from-violet-950 to-violet-800 p-5 text-white shadow-lg shadow-violet-100">
      <div className="flex items-center gap-3"><ClipboardList className="h-8 w-8 text-violet-200"/><div><h1 className="text-xl font-black">صف کاری یکپارچه</h1><p className="mt-1 text-xs font-bold text-violet-100">پرونده‌های باز از وضعیت واقعی ثبت محصول، ویرایش، احراز و سایر درخواست‌ها خوانده می‌شوند.</p></div></div>
      <div className="mt-5 flex flex-wrap items-center gap-3"><div className="rounded-xl bg-white/15 px-4 py-2 text-sm font-black">{data.total.toLocaleString("fa-IR")} مورد نیازمند اقدام</div><button type="button" onClick={()=>setReload(v=>v+1)} className={btn+" bg-white text-violet-700 hover:bg-violet-50"}><RefreshCw className="h-4 w-4"/> به‌روزرسانی</button></div>
    </header>
    <section className="rounded-3xl border border-violet-100 bg-white p-4 shadow-sm">
      <div className="ravaj-connection-scroll flex gap-2 overflow-x-auto pb-3">
        {[{key:"all",label:"همه موارد"},...data.categories].map(c=><button key={c.key} type="button" onClick={()=>{setCategory(c.key);setPage(1)}} className={btn+" shrink-0 "+(category===c.key?"bg-violet-700 text-white":"bg-slate-50 text-slate-600 hover:bg-violet-50")}>{c.label}{data.counts[c.key]!==undefined?" ("+data.counts[c.key].toLocaleString("fa-IR")+")":""}</button>)}
      </div>
      <form onSubmit={e=>{e.preventDefault();setQuery(search);setPage(1)}} className="flex min-w-0 items-center gap-2"><input className="admin-input min-w-0 flex-1" aria-label="جست‌وجو در صف" placeholder="جست‌وجوی عنوان، شناسه یا پرونده" value={search} onChange={e=>setSearch(e.target.value)}/><button type="submit" className={btn+" bg-violet-700 text-white"}><Search className="h-4 w-4"/> جست‌وجو</button></form>
      {error?<p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-black text-rose-700">{error}</p>:null}
      {data.degraded&&!loading&&!error?<p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-900">برخی بخش‌های صف کاری دریافت نشدند. درخواست‌های قابل دریافت نمایش داده شده‌اند. {data.failedCategories?.length?`بخش‌های ناموفق: ${data.failedCategories.map(key=>data.categories.find(item=>item.key===key)?.label??key).join("، ")}`:""} برای دریافت مجدد، روی «به‌روزرسانی» بزن.</p>:null}
      {loading?<div aria-busy="true" className="mt-4 space-y-3">{[1,2,3].map(k=><div key={k} className="h-24 animate-pulse rounded-2xl bg-slate-100"/>)}</div>:!data.items.length?<p className="mt-4 rounded-xl bg-slate-50 p-6 text-sm font-bold text-slate-500">پرونده بازی در این دسته پیدا نشد.</p>:<div className="mt-4 grid gap-3 lg:grid-cols-2">
        {data.items.map(item=><article key={item.id} className="min-w-0 rounded-2xl border border-slate-200 p-4 transition-colors hover:border-violet-200">
          <div className="flex flex-wrap items-start justify-between gap-2"><span className="rounded-lg bg-violet-50 px-2 py-1 text-[11px] font-black text-violet-700">{item.label}</span>{item.priority==="high"?<span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-black text-amber-800"><AlertTriangle className="h-3.5 w-3.5"/> اولویت بالا</span>:null}</div>
          <h2 className="mt-3 line-clamp-2 text-sm font-black leading-7 text-slate-900">{item.title}</h2>
          <p className="mt-1 line-clamp-2 text-xs font-bold leading-6 text-slate-500">{item.description}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3"><span className="text-[11px] font-bold text-slate-500">{date(item.updatedAt)} · {item.status}</span><Link href={item.href} className={btn+" bg-violet-700 text-white no-underline hover:bg-violet-800"}>بررسی پرونده <ArrowLeft className="h-4 w-4"/></Link></div>
        </article>)}
      </div>}
      <div className="mt-5 flex items-center justify-between gap-2 text-xs font-black text-slate-600"><button type="button" disabled={page===1||loading} className={btn+" bg-slate-100 disabled:opacity-40"} onClick={()=>setPage(p=>Math.max(1,p-1))}>قبلی</button><span>صفحه {page.toLocaleString("fa-IR")} از {Math.max(1,Math.ceil(data.total/data.pageSize)).toLocaleString("fa-IR")}</span><button type="button" disabled={loading||page*data.pageSize>=data.total} className={btn+" bg-slate-100 disabled:opacity-40"} onClick={()=>setPage(p=>p+1)}>بعدی</button></div>
    </section>
  </main>;
}
