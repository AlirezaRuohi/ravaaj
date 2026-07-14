"use client";

import { type ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";
import { useHasMounted } from "@/lib/hooks/useHasMounted";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function ModalPortal({
  onClose,
  className,
  children,
}: {
  onClose?: () => void;
  className?: string;
  children: ReactNode;
}) {
  const mounted = useHasMounted();

  useEffect(() => {
    const html = document.documentElement;
    const previousOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = previousOverflow;
    };
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm",
        className,
      )}
      dir="rtl"
      onClick={onClose}
    >
      {children}
    </div>,
    document.body,
  );
}
