"use client";

import { CheckCircle2, ChevronDown, Trash2, X, type LucideIcon } from "lucide-react";
import { ModalPortal } from "@/components/dashboard/ModalPortal";
import MoneyInput from "@/components/forms/MoneyInput";
import { useEffect, useRef, useState } from "react";

export type Tone = "violet" | "emerald" | "sky" | "orange" | "rose" | "slate";

export const toneClasses: Record<Tone, {
  soft: string;
  text: string;
  border: string;
  icon: string;
  glow: string;
  dot: string;
}> = {
  violet: {
    soft: "bg-violet-50",
    text: "text-violet-700",
    border: "border-violet-100",
    icon: "bg-violet-600 text-white",
    glow: "shadow-violet-100",
    dot: "bg-violet-600",
  },
  emerald: {
    soft: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-100",
    icon: "bg-emerald-500 text-white",
    glow: "shadow-emerald-100",
    dot: "bg-emerald-500",
  },
  sky: {
    soft: "bg-sky-50",
    text: "text-sky-700",
    border: "border-sky-100",
    icon: "bg-sky-500 text-white",
    glow: "shadow-sky-100",
    dot: "bg-sky-500",
  },
  orange: {
    soft: "bg-orange-50",
    text: "text-orange-700",
    border: "border-orange-100",
    icon: "bg-orange-500 text-white",
    glow: "shadow-orange-100",
    dot: "bg-orange-500",
  },
  rose: {
    soft: "bg-rose-50",
    text: "text-rose-700",
    border: "border-rose-100",
    icon: "bg-rose-500 text-white",
    glow: "shadow-rose-100",
    dot: "bg-rose-500",
  },
  slate: {
    soft: "bg-slate-50",
    text: "text-slate-700",
    border: "border-slate-100",
    icon: "bg-slate-700 text-white",
    glow: "shadow-slate-100",
    dot: "bg-slate-400",
  },
};

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export type WorkItem = {
  title: string;
  subtitle: string;
  status: string;
  meta: string;
  icon: LucideIcon;
  tone: Tone;
  action: string;
};

export const PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH = 180;

export const PRODUCT_DESCRIPTION_MAX_LENGTH = 2000;

export type ProductDashboardItem = WorkItem & {
  updatedAt: number;
  requests: number;
  priority: number;
  slug: string;
  name: string;
  tagline: string;
  shortDescription: string;
  category: string;
  stage: string;
  description: string;
  rawStatus: string;
  needsEditNote: string;
  rejectionReason?: string;
  votes: number;
  saves: number;
  reactions: number;
  discussions: number;
  supports: number;
  followers: number;
  cover: string;
  iconImage: string;
  videoUrl: string;
  gallery: ProductGalleryItem[];
  badges: ProductBadgeItem[];
  updates: ProductUpdateItem[];
  relatedProducts: string[];
  website: string;
  demoUrl: string;
  purchaseUrl: string;
  platform: string;
  language: string;
  accessModel: string;
  launchAt: string;
  scheduledAt: string;
  price: string;
  priceNote: string;
  problem: string;
  solution: string;
  competitiveAdvantage: string;
  businessModel: string;
  targetMarkets: string;
  tags: string[];
  contactMethods: string[];
  email: string;
  telegram: string;
  socialNetwork: string;
  socialUrl: string;
  phone: string;
  allowVotes: boolean;
  allowDiscussions: boolean;
  allowSupport: boolean;
  features: string[];
  suitableFor: string[];
  faq: ProductFaqItem[];
  relatedLinks: string;
  notes: string;
  createdAtISO: string;
};

export type ProductGalleryItem = { src: string; alt?: string; title?: string; type?: string };

export type ProductBadgeItem = { title: string; description?: string; imageUrl?: string; link?: string; type?: string };

export type ProductUpdateItem = { id?: string; title: string; type: string; date: string; description: string };

export type ProductFaqItem = { question: string; answer: string };

export function hasExplicitProductBadgeFields(record: Record<string, unknown>): boolean {
  return ["description", "desc", "imageUrl", "image", "src", "url", "link", "href", "type"].some((key) => Object.prototype.hasOwnProperty.call(record, key));
}

export function normalizeProductBadgesForDashboard(value: unknown): ProductBadgeItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): ProductBadgeItem | null => {
      // رشته‌ها و آبجکت‌های فقط-title از تگ‌های قدیمی محصول می‌آیند و نشان واقعی نیستند.
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const record = item as Record<string, unknown>;
      const title = typeof record.title === "string" ? record.title.trim() : typeof record.name === "string" ? record.name.trim() : "";
      if (!title || !hasExplicitProductBadgeFields(record)) return null;
      return {
        title,
        description: typeof record.description === "string" ? record.description.trim() : undefined,
        imageUrl: typeof record.imageUrl === "string" ? record.imageUrl.trim() : undefined,
        link: typeof record.link === "string" ? record.link.trim() : undefined,
        type: typeof record.type === "string" && record.type.trim() ? record.type.trim() : "نشان",
      };
    })
    .filter((item): item is ProductBadgeItem => item !== null);
}

export function normalizeProductUpdatesForDashboard(value: unknown): ProductUpdateItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): ProductUpdateItem | null => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const title = typeof record.title === "string" ? record.title.trim() : "";
      const description = typeof record.description === "string" ? record.description.trim() : typeof record.body === "string" ? record.body.trim() : "";
      if (!title || !description) return null;
      return {
        id: typeof record.id === "string" ? record.id : undefined,
        title,
        type: typeof record.type === "string" && record.type.trim() ? record.type.trim() : "آپدیت",
        date: typeof record.date === "string" && record.date.trim() ? record.date.trim() : "امروز",
        description,
      };
    })
    .filter((item): item is ProductUpdateItem => item !== null);
}

export function normalizeProductFaqForDashboard(value: unknown): ProductFaqItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): ProductFaqItem | null => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const record = item as Record<string, unknown>;
      const question = typeof record.question === "string" ? record.question.trim() : "";
      const answer = typeof record.answer === "string" ? record.answer.trim() : "";
      if (!question || !answer) return null;
      return { question, answer };
    })
    .filter((item): item is ProductFaqItem => item !== null);
}

export function dashboardListFromText(value: string): string[] {
  return value
    .split(/[\n\r،,؛;]/g)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function dashboardStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim())).filter(Boolean);
  if (typeof value === "string") return dashboardListFromText(value);
  return [];
}

export function normalizeProductGallery(value: unknown, fallbackTitle: string): ProductGalleryItem[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const next: ProductGalleryItem[] = [];
  value.forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const record = item as { src?: unknown; url?: unknown; alt?: unknown; title?: unknown; type?: unknown };
    const src = typeof record.src === "string" ? record.src.trim() : typeof record.url === "string" ? record.url.trim() : "";
    if (!src || seen.has(src)) return;
    seen.add(src);
    next.push({
      src,
      alt: typeof record.alt === "string" && record.alt.trim() ? record.alt.trim() : fallbackTitle,
      title: typeof record.title === "string" && record.title.trim() ? record.title.trim() : `تصویر ${index + 1}`,
      type: typeof record.type === "string" && record.type.trim() ? record.type.trim() : "image",
    });
  });
  return next;
}

export function toFa(n: number) {
  return n.toLocaleString("fa-IR");
}

export function ConfirmDeleteModal({ message, title = "حذف از داشبورد", confirmLabel = "حذف", onConfirm, onCancel, busy = false }: { message: string; title?: string; confirmLabel?: string; onConfirm: () => void; onCancel: () => void; busy?: boolean }) {
  return (
    <ModalPortal onClose={onCancel}>
      <div className="dashboard-panel-enter w-full max-w-sm overflow-hidden rounded-[1.8rem] border border-rose-100 bg-white text-right shadow-[0_30px_90px_rgba(76,29,149,0.18)]" onClick={(e) => e.stopPropagation()}>
        <div className="relative bg-gradient-to-l from-rose-50 via-white to-violet-50 p-5">
          <button type="button" onClick={onCancel} disabled={busy} className="group absolute left-4 top-4 grid h-8 w-8 place-items-center rounded-full bg-white/80 text-slate-400 ring-1 ring-slate-100 transition hover:bg-white hover:text-slate-700"><X className="h-4 w-4 transition-transform duration-300 group-hover:rotate-90" /></button>
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-100 text-rose-600 shadow-sm"><Trash2 className="h-5 w-5" /></span>
            <div>
              <h3 className="text-base font-black text-slate-900">{title}</h3>
              <p className="mt-1 text-[11px] font-bold text-rose-500">این عملیات بدون تایید انجام نمی‌شود.</p>
            </div>
          </div>
        </div>
        <div className="p-5 pt-4">
          <p className="text-sm font-bold leading-7 text-slate-500">{message}</p>
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={onConfirm} disabled={busy} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 text-sm font-black text-white shadow-lg shadow-rose-100 transition hover:-translate-y-0.5 hover:bg-rose-700">
              <Trash2 className="h-4 w-4" /> {confirmLabel}
            </button>
            <button type="button" onClick={onCancel} className="inline-flex h-11 items-center justify-center rounded-2xl bg-slate-100 px-5 text-sm font-black text-slate-600 transition hover:bg-slate-200">انصراف</button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

export function DashboardEditInput({ label, value, onChange, placeholder, maxLength, dir = "rtl", money = false }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; maxLength?: number; dir?: "rtl" | "ltr"; money?: boolean }) {
  return (
    <label className="block min-w-0 max-w-full">
      <span className="mb-1.5 block text-xs font-black text-slate-600">{label}</span>
      <div className="relative min-w-0 max-w-full">
        {money ? (
          <MoneyInput value={value} onValueChange={onChange} placeholder={placeholder} onKeyDown={(event) => event.stopPropagation()} className="h-11 w-full min-w-0 max-w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
        ) : (
        <input
          value={value}
          maxLength={maxLength}
          dir={dir}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          className="h-11 w-full min-w-0 max-w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
        />
        )}
        {maxLength ? <span className="pointer-events-none absolute bottom-1.5 left-2 rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-black text-slate-400">{value.length}/{maxLength}</span> : null}
      </div>
    </label>
  );
}

export type DashboardSelectOption = string | { value: string; label: string };

export function DashboardEditSelect({ label, value, onChange, options, placeholder = "انتخاب کن" }: { label: string; value: string; onChange: (value: string) => void; options: DashboardSelectOption[]; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const normalizedOptions = options.map((option) => typeof option === "string" ? { value: option, label: option } : option);
  const selectedLabel = normalizedOptions.find((option) => option.value === value)?.label || placeholder;

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const choose = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative min-w-0 max-w-full">
      <span className="mb-1.5 block text-xs font-black text-slate-600">{label}</span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(e) => e.stopPropagation()}
        className={cn(
          "group flex h-11 w-full min-w-0 max-w-full items-center justify-between gap-3 rounded-2xl border bg-white px-3 text-right text-sm font-bold outline-none transition",
          open ? "border-violet-300 ring-4 ring-violet-100" : "border-slate-200 hover:border-violet-200 hover:bg-violet-50/40",
          value ? "text-slate-800" : "text-slate-400",
        )}
      >
        <span className="min-w-0 flex-1 truncate">{selectedLabel}</span>
        <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-400 transition group-hover:bg-white group-hover:text-violet-600", open && "rotate-180 bg-violet-50 text-violet-700")}>
          <ChevronDown className="h-4 w-4" />
        </span>
      </button>
      {open ? (
        <div className="absolute left-0 right-0 max-w-full top-[calc(100%+8px)] z-[80] overflow-hidden rounded-2xl border border-violet-100 bg-white p-1.5 text-right shadow-[0_24px_70px_rgba(49,32,105,0.18)] ring-1 ring-violet-50" role="listbox">
          <button
            type="button"
            onClick={() => choose("")}
            className={cn("flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-black transition", !value ? "bg-violet-50 text-violet-700" : "text-slate-400 hover:bg-slate-50 hover:text-slate-600")}
            role="option"
            aria-selected={!value}
          >
            <span>{placeholder}</span>
            {!value ? <CheckCircle2 className="h-4 w-4" /> : null}
          </button>
          <div className="max-h-60 overflow-y-auto py-1">
            {normalizedOptions.map((option) => {
              const selected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => choose(option.value)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-black transition",
                    selected ? "bg-violet-600 text-white shadow-sm shadow-violet-100" : "text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                  )}
                  role="option"
                  aria-selected={selected}
                >
                  <span className="truncate">{option.label}</span>
                  {selected ? <CheckCircle2 className="h-4 w-4" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DashboardEditTextArea({ label, value, onChange, placeholder, maxLength, rows = 3, hint }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; maxLength?: number; rows?: number; hint?: string }) {
  return (
    <label className="block min-w-0 max-w-full">
      <span className="mb-1.5 block text-xs font-black text-slate-600">{label}</span>
      {hint ? <span className="mb-1.5 block text-[11px] font-bold leading-5 text-slate-400">{hint}</span> : null}
      <div className="relative min-w-0 max-w-full">
        <textarea
          value={value}
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          className="w-full min-w-0 max-w-full resize-none rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold leading-7 text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
        />
        {maxLength ? <span className="pointer-events-none absolute bottom-2 left-3 rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-black text-slate-400">{value.length}/{maxLength}</span> : null}
      </div>
    </label>
  );
}
