"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, CreditCard, RefreshCcw, ShieldCheck } from "lucide-react";
import { describePlusV2Subscription, type PlusV2SubscriptionView } from "@/lib/revenue/plus-v2-subscription-presentation";
import PlusV2TermQuote from "./PlusV2TermQuote";

type SubscriptionRow = PlusV2SubscriptionView & {
  id: string;
  planKey: string;
  workspaceId: string | null;
  billingCycle: string;
  createdAt: string;
  sourcePayment: (NonNullable<PlusV2SubscriptionView["sourcePayment"]> & { orderCode: string }) | null;
};
type Result = { ok: boolean; code?: string; message?: string; subscriptions?: SubscriptionRow[] };
const plans: Record<string, string> = { discover: "کشف", growth: "رشد", peak: "اوج" };
const errors: Record<string, string> = {
  SUBSCRIPTION_NOT_OWNED: "این اشتراک متعلق به حساب تو نیست.",
  SUBSCRIPTION_NOT_ACTIVE: "این اشتراک دیگر فعال نیست.",
  SUBSCRIPTION_PERIOD_INACTIVE: "دوره اشتراک دیگر قابل لغو نیست.",
  SUBSCRIPTION_CHANGED_RETRY: "وضعیت اشتراک تغییر کرده؛ دوباره بررسی کن.",
  PLUS_V2_SCHEMA_PENDING: "اطلاعات اشتراک در این محیط هنوز آماده نیست.",
  UNTRUSTED_ORIGIN: "درخواست امنیتی معتبر نیست. صفحه را دوباره باز کن.",
  LOGIN_REQUIRED: "برای دیدن اشتراک‌ها دوباره وارد حساب شو.",
};

function dateLabel(value: string | null | undefined) {
  if (!value) return "نامشخص";
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric" }).format(date)
    : "نامشخص";
}
function money(amount: number | undefined, currency: string | undefined) {
  return amount != null && Number.isSafeInteger(amount) && amount >= 0 && currency === "IRT"
    ? `${amount.toLocaleString("fa-IR")} تومان` : "مبلغ نامشخص";
}

export default function SubscriptionManagerClient() {
  const [rows, setRows] = useState<SubscriptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/me/revenue/plus-v2/subscriptions", {
      credentials: "same-origin", cache: "no-store", signal: controller.signal,
    }).then(async response => {
      const result = await response.json() as Result;
      if (!response.ok || !result.ok) throw new Error(errors[result.code ?? ""] || result.message || "دریافت اشتراک‌ها ممکن نشد.");
      if (!controller.signal.aborted) {
        setRows(result.subscriptions ?? []);
        setLoadError("");
      }
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "دریافت اطلاعات ممکن نشد.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  const refresh = useCallback(() => {
    setLoading(true);
    setNotice("");
    setConfirmingId(null);
    setRevision(value => value + 1);
  }, []);

  async function cancelAtEnd(subscriptionId: string) {
    if (busyId || confirmingId !== subscriptionId) return;
    setBusyId(subscriptionId);
    setNotice("");
    try {
      const response = await fetch("/api/me/revenue/plus-v2/subscriptions", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId }),
      });
      const result = await response.json() as { ok?: boolean; code?: string; message?: string };
      if (!response.ok || !result.ok)
        throw new Error(errors[result.code ?? ""] || result.message || "ثبت درخواست لغو ناموفق بود.");
      setRows(previous => previous.map(row => row.id === subscriptionId
        ? { ...row, cancelAtPeriodEnd: true } : row));
      setConfirmingId(null);
      setNotice("درخواست لغو در پایان دوره ثبت شد. دسترسی تا پایان دوره معتبر حفظ می‌شود.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "ثبت درخواست لغو ناموفق بود.");
    } finally { setBusyId(null); }
  }

  return (
    <main dir="rtl" className="mx-auto w-full max-w-6xl min-w-0 px-3 pb-14 pt-5 sm:px-6 sm:pt-8">
      <div className="rounded-[25px] border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-white p-5 shadow-sm sm:p-8">
        <Link href="/me/revenue/plus-v2" className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-extrabold text-violet-700 transition hover:gap-3 focus-visible:outline-2 focus-visible:outline-violet-500 motion-reduce:transition-none">
          <ArrowRight size={17} aria-hidden="true" /> بازگشت به مدیریت رواج پلاس
        </Link>
        <h1 className="mt-3 text-2xl font-black text-slate-900 sm:text-3xl">اشتراک‌ها و دوره‌های پرداخت</h1>
        <p className="mt-3 max-w-3xl text-sm font-semibold leading-8 text-slate-600">
          تاریخ شروع و پایان، وضعیت پرداخت ثبت‌شده و درخواست لغو پایان دوره را یکجا ببین.
          خرید، تمدید و تغییر پلن هنوز به درگاه واقعی متصل نیست و از این صفحه پولی دریافت نمی‌شود.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={refresh} disabled={loading || busyId !== null}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-sm font-bold text-violet-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-violet-500 motion-reduce:transform-none">
            <RefreshCcw size={17} aria-hidden="true" /> به‌روزرسانی
          </button>
          <Link href="/pricing" className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-violet-200 px-4 text-sm font-bold text-violet-700 transition hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-500">
            مقایسه پلن‌ها
          </Link>
        </div>
      </div>

      <div className="mt-5 space-y-4" aria-live="polite" aria-busy={loading}>
        {notice ? <p role="status" className="rounded-xl border border-violet-100 bg-violet-50 p-4 text-sm font-bold leading-7 text-violet-900">{notice}</p> : null}
        {loadError ? <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold leading-7 text-amber-900">{loadError}</p> : null}
        {loading ? <p role="status" className="rounded-xl bg-white p-5 text-sm font-semibold text-slate-600">در حال دریافت دوره‌ها...</p> : null}
        {!loading && !loadError && rows.length === 0 ? (
          <section className="rounded-2xl border border-violet-100 bg-white p-6 text-center text-sm font-semibold leading-8 text-slate-600">
            هنوز اشتراک رواج پلاس برای حسابت ثبت نشده است.
          </section>
        ) : null}
        {!loading && !loadError ? rows.map(row => {
          const state = describePlusV2Subscription(row);
          return (
            <article key={row.id} className="min-w-0 rounded-[22px] border border-slate-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-black text-slate-900">پلن {plans[row.planKey] ?? row.planKey}</h2>
                  <p className="mt-1 text-xs font-semibold text-slate-500">{row.workspaceId ? "اشتراک فضای کاری" : "اشتراک شخصی"}</p>
                </div>
                <span className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-extrabold text-violet-800">{state.statusLabel}</span>
              </div>
              <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                <p className="flex min-w-0 items-start gap-2 leading-7 text-slate-700"><CalendarDays className="mt-1 shrink-0 text-violet-600" size={17} aria-hidden="true" />شروع: {dateLabel(row.currentPeriodStart)}</p>
                <p className="flex min-w-0 items-start gap-2 leading-7 text-slate-700"><CalendarDays className="mt-1 shrink-0 text-violet-600" size={17} aria-hidden="true" />پایان: {dateLabel(row.currentPeriodEnd)}</p>
                <p className="flex min-w-0 items-start gap-2 leading-7 text-slate-700"><CreditCard className="mt-1 shrink-0 text-violet-600" size={17} aria-hidden="true" />{state.paymentLabel}</p>
                <p className="flex min-w-0 items-start gap-2 leading-7 text-slate-700"><ShieldCheck className="mt-1 shrink-0 text-violet-600" size={17} aria-hidden="true" />{state.cancellationLabel}</p>
              </div>
              {row.sourcePayment ? (
                <p className="mt-4 break-words text-xs font-semibold leading-6 text-slate-600">
                  مبلغ ثبت‌شده: {money(row.sourcePayment.amount, row.sourcePayment.currency)}
                  {row.sourcePayment.orderCode ? ` · شماره سفارش: ${row.sourcePayment.orderCode}` : ""}
                </p>
              ) : null}
              <PlusV2TermQuote currentPlan={row.planKey} workspaceId={row.workspaceId} />
              {state.canRequestCancellation ? (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  {confirmingId === row.id ? (
                    <div className="rounded-xl border border-violet-100 bg-violet-50 p-4">
                      <p className="text-sm font-bold leading-7 text-slate-800">لغو در پایان دوره ثبت شود؟ دسترسی و اطلاعات فعلی‌ات تا پایان بازه حفظ می‌شوند.</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" disabled={busyId !== null} onClick={() => void cancelAtEnd(row.id)}
                          className="min-h-11 cursor-pointer rounded-xl bg-violet-700 px-4 text-sm font-bold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-violet-500">
                          {busyId === row.id ? "در حال ثبت..." : "تأیید درخواست لغو"}
                        </button>
                        <button type="button" disabled={busyId !== null} onClick={() => setConfirmingId(null)}
                          className="min-h-11 cursor-pointer rounded-xl border border-violet-200 bg-white px-4 text-sm font-bold text-violet-700 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-violet-500">انصراف</button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmingId(row.id)}
                      className="min-h-11 cursor-pointer rounded-xl border border-violet-200 bg-white px-4 text-sm font-bold text-violet-700 transition hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-500">
                      درخواست لغو در پایان دوره
                    </button>
                  )}
                </div>
              ) : null}
            </article>
          );
        }) : null}
      </div>
    </main>
  );
}
