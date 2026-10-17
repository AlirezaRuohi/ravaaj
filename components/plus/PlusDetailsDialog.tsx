"use client";

import { useEffect, useRef } from "react";
import { X, Check } from "lucide-react";
import { ModalPortal } from "@/components/dashboard/ModalPortal";

type Props = {
  title: string;
  description: string;
  lines: readonly string[];
  onClose: () => void;
};

export function PlusDetailsDialog({ title, description, lines, onClose }: Props) {
  const dialogRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusOnOpen = window.requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLButtonElement>("button")?.focus());

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      const dialog = dialogRef.current;
      if (event.key !== "Tab" || !dialog) return;
      const elements = Array.from(dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter(element => element.getClientRects().length > 0);
      if (!elements.length) { event.preventDefault(); dialog.focus(); return; }
      const first = elements[0], last = elements[elements.length - 1];
      if (!dialog.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); return; }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusOnOpen);
      document.removeEventListener("keydown", onKeyDown);
      returnFocus?.focus();
    };
  }, []);

  return (
    <ModalPortal onClose={() => onCloseRef.current()} className="p-3 sm:p-5">
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="plus-details-title"
        tabIndex={-1} onClick={event => event.stopPropagation()}
        className="ravaj-animate-dropdown-in flex max-h-[min(86dvh,720px)] w-full max-w-lg flex-col overflow-hidden rounded-[24px] border border-violet-100 bg-white text-right shadow-[0_30px_90px_rgba(40,15,100,0.2)] focus:outline-none motion-reduce:animate-none">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-violet-100 p-4 sm:p-5">
          <h2 id="plus-details-title" className="min-w-0 text-lg font-black text-slate-950">{title}</h2>
          <button type="button" autoFocus onClick={() => onCloseRef.current()} aria-label="بستن جزئیات"
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl bg-violet-50 text-violet-700 transition-colors hover:bg-violet-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"><X size={19} /></button>
        </div>
        <div className="ravaj-connection-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
          <p className="text-sm font-semibold leading-8 text-slate-600">{description}</p>
          <ul className="mt-4 space-y-2 border-t border-violet-100 pt-4">
            {lines.map((line, index) => (
              <li key={index} className="flex items-start gap-2 text-xs font-bold leading-7 text-slate-700">
                <Check size={15} className="mt-1 shrink-0 text-violet-600" aria-hidden="true" /><span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="shrink-0 border-t border-violet-100 bg-white p-3 sm:p-4">
          <button type="button" onClick={() => onCloseRef.current()}
            className="min-h-11 w-full cursor-pointer rounded-xl bg-violet-700 px-4 text-xs font-black text-white transition-colors hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600">متوجه شدم</button>
        </div>
      </section>
    </ModalPortal>
  );
}
