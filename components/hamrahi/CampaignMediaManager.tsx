"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";
import { FileDropPasteArea } from "@/components/media/FileDropPasteArea";

import { uploadManagedMedia } from "@/lib/media/client-upload";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Image as ImageIcon, Loader2, Pencil, Plus, Trash2, UploadCloud, Video, X } from "lucide-react";

export type CampaignMediaManagerItem = {
  id: string;
  type: "image" | "video";
  role?: "cover" | "intro_video" | "gallery" | "update";
  src: string;
  poster?: string;
  title: string;
  alt: string;
  sortOrder?: number;
};

type Draft = Omit<CampaignMediaManagerItem, "id">;

const emptyDraft: Draft = { type: "image", role: "gallery", src: "", poster: "", title: "", alt: "", sortOrder: 0 };

function roleLabel(role: CampaignMediaManagerItem["role"]) {
  if (role === "cover") return "کاور اصلی";
  if (role === "intro_video") return "ویدیوی معرفی";
  if (role === "update") return "رسانه آپدیت";
  return "گالری";
}

export function CampaignMediaManager({
  slug,
  initialItems,
  onChange,
}: {
  slug: string;
  initialItems: CampaignMediaManagerItem[];
  onChange?: (items: CampaignMediaManagerItem[]) => void;
}) {
  const [items, setItems] = useState(initialItems);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const posterInput = useRef<HTMLInputElement>(null);

  const commit = (next: CampaignMediaManagerItem[]) => {
    const ordered = next.map((item, index) => ({ ...item, sortOrder: index }));
    setItems(ordered);
    onChange?.(ordered);
  };

  const reset = () => {
    setDraft(emptyDraft);
    setEditingId(null);
    if (fileInput.current) fileInput.current.value = "";
    if (posterInput.current) posterInput.current.value = "";
  };

  const startEdit = (item: CampaignMediaManagerItem) => {
    setEditingId(item.id);
    setDraft({ type: item.type, role: item.role ?? "gallery", src: item.src, poster: item.poster ?? "", title: item.title, alt: item.alt, sortOrder: item.sortOrder ?? 0 });
    setMessage("");
  };

  async function upload(file: File, usage: "gallery" | "video") {
    const form = new FormData();
    form.append("file", file);
    form.append("kind", file.type.startsWith("video/") ? "video" : "image");
    form.append("usage", usage);
    const response = await uploadManagedMedia(form);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.url) throw new Error(payload.message || "آپلود فایل انجام نشد.");
    return String(payload.url);
  }

  const uploadMainFile = async (file?: File) => {
    if (!file) return;
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    if (!isVideo && !isImage) return setMessage("فقط فایل تصویری یا ویدیویی انتخاب کن.");
    setUploading(true);
    setMessage("");
    try {
      const url = await upload(file, isVideo ? "video" : "gallery");
      setDraft((current) => ({
        ...current,
        type: isVideo ? "video" : "image",
        role: isVideo && current.role === "cover" ? "intro_video" : !isVideo && current.role === "intro_video" ? "cover" : current.role,
        src: url,
        title: current.title || file.name.replace(/\.[^.]+$/, ""),
      }));
      setMessage("فایل آپلود شد؛ عنوان و جایگاهش را بررسی کن و ذخیره را بزن.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "آپلود فایل انجام نشد.");
    } finally {
      setUploading(false);
    }
  };

  const uploadPoster = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setMessage("تصویر پیش‌نمایش باید فایل تصویری باشد.");
    setUploading(true);
    setMessage("");
    try {
      const url = await upload(file, "gallery");
      setDraft((current) => ({ ...current, poster: url }));
      setMessage("تصویر پیش‌نمایش آپلود شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "آپلود تصویر پیش‌نمایش انجام نشد.");
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!draft.src.trim()) return setMessage("ابتدا فایل رسانه را آپلود کن.");
    setBusy(true);
    setMessage("");
    try {
      const method = editingId ? "PATCH" : "POST";
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/content`, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "media", id: editingId, ...draft, sortOrder: editingId ? draft.sortOrder : items.length }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "ذخیره رسانه انجام نشد.");
      const saved = payload.item as CampaignMediaManagerItem;
      let next = editingId ? items.map((item) => item.id === editingId ? saved : item) : [...items, saved];
      if (saved.role === "cover" || saved.role === "intro_video") {
        next = next.map((item) => item.id !== saved.id && item.role === saved.role ? { ...item, role: "gallery" } : item);
      }
      commit(next);
      reset();
      setMessage(editingId ? "رسانه ویرایش شد." : "رسانه به همراهی اضافه شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ذخیره رسانه انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item: CampaignMediaManagerItem) => {
    if (!window.confirm(`رسانه «${item.title || "بدون عنوان"}» حذف شود؟`)) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/content`, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "media", id: item.id }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "حذف رسانه انجام نشد.");
      commit(items.filter((current) => current.id !== item.id));
      if (editingId === item.id) reset();
      setMessage("رسانه حذف شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "حذف رسانه انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length || busy) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    const previous = items;
    commit(next);
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/content`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "media", ids: next.map((item) => item.id) }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "مرتب‌سازی رسانه‌ها انجام نشد.");
    } catch (error) {
      commit(previous);
      setMessage(error instanceof Error ? error.message : "مرتب‌سازی رسانه‌ها انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-[28px] border border-violet-100 bg-white p-4 shadow-sm sm:p-6" dir="rtl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black text-violet-600">رسانه‌های همراهی</p>
          <h2 className="mt-1 text-xl font-black text-slate-950">تصویر و ویدیو</h2>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">کاور، ویدیوی معرفی و گالری از همین بخش و از یک منبع واحد مدیریت می‌شوند.</p>
        </div>
        <span className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700">{items.length} از ۲۰</span>
      </div>

      {message ? <p className="mt-4 rounded-2xl bg-violet-50 px-4 py-3 text-xs font-black leading-6 text-violet-700">{message}</p> : null}

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {items.map((item, index) => (
          <article key={item.id} className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-violet-700 shadow-sm">
              {item.type === "video" ? <Video className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-black text-slate-900">{item.title || (item.type === "video" ? "ویدیو" : "تصویر")}</p><span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-black text-violet-700">{roleLabel(item.role)}</span></div>
              <p className="mt-1 truncate text-[11px] font-bold text-slate-400" dir="ltr">{item.src}</p>
            </div>
            <div className="flex gap-1">
              <button type="button" disabled={index === 0 || busy} onClick={() => move(index, -1)} className="grid h-9 w-9 place-items-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-100 disabled:opacity-30" aria-label="انتقال به بالا"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" disabled={index === items.length - 1 || busy} onClick={() => move(index, 1)} className="grid h-9 w-9 place-items-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-100 disabled:opacity-30" aria-label="انتقال به پایین"><ArrowDown className="h-4 w-4" /></button>
              <button type="button" onClick={() => startEdit(item)} className="grid h-9 w-9 place-items-center rounded-xl bg-white text-violet-700 ring-1 ring-violet-100 hover:bg-violet-50" aria-label="ویرایش رسانه"><Pencil className="h-4 w-4" /></button>
              <button type="button" disabled={busy} onClick={() => remove(item)} className="grid h-9 w-9 place-items-center rounded-xl bg-white text-rose-600 ring-1 ring-rose-100 hover:bg-rose-50" aria-label="حذف رسانه"><Trash2 className="h-4 w-4" /></button>
            </div>
          </article>
        ))}
        {!items.length ? <p className="md:col-span-2 rounded-2xl border border-dashed border-violet-200 px-4 py-8 text-center text-sm font-bold text-slate-400">هنوز رسانه‌ای برای این همراهی ثبت نشده است.</p> : null}
      </div>

      <div className="mt-5 rounded-3xl border border-violet-100 bg-violet-50/35 p-4">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm font-black text-slate-900">{editingId ? "ویرایش رسانه" : "افزودن رسانه"}</p>
          {editingId ? <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-xs font-black text-slate-500"><X className="h-4 w-4" /> انصراف</button> : null}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-xs font-black text-slate-600">جایگاه رسانه</span>
            <select value={draft.role ?? "gallery"} onChange={(event) => setDraft((current) => ({ ...current, role: event.target.value as Draft["role"] }))} className="h-12 w-full rounded-2xl border border-violet-100 bg-white px-3 text-sm font-black outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100">
              {draft.type === "image" ? <option value="cover">کاور اصلی</option> : <option value="intro_video">ویدیوی معرفی</option>}
              <option value="gallery">گالری</option>
              <option value="update">رسانه آپدیت</option>
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-black text-slate-600">عنوان</span>
            <input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="h-12 w-full rounded-2xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" placeholder="عنوان کوتاه رسانه" />
          </label>
          <div className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-black text-slate-600">فایل رسانه</span>
            <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" onChange={(event) => uploadMainFile(event.target.files?.[0])} className="hidden" />
            <FileDropPasteArea ariaLabel="فایل رسانه همراهی" disabled={uploading} onFiles={(files) => { void uploadMainFile(files[0]); }} className="rounded-2xl">
            <button type="button" disabled={uploading} onClick={() => fileInput.current?.click()} className="flex min-h-24 w-full items-center justify-center gap-3 rounded-2xl border border-dashed border-violet-300 bg-white px-4 text-sm font-black text-violet-700 hover:bg-violet-50 disabled:opacity-50">
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <UploadCloud className="h-5 w-5" />}
              {draft.src ? "جایگزینی فایل" : "انتخاب و آپلود تصویر یا ویدیو"}
            </button>
            </FileDropPasteArea>
            {draft.src ? <p className="truncate rounded-xl bg-white px-3 py-2 text-[11px] font-bold text-slate-400" dir="ltr">{draft.src}</p> : null}
          </div>
          {draft.type === "video" ? <div className="space-y-1.5 sm:col-span-2"><span className="text-xs font-black text-slate-600">تصویر پیش‌نمایش ویدیو</span><input ref={posterInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => uploadPoster(event.target.files?.[0])} className="hidden" /><FileDropPasteArea ariaLabel="تصویر پیش‌نمایش ویدیو" disabled={uploading} onFiles={(files) => { void uploadPoster(files[0]); }} className="rounded-2xl"><button type="button" disabled={uploading} onClick={() => posterInput.current?.click()} className="h-12 w-full rounded-2xl border border-violet-100 bg-white px-3 text-sm font-black text-violet-700">{draft.poster ? "جایگزینی تصویر پیش‌نمایش" : "آپلود تصویر پیش‌نمایش"}</button></FileDropPasteArea></div> : null}
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-black text-slate-600">متن جایگزین</span>
            <input value={draft.alt} onChange={(event) => setDraft((current) => ({ ...current, alt: event.target.value }))} className="h-12 w-full rounded-2xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" placeholder="توضیح کوتاه برای دسترس‌پذیری" />
          </label>
        </div>
        <button type="button" disabled={busy || uploading || !draft.src.trim() || items.length >= 20 && !editingId} onClick={save} className="mt-4 inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : editingId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {editingId ? "ذخیره ویرایش" : "افزودن رسانه"}
        </button>
      </div>
    </section>
  );
}
