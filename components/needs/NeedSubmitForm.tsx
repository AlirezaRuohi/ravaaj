"use client";

import { useRef, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, ImagePlus, Loader2, Plus, Tag as TagIcon, X } from "lucide-react";
import { CONTENT_CATEGORIES, NEED_URGENCY_OPTIONS, type NeedUrgency } from "@/lib/content-taxonomy";

interface NeedSubmitFormProps {
  embedded?: boolean;
  onSuccess?: () => void;
}

const SUGGESTED_TAGS = ["نیاز فوری", "نیاز پرتکرار", "بازار واضح", "مناسب سازنده‌ها", "بدون راه‌حل", "آماده اعتبارسنجی"];

export default function NeedSubmitForm({ embedded = false, onSuccess }: NeedSubmitFormProps) {
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [problem, setProblem] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [audience, setAudience] = useState("");
  const [currentSolutionsText, setCurrentSolutionsText] = useState("");
  const [solution, setSolution] = useState("");
  const [expectedPrice, setExpectedPrice] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [urgency, setUrgency] = useState<NeedUrgency>("medium");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const addTag = (tag: string) => {
    const clean = tag.trim();
    if (!clean || selectedTags.includes(clean) || selectedTags.length >= 8) return;
    setSelectedTags((items) => [...items, clean]);
    setTagInput("");
  };

  const resetForm = () => {
    setTitle(""); setSummary(""); setProblem(""); setDescription(""); setCategory(""); setAudience("");
    setCurrentSolutionsText(""); setSolution(""); setExpectedPrice(""); setCoverImageUrl("");
    setSelectedTags([]); setTagInput(""); setUrgency("medium"); setSubmitStatus("idle"); setErrorMessage("");
  };

  async function uploadCover(file?: File | null) {
    if (!file) return;
    setIsUploading(true);
    setErrorMessage("");
    try {
      const data = new FormData();
      data.append("file", file);
      data.append("kind", "image");
      data.append("usage", "cover");
      data.append("title", title.trim() || "تصویر نیاز");
      const response = await fetch("/api/upload", { method: "POST", body: data, credentials: "include" });
      const payload = await response.json().catch(() => ({})) as { url?: string; message?: string };
      if (!response.ok || !payload.url) throw new Error(payload.message || "آپلود تصویر ناموفق بود.");
      setCoverImageUrl(payload.url);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "آپلود تصویر ناموفق بود.");
      setSubmitStatus("error");
    } finally {
      setIsUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !problem.trim() || !description.trim()) {
      setErrorMessage("عنوان، صورت مسئله و شرح کامل نیاز الزامی است.");
      setSubmitStatus("error");
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus("idle");
    setErrorMessage("");
    try {
      const currentSolutions = currentSolutionsText.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => ({ title: "راه‌حل فعلی", description: line }));
      const response = await fetch("/api/needs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: title.trim(),
          summary: summary.trim(),
          problem: problem.trim(),
          description: description.trim(),
          category: category.trim(),
          audience: audience.trim(),
          currentSolutions,
          solution: solution.trim(),
          expectedPrice: Number(expectedPrice.replace(/\D/g, "")) || undefined,
          urgency,
          tags: selectedTags,
          coverImageUrl,
          allowPublic: true,
          showTimeline: true,
        }),
      });
      const payload = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(payload.message || "ثبت نیاز ناموفق بود.");
      setSubmitStatus("success");
      onSuccess?.();
    } catch (error) {
      setSubmitStatus("error");
      setErrorMessage(error instanceof Error ? error.message : "ثبت نیاز ناموفق بود.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const containerClass = embedded ? "mx-auto w-full max-w-3xl" : "mx-auto w-full max-w-3xl p-6";
  const fieldClass = "mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100";

  if (submitStatus === "success") {
    return <div className={containerClass}>
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
        <h3 className="mt-4 text-2xl font-black text-emerald-900">نیاز واقعاً ثبت شد</h3>
        <p className="mt-2 text-sm font-bold leading-7 text-emerald-700">اطلاعات در دیتابیس ذخیره شد و پس از بررسی قابل انتشار است.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => embedded ? window.dispatchEvent(new CustomEvent("ravaj:view-change", { detail: { view: "needs" } })) : window.location.assign("/needs")} className="rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-black text-white">مشاهده نیازها</button>
          <button type="button" onClick={resetForm} className="rounded-2xl border border-emerald-300 bg-white px-5 py-3 text-sm font-black text-emerald-700">ثبت نیاز دیگر</button>
        </div>
      </div>
    </div>;
  }

  return <div className={containerClass} dir="rtl">
    <div className="mb-6">
      <h2 className="text-2xl font-black text-[#18133D]">ثبت نیاز</h2>
      <p className="mt-2 text-sm font-bold leading-7 text-slate-500">مسئله را شفاف ثبت کن؛ وضعیت ساخت بعداً فقط از محصول یا همراهی متصل استخراج می‌شود.</p>
    </div>

    <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div>
        <label className="text-sm font-black text-slate-700">عنوان نیاز *</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={110} className={fieldClass} placeholder="مثلاً ابزار ساده مدیریت سفارش‌های اینستاگرام" />
      </div>

      <div>
        <label className="text-sm font-black text-slate-700">خلاصه کوتاه (فقط برای کارت)</label>
        <input value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={180} className={fieldClass} placeholder="یک جمله کوتاه برای فهرست نیازها" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="text-sm font-black text-slate-700">دسته‌بندی</label><select value={category} onChange={(e) => setCategory(e.target.value)} className={fieldClass}><option value="">انتخاب دسته‌بندی</option>{CONTENT_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></div>
        <div><label className="text-sm font-black text-slate-700">مخاطب اصلی</label><input value={audience} onChange={(e) => setAudience(e.target.value)} className={fieldClass} placeholder="چه کسانی این مشکل را دارند؟" /></div>
      </div>

      <div>
        <label className="text-sm font-black text-slate-700">صورت مسئله کوتاه و دقیق *</label>
        <textarea value={problem} onChange={(e) => setProblem(e.target.value)} rows={3} maxLength={500} className={fieldClass} placeholder="مشکل دقیق چیست و نتیجه نامطلوب آن چیست؟" />
      </div>

      <div>
        <label className="text-sm font-black text-slate-700">شرح کامل تجربه و مسئله *</label>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={6} maxLength={3000} className={fieldClass} placeholder="سناریو، دفعات تکرار، افراد درگیر و اثر مشکل را توضیح بده." />
      </div>

      <div>
        <label className="text-sm font-black text-slate-700">راه‌حل‌های فعلی</label>
        <textarea value={currentSolutionsText} onChange={(e) => setCurrentSolutionsText(e.target.value)} rows={3} className={fieldClass} placeholder="هر راه‌حل فعلی را در یک خط بنویس؛ مثلاً اکسل، پیام‌رسان یا فرایند دستی" />
      </div>

      <div>
        <label className="text-sm font-black text-slate-700">راه‌حل پیشنهادی (اختیاری)</label>
        <textarea value={solution} onChange={(e) => setSolution(e.target.value)} rows={3} className={fieldClass} placeholder="فقط ایده پیشنهادی؛ وجود این متن به‌معنای در حال ساخت بودن نیست." />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="text-sm font-black text-slate-700">مبلغ مورد انتظار مالک نیاز</label><input inputMode="numeric" value={expectedPrice} onChange={(e) => setExpectedPrice(e.target.value)} className={fieldClass} placeholder="مثلاً ۱۵۰۰۰۰ تومان" /></div>
        <div><label className="text-sm font-black text-slate-700">فوریت</label><div className="mt-2 grid grid-cols-3 gap-2">{NEED_URGENCY_OPTIONS.map((item) => <button key={item.value} type="button" onClick={() => setUrgency(item.value)} className={`rounded-2xl border px-2 py-3 text-xs font-black transition ${urgency === item.value ? "border-violet-500 bg-violet-50 text-violet-700" : "border-slate-200 text-slate-600"}`}>{item.label}</button>)}</div></div>
      </div>

      <div>
        <label className="text-sm font-black text-slate-700">تصویر کار</label>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {coverImageUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={coverImageUrl} alt="تصویر نیاز" className="h-24 w-36 rounded-2xl object-cover ring-1 ring-slate-200" />
            </>
          ) : <div className="grid h-24 w-36 place-items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50"><ImagePlus className="h-7 w-7 text-slate-400" /></div>}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => uploadCover(e.target.files?.[0])} />
          <button type="button" disabled={isUploading} onClick={() => fileRef.current?.click()} className="rounded-2xl border border-violet-200 px-4 py-2.5 text-sm font-black text-violet-700 disabled:opacity-50">{isUploading ? "در حال آپلود..." : coverImageUrl ? "تغییر تصویر" : "انتخاب تصویر"}</button>
          {coverImageUrl ? <button type="button" onClick={() => setCoverImageUrl("")} className="rounded-2xl px-3 py-2 text-sm font-black text-rose-600">حذف</button> : null}
        </div>
      </div>

      <div>
        <label className="flex items-center gap-2 text-sm font-black text-slate-700"><TagIcon className="h-4 w-4" /> تگ‌ها</label>
        <div className="mt-2 flex min-h-14 flex-wrap items-center gap-2 rounded-2xl border border-slate-200 p-2 focus-within:border-violet-400">
          {selectedTags.map((tag) => <span key={tag} className="inline-flex items-center gap-1 rounded-xl bg-violet-50 px-2.5 py-1.5 text-xs font-black text-violet-700">{tag}<button type="button" onClick={() => setSelectedTags((items) => items.filter((item) => item !== tag))}><X className="h-3.5 w-3.5" /></button></span>)}
          <input value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(tagInput); } }} className="min-w-36 flex-1 px-2 py-2 text-sm font-bold outline-none" placeholder="تگ را بنویس" />
          <button type="button" onClick={() => addTag(tagInput)} className="grid h-9 w-9 place-items-center rounded-xl bg-violet-600 text-white"><Plus className="h-4 w-4" /></button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">{SUGGESTED_TAGS.filter((tag) => !selectedTags.includes(tag)).map((tag) => <button key={tag} type="button" onClick={() => addTag(tag)} className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-500">{tag}</button>)}</div>
      </div>

      {submitStatus === "error" && errorMessage ? <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{errorMessage}</div> : null}

      <button type="submit" disabled={isSubmitting || isUploading || !title.trim() || !problem.trim() || !description.trim()} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 text-base font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:bg-slate-300">{isSubmitting ? <><Loader2 className="h-5 w-5 animate-spin" />در حال ثبت...</> : "ثبت و ارسال برای بررسی"}</button>
    </form>
  </div>;
}
