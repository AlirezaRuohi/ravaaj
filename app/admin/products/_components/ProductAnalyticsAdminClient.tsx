"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Row = {
  id: string; slug: string; title: string; category: string | null; status: string; ownerName: string | null;
  validViews: number; uniqueVisitors: number; outboundClicks: number; activeFollowers: number;
  growth: { state: string; delta: number; percent: number | null };
};
type Payload = { items: Row[]; totalFiltered: number; page: number; pageSize: number; metadata: { coverage: string; dataStartAt: string | null; lastAggregatedAt: string | null } };

const statusLabel: Record<string,string> = { draft:"پیش‌نویس", pending_review:"در انتظار", needs_edit:"نیازمند اصلاح", approved:"تأییدشده", published:"منتشرشده", paused:"متوقف", rejected:"ردشده", removed:"حذف‌شده" };

export default function ProductAnalyticsAdminClient() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [data,setData]=useState<Payload|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [query,setQuery]=useState(sp.get("q")||"");

  const params = useMemo(() => {
    const p = new URLSearchParams(sp.toString());
    if (!p.get("page")) p.set("page","1");
    if (!p.get("pageSize")) p.set("pageSize","25");
    if (!p.get("sort")) p.set("sort","updatedAt");
    if (!p.get("direction")) p.set("direction","desc");
    p.set("timezone","Asia/Tehran");
    return p;
  },[sp]);

  useEffect(() => {
    const c = new AbortController();
    setLoading(true); setError("");
    fetch(`/api/admin/products/analytics?${params.toString()}`,{signal:c.signal,credentials:"include"})
      .then(async r => { if(!r.ok) throw new Error((await r.json().catch(()=>({}))).error||"خطا در دریافت گزارش"); return r.json(); })
      .then(setData).catch(e=>{if(e.name!=="AbortError") setError(String(e.message||e));}).finally(()=>setLoading(false));
    return ()=>c.abort();
  },[params]);

  useEffect(() => {
    const t=setTimeout(()=>{
      const p=new URLSearchParams(sp.toString());
      if(query.trim()) p.set("q",query.trim()); else p.delete("q");
      p.set("page","1");
      if(p.toString()!==sp.toString()) router.replace(`${pathname}?${p.toString()}`,{scroll:false});
    },300);
    return ()=>clearTimeout(t);
  },[query,pathname,router,sp]);

  const setParam=(key:string,value:string)=>{const p=new URLSearchParams(sp.toString()); if(value)p.set(key,value);else p.delete(key); if(key!=="page") p.set("page","1"); router.replace(`${pathname}?${p.toString()}`,{scroll:false});};
  const page=Number(sp.get("page")||1), pageSize=Number(sp.get("pageSize")||25), pages=Math.max(1,Math.ceil((data?.totalFiltered||0)/pageSize));

  return <main dir="rtl" className="p-4 sm:p-6 lg:p-8">
    <div className="mx-auto max-w-[1500px] space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div><h1 className="text-2xl font-black text-slate-950">محصولات</h1><p className="mt-1 text-sm font-bold text-slate-500">{data ? `${data.totalFiltered.toLocaleString("fa-IR")} نتیجه` : "مدیریت و تحلیل محصولات"}</p></div>
        <div className="flex gap-2"><Link href="/admin/products/new" className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-black text-white no-underline">افزودن محصول</Link></div>
      </div>

      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-2 xl:grid-cols-6">
        <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="جست‌وجو نام، slug یا ID" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400 xl:col-span-2" />
        <select value={sp.get("status")||""} onChange={e=>setParam("status",e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="">همه وضعیت‌ها</option>{Object.entries(statusLabel).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
        <input value={sp.get("category")||""} onChange={e=>setParam("category",e.target.value)} placeholder="دسته‌بندی" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
        <select value={sp.get("sort")||"updatedAt"} onChange={e=>setParam("sort",e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="updatedAt">آخرین ویرایش</option><option value="views">بازدید بازه</option><option value="outbound">کلیک خروجی</option><option value="followers">دنبال‌کننده فعال</option><option value="growth">رشد/افت</option><option value="title">نام محصول</option></select>
        <select value={String(pageSize)} onChange={e=>setParam("pageSize",e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">{[25,50,100].map(v=><option key={v} value={v}>{v.toLocaleString("fa-IR")} ردیف</option>)}</select>
      </section>

      {data?.metadata ? <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-500">
        <span className="rounded-full bg-slate-100 px-3 py-1.5">پوشش: {data.metadata.coverage==="complete"?"کامل":data.metadata.coverage==="partial"?"ناقص":"هنوز داده‌ای نیست"}</span>
        {data.metadata.dataStartAt ? <span className="rounded-full bg-slate-100 px-3 py-1.5">شروع داده معتبر: {new Date(data.metadata.dataStartAt).toLocaleString("fa-IR")}</span>:null}
        {data.metadata.lastAggregatedAt ? <span className="rounded-full bg-slate-100 px-3 py-1.5">آخرین رویداد: {new Date(data.metadata.lastAggregatedAt).toLocaleString("fa-IR")}</span>:null}
      </div>:null}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {error ? <div className="p-6 text-sm font-bold text-rose-600">{error}</div> : null}
        <div className="overflow-x-auto">
          <table className="min-w-[1050px] w-full text-right text-sm">
            <thead className="sticky top-0 bg-slate-50 text-xs font-black text-slate-500"><tr><th className="px-4 py-3">محصول</th><th className="px-4 py-3">وضعیت</th><th className="px-4 py-3">مالک</th><th className="px-4 py-3">بازدید معتبر</th><th className="px-4 py-3">یکتا</th><th className="px-4 py-3">کلیک خروجی</th><th className="px-4 py-3">رشد/افت</th><th className="px-4 py-3">دنبال‌کننده فعال</th><th className="px-4 py-3">عملیات</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{loading && !data ? <tr><td colSpan={9} className="p-8 text-center text-slate-400">در حال بارگذاری…</td></tr> : (data?.items||[]).map(row=><tr key={row.id} className="hover:bg-slate-50/70">
              <td className="px-4 py-3"><div className="font-black text-slate-900">{row.title}</div><div className="mt-1 text-[11px] font-mono text-slate-400">{row.slug}</div></td>
              <td className="px-4 py-3 font-bold">{statusLabel[row.status]||row.status}</td><td className="px-4 py-3">{row.ownerName||"—"}</td>
              <td className="px-4 py-3 font-black">{row.validViews.toLocaleString("fa-IR")}</td><td className="px-4 py-3">{row.uniqueVisitors.toLocaleString("fa-IR")}</td><td className="px-4 py-3">{row.outboundClicks.toLocaleString("fa-IR")}</td>
              <td className="px-4 py-3">{row.growth.state==="new"?"جدید":row.growth.percent==null?"—":`${row.growth.percent>0?"+":""}${row.growth.percent.toFixed(1)}٪`}</td>
              <td className="px-4 py-3">{row.activeFollowers.toLocaleString("fa-IR")}</td>
              <td className="px-4 py-3"><div className="flex gap-2"><Link href={`/admin/products/${row.id}/analytics`} className="font-black text-violet-700">تحلیل</Link><Link href={`/admin/products/${row.id}`} className="font-black text-slate-600">ویرایش</Link></div></td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm"><button disabled={page<=1} onClick={()=>setParam("page",String(page-1))} className="rounded-lg border px-3 py-1.5 disabled:opacity-40">قبلی</button><span className="font-bold text-slate-500">صفحه {page.toLocaleString("fa-IR")} از {pages.toLocaleString("fa-IR")}</span><button disabled={page>=pages} onClick={()=>setParam("page",String(page+1))} className="rounded-lg border px-3 py-1.5 disabled:opacity-40">بعدی</button></div>
      </div>
    </div>
  </main>;
}
