"use client";
import { useEffect, useState } from "react";
import { Search, Loader2 } from "lucide-react";
type Product = { id:string; slug:string; title:string };
type Response = { ok?:boolean; items?:Product[]; hasMore?:boolean; message?:string };
export default function ServiceProductPicker({workspaceId,value,onChange}:{workspaceId:string;value:string;onChange:(id:string)=>void}) {
  const [query,setQuery]=useState("");
  const [page,setPage]=useState(1);
  const [rows,setRows]=useState<Product[]>([]);
  const [chosen,setChosen]=useState<Product|null>(null);
  const [hasMore,setHasMore]=useState(false);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    if(!workspaceId){setRows([]);return;}
    const controller=new AbortController();
    const timer=window.setTimeout(async()=>{
      setLoading(true);setError("");
      try{
        const params=new URLSearchParams({workspaceId,q:query,page:String(page)});
        const response=await fetch("/api/me/services/eligible-products?"+params,{credentials:"same-origin",cache:"no-store",signal:controller.signal});
        const data=await response.json() as Response;
        if(!response.ok||!data.ok)throw Error(data.message||"دریافت محصول ممکن نیست.");
        if(!controller.signal.aborted){setRows(old=>page===1?(data.items||[]):[...old.filter(x=>!(data.items||[]).some(y=>y.id===x.id)),...(data.items||[])]);setHasMore(data.hasMore===true);}
      }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"خطا در جست‌وجو");}
      finally{if(!controller.signal.aborted)setLoading(false);}
    },250);
    return ()=>{window.clearTimeout(timer);controller.abort();};
  },[workspaceId,query,page]);
  useEffect(()=>{
    if(!value||rows.some(x=>x.id===value))return;
    const controller=new AbortController();
    void fetch("/api/me/services/eligible-products?workspaceId="+encodeURIComponent(workspaceId)+"&selected="+encodeURIComponent(value),{cache:"no-store",signal:controller.signal})
      .then(r=>r.ok?r.json() as Promise<Response>:null).then(d=>{if(!controller.signal.aborted&&d?.items?.[0])setChosen(d.items[0]);}).catch(()=>{});
    return ()=>controller.abort();
  },[workspaceId,value,rows]);
  const selected=rows.find(x=>x.id===value)||(chosen?.id===value?chosen:null);
  return <section className="min-w-0 rounded-2xl border border-violet-100 bg-violet-50/30 p-3">
    <label htmlFor="service-product-search" className="block text-xs font-black text-slate-700">انتخاب محصول منتشرشده</label>
    <div className="relative mt-2"><Search size={16} className="pointer-events-none absolute right-3 top-3.5 text-violet-700"/>
      <input id="service-product-search" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}
        placeholder="نام، شناسه یا نام سازنده" className="min-h-11 w-full rounded-xl border border-violet-200 bg-white pr-10 pl-3 text-sm outline-none focus:border-violet-500"/></div>
    {selected&&<p className="mt-2 text-xs font-black text-violet-700">انتخاب‌شده: {selected.title}</p>}
    {loading&&<p role="status" className="mt-2 flex items-center gap-2 text-xs text-slate-500"><Loader2 size={14} className="animate-spin"/> بارگذاری...</p>}
    {error&&<p role="alert" className="mt-2 text-xs text-rose-700">{error}</p>}
    <div role="group" aria-label="نتایج جست‌وجوی محصول" className="ravaj-connection-scroll mt-2 max-h-60 space-y-1 overflow-y-auto rounded-xl bg-white p-1">
      {rows.map(row=><button key={row.id} type="button" aria-pressed={value===row.id} onClick={()=>{setChosen(row);onChange(row.id);}}
        className={"block min-h-11 w-full cursor-pointer rounded-xl px-3 py-2 text-right text-xs transition focus-visible:outline-2 focus-visible:outline-violet-600 "+(value===row.id?"bg-violet-100 font-black text-violet-900":"text-slate-700 hover:bg-violet-50")}>
        <span className="block truncate">{row.title}</span><span className="block truncate text-[10px] opacity-60">{row.slug}</span></button>)}
      {!loading&&!error&&!rows.length&&<p className="p-3 text-xs text-slate-500">محصول تأییدشده‌ای پیدا نشد؛ ابتدا محصول خودت را ثبت و منتشر کن.</p>}
    </div>
    {hasMore&&<button type="button" disabled={loading} onClick={()=>setPage(p=>p+1)} className="mt-2 min-h-10 rounded-xl border border-violet-200 px-3 text-xs font-black text-violet-700 disabled:opacity-50">نمایش بیشتر</button>}
  </section>;
}
