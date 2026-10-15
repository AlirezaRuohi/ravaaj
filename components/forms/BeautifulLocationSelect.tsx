"use client";

import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, ChevronDown, Search, type LucideIcon } from "lucide-react";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function normalizeLocationSearch(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک");
}

export function BeautifulLocationSelect({
  label,
  value,
  onChange,
  options,
  placeholder,
  icon: Icon,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  placeholder: string;
  icon: LucideIcon;
  disabled?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [popoverPosition, setPopoverPosition] = useState<{
    left: number;
    top: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const filteredOptions = useMemo(() => {
    const normalizedQuery = normalizeLocationSearch(query);
    if (!normalizedQuery) return [...options];
    return options.filter((option) =>
      normalizeLocationSearch(option).includes(normalizedQuery),
    );
  }, [options, query]);

  function readPopoverPosition() {
    const trigger = triggerRef.current;
    if (!trigger) return null;

    const rect = trigger.getBoundingClientRect();
    const viewportPadding = 10;
    const desiredHeight = 286;
    const availableBelow = window.innerHeight - rect.bottom - viewportPadding;
    const availableAbove = rect.top - viewportPadding;
    const openAbove = availableBelow < 210 && availableAbove > availableBelow;
    const availableHeight = openAbove ? availableAbove : availableBelow;
    const maxHeight = Math.max(176, Math.min(desiredHeight, availableHeight - 8));
    const width = Math.min(rect.width, window.innerWidth - viewportPadding * 2);
    const left = Math.min(
      Math.max(viewportPadding, rect.left),
      window.innerWidth - width - viewportPadding,
    );
    const top = openAbove
      ? Math.max(viewportPadding, rect.top - maxHeight - 8)
      : Math.min(window.innerHeight - maxHeight - viewportPadding, rect.bottom + 8);

    return { left, top, width, maxHeight };
  }

  function closePopover() {
    setOpen(false);
    setQuery("");
    setPopoverPosition(null);
  }

  function togglePopover() {
    if (disabled) return;
    if (open) {
      closePopover();
      return;
    }
    setPopoverPosition(readPopoverPosition());
    setQuery("");
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return undefined;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      closePopover();
      triggerRef.current?.focus();
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !popoverRef.current?.contains(target)) {
        closePopover();
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const frameId = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const syncPosition = () => {
      const nextPosition = readPopoverPosition();
      if (nextPosition) setPopoverPosition(nextPosition);
    };
    window.addEventListener("resize", syncPosition);
    window.addEventListener("scroll", syncPosition, true);
    return () => {
      window.removeEventListener("resize", syncPosition);
      window.removeEventListener("scroll", syncPosition, true);
    };
  }, [open]);

  const displayValue = value || placeholder;
  const popover = open && popoverPosition
    ? createPortal(
        <div
          ref={popoverRef}
          role="listbox"
          aria-label={`انتخاب ${label}`}
          className="fixed z-[120] flex overflow-hidden rounded-[20px] border border-violet-100 bg-white shadow-[0_22px_60px_rgba(15,23,42,0.18)]"
          style={{
            left: popoverPosition.left,
            top: popoverPosition.top,
            width: popoverPosition.width,
            maxHeight: popoverPosition.maxHeight,
          }}
        >
          <div className="flex min-h-0 w-full flex-col p-2.5">
            <label className="flex h-10 shrink-0 items-center gap-2 rounded-[14px] border border-slate-200 bg-slate-50 px-3 transition focus-within:border-violet-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-violet-100">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    const list = popoverRef.current?.querySelectorAll<HTMLButtonElement>('button[role="option"]');
                    const target = event.key === "ArrowDown" ? 0 : (list?.length ?? 1) - 1;
                    list?.[target]?.focus();
                  }
                }}
                ref={searchInputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`جست‌وجوی ${label}`}
                className="h-full min-w-0 flex-1 bg-transparent text-sm font-bold text-slate-700 outline-none placeholder:text-slate-400"
              />
            </label>

            <div className="ravaj-connection-scroll mt-2 grid min-h-0 flex-1 gap-1.5 overflow-y-auto overscroll-contain pr-0.5">
              {filteredOptions.length ? (
                filteredOptions.map((option) => {
                  const selected = option === value;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onKeyDown={(event) => {
                        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
                        event.preventDefault();
                        const siblings = popoverRef.current?.querySelectorAll<HTMLButtonElement>('button[role="option"]');
                        if (!siblings?.length) return;
                        const active = Array.from(siblings).indexOf(event.currentTarget);
                        const next = event.key === "Home" ? 0 : event.key === "End" ? siblings.length - 1
                          : (active + (event.key === "ArrowDown" ? 1 : -1) + siblings.length) % siblings.length;
                        siblings[next]?.focus();
                      }}
                      onClick={() => {
                        onChange(option);
                        closePopover();
                        triggerRef.current?.focus();
                      }}
                      className={cn(
                        "flex min-h-10 w-full items-center justify-between gap-3 rounded-[13px] px-3 py-2 text-right text-sm font-bold transition",
                        selected ? "bg-violet-50 text-violet-700" : "text-slate-700 hover:bg-slate-50",
                      )}
                    >
                      <span className="truncate">{option}</span>
                      {selected ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : null}
                    </button>
                  );
                })
              ) : (
                <div className="rounded-[13px] bg-slate-50 px-3 py-4 text-center text-sm font-bold text-slate-400">
                  موردی پیدا نشد
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <div ref={rootRef} className="relative block text-right">
      <span className="mb-2 block text-xs font-black text-slate-600">{label}</span>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={togglePopover}
        className={cn(
          "relative flex h-[54px] w-full items-center gap-3 rounded-[22px] border bg-white px-4 text-right shadow-[0_10px_28px_rgba(76,29,149,0.035)] transition focus-visible:outline-none focus-visible:ring-4",
          disabled
            ? "cursor-not-allowed border-slate-100 bg-slate-50/80 text-slate-300"
            : "border-violet-100 hover:border-violet-200 focus-visible:border-violet-300 focus-visible:ring-violet-100",
          open && !disabled && "border-violet-300 ring-4 ring-violet-100",
        )}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <Icon className={cn("h-5 w-5 shrink-0", disabled ? "text-slate-300" : "text-violet-600")} />
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-sm font-extrabold",
            value ? "text-slate-700" : "text-slate-400",
            disabled && "text-slate-300",
          )}
        >
          {displayValue}
        </span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition motion-reduce:transition-none", open && "rotate-180")} />
      </button>
      {popover}
    </div>
  );
}
