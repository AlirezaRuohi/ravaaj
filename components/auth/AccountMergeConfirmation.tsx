"use client";

import { useEffect, useState } from "react";
import { toEnglishDigits } from "@/lib/auth/phone";

type Props = {
  mergeIntentToken: string;
  identityLabel: "ایمیل" | "شماره";
  onCancel: () => void;
  onCompleted: () => Promise<unknown> | void;
};

type MergeResponse = {
  ok?: boolean;
  message?: string;
  maskedTarget?: string;
  expiresIn?: number;
  resendAfter?: number;
  requiresSupport?: boolean;
  ticketId?: string;
  devCode?: string;
};

export function AccountMergeConfirmation({ mergeIntentToken, identityLabel, onCancel, onCompleted }: Props) {
  const [step, setStep] = useState<"consent" | "verify-current">("consent");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [maskedTarget, setMaskedTarget] = useState("");
  const [code, setCode] = useState("");
  const [expiresAt, setExpiresAt] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [clock, setClock] = useState(0);

  useEffect(() => {
    if (step !== "verify-current") return;
    const interval = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [step]);

  const secondsRemaining = Math.max(0, Math.ceil((expiresAt - clock) / 1000));
  const resendRemaining = Math.max(0, Math.ceil((resendAt - clock) / 1000));

  async function cancelMerge() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/account-merge/cancel", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mergeIntentToken }),
      });
      if (!response.ok) {
        setError("لغو درخواست روی سرور تأیید نشد؛ دوباره تلاش کن.");
        return;
      }
      onCancel();
    } catch {
      setError("ارتباط برقرار نشد. هنوز ادغامی انجام نشده؛ برای لغو دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }

  async function requestCurrentOtp() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/account-merge/request", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mergeIntentToken }),
      });
      const data = await response.json().catch(() => ({})) as MergeResponse;
      if (!response.ok || !data.ok) {
        setError(data.message || "ارسال کد حساب فعلی ناموفق بود.");
        return;
      }
      const now = Date.now();
      setMaskedTarget(data.maskedTarget || "راه ارتباطی تأییدشده حساب فعلی");
      setCode(typeof data.devCode === "string" ? data.devCode : "");
      setExpiresAt(now + Math.max(1, Number(data.expiresIn) || 90) * 1000);
      setResendAt(now + Math.max(1, Number(data.resendAfter) || 90) * 1000);
      setClock(now);
      setStep("verify-current");
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmMerge() {
    if (busy || code.length !== 5 || secondsRemaining === 0) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/account-merge/confirm", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mergeIntentToken, currentAccountCode: code }),
      });
      const data = await response.json().catch(() => ({})) as MergeResponse;
      if (!response.ok || !data.ok) {
        setError((data.message || "ادغام حساب‌ها انجام نشد.") +
          (data.ticketId ? ` شناسه پیگیری: ${data.ticketId}` : ""));
        return;
      }
      await onCompleted();
    } catch {
      setError("پاسخ سرور مشخص نیست؛ قبل از تلاش مجدد وضعیت حساب‌ها را بررسی کن.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="تأیید ادغام دو حساب" className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-right">
      {step === "consent" ? (
        <>
          <p className="text-sm font-black text-amber-900">این {identityLabel} متعلق به حساب دیگری است</p>
          <p className="mt-2 text-xs font-bold leading-7 text-amber-900">
            اگر ادامه بدهی، حساب قبلی دیگر به صورت مستقل قابل ورود نخواهد بود و اطلاعات، محصولات و سوابق مرتبط آن به حساب فعلی منتقل می‌شود. ممکن است راه‌های ارتباطی قبلی دیگر برای ورود در دسترس نباشند. این تغییر به صورت خودکار قابل بازگشت نیست.
          </p>
          <p className="mt-2 text-xs font-bold text-amber-900">آیا با ادغام حساب قبلی در حساب فعلی موافقی؟</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button type="button" disabled={busy} onClick={() => void cancelMerge()} className="min-h-11 flex-1 rounded-xl border border-amber-300 bg-white px-3 text-xs font-black text-amber-900 disabled:opacity-50">خیر، حساب‌ها جدا بمانند</button>
            <button type="button" disabled={busy} onClick={() => void requestCurrentOtp()} className="min-h-11 flex-1 rounded-xl bg-amber-800 px-3 text-xs font-black text-white disabled:opacity-50">
              {busy ? "در حال بررسی…" : "بله، ادغام حساب‌ها را تأیید می‌کنم"}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm font-black text-amber-900">تأیید دوم: مالکیت حساب فعلی</p>
          <p className="mt-2 text-xs font-bold leading-7 text-amber-900">یک کد جداگانه به {maskedTarget} ارسال شده است. برای انجام ادغام، مالکیت حساب فعلی را هم تأیید کن.</p>
          <label className="mt-3 block text-xs font-bold text-amber-900">
            کد پنج رقمی حساب فعلی
            <input dir="ltr" aria-label="کد تأیید حساب فعلی" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(toEnglishDigits(event.target.value).replace(/\D/g, "").slice(0, 5))} maxLength={5} className="mt-2 h-12 w-full rounded-xl border border-amber-200 bg-white px-4 text-center text-xl font-black tracking-widest text-slate-900 outline-none focus:border-violet-400" />
          </label>
          <p className="mt-2 text-xs text-amber-900">{secondsRemaining > 0 ? `اعتبار کد: ${secondsRemaining} ثانیه` : "کد منقضی شده است."}</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button type="button" disabled={busy} onClick={() => void cancelMerge()} className="min-h-11 flex-1 rounded-xl border border-amber-300 bg-white px-3 text-xs font-black text-amber-900 disabled:opacity-50">لغو ادغام</button>
            <button type="button" disabled={busy || code.length !== 5 || secondsRemaining === 0} onClick={() => void confirmMerge()} className="min-h-11 flex-1 rounded-xl bg-amber-800 px-3 text-xs font-black text-white disabled:opacity-50">{busy ? "در حال بررسی…" : "تأیید نهایی ادغام"}</button>
          </div>
          <button type="button" disabled={busy || resendRemaining > 0} onClick={() => void requestCurrentOtp()} className="mt-3 text-xs font-black text-violet-700 disabled:opacity-40">ارسال مجدد کد حساب فعلی</button>
        </>
      )}
      {error ? <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-white p-3 text-xs font-bold leading-6 text-rose-700">{error}</p> : null}
    </section>
  );
}
