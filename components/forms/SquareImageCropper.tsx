"use client";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

type SquareImageCropperProps = {
  file: File;
  busy?: boolean;
  title?: string;
  hint?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  viewport?: number;
  output?: number;
  outputMimeType?: "image/jpeg" | "image/png" | "image/webp";
  onCancel: () => void;
  onConfirm: (blob: Blob) => void;
};

// کراپر مربعی برای آیکون محصول: تصویر را در اندازه واقعیِ آیکون‌های لندینگ نشان می‌دهد؛
// کاربر تصویر را جابه‌جا و زوم می‌کند، سپس خروجی مربعیِ آمادهٔ آپلود ساخته می‌شود.
export function SquareImageCropper({
  file,
  busy = false,
  title = "برش آیکون محصول",
  hint = "تصویر را بکش و زوم کن تا بخش دلخواه داخل کادر آیکون قرار بگیرد.",
  confirmLabel = "برش و ذخیره آیکون",
  cancelLabel = "انصراف",
  viewport = 220,
  output = 320,
  outputMimeType = "image/jpeg",
  onCancel,
  onConfirm,
}: SquareImageCropperProps) {
  const [src, setSrc] = useState("");
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    let active = true;
    const url = URL.createObjectURL(file);
    queueMicrotask(() => {
      if (active) setSrc(url);
    });
    const img = document.createElement("img");
    img.onload = () => {
      if (active) setNatural({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.src = url;
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const coverScale = natural ? Math.max(viewport / natural.w, viewport / natural.h) : 1;
  const effectiveScale = coverScale * zoom;
  const displayW = natural ? natural.w * effectiveScale : viewport;
  const displayH = natural ? natural.h * effectiveScale : viewport;

  function clamp(next: { x: number; y: number }) {
    return {
      x: Math.min(0, Math.max(viewport - displayW, next.x)),
      y: Math.min(0, Math.max(viewport - displayH, next.y)),
    };
  }

  useEffect(() => {
    if (!natural) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setOffset(clamp({ x: (viewport - displayW) / 2, y: (viewport - displayH) / 2 }));
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [natural, zoom, viewport]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    drag.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    setOffset(clamp({ x: drag.current.ox + (event.clientX - drag.current.x), y: drag.current.oy + (event.clientY - drag.current.y) }));
  };

  const onPointerUp = () => {
    drag.current = null;
  };

  async function confirm() {
    if (!src || !natural) return;
    const img = document.createElement("img");
    img.src = src;
    try {
      await img.decode();
    } catch {
      // بعضی مرورگرها decode را برای blob URLها سخت‌گیرانه هندل می‌کنند؛ drawImage همچنان تلاش می‌شود.
    }

    const canvas = document.createElement("canvas");
    canvas.width = output;
    canvas.height = output;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, -offset.x / effectiveScale, -offset.y / effectiveScale, viewport / effectiveScale, viewport / effectiveScale, 0, 0, output, output);
    canvas.toBlob((blob) => {
      if (blob) onConfirm(blob);
    }, outputMimeType, 0.9);
  }

  return (
    <div className="w-full min-w-0 max-w-full rounded-3xl border border-violet-100 bg-white p-2 text-center shadow-[0_20px_60px_rgba(88,28,135,0.14)] sm:p-4" dir="rtl">
      <p className="text-sm font-black text-slate-950">{title}</p>
      <p className="mt-1 text-[11px] font-bold leading-5 text-slate-500">{hint}</p>
      <div className="mt-4 flex justify-center">
        <div
          className="relative overflow-hidden rounded-[28px] bg-slate-900 shadow-[0_18px_44px_rgba(15,23,42,0.20)] ring-[6px] ring-white"
          style={{ width: viewport, height: viewport, touchAction: "none", cursor: "grab" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {src ? (
            <RuntimeImage src={src} alt="" draggable={false} className="absolute max-w-none select-none" style={{ left: offset.x, top: offset.y, width: displayW, height: displayH }} />
          ) : null}
          <div className="pointer-events-none absolute inset-0 rounded-[28px] ring-1 ring-black/10" />
        </div>
      </div>
      <div className="mx-auto mt-3 flex w-full max-w-[280px] items-center gap-2">
        <span className="text-xs font-black text-slate-400">−</span>
        <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="h-1.5 flex-1 cursor-pointer accent-violet-600" />
        <span className="text-xs font-black text-slate-400">+</span>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button type="button" disabled={busy} onClick={confirm} className="rounded-2xl bg-violet-700 px-4 py-2.5 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-60">
          {busy ? "در حال ذخیره…" : confirmLabel}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 text-xs font-black text-slate-600 transition hover:bg-violet-50 disabled:opacity-60">
          {cancelLabel}
        </button>
      </div>
    </div>
  );
}
