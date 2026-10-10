"use client";
import {useEffect,useState,type FormEvent} from "react";
import Link from "next/link";
import {RefreshCw,Send} from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
type Row={id:string;serviceId:string;description:string;contactName:string;contactWay:string;status:string;product:{title:string;slug:string}|null;history:Array<{id:string;status:string;createdAt:string}>;messages:Array<{id:string;senderRole:string;body:string}>};
const statusMap:Record<string,string>={submitted:"ثبت شد",reviewing:"در حال بررسی",needs_info:"نیازمند توضیح",proposed:"پیشنهاد ارسال شد",approved:"تأیید شد",in_progress:"در حال اجرا",delivered:"تحویل شد",closed:"بسته شد",cancelled:"لغو شد"};
export default function AdminServiceRequests(){
 const [rows,setRows]=useState<Row[]>([]),[selected,setSelected]=useState(""),[status,setStatus]=useState(""),[reply,setReply]=useState(""),[loading,setLoading]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 async function load(){
  setLoading(true);setError("");
  try{const response=await fetch("/api/admin/service-requests",{credentials:"include",cache:"no-store"});const data=await response.json() as {requests?:Row[];message?:string};if(!response.ok)throw Error(data.message||"خطای دریافت سفارش‌ها.");setRows(data.requests||[]);}
  catch(e){setError(e instanceof Error?e.message:"خطای دریافت سفارش‌ها.");}finally{setLoading(false);}
 }
 useEffect(()=>scheduleEffectTask(()=>{void load()}),[]);
 async function save(e:FormEvent){
  e.preventDefault();if(loading||!selected||(!status&&!reply.trim()))return;
  setLoading(true);setError("");setNotice("");
  try{const response=await fetch("/api/admin/service-requests/"+encodeURIComponent(selected),{method:"PATCH",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:status||undefined,message:reply||undefined})});const data=await response.json() as {message?:string};if(!response.ok)throw Error(data.message||"خطا در ذخیره.");setNotice("تغییرات ذخیره شد.");setStatus("");setReply("");await load();}
  catch(e){setError(e instanceof Error?e.message:"خطا در ذخیره.");}finally{setLoading(false)}
 }
 const active=rows.find(x=>x.id===selected);
 return <main dir="rtl" className="space-y-5 p-4 sm:p-6"><header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-black">سفارش‌های خدمات</h1><p className="mt-2 text-sm text-slate-500">بررسی پروژه‌ها، پاسخ به مشتری و تغییر وضعیت</p></div><button onClick={()=>void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold"><RefreshCw size={16}/> بروزرسانی</button></header>
 {error&&<p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}{notice&&<p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">{notice}</p>}
 <div className="grid gap-4 lg:grid-cols-[minmax(240px,1fr)_minmax(0,1.6fr)]"><div className="space-y-2 rounded-2xl border bg-white p-4"><h2 className="mb-3 font-black">درخواست‌ها ({rows.length.toLocaleString("fa-IR")})</h2>{rows.length===0?<p className="py-6 text-center text-sm text-slate-500">{loading?"در حال دریافت...":"درخواستی وجود ندارد."}</p>:rows.map(r=><button key={r.id} onClick={()=>{setSelected(r.id);setStatus("");setReply("");}} className={"w-full rounded-xl border p-3 text-right transition hover:bg-violet-50 "+(r.id===selected?"border-violet-400 bg-violet-50":"border-slate-100")}><strong className="block text-sm">{r.contactName} · {r.serviceId}</strong><p className="mt-1 truncate text-xs text-slate-500">{r.description}</p><span className="text-xs font-bold text-violet-600">{statusMap[r.status]||r.status}</span></button>)}</div>
 <section className="rounded-2xl border bg-white p-4 sm:p-5">{!active?<p className="py-16 text-center text-sm text-slate-500">یک درخواست انتخاب کن.</p>:<><h2 className="text-xl font-black">{active.contactName}</h2><p className="mt-1 text-xs text-slate-500">{active.contactWay}</p>{active.product&&<Link href={"/products/"+encodeURIComponent(active.product.slug)} className="mt-3 inline-block text-sm font-bold text-violet-700">محصول: {active.product.title}</Link>}<p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-sm leading-7">{active.description}</p>
 <h3 className="mt-5 font-black">تاریخچه رسیدگی</h3><div className="mt-2 space-y-2">{active.history.map(h=><p key={h.id} className="text-xs text-slate-600">{statusMap[h.status]||h.status} · {new Date(h.createdAt).toLocaleDateString("fa-IR")}</p>)}</div>
 <h3 className="mt-5 font-black">گفت‌وگو</h3><div className="mt-2 max-h-80 space-y-2 overflow-auto rounded-xl bg-slate-50 p-3">{active.messages.map(m=><article key={m.id} className="rounded-xl bg-white p-3 text-sm"><strong className="text-xs text-violet-700">{m.senderRole==="admin"?"پشتیبانی رواج":"مشتری"}</strong><p className="mt-1 whitespace-pre-wrap break-words leading-7">{m.body}</p></article>)}{active.messages.length===0&&<p className="text-sm text-slate-500">هنوز پیامی ثبت نشده است.</p>}</div>
 <form onSubmit={save} className="mt-5 grid gap-3"><label className="grid gap-2 text-xs font-black">تغییر وضعیت<select className="rounded-xl border p-3 text-sm" value={status} onChange={e=>setStatus(e.target.value)}><option value="">بدون تغییر</option>{Object.entries(statusMap).map(([key,val])=><option key={key} value={key}>{val}</option>)}</select></label><label className="grid gap-2 text-xs font-black">پاسخ به مشتری<textarea className="rounded-xl border p-3 text-sm" rows={3} maxLength={2000} value={reply} onChange={e=>setReply(e.target.value)}/></label><button disabled={loading||(!status&&!reply.trim())} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 p-3 text-sm font-black text-white disabled:opacity-50"><Send size={17}/> ثبت و ارسال</button></form></>}</section></div></main>
}
