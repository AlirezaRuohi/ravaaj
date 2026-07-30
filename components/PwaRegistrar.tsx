"use client";

import { useEffect } from "react";

const SERVICE_WORKER_URL = "/sw.js";

export default function PwaRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
      return;
    }

    let disposed = false;

    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL, {
          scope: "/",
          updateViaCache: "none",
        });

        if (!disposed) {
          void registration.update().catch(() => undefined);
        }
      } catch {
        // PWA support is progressive enhancement; registration failure must not
        // block or alter the normal online experience.
      }
    };

    if (document.readyState === "complete") {
      void register();
      return () => {
        disposed = true;
      };
    }

    const handleLoad = () => {
      void register();
    };

    window.addEventListener("load", handleLoad, { once: true });
    return () => {
      disposed = true;
      window.removeEventListener("load", handleLoad);
    };
  }, []);

  return null;
}
