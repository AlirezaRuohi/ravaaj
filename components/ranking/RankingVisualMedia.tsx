"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";

export function RankingVisualMedia({
  src,
  alt,
  compact = false,
  imageClassName = "h-full w-full object-cover",
}: {
  src?: string | null;
  alt: string;
  compact?: boolean;
  imageClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const image = typeof src === "string" ? src.trim() : "";

  if (!image || failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-50 via-violet-50/65 to-slate-100 text-slate-400" role="img" aria-label={`بدون تصویر: ${alt}`}>
        <ImageOff className={compact ? "h-5 w-5 text-slate-400" : "h-8 w-8 text-slate-400"} aria-hidden="true" />
        <span className={compact ? "text-[9px] font-bold" : "text-xs font-bold"}>بدون تصویر</span>
      </div>
    );
  }

  return (
    <RuntimeImage
      src={image}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={imageClassName}
    />
  );
}
