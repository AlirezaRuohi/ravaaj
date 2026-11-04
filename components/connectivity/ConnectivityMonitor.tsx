"use client";

import Image from "next/image";
import { AlertTriangle, RefreshCcw, WifiOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type ConnectionMode = "online" | "slow" | "offline" | "unreachable";

type NetworkInformationLike = {
  effectiveType?: string;
  downlink?: number;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
};

const HEALTH_PATH = "/api/health?connectivity-check=";
const CHECK_TIMEOUT_MS = 6500;
const SLOW_RESPONSE_MS = 2500;
const PERIODIC_CHECK_MS = 18000;
const RETRY_AFTER_FAILURE_MS = 2200;

function connectionHint() {
  return (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
}

function isSlowNetworkHint() {
  const information = connectionHint();
  return information?.effectiveType === "slow-2g"
    || information?.effectiveType === "2g"
    || (typeof information?.downlink === "number" && information.downlink > 0 && information.downlink < 0.65);
}

function browserReportsOffline() {
  return navigator.onLine === false;
}

export default function ConnectivityMonitor() {
  const [mode, setMode] = useState<ConnectionMode>("online");
  const [checking, setChecking] = useState(false);
  const retry = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (window.location.pathname === "/offline") return;

    let disposed = false;
    let inFlight = false;
    let failures = 0;
    let refreshFailedNavigation = false;
    let controller: AbortController | null = null;
    let followUp: number | null = null;

    const probe = async () => {
      if (disposed || inFlight) return;
      if (browserReportsOffline()) {
        setMode("offline");
        return;
      }

      inFlight = true;
      const activeController = new AbortController();
      controller = activeController;
      const timeout = window.setTimeout(() => activeController.abort(), CHECK_TIMEOUT_MS);
      const started = performance.now();
      setChecking(true);

      try {
        const response = await fetch(HEALTH_PATH + Date.now(), {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
          headers: {
            Accept: "application/json",
            "X-Rawag-Connectivity-Check": "1",
          },
          signal: activeController.signal,
        });
        if (!response.ok || !(response.headers.get("content-type") || "").includes("application/json")) {
          throw new Error("health-check-failed");
        }
        const body: unknown = await response.json();
        if (!body || typeof body !== "object" || !("ok" in body) || body.ok !== true) {
          throw new Error("health-response-invalid");
        }

        if (disposed) return;
        failures = 0;
        if (refreshFailedNavigation) {
          refreshFailedNavigation = false;
          window.location.reload();
          return;
        }
        const slow = performance.now() - started >= SLOW_RESPONSE_MS || isSlowNetworkHint();
        setMode(slow ? "slow" : "online");
      } catch {
        if (disposed) return;
        if (browserReportsOffline()) {
          setMode("offline");
        } else {
          failures += 1;
          setMode(failures >= 2 ? "unreachable" : "slow");
          if (failures === 1) {
            if (followUp !== null) window.clearTimeout(followUp);
            followUp = window.setTimeout(() => { void probe(); }, RETRY_AFTER_FAILURE_MS);
          }
        }
      } finally {
        window.clearTimeout(timeout);
        if (controller === activeController) controller = null;
        inFlight = false;
        if (!disposed) setChecking(false);
      }
    };

    retry.current = () => { void probe(); };

    const onOffline = () => {
      controller?.abort();
      setMode("offline");
    };
    const onOnline = () => {
      failures = 0;
      void probe();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") void probe();
    };
    const onServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type !== "RAWAG_NAVIGATION_NETWORK_FAILURE") return;
      if (event.data.prefetch !== true) refreshFailedNavigation = true;
      if (browserReportsOffline()) setMode("offline");
      else void probe();
    };
    const onRejectedRequest = (event: PromiseRejectionEvent) => {
      const reason = event.reason as { message?: unknown } | null;
      const message = reason && typeof reason.message === "string" ? reason.message : "";
      if (/failed to fetch|networkerror|load failed|fetch failed|network request failed/i.test(message)) {
        void probe();
      }
    };
    const onConnectionChange = () => { void probe(); };

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    window.addEventListener("focus", onVisibility);
    window.addEventListener("pageshow", onVisibility);
    window.addEventListener("unhandledrejection", onRejectedRequest);
    document.addEventListener("visibilitychange", onVisibility);
    navigator.serviceWorker?.addEventListener("message", onServiceWorkerMessage);
    connectionHint()?.addEventListener?.("change", onConnectionChange);

    if (browserReportsOffline()) {
      window.setTimeout(() => { if (!disposed) setMode("offline"); }, 0);
    } else {
      window.setTimeout(() => { void probe(); }, 1400);
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void probe();
    }, PERIODIC_CHECK_MS);

    return () => {
      disposed = true;
      controller?.abort();
      if (followUp !== null) window.clearTimeout(followUp);
      window.clearInterval(interval);
      retry.current = null;
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("focus", onVisibility);
      window.removeEventListener("pageshow", onVisibility);
      window.removeEventListener("unhandledrejection", onRejectedRequest);
      document.removeEventListener("visibilitychange", onVisibility);
      navigator.serviceWorker?.removeEventListener("message", onServiceWorkerMessage);
      connectionHint()?.removeEventListener?.("change", onConnectionChange);
    };
  }, []);

  if (mode === "online") return null;

  if (mode === "slow") {
    return (
      <div className="pointer-events-none fixed inset-x-3 top-3 z-[2147483000] flex justify-center sm:top-5" dir="rtl">
        <div role="status" aria-live="polite" className="flex max-w-[580px] items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/95 px-4 py-3 text-xs font-bold text-amber-900 shadow-lg shadow-amber-950/10 backdrop-blur sm:text-sm">
          <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
          اتصال اینترنت ضعیف یا ناپایدار است؛ بارگذاری ممکن است طول بکشد.
        </div>
      </div>
    );
  }

  const disconnected = mode === "offline";

  return (
    <div
      dir="rtl"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="rawag-connectivity-title"
      aria-describedby="rawag-connectivity-description"
      className="fixed inset-0 z-[2147483000] grid place-items-center overflow-hidden bg-[radial-gradient(circle_at_18%_12%,rgba(139,92,246,.16),transparent_34%),linear-gradient(145deg,#fbfaff,#f6f3ff,#fff)] p-4 text-slate-950"
      style={{ minHeight: "100dvh", overscrollBehavior: "contain" }}
    >
      <section className="w-full max-w-[470px] rounded-[30px] border border-violet-100 bg-white p-6 text-center shadow-[0_28px_80px_rgba(76,29,149,.12)] sm:p-9">
        <div className="mx-auto grid h-24 w-24 place-items-center rounded-[28px] bg-violet-50">
          <Image src="/icons/ravaj.svg" alt="رواج" width={82} height={82} unoptimized priority />
        </div>
        <div className="mx-auto mt-5 grid h-12 w-12 place-items-center rounded-2xl bg-violet-100 text-violet-700">
          <WifiOff className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 id="rawag-connectivity-title" className="mt-4 text-[23px] font-black text-slate-950 sm:text-[27px]">
          {disconnected ? "شما آفلاین هستید" : "ارتباط با رواج برقرار نیست"}
        </h2>
        <p id="rawag-connectivity-description" className="mt-3 text-sm font-medium leading-8 text-slate-600">
          {disconnected
            ? "اتصال اینترنت قطع شده است. پس از اتصال مجدد، همین صفحه در دسترس خواهد بود."
            : "اینترنت یا ارتباط با سرور رواج ناپایدار است. در حال بررسی دوباره اتصال هستیم."}
        </p>
        <button
          type="button"
          aria-busy={checking}
          disabled={checking}
          onClick={() => retry.current?.()}
          className="mt-6 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-600 px-5 text-sm font-black text-white shadow-lg shadow-violet-200 transition hover:from-violet-800 hover:to-violet-700 disabled:cursor-wait disabled:opacity-70"
        >
          <RefreshCcw className="h-[18px] w-[18px]" aria-hidden="true" />
          {checking ? "در حال بررسی اتصال…" : "بررسی دوباره"}
        </button>
        <p className="mt-4 text-xs font-medium text-slate-500" aria-live="polite">
          اطلاعات حساب، کیف پول و پرداخت‌های شما در حالت آفلاین ذخیره نمی‌شود.
        </p>
      </section>
    </div>
  );
}
