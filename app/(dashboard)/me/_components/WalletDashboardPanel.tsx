"use client";

import { useEffect, useState } from "react";
import {
  CircleDollarSign,
  Gift,
  Info,
  Loader2,
  Plus,
  ReceiptText,
  ShieldCheck,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import MoneyInput from "@/components/forms/MoneyInput";
import { CAMPAIGN_PAYMENT_MAX, CAMPAIGN_PAYMENT_MIN } from "@/lib/campaign-rules";
import { parseLocalizedIntegerAmount } from "@/lib/validation/dashboard-input-validation";

const PRESETS = [100_000, 250_000, 500_000, 1_000_000];

const BALANCE_CARDS: Array<{
  label: string;
  key: "availableTotal" | "cashBalance" | "bonusBalance" | "reservedTotal";
  icon: LucideIcon;
  tone: "violet" | "emerald" | "orange" | "sky";
}> = [
  { label: "موجودی قابل استفاده", key: "availableTotal", icon: WalletCards, tone: "violet" },
  { label: "موجودی نقدی", key: "cashBalance", icon: CircleDollarSign, tone: "emerald" },
  { label: "اعتبار هدیه", key: "bonusBalance", icon: Gift, tone: "orange" },
  { label: "مبلغ رزروشده", key: "reservedTotal", icon: ShieldCheck, tone: "sky" },
];

const TONE_CLASSES = {
  violet: { soft: "bg-violet-50", text: "text-violet-700", dot: "bg-violet-600" },
  emerald: { soft: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500" },
  orange: { soft: "bg-orange-50", text: "text-orange-700", dot: "bg-orange-500" },
  sky: { soft: "bg-sky-50", text: "text-sky-700", dot: "bg-sky-500" },
} as const;

type CardTopup = {
  id: string;
  amount: number;
  status: string;
  expiresAt: string;
  createdAt: string;
};

type WalletPayload = {
  wallet: {
    cashBalance: number;
    bonusBalance: number;
    reservedCash: number;
    reservedBonus: number;
    availableTotal: number;
    totalBalance: number;
    reservedTotal: number;
  } | null;
};

function classNames(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function faMoney(value: number) {
  return `${Math.max(0, value).toLocaleString("fa-IR")} تومان`;
}

export function WalletDashboardPanel() {
  const [data, setData] = useState<WalletPayload>({ wallet: null });
  const [cardTopups, setCardTopups] = useState<CardTopup[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);
  const [amountInput, setAmountInput] = useState("250000");
  const amount = parseLocalizedIntegerAmount(amountInput, {
    min: CAMPAIGN_PAYMENT_MIN,
    max: CAMPAIGN_PAYMENT_MAX,
  });

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/me/wallet/card-to-card", { credentials: "include", cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const body = await response.json() as { topups?: CardTopup[] };
        if (!controller.signal.aborted) setCardTopups(Array.isArray(body.topups) ? body.topups : []);
      })
      .catch(() => undefined);

    fetch("/api/me/wallet?take=10", {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || "کیف پول دریافت نشد.");
        setData(payload);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setLoadError(cause instanceof Error ? cause.message : "کیف پول دریافت نشد.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadVersion]);

  async function startTopup() {
    if (amount === null) {
      setError("مبلغ باید بین ۱۰ هزار تا یک میلیارد تومان و با قالب عددی معتبر وارد شود.");
      return;
    }
    const validatedAmount = amount;
    setBusy(true);
    setError("");
    try {
      let deviceId = window.localStorage.getItem("ravaj-device-id");
      if (!deviceId) {
        deviceId = crypto.randomUUID();
        window.localStorage.setItem("ravaj-device-id", deviceId);
      }
      const response = await fetch("/api/me/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Device-Id": deviceId },
        credentials: "include",
        body: JSON.stringify({ amount: validatedAmount }),
      });
      const payload = await response.json();
      if (!response.ok || payload.ok === false) throw new Error(payload.message || "شروع شارژ کیف پول ناموفق بود.");
      if (typeof payload.href !== "string" || !payload.href) throw new Error("مسیر درگاه پرداخت دریافت نشد.");
      showDashboardToast({ type: "info", title: "انتقال به درگاه پرداخت", description: "شارژ کیف پول فقط پس از تأیید پرداخت انجام می‌شود." });
      window.location.href = payload.href;
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "شروع شارژ کیف پول ناموفق بود.";
      setError(reason);
      showDashboardToast({ type: "error", title: "شروع شارژ ناموفق بود", description: reason });
      setBusy(false);
    }
  }

  const wallet = data.wallet ?? {
    cashBalance: 0,
    bonusBalance: 0,
    reservedCash: 0,
    reservedBonus: 0,
    availableTotal: 0,
    totalBalance: 0,
    reservedTotal: 0,
  };

  return (
    <div dir="rtl" className="dashboard-panel-enter space-y-5">
      <section className="dashboard-card dashboard-panel-enter overflow-hidden p-4 sm:p-5 xl:p-6">
        <div className="min-w-0 text-right">
          <span className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
            <WalletCards className="h-4 w-4 shrink-0" />
            <span className="truncate">مالی و موجودی</span>
          </span>
          <h1 className="break-words text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">کیف پول رواج</h1>
          <p className="mt-2 max-w-3xl break-words text-sm font-bold leading-7 text-slate-500">
            موجودی نقدی و اعتبار هدیه‌ات را ببین و کیف پولت را برای پرداخت‌های بعدی شارژ کن.
          </p>
        </div>
      </section>

      {loading ? (
        <div className="grid gap-3 min-[520px]:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="dashboard-card min-h-36 animate-pulse bg-slate-50 p-4" />
          ))}
        </div>
      ) : loadError ? (
        <div role="alert" className="dashboard-card rounded-2xl border border-rose-100 bg-rose-50 p-5 text-center"><p className="text-sm font-black text-rose-700">{loadError}</p><button type="button" onClick={() => { setLoading(true); setLoadError(""); setReloadVersion((v) => v + 1); }} className="mt-3 min-h-11 rounded-xl bg-white px-4 text-xs font-black text-rose-700">تلاش دوباره</button></div>
      ) : (
        <div className="grid gap-3 min-[520px]:grid-cols-2 xl:grid-cols-4">
          {BALANCE_CARDS.map(({ label, key, icon: Icon, tone }) => {
            const classes = TONE_CLASSES[tone];
            const detail = key === "availableTotal"
              ? `کل موجودی: ${faMoney(wallet.totalBalance)}`
              : key === "reservedTotal"
                ? "تا مشخص‌شدن نتیجه پرداخت قابل خرج نیست"
                : key === "bonusBalance"
                  ? "پاداش داخلی و غیرقابل برداشت"
                  : "قابل استفاده برای پرداخت در رواج";
            return (
              <article key={key} className="dashboard-card p-4 text-right">
                <div className="mb-4 flex items-center justify-between">
                  <span className={classNames("grid h-11 w-11 place-items-center rounded-2xl", classes.soft, classes.text)}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className={classNames("h-2.5 w-2.5 rounded-full", classes.dot)} />
                </div>
                <p className="text-xs font-bold text-slate-500">{label}</p>
                <p className={classNames("mt-2 text-2xl font-black", classes.text)}>{faMoney(wallet[key])}</p>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{detail}</p>
              </article>
            );
          })}
        </div>
      )}

      <section className="dashboard-card p-4 sm:p-5">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3 text-right">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
              <Plus className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-950">شارژ کیف پول</h2>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                مبلغ را انتخاب کن؛ پرداخت درگاه پس از تأیید بانکی و کارت‌به‌کارت فقط پس از بررسی رسید و تأیید ادمین به کیف پول اضافه می‌شود.
              </p>
            </div>
          </div>
          <a
            href="/me?view=payments"
            className="inline-flex cursor-pointer items-center gap-2 self-start rounded-2xl px-3 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-50"
          >
            <ReceiptText className="h-4 w-4" />
            پرداخت‌ها و رسیدها
          </a>
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmountInput(preset.toLocaleString("fa-IR"))}
                  className={classNames(
                    "h-11 rounded-2xl border text-xs font-black transition",
                    amount === preset
                      ? "border-violet-500 bg-violet-50 text-violet-700 ring-2 ring-violet-100"
                      : "border-slate-200 text-slate-600 hover:border-violet-200 hover:bg-violet-50/40",
                  )}
                >
                  {preset.toLocaleString("fa-IR")}
                </button>
              ))}
            </div>

            <label className="mt-4 block text-xs font-black text-slate-600">
              مبلغ دلخواه
              <div className="relative mt-2">
                <MoneyInput
                  value={amountInput}
                  onValueChange={setAmountInput}
                  inputMode="numeric"
                  maxLength={16}
                  aria-invalid={Boolean(amountInput.trim()) && amount === null}
                  className="h-12 w-full rounded-2xl border border-slate-200 px-4 pl-20 text-center text-sm font-black outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-50"
                />
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">تومان</span>
              </div>
            </label>
            <p className="mt-2 text-[11px] font-bold leading-5 text-slate-400">
              مبلغ مجاز: ۱۰ هزار تا یک میلیارد تومان
            </p>
            {amountInput.trim() && amount === null ? (
              <p role="alert" className="mt-2 text-xs font-black text-rose-600">
                مبلغ یا جداکننده‌های عددی معتبر نیستند.
              </p>
            ) : null}

            <button
              type="button"
              onClick={() => void startTopup()}
              disabled={busy || amount === null}
              className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 text-sm font-black text-white shadow-[0_14px_30px_rgba(109,40,217,0.16)] transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
              ادامه و انتخاب درگاه
            </button>

            {error ? (
              <p className="mt-3 rounded-2xl bg-rose-50 px-3 py-2 text-xs font-black leading-6 text-rose-600">{error}</p>
            ) : null}
          </div>

          <aside className="rounded-2xl border border-violet-100 bg-violet-50/60 p-4 text-right">
            <div className="flex items-center gap-2 text-sm font-black text-violet-800">
              <Info className="h-5 w-5" />
              درباره موجودی کیف پول
            </div>
            <div className="mt-3 space-y-3 text-xs font-bold leading-6 text-slate-600">
              <p>اعتبار هدیه برای پرداخت داخل رواج است و امکان برداشت یا انتقال ندارد.</p>
              <p>مبالغ رزروشده تا تعیین نتیجه درگاه از موجودی قابل استفاده کم می‌شوند.</p>
              <p>همه پرداخت‌ها، شارژها، بازگشت وجه‌ها و گردش‌های کیف پول در بخش «پرداخت‌ها و رسیدها» ثبت می‌شوند.</p>
            </div>
          </aside>
        </div>
      </section>

      {cardTopups.length > 0 ? (
        <section className="dashboard-card p-4 sm:p-5">
          <h2 className="text-base font-black text-slate-950">پیگیری شارژهای کارت‌به‌کارت</h2>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">ارسال رسید به معنی تأیید پرداخت نیست. فقط شارژهای تأییدشده به موجودی اضافه می‌شوند.</p>
          <div className="mt-4 grid gap-2">
            {cardTopups.map((topup) => {
              const status = topup.status;
              const label = status === "awaiting_receipt" ? "در انتظار رسید" : status === "pending_review" ? "در انتظار تأیید ادمین" : status === "approved" ? "تأیید و شارژ شد" : status === "rejected" ? "رد شد" : "مهلت ارسال تمام شد";
              return <a key={topup.id} href={`/payment/card-to-card/${encodeURIComponent(topup.id)}`} className="flex min-h-14 flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-100 bg-white p-3 text-xs font-black text-slate-800 hover:border-violet-300">
                <span>{faMoney(topup.amount)}</span>
                <span className={status === "approved" ? "text-emerald-700" : status === "rejected" || status === "expired" ? "text-rose-600" : "text-violet-700"}>{label}</span>
              </a>;
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
