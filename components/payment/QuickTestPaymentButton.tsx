"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";

import { useState } from "react";
import { FlaskConical, Loader2 } from "lucide-react";

const TEST_PAYMENT_AMOUNT = 10_000;

export function QuickTestPaymentButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function startTestPayment() {
    setBusy(true);
    setError("");

    try {
      let deviceId = window.localStorage.getItem("ravaj-device-id");
      if (!deviceId) {
        deviceId = crypto.randomUUID();
        window.localStorage.setItem("ravaj-device-id", deviceId);
      }

      const response = await fetch("/api/me/wallet/topup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Device-Id": deviceId,
        },
        credentials: "include",
        body: JSON.stringify({ amount: TEST_PAYMENT_AMOUNT }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.message || "شروع پرداخت ناموفق بود.");
      }
      if (typeof payload.href !== "string" || !payload.href.startsWith("/payment/gateway?")) {
        throw new Error("مسیر انتخاب درگاه معتبر دریافت نشد.");
      }

      window.location.href = payload.href;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "شروع پرداخت ناموفق بود.");
      setBusy(false);
    }
  }

  return (
    <div className="rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-4 sm:p-5">
      <div className="flex items-start gap-3 text-right">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-700 text-white shadow-lg shadow-violet-200">
          <FlaskConical className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-black text-slate-950">شروع سریع پرداخت</h2>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
            یک شارژ ۱۰٬۰۰۰ تومانی بساز و در مرحله بعد یکی از درگاه‌های فعال را انتخاب کن.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void startTestPayment()}
        disabled={busy}
        className="mt-4 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white shadow-lg shadow-violet-200 transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <FlaskConical className="h-5 w-5" />}
        {busy ? "در حال آماده‌سازی درگاه..." : "شروع پرداخت ۱۰٬۰۰۰ تومان"}
      </button>

      {error ? (
        <p className="mt-3 rounded-2xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-black leading-6 text-rose-600">
          {error}
        </p>
      ) : null}

      <p className="mt-3 text-[11px] font-bold leading-5 text-amber-700">
        نتیجه پرداخت در موجودی کیف پول و بخش «پرداخت‌ها و رسیدها» ثبت می‌شود.
      </p>
    </div>
  );
}
