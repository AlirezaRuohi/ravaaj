"use client";

import { useEffect, useRef, useState } from "react";
import { FileDropPasteArea } from "@/components/media/FileDropPasteArea";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { ImagePlus, RefreshCw, Loader2 } from "lucide-react";

type MediaRow={id:string;url:string;name:string;altText:string;caption:string};
type Props={onCover:(url:string)=>void;onInline:(url:string,alt:string,caption:string)=>void;disabled?:boolean;allowInline?:boolean};
export function ArticleMediaLibrary({onCover,onInline,disabled=false,allowInline=true}:Props){
  const fileInput=useRef<HTMLInputElement>(null);
  const [items,setItems]=useState<MediaRow[]>([]);
  const [loading,setLoading]=useState(true),[uploading,setUploading]=useState(false);
  const [progress,setProgress]=useState(0),[error,setError]=useState("");
  const [alt,setAlt]=useState(""),[caption,setCaption]=useState("");
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    let active=true;
    const cancel=scheduleEffectTask(async()=>{
      try{
        const res=await fetch("/api/admin/blog/media?limit=60",{cache:"no-store"});
        const payload=await res.json();
        if(!res.ok)throw new Error(String(payload.error??"دریافت رسانه ممکن نیست."));
        if(active){setItems(payload.data??[]);setError("");}
      }catch(e){if(active)setError(e instanceof Error?e.message:"کتابخانه رسانه در دسترس نیست.");}
      finally{if(active)setLoading(false);}
    });
    return()=>{active=false;cancel();};
  },[revision]);
  function upload(files:File[]){
    const file=files[0];
    if(!file||uploading||disabled)return;
    if(!["image/jpeg","image/png","image/webp","image/gif"].includes(file.type)){setError("فقط تصاویر JPG، PNG، WebP و GIF پشتیبانی می‌شوند.");return;}
    if(file.size>4*1024*1024){setError("حداکثر حجم تصویر ۴ مگابایت است.");return;}
    setUploading(true);setProgress(0);setError("");
    const form=new FormData();
    form.set("file",file);form.set("kind","image");form.set("usage","gallery");
    form.set("entityType","admin");form.set("entityId","blog-editor");
    form.set("title",file.name);form.set("altText",alt);form.set("caption",caption);
    const xhr=new XMLHttpRequest();
    xhr.open("POST","/api/admin/blog/media/upload");
    xhr.withCredentials=true;
    xhr.upload.onprogress=(event)=>{if(event.lengthComputable)setProgress(Math.round(event.loaded/event.total*100));};
    xhr.onload=()=>{
      try{
        const value=JSON.parse(xhr.responseText) as {data?:{id?:string;url?:string;publicUrl?:string};error?:string};
        if(xhr.status<200||xhr.status>=300)throw new Error(value.error||"آپلود تصویر انجام نشد.");
        const url=value.data?.publicUrl||value.data?.url;
        if(!url||!(/^(https?:\/\/|\/(?!\/))/.test(url)))throw new Error("نشانی خروجی آپلود معتبر نیست.");
        setItems(previous=>[{id:value.data?.id||url,url,name:file.name,altText:alt,caption},...previous]);
        setProgress(100);
      }catch(e){setError(e instanceof Error?e.message:"خطای آپلود تصویر.");}
      finally{setUploading(false);}
    };
    xhr.onerror=()=>{setUploading(false);setError("اتصال هنگام آپلود قطع شد.");};
    xhr.send(form);
  }
  return <div dir="rtl" className="space-y-4 rounded-2xl border border-violet-100 bg-white p-4">
    <div className="flex items-center justify-between gap-2">
      <div><h3 className="text-sm font-black text-slate-900">کتابخانه رسانه مقالات</h3><p className="mt-1 text-xs text-slate-500">بارگذاری تصویر، افزودن به محتوا یا انتخاب کاور</p></div>
      <button type="button" disabled={disabled} onClick={()=>{setLoading(true);setRevision(x=>x+1);}} aria-label="به‌روزرسانی کتابخانه" className="rounded-lg p-2 text-violet-700 hover:bg-violet-50"><RefreshCw size={17}/></button>
    </div>
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="text-xs font-bold text-slate-700">متن جایگزین (ALT)<input className="admin-search-input mt-1" value={alt} disabled={disabled} maxLength={250} onChange={e=>setAlt(e.target.value)} placeholder="توضیح فارسی تصویر"/></label>
      <label className="text-xs font-bold text-slate-700">توضیح تصویر<input className="admin-search-input mt-1" value={caption} disabled={disabled} maxLength={500} onChange={e=>setCaption(e.target.value)}/></label>
    </div>
    <FileDropPasteArea ariaLabel="آپلود تصویر مقاله با کشیدن، رهاکردن یا انتخاب فایل" disabled={uploading||disabled} onFiles={upload} className="rounded-xl border-2 border-dashed border-violet-200 bg-violet-50/50 p-6 text-center">
      <ImagePlus className="mx-auto h-6 w-6 text-violet-700"/>
      <button type="button" disabled={uploading||disabled} onClick={()=>fileInput.current?.click()} className="mt-2 rounded-lg px-3 py-2 text-xs font-black text-violet-700 hover:bg-violet-100">انتخاب تصویر یا کشیدن و رها کردن فایل</button>
      <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" aria-label="انتخاب تصویر مقاله" disabled={uploading||disabled} onChange={event=>{const file=event.currentTarget.files?.[0];if(file)upload([file]);event.currentTarget.value="";}}/>
    </FileDropPasteArea>
    {uploading?<div className="text-xs font-bold text-violet-700"><Loader2 size={14} className="inline animate-spin"/> در حال آپلود: {progress.toLocaleString("fa-IR")}٪ <progress className="w-full" value={progress} max={100}/></div>:null}
    {error?<p role="alert" className="text-xs text-rose-700">{error}</p>:null}
    {loading?<p className="text-xs text-slate-500">در حال بارگذاری تصاویر…</p>:null}
    <div className="grid max-h-80 grid-cols-2 gap-3 overflow-auto sm:grid-cols-3">
      {items.map(item=><div key={item.id} className="overflow-hidden rounded-xl border border-violet-100">
        <RuntimeImage src={item.url} alt={item.altText||item.name} className="aspect-square w-full object-cover" loading="lazy"/>
        <p title={item.name} className="truncate px-2 pt-2 text-[10px] text-slate-500">{item.name}</p>
        <div className="flex gap-1 p-2">
          <button type="button" disabled={disabled} className="flex-1 rounded-md bg-violet-50 p-2 text-[10px] font-black text-violet-700 disabled:opacity-50" onClick={()=>onCover(item.url)}>کاور</button>
          <button type="button" disabled={disabled||!allowInline} className="flex-1 rounded-md bg-violet-700 p-2 text-[10px] font-black text-white disabled:opacity-50" onClick={()=>onInline(item.url,alt||item.altText,caption||item.caption)}>درج در متن</button>
        </div>
      </div>)}
    </div>
  </div>;
}
