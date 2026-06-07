"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export function SidebarFilter({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`relative overflow-visible rounded-[1.1rem] border border-white/80 bg-white/95 p-2.5 sm:rounded-[1.25rem] sm:p-3 shadow-[0_18px_48px_rgba(15,23,42,0.05)] backdrop-blur ${className}`}
    >
      <h3 className="mb-2.5 text-xs font-black sm:mb-3 sm:text-sm text-[#160b2d]">
        {title}
      </h3>
      {children}
    </section>
  );
}

export function AdvancedToggle({
  label,
  active,
  href,
  onNavigate,
}: {
  label: string;
  active: boolean;
  href: string;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      onClick={onNavigate}
      className="mb-1.5 flex min-h-9 cursor-pointer items-center justify-between gap-2.5 rounded-[0.9rem] px-3 py-1.5 text-xs font-black text-slate-600 transition-all duration-300 ease-out hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_6px_6px_12px_rgba(109,40,217,0.08),inset_-6px_-6px_12px_rgba(255,255,255,0.95)] active:scale-[0.98] sm:min-h-10 sm:px-3.5 sm:text-[13px] lg:min-h-[50px] lg:px-4 lg:text-[14.5px]"
    >
      <span>{label}</span>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full p-0.5 transition sm:h-6 sm:w-10 lg:h-7 lg:w-12 ${active ? "bg-violet-700 shadow-[0_8px_18px_rgba(109,40,217,0.18)] lg:shadow-[0_10px_22px_rgba(109,40,217,0.22)]" : "bg-slate-200"}`}
      >
        <span
          className={`h-4 w-4 rounded-full bg-white shadow-md transition-transform duration-200 sm:h-5 sm:w-5 lg:h-6 lg:w-6 ${active ? "translate-x-[-16px] sm:translate-x-[-18px] lg:translate-x-[-20px]" : ""}`}
        />
      </span>
    </Link>
  );
}

export function MiniDropdown({
  id,
  label,
  options,
  open,
  onOpenChange,
  triggerText,
  compact = false,
  floating = false,
  onNavigate,
}: {
  id: string;
  label: string;
  options: { label: string; href: string; active?: boolean }[];
  open: boolean;
  onOpenChange: (id: string | null) => void;
  triggerText?: string;
  compact?: boolean;
  floating?: boolean;
  onNavigate?: () => void;
}) {
  const activeLabel =
    options.find((option) => option.active)?.label ??
    options[0]?.label ??
    "همه";
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const menuId = `${id}-menu`;

  useEffect(() => {
    if (!open) return;

    function handleOutsideClick(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null;
      if (!target || !dropdownRef.current) return;

      if (!dropdownRef.current.contains(target)) {
        onOpenChange(null);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onOpenChange(null);
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick, {
      passive: true,
    });
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, onOpenChange]);

  return (
    <div
      ref={dropdownRef}
      className={`group/dropdown relative min-w-0 ${open ? "z-40" : "z-10"}`}
    >
      <button
        type="button"
        onClick={() => onOpenChange(open ? null : id)}
        aria-expanded={open}
        aria-controls={menuId}
        className={`${compact ? "min-h-[32px] px-2.5 py-1.5 sm:min-h-[34px] sm:px-3" : "min-h-[34px] px-2.5 py-1.5 sm:min-h-[36px]"} flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-[0.8rem] border border-slate-200 bg-white text-[10.5px] sm:rounded-[0.9rem] sm:text-xs lg:min-h-[40px] lg:px-4 lg:text-sm font-black text-slate-600 shadow-[0_6px_16px_rgba(15,23,42,0.035)] transition-all duration-300 ease-out lg:shadow-[0_10px_24px_rgba(15,23,42,0.04)] hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_4px_4px_10px_rgba(109,40,217,0.06),inset_-4px_-4px_10px_rgba(255,255,255,0.95)] lg:hover:shadow-[inset_6px_6px_12px_rgba(109,40,217,0.09),inset_-6px_-6px_12px_rgba(255,255,255,0.95),0_14px_30px_rgba(109,40,217,0.09)] active:scale-[0.98]`}
      >
        <span className="truncate">
          {triggerText ?? `${label}: ${activeLabel}`}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transform-gpu transition-transform duration-300 ease-out ${open ? "rotate-180 text-violet-700" : "group-hover/dropdown:-rotate-12 group-hover/dropdown:scale-110"}`}
        />
      </button>

      {open ? (
        <div
          id={menuId}
          className={`${
            floating
              ? "absolute inset-x-0 top-full z-50 mt-1.5 max-h-[220px] overflow-y-auto shadow-[0_20px_48px_rgba(55,27,92,0.14)]"
              : "relative z-50 mt-1.5 max-h-[210px] overflow-y-auto shadow-[0_8px_22px_rgba(55,27,92,0.06)] lg:absolute lg:inset-x-0 lg:top-full lg:max-h-none lg:overflow-visible lg:shadow-[0_20px_48px_rgba(55,27,92,0.14)]"
          } min-w-full space-y-0.5 rounded-[0.9rem] border border-violet-100 bg-white p-1.5 ring-1 ring-white/80`}
        >
          {options.map((option) => (
            <Link
              key={option.label}
              href={option.href}
              scroll={false}
              onClick={() => {
                onNavigate?.();
                onOpenChange(null);
              }}
              className={`block min-h-[28px] cursor-pointer rounded-[0.72rem] px-2.5 py-1 text-center text-[10.5px] sm:min-h-[30px] sm:rounded-[0.8rem] sm:text-[11.5px] lg:min-h-[32px] lg:text-xs font-black leading-5 transition-all duration-200 ${
                option.active
                  ? "bg-violet-50 text-violet-700 shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)]"
                  : "text-slate-500 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)]"
              }`}
            >
              {option.label}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}