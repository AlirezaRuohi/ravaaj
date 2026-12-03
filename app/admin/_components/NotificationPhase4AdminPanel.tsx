"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type CatalogRow={type:string;label:string;category:string};
type PolicyRow={eventType:string;channel:string;enabled:boolean};
type InAppObservation={
  markedRead:boolean;markedReadAt:string|null;detailOpenedAt:string|null;actionClickedAt:string|null;
};
type DeliveryRow={
  id:string;eventType:string;channel:string;status:string;recipientType:string;recipientId:string;
  skipReason:string|null;attempts:number;maxAttempts:number;createdAt:string;lastError:string|null;
  deliveredAt:string|null;observation:InAppObservation|null;
};
type TemplateRow={eventType:string;version:number;title:string;body:string;pushTitle:string;pushBody:string};
type Payload={
  global:Record<string,boolean>;catalog:CatalogRow[];policies:PolicyRow[];templates:TemplateRow[];
  queue:{pending:number};deliveries:DeliveryRow[];smsLocked:boolean;
};
const CHANNELS=[["in_app","داخل رواج"],["email","ایمیل"],["push","Push"]] as const;

const observationDate = new Intl.DateTimeFormat("fa-IR", {
  dateStyle:"short",timeStyle:"short",timeZone:"Asia/Tehran",
});

function ObservationValue({value,empty}: {value:string|null;empty:string}){
  return value
    ? <time dateTime={value}>{observationDate.format(new Date(value))}</time>
    : <span className="text-slate-500">{empty}</span>;
}

function UserDeliveryObservation({row}: {row:DeliveryRow}){
  const observation=row.observation;
  return <details className="mt-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2">
    <summary className="cursor-pointer text-[11px] font-black text-slate-800">تحویل و مشاهدهٔ کاربر</summary>
    <p className="mt-2 break-all text-[10px] font-bold text-slate-500">شناسهٔ گیرنده: <bdi>{row.recipientId}</bdi></p>
    <dl className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-y-1.5 text-[11px] font-bold text-slate-700">
      <dt>تحویل داخل رواج</dt><dd><ObservationValue value={row.deliveredAt} empty={row.status==="delivered"?"تحویل شد؛ زمان ثبت نشده":"ثبت نشده"}/></dd>
      <dt>علامت‌گذاری به‌عنوان خوانده‌شده</dt><dd><ObservationValue value={observation?.markedReadAt??null} empty={observation?.markedRead?"علامت خورده؛ زمان ثبت نشده":"ثبت نشده"}/></dd>
      <dt>باز شدن جزئیات</dt><dd><ObservationValue value={observation?.detailOpenedAt??null} empty="مشاهده ثبت نشده"/></dd>
      <dt>کلیک روی اقدام</dt><dd><ObservationValue value={observation?.actionClickedAt??null} empty="ثبت نشده"/></dd>
    </dl>
    <p className="mt-2 text-[10px] font-bold leading-5 text-slate-500">باز شدن جزئیات به معنی خواندن کامل نیست. نبود سابقه هم یعنی داده‌ای ثبت نشده، نه اینکه کاربر حتماً ندیده.</p>
  </details>;
}

export function NotificationPhase4AdminPanel(){
  const [data,setData]=useState<Payload|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState<string|null>(null);
  const [feedback,setFeedback]=useState("");
  const [templateEvent,setTemplateEvent]=useState("");
  const [draft,setDraft]=useState({title:"",body:"",pushTitle:"",pushBody:""});

  const load=useCallback(async()=>{
    setLoading(true);
    try{
      const response=await fetch("/api/admin/notification-system",{cache:"no-store",credentials:"include"});
      const payload=await response.json();
      if(!response.ok) throw new Error(payload.message||"دریافت مدیریت اعلان‌ها انجام نشد.");
      setData(payload as Payload);
      const selected=templateEvent||payload.catalog?.[0]?.type||"";
      setTemplateEvent(selected);
      const template=(payload.templates??[]).find((item:TemplateRow)=>item.eventType===selected);
      setDraft({title:template?.title??"",body:template?.body??"",pushTitle:template?.pushTitle??"",pushBody:template?.pushBody??""});
    }catch(error){setFeedback(error instanceof Error?error.message:"دریافت مدیریت اعلان‌ها انجام نشد.");}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>scheduleEffectTask(load),[load]);

  const policyMap=useMemo(()=>new Map((data?.policies??[]).map((row)=>[`${row.eventType}:${row.channel}`,row.enabled])),[data?.policies]);
  async function action(body:Record<string,unknown>,key:string){
    if(busy)return;setBusy(key);setFeedback("");
    try{
      const response=await fetch("/api/admin/notification-system",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.message||"عملیات انجام نشد.");
      setFeedback(result.message||"ذخیره شد.");
      await load();
    }catch(error){setFeedback(error instanceof Error?error.message:"عملیات انجام نشد.");}
    finally{setBusy(null);}
  }

  if(loading&&!data)return <div className="h-40 animate-pulse rounded-2xl bg-slate-100"/>;
  if(!data)return <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-700">{feedback||"اطلاعات اعلان در دسترس نیست."}</div>;

  return <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-base font-black text-slate-950">مدیریت اعلان‌های سامانه</h2><p className="mt-1 text-xs font-bold leading-6 text-slate-500">سیاست سراسری، رویدادها، قالب‌ها و ارسال‌های صف را مدیریت کن. این بخش ترجیحات شخصی مدیران را بازنویسی نمی‌کند.</p></div>
      <button type="button" onClick={()=>void load()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-black"><RefreshCw className="h-4 w-4"/>تازه‌سازی</button>
    </div>
    {feedback?<div role="status" className="rounded-xl bg-violet-50 px-3 py-2 text-xs font-bold text-violet-700">{feedback}</div>:null}

    <div className="grid gap-3 md:grid-cols-4">
      {CHANNELS.map(([channel,label])=><article key={channel} className="rounded-2xl border border-slate-100 p-4">
        <p className="text-xs font-black text-slate-800">{label}</p>
        <p className="mt-1 text-[11px] font-bold text-slate-500">{data.global[channel]?"فعال در سطح سامانه":"متوقف در سطح سامانه"}</p>
        <button type="button" disabled={Boolean(busy)} onClick={()=>void action({action:"set_global_channel",channel,enabled:!data.global[channel]},`global:${channel}`)}
          className={`mt-3 min-h-10 rounded-xl px-3 text-xs font-black text-white disabled:opacity-50 ${data.global[channel]?"bg-slate-700":"bg-violet-700"}`}>
          {data.global[channel]?"توقف کانال":"فعال‌کردن کانال"}
        </button>
      </article>)}
      <article className="rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs font-black text-amber-900">پیامک</p><p className="mt-1 text-[11px] font-bold leading-5 text-amber-800">زیرساخت آماده؛ ارسال پیامک اعلان‌ها قفل و غیرفعال است.</p><button disabled className="mt-3 min-h-10 cursor-not-allowed rounded-xl bg-amber-200 px-3 text-xs font-black text-amber-800">قفل محیط</button></article>
    </div>

    <div className="rounded-2xl border border-slate-100 p-4">
      <div className="mb-3 flex items-center justify-between"><div><h3 className="text-sm font-black text-slate-900">رویدادها و کانال‌ها</h3><p className="text-[11px] font-bold text-slate-500">مقدار خاص رویداد روی پیش‌فرض اثر می‌گذارد، اما کانال سراسری خاموش را دور نمی‌زند.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-black">{data.catalog.length.toLocaleString("fa-IR")} رویداد</span></div>
      <div className="max-h-[480px] overflow-auto">
        {data.catalog.map((event)=><div key={event.type} className="grid gap-2 border-t border-slate-100 py-3 first:border-t-0 md:grid-cols-[minmax(220px,1fr)_repeat(3,120px)]">
          <div><p className="text-xs font-black text-slate-800">{event.label}</p><p dir="ltr" className="mt-1 truncate text-[10px] font-bold text-slate-400">{event.type}</p></div>
          {CHANNELS.map(([channel,label])=>{const explicit=policyMap.get(`${event.type}:${channel}`);const enabled=explicit??true;return <button key={channel} disabled={Boolean(busy)}
            onClick={()=>void action({action:"set_event_channel",eventType:event.type,channel,enabled:!enabled},`event:${event.type}:${channel}`)}
            className={`min-h-10 rounded-xl border px-2 text-[11px] font-black disabled:opacity-50 ${enabled?"border-emerald-200 bg-emerald-50 text-emerald-700":"border-slate-200 bg-slate-50 text-slate-500"}`}>{label}: {enabled?"مجاز":"متوقف"}</button>})}
        </div>)}
      </div>
    </div>

    <div className="grid gap-4 xl:grid-cols-2">
      <div className="rounded-2xl border border-slate-100 p-4">
        <h3 className="text-sm font-black text-slate-900">قالب پیام</h3><p className="mt-1 text-[11px] font-bold text-slate-500">هر انتشار نسخه قالب را یک واحد افزایش می‌دهد؛ فیلد خالی از متن پیش‌فرض کد استفاده می‌کند.</p>
        <select value={templateEvent} onChange={(e)=>{const selected=e.target.value;setTemplateEvent(selected);const row=data.templates.find((item)=>item.eventType===selected);setDraft({title:row?.title??"",body:row?.body??"",pushTitle:row?.pushTitle??"",pushBody:row?.pushBody??""});}} className="mt-3 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold">
          {data.catalog.map((event)=><option key={event.type} value={event.type}>{event.label}</option>)}
        </select>
        <div className="mt-3 grid gap-2">
          <input value={draft.title} onChange={(e)=>setDraft({...draft,title:e.target.value})} placeholder="عنوان ایمیل/داخل رواج" className="min-h-11 rounded-xl border border-slate-200 px-3 text-xs"/>
          <textarea value={draft.body} onChange={(e)=>setDraft({...draft,body:e.target.value})} placeholder="متن اصلی" className="min-h-24 rounded-xl border border-slate-200 p-3 text-xs"/>
          <input value={draft.pushTitle} onChange={(e)=>setDraft({...draft,pushTitle:e.target.value})} placeholder="عنوان Push" className="min-h-11 rounded-xl border border-slate-200 px-3 text-xs"/>
          <textarea value={draft.pushBody} onChange={(e)=>setDraft({...draft,pushBody:e.target.value})} placeholder="متن Push" className="min-h-20 rounded-xl border border-slate-200 p-3 text-xs"/>
          <button type="button" disabled={Boolean(busy)||!templateEvent} onClick={()=>void action({action:"set_template",eventType:templateEvent,...draft},"template")} className="min-h-11 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-50">انتشار نسخه قالب</button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-100 p-4">
        <h3 className="text-sm font-black text-slate-900">صف و گزارش ارسال</h3><p className="mt-1 text-[11px] font-bold text-slate-500">در صف: {data.queue.pending.toLocaleString("fa-IR")} job. Retry دوباره policy، دسترسی و ترجیحات فعلی را بررسی می‌کند.</p>
        <div className="mt-3 max-h-[430px] space-y-2 overflow-auto">
          {data.deliveries.map((row)=><article key={row.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[11px] font-black text-slate-800">{row.eventType} · {row.channel}</p><p className="mt-1 text-[10px] font-bold text-slate-500">{row.status}{row.skipReason?` · ${row.skipReason}`:""} · تلاش {row.attempts}/{row.maxAttempts}</p></div>
            <div className="flex gap-1">{["failed","skipped"].includes(row.status)&&row.channel!=="sms"?<button disabled={Boolean(busy)} onClick={()=>void action({action:"retry_delivery",id:row.id},`retry:${row.id}`)} className="min-h-9 rounded-lg border border-violet-200 bg-white px-2 text-[10px] font-black text-violet-700">Retry</button>:null}
            {["queued","retrying"].includes(row.status)?<button disabled={Boolean(busy)} onClick={()=>void action({action:"cancel_delivery",id:row.id},`cancel:${row.id}`)} className="min-h-9 rounded-lg border border-rose-200 bg-white px-2 text-[10px] font-black text-rose-700">لغو</button>:null}</div></div>
            {row.channel==="in_app"&&row.recipientType==="USER"?<UserDeliveryObservation row={row}/>:null}
            {row.lastError?<p className="mt-2 line-clamp-2 text-[10px] font-bold text-rose-600">{row.lastError}</p>:null}
          </article>)}
        </div>
      </div>
    </div>
  </section>;
}
