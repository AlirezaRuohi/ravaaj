"use client";

import { useEffect } from "react";
import { beginProductSubmission, sendProductFormEvent } from "@/lib/products/submission-funnel";

export default function ProductSubmissionEntryTracker() {
  useEffect(() => {
    function track(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
        || navigator.doNotTrack === "1" || !(event.target instanceof Element)) return;
      const link = event.target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank") return;
      const target = new URL(link.href);
      if (target.origin !== window.location.origin || target.pathname !== "/me"
        || target.searchParams.get("view") !== "product-submit" || target.searchParams.has("draft")) return;
      sendProductFormEvent(beginProductSubmission(), "entry_clicked", "create");
    }
    document.addEventListener("click", track, true);
    return () => document.removeEventListener("click", track, true);
  }, []);
  return null;
}
