"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, Clock3, Loader2, RefreshCw, ShieldCheck, XCircle } from "lucide-react";

type VerificationState = "not_started" | "pending" | "verified" | "rejected";
type VerificationSnapshot =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; state: VerificationState; missing: string[]; workspaceType: "personal" | "organization"; reviewReason: string | null };

type Requirement = {
  key: string;
  remaining: string;
  complete: string;
  href: string;
  action: string;
};

const ACCOUNT_HREF = "/me?view=account";

function isVerificationState(value: unknown): value is VerificationState {
  return value === "not_started" || value === "pending" || value === "verified" || value === "rejected";
}

function requirementsFor(type: "personal" | "organization", workspaceId: string): Requirement[] {
  const identityHref = `/me/workspaces?view=identity&workspace=${encodeURIComponent(workspaceId)}`;
  const common: Requirement[] = [
    { key: "تأیید شماره موبایل", remaining: "شماره موبایلت هنوز تأیید نشده", complete: "شماره موبایلت تأیید شده", href: ACCOUNT_HREF, action: "تأیید موبایل" },
    { key: "تأیید ایمیل", remaining: "ایمیلت هنوز تأیید نشده", complete: "ایمیلت تأیید شده", href: ACCOUNT_HREF, action: "تأیید ایمیل" },
  ];
  if (type === "organization") {
    return [
      ...common,
      { key: "نام مجموعه", remaining: "اسم مجموعه‌ات هنوز ثبت نشده", complete: "اسم مجموعه‌ات ثبت شده", href: identityHref, action: "ثبت نام مجموعه" },
      { key: "نوع مجموعه", remaining: "نوع مجموعه‌ات هنوز مشخص نشده", complete: "نوع مجموعه‌ات مشخص شده", href: identityHref, action: "تعیین نوع مجموعه" },
      { key: "شهر مجموعه", remaining: "شهر مجموعه‌ات هنوز ثبت نشده", complete: "شهر مجموعه‌ات ثبت شده", href: identityHref, action: "ثبت شهر مجموعه" },
    ];
  }
  return [
    ...common,
    { key: "نام", remaining: "نامت رو هنوز کامل نکردی", complete: "نامت ثبت شده", href: ACCOUNT_HREF, action: "تکمیل نام" },
    { key: "استان و شهر", remaining: "استان و شهرت رو هنوز تکمیل نکردی", complete: "استان و شهرت تکمیل شده", href: ACCOUNT_HREF, action: "تکمیل شهر" },
  ];
}

export function CampaignCreatorVerificationGate({
  workspaceId,
  enabled,
  allowSubmissionForReview = false,
  children,
}: {
  workspaceId: string | null;
  enabled: boolean;
  allowSubmissionForReview?: boolean;
  children: React.ReactNode;
}) {
  const [snapshot, setSnapshot] = useState<VerificationSnapshot>({ status: "loading" });
  const [retry, setRetry] = useState(0);
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (!enabled || !workspaceId) return;
    const controller = new AbortController();
    void fetch(`/api/me/creator-verification?workspaceId=${encodeURIComponent(workspaceId)}`, {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || data.ok !== true || !isVerificationState(data.state) || data.workspace?.id !== workspaceId) {
          throw new Error(typeof data.message === "string" ? data.message : "وضعیت احراز این هویت در دسترس نیست.");
        }
        return {
          status: "ready" as const,
          state: data.state as VerificationState,
          missing: Array.isArray(data.missing) ? data.missing.filter((item: unknown): item is string => typeof item === "string").slice(0, 12) : [],
          workspaceType: data.workspace?.type === "organization" ? "organization" as const : "personal" as const,
          reviewReason: typeof data.reviewReason === "string" ? data.reviewReason.trim().slice(0, 600) || null : null,
        };
      })
      .then((data) => {
        if (!controller.signal.aborted) setSnapshot(data);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setSnapshot({ status: "error", message: error instanceof Error ? error.message : "بررسی احراز سازنده ناموفق بود." });
        }
      });
    return () => controller.abort();
  }, [enabled, workspaceId, retry]);

  if (!enabled) return <>{children}</>;

  const identityMissing = !workspaceId;
  const isReady = !identityMissing && snapshot.status === "ready";
  const missing = isReady && snapshot.status === "ready" ? snapshot.missing : [];
  const verified = isReady && snapshot.status === "ready" && snapshot.state === "verified";
  const isVerified = verified && missing.length === 0;
  const isPending = isReady && snapshot.status === "ready" && snapshot.state === "pending";
  const rejected = isReady && snapshot.status === "ready" && snapshot.state === "rejected";
  const reviewReason = isReady && snapshot.status === "ready" ? snapshot.reviewReason : null;
  const requirements = isReady && snapshot.status === "ready" && workspaceId ? requirementsFor(snapshot.workspaceType, workspaceId) : [];
  const completeCount = requirements.filter((item) => !missing.includes(item.key)).length;
  const actionPossible = isReady && snapshot.status === "ready" && !verified && !isPending && missing.length === 0;

  function refreshVerification() {
    setActionError("");
    setSnapshot({ status: "loading" });
    setRetry((value) => value + 1);
  }

  async function requestVerification() {
    if (!workspaceId || !actionPossible || sending) return;
    setActionError("");
    setSending(true);
    try {
      const response = await fetch("/api/me/creator-verification", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.ok !== true) {
        if (Array.isArray(data.missing) && data.missing.length) setRetry((value) => value + 1);
        throw new Error(typeof data.message === "string" ? data.message : "ارسال درخواست احراز انجام نشد.");
      }
      setSnapshot({ status: "ready", state: "pending", missing: [], workspaceType: snapshot.status === "ready" ? snapshot.workspaceType : "personal", reviewReason: null });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "ارسال درخواست احراز انجام نشد.");
    } finally {
      setSending(false);
    }
  }

  if (allowSubmissionForReview) {
    return (
      <div className="space-y-4">
        {!isVerified && workspaceId ? (
          <section role="status" aria-live="polite" className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-right text-xs font-bold leading-7 text-amber-950 sm:px-5">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-amber-700" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black">ثبت همراهی برای بررسی آزاد است</p>
                <p className="mt-1">
                  فرم را تکمیل کن و همراهی را برای بررسی بفرست. انتشار عمومی و فعال‌سازی پرداخت، بعد از تأیید احراز سازنده و سایر شرایط لازم انجام می‌شود.
                </p>
                {snapshot.status === "ready" ? (
                  <p className="mt-2 text-amber-800">
                    {isPending
                      ? "درخواست احراز این هویت در انتظار تأیید مدیریت است."
                      : rejected
                        ? "درخواست احراز قبلی رد شده و نیاز به بررسی دوباره دارد."
                        : missing.length
                          ? `برای تأیید احراز، ${missing.join("، ")} را تکمیل کن.`
                          : "اطلاعات احراز تکمیل شده و می‌توانی درخواست تأیید ثبت کنی."}
                  </p>
                ) : snapshot.status === "error" ? (
                  <p className="mt-2 text-amber-800">وضعیت احراز فعلاً دریافت نشد؛ این مشکل مانع ارسال همراهی برای بررسی نیست.</p>
                ) : null}
                {actionError ? <p className="mt-2 text-rose-700">{actionError}</p> : null}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link href={snapshot.status === "ready" && snapshot.workspaceType === "organization"
                    ? `/me/workspaces?view=identity&workspace=${encodeURIComponent(workspaceId)}`
                    : ACCOUNT_HREF} className="inline-flex min-h-9 items-center rounded-xl border border-amber-300 bg-white px-3 text-[11px] font-black text-amber-900 transition hover:bg-amber-100">
                    تکمیل اطلاعات احراز
                  </Link>
                  {actionPossible ? (
                    <button type="button" disabled={sending} onClick={() => void requestVerification()} className="inline-flex min-h-9 cursor-pointer items-center rounded-xl bg-violet-700 px-3 text-[11px] font-black text-white disabled:opacity-50">
                      {sending ? "در حال ارسال…" : "ارسال درخواست احراز"}
                    </button>
                  ) : snapshot.status === "error" ? (
                    <button type="button" onClick={refreshVerification} className="inline-flex min-h-9 cursor-pointer items-center rounded-xl border border-amber-300 bg-white px-3 text-[11px] font-black text-amber-900">
                      بررسی دوباره احراز
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        ) : null}
        {children}
      </div>
    );
  }

  return (
    <div className="relative isolate">
      <div
        inert={!isVerified}
        aria-hidden={!isVerified}
        className={!isVerified ? "pointer-events-none select-none blur-[3px] opacity-45 transition" : "transition"}
      >
        {children}
      </div>

      {!isVerified ? (
        <div className="absolute inset-0 z-20 flex items-start justify-center rounded-[2rem] bg-white/20 px-3 pb-5 pt-5 backdrop-blur-[1px] sm:px-5 sm:pt-8">
          <section role="status" aria-live="polite" className="w-full max-w-xl rounded-[26px] border border-violet-200/90 bg-white/95 p-4 text-right shadow-[0_20px_65px_rgba(76,29,149,0.16)] sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700">
                {identityMissing ? <ShieldCheck className="h-5 w-5" /> : snapshot.status === "loading" ? <Loader2 className="h-5 w-5 animate-spin" /> : snapshot.status === "error" ? <AlertCircle className="h-5 w-5" /> : missing.length ? <AlertCircle className="h-5 w-5" /> : isPending ? <Clock3 className="h-5 w-5" /> : rejected ? <XCircle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-black leading-7 text-slate-900 sm:text-lg">
                  {identityMissing
                    ? "اول مشخص کن همراهی رو به نام چه کسی ثبت می‌کنی"
                    : snapshot.status === "loading"
                      ? "داریم وضعیت احرازت رو بررسی می‌کنیم"
                      : snapshot.status === "error"
                        ? "فعلاً نتونستیم وضعیت احرازت رو بگیریم"
                        : missing.length
                          ? `هنوز ${missing.length.toLocaleString("fa-IR")} مورد از اطلاعاتت مونده`
                          : isPending
                            ? "اطلاعاتت کامله؛ فقط تأیید مدیریت مونده"
                            : rejected
                              ? "درخواست احرازت تأیید نشده؛ می‌تونی دوباره اقدام کنی"
                              : "اطلاعاتت کامله؛ فقط درخواست احراز مونده"}
                </h2>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                  {identityMissing
                    ? "از بخش «انتشار به نام» بالای فرم، حساب شخصی یا مجموعه‌ات رو انتخاب کن."
                    : snapshot.status === "loading"
                      ? "اطلاعات همین حساب رو بررسی می‌کنیم تا موارد باقی‌مونده رو دقیق بگیم."
                      : snapshot.status === "error"
                        ? "چیزی درباره ناقص بودن اطلاعاتت حدس نمی‌زنیم؛ دوباره بررسی کن."
                        : missing.length
                          ? "برای باز شدن فرم همراهی، موارد زیر رو تکمیل کن و بعد درخواست احراز رو بفرست."
                          : isPending
                            ? "درخواستت ثبت شده و منتظر بررسی ادمینه. بعد از تأیید، فرم برات باز می‌شه."
                            : rejected
                              ? "دلیل مدیریت رو بررسی کن و بعد از رفع مشکل، درخواستت رو دوباره بفرست."
                              : "موارد اولیه آماده‌ست. درخواست احراز رو بفرست تا مدیریت بررسی کنه."}
                </p>
              </div>
            </div>

            {isReady ? (
              <div className="mt-5 rounded-2xl border border-violet-100 bg-violet-50/55 p-3.5 sm:p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-black text-slate-800">وضعیت تکمیل اطلاعاتت</p>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-black text-violet-700 ring-1 ring-violet-100">
                    {completeCount.toLocaleString("fa-IR")} از {requirements.length.toLocaleString("fa-IR")} تکمیل شده
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-violet-100" role="progressbar" aria-label="میزان تکمیل اطلاعات" aria-valuenow={completeCount} aria-valuemin={0} aria-valuemax={requirements.length}>
                  <div className="h-full rounded-full bg-violet-600 transition-all" style={{ width: `${requirements.length ? completeCount / requirements.length * 100 : 0}%` }} />
                </div>
                <ul className="mt-3 grid gap-2">
                  {requirements.map((item) => {
                    const incomplete = missing.includes(item.key);
                    return (
                      <li key={item.key} className={`flex min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 ${incomplete ? "border-amber-200 bg-white" : "border-transparent bg-white/65"}`}>
                        {incomplete ? <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />}
                        <span className={`min-w-0 flex-1 text-xs font-bold leading-6 ${incomplete ? "text-slate-800" : "text-slate-500"}`}>
                          {incomplete ? item.remaining : item.complete}
                        </span>
                        {incomplete ? <Link href={item.href} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-violet-50 px-3 text-[11px] font-black text-violet-700 transition hover:bg-violet-100">
                          {item.action} <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link> : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            {rejected && reviewReason ? (
              <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold leading-7 text-rose-800">
                <strong>دلیل اعلام‌شده از طرف مدیریت:</strong> {reviewReason}
              </p>
            ) : null}

            {isReady && missing.length === 0 ? (
              <div className={`mt-4 rounded-xl px-4 py-3 text-xs font-bold leading-6 ${isPending ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
                {isPending ? "گام باقی‌مونده: تأیید درخواست احراز توسط مدیریت رواج." : rejected ? "گام بعدی: بعد از رفع ایراد اعلام‌شده، درخواست احراز رو دوباره ارسال کن." : "گام بعدی: ارسال درخواست احراز سازنده برای بررسی."}
              </div>
            ) : null}

            {snapshot.status === "error" && !identityMissing ? (
              <p className="mt-4 rounded-xl bg-rose-50 p-3 text-xs font-bold leading-6 text-rose-700">{snapshot.message}</p>
            ) : null}
            {actionError ? <p className="mt-3 rounded-xl bg-rose-50 p-3 text-xs font-bold leading-6 text-rose-700">{actionError}</p> : null}

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {identityMissing ? (
                <a href="#campaign-publisher-identity" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800">انتخاب هویت منتشرکننده</a>
              ) : snapshot.status === "error" ? (
                <button type="button" onClick={refreshVerification} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800">
                  <RefreshCw className="h-4 w-4" /> بررسی دوباره
                </button>
              ) : actionPossible ? (
                <button type="button" disabled={sending} onClick={() => void requestVerification()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-wait disabled:opacity-50">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                  {sending ? "در حال ارسال…" : rejected ? "ارسال دوباره درخواست احراز" : "ارسال درخواست احراز سازنده"}
                </button>
              ) : isReady ? (
                <button type="button" onClick={refreshVerification} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800">
                  <RefreshCw className="h-4 w-4" /> {isPending ? "بررسی نتیجه درخواست" : "بررسی دوباره اطلاعات"}
                </button>
              ) : null}
              {isReady ? <Link href={ACCOUNT_HREF} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-700 transition hover:bg-violet-50">
                حساب من
              </Link> : null}
            </div>
            {isReady ? <p className="mt-4 text-[11px] font-bold leading-6 text-slate-500">تکمیل این موارد برای ثبت همراهی است. برای دریافت وجه، تأیید حساب تسویه هم جداگانه لازم است.</p> : null}
          </section>
        </div>
      ) : null}
    </div>
  );
}
