"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, RefreshCw, X } from "lucide-react";
import {
  cancelManagedMediaUpload,
  retryManagedMediaUpload,
  type ManagedUploadPhase,
} from "@/lib/media/client-upload";

type UploadView = {
  sessionId: string;
  fileName: string;
  phase: ManagedUploadPhase;
  percentage: number;
  bytesPerSecond: number;
  retryable: boolean;
  message?: string;
};

function phaseLabel(phase: ManagedUploadPhase) {
  const labels: Record<ManagedUploadPhase, string> = {
    reserved: "رزرو سهمیه",
    uploading: "در حال آپلود",
    uploaded: "آپلود کامل شد",
    queued: "در صف پردازش",
    processing: "در حال پردازش امن",
    completed: "تکمیل شد",
    rejected: "فایل رد شد",
    failed: "ناموفق",
  };
  return labels[phase];
}

function speed(value: number) {
  if (!value) return "";
  if (value >= 1024 * 1024) {
    return `${(value / 1024 / 1024).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} MB/s`;
  }
  return `${Math.round(value / 1024).toLocaleString("fa-IR")} KB/s`;
}

export function MediaUploadProgress() {
  const [uploads, setUploads] = useState<Record<string, UploadView>>({});

  useEffect(() => {
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<Record<string, unknown>>).detail;
      const sessionId = String(detail.sessionId ?? "");
      if (!sessionId) return;
      setUploads((current) => {
        const previous = current[sessionId];
        const next: UploadView = {
          sessionId,
          fileName: String(detail.fileName ?? previous?.fileName ?? "فایل"),
          phase: String(detail.phase ?? previous?.phase ?? "reserved") as ManagedUploadPhase,
          percentage: Number(detail.percentage ?? previous?.percentage ?? 0),
          bytesPerSecond: Number(detail.bytesPerSecond ?? previous?.bytesPerSecond ?? 0),
          retryable: Boolean(detail.retryable ?? previous?.retryable),
          message: String(detail.message ?? previous?.message ?? "") || undefined,
        };
        if (next.phase === "completed") {
          window.setTimeout(() => {
            setUploads((latest) => {
              const copy = { ...latest };
              delete copy[sessionId];
              return copy;
            });
          }, 2500);
        }
        return { ...current, [sessionId]: next };
      });
    };
    window.addEventListener("rawag:media-upload", listener);
    return () => window.removeEventListener("rawag:media-upload", listener);
  }, []);

  const rows = Object.values(uploads);
  if (!rows.length) return null;
  return (
    <div dir="rtl" className="fixed bottom-4 left-4 z-[10000] w-[min(24rem,calc(100vw-2rem))] space-y-2">
      {rows.map((upload) => {
        const working = ["reserved", "uploading", "uploaded", "queued", "processing"].includes(upload.phase);
        return (
          <div key={upload.sessionId} className="rounded-2xl bg-white p-4 text-right shadow-2xl ring-1 ring-slate-200">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-black text-slate-900">{upload.fileName}</p>
                <p className="mt-1 text-[11px] font-bold text-slate-500">
                  {phaseLabel(upload.phase)}
                  {speed(upload.bytesPerSecond) ? ` · ${speed(upload.bytesPerSecond)}` : ""}
                </p>
              </div>
              {working ? (
                <button type="button" onClick={() => void cancelManagedMediaUpload(upload.sessionId)} aria-label="لغو آپلود" className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                  <X className="h-4 w-4" />
                </button>
              ) : upload.retryable ? (
                <button type="button" onClick={() => void retryManagedMediaUpload(upload.sessionId)} className="inline-flex items-center gap-1 rounded-lg bg-violet-50 px-2 py-1 text-[10px] font-black text-violet-700">
                  <RefreshCw className="h-3 w-3" /> تلاش دوباره
                </button>
              ) : null}
            </div>
            {upload.phase === "uploading" ? (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-violet-600 transition-[width]" style={{ width: `${Math.max(0, Math.min(100, upload.percentage))}%` }} />
              </div>
            ) : working ? (
              <div className="mt-3 flex items-center gap-2 text-[10px] font-bold text-violet-600">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> این مرحله ممکن است کمی زمان ببرد.
              </div>
            ) : null}
            {upload.message ? <p className="mt-2 text-[10px] font-bold text-rose-600">{upload.message}</p> : null}
          </div>
        );
      })}
    </div>
  );
}
