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
      try {
        const response = await fetch("/api/status/summary", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as PublicStatusSummary;
        if (!active) return;

        if (data.status === "operational") {
          setView({
            label: "همه سرویس‌ها فعال",
            dot: "bg-emerald-500 shadow-[0_0_0_5px_rgba(16,185,129,0.12)]",
            wrapper: "border-emerald-100 bg-emerald-50 text-emerald-700",
          });
        } else if (data.status === "degraded") {
          setView({
            label: "اختلال جزئی در سرویس‌ها",
            dot: "bg-amber-500 shadow-[0_0_0_5px_rgba(245,158,11,0.12)]",
            wrapper: "border-amber-100 bg-amber-50 text-amber-700",
          });
        } else {
          setView({
            label: "اختلال در سرویس‌ها",
            dot: "bg-rose-500 shadow-[0_0_0_5px_rgba(244,63,94,0.12)]",
            wrapper: "border-rose-100 bg-rose-50 text-rose-700",
          });
        }
      } catch {
        // Keep a neutral badge when the lightweight status summary cannot be reached.
      }
    }

    const initialTimer = window.setTimeout(() => {
      void load();
    }, 0);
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
      className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-2xl border px-3 text-[12px] font-black no-underline transition hover:-translate-y-0.5 ${view.wrapper}`}
      aria-label={`مشاهده وضعیت سرویس‌های رواج؛ ${view.label}`}
    >
      <span className={`h-2 w-2 rounded-full ${view.dot}`} />
      <span>{view.label}</span>
    </a>
  );
}
