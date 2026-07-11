"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, ShieldCheck, WalletCards, XCircle } from "lucide-react";

export default function GatewayClient() {
  const sp = useSearchParams();
  const amount = sp.get("amount") || "۵۲۰,۰۰۰ تومان";
  const title = sp.get("title") || "پرداخت سفارش رواج";
  const orderReference = sp.get("order") || "";
  const campaignSlug = sp.get("campaign") || "";
  const rewardId = sp.get("reward") || "";
  const productSlug = sp.get("product") || "";
  const needSlug = sp.get("need") || "";
  const [loading, setLoading] = useState<"" | "success" | "failed">("");

  async function pay(decision: "success" | "failed") {
    setLoading(decision);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ decision, amountLabel: amount, title, orderReference, campaignSlug, rewardId, productSlug, needSlug }),
      });
      const data = await res.json();
      window.location.href =
        data.redirectTo || (decision === "success" ? "/payment/success" : "/payment/failed");
    } catch {
      window.location.href = "/payment/failed";
    }
  }

  return (
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-[#fbf9ff] px-4 py-8">
      <section className="w-full max-w-md rounded-3xl border border-violet-100 bg-white p-7 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-50 text-violet-700">
              <WalletCards className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-black text-slate-900">درگاه پرداخت آزمایشی رواج</p>
              <p className="text-[11px] font-bold text-amber-600">حالت نمایشی — پرداخت واقعی انجام نمی‌شود</p>
            </div>
          </div>
          <ShieldCheck className="h-6 w-6 text-emerald-500" />
        </div>

        <div className="rounded-2xl bg-violet-50/70 p-4 text-center">
          <p className="text-xs font-black text-slate-500">مبلغ قابل پرداخت</p>
          <p className="mt-1 text-3xl font-black text-violet-700">{amount}</p>
          <p className="mt-2 text-sm font-bold text-slate-600">{title}</p>
          {orderReference ? (
            <p className="mt-1 text-[11px] font-bold text-slate-400" dir="ltr">
              {orderReference}
            </p>
          ) : null}
        </div>

        <div className="mt-6 grid gap-3">
          <button
            type="button"
            onClick={() => pay("success")}
            disabled={loading !== ""}
            className="inline-flex h-13 items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-black text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading === "success" ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
            تایید پرداخت
          </button>
          <button
            type="button"
            onClick={() => pay("failed")}
            disabled={loading !== ""}
            className="inline-flex h-13 items-center justify-center gap-2 rounded-2xl border-2 border-rose-200 bg-white py-3.5 text-sm font-black text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
          >
            {loading === "failed" ? <Loader2 className="h-5 w-5 animate-spin" /> : <XCircle className="h-5 w-5" />}
            پرداخت ناموفق
          </button>
        </div>

        <p className="mt-5 text-center text-[11px] font-bold leading-6 text-slate-400">
          چون هنوز درگاه پرداخت واقعی نداریم، نتیجه‌ی پرداخت را خودت انتخاب می‌کنی. در هر دو حالت یک
          رکورد پرداخت واقعی در سیستم ثبت می‌شود.
        </p>
      </section>
    </main>
  );
}
