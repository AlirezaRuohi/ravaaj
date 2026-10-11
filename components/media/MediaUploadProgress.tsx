"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, RefreshCw, X } from "lucide-react";
import type { ManagedUploadPhase } from "@/lib/media/client-upload";

type UploadView = {
  sessionId: string;
  fileName: string;
  phase: ManagedUploadPhase;
  percentage: number;
  bytesPerSecond: number;
  retryable: boolean;
  message?: string;
};

const TRANSFER_PHASES: ManagedUploadPhase[] = ["reserved", "uploading"];
const POST_TRANSFER_PHASES: ManagedUploadPhase[] = ["uploaded", "queued", "processing"];

function isTransferPhase(phase: ManagedUploadPhase) {
  return TRANSFER_PHASES.includes(phase);
}

function isPostTransferPhase(phase: ManagedUploadPhase) {
  return POST_TRANSFER_PHASES.includes(phase);
}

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
  const dismissTimers = useRef(new Map<string, number>());
  const dismissedSessions = useRef(new Set<string>());

  const clearDismissTimer = useCallback((sessionId: string) => {
    const timer = dismissTimers.current.get(sessionId);
    if (!timer) return;
    window.clearTimeout(timer);
    dismissTimers.current.delete(sessionId);
  }, []);

  const removeUpload = useCallback((sessionId: string, suppressFutureEvents = false) => {
    clearDismissTimer(sessionId);
    if (suppressFutureEvents) dismissedSessions.current.add(sessionId);
    setUploads((latest) => {
      if (!latest[sessionId]) return latest;
      const copy = { ...latest };
      delete copy[sessionId];
      return copy;
    });
  }, [clearDismissTimer]);

  const scheduleDismiss = useCallback((
    sessionId: string,
    delay: number,
    suppressFutureEvents = false,
    replaceExisting = true,
  ) => {
    const previous = dismissTimers.current.get(sessionId);
    if (previous) {
      if (!replaceExisting) return;
      window.clearTimeout(previous);
    }
    const timer = window.setTimeout(() => {
      dismissTimers.current.delete(sessionId);
      if (suppressFutureEvents) dismissedSessions.current.add(sessionId);
      setUploads((latest) => {
        if (!latest[sessionId]) return latest;
        const copy = { ...latest };
        delete copy[sessionId];
        return copy;
      });
    }, delay);
    dismissTimers.current.set(sessionId, timer);
  }, []);

  const dismiss = useCallback((upload: UploadView) => {
    removeUpload(upload.sessionId, true);
    if (isTransferPhase(upload.phase)) {
      void import("@/lib/media/client-upload")
        .then(({ cancelManagedMediaUpload }) => cancelManagedMediaUpload(upload.sessionId))
        .catch(() => undefined);
    }
  }, [removeUpload]);

  useEffect(() => {
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<Record<string, unknown>>).detail;
      const sessionId = String(detail.sessionId ?? "");
      if (!sessionId) return;

      const incomingPhase = String(detail.phase ?? "") as ManagedUploadPhase;
      if (
        dismissedSessions.current.has(sessionId) &&
        incomingPhase !== "failed" &&
        incomingPhase !== "rejected"
      ) {
        return;
      }
      if (incomingPhase === "failed" || incomingPhase === "rejected") {
        dismissedSessions.current.delete(sessionId);
      }

      setUploads((current) => {
        const previous = current[sessionId];
        const phase = String(detail.phase ?? previous?.phase ?? "reserved") as ManagedUploadPhase;
        const next: UploadView = {
          sessionId,
          fileName: String(detail.fileName ?? previous?.fileName ?? "فایل"),
          phase,
          percentage: Number(detail.percentage ?? previous?.percentage ?? 0),
          bytesPerSecond: phase === "uploading"
            ? Number(detail.bytesPerSecond ?? previous?.bytesPerSecond ?? 0)
            : 0,
          retryable: Boolean(detail.retryable ?? previous?.retryable),
          message: String(detail.message ?? previous?.message ?? "") || undefined,
        };

        if (isPostTransferPhase(next.phase)) {
          scheduleDismiss(sessionId, 1400, true, false);
        } else if (next.phase === "completed") {
          scheduleDismiss(sessionId, 1200, true);
        } else if (next.phase === "failed" || next.phase === "rejected") {
          scheduleDismiss(sessionId, 12000, true);
        }
        return { ...current, [sessionId]: next };
      });
    };
    window.addEventListener("rawag:media-upload", listener);
    return () => {
      window.removeEventListener("rawag:media-upload", listener);
      for (const timer of dismissTimers.current.values()) window.clearTimeout(timer);
      dismissTimers.current.clear();
      dismissedSessions.current.clear();
    };
  }, [scheduleDismiss]);

  const retry = useCallback(async (sessionId: string) => {
    dismissedSessions.current.delete(sessionId);
    clearDismissTimer(sessionId);
    setUploads((current) => {
      const existing = current[sessionId];
      if (!existing) return current;
      return {
        ...current,
        [sessionId]: {
          ...existing,
          phase: "uploading",
          retryable: false,
          message: "در حال تلاش دوباره...",
        },
      };
    });

    try {
      const { retryManagedMediaUpload } = await import("@/lib/media/client-upload");
      const response = await retryManagedMediaUpload(sessionId);
      if (response.ok) return;
      const body = (await response.json().catch(() => ({}))) as { message?: string; retryable?: boolean };
      setUploads((current) => {
        const existing = current[sessionId];
        if (!existing) return current;
        return {
          ...current,
          [sessionId]: {
            ...existing,
            phase: "failed",
            retryable: body.retryable !== false && response.status !== 410,
            message: body.message || "تلاش دوباره ناموفق بود.",
          },
        };
      });
      scheduleDismiss(sessionId, 12000, true);
    } catch (error) {
      setUploads((current) => {
        const existing = current[sessionId];
        if (!existing) return current;
        return {
          ...current,
          [sessionId]: {
            ...existing,
            phase: "failed",
            retryable: true,
            message: error instanceof Error ? error.message : "تلاش دوباره ناموفق بود.",
          },
        };
      });
      scheduleDismiss(sessionId, 12000, true);
    }
  }, [clearDismissTimer, scheduleDismiss]);

  const rows = Object.values(uploads);
  if (!rows.length) return null;
  return (
    <div dir="rtl" className="fixed bottom-4 left-4 z-[10000] w-[min(24rem,calc(100vw-2rem))] space-y-2">
      {rows.map((upload) => {
        const transferActive = isTransferPhase(upload.phase);
        const postTransfer = isPostTransferPhase(upload.phase);
        return (
          <div key={upload.sessionId} className="rounded-2xl bg-white p-4 text-right shadow-2xl ring-1 ring-slate-200">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-black text-slate-900">{upload.fileName}</p>
                <p className="mt-1 text-[11px] font-bold text-slate-500">
                  {phaseLabel(upload.phase)}
                  {upload.phase === "uploading" && speed(upload.bytesPerSecond) ? ` · ${speed(upload.bytesPerSecond)}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {upload.retryable ? (
                  <button type="button" onClick={() => void retry(upload.sessionId)} className="inline-flex items-center gap-1 rounded-lg bg-violet-50 px-2 py-1 text-[10px] font-black text-violet-700">
                    <RefreshCw className="h-3 w-3" /> تلاش دوباره
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => dismiss(upload)}
                  aria-label={transferActive ? "لغو و بستن آپلود" : "بستن پیام آپلود"}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            {upload.phase === "uploading" ? (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-violet-600 transition-[width]" style={{ width: `${Math.max(0, Math.min(100, upload.percentage))}%` }} />
              </div>
            ) : upload.phase === "reserved" ? (
              <div className="mt-3 flex items-center gap-2 text-[10px] font-bold text-violet-600">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> در حال آماده‌سازی آپلود…
              </div>
            ) : postTransfer ? (
              <p className="mt-2 text-[10px] font-bold text-slate-400">آپلود انجام شد؛ آماده‌سازی فایل در پس‌زمینه ادامه دارد.</p>
            ) : null}
            {upload.message ? <p className="mt-2 text-[10px] font-bold text-rose-600">{upload.message}</p> : null}
          </div>
        );
      })}
    </div>
  );
}
