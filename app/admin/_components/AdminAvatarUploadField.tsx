"use client";
import { FileDropPasteArea } from "@/components/media/FileDropPasteArea";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Link2, RotateCcw, Trash2, UserRound } from "lucide-react";
import { ResilientImage } from "@/components/media/ResilientImage";
import { SquareImageCropper } from "@/components/forms/SquareImageCropper";
import { MEDIA_UPLOAD_RULES, UploadRulesDialog, validateUploadFile, type UploadRule } from "@/components/media/UploadRulesDialog";

const ADMIN_AVATAR_RULE: UploadRule = {
  ...MEDIA_UPLOAD_RULES.avatar,
  description: "برای تصویر کاربر یک فایل PNG یا WebP انتخاب کن. تصویر باید واضح و ترجیحاً مربعی باشد.",
  formats: ["PNG", "WEBP"],
  maxBytes: 2 * 1024 * 1024,
  maxSizeLabel: "۲ مگابایت",
};

export function AdminAvatarUploadField({
  value,
  onChange,
  label = "آیکون یا تصویر پروفایل",
  ownerId,
  disabled = false,
  onBusyChange,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  ownerId?: string;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadingRef = useRef(false);
  const [showRule, setShowRule] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const busy = disabled || uploading;

  async function upload(file?: File) {
    if (!file || uploadingRef.current || disabled) return;
    let uploaded = false;
    setError("");
    setFeedback("");
    if (!["image/png", "image/webp"].includes(file.type)) {
      setError("فقط تصاویر PNG و WebP قابل آپلود هستند.");
      return;
    }
    const invalid = file.size <= 0 ? "فایل انتخاب‌شده خالی است." : validateUploadFile(file, ADMIN_AVATAR_RULE);
    if (invalid) {
      setError(invalid);
      return;
    }
    uploadingRef.current = true;
    setUploading(true);
    onBusyChange?.(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("kind", "image");
      form.append("usage", "public_avatar");
      form.append("title", label);
      form.append("altText", label);
      if (ownerId) {
        form.append("entityType", "user");
        form.append("entityId", ownerId);
      }
      const response = await fetch("/api/admin/upload", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const result = await response.json().catch(() => ({})) as {
        error?: string;
        data?: { url?: string };
        url?: string;
      };
      if (!response.ok) throw new Error(result.error || "آپلود تصویر انجام نشد.");
      const url = result.data?.url || result.url;
      if (typeof url !== "string" || !url.trim()) throw new Error("آدرس تصویر ذخیره‌شده معتبر نیست.");
      onChange(url);
      uploaded = true;
      setCropFile(null);
      setFeedback("تصویر بارگذاری شد. برای ثبت روی پروفایل، فرم را ذخیره کن.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "خطا در آپلود تصویر.");
    } finally {
      uploadingRef.current = false;
      setUploading(false);
      if (uploaded) onBusyChange?.(false);
    }
  }

  function selectFile(file?: File) {
    if (!file || busy) return;
    setError("");
    setFeedback("");
    if (!["image/png", "image/webp"].includes(file.type)) {
      setError("فقط تصاویر PNG و WebP قابل آپلود هستند.");
      return;
    }
    const invalid = file.size <= 0 ? "فایل انتخاب‌شده خالی است." : validateUploadFile(file, ADMIN_AVATAR_RULE);
    if (invalid) {
      setError(invalid);
      return;
    }
    setCropFile(file);
    onBusyChange?.(true);
  }

  function cancelCrop() {
    setCropFile(null);
    setError("");
    onBusyChange?.(false);
  }

  return (
    <div className="min-w-0 space-y-2" dir="rtl">
      <p className="text-xs font-black text-slate-700">{label} (اختیاری)</p>
      {cropFile ? (
        <SquareImageCropper
          file={cropFile}
          busy={uploading}
          title="تنظیم قاب تصویر کاربر"
          hint="درصد زوم و محل قرارگیری تصویر را تنظیم کن؛ همان قسمت داخل قاب ذخیره می‌شود."
          confirmLabel="برش و آپلود تصویر"
          output={320}
          outputMimeType="image/png"
          onCancel={cancelCrop}
          onConfirm={(blob) => { void upload(new File([blob], "profile-avatar.png", { type: "image/png" })); }}
        />
      ) : (
      <FileDropPasteArea ariaLabel={label} disabled={busy} onFiles={(files) => selectFile(files[0])} className="flex flex-wrap items-center gap-3 rounded-2xl border border-violet-100 bg-violet-50/40 p-3">
        <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white text-violet-500 ring-1 ring-violet-100">
          {value ? <ResilientImage src={value} alt="پیش‌نمایش تصویر کاربر" className="h-full w-full object-cover" fallback={<UserRound className="h-7 w-7" />} /> : <UserRound className="h-7 w-7" />}
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => { setError(""); setShowRule(true); }}
            className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-3 py-2 text-xs font-black text-white transition-colors duration-200 hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : value ? <RotateCcw className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />}
            {uploading ? "در حال آپلود…" : value ? "تغییر تصویر" : "آپلود تصویر"}
          </button>
          {value ? <button type="button" disabled={busy} onClick={() => { onChange(""); setFeedback(""); setError(""); }} className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-black text-rose-700 ring-1 ring-rose-100 transition hover:bg-rose-50 disabled:opacity-50"><Trash2 className="h-4 w-4" />حذف تصویر</button> : null}
          <button type="button" disabled={busy} onClick={() => setShowUrlInput((current) => !current)} className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:opacity-50"><Link2 className="h-4 w-4" />{showUrlInput ? "بستن لینک" : "ثبت با لینک"}</button>
        </div>
      </FileDropPasteArea>
      )}
      <p className="text-[11px] font-bold text-slate-500">PNG یا WebP، حداکثر ۲ مگابایت. پیش از آپلود، زوم و جای تصویر را تنظیم کن.</p>
      {showUrlInput ? <input className="admin-input" type="url" dir="ltr" disabled={busy} aria-label="آدرس تصویر پروفایل" placeholder="https://..." value={value} onChange={(event) => { onChange(event.target.value); setError(""); setFeedback(""); }} /> : null}
      {error ? <p role="alert" className="text-xs font-bold text-rose-700">{error}</p> : null}
      {feedback ? <p role="status" className="text-xs font-bold text-emerald-700">{feedback}</p> : null}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        disabled={busy}
        aria-label="انتخاب فایل تصویر کاربر"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          selectFile(file);
        }}
      />
      <UploadRulesDialog
        rule={showRule ? ADMIN_AVATAR_RULE : null}
        onClose={() => setShowRule(false)}
        onContinue={() => { setShowRule(false); fileRef.current?.click(); }}
      />
    </div>
  );
}
