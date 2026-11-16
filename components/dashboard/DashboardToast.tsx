"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, PencilLine, Trash2, X, XCircle, type LucideIcon } from "lucide-react";
import { useHasMounted } from "@/lib/hooks/useHasMounted";
function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

const DASHBOARD_TOAST_EVENT = "ravaj:dashboard-toast";

function toastNow() {
  return performance.now();
}

type DashboardToastType = "success" | "error" | "info" | "warning" | "delete" | "edit" | "create";

export type DashboardToastInput = {
  type?: DashboardToastType;
  title: string;
  description?: string;
  duration?: number;
  actionLabel?: string;
  actionHref?: string;
};

type DashboardToastItem = {
  id: string;
  type: DashboardToastType;
  title: string;
  description?: string;
  duration: number;
  actionLabel?: string;
  actionHref?: string;
};

const TOAST_TONE: Record<DashboardToastType, { icon: LucideIcon; badge: string; border: string; glow: string; progress: string }> = {
  success: {
    icon: CheckCircle2,
    badge: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    border: "border-emerald-100",
    glow: "shadow-[0_24px_70px_rgba(16,185,129,0.14)]",
    progress: "bg-emerald-500",
  },
  create: {
    icon: CheckCircle2,
    badge: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    border: "border-emerald-100",
    glow: "shadow-[0_24px_70px_rgba(16,185,129,0.14)]",
    progress: "bg-emerald-500",
  },
  delete: {
    icon: Trash2,
    badge: "bg-rose-50 text-rose-600 ring-rose-100",
    border: "border-rose-100",
    glow: "shadow-[0_24px_70px_rgba(244,63,94,0.14)]",
    progress: "bg-rose-500",
  },
  edit: {
    icon: PencilLine,
    badge: "bg-orange-50 text-orange-600 ring-orange-100",
    border: "border-orange-100",
    glow: "shadow-[0_24px_70px_rgba(249,115,22,0.14)]",
    progress: "bg-orange-500",
  },
  error: {
    icon: XCircle,
    badge: "bg-rose-50 text-rose-600 ring-rose-100",
    border: "border-rose-100",
    glow: "shadow-[0_24px_70px_rgba(244,63,94,0.14)]",
    progress: "bg-rose-500",
  },
  warning: {
    icon: AlertTriangle,
    badge: "bg-amber-50 text-amber-600 ring-amber-100",
    border: "border-amber-100",
    glow: "shadow-[0_24px_70px_rgba(245,158,11,0.14)]",
    progress: "bg-amber-500",
  },
  info: {
    icon: Info,
    badge: "bg-violet-50 text-violet-600 ring-violet-100",
    border: "border-violet-100",
    glow: "shadow-[0_24px_70px_rgba(124,58,237,0.14)]",
    progress: "bg-violet-500",
  },
};

const DELETE_SUCCESS_KEYWORDS = ["حذف شد", "پاک شد", "برداشته شد", "remove شد", "deleted"];
const EDIT_SUCCESS_KEYWORDS = ["ویرایش شد", "ویرایش", "تغییرات", "آپدیت", "به‌روزرسانی", "بروزرسانی", "updated"];
const CREATE_SUCCESS_KEYWORDS = ["ثبت شد", "ایجاد شد", "ساخته شد", "ذخیره شد", "created", "saved"];

function resolveToastType(inputType: DashboardToastType | undefined, title: string): DashboardToastType {
  if (inputType && inputType !== "success" && inputType !== "info" && inputType !== "create") return inputType;

  const normalizedTitle = title.trim().toLowerCase();
  if (DELETE_SUCCESS_KEYWORDS.some((keyword) => normalizedTitle.includes(keyword.toLowerCase()))) return "delete";
  if (EDIT_SUCCESS_KEYWORDS.some((keyword) => normalizedTitle.includes(keyword.toLowerCase()))) return "edit";
  if (inputType === "success" || CREATE_SUCCESS_KEYWORDS.some((keyword) => normalizedTitle.includes(keyword.toLowerCase()))) return "create";

  return inputType ?? "info";
}

export function showDashboardToast(input: DashboardToastInput) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<DashboardToastInput>(DASHBOARD_TOAST_EVENT, { detail: input }));
}

export function DashboardToastHost() {
  const mounted = useHasMounted();
  const [toasts, setToasts] = useState<DashboardToastItem[]>([]);
  const timersRef = useRef(new Map<string, { timeout: number; remaining: number; startedAt: number }>());
  const pausedRef = useRef(new Map<string, Set<"hover" | "focus">>());

  const dismiss = (id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) window.clearTimeout(timer.timeout);
    timersRef.current.delete(id);
    pausedRef.current.delete(id);
    setToasts((current) => current.filter((item) => item.id !== id));
  };

  const pause = (id: string, source: "hover" | "focus") => {
    const reasons = pausedRef.current.get(id) ?? new Set<"hover" | "focus">();
    if (reasons.has(source)) return;
    const alreadyPaused = reasons.size > 0;
    reasons.add(source);
    pausedRef.current.set(id, reasons);
    if (alreadyPaused) return;
    const timer = timersRef.current.get(id);
    if (!timer) return;
    timer.remaining = Math.max(0, timer.remaining - (toastNow() - timer.startedAt));
    window.clearTimeout(timer.timeout);
    timersRef.current.set(id, timer);
  };

  const resume = (id: string, source: "hover" | "focus") => {
    const reasons = pausedRef.current.get(id);
    if (!reasons?.has(source)) return;
    reasons.delete(source);
    if (reasons.size > 0) return;
    pausedRef.current.delete(id);
    const timer = timersRef.current.get(id);
    if (!timer) return;
    if (timer.remaining <= 0) {
      dismiss(id);
      return;
    }
    timer.startedAt = toastNow();
    timer.timeout = window.setTimeout(() => dismiss(id), timer.remaining);
    timersRef.current.set(id, timer);
  };

  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<DashboardToastInput>).detail;
      if (!detail?.title?.trim()) return;
      const type = resolveToastType(detail.type, detail.title);
      const title = detail.title.trim();
      const description = detail.description?.trim() || undefined;
      const toast: DashboardToastItem = {
        id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        title, description, type,
        duration: detail.duration ?? (type === "error" || type === "warning" ? 6500 : 4800),
        actionLabel: detail.actionLabel?.trim() || undefined,
        actionHref: typeof detail.actionHref === "string" && detail.actionHref.startsWith("/") && !detail.actionHref.startsWith("//") && !detail.actionHref.startsWith("/\\")
          ? detail.actionHref
          : undefined,
      };
      setToasts((current) => {
        if (current.some((item) => item.title === title && item.description === description && item.type === type)) return current;
        return [toast, ...current].slice(0, 3);
      });
    };
    window.addEventListener(DASHBOARD_TOAST_EVENT, onToast);
    return () => window.removeEventListener(DASHBOARD_TOAST_EVENT, onToast);
  }, []);

  useEffect(() => {
    const ids = new Set(toasts.map((toast) => toast.id));
    for (const [id, timer] of timersRef.current) {
      if (!ids.has(id)) {
        window.clearTimeout(timer.timeout);
        timersRef.current.delete(id);
        pausedRef.current.delete(id);
      }
    }
    for (const toast of toasts) {
      if (toast.duration <= 0 || timersRef.current.has(toast.id)) continue;
      const timeout = window.setTimeout(() => dismiss(toast.id), toast.duration);
      timersRef.current.set(toast.id, { timeout, remaining: toast.duration, startedAt: toastNow() });
      if (pausedRef.current.has(toast.id)) window.clearTimeout(timeout);
    }
  }, [toasts]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer.timeout));
      timers.clear();
      pausedRef.current.clear();
    };
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div dir="rtl" className="pointer-events-none fixed inset-x-3 top-[max(1rem,env(safe-area-inset-top))] z-[2147483600] flex flex-col items-center gap-2 sm:top-5">
      {toasts.map((toast) => {
        const tone = TOAST_TONE[toast.type];
        const ToastIcon = tone.icon;
        const compact = !toast.description && !toast.actionHref && toast.type !== "error" && toast.type !== "warning";
        return (
          <article
            key={toast.id}
            role={toast.type === "error" ? "alert" : "status"}
            aria-atomic="true"
            onMouseEnter={() => pause(toast.id, "hover")}
            onMouseLeave={() => resume(toast.id, "hover")}
            onFocusCapture={() => pause(toast.id, "focus")}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) resume(toast.id, "focus");
            }}
            className={cn(
              "pointer-events-auto relative overflow-hidden rounded-2xl border bg-white/95 text-right backdrop-blur-xl motion-safe:animate-in motion-safe:slide-in-from-top-3 motion-safe:fade-in",
              compact
                ? "w-fit max-w-[calc(100vw-1.5rem)] px-3 py-2 shadow-[0_10px_30px_rgba(15,23,42,0.10)] sm:max-w-[360px]"
                : "w-full max-w-[420px] p-3.5 shadow-lg sm:p-4",
              tone.border, !compact && tone.glow,
            )}
          >
            <div className={cn("flex items-center", compact ? "gap-2" : "min-h-12 gap-3")}>
              <span className={cn("grid shrink-0 place-items-center ring-1", compact ? "h-8 w-8 rounded-xl" : "h-10 w-10 rounded-2xl", tone.badge)}>
                <ToastIcon className={compact ? "h-4 w-4" : "h-5 w-5"} />
              </span>
              <div className={cn("flex min-w-0 flex-col justify-center text-right", compact ? "flex-none" : "flex-1", compact ? "min-h-8" : "min-h-10")}>
                <p className="break-words text-sm font-black leading-6 text-slate-950">{toast.title}</p>
                {toast.description ? <p className="mt-0.5 break-words text-xs font-bold leading-6 text-slate-500">{toast.description}</p> : null}
                {toast.actionHref && toast.actionLabel ? (
                  <a href={toast.actionHref} className="mt-2 inline-flex min-h-9 items-center rounded-xl bg-violet-50 px-3 text-xs font-black text-violet-700 no-underline hover:bg-violet-100 focus-visible:outline-2 focus-visible:outline-violet-600">
                    {toast.actionLabel}
                  </a>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className={cn("grid shrink-0 cursor-pointer place-items-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-violet-500", compact ? "h-8 w-8" : "h-10 w-10")}
                aria-label="بستن پیام"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {toast.duration > 0 && !compact ? (
              <span
                aria-hidden="true"
                className={cn("absolute inset-x-0 bottom-0 h-0.5 origin-right motion-safe:animate-[dashboardToastProgress_var(--toast-duration)_linear_forwards] motion-reduce:hidden", tone.progress)}
                style={{ "--toast-duration": `${toast.duration}ms` } as CSSProperties}
              />
            ) : null}
          </article>
        );
      })}
      <style jsx global>{`
        @keyframes dashboardToastProgress {
          from { transform: scaleX(1); }
          to { transform: scaleX(0); }
        }
        [role="status"]:hover > [aria-hidden="true"],
        [role="alert"]:hover > [aria-hidden="true"],
        [role="status"]:focus-within > [aria-hidden="true"],
        [role="alert"]:focus-within > [aria-hidden="true"] {
          animation-play-state: paused;
        }
      `}</style>
    </div>,
    document.body,
  );
}
