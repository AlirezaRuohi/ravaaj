"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RefreshCw, BarChart3, Download, ArrowRight } from "lucide-react";
import { Card, MetricCard, PageHeader } from "@/app/admin/_components/AdminPrimitives";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type Daily={day:string;views:number};
type DashboardData={
  selectedArticle:{id:string;title:string;slug:string}|null;
  totalViews:number;views24:number;views7:number;views30:number;
  uniqueVisitors30:number;completionRate30:number;reachedEnd30:number;
  averageReadSeconds30:number;averageScrollDepth30:number;internalClicks30:number;
  daily:Daily[];sources:Array<{source:string;views:number}>;
  referrers:Array<{host:string;views:number}>;
  topArticles:Array<{id:string;title?:string;slug?:string;views:number}>;
  generatedAt:string;
};
const sourceLabels:Record<string,string>={direct:"مستقیم",internal:"داخل سایت",search:"موتور جستجو",social:"شبکه اجتماعی",referral:"سایت ارجاع‌دهنده"};
const fa=(n:number)=>n.toLocaleString("fa-IR");
function downloadCsv(data:DashboardData){
  const lines=[["تاریخ (UTC)","بازدید معتبر"],...data.daily.map(d=>[d.day,String(d.views)])];
  const csv="\uFEFF"+lines.map(row=>row.map(value=>`"${String(value).replaceAll('"','""')}"`).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="ravaaj-article-views-30d.csv";
  document.body.appendChild(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function ArticleAnalyticsDashboard({articleId}:{articleId?:string}){
  const [data,setData]=useState<DashboardData|null>(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    let active=true;
    const cancel=scheduleEffectTask(async()=>{
      try{
        const query=articleId?`?articleId=${encodeURIComponent(articleId)}`:"";
        const response=await fetch(`/api/admin/blog/analytics${query}`,{cache:"no-store"});
        const result=await response.json();
        if(!response.ok)throw new Error(String(result.error||"دریافت آمار ناموفق بود."));
        if(active){setData(result.data);setError("");}
      }catch(e){if(active)setError(e instanceof Error?e.message:"دریافت آمار ناموفق بود.");}
      finally{if(active)setLoading(false);}
    });
    return()=>{active=false;cancel();};
  },[articleId,refresh]);
  const max=Math.max(1,...(data?.daily.map(d=>d.views)??[]));
  const totalSource=Math.max(1,data?.sources.reduce((n,v)=>n+v.views,0)??0);
  return <div dir="rtl" lang="fa">
    <PageHeader
      title={data?.selectedArticle?`آمار مقاله «${data.selectedArticle.title}»`:"آمار بازدید مقالات"}
      description="بازدیدهای معتبرِ روزانه (UTC)، مطالعه و منابع ورود؛ بدون شمارش ربات و Refresh تکراری"
      badge="Analytics"
      back={{href:"/admin/articles",label:"مقالات"}}
      action={<div className="flex flex-wrap gap-2">
        {articleId?<Link href="/admin/articles/analytics" className="inline-flex items-center gap-2 rounded-xl border border-violet-200 px-3 py-2 text-xs font-black text-violet-700">نمای کلی</Link>:null}
        <button type="button" onClick={()=>{setLoading(true);setRefresh(x=>x+1);}} className="inline-flex items-center gap-2 rounded-xl border border-violet-200 px-3 py-2 text-xs font-black text-violet-700"><RefreshCw size={15}/> تازه‌سازی</button>
        {data?<button type="button" onClick={()=>downloadCsv(data)} className="inline-flex items-center gap-2 rounded-xl border border-violet-200 px-3 py-2 text-xs font-black text-violet-700"><Download size={15}/> خروجی CSV</button>:null}
      </div>}
    />
    {error?<Card className="mb-4 border border-rose-200 p-5 text-sm text-rose-700" role="alert">{error}</Card>:null}
    {loading?<Card className="mb-4 p-8 text-center text-slate-500">در حال دریافت گزارش واقعی بازدیدها…</Card>:null}
    {data?<div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="کل بازدیدهای معتبر" value={fa(data.totalViews)} description="هر نشست، هر مقاله، هر روز یک‌بار" />
        <MetricCard title="۲۴ ساعت گذشته" value={fa(data.views24)} tone="emerald" />
        <MetricCard title="۷ روز گذشته" value={fa(data.views7)} tone="violet" />
        <MetricCard title="۳۰ روز گذشته" value={fa(data.views30)} tone="amber" />
        <MetricCard title="بازدیدکننده یکتای تخمینی / ۳۰ روز" value={fa(data.uniqueVisitors30)} description="برآورد مبتنی بر شناسه نشست مرورگر" />
        <MetricCard title="رسیدن به انتهای مقاله / ۳۰ روز" value={`${fa(data.completionRate30)}٪`} description={`${fa(data.reachedEnd30)} مطالعه کامل`} tone="emerald" />
        <MetricCard title="میانگین زمان مطالعه / ۳۰ روز" value={`${fa(data.averageReadSeconds30)} ثانیه`} />
        <MetricCard title="کلیک لینک داخلی / ۳۰ روز" value={fa(data.internalClicks30)} tone="amber" />
      </div>
      <Card className="p-4 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div><h2 className="text-sm font-black text-slate-900">روند بازدید معتبر در ۳۰ روز</h2><p className="mt-1 text-xs text-slate-500">تاریخ بر اساس UTC است؛ روزهایی با صفر بازدید نیز نمایش داده می‌شوند.</p></div>
          <BarChart3 size={22} className="text-violet-500"/>
        </div>
        <div role="img" aria-label="نمودار میله‌ای تعداد بازدید مقالات در ۳۰ روز اخیر" className="flex h-56 items-end gap-1 overflow-x-auto rounded-xl border-b border-slate-100 pb-3">
          {data.daily.map((point,i)=><div key={point.day} title={`${point.day}: ${fa(point.views)} بازدید`} className="group flex h-full min-w-2 flex-1 flex-col items-center justify-end">
            <span className="mb-1 hidden text-[9px] text-violet-700 group-hover:block">{point.views}</span>
            <div className="w-full max-w-9 rounded-t-md bg-violet-500 transition group-hover:bg-violet-700" style={{height:`${point.views?Math.max(4,Math.round(point.views/max*100)):2}%`}}/>
            {i%5===0?<span className="mt-1 text-[9px] text-slate-500">{point.day.slice(5)}</span>:<span className="h-3"/>}
          </div>)}
        </div>
        <p className="mt-3 text-xs text-slate-500">میانگین عمق پیمایش: {fa(data.averageScrollDepth30)}٪. داده‌های مطالعه فقط از کاربران با بازدید معتبر جمع‌آوری می‌شوند.</p>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 text-sm font-black text-slate-900">منابع ورودی در ۳۰ روز</h2>
          {data.sources.length?data.sources.map(item=><div key={item.source} className="mb-4">
            <div className="mb-1 flex justify-between text-xs"><span>{sourceLabels[item.source]??item.source}</span><strong>{fa(item.views)} بازدید</strong></div>
            <div className="h-2 rounded-full bg-violet-50"><div className="h-full rounded-full bg-violet-600" style={{width:`${item.views/totalSource*100}%`}}/></div>
          </div>):<p className="text-xs text-slate-500">هنوز داده‌ای وجود ندارد.</p>}
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 text-sm font-black text-slate-900">دامنه‌های ارجاع‌دهنده</h2>
          {data.referrers.length?data.referrers.map(item=><div key={item.host} className="flex justify-between gap-3 border-b border-slate-100 py-2 text-xs"><span dir="ltr" className="min-w-0 truncate">{item.host}</span><strong>{fa(item.views)}</strong></div>):<p className="text-xs text-slate-500">هنوز ورودی قابل گزارش ثبت نشده است.</p>}
        </Card>
      </div>
      <Card className="p-5">
        <h2 className="mb-3 text-sm font-black text-slate-900">پربازدیدترین مقالات در ۳۰ روز</h2>
        {data.topArticles.length?data.topArticles.map((item,index)=><Link key={item.id} href={`/admin/articles/analytics?articleId=${encodeURIComponent(item.id)}`} className="flex items-center justify-between gap-3 rounded-lg px-2 py-3 text-xs transition hover:bg-violet-50">
          <span className="min-w-0 truncate"><span className="ml-2 text-slate-400">{fa(index+1)}.</span>{item.title??item.id}</span>
          <span className="flex shrink-0 items-center gap-2 text-violet-700"><strong>{fa(item.views)}</strong><ArrowRight size={14}/></span>
        </Link>):<p className="text-xs text-slate-500">هنوز مقاله‌ای بازدید ثبت‌شده ندارد.</p>}
      </Card>
      <p className="text-xs leading-6 text-slate-500">آمار بر اساس بازدیدهای دارای حداقل ۵ ثانیه حضور قابل‌مشاهده محاسبه می‌شود. شناسه نشست، بازدیدکننده یکتای قطعی نیست؛ تغییر مرورگر، مسدودکردن کوکی یا بازکردن نشست جدید می‌تواند این برآورد را تغییر دهد.</p>
    </div>:null}
  </div>;
}
