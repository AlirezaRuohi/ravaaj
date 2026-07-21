"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  Coins,
  ExternalLink,
  Gift,
  Info,
  Loader2,
  Plus,
  ReceiptText,
  Search,
  ShieldCheck,
  WalletCards,
  type LucideIcon,
} from "lucide-react";

const PRESETS = [100_000, 250_000, 500_000, 1_000_000];

const BALANCE_CARDS: Array<{ label: string; key: "cashBalance" | "bonusBalance" | "reservedTotal" | "totalBalance"; icon: LucideIcon }> = [
  { label: "موجودی نقدی", key: "cashBalance", icon: CircleDollarSign },
  { label: "اعتبار هدیه", key: "bonusBalance", icon: Gift },
  { label: "مبلغ رزروشده", key: "reservedTotal", icon: ShieldCheck },
  { label: "کل موجودی", key: "totalBalance", icon: Coins },
];

type WalletTransaction = {
  id: string;
  type: string;
  typeLabel: string;
  bucketLabel: string;
  direction: string;
  amount: number;
  status: string;
  effectiveStatus: string;
  description: string | null;
  trackingId: string;
  orderCode: string | null;
  gatewayRef: string | null;
  paymentTitle: string | null;
  paymentStatus: string | null;
  receiptHref: string | null;
  affectsBalance: boolean;
  cashBalanceAfter: number | null;
  bonusBalanceAfter: number | null;
  reservedCashAfter: number | null;
  reservedBonusAfter: number | null;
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
  transactions: WalletTransaction[];
};

type FilterKey = "all" | "credit" | "debit" | "reserved" | "refund" | "pending" | "failed";

function faMoney(value: number) {
  return `${Math.max(0, value).toLocaleString("fa-IR")} تومان`;
}

function faMoneyOrDash(value: number | null) {
  return value == null ? "—" : faMoney(value);
}

function statusLabel(status: string) {
  if (status === "pending" || status === "pending_gateway") return "در انتظار";
  if (status === "failed") return "ناموفق";
  if (status === "reversed") return "برگشت‌خورده";
  if (status === "refunded") return "بازپرداخت‌شده";
  return "تکمیل‌شده";
}

function statusClass(status: string) {
  if (status === "pending" || status === "pending_gateway") return "bg-amber-50 text-amber-700";
  if (status === "failed") return "bg-rose-50 text-rose-700";
  return "bg-emerald-50 text-emerald-700";
}

export function WalletDashboardPanel() {
  const [data, setData] = useState<WalletPayload>({ wallet: null, transactions: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [amount, setAmount] = useState(250_000);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/me/wallet?take=100", { credentials: "include", cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || "کیف پول دریافت نشد.");
        setData(payload);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "کیف پول دریافت نشد.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const transactions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return data.transactions.filter((row) => {
      const matchesFilter = filter === "all"
        || (filter === "credit" && row.direction === "credit")
        || (filter === "debit" && row.direction === "debit")
        || (filter === "reserved" && ["reservation_hold", "reservation_release", "reservation_expired"].includes(row.type))
        || (filter === "refund" && ["refund", "topup_reversal"].includes(row.type))
        || (filter === "pending" && ["pending", "pending_gateway"].includes(row.effectiveStatus))
        || (filter === "failed" && row.effectiveStatus === "failed");
      if (!matchesFilter) return false;
      if (!normalizedQuery) return true;
      return [row.typeLabel, row.description, row.orderCode, row.trackingId, row.gatewayRef, row.paymentTitle]
        .some((value) => String(value ?? "").toLowerCase().includes(normalizedQuery));
    });
  }, [data.transactions, filter, query]);

  async function startTopup() {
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
        body: JSON.stringify({ amount }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "شروع شارژ کیف پول ناموفق بود.");
      window.location.href = payload.href;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "شروع شارژ کیف پول ناموفق بود.");
      setBusy(false);
    }
  }

  if (loading) return <div className="dashboard-card grid min-h-64 place-items-center"><Loader2 className="h-7 w-7 animate-spin text-violet-600" /></div>;
  const wallet = data.wallet ?? { cashBalance: 0, bonusBalance: 0, reservedCash: 0, reservedBonus: 0, availableTotal: 0, totalBalance: 0, reservedTotal: 0 };

  return (
    <div dir="rtl" className="dashboard-panel-enter space-y-5">
      <section className="overflow-hidden rounded-[2rem] border border-violet-100 bg-gradient-to-br from-violet-700 via-violet-600 to-fuchsia-600 p-6 text-white shadow-xl shadow-violet-100 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 text-sm font-black text-violet-100"><WalletCards className="h-5 w-5" /> کیف پول رواج</div>
            <h1 className="mt-3 text-3xl font-black sm:text-4xl">{faMoney(wallet.availableTotal)}</h1>
            <p className="mt-2 text-xs font-bold text-violet-100">موجودی قابل استفاده؛ مبالغ رزروشده تا تعیین نتیجه درگاه قابل خرج نیستند.</p>
          </div>
          <div className="max-w-sm rounded-2xl bg-white/12 px-4 py-3 text-xs font-bold leading-6 backdrop-blur">
            <span className="inline-flex items-center gap-1"><Info className="h-4 w-4" /> اعتبار هدیه قابل برداشت یا انتقال نیست، چون پاداش داخلی رواج است.</span><br />بازپرداخت هر مبلغ دقیقاً به همان منبع اولیه برمی‌گردد.
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {BALANCE_CARDS.map(({ label, key, icon: Icon }) => (
          <div key={key} className="rounded-3xl border border-violet-100 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-black text-slate-500"><Icon className="h-4 w-4 text-violet-600" /> {label}</div>
            <p className="mt-3 text-lg font-black text-slate-900">{faMoney(wallet[key])}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <div className="rounded-[2rem] border border-violet-100 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2"><Plus className="h-5 w-5 text-violet-600" /><h2 className="text-lg font-black text-slate-900">شارژ کیف پول</h2></div>
          <p className="mt-2 text-xs font-bold leading-6 text-slate-500">شارژ فقط پس از Callback موفق و یکتای درگاه به موجودی نقدی اضافه می‌شود.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {PRESETS.map((preset) => <button key={preset} type="button" onClick={() => setAmount(preset)} className={`h-11 rounded-2xl border text-xs font-black transition ${amount === preset ? "border-violet-500 bg-violet-50 text-violet-700 ring-2 ring-violet-100" : "border-slate-200 text-slate-600 hover:border-violet-200"}`}>{preset.toLocaleString("fa-IR")}</button>)}
          </div>
          <label className="mt-4 block text-xs font-black text-slate-600">مبلغ دلخواه
            <input value={amount ? amount.toLocaleString("fa-IR") : ""} onChange={(event) => setAmount(Number(event.target.value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, "")) || 0)} inputMode="numeric" className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 text-center text-sm font-black outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-50" />
          </label>
          <button type="button" onClick={() => void startTopup()} disabled={busy || amount < 10_000} className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 text-sm font-black text-white transition hover:bg-violet-800 disabled:opacity-50">{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />} ادامه و انتخاب درگاه</button>
          {error ? <p className="mt-3 rounded-2xl bg-rose-50 px-3 py-2 text-xs font-black text-rose-600">{error}</p> : null}
        </div>

        <div className="rounded-[2rem] border border-violet-100 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2"><ReceiptText className="h-5 w-5 text-violet-600" /><h2 className="text-lg font-black text-slate-900">تراکنش‌های کیف پول</h2></div>
            <label className="relative min-w-52 flex-1 sm:max-w-72"><Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجوی رسید یا شناسه" className="h-10 w-full rounded-2xl border border-slate-200 pr-9 pl-3 text-xs font-bold outline-none focus:border-violet-400" /></label>
          </div>
          <div className="mt-3 flex flex-wrap gap-1 rounded-2xl bg-slate-50 p-1">
            {([
              ["all", "همه"],
              ["credit", "واریز"],
              ["debit", "برداشت"],
              ["reserved", "رزرو"],
              ["refund", "بازپرداخت"],
              ["pending", "در انتظار"],
              ["failed", "ناموفق"],
            ] as Array<[FilterKey, string]>).map(([key, label]) => <button key={key} type="button" onClick={() => setFilter(key)} className={`rounded-xl px-3 py-2 text-[11px] font-black ${filter === key ? "bg-white text-violet-700 shadow-sm" : "text-slate-500"}`}>{label}</button>)}
          </div>
          <div className="mt-4 max-h-[42rem] space-y-2 overflow-y-auto pl-1">
            {transactions.length ? transactions.map((row) => {
              const expanded = expandedId === row.id;
              const isCredit = row.direction === "credit";
              const isReserve = ["reserve", "release"].includes(row.direction);
              const isAttempt = row.direction === "attempt";
              return (
                <article key={row.id} className="overflow-hidden rounded-2xl border border-slate-100">
                  <button type="button" onClick={() => setExpandedId(expanded ? null : row.id)} className="flex w-full items-center gap-3 p-3 text-right">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${isReserve || (isAttempt && row.effectiveStatus !== "failed") ? "bg-amber-50 text-amber-600" : isCredit ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-500"}`}>{isReserve || isAttempt ? <Clock3 className="h-5 w-5" /> : isCredit ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}</span>
                    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="truncate text-xs font-black text-slate-800">{row.typeLabel}</p><span className={`rounded-lg px-2 py-1 text-[9px] font-black ${statusClass(row.effectiveStatus)}`}>{statusLabel(row.effectiveStatus)}</span></div><p className="mt-1 text-[10px] font-bold text-slate-400">{row.bucketLabel} · {new Date(row.createdAt).toLocaleString("fa-IR")}</p></div>
                    <p className={`shrink-0 text-xs font-black ${isReserve || (isAttempt && row.effectiveStatus !== "failed") ? "text-amber-600" : isCredit ? "text-emerald-600" : "text-rose-500"}`}>{isReserve || isAttempt ? "" : isCredit ? "+" : "−"}{faMoney(row.amount)}</p>
                    <ChevronDown className={`h-4 w-4 text-slate-400 transition ${expanded ? "rotate-180" : ""}`} />
                  </button>
                  {expanded ? <div className="border-t border-slate-100 bg-slate-50/60 p-4 text-[11px] font-bold leading-6 text-slate-600">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <p><span className="text-slate-400">شناسه پیگیری:</span> <b className="text-slate-800">{row.trackingId}</b></p>
                      <p><span className="text-slate-400">کد سفارش:</span> {row.orderCode ?? "—"}</p>
                      <p><span className="text-slate-400">مرجع درگاه:</span> {row.gatewayRef ?? "—"}</p>
                      <p><span className="text-slate-400">اثر روی موجودی:</span> {row.affectsBalance ? "بله" : row.direction === "attempt" ? "خیر؛ فقط ثبت تلاش" : "فقط رزرو/آزادسازی"}</p>
                      <p><span className="text-slate-400">نقدی پس از عملیات:</span> {faMoneyOrDash(row.cashBalanceAfter)}</p>
                      <p><span className="text-slate-400">هدیه پس از عملیات:</span> {faMoneyOrDash(row.bonusBalanceAfter)}</p>
                      <p><span className="text-slate-400">رزرو نقدی:</span> {faMoneyOrDash(row.reservedCashAfter)}</p>
                      <p><span className="text-slate-400">رزرو هدیه:</span> {faMoneyOrDash(row.reservedBonusAfter)}</p>
                    </div>
                    {row.description ? <p className="mt-2 rounded-xl bg-white px-3 py-2">{row.description}</p> : null}
                    {row.receiptHref ? <a href={row.receiptHref} className="mt-3 inline-flex items-center gap-1 rounded-xl bg-violet-700 px-3 py-2 text-white"><ExternalLink className="h-3.5 w-3.5" /> مشاهده رسید</a> : null}
                  </div> : null}
                </article>
              );
            }) : <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs font-bold text-slate-400">تراکنشی با این فیلتر پیدا نشد.</p>}
          </div>
        </div>
      </section>
    </div>
  );
}
