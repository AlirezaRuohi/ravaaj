"use client";

import { type ImgHTMLAttributes, type ReactNode, useState } from "react";
import { getImageProps } from "next/image";
import { cacheBustedMediaUrl, isDeploySafeMediaUrl } from "@/lib/media/public-url";

type ResilientImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string;
  fallback?: ReactNode;
  reportFailure?: boolean;
  optimizeManagedMedia?: boolean;
};

function reportBrokenImage(src: string) {
  const body = JSON.stringify({ src, path: window.location.pathname });
  if (navigator.sendBeacon) {
    navigator.sendBeacon("/api/media-failures", new Blob([body], { type: "application/json" }));
    return;
  }
  void fetch("/api/media-failures", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
}

export function ResilientImage({ src, fallback = null, reportFailure = true, optimizeManagedMedia = false, onError, alt = "", ...props }: ResilientImageProps) {
  const [failure, setFailure] = useState<{ src: string; attempt: number; failed: boolean }>({
    src,
    attempt: 0,
    failed: false,
  });
  const current = failure.src === src ? failure : { src, attempt: 0, failed: false };

  if (!src || current.failed || !isDeploySafeMediaUrl(src)) return <>{fallback}</>;
  const renderedSrc = current.attempt === 0 ? src : cacheBustedMediaUrl(src);
  const canOptimize = optimizeManagedMedia && (
    /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//i.test(src)
    || /^\/images\/[a-z0-9/_-]+\.(?:png|jpe?g|webp|avif)$/i.test(src)
  );
  const optimizedSrcSet = canOptimize
    ? getImageProps({
        src,
        alt,
        fill: true,
        sizes: props.sizes ?? "100vw",
        quality: 75,
        loading: props.loading ?? "lazy",
      }).props.srcSet
    : undefined;
  // `next/image` remote patterns cannot safely enumerate user-managed domains;
  // this guarded element is intentionally used for validated public media.
  // eslint-disable-next-line @next/next/no-img-element
  return <img
    {...props}
    src={renderedSrc}
    srcSet={current.attempt === 0 ? optimizedSrcSet : undefined}
    alt={alt}
    data-original-src={src}
    decoding={props.decoding ?? "async"}
    loading={props.loading ?? "lazy"}
    referrerPolicy={props.referrerPolicy ?? "no-referrer"}
    onError={(event) => {
      onError?.(event);
      if (current.attempt === 0) {
        setFailure({ src, attempt: 1, failed: false });
        return;
      }
      setFailure({ src, attempt: current.attempt, failed: true });
      if (reportFailure) reportBrokenImage(src);
    }}
  />;
}
