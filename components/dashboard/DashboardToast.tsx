"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, PencilLine, Trash2, X, XCircle, type LucideIcon } from "lucide-react";
function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

const DASHBOARD_TOAST_EVENT = "ravaj:dashboard-toast";

type DashboardToastType = "success" | "error" | "info" | "warning" | "delete" | "edit" | "create";

export type DashboardToastInput = {
  type?: DashboardToastType;
  title: string;
  description?: string;
  duration?: number;
};

type DashboardToastItem = Required<Omit<DashboardToastInput, "description">> & {
  id: string;
  description?: string;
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
  const [mounted, setMounted] = useState(false);
  const [toasts, setToasts] = useState<DashboardToastItem[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleToast = (event: Event) => {
      const detail = (event as CustomEvent<DashboardToastInput>).detail;
      if (!detail?.title?.trim()) return;
      const toast: DashboardToastItem = {
        id: `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        type: resolveToastType(detail.type, detail.title),
        title: detail.title.trim(),
        description: detail.description?.trim() || undefined,
        duration: detail.duration ?? 3200,
      };
      setToasts((current) => [toast, ...current].slice(0, 4));
    };
    window.addEventListener(DASHBOARD_TOAST_EVENT, handleToast);
    return () => window.removeEventListener(DASHBOARD_TOAST_EVENT, handleToast);
  }, []);

  const timersRef = useRef(new Map<string, number>());

  useEffect(() => {
    const timers = timersRef.current;
    toasts.forEach((toast) => {
      if (timers.has(toast.id)) return;
      const timer = window.setTimeout(() => {
        setToasts((current) => current.filter((item) => item.id !== toast.id));
        timers.delete(toast.id);
      }, toast.duration);
      timers.set(toast.id, timer);
    });
  }, [toasts]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div dir="rtl" className="pointer-events-none fixed inset-x-3 top-4 z-[2147483600] flex flex-col items-center gap-3 sm:top-5">
      {toasts.map((toast) => {
        const tone = TOAST_TONE[toast.type];
        const ToastIcon = tone.icon;
        return (
          <article
            key={toast.id}
            className={cn(
              "pointer-events-auto relative w-full max-w-[420px] overflow-hidden rounded-[1.35rem] border bg-white/95 p-3.5 text-right backdrop-blur-2xl transition duration-300 animate-in slide-in-from-top-3 fade-in sm:p-4",
              tone.border,
              tone.glow,
            )}
          >
            <div className="flex min-h-14 items-center gap-3">
              <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl ring-1", tone.badge)}>
                <ToastIcon className="h-5 w-5" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col items-center justify-center text-center">
                <p className="text-center text-sm font-black leading-6 text-slate-950">{toast.title}</p>
                {toast.description ? <p className="mt-1 text-center text-xs font-bold leading-6 text-slate-500">{toast.description}</p> : null}
              </div>
              <button
                type="button"
                onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}
                className="group grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-300 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="بستن پیام"
              >
                <X className="h-4 w-4 transition-transform duration-300 group-hover:rotate-90" />
              </button>
            </div>
            <span className={cn("absolute inset-x-0 bottom-0 h-1 origin-right animate-[dashboardToastProgress_var(--toast-duration)_linear_forwards]", tone.progress)} style={{ "--toast-duration": `${toast.duration}ms` } as CSSProperties} />
          </article>
        );
      })}
      <style jsx global>{`
        @keyframes dashboardToastProgress {
          from { transform: scaleX(1); }
          to { transform: scaleX(0); }
        }
      `}</style>
    </div>,
    document.body,
  );
}
