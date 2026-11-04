"use client";

import { AlertTriangle, RefreshCcw, WifiOff, X } from "lucide-react";
import { useEffect, useState } from "react";

type ConnectionMode = "online" | "offline" | "navigation-error";

export default function ConnectivityMonitor() {
  const [mode, setMode] = useState<ConnectionMode>("online");

  useEffect(() => {
    if (window.location.pathname === "/offline") return;
    let disposed = false;

    const onOffline = () => setMode("offline");
    const onOnline = () => setMode("online");
    const onServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type !== "RAWAG_NAVIGATION_NETWORK_FAILURE" || event.data?.prefetch === true) return;
      setMode(navigator.onLine === false ? "offline" : "navigation-error");
    };

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    navigator.serviceWorker?.addEventListener("message", onServiceWorkerMessage);

    window.setTimeout(() => {
      if (!disposed && navigator.onLine === false) setMode("offline");
    }, 0);

    return () => {
      disposed = true;
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      navigator.serviceWorker?.removeEventListener("message", onServiceWorkerMessage);
    };
  }, []);

  if (mode === "online") return null;
  const offline = mode === "offline";

  return (
    <div className="pointer-events-none fixed inset-x-3 top-3 z-[2147483000] flex justify-center sm:top-5" dir="rtl">
      <div role="status" aria-live="polite" className="pointer-events-auto flex w-full max-w-[580px] items-start gap-2.5 rounded-2xl border border-violet-200 bg-white/95 px-4 py-3 text-xs font-bold text-violet-900 shadow-lg shadow-violet-950/10 backdrop-blur sm:text-sm">
        {offline ? <WifiOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /> : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />}
        <span className="min-w-0 flex-1 leading-6">
          {offline
            ? "دستگاه آفلاین است. اطلاعات ذخیره‌نشده را نگه دار؛ پس از اتصال دوباره می‌توانی ادامه بدهی."
            : "بارگذاری صفحه انجام نشد. صفحه فعلی حفظ شده است؛ در صورت نیاز دوباره تلاش کن."}
        </span>
        {!offline ? (
          <button type="button" onClick={() => window.location.reload()} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl bg-violet-100 px-2.5 text-xs font-black text-violet-800 hover:bg-violet-200">
            <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
            تلاش دوباره
          </button>
        ) : null}
        <button type="button" onClick={() => setMode("online")} aria-label="بستن پیام اتصال" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-violet-600 hover:bg-violet-50">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
