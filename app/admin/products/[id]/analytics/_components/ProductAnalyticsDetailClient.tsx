"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type SummaryPayload = {
  product: { id: string; slug: string; title: string; status: string; ownerName: string | null };
  summary: {
    validViews: number; uniqueVisitors: number; sessions: number; outboundClicks: number;
    active?: Record<string, number>; growth: { state: string; delta: number; percent: number | null };
  };
  metadata: { coverage: string; dataStartAt: string | null };
};
type SourceRow = { acquisitionChannel: string | null; referrerHost: string | null; discoveryPlacement: string | null; sessions: number; views: number; outboundClicks: number };
type AudienceRow = { id: string; type: string; createdAt: string; user?: { id: string; name?: string | null; username?: string | null } | null };

export default function ProductAnalyticsDetailClient({ id, returnTo }: { id: string; returnTo: string }) {
  const [data,setData]=useState<SummaryPayload|null>(null);
  const [sources,setSources]=useState<SourceRow[]>([]);
  const [audience,setAudience]=useState<AudienceRow[]>([]);
  const [tab,setTab]=useState<"performance"|"sources"|"audience">("performance");
  const [audienceForbidden,setAudienceForbidden]=useState(false);

  useEffect(()=>{fetch(`/api/admin/products/${id}/analytics?timezone=Asia/Tehran`,{credentials:"include"}).then(r=>r.ok?r.json():Promise.reject()).then(setData).catch(()=>{});},[id]);
  useEffect(()=>{if(tab!=="sources")return;fetch(`/api/admin/products/${id}/analytics/sources?timezone=Asia/Tehran`,{credentials:"include"}).then(r=>r.ok?r.json():Promise.reject()).then(d=>setSources(d.items||[])).catch(()=>{});},[id,tab]);
  useEffect(()=>{if(tab!=="audience")return;fetch(`/api/admin/products/${id}/analytics/audience?state=active&timezone=Asia/Tehran`,{credentials:"include"}).then(async r=>{if(r.status===403){setAudienceForbidden(true);return null;}return r.ok?r.json():Promise.reject();}).then(d=>{if(d)setAudience(d.items||[])}).catch(()=>{});},[id,tab]);

  if(!data)return <div dir="rtl" className="p-8 font-bold text-slate-500">در حال دریافت گزارش…</div>;
  const s=data.summary;
  return <main dir="rtl" className="p-4 sm:p-6 lg:p-8"><div className="mx-auto max-w-6xl space-y-5">
    <div className="flex items-center justify-between gap-4"><div><Link href={returnTo} className="text-xs font-black text-violet-600">بازگشت به محصولات</Link><h1 className="mt-2 text-2xl font-black">{data.product.title}</h1><p className="mt-1 text-sm font-bold text-slate-500">{data.product.ownerName||"بدون مالک"} · {data.product.status}</p></div><a href={`/products/${data.product.slug}`} target="_blank" className="rounded-xl border px-4 py-2 text-sm font-black">صفحه عمومی</a></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[
      ["بازدید معتبر",s.validViews],["بازدیدکننده یکتا",s.uniqueVisitors],["نشست",s.sessions],["کلیک خروجی",s.outboundClicks],["دنبال‌کننده فعال",s.active?.follow||0]
    ].map(([l,v])=><div key={String(l)} className="rounded-2xl border bg-white p-4"><div className="text-xs font-bold text-slate-500">{l}</div><div className="mt-2 text-2xl font-black">{Number(v).toLocaleString("fa-IR")}</div></div>)}</div>
    <div className="flex gap-2 border-b pb-2">{(["performance","sources","audience"] as const).map(k=><button key={k} onClick={()=>setTab(k)} className={`rounded-xl px-4 py-2 text-sm font-black ${tab===k?"bg-violet-600 text-white":"bg-slate-100 text-slate-600"}`}>{k==="performance"?"عملکرد":k==="sources"?"منابع ورود":"تعامل‌کنندگان"}</button>)}</div>
    {tab==="performance"?<section className="grid gap-4 md:grid-cols-2"><div className="rounded-2xl border bg-white p-5"><h2 className="font-black">رشد بازه</h2><p className="mt-3 text-3xl font-black">{s.growth.state==="new"?"جدید":s.growth.percent==null?"—":`${s.growth.percent>0?"+":""}${s.growth.percent.toFixed(1)}٪`}</p><p className="mt-2 text-xs font-bold text-slate-500">اختلاف مطلق: {s.growth.delta.toLocaleString("fa-IR")}</p></div><div className="rounded-2xl border bg-white p-5"><h2 className="font-black">کیفیت داده</h2><p className="mt-3 text-sm font-bold text-slate-600">پوشش: {data.metadata.coverage}</p><p className="mt-2 text-xs text-slate-500">شروع داده: {data.metadata.dataStartAt?new Date(data.metadata.dataStartAt).toLocaleString("fa-IR"):"—"}</p></div></section>:null}
    {tab==="sources"?<div className="overflow-x-auto rounded-2xl border bg-white"><table className="min-w-[700px] w-full text-sm"><thead className="bg-slate-50"><tr><th className="p-3">منبع ورود</th><th className="p-3">referrer</th><th className="p-3">جایگاه داخلی</th><th className="p-3">نشست</th><th className="p-3">بازدید</th><th className="p-3">خروجی</th></tr></thead><tbody>{sources.map((x,i)=><tr key={i} className="border-t"><td className="p-3">{x.acquisitionChannel||"unknown"}</td><td className="p-3">{x.referrerHost||"—"}</td><td className="p-3">{x.discoveryPlacement||"unknown"}</td><td className="p-3">{x.sessions}</td><td className="p-3">{x.views}</td><td className="p-3">{x.outboundClicks}</td></tr>)}</tbody></table></div>:null}
    {tab==="audience"?(audienceForbidden?<div className="rounded-2xl border bg-amber-50 p-5 text-sm font-bold text-amber-800">نقش فعلی مجوز مشاهده فهرست اشخاص را ندارد.</div>:<div className="overflow-x-auto rounded-2xl border bg-white"><table className="min-w-[650px] w-full text-sm"><thead className="bg-slate-50"><tr><th className="p-3">کاربر</th><th className="p-3">نوع تعامل</th><th className="p-3">زمان</th></tr></thead><tbody>{audience.map((x)=><tr key={x.id} className="border-t"><td className="p-3 font-bold">{x.user?.name||x.user?.username||x.user?.id}</td><td className="p-3">{x.type}</td><td className="p-3">{new Date(x.createdAt).toLocaleString("fa-IR")}</td></tr>)}</tbody></table></div>):null}
  </div></main>;
}
