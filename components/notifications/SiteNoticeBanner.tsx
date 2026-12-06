"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Info, Wrench, X } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import type { SiteNotice } from "@/lib/notifications/site-notice";

type ResponseBody = { notice: SiteNotice | null };

const styles = {
  info: { icon: Info, border: "border-blue-200", background: "bg-blue-50", title: "text-blue-950", body: "text-blue-900" },
  warning: { icon: AlertTriangle, border: "border-amber-200", background: "bg-amber-50", title: "text-amber-950", body: "text-amber-900" },
  maintenance: { icon: Wrench, border: "border-violet-200", background: "bg-violet-50", title: "text-violet-950", body: "text-violet-900" },
} as const;

function formatTehranDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran", dateStyle: "medium", timeStyle: "short",
  }).format(date);
}

export function SiteNoticeBanner() {
  const [notice, setNotice] = useState<SiteNotice | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const refreshing = useRef(false);

  const refresh = useCallback(async () => {
    if (document.visibilityState === "hidden" || refreshing.current) return;
    refreshing.current = true;
    try {
      const response = await fetch("/api/site-notice", { credentials: "include", cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json() as ResponseBody;
      setNotice((previous) => previous?.updatedAt === data.notice?.updatedAt ? previous : data.notice ?? null);
    } catch {
      // Public notices should never interrupt navigation if the network is offline.
    } finally {
      refreshing.current = false;
    }
  }, []);

  useEffect(() => {
    const cancel = scheduleEffectTask(refresh);
    const interval = window.setInterval(() => void refresh(), 180_000);
    const refreshWhenVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);
    return () => {
      cancel();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshWhenVisible);
    };
  }, [refresh]);

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(tick);
  }, []);

  if (!notice || !notice.enabled || dismissedVersion === notice.updatedAt ||
      (notice.startsAt && Date.parse(notice.startsAt) > now) ||
      (notice.endsAt && Date.parse(notice.endsAt) <= now)) return null;
  const style = styles[notice.tone];
  const Icon = style.icon;

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-[95] mx-auto max-w-2xl sm:bottom-6" dir="rtl">
      <section
        className={`pointer-events-auto relative rounded-2xl border ${style.border} ${style.background} p-4 shadow-[0_18px_60px_rgba(15,23,42,0.18)] sm:p-5`}
        role={notice.tone === "maintenance" ? "alert" : "status"}
        aria-live={notice.tone === "maintenance" ? "assertive" : "polite"}
        aria-label="اطلاعیه رواج"
      >
        <div className="flex items-start gap-3">
          <Icon className={`mt-1 h-5 w-5 shrink-0 ${style.title}`} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2 className={`text-sm font-extrabold ${style.title}`}>{notice.title}</h2>
            <p className={`mt-2 whitespace-pre-wrap break-words text-sm leading-7 ${style.body}`}>{notice.body}</p>
            {notice.endsAt ? (
              <p className={`mt-2 text-xs font-semibold ${style.body}`}>
                زمان پایان: {formatTehranDate(notice.endsAt)} (تهران)
              </p>
            ) : null}
          </div>
          {notice.dismissible ? (
            <button
              type="button"
              onClick={() => setDismissedVersion(notice.updatedAt)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg hover:bg-black/5"
              aria-label="بستن اطلاعیه"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
