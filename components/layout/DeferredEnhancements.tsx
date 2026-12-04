"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const GlobalTooltip = dynamic(() => import("@/components/GlobalTooltip"), { ssr: false });
const PwaRegistrar = dynamic(() => import("@/components/PwaRegistrar"), { ssr: false });
const MediaUploadProgress = dynamic(
  () => import("@/components/media/MediaUploadProgress").then((module) => module.MediaUploadProgress),
  { ssr: false },
);

type IdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
};

/** Load non-critical global enhancements after the browser can paint the main content. */
export default function DeferredEnhancements() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const activate = () => { if (!cancelled) setReady(true); };
    const idleWindow = window as IdleWindow;

    if (idleWindow.requestIdleCallback) {
      const handle = idleWindow.requestIdleCallback(activate, { timeout: 1200 });
      return () => {
        cancelled = true;
        idleWindow.cancelIdleCallback?.(handle);
      };
    }

    const timeout = window.setTimeout(activate, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, []);

  if (!ready) return null;
  return <><PwaRegistrar /><MediaUploadProgress /><GlobalTooltip /></>;
}
