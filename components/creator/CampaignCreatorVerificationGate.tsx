"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock3, Loader2, RefreshCw, ShieldCheck, XCircle } from "lucide-react";

type VerificationState = "not_started" | "pending" | "verified" | "rejected";
type VerificationSnapshot =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; state: VerificationState; missing: string[]; workspaceType: "personal" | "organization" | null };

function isVerificationState(value: unknown): value is VerificationState {
  return value === "not_started" || value === "pending" || value === "verified" || value === "rejected";
}

export function CampaignCreatorVerificationGate({
  workspaceId,
  enabled,
  children,
}: {
  workspaceId: string | null;
  enabled: boolean;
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

  const isVerified = snapshot.status === "ready" && snapshot.state === "verified";
  const isPending = snapshot.status === "ready" && snapshot.state === "pending";
  const rejected = snapshot.status === "ready" && snapshot.state === "rejected";
  const missing = snapshot.status === "ready" ? snapshot.missing : [];
  const needWorkspaceDetails = missing.some((item) => /مجموعه/.test(item));
  const editHref = needWorkspaceDetails && workspaceId
    ? `/me/workspaces?view=identity&workspace=${encodeURIComponent(workspaceId)}`
    : "/me?view=account";
  const actionPossible = snapshot.status === "ready" && !isVerified && !isPending && missing.length === 0;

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
      setSnapshot({ status: "ready", state: "pending", missing: [], workspaceType: snapshot.status === "ready" ? snapshot.workspaceType : null });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "ارسال درخواست احراز انجام نشد.");
    } finally {
      setSending(false);
    }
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
        <div className="absolute inset-0 z-20 flex items-start justify-center overflow-y-auto rounded-[2rem] bg-white/15 px-3 pb-5 pt-5 backdrop-blur-[1px] sm:px-5 sm:pt-8">
          <section
            role="status"
            aria-live="polite"
            className="w-full max-w-xl rounded-[26px] border border-violet-200/90 bg-white/95 p-5 text-right shadow-[0_20px_65px_rgba(76,29,149,0.16)] sm:p-7"
          >
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700">
                {snapshot.status === "loading" ? <Loader2 className="h-5 w-5 animate-spin" /> : snapshot.status === "error" ? <AlertCircle className="h-5 w-5" /> : isPending ? <Clock3 className="h-5 w-5" /> : rejected ? <XCircle className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-black leading-7 text-slate-900 sm:text-lg">
                  {snapshot.status === "loading"
                    ? "در حال بررسی شرایط ثبت همراهی"
                    : snapshot.status === "error"
                      ? "بررسی احراز سازنده ممکن نیست"
                      : isPending
                        ? "درخواست احراز سازنده در حال بررسی است"
                        : rejected
                          ? "احراز سازنده نیاز به اصلاح دارد"
                          : "برای ثبت همراهی، احراز سازنده را تکمیل کن"}
                </h2>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                  {isPending
                    ? "درخواست این هویت ارسال شده است. بعد از تأیید، فرم ثبت همراهی فعال می‌شود."
                    : "تا تکمیل و تأیید احراز این هویت، فرم همراهی غیرفعال است."}
                </p>
              </div>
            </div>

            {missing.length > 0 ? (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
                <p className="text-xs font-black text-amber-900">اطلاعاتی که باید تکمیل کنی:</p>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {missing.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-xs font-bold text-amber-800">
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {snapshot.status === "ready" && !isPending ? (
              <p className="mt-4 text-xs font-semibold leading-6 text-slate-600">
                {missing.length
                  ? "اطلاعات بالا را تکمیل کن و سپس درخواست احراز سازنده را ارسال کن."
                  : rejected
                    ? "اطلاعات حساب را بررسی کن و درخواست احراز را دوباره ارسال کن."
                    : "اطلاعات پایه آماده است؛ درخواست احراز سازنده را ارسال کن تا بررسی شود."}
                دریافت وجه نیز به تأیید حساب تسویه نیاز دارد.
              </p>
            ) : null}

            {snapshot.status === "error" ? (
              <p className="mt-4 rounded-xl bg-rose-50 p-3 text-xs font-bold leading-6 text-rose-700">{snapshot.message}</p>
            ) : null}
            {actionError ? <p className="mt-3 rounded-xl bg-rose-50 p-3 text-xs font-bold leading-6 text-rose-700">{actionError}</p> : null}

            <div className="mt-5 flex flex-wrap gap-2.5">
              {snapshot.status === "error" ? (
                <button type="button" onClick={() => { setSnapshot({ status: "loading" }); setRetry((value) => value + 1); }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800">
                  <RefreshCw className="h-4 w-4" /> تلاش دوباره
                </button>
              ) : missing.length ? (
                <Link href={editHref} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800">
                  تکمیل اطلاعات حساب
                </Link>
              ) : actionPossible ? (
                <button type="button" disabled={sending} onClick={() => void requestVerification()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-wait disabled:opacity-50">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {sending ? "در حال ارسال…" : rejected ? "ارسال مجدد درخواست احراز" : "ارسال درخواست احراز"}
                </button>
              ) : null}
              {snapshot.status !== "loading" ? (
                <Link href="/me?view=account" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-700 transition hover:bg-violet-50">
                  مشاهده تنظیمات حساب
                </Link>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
