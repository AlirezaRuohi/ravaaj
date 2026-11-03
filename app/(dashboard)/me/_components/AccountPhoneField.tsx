"use client";

import { CheckCircle2, LoaderCircle, LockKeyhole, Pencil, Phone, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ModalPortal } from "@/components/dashboard/ModalPortal";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { toEnglishDigits, validateOtpCode, validatePhone } from "@/lib/auth/phone";

type PhoneApiResponse = {
  ok?: boolean;
  alreadyVerified?: boolean;
  expiresIn?: number;
  resendAfter?: number;
  message?: string;
  requiresSupport?: boolean;
  requiresMergeConsent?: boolean;
  mergeSourceUserId?: string;
  ticketId?: string;
};

const secondsRemaining = (deadline: number | null, now: number) =>
  deadline === null ? 0 : Math.max(0, Math.ceil((deadline - now) / 1000));

const formatSeconds = (seconds: number) =>
  String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");

export default function AccountPhoneField({
  phone,
  verified,
  onVerified,
}: {
  phone?: string | null;
  verified: boolean;
  onVerified: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phoneDraft, setPhoneDraft] = useState("");
  const [codeDraft, setCodeDraft] = useState("");
  const [mergeSourceUserId, setMergeSourceUserId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const requestInFlight = useRef(false);
  const [error, setError] = useState("");
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [resendAt, setResendAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!open || step !== "code") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open, step]);

  const expiresSeconds = secondsRemaining(expiresAt, now);
  const resendSeconds = secondsRemaining(resendAt, now);
  const expired = step === "code" && expiresAt !== null && expiresSeconds === 0;

  function close() {
    if (!busy) { setOpen(false); setMergeSourceUserId(null); }
  }

  function editNumber() {
    if (busy) return;
    setMergeSourceUserId(null);
    setStep("phone");
    setCodeDraft("");
    setExpiresAt(null);
    setResendAt(null);
    setError("");
  }

  async function requestCode() {
    if (busy || requestInFlight.current) return;
    const normalized = validatePhone(phoneDraft);
    if (!normalized.ok) {
      setError(normalized.message);
      return;
    }
    if (step === "code" && resendSeconds > 0) return;
    requestInFlight.current = true;
    setBusy(true);
    setError("");
    setMergeSourceUserId(null);
    try {
      const response = await fetch("/api/auth/phone/request", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: normalized.phone }),
      });
      const data = await response.json().catch(() => ({})) as PhoneApiResponse;
      if (!response.ok || !data.ok) {
        setError(data.message || "ارسال کد تأیید ناموفق بود.");
        return;
      }
      if (data.alreadyVerified) {
        setOpen(false);
        setStep("phone");
        await Promise.resolve(onVerified()).catch(() => undefined);
        showDashboardToast({ type: "success", title: "شماره موبایل قبلاً تأیید شده است" });
        return;
      }
      const currentTime = Date.now();
      setPhoneDraft(normalized.phone);
      setCodeDraft("");
      setStep("code");
      setNow(currentTime);
      setExpiresAt(currentTime + Math.max(1, Number(data.expiresIn) || 90) * 1000);
      setResendAt(currentTime + Math.max(1, Number(data.resendAfter) || 90) * 1000);
      showDashboardToast({ type: "success", title: "کد تأیید ارسال شد", description: "کد پنج‌رقمی به شماره انتخاب‌شده پیامک شد." });
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کن.");
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  }

  async function verifyCode(consentToMerge = false) {
    if (busy || step !== "code" || expired) return;
    const phoneResult = validatePhone(phoneDraft);
    const codeResult = validateOtpCode(codeDraft);
    if (!phoneResult.ok) {
      setError(phoneResult.message);
      return;
    }
    if (!codeResult.ok) {
      setError(codeResult.message);
      return;
    }

    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/phone/verify", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneResult.phone, code: codeResult.code,
          ...(consentToMerge && mergeSourceUserId ? { consentToMerge: true, expectedMergeSourceUserId: mergeSourceUserId } : {}),
        }),
      });
      const data = await response.json().catch(() => ({})) as PhoneApiResponse;
      if (!response.ok || !data.ok) {
        if (data.requiresMergeConsent && typeof data.mergeSourceUserId === "string") {
          setMergeSourceUserId(data.mergeSourceUserId);
          return;
        }
        setMergeSourceUserId(null);
        const supportText = data.requiresSupport
          ? " این شماره به حساب دیگری مربوط است و بررسی پشتیبانی لازم دارد."
          : "";
        setError((data.message || "تأیید شماره انجام نشد.") + supportText);
        return;
      }
      setOpen(false);
      setStep("phone");
      setMergeSourceUserId(null);
      setPhoneDraft("");
      setCodeDraft("");
      setExpiresAt(null);
      setResendAt(null);
      await Promise.resolve(onVerified()).catch(() => undefined);
      showDashboardToast({ type: "success", title: "شماره تماس تأیید و ثبت شد" });
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="text-right">
      <span className="mb-2 block text-xs font-black text-slate-600">شماره تماس</span>
      <button
        type="button"
        onClick={() => { setError(""); setMergeSourceUserId(null); setOpen(true); }}
        aria-label={verified ? "تغییر شماره تماس با تأیید پیامکی" : "ثبت شماره تماس با تأیید پیامکی"}
        className="group flex h-[54px] w-full items-center gap-3 rounded-[18px] border border-violet-100 bg-white px-3.5 text-right shadow-[0_8px_22px_rgba(76,29,149,0.03)] transition hover:border-violet-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
          <Phone className="h-5 w-5" aria-hidden="true" />
        </span>
        <span dir="ltr" className="min-w-0 flex-1 truncate text-left text-sm font-extrabold text-slate-800">
          {phone || "شماره ثبت نشده"}
        </span>
        <span className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-xl bg-violet-50 px-3 text-xs font-black text-violet-700 group-hover:bg-violet-100">
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          {verified ? "تغییر" : "ثبت شماره"}
        </span>
      </button>
      {!verified ? <p className="mt-1 text-[11px] font-semibold text-slate-500">ثبت شماره فقط بعد از تأیید کد پیامکی انجام می‌شود.</p> : null}

      {open ? (
        <ModalPortal onClose={close} className="px-3 py-5">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-phone-dialog-title"
            onClick={(event) => event.stopPropagation()}
            className="dashboard-panel-enter w-full max-w-[460px] overflow-hidden rounded-[30px] border border-slate-200 bg-white text-right shadow-[0_28px_80px_rgba(15,23,42,0.18)]"
          >
            <div className="p-5 sm:p-6">
              <header className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                    {step === "code" ? <LockKeyhole className="h-5 w-5" /> : <Phone className="h-5 w-5" />}
                  </span>
                  <div>
                    <h2 id="account-phone-dialog-title" className="text-lg font-black text-slate-950">
                      {step === "code" ? "تأیید شماره تماس" : verified ? "تغییر شماره تماس" : "ثبت شماره تماس"}
                    </h2>
                    <p className="mt-1 text-xs font-semibold leading-6 text-slate-500">
                      {step === "code" ? "کد پیامک‌شده را وارد کن تا شماره به حسابت متصل شود." : "شماره موبایل خودت را وارد کن تا کد تأیید دریافت کنی."}
                    </p>
                  </div>
                </div>
                <button type="button" disabled={busy} onClick={close} aria-label="بستن پنجره شماره تماس" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100 disabled:opacity-50">
                  <X className="h-4 w-4" />
                </button>
              </header>

              {error ? <div role="alert" className="mt-4 rounded-2xl border border-rose-100 bg-rose-50 p-3 text-xs font-bold leading-6 text-rose-700">{error}</div> : null}
              {mergeSourceUserId ? (
                <div role="alert" className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm font-black text-amber-900">این شماره متعلق به حساب دیگری است</p>
                  <p className="mt-2 text-xs font-bold leading-7 text-amber-900">اگر ادامه بدهی، حساب قبلی دیگر به صورت مستقل قابل ورود نخواهد بود و اطلاعات، محصولات و سوابق مرتبط آن به حساب فعلی منتقل می‌شود. ممکن است شماره قبلی دیگر برای ورود در دسترس نباشد. این تغییر به صورت خودکار قابل بازگشت نیست.</p>
                  <p className="mt-2 text-xs font-bold text-amber-900">آیا با ادغام حساب قبلی در حساب فعلی موافقی؟</p>
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <button type="button" disabled={busy} onClick={() => { setMergeSourceUserId(null); setOpen(false); setStep("phone"); setCodeDraft(""); }} className="min-h-11 flex-1 rounded-xl border border-amber-300 bg-white px-3 text-xs font-black text-amber-900 disabled:opacity-50">خیر، حساب‌ها جدا بمانند</button>
                    <button type="button" disabled={busy || expired} onClick={() => void verifyCode(true)} className="min-h-11 flex-1 rounded-xl bg-amber-800 px-3 text-xs font-black text-white disabled:opacity-50">
                      {busy ? "در حال بررسی…" : "بله، ادغام حساب‌ها را تأیید می‌کنم"}
                    </button>
                  </div>
                </div>
              ) : null}

              <form className="mt-5" onSubmit={(event) => { event.preventDefault(); if (step === "code") void verifyCode(); else void requestCode(); }}>
                {step === "phone" ? (
                  <>
                    <label className="block">
                      <span className="mb-2 block text-xs font-black text-slate-600">شماره موبایل</span>
                      <input
                        type="tel"
                        dir="ltr"
                        inputMode="tel"
                        autoComplete="tel"
                        value={phoneDraft}
                        onChange={(event) => { setPhoneDraft(toEnglishDigits(event.target.value).slice(0, 18)); setError(""); }}
                        placeholder="09123456789"
                        maxLength={18}
                        autoFocus
                        className="h-[54px] w-full rounded-[18px] border border-violet-100 bg-white px-4 text-left text-sm font-bold text-slate-900 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                      />
                    </label>
                    <p className="mt-2 text-[11px] font-semibold leading-6 text-slate-500">شماره فعلی تا تأیید موفق شماره جدید تغییر نمی‌کند.</p>
                    <button type="submit" disabled={busy || !phoneDraft.trim()} className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50">
                      {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      {busy ? "در حال ارسال کد..." : "ارسال کد تأیید"}
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50 p-3">
                      <span className="min-w-0">
                        <span className="block text-[10px] font-black text-slate-500">کد به این شماره ارسال شد</span>
                        <span dir="ltr" className="mt-1 block text-sm font-black text-slate-800">{phoneDraft}</span>
                      </span>
                      <button type="button" onClick={editNumber} disabled={busy} className="shrink-0 rounded-xl bg-white px-3 py-2 text-xs font-black text-violet-700 disabled:opacity-50">تغییر شماره</button>
                    </div>
                    <label className="mt-4 block">
                      <span className="mb-2 block text-xs font-black text-slate-600">کد تأیید پنج‌رقمی</span>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={codeDraft}
                        onChange={(event) => { setCodeDraft(toEnglishDigits(event.target.value).replace(/\D/g, "").slice(0, 5)); setError(""); }}
                        placeholder="•••••"
                        maxLength={5}
                        disabled={expired || busy || Boolean(mergeSourceUserId)}
                        autoFocus
                        aria-label="کد تأیید پیامکی"
                        className="h-[58px] w-full rounded-[18px] border border-violet-100 bg-white px-4 text-center text-2xl font-black tracking-[0.4em] text-slate-900 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100 disabled:opacity-50"
                      />
                    </label>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                      <span className={expired ? "text-rose-600" : "text-slate-500"}>
                        {expired ? "اعتبار کد تمام شده است" : "اعتبار کد " + formatSeconds(expiresSeconds)}
                      </span>
                      <button type="button" onClick={() => void requestCode()} disabled={busy || resendSeconds > 0} className="rounded-xl px-2 py-1 text-violet-700 hover:bg-violet-50 disabled:cursor-not-allowed disabled:text-slate-400">
                        {resendSeconds ? "ارسال مجدد تا " + formatSeconds(resendSeconds) : "ارسال دوباره کد"}
                      </button>
                    </div>
                    <button type="submit" disabled={busy || expired || Boolean(mergeSourceUserId) || codeDraft.length !== 5} className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50">
                      {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                      {busy ? "در حال بررسی..." : "تأیید و ثبت شماره"}
                    </button>
                  </>
                )}
              </form>
            </div>
          </section>
        </ModalPortal>
      ) : null}
    </div>
  );
}
