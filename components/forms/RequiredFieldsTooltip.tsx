"use client";

import { useId, type ReactNode } from "react";

type RequiredFieldsTooltipProps = {
  missingFields: string[];
  children: ReactNode;
  disabled?: boolean;
  className?: string;
};

export function RequiredFieldsTooltip({
  missingFields,
  children,
  disabled = false,
  className = "",
}: RequiredFieldsTooltipProps) {
  const tooltipId = useId();
  const items = Array.from(new Set(missingFields.map((item) => item.trim()).filter(Boolean)));
  const visibleItems = items.slice(0, 4);

  return (
    <span
      className={`group relative inline-flex min-w-0 ${className}`}
      tabIndex={disabled && items.length ? 0 : undefined}
      aria-describedby={items.length ? tooltipId : undefined}
    >
      {children}
      {items.length ? (
        <span
          id={tooltipId}
          role="tooltip"
          className="pointer-events-none invisible absolute bottom-full right-0 z-[100] mb-2 w-72 max-w-[calc(100vw-2rem)] translate-y-1 rounded-2xl border border-amber-200 bg-slate-950 px-4 py-3 text-right text-xs font-bold leading-6 text-white opacity-0 shadow-[0_16px_42px_rgba(15,23,42,0.22)] transition-all duration-150 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
          <span className="block text-amber-200">برای ادامه، این موارد را تکمیل کن:</span>
          <ul className="mt-1 space-y-1">
            {visibleItems.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-amber-300" />
                <span>{item}</span>
              </li>
            ))}
            {items.length > visibleItems.length ? (
              <li className="pt-1 text-amber-200">
                و {(items.length - visibleItems.length).toLocaleString("fa-IR")} مورد دیگر…
              </li>
            ) : null}
          </ul>
        </span>
      ) : null}
    </span>
  );
}
