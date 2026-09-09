"use client";

import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import {
  Activity,
  Archive,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  FileJson2,
  Heart,
  Loader2,
  Package,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

type ExportState = "idle" | "loading" | "success" | "error";

const EXPORT_GROUPS = [
  { label: "حساب و تنظیمات", icon: UserRound },
  { label: "ذخیره‌ها و Followها", icon: Heart },
  { label: "محصول و نیاز", icon: Package },
  { label: "همراهی و پرداخت", icon: CreditCard },
  { label: "Activity قابل‌ارائه", icon: Activity },
  { label: "JSON + گزارش زیبا", icon: FileJson2 },
];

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
          typeof payload.message === "string"
            ? payload.message
            : "ساخت نسخه داده‌ها انجام نشد.",
        );
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute(
        "download",
        filenameFromDisposition(response.headers.get("Content-Disposition")),
      );
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setState("success");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "دوباره تلاش کن.");
      setState("error");
    }
  }

  if (!host) return null;

  return createPortal(
    <section className="dashboard-card overflow-hidden p-0" aria-labelledby="account-data-export-title">
      <div className="relative overflow-hidden bg-gradient-to-bl from-violet-700 via-violet-600 to-purple-500 p-5 text-white sm:p-6">
        <div className="pointer-events-none absolute -left-16 -top-20 h-52 w-52 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex items-start gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[18px] border border-white/20 bg-white/15 shadow-[0_14px_32px_rgba(46,16,101,0.24)] backdrop-blur">
            <Database className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1 text-right">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-black text-white/90">
                حریم خصوصی و داده‌ها
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-300/15 px-2.5 py-1 text-[10px] font-black text-emerald-100">
                <ShieldCheck className="h-3 w-3" />
                خروجی امن
              </span>
            </div>
            <h2 id="account-data-export-title" className="text-xl font-black sm:text-2xl">
              دانلود داده‌های من
            </h2>
            <p className="mt-2 max-w-2xl text-xs font-bold leading-7 text-white/78 sm:text-sm">
              یک نسخه ساختاریافته و قابل‌خواندن از داده‌های حساب خودت بگیر؛ مناسب آرشیو شخصی، بررسی یا انتقال اطلاعات.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {EXPORT_GROUPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex min-h-[74px] items-center gap-2.5 rounded-[18px] border border-violet-100 bg-violet-50/45 p-3 text-right"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-violet-700 shadow-sm">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-[11px] font-black leading-5 text-slate-700 sm:text-xs">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex items-start gap-3 rounded-[20px] border border-emerald-100 bg-emerald-50/70 p-3.5 text-right">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <p className="text-[11px] font-bold leading-6 text-emerald-800 sm:text-xs">
            اطلاعات امنیتی داخلی، risk flags، رمزها و توکن‌ها، تاریخچه credential و جزئیات فنی درگاه پرداخت وارد خروجی نمی‌شوند.
          </p>
        </div>

        <div className="flex flex-col gap-3 rounded-[22px] border border-slate-100 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3 text-right">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-violet-700 shadow-sm">
              <Archive className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-black text-slate-800">فایل ZIP شخصی رواج</p>
              <p className="mt-1 text-[10px] font-bold leading-5 text-slate-500">
                JSON کامل + گزارش HTML فارسی و برندشده + راهنمای حریم خصوصی
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void downloadExport()}
            disabled={state === "loading"}
            className={cn(
              "inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-[18px] px-5 text-xs font-black text-white shadow-[0_14px_32px_rgba(109,40,217,0.22)] transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-wait disabled:hover:translate-y-0",
              state === "success"
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-gradient-to-l from-violet-700 to-purple-500 hover:from-violet-800 hover:to-purple-600",
            )}
          >
            {state === "loading" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : state === "success" ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {state === "loading"
              ? "در حال آماده‌سازی…"
              : state === "success"
                ? "دانلود انجام شد"
                : "آماده‌سازی و دانلود"}
          </button>
        </div>

        {state === "error" ? (
          <p role="alert" className="rounded-2xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-xs font-black leading-6 text-rose-700">
            {error}
          </p>
        ) : state === "success" ? (
          <p className="flex items-center gap-2 rounded-2xl border border-violet-100 bg-violet-50 px-3 py-2.5 text-xs font-black text-violet-700">
            <Sparkles className="h-4 w-4" />
            نسخه داده‌ها آماده شد و دانلود شروع شد.
          </p>
        ) : null}
      </div>
    </section>,
    host,
  );
}
