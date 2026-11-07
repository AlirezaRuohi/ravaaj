"use client";

import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { FileCheck2, FileUp, Paperclip, X } from "lucide-react";

export const CONTACT_MAX_ATTACHMENT_SIZE = 3 * 1024 * 1024;
const types: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
};

export function validateContactAttachment(file: File): string {
  if (!types[file.type]?.some((extension) => file.name.toLowerCase().endsWith(extension)))
    return "فقط فایل‌های PDF، JPG، PNG یا WEBP پذیرفته می‌شوند.";
  if (file.size <= 0) return "فایل انتخاب‌شده خالی است.";
  if (file.size > CONTACT_MAX_ATTACHMENT_SIZE) return "حجم فایل باید کمتر از ۳ مگابایت باشد.";
  return "";
}

export default function ContactAttachmentPicker({
  file,
  onFileChange,
  error,
  onError,
}: {
  file: File | null;
  onFileChange: (file: File | null) => void;
  error: string;
  onError: (error: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function select(next?: File | null) {
    if (!next) return;
    const validation = validateContactAttachment(next);
    onError(validation);
    if (!validation) onFileChange(next);
    if (ref.current) ref.current.value = "";
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    select(event.dataTransfer.files[0]);
  }

  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      ref.current?.click();
    }
  }

  return (
    <div className="text-right">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-bold text-slate-700">
          <Paperclip className="h-4 w-4 text-violet-600" />
          فایل پیوست <span className="text-xs font-normal text-slate-400">(اختیاری)</span>
        </span>
        <span className="text-[11px] text-slate-400">حداکثر ۳ مگابایت</span>
      </div>
      <input ref={ref} type="file" name="attachment" accept=".pdf,.jpg,.jpeg,.png,.webp" className="sr-only" aria-label="انتخاب فایل پیوست" onChange={(event) => select(event.target.files?.[0])} />
      {file ? (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600"><FileCheck2 className="h-6 w-6" /></span>
          <div className="min-w-0 flex-1 text-right">
            <p dir="auto" className="truncate text-sm font-bold text-slate-800">{file.name}</p>
            <p className="mt-1 text-xs text-emerald-700">{(file.size / 1024 / 1024).toFixed(2)} مگابایت · آماده ارسال</p>
          </div>
          <button type="button" aria-label="حذف فایل پیوست" onClick={() => { onFileChange(null); onError(""); }} className="rounded-lg p-2 text-slate-500 transition hover:bg-white hover:text-rose-600"><X className="h-5 w-5" /></button>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label="انتخاب یا رهاکردن فایل پیوست"
          onClick={() => ref.current?.click()}
          onKeyDown={keyDown}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={(event) => { event.preventDefault(); setDragging(false); }}
          onDrop={drop}
          className={`group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center outline-none transition sm:p-8 ${dragging ? "border-violet-600 bg-violet-100" : "border-violet-200 bg-violet-50/40 hover:border-violet-400 hover:bg-violet-50 focus:border-violet-500 focus:ring-4 focus:ring-violet-100"}`}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-violet-600 shadow-sm transition group-hover:-translate-y-1"><FileUp className="h-6 w-6" /></span>
          <span className="text-sm font-bold text-slate-700">فایل را اینجا رها کن یا <span className="text-violet-700">برای انتخاب کلیک کن</span></span>
          <span className="text-xs text-slate-500">PDF، JPG، PNG، WEBP · حداکثر یک فایل</span>
        </div>
      )}
      {error ? <p role="alert" className="mt-2 text-xs font-semibold text-rose-600">{error}</p> : null}
    </div>
  );
}
