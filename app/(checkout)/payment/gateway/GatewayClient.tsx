"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, EyeOff, Loader2, ShieldCheck, Truck, UserRound, WalletCards, XCircle } from "lucide-react";

export default function GatewayClient() {
  const sp = useSearchParams();
  const amount = sp.get("amount") || "۵۲۰,۰۰۰ تومان";
  const title = sp.get("title") || "پرداخت سفارش رواج";
  const orderReference = sp.get("order") || "";
  const campaignSlug = sp.get("campaign") || "";
  const rewardId = sp.get("reward") || "";
  const needSlug = sp.get("need") || "";
  const invalidTarget = !campaignSlug && !needSlug;
  const [verifiedAmount, setVerifiedAmount] = useState(amount);
  const [verifiedTitle, setVerifiedTitle] = useState(title);
  const [loading, setLoading] = useState<"" | "success" | "failed">("");
  const [privacyMode, setPrivacyMode] = useState<"public" | "display_name" | "anonymous">("anonymous");
  const [hideAmount, setHideAmount] = useState(false);
  const [publicDisplayName, setPublicDisplayName] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [rewardInfo, setRewardInfo] = useState<{ title: string; kind: string; requiresShipping: boolean; addressRequired: boolean } | null>(null);
  const [error, setError] = useState(() => invalidTarget ? "پرداخت فقط از صفحه یک نیاز یا همراهی قابل شروع است." : "");
  const [gateways, setGateways] = useState<Array<{ key: string; displayName: string; provider: string; mode: string; description: string | null }>>([]);
  const [selectedGateway, setSelectedGateway] = useState("");
  const [gatewaysLoading, setGatewaysLoading] = useState(!invalidTarget);
  const retryableAttempt = useRef<{ decision: "success" | "failed"; key: string; payload: string } | null>(null);

  useEffect(() => {
    if (invalidTarget) {
      return;
    }
    fetch("/api/payment-gateways", { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "درگاه‌های مجاز دریافت نشد.");
        const available = data.gateways ?? [];
        setGateways(available);
        setSelectedGateway(available[0]?.key ?? "");
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "درگاه‌های مجاز دریافت نشد."))
      .finally(() => setGatewaysLoading(false));
  }, [invalidTarget]);

  useEffect(() => {
    if (!campaignSlug || !rewardId) return;
    fetch(`/api/hamrahi/${encodeURIComponent(campaignSlug)}/checkout?reward=${encodeURIComponent(rewardId)}`, { credentials: "include" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "اطلاعات هدیه دریافت نشد.");
        setRewardInfo(data.reward ?? null);
        if (typeof data.reward?.amount === "number") setVerifiedAmount(`${data.reward.amount.toLocaleString("fa-IR")} تومان`);
        if (data.campaign?.title && data.reward?.title) setVerifiedTitle(`همراهی ${data.campaign.title} — ${data.reward.title}`);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "اطلاعات هدیه دریافت نشد."));
  }, [campaignSlug, rewardId]);

  async function pay(decision: "success" | "failed") {
    if (invalidTarget) { setError("پرداخت فقط از صفحه یک نیاز یا همراهی قابل شروع است."); return; }
    if (!selectedGateway) { setError("ابتدا یک درگاه مجاز انتخاب کن."); return; }
    const payload = JSON.stringify({ decision, gatewayKey: selectedGateway, amountLabel: verifiedAmount, title: verifiedTitle, orderReference, campaignSlug, rewardId, needSlug, privacyMode, hideAmount, publicDisplayName, recipientName, recipientPhone, shippingAddress, postalCode });
    // A deliberate new decision/body gets a fresh key. Only an ambiguous network
    // retry reuses the same key, so a lost response cannot create a duplicate.
    const previous = retryableAttempt.current;
    const attemptKey = previous?.decision === decision && previous.payload === payload
      ? previous.key
      : crypto.randomUUID();
    retryableAttempt.current = { decision, key: attemptKey, payload };
    setLoading(decision);
    setError("");
    let responseReceived = false;
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": attemptKey },
        credentials: "include",
        body: payload,
      });
      responseReceived = true;
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "ثبت پرداخت ناموفق بود.");
      retryableAttempt.current = null;
      window.location.href = data.redirectTo || (decision === "success" ? "/payment/success" : "/payment/failed");
    } catch (cause) {
      // A real HTTP response is definitive; only fetch/network failures keep the
      // key for retry. Changing the decision or form body also creates a new key.
      if (responseReceived) retryableAttempt.current = null;
      setError(cause instanceof Error ? cause.message : "ثبت پرداخت ناموفق بود.");
      setLoading("");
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
              <p className="text-sm font-black text-slate-900">انتخاب درگاه پرداخت</p>
              <p className="text-[11px] font-bold text-amber-600">فقط درگاه‌های مجاز حساب شما نمایش داده می‌شوند</p>
            </div>
          </div>
          <ShieldCheck className="h-6 w-6 text-emerald-500" />
        </div>

        <section className="mt-5" aria-labelledby="gateway-selection-title">
          <h2 id="gateway-selection-title" className="text-sm font-black text-slate-900">درگاه موردنظر را انتخاب کن</h2>
          {gatewaysLoading ? <div className="mt-3 flex items-center justify-center rounded-2xl border border-violet-100 p-5"><Loader2 className="h-5 w-5 animate-spin text-violet-700" /></div> : gateways.length ? <div className="mt-3 grid gap-2">{gateways.map((gateway) => <label key={gateway.key} className={`cursor-pointer rounded-2xl border p-3 transition ${selectedGateway === gateway.key ? "border-violet-500 bg-violet-50 ring-4 ring-violet-50" : "border-slate-200 bg-white"}`}><div className="flex items-start gap-3"><input type="radio" name="gateway" value={gateway.key} checked={selectedGateway === gateway.key} onChange={() => setSelectedGateway(gateway.key)} className="mt-1 accent-violet-700" /><span className="min-w-0"><span className="flex flex-wrap items-center gap-2"><span className="font-black text-slate-900">{gateway.displayName}</span><span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-black text-amber-700">{gateway.mode === "sandbox" ? "آزمایشی" : "واقعی"}</span></span><span className="mt-1 block text-[11px] font-bold leading-5 text-slate-500">{gateway.description || "درگاه پرداخت رواج"}</span></span></div></label>)}</div> : <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-800">هیچ درگاه فعالی برای حساب شما تعریف نشده است. ادمین می‌تواند از بخش «درگاه‌های پرداخت» حساب تو را مجاز کند.</div>}
        </section>

        <div className="rounded-2xl bg-violet-50/70 p-4 text-center">
          <p className="text-xs font-black text-slate-500">مبلغ قابل پرداخت</p>
          <p className="mt-1 text-3xl font-black text-violet-700">{verifiedAmount}</p>
          <p className="mt-2 text-sm font-bold text-slate-600">{verifiedTitle}</p>
          {orderReference ? (
            <p className="mt-1 text-[11px] font-bold text-slate-400" dir="ltr">
              {orderReference}
            </p>
          ) : null}
        </div>

        {campaignSlug ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-violet-100 bg-violet-50/40 p-4">
              <div className="flex items-center gap-2 text-sm font-black text-slate-900"><EyeOff className="h-4 w-4 text-violet-600" /> حریم خصوصی نمایش حمایت</div>
              <div className="mt-3 grid gap-2 text-xs font-bold text-slate-600">
                {[
                  ["anonymous", "نمایش ناشناس"],
                  ["public", "نمایش نام حساب من"],
                  ["display_name", "نمایش فقط نام نمایشی"],
                ].map(([value, label]) => (
                  <label key={value} className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-violet-100">
                    <input type="radio" name="privacy" value={value} checked={privacyMode === value} onChange={() => setPrivacyMode(value as typeof privacyMode)} className="accent-violet-700" />
                    {label}
                  </label>
                ))}
              </div>
              {privacyMode === "display_name" ? <input value={publicDisplayName} onChange={(event) => setPublicDisplayName(event.target.value)} maxLength={80} placeholder="نامی که عمومی نمایش داده شود" className="mt-3 h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none focus:border-violet-400" /> : null}
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-600">
                <input type="checkbox" checked={hideAmount} onChange={(event) => setHideAmount(event.target.checked)} className="accent-violet-700" /> مبلغ حمایت من نمایش داده نشود
              </label>
            </div>

            {rewardInfo?.requiresShipping ? (
              <div className="rounded-2xl border border-violet-100 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-sm font-black text-slate-900"><Truck className="h-4 w-4 text-violet-600" /> اطلاعات تحویل هدیه فیزیکی</div>
                <p className="mt-1 text-[11px] font-bold leading-5 text-slate-400">این اطلاعات فقط در اختیار سازنده و تیم پشتیبانی قرار می‌گیرد.</p>
                <div className="mt-3 grid gap-2">
                  <input value={recipientName} onChange={(event) => setRecipientName(event.target.value)} maxLength={120} placeholder="نام و نام خانوادگی گیرنده" className="h-11 rounded-xl border border-slate-200 px-3 text-sm font-bold outline-none focus:border-violet-400" />
                  <input value={recipientPhone} onChange={(event) => setRecipientPhone(event.target.value)} maxLength={30} placeholder="شماره همراه گیرنده" dir="ltr" className="h-11 rounded-xl border border-slate-200 px-3 text-right text-sm font-bold outline-none focus:border-violet-400" />
                  {rewardInfo.addressRequired ? <textarea value={shippingAddress} onChange={(event) => setShippingAddress(event.target.value)} maxLength={800} rows={3} placeholder="نشانی کامل تحویل" className="rounded-xl border border-slate-200 p-3 text-sm font-bold outline-none focus:border-violet-400" /> : null}
                  <input value={postalCode} onChange={(event) => setPostalCode(event.target.value)} maxLength={20} placeholder="کد پستی (اختیاری)" dir="ltr" className="h-11 rounded-xl border border-slate-200 px-3 text-right text-sm font-bold outline-none focus:border-violet-400" />
                </div>
              </div>
            ) : rewardInfo ? (
              <div className="flex items-start gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 p-3 text-xs font-bold leading-6 text-emerald-700"><UserRound className="mt-0.5 h-4 w-4 shrink-0" /> این هدیه {rewardInfo.kind === "digital" ? "دیجیتال" : rewardInfo.kind === "service" ? "خدمت" : "غیرفیزیکی"} است و نیازی به آدرس پستی ندارد.</div>
            ) : null}
          </div>
        ) : null}

        {error ? <p role="alert" className="mt-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-black leading-6 text-rose-600">{error}</p> : null}

        <div className="mt-6 grid gap-3">
          <button
            type="button"
            onClick={() => pay("success")}
            disabled={loading !== "" || !selectedGateway || invalidTarget}
            className="inline-flex h-13 items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-black text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading === "success" ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
            تایید پرداخت
          </button>
          <button
            type="button"
            onClick={() => pay("failed")}
            disabled={loading !== "" || !selectedGateway || invalidTarget}
            className="inline-flex h-13 items-center justify-center gap-2 rounded-2xl border-2 border-rose-200 bg-white py-3.5 text-sm font-black text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
          >
            {loading === "failed" ? <Loader2 className="h-5 w-5 animate-spin" /> : <XCircle className="h-5 w-5" />}
            پرداخت ناموفق
          </button>
        </div>

        <p className="mt-5 text-center text-[11px] font-bold leading-6 text-slate-400">
          درگاه آزمایشی جابه‌جایی بانکی ندارد، اما برای آزمودن کامل سایت روی سفارش، ظرفیت، آمار و اعلان‌های آزمایشی اثر می‌گذارد.
        </p>
      </section>
    </main>
  );
}
