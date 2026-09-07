"use client";

import { useEffect, useState } from "react";
import type { PublicStatusSummary } from "@/lib/observability/public-system-status";

const initial = {
  label: "وضعیت سرویس‌ها",
  dot: "bg-slate-400",
  wrapper: "border-slate-200 bg-slate-50 text-slate-600",
};

export default function ServiceStatusBadge() {
  const [view, setView] = useState(initial);

  useEffect(() => {
    let active = true;

    async function load() {
      if (document.visibilityState === "hidden") return;
      try {
        const response = await fetch("/api/status/summary");
        if (!response.ok) return;
        const data = (await response.json()) as PublicStatusSummary;
        if (!active) return;

        if (data.status === "operational") {
          setView({
            label: "سرویس‌ها عادی‌اند",
            dot: "bg-emerald-500 shadow-[0_0_0_5px_rgba(16,185,129,0.12)]",
            wrapper: "border-emerald-100 bg-emerald-50 text-emerald-700",
          });
        } else if (data.status === "degraded") {
          setView({
            label: "چند سرویس نیاز به بررسی دارد",
            dot: "bg-amber-500 shadow-[0_0_0_5px_rgba(245,158,11,0.12)]",
            wrapper: "border-amber-100 bg-amber-50 text-amber-800",
          });
        } else {
          setView({
            label: "اختلال در بعضی سرویس‌ها",
            dot: "bg-rose-500 shadow-[0_0_0_5px_rgba(244,63,94,0.12)]",
            wrapper: "border-rose-100 bg-rose-50 text-rose-700",
          });
        }
      } catch {
        // Keep a neutral navigation badge when the summary endpoint is unavailable.
      }
    }

    // The footer badge is not part of the critical rendering path. Give the
    // landing page's images and interaction code the first network turn.
    const initialTimer = window.setTimeout(() => void load(), 1_200);
    const timer = window.setInterval(load, 5 * 60_000);

    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, []);

  return (
    <a
      href="/status"
      className={`group inline-flex h-10 cursor-pointer items-center gap-2 rounded-2xl border px-3 text-[12px] font-black no-underline shadow-[0_8px_24px_rgba(15,23,42,.035)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(15,23,42,.06)] ${view.wrapper}`}
      aria-label={`مشاهده وضعیت سرویس‌های رواج؛ ${view.label}`}
    >
      <span className="relative flex h-2.5 w-2.5 items-center justify-center">
        <span className={`absolute h-full w-full rounded-full opacity-20 motion-safe:group-hover:animate-ping ${view.dot.split(" ")[0]}`} />
        <span className={`relative h-2 w-2 rounded-full ${view.dot}`} />
      </span>
      <span>{view.label}</span>
    </a>
  );
}
