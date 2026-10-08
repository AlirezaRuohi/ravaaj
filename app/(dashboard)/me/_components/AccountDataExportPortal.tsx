"use client";

import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { CheckCircle2, Download, Loader2 } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

type ExportState = "idle" | "loading" | "success" | "error";

function filenameFromDisposition(value: string | null) {
  if (!value) return "rawag-data.zip";
  const match = value.match(/filename="?([^";]+)"?/i);
  return match?.[1]?.trim() || "rawag-data.zip";
}

export default function AccountDataExportPortal() {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [state, setState] = useState<ExportState>("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    const locate = () => {
      const nextHost = document.querySelector<HTMLElement>(
        "#account-settings-panel-security > div:first-child",
      );
      setHost((current) => (current === nextHost ? current : nextHost));
    };

    const cancelInitialLocate = scheduleEffectTask(locate);
    const observer = new MutationObserver(locate);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      cancelInitialLocate();
      observer.disconnect();
    };
  }, []);

  async function downloadExport() {
    if (state === "loading") return;
    setState("loading");
    setError("");

    try {
      const response = await fetch("/api/me/data-export", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(
          typeof payload.message === "string" ? payload.message : "دانلود انجام نشد.",
        );
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filenameFromDisposition(response.headers.get("Content-Disposition"));
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setState("success");
      showDashboardToast({ type: "success", title: "دانلود اطلاعات آغاز شد", description: "فایل خروجی حساب آماده شد." });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "دوباره تلاش کن.";
      setError(reason);
      setState("error");
      showDashboardToast({ type: "error", title: "دانلود اطلاعات ناموفق بود", description: reason });
    }
  }

  if (!host) return null;

  return createPortal(
    <section className="dashboard-card p-4 sm:p-5" aria-labelledby="account-data-export-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-right">
          <h2 id="account-data-export-title" className="text-sm font-black text-slate-900 sm:text-base">
            دانلود داده‌ها
          </h2>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
            یک فایل ZIP از اطلاعات حسابت، ذخیره‌ها، دنبال‌کردن‌ها و فعالیت‌ها.
          </p>
          <p className="mt-1 text-[11px] font-bold leading-5 text-slate-400">
            رمزها و اطلاعات امنیتی داخل فایل نیست.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void downloadExport()}
          disabled={state === "loading"}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-800 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-wait disabled:opacity-60"
        >
          {state === "loading" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : state === "success" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          {state === "loading" ? "در حال آماده‌سازی…" : state === "success" ? "دانلود شد" : "دانلود ZIP"}
        </button>
      </div>

      {state === "error" ? (
        <p className="mt-3 text-xs font-bold text-rose-600">
          {error}
        </p>
      ) : state === "success" ? (
        <p className="mt-3 text-xs font-bold text-emerald-600">دانلود شروع شد.</p>
      ) : null}
    </section>,
    host,
  );
}
