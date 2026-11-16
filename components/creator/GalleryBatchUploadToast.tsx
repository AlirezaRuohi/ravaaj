"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Circle, Image as ImageIcon, Loader2, X, XCircle } from "lucide-react";

export type GalleryUploadItemStatus = "waiting" | "uploading" | "success" | "failed";

export type GalleryUploadItem = {
  name: string;
  status: GalleryUploadItemStatus;
};

export type GalleryUploadBatch = {
  id: number;
  items: GalleryUploadItem[];
  percentage: number;
  active: boolean;
};

export function GalleryBatchUploadToast({
  batch,
  onDismiss,
}: {
  batch: GalleryUploadBatch | null;
  onDismiss: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || !batch) return null;

  const completed = batch.items.filter((item) => item.status === "success").length;
  const failed = batch.items.filter((item) => item.status === "failed").length;
  const processed = completed + failed;
  const percentage = Math.max(0, Math.min(100, batch.percentage));
  const currentIndex = batch.items.findIndex((item) => item.status === "uploading");

  return createPortal(
    <section
      dir="rtl"
      role="status"
      aria-label="پیشرفت آپلود تصاویر گالری"
      className="fixed bottom-4 left-4 z-[120] w-[min(420px,calc(100vw-32px))] overflow-hidden rounded-[24px] border border-violet-200 bg-white shadow-[0_22px_70px_rgba(49,22,104,0.17)] sm:bottom-6 sm:left-6"
    >
      <div className="flex items-start gap-3 border-b border-violet-100 bg-gradient-to-l from-violet-50 via-white to-white p-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700">
          {batch.active ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImageIcon className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1 text-right">
          <h3 className="text-sm font-black text-slate-950">
            {batch.active ? "در حال آپلود تصاویر گالری" : failed ? "آپلود تصاویر پایان یافت" : "تصاویر گالری آپلود شدند"}
          </h3>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            {processed.toLocaleString("fa-IR")} از {batch.items.length.toLocaleString("fa-IR")} تصویر بررسی شد
            {failed ? ` · ${failed.toLocaleString("fa-IR")} ناموفق` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="بستن اعلان آپلود"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-violet-100 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-4 pb-4 pt-3">
        <div className="mb-2 flex items-center justify-between gap-3 text-xs font-black">
          <span className="text-slate-700">
            {batch.active && currentIndex >= 0
              ? `در حال ارسال تصویر ${(currentIndex + 1).toLocaleString("fa-IR")}`
              : batch.active ? "آماده‌سازی تصویر…" : failed ? "برای فایل‌های ناموفق دوباره تلاش کنید" : "آپلود تکمیل شد"}
          </span>
          <span className="tabular-nums text-violet-700">{Math.round(percentage).toLocaleString("fa-IR")}٪</span>
        </div>

        <div
          role="progressbar"
          aria-label="پیشرفت کل تصاویر گالری"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(percentage)}
          className="h-2.5 w-full overflow-hidden rounded-full bg-violet-100"
        >
          <div
            className="h-full rounded-full bg-violet-600 transition-[width] duration-300 ease-out"
            style={{ width: `${percentage}%` }}
          />
        </div>

        <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto" aria-label="فایل‌های انتخاب‌شده">
          {batch.items.map((item, index) => (
            <li key={batch.id + "-" + index} className="flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-2">
              {item.status === "success" ? (
                <CheckCircle2 aria-label="موفق" className="h-5 w-5 shrink-0 text-emerald-600" />
              ) : item.status === "failed" ? (
                <XCircle aria-label="ناموفق" className="h-5 w-5 shrink-0 text-rose-600" />
              ) : item.status === "uploading" ? (
                <Loader2 aria-label="در حال آپلود" className="h-5 w-5 shrink-0 animate-spin text-violet-600" />
              ) : (
                <Circle aria-label="در انتظار" className="h-5 w-5 shrink-0 text-slate-300" />
              )}
              <span
                className={`min-w-0 flex-1 truncate text-xs ${
                  item.status === "uploading"
                    ? "font-black text-slate-950"
                    : item.status === "waiting"
                      ? "font-medium text-slate-400"
                      : item.status === "success"
                        ? "font-bold text-emerald-700"
                        : "font-bold text-rose-700"
                }`}
                title={item.name}
              >
                {item.name}
              </span>
              <span className={`shrink-0 text-[11px] font-bold ${
                item.status === "uploading" ? "text-slate-900" :
                item.status === "waiting" ? "text-slate-400" :
                item.status === "success" ? "text-emerald-600" : "text-rose-600"
              }`}>
                {item.status === "uploading" ? "در حال آپلود" :
                  item.status === "waiting" ? "در انتظار" :
                  item.status === "success" ? "تکمیل شد" : "ناموفق"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>,
    document.body,
  );
}
