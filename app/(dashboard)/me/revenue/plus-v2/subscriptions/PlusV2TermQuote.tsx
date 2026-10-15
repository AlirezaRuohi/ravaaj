"use client";

import { useRef, useState } from "react";
import Link from "next/link";

type Plan = "discover" | "growth" | "peak";
type Quote = {
  ok?: boolean;
  code?: string;
  amount?: number;
  currency?: string;
  priceVersion?: number;
  checkoutAvailable?: boolean;
  message?: string;
};
const names: Record<Plan, string> = { discover: "کشف", growth: "رشد", peak: "اوج" };
const plans: Plan[] = ["discover", "growth", "peak"];
const terms = [1, 3, 6, 12] as const;

export default function PlusV2TermQuote({ currentPlan, workspaceId }: {
  currentPlan: string;
  workspaceId: string | null;
}) {
  const [plan, setPlan] = useState<Plan>(plans.includes(currentPlan as Plan) ? currentPlan as Plan : "discover");
  const [months, setMonths] = useState<(typeof terms)[number]>(1);
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);
  const requestId = useRef(0);
  function changePlan(next: Plan) {
    requestId.current++;
    setPlan(next);
    setMessage("");
    setWorking(false);
  }
  function changeMonths(next: (typeof terms)[number]) {
    requestId.current++;
    setMonths(next);
    setMessage("");
    setWorking(false);
  }
  async function quote() {
    if (working) return;
    const token = ++requestId.current;
    setWorking(true);
    setMessage("");
    const query = new URLSearchParams({ planKey: plan, termMonths: String(months) });
    if (workspaceId && plan !== "discover") query.set("workspaceId", workspaceId);
    try {
      const response = await fetch(`/api/me/revenue/plus-v2/quote?${query.toString()}`, {
        credentials: "same-origin",
        cache: "no-store",
      });
      const result = await response.json() as Quote;
      if (token !== requestId.current) return;
      if (!response.ok || !result.ok) {
        setMessage(result.code === "PRICE_NOT_APPROVED"
          ? "قیمت این دوره هنوز توسط مدیر تأیید نشده است."
          : result.message || "استعلام قیمت در دسترس نیست.");
        return;
      }
      if (result.currency !== "IRT" || !Number.isSafeInteger(result.amount) || (result.amount ?? 0) <= 0) {
        setMessage("قیمت معتبر برای این دوره موجود نیست.");
        return;
      }
      setMessage(`قیمت مصوب: ${result.amount!.toLocaleString("fa-IR")} تومان، نسخه ${result.priceVersion ?? "نامشخص"}. این فقط استعلام است؛ هیچ پرداخت یا تغییر اشتراکی انجام نشده است.`);
    } catch {
      if (token === requestId.current) setMessage("استعلام فعلاً در دسترس نیست.");
    } finally {
      if (token === requestId.current) setWorking(false);
    }
  }
  return (
    <section className="mt-5 border-t border-slate-100 pt-5" aria-label="استعلام تغییر یا تمدید پلن">
      <h3 className="text-sm font-black text-slate-800">بررسی تمدید یا تغییر پلن</h3>
      <p className="mt-1 text-xs font-semibold leading-7 text-slate-600">
        دوره و پلن پیشنهادی را انتخاب کن و فقط قیمت مصوب را ببین. تمدید، تغییر فوری پلن و پرداخت هنوز فعال نیستند.
      </p>
      <div role="group" aria-label="پلن پیشنهادی" className="mt-3 flex flex-wrap gap-2">
        {plans.map(option => (
          <button key={option} type="button" aria-pressed={plan === option} onClick={() => changePlan(option)}
            className={`min-h-11 cursor-pointer rounded-xl border px-4 text-xs font-black transition focus-visible:outline-2 focus-visible:outline-violet-500 motion-reduce:transition-none ${plan === option
              ? "border-violet-500 bg-violet-50 text-violet-800"
              : "border-violet-100 bg-white text-slate-600 hover:bg-violet-50"}`}>
            {names[option]}
          </button>
        ))}
      </div>
      <div role="group" aria-label="مدت دوره" className="mt-3 flex flex-wrap gap-2">
        {terms.map(option => (
          <button key={option} type="button" aria-pressed={months === option} onClick={() => changeMonths(option)}
            className={`min-h-11 cursor-pointer rounded-xl border px-3 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-violet-500 motion-reduce:transition-none ${months === option
              ? "border-violet-500 bg-violet-50 text-violet-800"
              : "border-violet-100 bg-white text-slate-600 hover:bg-violet-50"}`}>
            {option.toLocaleString("fa-IR")} ماه
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" disabled={working} onClick={() => void quote()}
          className="min-h-11 cursor-pointer rounded-xl bg-violet-700 px-4 text-xs font-black text-white transition hover:-translate-y-0.5 hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transform-none">
          {working ? "در حال بررسی..." : "استعلام قیمت مصوب"}
        </button>
        <Link href="/me/revenue/plus-v2/payment" className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-violet-200 px-4 text-xs font-black text-violet-700 hover:bg-violet-50">روش‌های پرداخت</Link>
        <Link href="/pricing" className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-violet-200 px-4 text-xs font-black text-violet-700 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-500">
          مقایسه امکانات
        </Link>
      </div>
      {message && <p role="status" aria-live="polite" className="mt-3 rounded-xl border border-violet-100 bg-violet-50 p-3 text-xs font-bold leading-7 text-violet-900">{message}</p>}
    </section>
  );
}
