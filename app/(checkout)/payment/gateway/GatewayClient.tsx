"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CreditCard, EyeOff, Globe2, Loader2, MapPin, ShieldCheck, Truck, X } from "lucide-react";
import { IRAN_PROVINCES, citiesForProvince } from "@/lib/iran-locations";
import { BeautifulLocationSelect } from "@/components/forms/BeautifulLocationSelect";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { planWalletPayment } from "@/lib/wallet/allocation";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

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
  promotion?: string;
  plan?: string;
  cycle?: string;
  insight?: string;
  workspace?: string;
  purpose?: string;
  attempt?: string;
};

async function readJsonResponse(response: Response): Promise<Record<string, unknown>> {
  const body = await response.text();
  if (!body.trim()) return {};
  try {
    const parsed = JSON.parse(body) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

export default function GatewayClient({ initialParams }: { initialParams: GatewayInitialParams }) {
  const campaignSlug = initialParams.campaign || "";
  const rewardId = initialParams.reward || "";
  const needSlug = initialParams.need || "";
  const purpose = initialParams.purpose || "";
  const promotionOrderId = initialParams.promotion || "";
  const planKey = initialParams.plan || "";
  const billingCycle = initialParams.cycle === "yearly" ? "yearly" : "monthly";
  const insightSlug = initialParams.insight || "";
  const workspaceId = initialParams.workspace || "";
  const isPromotionPurchase = purpose === "promotion_purchase" && Boolean(promotionOrderId);
  const isSubscriptionPurchase = purpose === "subscription_payment" && Boolean(planKey);
  const isB2BPurchase = purpose === "b2b_purchase" && Boolean(insightSlug);
  const isRevenuePurchase = isPromotionPurchase || isSubscriptionPurchase || isB2BPurchase;
  const topupAttempt = initialParams.attempt || "";
  const amount = initialParams.amount || (campaignSlug || isRevenuePurchase ? "" : "۵۲۰,۰۰۰ تومان");
  const title = initialParams.title || (campaignSlug || isRevenuePurchase ? "" : "پرداخت سفارش رواج");
  const orderReference = initialParams.order || "";
  const isWalletTopup = purpose === "wallet_topup";
  const invalidTarget = !campaignSlug && !needSlug && !isWalletTopup && !isRevenuePurchase;
  const [verifiedAmount, setVerifiedAmount] = useState(amount);
  const [verifiedTitle, setVerifiedTitle] = useState(title);
  const [loading, setLoading] = useState<"" | "success" | "failed">("");
  const [revenueCheckoutLoading, setRevenueCheckoutLoading] = useState(isRevenuePurchase);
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
  const [rewardInfo, setRewardInfo] = useState<{ title: string; kind: string; requiresShipping: boolean; addressRequired: boolean; deliveryEstimate?: string | null; isOpenSupport?: boolean; amountEditable?: false; baseAmount?: number; shippingCost?: number; perUserLimit?: number | null; pickupInstructions?: string | null } | null>(null);
  const [error, setError] = useState(() => invalidTarget ? "هدف پرداخت معتبر نیست. پرداخت را از مسیر اصلی همان خدمت شروع کن." : "");
  const [gateways, setGateways] = useState<Array<{ key: string; displayName: string; description: string | null; brand: string | null; mode?: "sandbox" | "live" }>>([]);
  const [gatewayError, setGatewayError] = useState("");
  const [selectedGateway, setSelectedGateway] = useState("");
  const [gatewaysLoading, setGatewaysLoading] = useState(!invalidTarget);
  const [useWallet, setUseWallet] = useState(false);
  const [walletAllowed, setWalletAllowed] = useState(!campaignSlug && !isRevenuePurchase);
  const [wallet, setWallet] = useState<{ cashBalance: number; bonusBalance: number; reservedCash: number; reservedBonus: number; availableTotal: number } | null>(null);
  const [walletLoading, setWalletLoading] = useState(!invalidTarget && !isRevenuePurchase);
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
        const available = Array.isArray(data.gateways) ? [...data.gateways] : [];
        if (isWalletTopup) {
          try {
            const cardResponse = await fetch("/api/me/wallet/card-to-card", { credentials: "include", cache: "no-store" });
            if (cardResponse.ok) {
              const card = await cardResponse.json();
              if (card.available) available.push({
                key: "card-to-card",
                displayName: "کارت‌به‌کارت",
                description: "۱۵ دقیقه برای بارگذاری رسید؛ شارژ پس از تأیید ادمین",
                brand: null,
                mode: "live",
              });
            }
          } catch {}
        }
        setGateways(available);
        setSelectedGateway(available[0]?.key ?? "");
      })
      .catch((cause) => setGatewayError(cause instanceof Error ? cause.message : "درگاه‌های پرداخت دریافت نشدند."))
      .finally(() => setGatewaysLoading(false));
  }, [campaignSlug, invalidTarget, isWalletTopup]);

  useEffect(() => {
    if (invalidTarget || isRevenuePurchase) {
      return scheduleEffectTask(() => {
        setWalletLoading(false);
        setWalletAllowed(false);
      });
    }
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
  }, [invalidTarget, isRevenuePurchase]);

  useEffect(() => {
    if (!isRevenuePurchase) {
      return scheduleEffectTask(() => setRevenueCheckoutLoading(false));
    }
    const cancelInitialState = scheduleEffectTask(() => {
      setRevenueCheckoutLoading(true);
      setVerifiedAmount("");
      setVerifiedTitle("");
      setError("");
    });
    const query = new URLSearchParams({ purpose });
    if (promotionOrderId) query.set("promotion", promotionOrderId);
    if (planKey) { query.set("plan", planKey); query.set("cycle", billingCycle); }
    if (insightSlug) query.set("insight", insightSlug);
    if (workspaceId) query.set("workspaceId", workspaceId);
    const controller = new AbortController();
    fetch(`/api/me/revenue/checkout?${query.toString()}`, { credentials: "include", cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await readJsonResponse(response);
        if (!response.ok) throw new Error(typeof data.message === "string" ? data.message : "اطلاعات خرید دریافت نشد.");
        if (typeof data.amount === "number") setVerifiedAmount(`${data.amount.toLocaleString("fa-IR")} تومان`);
        if (typeof data.title === "string") setVerifiedTitle(data.title);
        setWalletAllowed(false);
        setUseWallet(false);
      })
      .catch((cause) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "اطلاعات خرید دریافت نشد."); })
      .finally(() => { if (!controller.signal.aborted) setRevenueCheckoutLoading(false); });
    return () => {
      cancelInitialState();
      controller.abort();
    };
  }, [billingCycle, insightSlug, isRevenuePurchase, planKey, promotionOrderId, purpose, workspaceId]);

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
  const successNeedsGateway = isRevenuePurchase || isWalletTopup || walletPlan.gatewayAmount > 0;
  const walletHasBalance = !walletLoading && Number(wallet?.availableTotal ?? 0) > 0;
  const showWalletSection = !isWalletTopup && walletAllowed && walletHasBalance;
  const campaignCheckoutLoading = Boolean(campaignSlug && rewardId && !rewardInfo && !error);
  const checkoutLoading = campaignCheckoutLoading || revenueCheckoutLoading;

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
    if (revenueCheckoutLoading) { setError("اطلاعات خرید هنوز از سرور تأیید نشده است؛ چند لحظه صبر کن."); return; }
    if (isRevenuePurchase && totalAmountNumber <= 0) { setError("مبلغ این خرید روی سرور معتبر نیست."); return; }
    if (invalidTarget) { setError("هدف پرداخت معتبر نیست. پرداخت را از مسیر اصلی همان خدمت شروع کن."); return; }
    if (campaignSlug && rewardId && !rewardInfo) { setError("مبلغ این سطح همراهی هنوز از سرور دریافت نشده است؛ چند لحظه دیگر دوباره تلاش کن."); return; }
    const decisionNeedsGateway = decision === "failed" || successNeedsGateway;
    if (decisionNeedsGateway && !selectedGateway) { setError("برای بخش بانکی پرداخت، یک درگاه انتخاب کن."); return; }
    if (decision === "success" && rewardInfo?.requiresShipping) {
      if (recipientName.trim().length < 3) { setError("نام گیرنده را کامل وارد کن."); return; }
      if (!/^(?:98|0)?9\d{9}$/.test(recipientPhone.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, ""))) { setError("شماره همراه گیرنده معتبر نیست."); return; }
      if (!shippingProvince || !shippingCity) { setError("استان و شهر تحویل را انتخاب کن."); return; }
      if (rewardInfo.addressRequired && shippingAddress.trim().length < 10) { setError("نشانی تحویل را کامل وارد کن."); return; }
      const normalizedPostal = postalCode.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, "");
      if (normalizedPostal.length !== 10) { setError("کد پستی ۱۰ رقمی برای ارسال پستی الزامی است."); return; }
    }
    if (isWalletTopup && selectedGateway === "card-to-card") {
      setLoading("success");
      setError("");
      try {
        const response = await fetch("/api/me/wallet/card-to-card", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ attemptToken: topupAttempt, amount: totalAmountNumber }),
        });
        const result = await readJsonResponse(response);
        if (!response.ok || typeof result.id !== "string") {
          throw new Error(typeof result.message === "string" ? result.message : "ساخت درخواست کارت‌به‌کارت ناموفق بود.");
        }
        window.location.href = `/payment/card-to-card/${encodeURIComponent(result.id)}`;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "شروع کارت‌به‌کارت ناموفق بود.");
        setLoading("");
      }
      return;
    }
    const manualCampaignTransfer = Boolean(campaignSlug && selectedGateway === "card-to-card" && !useWallet);
    const payload = JSON.stringify({ decision: manualCampaignTransfer ? "manual" : decision, attemptToken: topupAttempt || undefined, purpose: isWalletTopup || isRevenuePurchase ? purpose : undefined, workspaceId: isRevenuePurchase ? workspaceId || undefined : undefined, promotionOrderId: promotionOrderId || undefined, planKey: planKey || undefined, billingCycle: isSubscriptionPurchase ? billingCycle : undefined, insightSlug: insightSlug || undefined, useWallet: useWallet && walletAllowed && !isWalletTopup && !isRevenuePurchase, gatewayKey: selectedGateway || undefined, amountLabel: verifiedAmount, title: verifiedTitle, orderReference, campaignSlug, rewardId, needSlug, privacyMode, hideAmount, publicDisplayName, recipientName, recipientPhone, shippingProvince, shippingCity, shippingAddress, postalCode, saveShippingAddress, savedAddressId: addressMode === "saved" ? selectedSavedAddressId : undefined, addressLabel });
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
      const data = await readJsonResponse(res);
      if (!res.ok) {
        const message = typeof data.message === "string" && data.message.trim()
          ? data.message
          : `ثبت پرداخت با خطای سرور روبه‌رو شد (کد ${res.status}).`;
        const requestId = typeof data.requestId === "string" && data.requestId.trim()
          ? ` کد پیگیری: ${data.requestId}`
          : "";
        throw new Error(`${message}${requestId}`);
      }
      retryableAttempt.current = null;
      const redirectTo = typeof data.redirectTo === "string" ? data.redirectTo : "";
      window.location.href = redirectTo || (decision === "success" ? "/payment/success" : "/payment/failed");
    } catch (cause) {
      // A real HTTP response is definitive; only fetch/network failures keep the
      // key for retry. Changing the decision or form body also creates a new key.
      if (responseReceived) retryableAttempt.current = null;
      setError(cause instanceof Error ? cause.message : "ثبت پرداخت ناموفق بود.");
      setLoading("");
    }
  }

  return (
    <main
      dir="rtl"
      className="min-h-dvh bg-[#fbf9ff] px-3 py-3 sm:px-5 sm:py-4 lg:grid lg:h-dvh lg:place-items-center lg:overflow-hidden"
    >
      <section className={`mx-auto w-full rounded-[2rem] border border-violet-100 bg-white p-4 shadow-xl shadow-violet-100/50 sm:p-5 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:p-6 ${isWalletTopup ? "max-w-3xl" : "max-w-5xl"}`}>
        <header className="flex items-center justify-between gap-3 border-b border-violet-100 pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <RuntimeImage
              src="/icons/ravaj.svg"
              alt="رواج"
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <h1 className="truncate text-base font-black text-slate-950 sm:text-lg">
                {isWalletTopup ? "شارژ کیف پول" : "انتخاب روش پرداخت"}
              </h1>
              <p className="mt-0.5 text-[11px] font-bold text-slate-500">
                پرداخت امن و یکپارچه در رواج
              </p>
            </div>
          </div>
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600" aria-label="پرداخت امن">
            <ShieldCheck className="h-5 w-5" />
          </div>
        </header>

        <div className={isWalletTopup ? "mt-4 grid gap-4" : "mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,.85fr)] lg:items-start"}>
          <div className="min-w-0 space-y-4">
            <section aria-labelledby="gateway-selection-title" data-testid="gateway-list">
              <h2 id="gateway-selection-title" className="text-sm font-black text-slate-900">
                {successNeedsGateway ? (isWalletTopup ? "روش شارژ کیف پول را انتخاب کن" : "درگاه پرداخت را انتخاب کن") : "پرداخت از کیف پول"}
              </h2>
              {!successNeedsGateway ? (
                <div className="mt-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-black leading-6 text-emerald-700">
                  موجودی کیف پول کل مبلغ را پوشش می‌دهد.
                </div>
              ) : gatewaysLoading ? (
                <div className="mt-2 flex min-h-20 items-center justify-center rounded-2xl border border-violet-100">
                  <Loader2 className="h-5 w-5 animate-spin text-violet-700" />
                </div>
              ) : gatewayError ? (
                <div className="mt-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-black leading-6 text-rose-700">{gatewayError}</div>
              ) : gateways.length ? (
                <div className="mt-2 grid gap-2">
                  {gateways.map((gateway) => {
                    const selected = selectedGateway === gateway.key;
                    return (
                      <label
                        key={gateway.key}
                        className={`cursor-pointer rounded-2xl border p-3 transition ${selected ? "border-violet-500 bg-violet-50 ring-4 ring-violet-50" : "border-slate-200 bg-white hover:border-violet-200"}`}
                      >
                        <div className="flex items-center gap-3">
                          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${selected ? "bg-violet-700 text-white" : "bg-slate-50 text-slate-500"}`}>
                            <CreditCard className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-black text-slate-900">{gateway.displayName}</span>
                            <span className="mt-0.5 block text-[11px] font-bold leading-5 text-slate-500">{gateway.description || "پرداخت امن از طریق درگاه انتخاب‌شده"}</span>
                          </span>
                          <input
                            type="radio"
                            name="gateway"
                            value={gateway.key}
                            checked={selected}
                            onChange={() => { setSelectedGateway(gateway.key); if (gateway.key === "card-to-card") setUseWallet(false); }}
                            className="h-4 w-4 accent-violet-700"
                          />
                        </div>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-800">
                  درگاه پرداخت فعالی در دسترس نیست.
                </div>
              )}
            </section>

            <section
              className="rounded-2xl bg-violet-50/70 p-4 text-center"
              data-testid="payment-amount"
              aria-labelledby="payment-amount-title"
            >
              <p id="payment-amount-title" className="text-xs font-black text-slate-500">مبلغ قابل پرداخت</p>
              <p className="mt-1 text-2xl font-black text-violet-700 sm:text-3xl">{isWalletTopup && totalAmountNumber > 0 ? `${totalAmountNumber.toLocaleString("fa-IR")} تومان` : verifiedAmount || "در حال دریافت مبلغ…"}</p>
              {rewardInfo && !rewardInfo.isOpenSupport && Number(rewardInfo.shippingCost ?? 0) > 0 ? (
                <div className="mx-auto mt-2 max-w-xs rounded-xl bg-white/80 px-3 py-2 text-[11px] font-bold text-slate-500 ring-1 ring-violet-100">
                  <div className="flex justify-between"><span>مبلغ سطح</span><span>{Number(rewardInfo.baseAmount ?? 0).toLocaleString("fa-IR")} تومان</span></div>
                  <div className="mt-1 flex justify-between"><span>هزینه ارسال</span><span>{Number(rewardInfo.shippingCost ?? 0).toLocaleString("fa-IR")} تومان</span></div>
                </div>
              ) : null}
              <p className="mt-2 line-clamp-2 text-xs font-bold leading-6 text-slate-600 sm:text-sm">{verifiedTitle}</p>
              {orderReference ? <p className="mt-1 text-[11px] font-bold text-slate-400" dir="ltr">{orderReference}</p> : null}
            </section>
          </div>

          {!isWalletTopup ? <aside className="min-w-0 space-y-4">
            {showWalletSection ? (
              <section className="rounded-2xl border border-violet-100 bg-violet-50/50 p-3" aria-labelledby="wallet-payment-title">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 id="wallet-payment-title" className="text-sm font-black text-slate-900">استفاده از کیف پول</h2>
                    <p className="mt-0.5 text-[11px] font-bold text-slate-500">موجودی قابل استفاده: {Number(wallet?.availableTotal ?? 0).toLocaleString("fa-IR")} تومان</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={useWallet}
                    onChange={(event) => { setUseWallet(event.target.checked); if (event.target.checked && selectedGateway === "card-to-card") setSelectedGateway(""); }}
                    className="h-4 w-4 accent-violet-700"
                    aria-label="استفاده از موجودی کیف پول"
                  />
                </div>
                {useWallet ? (
                  <div className="mt-2 flex items-center justify-between rounded-xl bg-white px-3 py-2 text-[11px] font-bold text-slate-600 ring-1 ring-violet-100">
                    <span>پرداخت از کیف پول</span>
                    <span className="font-black text-violet-700">{(walletPlan.bonusAmount + walletPlan.cashAmount).toLocaleString("fa-IR")} تومان</span>
                  </div>
                ) : null}
              </section>
            ) : null}

            {campaignSlug ? (
              <section className="rounded-2xl border border-violet-100 bg-violet-50/40 p-3" aria-labelledby="privacy-title">
                <div className="flex items-center gap-2 text-sm font-black text-slate-900">
                  <EyeOff className="h-4 w-4 text-violet-600" />
                  <h2 id="privacy-title">نمایش حمایت</h2>
                </div>
                <div className="mt-2 grid gap-2 text-xs text-slate-600">
                  {[
                    ["anonymous", "حمایت ناشناس", "نامی از حساب شما نمایش داده نمی‌شود."],
                    ["public", "نمایش نام حساب", "نام ثبت‌شده در حساب کاربری نمایش داده می‌شود."],
                    ["display_name", "نمایش نام دلخواه", "نامی که خودتان وارد می‌کنید نمایش داده می‌شود."],
                  ].map(([value, label, description]) => (
                    <label key={value} className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-violet-100">
                      <input type="radio" name="privacy" value={value} checked={privacyMode === value} onChange={() => setPrivacyMode(value as typeof privacyMode)} className="accent-violet-700" />
                      <span className="min-w-0">
                        <span className="block font-black text-slate-700">{label}</span>
                        <span className="mt-0.5 block text-[10px] font-bold leading-5 text-slate-400">{description}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {privacyMode === "display_name" ? (
                  <input value={publicDisplayName} onChange={(event) => setPublicDisplayName(event.target.value)} maxLength={80} placeholder="نام دلخواه برای نمایش" className="mt-2 h-10 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none focus:border-violet-400" />
                ) : null}
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-600">
                  <input type="checkbox" checked={hideAmount} onChange={(event) => setHideAmount(event.target.checked)} className="accent-violet-700" /> مبلغ حمایت نمایش داده نشود
                </label>
              </section>
            ) : null}

            {campaignSlug && rewardInfo?.requiresShipping ? (
              <section className="rounded-2xl border border-violet-100 bg-white p-3 shadow-sm">
                <div className="flex items-center gap-2 text-sm font-black text-slate-900"><Truck className="h-4 w-4 text-violet-600" /> اطلاعات تحویل</div>
                {savedAddresses.length ? (
                  <div className="mt-2 grid gap-2">
                    {savedAddresses.map((saved) => (
                      <button key={saved.id} type="button" onClick={() => applySavedAddress(saved)} className={`w-full rounded-xl border p-2.5 text-right text-xs font-bold leading-5 transition ${addressMode === "saved" && selectedSavedAddressId === saved.id ? "border-violet-400 bg-violet-50 text-violet-800" : "border-slate-200 bg-white text-slate-600"}`}>
                        <span className="flex items-center gap-2 font-black"><MapPin className="h-4 w-4" /> {saved.label}{saved.isDefault ? " — پیش‌فرض" : ""}</span>
                        <span className="mt-1 line-clamp-2 block">{saved.province}، {saved.city}، {saved.address}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
                {addressMode === "new" && shippingAddress ? <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-bold leading-5 text-emerald-800">{shippingProvince}، {shippingCity}، {shippingAddress}</div> : null}
                <button type="button" onClick={() => { setAddressMode("new"); setSelectedSavedAddressId(""); if (addressMode === "saved") { setRecipientName(""); setRecipientPhone(""); setShippingProvince(""); setShippingCity(""); setShippingAddress(""); setPostalCode(""); setAddressLabel("آدرس ارسال"); } setSaveShippingAddress(true); setAddressModalOpen(true); }} className="mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-700 transition hover:bg-violet-50"><MapPin className="h-4 w-4" /> {addressMode === "new" && shippingAddress ? "ویرایش آدرس" : "ثبت آدرس"}</button>
              </section>
            ) : null}
          </aside> : null}
        </div>

        {error ? <p role="alert" className="mt-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-black leading-6 text-rose-600">{error}</p> : null}

        <button
          type="button"
          onClick={() => pay("success")}
          disabled={loading !== "" || checkoutLoading || (successNeedsGateway && !selectedGateway) || invalidTarget}
          className="mt-4 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading === "success" ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
          {isWalletTopup ? (selectedGateway === "card-to-card" ? "دریافت شماره کارت و ثبت رسید" : "ادامه و شارژ کیف پول") : campaignSlug && selectedGateway === "card-to-card" && !useWallet ? "دریافت شماره کارت و ثبت رسید" : walletPlan.gatewayAmount === 0 && useWallet ? "پرداخت از کیف پول" : "ادامه و پرداخت"}
        </button>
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
