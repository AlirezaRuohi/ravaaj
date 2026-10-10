"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, BriefcaseBusiness, CheckCircle2, Clock3, ExternalLink, MessageCircle, Plus, Send, Sparkles } from "lucide-react";
import { serviceDetails } from "@/app/services/[service]/service-data";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type Product = { id:string; title:string; slug:string; coverImage:string|null };
type ServiceRow = {
  id:string; serviceId:string; subcategory:string|null; description:string;
  status:string; contactName:string; contactWay:string; createdAt:string; updatedAt:string;
  product:Product|null;
};
type ServiceDetail = ServiceRow & {
  history:Array<{id:string;status:string;createdAt:string;actorRole:string}>;
  messages:Array<{id:string;senderRole:string;senderId:string;body:string;createdAt:string}>;
};
const services = [
  {id:"development",name:"برنامه‌نویسی",image:"/images/services/service-development.webp"},
  {id:"design",name:"طراحی و برندینگ",image:"/images/services/service-design.webp"},
  {id:"marketing",name:"دیجیتال مارکتینگ",image:"/images/services/service-marketing.webp"},
  {id:"legal",name:"خدمات حقوقی",image:"/images/services/service-legal.webp"},
  {id:"finance",name:"امور مالی",image:"/images/services/service-finance.webp"},
  {id:"consulting",name:"مشاوره کسب‌وکار",image:"/images/services/service-consulting.webp"},
  {id:"support",name:"پشتیبانی و اجرا",image:"/images/services/service-support.webp"},
  {id:"investment",name:"سرمایه‌گذاری",image:"/images/services/service-investment.webp"},
  {id:"knowledge",name:"دانش‌بنیان و استاندارد",image:"/images/services/service-knowledge.webp"},
  {id:"other",name:"مشاوره برای انتخاب خدمت",image:"/images/services/services-consultation.webp"},
] as const;
const statusNames:Record<string,string> = {
 submitted:"ثبت‌شده",reviewing:"در حال بررسی",needs_info:"نیازمند توضیح",
 proposed:"پیشنهاد ارسال‌شده",approved:"تأییدشده",in_progress:"در حال اجرا",
 delivered:"تحویل‌شده",closed:"بسته‌شده",cancelled:"لغوشده",
};
const card = "rounded-[24px] border border-violet-100 bg-white p-4 shadow-[0_10px_32px_rgba(73,29,122,.045)] sm:p-5";
const field = "w-full min-w-0 rounded-2xl border border-violet-100 bg-white p-3 text-sm font-medium text-slate-800 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100";
const action = "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 py-2.5 text-sm font-black text-white transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-55";
function persianDate(value:string){return new Date(value).toLocaleDateString("fa-IR",{year:"numeric",month:"short",day:"numeric"});}
async function getJson(url:string,options?:RequestInit):Promise<Record<string,unknown>>{
  const response=await fetch(url,{...options,credentials:"include",cache:"no-store"});
  const data=await response.json().catch(()=>({})) as Record<string,unknown>;
  if(!response.ok)throw new Error(String(data.message||"ارتباط برقرار نشد."));
  return data;
}
export default function ServicesDashboardClient(){
  const search=useSearchParams();
  const workspaceId=search.get("workspace")||"";
  const productSlug=search.get("product")||"";
  const [tab,setTab]=useState<"my"|"new">(productSlug?"new":"my");
  const [products,setProducts]=useState<Product[]>([]);
  const [rows,setRows]=useState<ServiceRow[]>([]);
  const [selected,setSelected]=useState<ServiceDetail|null>(null);
  const [serviceId,setServiceId]=useState("development");
  const [productId,setProductId]=useState("");
  const [subcategory,setSubcategory]=useState("");
  const [description,setDescription]=useState("");
  const [contactName,setContactName]=useState("");
  const [contactWay,setContactWay]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const q=workspaceId?"?workspaceId="+encodeURIComponent(workspaceId):"";
  async function refresh(){
    setLoading(true);setError("");
    try{
      const [a,b]=await Promise.all([getJson("/api/me/service-requests"+q),getJson("/api/me/service-products"+q)]);
      setRows((a.requests||[]) as ServiceRow[]);
      const options=(b.products||[]) as Product[];
      setProducts(options);
      if(productSlug){const linked=options.find(p=>p.slug===productSlug);if(linked)setProductId(linked.id);}
    }catch(e){setError(e instanceof Error?e.message:"دریافت درخواست‌ها ممکن نشد.");}
    finally{setLoading(false)}
  }
  useEffect(()=>scheduleEffectTask(()=>{void refresh()}),[workspaceId,productSlug]);
  async function show(id:string){
    setBusy(true);setError("");
    try{const data=await getJson("/api/me/service-requests/"+encodeURIComponent(id)+q);setSelected(data.request as ServiceDetail);}
    catch(e){setError(e instanceof Error?e.message:"خطا در دریافت جزئیات.")}
    finally{setBusy(false)}
  }
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;
    setBusy(true);setError("");setNotice("");
    try{
      const data=await getJson("/api/me/service-requests",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        serviceId,productId:productId||null,workspaceId:workspaceId||undefined,subcategory:subcategory||null,
        description,contactName,contactWay,
      })});
      setNotice("درخواستت ثبت شد.");setTab("my");setDescription("");setSubcategory("");
      await refresh();if(data.id)await show(String(data.id));
    }catch(e){setError(e instanceof Error?e.message:"ثبت درخواست ممکن نشد.")}
    finally{setBusy(false)}
  }
  async function sendMessage(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!selected||busy||message.trim().length<2)return;
    setBusy(true);setError("");
    try{
      await getJson("/api/me/service-requests/"+encodeURIComponent(selected.id)+"/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body:message,workspaceId:workspaceId||undefined})});
      setMessage("");await show(selected.id);
    }catch(e){setError(e instanceof Error?e.message:"ارسال پیام ممکن نشد.")}
    finally{setBusy(false)}
  }
  const current=services.find(x=>x.id===serviceId)!;
  const offers=serviceDetails[serviceId]?.offers||[];
  return <main dir="rtl" className="mx-auto w-full max-w-[1260px] space-y-5 px-3 py-5 text-slate-900 sm:px-6">
    <section className="relative overflow-hidden rounded-[30px] bg-gradient-to-l from-[#46238f] via-[#532b9b] to-[#271c52] px-5 py-7 text-white shadow-xl sm:px-8">
      <div className="absolute -left-12 -top-20 h-64 w-64 rounded-full border border-white/20" aria-hidden="true"/>
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div><span className="inline-flex items-center gap-2 text-xs font-black text-violet-200"><Sparkles size={16}/> مدیریت پروژه‌های من</span><h1 className="mt-2 text-2xl font-black sm:text-3xl">خدمات من</h1><p className="mt-2 max-w-lg text-sm leading-7 text-violet-100">درخواست جدید ثبت کن و جزئیات پروژه‌هایت را همین‌جا دنبال کن.</p></div>
        <button className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-black text-violet-800 shadow-lg transition hover:scale-[1.03]" onClick={()=>{setSelected(null);setTab("new");}}><Plus size={19}/> درخواست جدید</button>
      </div>
    </section>
    {notice&&<p role="status" className="rounded-2xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800">{notice}</p>}
    {error&&<p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800">{error}</p>}
    {selected?<section className={card}>
      <button onClick={()=>setSelected(null)} className="mb-4 inline-flex items-center gap-2 text-sm font-bold text-violet-700"><ArrowRight size={17}/> همه درخواست‌ها</button>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black">{services.find(s=>s.id===selected.serviceId)?.name||"درخواست خدمات"}</h2><p className="mt-1 text-xs text-slate-500">{persianDate(selected.createdAt)} · <span dir="ltr">{selected.id}</span></p></div><span className="rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-800">{statusNames[selected.status]||selected.status}</span></div>
      {selected.product&&<Link href={"/products/"+encodeURIComponent(selected.product.slug)} className="mt-5 flex items-center gap-3 rounded-2xl border border-violet-100 bg-violet-50 p-3 transition hover:bg-violet-100"><span className="flex-1 text-sm font-bold">محصول مرتبط: {selected.product.title}</span><ExternalLink size={18}/></Link>}
      <div className="mt-5 rounded-2xl bg-slate-50 p-4"><h3 className="mb-2 text-sm font-black">شرح درخواست</h3><p className="whitespace-pre-wrap break-words text-sm leading-8 text-slate-700">{selected.description}</p></div>
      <h3 className="mt-6 text-base font-black">مراحل پروژه</h3><ol className="mt-3 space-y-3 border-r-2 border-violet-100 pr-5">{selected.history.map(h=><li key={h.id} className="relative text-sm"><span className="absolute -right-[27px] top-1.5 h-3 w-3 rounded-full bg-violet-600 ring-4 ring-violet-100"/><strong>{statusNames[h.status]||h.status}</strong><span className="mr-2 text-xs text-slate-400">{persianDate(h.createdAt)}</span></li>)}</ol>
      <h3 className="mt-7 text-base font-black">گفت‌وگوی پروژه</h3><div className="mt-3 max-h-[430px] space-y-3 overflow-y-auto rounded-2xl bg-slate-50 p-3">
        {selected.messages.length===0?<p className="py-5 text-center text-sm text-slate-500">هنوز پیامی در این پروژه ثبت نشده است.</p>:selected.messages.map(m=><article key={m.id} className={"max-w-[90%] rounded-2xl p-3 text-sm "+(m.senderRole==="customer"?"mr-auto bg-white":"ml-auto bg-violet-100")}><div className="mb-2 text-xs font-black text-violet-800">{m.senderRole==="customer"?"شما":"کارشناس رواج"}</div><p className="whitespace-pre-wrap break-words leading-7">{m.body}</p><span className="mt-2 block text-[10px] text-slate-500">{persianDate(m.createdAt)}</span></article>)}
      </div>
      {!["closed","cancelled"].includes(selected.status)&&<form onSubmit={sendMessage} className="mt-3 flex gap-2"><input value={message} onChange={e=>setMessage(e.target.value)} maxLength={2000} className={field} placeholder="پیام پروژه را بنویس..." aria-label="پیام پروژه"/><button className={action} disabled={busy||message.trim().length<2} aria-label="ارسال پیام"><Send size={17}/></button></form>}
    </section>:<>
      <div role="tablist" className="flex gap-2 rounded-2xl bg-violet-50 p-1.5"><button role="tab" aria-selected={tab==="my"} onClick={()=>setTab("my")} className={"flex-1 rounded-xl px-3 py-3 text-sm font-black transition "+(tab==="my"?"bg-white text-violet-800 shadow-sm":"text-slate-500")}>درخواست‌های من</button><button role="tab" aria-selected={tab==="new"} onClick={()=>setTab("new")} className={"flex-1 rounded-xl px-3 py-3 text-sm font-black transition "+(tab==="new"?"bg-white text-violet-800 shadow-sm":"text-slate-500")}>درخواست جدید</button></div>
      {tab==="my"?<section className={card}>
        <div className="mb-5 flex items-center justify-between gap-2"><h2 className="text-lg font-black">پیگیری درخواست‌ها</h2><span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-black text-violet-800">{rows.length.toLocaleString("fa-IR")} درخواست</span></div>
        {loading?<p className="py-10 text-center text-sm text-slate-500">در حال دریافت اطلاعات...</p>:rows.length===0?<div className="flex flex-col items-center gap-3 py-10 text-center"><BriefcaseBusiness className="text-violet-400" size={34}/><h3 className="font-black">هنوز درخواست خدماتی ثبت نکرده‌ای</h3><button className={action} onClick={()=>setTab("new")}>ثبت درخواست <ArrowLeft size={17}/></button></div>:<div className="grid gap-3">{rows.map(row=><button key={row.id} onClick={()=>void show(row.id)} className="group flex w-full items-center gap-3 rounded-2xl border border-violet-100 p-4 text-right transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><BriefcaseBusiness size={22}/></div><div className="min-w-0 flex-1"><strong className="block text-sm">{services.find(s=>s.id===row.serviceId)?.name||row.serviceId}</strong><p className="mt-1 truncate text-xs text-slate-500">{row.product?.title||row.description}</p><span className="mt-1 block text-[10px] text-slate-400">{persianDate(row.createdAt)}</span></div><span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-black text-violet-800">{statusNames[row.status]||row.status}</span><ArrowLeft size={17} className="text-violet-600"/></button>)}</div>}
      </section>:<section className={card}>
        <h2 className="mb-2 text-xl font-black">چه کاری می‌خواهی انجام شود؟</h2>
        <p className="mb-5 text-sm leading-7 text-slate-500">خدمتت را انتخاب کن و توضیح بده؛ بعداً از همین بخش پیگیری‌اش کن.</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{services.map(s=><button type="button" key={s.id} onClick={()=>{setServiceId(s.id);setSubcategory("");}} aria-pressed={serviceId===s.id} className={"group flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition hover:-translate-y-1 hover:shadow-lg "+(serviceId===s.id?"border-violet-500 bg-violet-50 ring-2 ring-violet-100":"border-violet-100 bg-white")}><span className="relative h-[76px] w-full"><Image src={s.image} fill alt="" sizes="150px" className="object-contain transition group-hover:scale-105"/></span><strong className="text-xs font-black">{s.name}</strong></button>)}</div>
        <form onSubmit={submit} className="mt-6 grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-2 text-xs font-black">محصول مرتبط (در صورت وجود)<select className={field} value={productId} onChange={e=>setProductId(e.target.value)}><option value="">پروژه مستقل، بدون محصول</option>{products.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
          <label className="grid gap-2 text-xs font-black">بخش مورد نظر<select className={field} value={subcategory} onChange={e=>setSubcategory(e.target.value)}><option value="">انتخاب بخش خاصی لازم نیست</option>{offers.map(x=><option key={x.title} value={x.title}>{x.title}</option>)}<option value="سایر">سایر</option></select></label></div>
          <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-2 text-xs font-black">نام و نام خانوادگی<input required maxLength={120} className={field} value={contactName} onChange={e=>setContactName(e.target.value)}/></label><label className="grid gap-2 text-xs font-black">شماره تماس یا ایمیل<input required maxLength={160} className={field} value={contactWay} onChange={e=>setContactWay(e.target.value)}/></label></div>
          <label className="grid gap-2 text-xs font-black">شرح پروژه<textarea required minLength={10} maxLength={3500} rows={4} className={field+" resize-y"} value={description} onChange={e=>setDescription(e.target.value)} placeholder="چه چیزی قرار است ساخته، اصلاح یا انجام شود؟"/></label>
          <div className="flex flex-wrap items-center gap-3"><button disabled={busy||loading} className={action}><Plus size={17}/>{busy?"در حال ثبت...":"ثبت درخواست"}</button><Link href={"/services/"+current.id} className="inline-flex items-center gap-2 text-xs font-black text-violet-700 hover:underline">آشنایی بیشتر با {current.name}<ArrowLeft size={16}/></Link></div>
        </form>
      </section>}
    </>}
  </main>;
}
