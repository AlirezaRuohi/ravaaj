"use client";

import { useEffect } from "react";

export default function PwaRegistrar() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;

    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
        await registration.update();
      } catch {
        // Offline support is progressive enhancement; registration failures
        // must never block the public application.
      }
    };

    // Slow resources must not delay offline protection until window.load.
    void register();
  }, []);

  return null;
}
