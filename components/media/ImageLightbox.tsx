"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { ResilientImage } from "@/components/media/ResilientImage";

type LightboxImage = { src: string; alt: string; title?: string };

export function ImageLightbox({
  images,
  activeIndex,
  onSelect,
  onClose,
}: {
  images: LightboxImage[];
  activeIndex: number | null;
  onSelect: (index: number) => void;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const isOpen = activeIndex !== null && Boolean(images[activeIndex]?.src);
  const count = images.length;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft" && count > 1 && activeIndex !== null) onSelect((activeIndex + 1) % count);
      if (event.key === "ArrowRight" && count > 1 && activeIndex !== null) onSelect((activeIndex - 1 + count) % count);
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [activeIndex, count, isOpen, onClose, onSelect]);

  if (!mounted || !isOpen || activeIndex === null) return null;
  const image = images[activeIndex];
  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/95 px-3 py-12 backdrop-blur-lg sm:px-16"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div role="dialog" aria-modal="true" aria-label="بزرگنمایی تصویر" dir="rtl" className="relative flex h-full w-full max-w-[1500px] flex-col items-center justify-center gap-4">
        <div className="absolute right-0 top-[-34px] inline-flex items-center gap-2 text-xs font-bold text-white/80 sm:top-[-26px]">
          <ZoomIn className="h-4 w-4 text-violet-300" aria-hidden="true" />
          {image.title || image.alt}
          {count > 1 ? <span className="rounded-full bg-white/15 px-2 py-1">{(activeIndex + 1).toLocaleString("fa-IR")} از {count.toLocaleString("fa-IR")}</span> : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="absolute left-0 top-[-38px] z-20 grid h-10 w-10 place-items-center rounded-xl border border-white/20 bg-white/15 text-white transition hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 sm:top-[-31px]"
          aria-label="بستن تصویر"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden rounded-2xl bg-white/5">
          <ResilientImage
            key={image.src}
            src={image.src}
            alt={image.alt}
            className="max-h-full max-w-full object-contain"
            fallback={<div className="grid h-full w-full place-items-center text-sm font-bold text-white/70">نمایش تصویر ممکن نیست</div>}
          />
          {count > 1 ? (
            <>
              <button type="button" onClick={() => onSelect((activeIndex - 1 + count) % count)} aria-label="تصویر قبلی" className="absolute right-2 top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl bg-white/90 text-violet-700 shadow-lg transition hover:bg-white sm:right-4"><ChevronRight className="h-5 w-5" /></button>
              <button type="button" onClick={() => onSelect((activeIndex + 1) % count)} aria-label="تصویر بعدی" className="absolute left-2 top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl bg-white/90 text-violet-700 shadow-lg transition hover:bg-white sm:left-4"><ChevronLeft className="h-5 w-5" /></button>
            </>
          ) : null}
        </div>
        <p className="text-center text-xs font-semibold text-white/60">برای بستن از Escape استفاده کن</p>
      </div>
    </div>,
    document.body,
  );
}
