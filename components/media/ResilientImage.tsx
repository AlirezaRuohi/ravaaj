"use client";

import { type ImgHTMLAttributes, type ReactNode, useEffect, useState } from "react";
import { cacheBustedMediaUrl } from "@/lib/media/public-url";

type ResilientImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string;
  fallback?: ReactNode;
  reportFailure?: boolean;
};

function reportBrokenImage(src: string) {
  const body = JSON.stringify({ src, path: window.location.pathname });
  if (navigator.sendBeacon) {
    navigator.sendBeacon("/api/media-failures", new Blob([body], { type: "application/json" }));
    return;
  }
  void fetch("/api/media-failures", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
}

export function ResilientImage({ src, fallback = null, reportFailure = true, onError, ...props }: ResilientImageProps) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setAttempt(0);
    setFailed(false);
  }, [src]);

  if (!src || failed) return <>{fallback}</>;
  const renderedSrc = attempt === 0 ? src : cacheBustedMediaUrl(src);
  return <img
    {...props}
    src={renderedSrc}
    data-original-src={src}
    onError={(event) => {
      onError?.(event);
      if (attempt === 0) {
        setAttempt(1);
        return;
      }
      setFailed(true);
      if (reportFailure) reportBrokenImage(src);
    }}
  />;
}
