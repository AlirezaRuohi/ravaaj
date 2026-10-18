"use client";

import { createPortal } from "react-dom";
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { CheckCircle2, ChevronDown } from "lucide-react";

export type RawagSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export function RawagSelect({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  options: readonly RawagSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(0);
  const [position, setPosition] = useState<{ left: number; top: number; width: number; maxHeight: number } | null>(null);

  const enabled = options.map((option, index) => option.disabled ? -1 : index).filter((index) => index >= 0);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = selectedIndex < 0 ? null : options[selectedIndex];

  function measure() {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const box = trigger.getBoundingClientRect();
    const margin = 10;
    const below = window.innerHeight - box.bottom - margin;
    const above = box.top - margin;
    const flip = below < 200 && above > below;
    const available = flip ? above : below;
    const maxHeight = Math.max(72, Math.min(260, available - 8));
    const width = Math.max(1, Math.min(box.width, window.innerWidth - margin * 2));
    const left = Math.min(Math.max(margin, box.left), window.innerWidth - width - margin);
    const top = flip ? Math.max(margin, box.top - maxHeight - 8)
      : Math.min(window.innerHeight - maxHeight - margin, box.bottom + 8);
    setPosition({ left, top: Math.max(margin, top), width, maxHeight });
  }

  function close(restoreFocus = false) {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }

  function start(direction: "first" | "last" | "selected" = "selected") {
    if (disabled || enabled.length === 0) return;
    const next = direction === "first" ? enabled[0] : direction === "last"
      ? enabled[enabled.length - 1]
      : enabled.includes(selectedIndex) ? selectedIndex : enabled[0];
    setFocused(next);
    measure();
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const event = (pointer: PointerEvent) => {
      const node = pointer.target as Node;
      if (!rootRef.current?.contains(node) && !popupRef.current?.contains(node)) setOpen(false);
    };
    const key = (keyboard: KeyboardEvent) => {
      if (keyboard.key !== "Escape") return;
      keyboard.preventDefault();
      close(true);
    };
    const reposition = () => {
      const trigger = triggerRef.current;
      if (!trigger || !trigger.isConnected) { setOpen(false); return; }
      const box = trigger.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) { setOpen(false); return; }
      measure();
    };
    document.addEventListener("pointerdown", event);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("pointerdown", event);
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      optionRefs.current[focused]?.focus({ preventScroll: true });
      optionRefs.current[focused]?.scrollIntoView({ block: "nearest" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, focused]);

  function choose(index: number) {
    if (options[index]?.disabled) return;
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    close(true);
  }

  function optionKey(event: ReactKeyboardEvent<HTMLButtonElement>, index: number) {
    const availableIndex = enabled.indexOf(index);
    let next: number | null = null;
    switch (event.key) {
      case "ArrowDown": next = enabled[(availableIndex + 1) % enabled.length]; break;
      case "ArrowUp": next = enabled[(availableIndex + enabled.length - 1) % enabled.length]; break;
      case "Home": next = enabled[0]; break;
      case "End": next = enabled[enabled.length - 1]; break;
      case "Enter":
      case " ": event.preventDefault(); choose(index); return;
      default: return;
    }
    event.preventDefault();
    if (next !== null && next !== undefined) setFocused(next);
  }

  return (
    <div ref={rootRef} className="relative min-w-0 text-right" dir="rtl">
      <span id={id + "-label"} className="mb-2 block text-xs font-black text-slate-600">{label}</span>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || enabled.length === 0}
        aria-labelledby={id + "-label"}
        aria-controls={id + "-list"}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => open ? close() : start()}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            start(event.key === "ArrowUp" ? "last" : "first");
          }
        }}
        className="flex min-h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-violet-100 bg-white px-3 text-right text-sm font-bold text-slate-800 shadow-[0_10px_28px_rgba(76,29,149,0.035)] transition-[border-color,box-shadow,transform] duration-200 hover:border-violet-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-50 motion-reduce:transition-none"
      >
        <span className="min-w-0 truncate">{selected?.label ?? "انتخاب کن"}</span>
        <ChevronDown aria-hidden="true" className={`size-4 shrink-0 text-violet-600 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>
      {open && position && createPortal(
        <div
          ref={popupRef}
          id={id + "-list"}
          role="listbox"
          aria-labelledby={id + "-label"}
          className="ravaj-connection-scroll fixed z-[150] flex flex-col gap-2 overflow-y-auto overscroll-contain rounded-[20px] border border-violet-100 bg-white p-2.5 shadow-[0_22px_60px_rgba(76,29,149,0.18)]"
          style={position}
          dir="rtl"
        >
          {options.map((option, index) => {
            const active = value === option.value;
            return (
              <button
                key={option.value}
                ref={(node) => { optionRefs.current[index] = node; }}
                type="button"
                role="option"
                aria-selected={active}
                disabled={option.disabled}
                tabIndex={focused === index ? 0 : -1}
                onKeyDown={(event) => optionKey(event, index)}
                onClick={() => choose(index)}
                className={`flex min-h-11 w-full shrink-0 cursor-pointer items-center justify-between gap-2 rounded-[13px] border px-3 py-2 text-right text-sm font-bold transition-[background-color,border-color,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none ${active ? "border-violet-200 bg-violet-100 text-violet-800" : "border-transparent text-slate-700 hover:border-violet-100 hover:bg-violet-50 hover:text-violet-800"}`}
              >
                <span className="min-w-0 truncate">{option.label}</span>
                {active ? <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" /> : null}
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </div>
  );
}
