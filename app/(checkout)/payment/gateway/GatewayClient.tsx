"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CreditCard, EyeOff, Globe2, Loader2, MapPin, ShieldCheck, Truck, UserRound, WalletCards, X } from "lucide-react";
import { IRAN_PROVINCES, citiesForProvince } from "@/lib/iran-locations";
import { BeautifulLocationSelect } from "@/components/forms/BeautifulLocationSelect";
import { planWalletPayment } from "@/lib/wallet/allocation";

type SavedAddress = {
  id: string;
  label: string;
  recipientName: string;
  recipientPhone: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
  isDefault: boolean;
};

export type GatewayInitialParams = {
  amount?: string;
  title?: string;
  order?: string;
  campaign?: string;
  reward?: string;
  need?: string;
  purpose?: string;
  attempt?: string;
};

export default function GatewayClient({ initialParams }: { initialParams: GatewayInitialParams }) {
  const amount = initialParams.amount || "۵۲۰,۰۰۰ تومان";
  const title = initialParams.title || "پرداخت سفارش رواج";
  const orderReference = initialParams.order || "";
  const campaignSlug = initialParams.campaign || "";
  const rewardId = initialParams.reward || "";
  const needSlug = initialParams.need || "";
  const purpose = initialParams.purpose || "";
  const topupAttempt = initialParams.attempt || "";
  const isWalletTopup = purpose === "wallet_topup";
  const invalidTarget = !campaignSlug && !needSlug && !isWalletTopup;
  const [verifiedAmount, setVerifiedAmount] = useState(amount);
  const [verifiedTitle, setVerifiedTitle] = useState(title);
  const [loading, setLoading] = useState<"" | "success" | "failed">("");
  const [privacyMode, setPrivacyMode] = useState<"public" | "display_name" | "anonymous">("anonymous");
  const [hideAmount, setHideAmount] = useState(false);
  const [publicDisplayName, setPublicDisplayName] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [shippingProvince, setShippingProvince] = useState("");
  const [shippingCity, setShippingCity] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [addressMode, setAddressMode] = useState<"saved" | "new">("new");
  const [selectedSavedAddressId, setSelectedSavedAddressId] = useState("");
  const [addressLabel, setAddressLabel] = useState("آدرس ارسال");
  const [saveShippingAddress, setSaveShippingAddress] = useState(false);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [rewardInfo, setRewardInfo] = useState<{ title: string; kind: string; requiresShipping: boolean; addressRequired: boolean; deliveryEstimate?: string | null; isOpenSupport?: boolean; minimumAmount?: number | null; baseAmount?: number; shippingCost?: number; perUserLimit?: number | null; pickupInstructions?: string | null } | null>(null);
  const [error, setError] = useState(() => invalidTarget ? "پرداخت فقط از صفحه یک نیاز یا همراهی قابل شروع است." : "");
  const [gateways, setGateways] = useState<Array<{ key: string; displayName: string; description: string | null; brand: string | null; mode?: "sandbox" | "live" }>>([]);
  const [gatewayError, setGatewayError] = useState("");
  const [selectedGateway, setSelectedGateway] = useState("");
  const [gatewaysLoading, setGatewaysLoading] = useState(!invalidTarget);
  const [useWallet, setUseWallet] = useState(false);
  const [walletAllowed, setWalletAllowed] = useState(!campaignSlug);
  const [wallet, setWallet] = useState<{ cashBalance: number; bonusBalance: number; reservedCash: number; reservedBonus: number; availableTotal: number } | null>(null);
  const [walletLoading, setWalletLoading] = useState(!invalidTarget);
  const retryableAttempt = useRef<{ decision: "success" | "failed"; key: string; payload: string } | null>(null);

  useEffect(() => {
    if (invalidTarget) {
      return;
    }
    const gatewayQuery = campaignSlug ? `?campaign=${encodeURIComponent(campaignSlug)}` : "";
    fetch(`/api/payment-gateways${gatewayQuery}`, { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "درگاه‌های پرداخت دریافت نشدند.");
        const available = data.gateways ?? [];
        setGateways(available);
        setSelectedGateway(available[0]?.key ?? "");
      })
      .catch((cause) => setGatewayError(cause instanceof Error ? cause.message : "درگاه‌های پرداخت دریافت نشدند."))
      .finally(() => setGatewaysLoading(false));
  }, [campaignSlug, invalidTarget]);

  useEffect(() => {
    if (invalidTarget) return;
    const controller = new AbortController();
    fetch("/api/me/wallet", { credentials: "include", cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "موجودی کیف پول دریافت نشد.");
        setWallet(data.wallet ?? null);
      })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setWalletLoading(false); });
    return () => controller.abort();
  }, [invalidTarget]);

  useEffect(() => {
    if (!campaignSlug || !rewardId) return;
    fetch(`/api/hamrahi/${encodeURIComponent(campaignSlug)}/checkout?reward=${encodeURIComponent(rewardId)}`, { credentials: "include" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "اطلاعات هدیه دریافت نشد.");
        setRewardInfo(data.reward ?? null);
        const canUseWallet = data.walletAllowed !== false;
        setWalletAllowed(canUseWallet);
        if (!canUseWallet) setUseWallet(false);
        const addresses = Array.isArray(data.savedAddresses) ? data.savedAddresses as SavedAddress[] : data.savedAddress ? [data.savedAddress as SavedAddress] : [];
        setSavedAddresses(addresses);
        const saved = addresses.find((item) => item.isDefault) ?? addresses[0] ?? null;
        if (saved) {
          setAddressMode("saved");
          setSelectedSavedAddressId(saved.id);
          setRecipientName(saved.recipientName ?? "");
          setRecipientPhone(saved.recipientPhone ?? "");
          setShippingProvince(saved.province ?? "");
          setShippingCity(saved.city ?? "");
          setShippingAddress(saved.address ?? "");
          setPostalCode(saved.postalCode ?? "");
        } else if (data.reward?.requiresShipping) {
          setAddressMode("new");
          setSaveShippingAddress(true);
          setAddressModalOpen(true);
        }
        if (typeof data.reward?.amount === "number") setVerifiedAmount(`${data.reward.amount.toLocaleString("fa-IR")} تومان`);
        if (data.campaign?.title && data.reward?.title) setVerifiedTitle(`همراهی ${data.campaign.title} — ${data.reward.title}`);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "اطلاعات هدیه دریافت نشد."));
  }, [campaignSlug, rewardId]);

  const totalAmountNumber = Number(verifiedAmount.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, "")) || 0;
  const walletPlan = planWalletPayment(totalAmountNumber, wallet ?? { cashBalance: 0, bonusBalance: 0, reservedCash: 0, reservedBonus: 0 }, useWallet && walletAllowed && !isWalletTopup);
  const successNeedsGateway = isWalletTopup || walletPlan.gatewayAmount > 0;

  function applySavedAddress(address: SavedAddress) {
    setAddressMode("saved");
    setSelectedSavedAddressId(address.id);
    setRecipientName(address.recipientName);
    setRecipientPhone(address.recipientPhone);
    setShippingProvince(address.province);
    setShippingCity(address.city);
    setShippingAddress(address.address);
    setPostalCode(address.postalCode);
    setSaveShippingAddress(false);
  }

  function confirmNewAddress() {
    const normalizedPhone = recipientPhone.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, "");
    const normalizedPostal = postalCode.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, "");
    if (recipientName.trim().length < 3) return setError("نام گیرنده را کامل وارد کن.");
    if (!/^(?:98|0)?9\d{9}$/.test(normalizedPhone)) return setError("شماره همراه گیرنده معتبر نیست.");
    if (!shippingProvince || !shippingCity) return setError("استان و شهر تحویل را انتخاب کن.");
    if (shippingAddress.trim().length < 10) return setError("نشانی تحویل را کامل وارد کن.");
    if (normalizedPostal.length !== 10) return setError("کد پستی ۱۰ رقمی برای ارسال پستی الزامی است.");
    setAddressMode("new");
    setSelectedSavedAddressId("");
    setError("");
    setAddressModalOpen(false);
  }

  async function pay(decision: "success" | "failed") {
    if (invalidTarget) { setError("پرداخت فقط از صفحه یک نیاز یا همراهی قابل شروع است."); return; }
    const decisionNeedsGateway = decision === "failed" || successNeedsGateway;
    if (decisionNeedsGateway && !selectedGateway) { setError("برای بخش بانکی پرداخت، یک درگاه انتخاب کن."); return; }
    if (decision === "success" && rewardInfo?.isOpenSupport) {
      const requestedAmount = Number(verifiedAmount.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, ""));
      if (requestedAmount < Number(rewardInfo.minimumAmount ?? 0)) { setError(`مبلغ حمایت آزاد باید حداقل ${Number(rewardInfo.minimumAmount ?? 0).toLocaleString("fa-IR")} تومان باشد.`); return; }
    }
    if (decision === "success" && rewardInfo?.requiresShipping) {
      if (recipientName.trim().length < 3) { setError("نام گیرنده را کامل وارد کن."); return; }
      if (!/^(?:98|0)?9\d{9}$/.test(recipientPhone.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, ""))) { setError("شماره همراه گیرنده معتبر نیست."); return; }
      if (!shippingProvince || !shippingCity) { setError("استان و شهر تحویل را انتخاب کن."); return; }
      if (rewardInfo.addressRequired && shippingAddress.trim().length < 10) { setError("نشانی تحویل را کامل وارد کن."); return; }
      const normalizedPostal = postalCode.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, "");
      if (normalizedPostal.length !== 10) { setError("کد پستی ۱۰ رقمی برای ارسال پستی الزامی است."); return; }
    }
    const payload = JSON.stringify({ decision, attemptToken: topupAttempt || undefined, purpose: isWalletTopup ? "wallet_topup" : undefined, useWallet: useWallet && walletAllowed && !isWalletTopup, gatewayKey: selectedGateway || undefined, amountLabel: verifiedAmount, title: verifiedTitle, orderReference, campaignSlug, rewardId, needSlug, privacyMode, hideAmount, publicDisplayName, recipientName, recipientPhone, shippingProvince, shippingCity, shippingAddress, postalCode, saveShippingAddress, savedAddressId: addressMode === "saved" ? selectedSavedAddressId : undefined, addressLabel });
    // A deliberate new decision/body gets a fresh key. Only an ambiguous network
    // retry reuses the same key, so a lost response cannot create a duplicate.
    const previous = retryableAttempt.current;
    const attemptKey = previous?.decision === decision && previous.payload === payload
      ? previous.key
      : isWalletTopup && topupAttempt ? topupAttempt : crypto.randomUUID();
    retryableAttempt.current = { decision, key: attemptKey, payload };
    setLoading(decision);
    setError("");
    let responseReceived = false;
    try {
      let deviceId = window.localStorage.getItem("ravaj-device-id");
      if (!deviceId) { deviceId = crypto.randomUUID(); window.localStorage.setItem("ravaj-device-id", deviceId); }
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": attemptKey, "X-Device-Id": deviceId },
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
              <p className="text-sm font-black text-slate-900">{isWalletTopup ? "شارژ کیف پول" : "انتخاب روش پرداخت"}</p>
              <p className="text-[11px] font-bold text-amber-600">{isWalletTopup ? "پس از تأیید پرداخت، موجودی نقدی افزایش می‌یابد" : walletAllowed ? "می‌توانی از کیف پول و درگاه به‌صورت ترکیبی استفاده کنی" : "در این پرداخت فقط درگاه‌های قابل استفاده نمایش داده می‌شوند"}</p>
            </div>
          </div>
          <ShieldCheck className="h-6 w-6 text-emerald-500" />
        </div>

        {!isWalletTopup ? (
          <section className="mt-5 rounded-2xl border border-violet-100 bg-violet-50/50 p-4" aria-labelledby="wallet-payment-title">
            <div className="flex items-start justify-between gap-3">
              <div><h2 id="wallet-payment-title" className="text-sm font-black text-slate-900">پرداخت با کیف پول</h2><p className="mt-1 text-[11px] font-bold text-slate-500">ابتدا اعتبار هدیه، سپس موجودی نقدی مصرف می‌شود.</p></div>
              {walletLoading ? <Loader2 className="h-5 w-5 animate-spin text-violet-600" /> : <span className="rounded-xl bg-white px-3 py-2 text-xs font-black text-violet-700">{Number(wallet?.availableTotal ?? 0).toLocaleString("fa-IR")} تومان</span>}
            </div>
            <label className="mt-3 flex cursor-pointer items-center justify-between rounded-2xl bg-white p-3 ring-1 ring-violet-100">
              <span className="text-xs font-black text-slate-700">استفاده از موجودی کیف پول</span>
              <input type="checkbox" checked={useWallet} onChange={(event) => setUseWallet(event.target.checked)} disabled={!walletAllowed || !wallet || wallet.availableTotal <= 0} className="h-4 w-4 accent-violet-700" />
            </label>
            {!walletAllowed ? <p className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-[11px] font-bold leading-6 text-amber-700">استفاده از موجودی کیف پول برای این همراهی تا آماده‌شدن تسویه عملیاتی در دسترس نیست؛ پرداخت از درگاه ادامه پیدا می‌کند.</p> : null}
            {useWallet ? <div className="mt-3 space-y-1 rounded-2xl bg-white px-3 py-2 text-[11px] font-bold text-slate-500 ring-1 ring-violet-100">
              <div className="flex justify-between"><span>اعتبار هدیه</span><span>{walletPlan.bonusAmount.toLocaleString("fa-IR")} تومان</span></div>
              <div className="flex justify-between"><span>موجودی نقدی</span><span>{walletPlan.cashAmount.toLocaleString("fa-IR")} تومان</span></div>
              <div className="flex justify-between border-t border-violet-100 pt-1 font-black text-violet-700"><span>سهم درگاه</span><span>{walletPlan.gatewayAmount.toLocaleString("fa-IR")} تومان</span></div>
            </div> : null}
          </section>
        ) : null}

        <section className="mt-5" aria-labelledby="gateway-selection-title">
          <h2 id="gateway-selection-title" className="text-sm font-black text-slate-900">{successNeedsGateway ? "درگاه موردنظر را انتخاب کن" : "پرداخت کامل از کیف پول"}</h2>
          {!successNeedsGateway ? (
            <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-black leading-6 text-emerald-700">
              موجودی کیف پول کل مبلغ را پوشش می‌دهد و نیازی به انتخاب درگاه نیست.
            </div>
          ) : gatewaysLoading ? (
            <div className="mt-3 flex items-center justify-center rounded-2xl border border-violet-100 p-5">
              <Loader2 className="h-5 w-5 animate-spin text-violet-700" />
            </div>
          ) : gatewayError ? (
            <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-black leading-6 text-rose-700">{gatewayError}</div>
          ) : gateways.length ? (
            <div className="mt-3 grid gap-2">
              {gateways.map((gateway) => {
                const selected = selectedGateway === gateway.key;
                return (
                  <label
                    key={gateway.key}
                    className={`cursor-pointer rounded-2xl border p-3 transition ${selected ? "border-violet-500 bg-violet-50 ring-4 ring-violet-50" : "border-slate-200 bg-white hover:border-violet-200"}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${selected ? "bg-violet-700 text-white" : "bg-slate-50 text-slate-500"}`}>
                        <CreditCard className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-black text-slate-900">{gateway.displayName}</span>
                        <span className="mt-1 block text-[11px] font-bold leading-5 text-slate-500">{gateway.description || "پرداخت امن از طریق درگاه انتخاب‌شده"}</span>
                      </span>
                      <input
                        type="radio"
                        name="gateway"
                        value={gateway.key}
                        checked={selected}
                        onChange={() => setSelectedGateway(gateway.key)}
                        className="h-4 w-4 accent-violet-700"
                      />
                    </div>
                  </label>
                );
              })}
            </div>
          ) : (
            <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-800">
              هیچ درگاه فعالی ثبت نشده است. مدیر سامانه می‌تواند درگاه‌های بانکی را از بخش «درگاه‌های پرداخت» اضافه و فعال کند.
            </div>
          )}
        </section>

        <div className="rounded-2xl bg-violet-50/70 p-4 text-center">
          <p className="text-xs font-black text-slate-500">مبلغ قابل پرداخت</p>
          <p className="mt-1 text-3xl font-black text-violet-700">{verifiedAmount}</p>
          {rewardInfo && !rewardInfo.isOpenSupport && Number(rewardInfo.shippingCost ?? 0) > 0 ? (
            <div className="mx-auto mt-2 max-w-xs rounded-xl bg-white/80 px-3 py-2 text-[11px] font-bold text-slate-500 ring-1 ring-violet-100">
              <div className="flex justify-between"><span>مبلغ سطح</span><span>{Number(rewardInfo.baseAmount ?? 0).toLocaleString("fa-IR")} تومان</span></div>
              <div className="mt-1 flex justify-between"><span>هزینه ارسال</span><span>{Number(rewardInfo.shippingCost ?? 0).toLocaleString("fa-IR")} تومان</span></div>
            </div>
          ) : null}
          {rewardInfo?.isOpenSupport ? <label className="mx-auto mt-3 block max-w-xs text-right text-xs font-black text-slate-600">مبلغ حمایت آزاد
            <input value={verifiedAmount.replace(/[^۰-۹0-9]/g, "")} onChange={(event) => { const digits = event.target.value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, "").slice(0, 10); setVerifiedAmount(digits ? `${Number(digits).toLocaleString("fa-IR")} تومان` : ""); }} inputMode="numeric" dir="ltr" className="mt-1 h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-center text-sm font-black outline-none focus:border-violet-400" />
            <span className="mt-1 block text-center text-[10px] font-bold text-slate-400">حداقل {Number(rewardInfo.minimumAmount ?? 0).toLocaleString("fa-IR")} تومان</span>
          </label> : null}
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
                <p className="mt-1 text-[11px] font-bold leading-5 text-slate-400">نشانی انتخاب‌شده روی سفارش و فاکتور ثبت می‌شود و فقط در اختیار سازنده و پشتیبانی است.</p>
                {savedAddresses.length ? (
                  <div className="mt-3 grid gap-2">
                    {savedAddresses.map((saved) => (
                      <button key={saved.id} type="button" onClick={() => applySavedAddress(saved)} className={`w-full rounded-2xl border p-3 text-right text-xs font-bold leading-6 transition ${addressMode === "saved" && selectedSavedAddressId === saved.id ? "border-violet-400 bg-violet-50 text-violet-800 ring-2 ring-violet-100" : "border-slate-200 bg-white text-slate-600"}`}>
                        <span className="flex items-center gap-2 font-black"><MapPin className="h-4 w-4" /> {saved.label}{saved.isDefault ? " — پیش‌فرض" : ""}</span>
                        <span className="mt-1 block">{saved.province}، {saved.city}، {saved.address}</span>
                        <span className="mt-1 block text-[10px] opacity-70">کد پستی: {saved.postalCode}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
                {addressMode === "new" && shippingAddress ? <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold leading-6 text-emerald-800"><span className="font-black">{addressLabel || "آدرس جدید"}:</span><br />{shippingProvince}، {shippingCity}، {shippingAddress}<br />کد پستی: {postalCode}</div> : null}
                <button type="button" onClick={() => { setAddressMode("new"); setSelectedSavedAddressId(""); if (addressMode === "saved") { setRecipientName(""); setRecipientPhone(""); setShippingProvince(""); setShippingCity(""); setShippingAddress(""); setPostalCode(""); setAddressLabel("آدرس ارسال"); } setSaveShippingAddress(true); setAddressModalOpen(true); }} className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-700 transition hover:bg-violet-50"><MapPin className="h-4 w-4" /> {addressMode === "new" && shippingAddress ? "ویرایش آدرس جدید" : "ثبت آدرس جدید"}</button>
                {rewardInfo.deliveryEstimate ? <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[11px] font-bold text-slate-500">زمان تحویل اعلام‌شده: {rewardInfo.deliveryEstimate}</p> : null}
                {rewardInfo.perUserLimit ? <p className="mt-2 text-[11px] font-bold text-slate-500">حداکثر خرید این سطح برای هر کاربر: {Number(rewardInfo.perUserLimit).toLocaleString("fa-IR")} سفارش</p> : null}
              </div>
            ) : rewardInfo ? (
              <div className="flex items-start gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 p-3 text-xs font-bold leading-6 text-emerald-700"><UserRound className="mt-0.5 h-4 w-4 shrink-0" /> {rewardInfo.kind === "physical" ? `این هدیه حضوری تحویل می‌شود و نیازی به آدرس پستی ندارد. ${rewardInfo.pickupInstructions || "جزئیات تحویل پس از هماهنگی اعلام می‌شود."}` : `این هدیه ${rewardInfo.kind === "digital" ? "دیجیتال" : rewardInfo.kind === "service" ? "خدمت" : "غیرفیزیکی"} است و نیازی به آدرس پستی ندارد.`}</div>
            ) : null}
          </div>
        ) : null}

        {error ? <p role="alert" className="mt-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-black leading-6 text-rose-600">{error}</p> : null}

        <div className="mt-6 grid gap-3">
          <button
            type="button"
            onClick={() => pay("success")}
            disabled={loading !== "" || (successNeedsGateway && !selectedGateway) || invalidTarget}
            className="inline-flex h-13 items-center justify-center gap-2 rounded-2xl bg-violet-700 py-3.5 text-sm font-black text-white transition hover:bg-violet-800 disabled:opacity-60"
          >
            {loading === "success" ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
            {isWalletTopup
              ? "ادامه و شارژ کیف پول"
              : walletPlan.gatewayAmount === 0 && useWallet
                ? "پرداخت از کیف پول"
                : "ادامه و پرداخت"}
          </button>
        </div>

        <p className="mt-5 text-center text-[11px] font-bold leading-6 text-slate-400">
          درگاه‌های این صفحه از تنظیمات فعال سامانه خوانده می‌شوند؛ با اتصال هر درگاه بانکی جدید، همان‌جا به فهرست انتخاب اضافه می‌شود.
        </p>
      </section>
      {addressModalOpen && rewardInfo?.requiresShipping ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/55 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="ثبت آدرس تحویل">
          <div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-[2rem] border border-violet-100 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div><h2 className="text-lg font-black text-slate-950">آدرس جدید تحویل</h2><p className="mt-1 text-xs font-bold leading-6 text-slate-500">استان و شهر دقیقاً با همان فهرست تنظیمات حساب انتخاب می‌شوند.</p></div>
              <button type="button" onClick={() => setAddressModalOpen(false)} className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-500" aria-label="بستن"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-5 grid gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-right text-xs font-black text-slate-600">نام گیرنده<input value={recipientName} onChange={(event) => setRecipientName(event.target.value)} maxLength={120} placeholder="نام و نام خانوادگی گیرنده" className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold outline-none focus:border-violet-400" /></label>
                <label className="text-right text-xs font-black text-slate-600">شماره همراه<input value={recipientPhone} onChange={(event) => setRecipientPhone(event.target.value)} maxLength={30} placeholder="۰۹۱۲۱۲۳۴۵۶۷" dir="ltr" className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-right text-sm font-bold outline-none focus:border-violet-400" /></label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <BeautifulLocationSelect label="استان" icon={MapPin} value={shippingProvince} options={IRAN_PROVINCES} placeholder="استان را انتخاب کن" onChange={(province) => { setShippingProvince(province); setShippingCity(""); }} />
                <BeautifulLocationSelect label="شهر" icon={Globe2} value={shippingCity} options={citiesForProvince(shippingProvince)} placeholder={shippingProvince ? "شهر را انتخاب کن" : "ابتدا استان را انتخاب کن"} disabled={!shippingProvince} onChange={setShippingCity} />
              </div>
              {rewardInfo.addressRequired ? <label className="text-right text-xs font-black text-slate-600">نشانی کامل<textarea value={shippingAddress} onChange={(event) => setShippingAddress(event.target.value)} maxLength={800} rows={3} placeholder="خیابان، کوچه، پلاک، واحد و توضیحات تحویل" className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm font-bold leading-7 outline-none focus:border-violet-400" /></label> : null}
              <label className="text-right text-xs font-black text-slate-600">کد پستی <span className="text-rose-500">*</span><input value={postalCode} onChange={(event) => setPostalCode(event.target.value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, "").slice(0, 10))} maxLength={10} placeholder="کد پستی ۱۰ رقمی" dir="ltr" inputMode="numeric" className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-right text-sm font-bold outline-none focus:border-violet-400" /></label>
              {saveShippingAddress ? <label className="text-right text-xs font-black text-slate-600">نام آدرس<input value={addressLabel} onChange={(event) => setAddressLabel(event.target.value.slice(0, 80))} maxLength={80} placeholder="مثلاً خانه یا محل کار" className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold outline-none focus:border-violet-400" /></label> : null}
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-600"><input type="checkbox" checked={saveShippingAddress} onChange={(event) => setSaveShippingAddress(event.target.checked)} className="accent-violet-700" /> این آدرس در دفترچه آدرس‌های حساب من ذخیره شود</label>
              <button type="button" onClick={confirmNewAddress} className="h-12 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white">انتخاب این آدرس</button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
