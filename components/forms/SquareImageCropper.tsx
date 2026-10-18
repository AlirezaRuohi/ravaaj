"use client";

import { RuntimeImage } from "@/components/media/RuntimeImage";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";

type SquareImageCropperProps = {
  file: File;
  busy?: boolean;
  title?: string;
  hint?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  viewport?: number;
  viewportHeight?: number;
  output?: number;
  outputHeight?: number;
  outputMimeType?: "image/jpeg" | "image/png" | "image/webp";
  onCancel: () => void;
  onConfirm: (blob: Blob) => void | boolean | Promise<void | boolean>;
};

type Offset = { x: number; y: number };

function clampOffset(position: Offset, viewport: number, viewportHeight: number, imageWidth: number, imageHeight: number): Offset {
  return {
    x: Math.min(Math.max(0, viewport - imageWidth), Math.max(Math.min(0, viewport - imageWidth), position.x)),
    y: Math.min(Math.max(0, viewportHeight - imageHeight), Math.max(Math.min(0, viewportHeight - imageHeight), position.y)),
  };
}

function limitedZoom(value: number) {
  return Math.min(4, Math.max(0.25, Number.isFinite(value) ? value : 1));
}

export function SquareImageCropper({
  file,
  busy = false,
  title = "تنظیم قاب آیکون",
  hint = "تصویر را داخل قاب بکش، زوم را تنظیم کن و جای دقیق آیکون را انتخاب کن.",
  confirmLabel = "تأیید قاب و ذخیره",
  cancelLabel = "انصراف",
  viewport = 220,
  viewportHeight = viewport,
  output = 320,
  outputHeight = output,
  outputMimeType = "image/jpeg",
  onCancel,
  onConfirm,
}: SquareImageCropperProps) {
  const [src, setSrc] = useState("");
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [exporting, setExporting] = useState(false);
  const [didConfirm, setDidConfirm] = useState(false);
  const [exportError, setExportError] = useState("");
  const drag = useRef<{ pointerId: number; x: number; y: number; ox: number; oy: number } | null>(null);
  const confirmed = useRef(false);

  useEffect(() => {
    let active = true;
    const url = URL.createObjectURL(file);
    queueMicrotask(() => {
      if (!active) return;
      setSrc(url);
      setNatural(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setExportError("");
      setExporting(false);
      setDidConfirm(false);
      confirmed.current = false;
    });
    const image = document.createElement("img");
    image.onload = () => {
      if (active && image.naturalWidth > 0 && image.naturalHeight > 0) {
        setNatural({ w: image.naturalWidth, h: image.naturalHeight });
      }
    };
    image.onerror = () => {
      if (active) setExportError("تصویر قابل باز شدن نیست. فایل دیگری انتخاب کن.");
    };
    image.src = url;
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const coverScale = natural ? Math.max(viewport / natural.w, viewportHeight / natural.h) : 1;
  const effectiveScale = coverScale * zoom;
  const displayW = natural ? natural.w * effectiveScale : viewport;
  const displayH = natural ? natural.h * effectiveScale : viewportHeight;

  useEffect(() => {
    if (!natural) return;
    const fitScale = Math.max(viewport / natural.w, viewportHeight / natural.h);
    const width = natural.w * fitScale;
    const height = natural.h * fitScale;
    let active = true;
    queueMicrotask(() => {
      if (active) setOffset(clampOffset({ x: (viewport - width) / 2, y: (viewportHeight - height) / 2 }, viewport, viewportHeight, width, height));
    });
    return () => { active = false; };
  }, [natural, viewport, viewportHeight]);

  function changeZoom(value: number) {
    if (!natural || busy || exporting) return;
    const nextZoom = limitedZoom(value);
    if (nextZoom === zoom) return;
    const nextScale = coverScale * nextZoom;
    const sourceCenterX = (viewport / 2 - offset.x) / effectiveScale;
    const sourceCenterY = (viewportHeight / 2 - offset.y) / effectiveScale;
    setOffset(clampOffset({
      x: viewport / 2 - sourceCenterX * nextScale,
      y: viewportHeight / 2 - sourceCenterY * nextScale,
    }, viewport, viewportHeight, natural.w * nextScale, natural.h * nextScale));
    setZoom(nextZoom);
  }

  function nudge(dx: number, dy: number) {
    if (busy || exporting || !natural) return;
    setOffset((previous) => clampOffset({ x: previous.x + dx, y: previous.y + dy }, viewport, viewportHeight, displayW, displayH));
  }

  function reset() {
    if (!natural || busy || exporting) return;
    const width = natural.w * coverScale;
    const height = natural.h * coverScale;
    setZoom(1);
    setOffset(clampOffset({ x: (viewport - width) / 2, y: (viewportHeight - height) / 2 }, viewport, viewportHeight, width, height));
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!natural || busy || exporting || event.button !== 0) return;
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!drag.current || event.pointerId !== drag.current.pointerId) return;
    setOffset(clampOffset({
      x: drag.current.ox + event.clientX - drag.current.x,
      y: drag.current.oy + event.clientY - drag.current.y,
    }, viewport, viewportHeight, displayW, displayH));
  }

  function onPointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  async function confirm() {
    if (!src || !natural || exporting || busy || confirmed.current) return;
    setExporting(true);
    setExportError("");
    try {
      const image = document.createElement("img");
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = output;
      canvas.height = outputHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("امکان پردازش تصویر در این مرورگر وجود ندارد.");
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      if (outputMimeType === "image/jpeg") {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, output, outputHeight);
      }
      const outputScaleX = output / viewport;
      const outputScaleY = outputHeight / viewportHeight;
      context.drawImage(image, offset.x * outputScaleX, offset.y * outputScaleY, displayW * outputScaleX, displayH * outputScaleY);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outputMimeType, 0.92));
      if (!blob) throw new Error("ساخت خروجی تصویر موفق نبود. دوباره تلاش کن.");
      confirmed.current = true;
      setDidConfirm(true);
      const successful = await onConfirm(blob);
      if (successful === false) throw new Error("آپلود تصویر انجام نشد. دوباره تلاش کن.");
    } catch (error) {
      confirmed.current = false;
      setDidConfirm(false);
      setExportError(error instanceof Error ? error.message : "برش تصویر ناموفق بود.");
    } finally {
      setExporting(false);
    }
  }

  const disabled = busy || exporting || !natural;
  const percent = Math.round(zoom * 100);

  return (
    <div dir="rtl" className="w-full min-w-0 max-w-full rounded-3xl border border-violet-100 bg-white p-3 text-center shadow-[0_20px_60px_rgba(88,28,135,0.12)] sm:p-4">
      <p className="text-sm font-black text-slate-950">{title}</p>
      <p className="mt-1 text-[11px] font-bold leading-6 text-slate-500">{hint}</p>
      <div className="mt-4 flex justify-center">
        <div
          aria-label="قاب برش تصویر؛ تصویر را برای جابه‌جایی بکش"
          className="relative max-w-full overflow-hidden rounded-[26px] bg-white shadow-[0_15px_38px_rgba(15,23,42,0.20)] ring-4 ring-violet-100"
          style={{ width: viewport, height: viewportHeight, touchAction: "none", cursor: "grab" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onLostPointerCapture={() => { drag.current = null; }}
        >
          {src && natural ? (
            <RuntimeImage src={src} alt="پیش‌نمایش قاب انتخابی" draggable={false} className="pointer-events-none absolute max-w-none select-none" style={{ left: offset.x, top: offset.y, width: displayW, height: displayH }} />
          ) : null}
          <div className="pointer-events-none absolute inset-0 rounded-[26px] ring-1 ring-white/30" />
          <div className="pointer-events-none absolute inset-x-1/3 inset-y-0 border-x border-dashed border-white/20" />
          <div className="pointer-events-none absolute inset-y-1/3 inset-x-0 border-y border-dashed border-white/20" />
        </div>
      </div>
      <div className="mx-auto mt-4 w-full max-w-[320px] space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs font-black text-slate-600">
          <label htmlFor="icon-crop-zoom">درصد بزرگ‌نمایی</label>
          <div className="flex items-center gap-1" dir="ltr">
            <input
              aria-label="درصد زوم تصویر"
              className="w-16 rounded-lg border border-violet-100 bg-violet-50 px-2 py-1 text-center text-xs font-black tabular-nums text-violet-800 outline-none focus:border-violet-400"
              type="number" min={25} max={400} step={5} value={percent}
              disabled={disabled}
              onChange={(event) => changeZoom(Number(event.target.value) / 100)}
            />
            <span>%</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" disabled={disabled || zoom <= 0.25} onClick={() => changeZoom(zoom - 0.1)} className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl bg-violet-50 text-violet-700 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-40" aria-label="کم کردن زوم"><ZoomOut className="h-4 w-4" /></button>
          <input id="icon-crop-zoom" type="range" min={0.25} max={4} step={0.01} value={zoom} disabled={disabled} onChange={(event) => changeZoom(Number(event.target.value))} className="h-2 min-w-0 flex-1 cursor-pointer accent-violet-700" />
          <button type="button" disabled={disabled || zoom >= 4} onClick={() => changeZoom(zoom + 0.1)} className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl bg-violet-50 text-violet-700 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-40" aria-label="زیاد کردن زوم"><ZoomIn className="h-4 w-4" /></button>
        </div>
        <p className="text-[11px] font-bold text-slate-500">۱۰۰٪ یعنی پر شدن قاب؛ تا ۲۵٪ می‌توانی تصویر را کوچک کنی. در خروجی JPG فضای خالی سفید خواهد بود.</p>
        <p className="text-[11px] font-bold text-slate-500">تصویر را داخل قاب بکش یا با جهت‌ها جابه‌جا کن.</p>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {[
            { label: "بالا", Icon: ArrowUp, x: 0, y: -12 },
            { label: "پایین", Icon: ArrowDown, x: 0, y: 12 },
            { label: "چپ", Icon: ArrowLeft, x: -12, y: 0 },
            { label: "راست", Icon: ArrowRight, x: 12, y: 0 },
          ].map(({ label, Icon, x, y }) => (
            <button key={label} type="button" disabled={disabled} onClick={() => nudge(x, y)} aria-label={`جابه‌جایی تصویر به ${label}`} className="grid h-9 w-9 cursor-pointer place-items-center rounded-xl border border-violet-100 bg-white text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40"><Icon className="h-4 w-4" /></button>
          ))}
          <button type="button" disabled={disabled} onClick={reset} className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl bg-slate-100 px-2.5 text-[11px] font-black text-slate-600 transition hover:bg-slate-200 disabled:opacity-40"><RotateCcw className="h-3.5 w-3.5" />بازنشانی</button>
        </div>
      </div>
      {exportError ? <p role="alert" className="mt-2 text-xs font-bold text-rose-600">{exportError}</p> : null}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button type="button" disabled={disabled || didConfirm} onClick={() => void confirm()} className="min-h-11 cursor-pointer rounded-2xl bg-violet-700 px-4 py-2.5 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60">{exporting || busy ? "در حال آماده‌سازی…" : confirmLabel}</button>
        <button type="button" disabled={busy || exporting} onClick={onCancel} className="min-h-11 cursor-pointer rounded-2xl border border-violet-100 bg-white px-4 py-2.5 text-xs font-black text-slate-600 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-60">{cancelLabel}</button>
      </div>
    </div>
  );
}
