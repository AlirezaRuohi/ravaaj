"use client";

import { useEffect } from "react";
import { filesFromClipboard, hasFileDrag } from "@/lib/media/file-intake";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { createPortal } from "react-dom";
import { ShieldCheck, Upload, X } from "lucide-react";
import { useHasMounted } from "@/lib/hooks/useHasMounted";
import { useMediaUploadCapabilities } from "@/lib/hooks/useMediaUploadCapabilities";

export type UploadRuleKey = "icon" | "cover" | "gallery" | "video" | "document" | "badge" | "avatar";

export type UploadRule = {
  key: UploadRuleKey;
  title: string;
  description: string;
  formats: string[];
  maxBytes: number;
  maxSizeLabel: string;
  recommended?: string;
  multiple?: boolean;
  maxItemsLabel?: string;
};

export const MEDIA_UPLOAD_RULES: Record<UploadRuleKey, UploadRule> = {
  icon: {
    key: "icon",
    title: "آپلود آیکون محصول",
    description: "تصویر آیکون باید سبک، واضح و ترجیحاً مربعی باشد.",
    formats: ["PNG", "JPG", "WEBP"],
    maxBytes: 2 * 1024 * 1024,
    maxSizeLabel: "۲ مگابایت",
    recommended: "پیشنهاد: تصویر مربعی ۵۱۲×۵۱۲ یا بزرگ‌تر",
  },
  cover: {
    key: "cover",
    title: "آپلود تصویر کاور",
    description: "کاور تصویر اصلی محصول است و در کارت‌ها و صفحه محصول نمایش داده می‌شود.",
    formats: ["PNG", "JPG", "WEBP"],
    maxBytes: 5 * 1024 * 1024,
    maxSizeLabel: "۵ مگابایت",
    recommended: "پیشنهاد: تصویر افقی با عرض حداقل ۱۲۰۰ پیکسل",
  },
  gallery: {
    key: "gallery",
    title: "آپلود تصاویر گالری",
    description: "تصاویر تکمیلی محصول را با حجم کم و کیفیت مناسب انتخاب کن.",
    formats: ["PNG", "JPG", "WEBP"],
    maxBytes: 5 * 1024 * 1024,
    maxSizeLabel: "۵ مگابایت برای هر تصویر",
    recommended: "پیشنهاد: تصاویر شفاف و بدون نوشته‌های ریز",
    multiple: true,
    maxItemsLabel: "چند تصویر را می‌توانی انتخاب کنی؛ هر فایل جداگانه بررسی می‌شود.",
  },
  video: {
    key: "video",
    title: "آپلود ویدیوی محصول",
    description: "ویدیوی معرفی باید کوتاه، مستقیم و قابل پخش در مرورگر باشد.",
    formats: ["MP4", "WEBM"],
    maxBytes: 50 * 1024 * 1024,
    maxSizeLabel: "۵۰ مگابایت",
    recommended: "پیشنهاد: ویدیوی کوتاه‌تر از ۹۰ ثانیه",
  },
  document: {
    key: "document",
    title: "آپلود PDF غیرفعال است",
    description: "PDF فقط پس از اتصال اسکن ضدبدافزار و CDR دوباره فعال می‌شود.",
    formats: [],
    maxBytes: 0,
    maxSizeLabel: "غیرفعال",
    recommended: "فایل بدون اسکن وارد سامانه نمی‌شود.",
    multiple: false,
  },
  badge: {
    key: "badge",
    title: "آپلود تصویر نشان",
    description: "برای نشان، مجوز، گواهی یا افتخار محصول تصویر واضح و سبک انتخاب کن.",
    formats: ["PNG", "JPG", "WEBP"],
    maxBytes: 2 * 1024 * 1024,
    maxSizeLabel: "۲ مگابایت",
    recommended: "پیشنهاد: تصویر مربعی یا لوگوی شفاف نشان",
  },
  avatar: {
    key: "avatar",
    title: "آپلود تصویر پروفایل",
    description: "تصویر پروفایل باید واضح و سبک باشد.",
    formats: ["PNG", "JPG", "WEBP"],
    maxBytes: 2 * 1024 * 1024,
    maxSizeLabel: "۲ مگابایت",
    recommended: "پیشنهاد: تصویر مربعی با چهره یا لوگوی واضح",
  },
};

export function mediaFileNameFromUrl(value?: string | null) {
  const clean = (value ?? "").trim();
  if (!clean) return "";
  try {
    const url = new URL(clean);
    const segment = decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() ?? "");
    return segment || "فایل آپلودشده";
  } catch {
    const segment = clean.split(/[?#]/)[0]?.split("/").filter(Boolean).pop() ?? clean;
    return decodeURIComponent(segment || "فایل آپلودشده");
  }
}

export function isProbablyUploadedMediaUrl(value?: string | null) {
  const clean = (value ?? "").toLowerCase();
  return clean.includes("blob.vercel-storage.com") || clean.includes("public.blob.vercel-storage.com") || clean.includes("/uploads/media/");
}

export function validateUploadFile(file: File, rule: UploadRule) {
  if (file.size > rule.maxBytes) {
    return `حجم فایل «${file.name}» بیشتر از حد مجاز ${rule.maxSizeLabel} است.`;
  }
  return "";
}

export function UploadRulesDialog({
  rule,
  onClose,
  onContinue,
  onFiles,
}: {
  rule: UploadRule | null;
  onClose: () => void;
  onContinue: () => void;
  onFiles?: (files: File[]) => void;
}) {
  const mounted = useHasMounted();
  const { capabilities, loading } = useMediaUploadCapabilities();
  const capabilityEnabled =
    rule?.key === "video"
      ? capabilities.videos
      : rule?.key === "document"
        ? capabilities.pdf
        : capabilities.images;
  const effectiveMaxBytes =
    rule?.key === "video"
      ? capabilities.maxVideoBytes
      : rule?.key === "document"
        ? 0
        : Math.min(rule?.maxBytes ?? 0, capabilities.maxImageBytes);
  const disabledMessage =
    rule?.key === "video"
      ? "آپلود ویدیو تا آماده‌بودن Worker امن پردازش فعال نیست."
      : rule?.key === "document"
        ? "PDF تا اتصال AV Scan و CDR غیرفعال است."
        : capabilities.reason ?? "آپلود تصویر موقتاً غیرفعال است.";


  useEffect(() => {
    if (!rule) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, rule]);

  useEffect(() => {
    if (!rule || !onFiles) return;

    const receiveFiles = (files: File[]) => {
      if (!files.length || loading || !capabilityEnabled) return;
      const selected = rule.multiple ? files : files.slice(0, 1);
      const invalidFormat = selected.find((file) => {
        const mime = file.type.toLowerCase();
        const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
        if (rule.key === "video") {
          return !(["video/mp4", "video/webm"].includes(mime) || (!mime && ["mp4", "webm"].includes(extension)));
        }
        if (rule.key === "document") return true;
        return !(["image/png", "image/jpeg", "image/webp"].includes(mime) || (!mime && ["png", "jpg", "jpeg", "webp"].includes(extension)));
      });
      if (invalidFormat) {
        showDashboardToast({ type: "error", title: "فرمت فایل مجاز نیست", description: "فرمت فایل انتخاب شده با قوانین این بخش مطابقت ندارد." });
        return;
      }
      const sizeError = selected
        .map((file) => validateUploadFile(file, { ...rule, maxBytes: effectiveMaxBytes }))
        .find(Boolean);
      if (sizeError) {
        showDashboardToast({ type: "error", title: "فایل مناسب نیست", description: sizeError });
        return;
      }

      onClose();
      onFiles(selected);
    };

    const handlePaste = (event: ClipboardEvent) => {
      if (!event.clipboardData) return;
      const files = filesFromClipboard(event.clipboardData);
      if (!files.length) return;
      event.preventDefault();
      event.stopPropagation();
      receiveFiles(files);
    };
    const handleDragOver = (event: DragEvent) => {
      if (!event.dataTransfer || !hasFileDrag(event.dataTransfer.types)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = capabilityEnabled && !loading ? "copy" : "none";
    };
    const handleDrop = (event: DragEvent) => {
      if (!event.dataTransfer || (!hasFileDrag(event.dataTransfer.types) && !event.dataTransfer.files.length)) return;
      event.preventDefault();
      event.stopPropagation();
      receiveFiles(Array.from(event.dataTransfer.files));
    };

    document.addEventListener("paste", handlePaste, true);
    document.addEventListener("dragover", handleDragOver, true);
    document.addEventListener("drop", handleDrop, true);
    return () => {
      document.removeEventListener("paste", handlePaste, true);
      document.removeEventListener("dragover", handleDragOver, true);
      document.removeEventListener("drop", handleDrop, true);
    };
  }, [rule, onFiles, onClose, loading, capabilityEnabled, effectiveMaxBytes]);

  if (!mounted || !rule) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex min-h-dvh items-center justify-center bg-slate-950/45 px-4 py-6 backdrop-blur-sm" role="dialog" aria-modal="true" onMouseDown={onClose}>
      <div dir="rtl" className="w-full max-w-md overflow-hidden rounded-[2rem] bg-white text-right shadow-[0_30px_90px_rgba(15,23,42,0.28)] ring-1 ring-violet-100" onMouseDown={(event) => event.stopPropagation()}>
        <div className="relative bg-gradient-to-l from-violet-50 via-white to-slate-50 p-5">
          <button type="button" onClick={onClose} className="group absolute left-4 top-4 grid h-9 w-9 place-items-center rounded-2xl bg-white text-slate-400 ring-1 ring-slate-100 transition hover:bg-rose-50 hover:text-rose-500">
            <X className="h-4 w-4 transition-transform duration-300 group-hover:rotate-90" />
          </button>
          <div className="mb-3 flex justify-start">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-100 text-violet-700 ring-1 ring-violet-200">
              <ShieldCheck className="h-6 w-6" />
            </span>
          </div>
          <h3 className="text-lg font-black text-slate-950">{rule.title}</h3>
          <p className="mt-2 text-xs font-bold leading-6 text-slate-500">
            {loading
              ? "در حال دریافت تنظیمات واقعی آپلود…"
              : capabilityEnabled
                ? rule.description
                : disabledMessage}
          </p>
        </div>
        <div className="space-y-3 p-5">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
              <p className="text-[10px] font-black text-slate-400">فرمت‌های مجاز</p>
              <p className="mt-1 text-sm font-black text-slate-800">
                {capabilityEnabled ? rule.formats.join("، ") : "غیرفعال"}
              </p>
            </div>
            <div className="rounded-2xl bg-violet-50 p-3 ring-1 ring-violet-100">
              <p className="text-[10px] font-black text-violet-400">حداکثر حجم</p>
              <p className="mt-1 text-sm font-black text-violet-800">
                {capabilityEnabled
                  ? `${Math.floor(effectiveMaxBytes / 1024 / 1024).toLocaleString("fa-IR")} مگابایت`
                  : "غیرفعال"}
              </p>
            </div>
          </div>
          {rule.maxItemsLabel ? <p className="rounded-2xl bg-amber-50 px-3 py-2 text-[11px] font-bold leading-6 text-amber-700 ring-1 ring-amber-100">{rule.maxItemsLabel}</p> : null}
          {rule.recommended ? <p className="rounded-2xl bg-slate-50 px-3 py-2 text-[11px] font-bold leading-6 text-slate-500 ring-1 ring-slate-100">{rule.recommended}</p> : null}
          <div className="flex flex-wrap justify-start gap-2 pt-1 sm:justify-end">
            <button type="button" onClick={onClose} className="inline-flex h-11 items-center justify-center rounded-2xl bg-slate-100 px-4 text-xs font-black text-slate-600 transition hover:bg-slate-200">
              انصراف
            </button>
            <button
              type="button"
              onClick={onContinue}
              disabled={loading || !capabilityEnabled}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-xs font-black text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
            >
              <Upload className="h-4 w-4" />
              {loading
                ? "در حال بررسی"
                : capabilityEnabled
                  ? "انتخاب فایل"
                  : "فعلاً غیرفعال"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
