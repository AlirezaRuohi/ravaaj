"use client";
import { useEffect, useRef } from "react";

export function useServiceRequestDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (exitTimer.current !== null) clearTimeout(exitTimer.current);
  }, []);

  function openDialog() {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.removeAttribute("data-closing");
    dialog.showModal();
  }

  function closeDialog() {
    const dialog = dialogRef.current;
    if (!dialog?.open || dialog.hasAttribute("data-closing")) return;
    dialog.setAttribute("data-closing", "true");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (exitTimer.current !== null) clearTimeout(exitTimer.current);
    exitTimer.current = setTimeout(() => {
      if (dialog.open) dialog.close();
      dialog.removeAttribute("data-closing");
      exitTimer.current = null;
    }, reducedMotion ? 0 : 235);
  }

  return { dialogRef, openDialog, closeDialog };
}
