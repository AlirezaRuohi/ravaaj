"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  Clock3,
  ExternalLink,
  Loader2,
  Search,
  WalletCards,
} from "lucide-react";

type WalletTransaction = {
  id: string;
  type: string;
  typeLabel: string;
  bucketLabel: string;
  direction: string;
  amount: number;
  effectiveStatus: string;
  description: string | null;
  trackingId: string;
  orderCode: string | null;
  gatewayRef: string | null;
  paymentTitle: string | null;
  receiptHref: string | null;
  affectsBalance: boolean;
  cashBalanceAfter: number | null;
  bonusBalanceAfter: number | null;
  reservedCashAfter: number | null;
  reservedBonusAfter: number | null;
  createdAt: string;
};

type WalletPayload = {
  transactions?: WalletTransaction[];
  message?: string;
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
  if (status === "completed" || status === "success") return "تکمیل‌شده";
  return "وضعیت نامشخص";
}

function statusClass(status: string) {
  if (status === "pending" || status === "pending_gateway") return "bg-amber-50 text-amber-700";
  if (status === "failed") return "bg-rose-50 text-rose-700";
  if (status === "reversed" || status === "refunded") return "bg-violet-50 text-violet-700";
  if (status === "completed" || status === "success") return "bg-emerald-50 text-emerald-700";
  return "bg-slate-100 text-slate-700";
}

export function WalletTransactionsReceiptPanel() {
  const [rows, setRows] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/me/wallet?take=100", {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = (await response.json().catch(() => ({}))) as WalletPayload;
        if (!response.ok) throw new Error(payload.message || "گردش کیف پول دریافت نشد.");
        setRows(Array.isArray(payload.transactions) ? payload.transactions : []);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "گردش کیف پول دریافت نشد.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadVersion]);

  const transactions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return rows.filter((row) => {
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
  }, [filter, query, rows]);

  return (
    <section className="dashboard-card p-4 sm:p-5">
      <div className="mb-4 flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
        <div className="flex items-start gap-3 text-right">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
            <WalletCards className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-black text-slate-950">گردش کیف پول</h2>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
              همه افزایش‌ها، پرداخت‌ها، رزروها و بازگشت‌های کیف پول در بخش رسیدها نگهداری می‌شوند.
            </p>
          </div>
        </div>
        <label className="relative w-full lg:max-w-72">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجوی گردش کیف پول"
            className="h-10 w-full rounded-2xl border border-slate-200 bg-white pr-9 pl-3 text-xs font-bold outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-1 rounded-2xl bg-slate-50 p-1">
        {([
          ["all", "همه"],
          ["credit", "افزایش"],
          ["debit", "مصرف"],
          ["reserved", "رزرو"],
          ["refund", "بازگشت"],
          ["pending", "در انتظار"],
          ["failed", "ناموفق"],
        ] as Array<[FilterKey, string]>).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-xl px-3 py-2 text-[11px] font-black transition ${filter === key ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 hover:text-violet-700"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid min-h-40 place-items-center"><Loader2 className="h-6 w-6 animate-spin text-violet-600" /></div>
      ) : error ? (
        <div role="alert" className="mt-4 rounded-2xl bg-rose-50 px-4 py-5 text-center text-xs font-black leading-6 text-rose-600"><p>{error}</p><button type="button" onClick={() => { setLoading(true); setError(""); setReloadVersion((v) => v + 1); }} className="mt-3 min-h-11 rounded-xl bg-white px-4 text-rose-700">تلاش دوباره</button></div>
      ) : transactions.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-7 text-center text-sm font-bold text-slate-400">
          گردش کیف پولی با این فیلتر پیدا نشد.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {transactions.map((row) => {
            const expanded = expandedId === row.id;
            const isCredit = row.direction === "credit";
            const isReserve = ["reserve", "release"].includes(row.direction);
            const isAttempt = row.direction === "attempt";
            const amountTone = isReserve || (isAttempt && row.effectiveStatus !== "failed")
              ? "text-amber-600"
              : isCredit
                ? "text-emerald-600"
                : "text-rose-500";
            const iconTone = isReserve || (isAttempt && row.effectiveStatus !== "failed")
              ? "bg-amber-50 text-amber-600"
              : isCredit
                ? "bg-emerald-50 text-emerald-600"
                : "bg-rose-50 text-rose-500";

            return (
              <article key={row.id} className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition hover:border-violet-200 hover:shadow-md">
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : row.id)}
                  className="flex w-full items-center gap-3 p-4 text-right"
                >
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${iconTone}`}>
                    {isReserve || isAttempt ? <Clock3 className="h-5 w-5" /> : isCredit ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-black text-slate-800">{row.typeLabel}</p>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${statusClass(row.effectiveStatus)}`}>
                        {statusLabel(row.effectiveStatus)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] font-bold text-slate-400">
                      {row.bucketLabel} · {new Date(row.createdAt).toLocaleString("fa-IR")} · {row.trackingId}
                    </p>
                  </div>
                  <p className={`shrink-0 text-xs font-black ${amountTone}`}>
                    {isReserve || isAttempt ? "" : isCredit ? "+" : "−"}{faMoney(row.amount)}
                  </p>
                  <ChevronDown className={`h-4 w-4 text-slate-400 transition ${expanded ? "rotate-180" : ""}`} />
                </button>

                {expanded ? (
                  <div className="border-t border-slate-100 bg-slate-50/70 p-4 text-[11px] font-bold leading-6 text-slate-600">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <p><span className="text-slate-400">شناسه پیگیری:</span> <b className="text-slate-800">{row.trackingId}</b></p>
                      <p><span className="text-slate-400">کد سفارش:</span> {row.orderCode ?? "—"}</p>
                      <p><span className="text-slate-400">مرجع درگاه:</span> {row.gatewayRef ?? "—"}</p>
                      <p><span className="text-slate-400">اثر روی موجودی:</span> {row.affectsBalance ? "بله" : row.direction === "attempt" ? "خیر؛ فقط ثبت تلاش" : "فقط رزرو یا آزادسازی"}</p>
                      <p><span className="text-slate-400">نقدی پس از عملیات:</span> {faMoneyOrDash(row.cashBalanceAfter)}</p>
                      <p><span className="text-slate-400">هدیه پس از عملیات:</span> {faMoneyOrDash(row.bonusBalanceAfter)}</p>
                      <p><span className="text-slate-400">رزرو نقدی:</span> {faMoneyOrDash(row.reservedCashAfter)}</p>
                      <p><span className="text-slate-400">رزرو هدیه:</span> {faMoneyOrDash(row.reservedBonusAfter)}</p>
                    </div>
                    {row.description ? <p className="mt-3 rounded-xl bg-white px-3 py-2">{row.description}</p> : null}
                    {row.receiptHref ? (
                      <a href={row.receiptHref} className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-3 py-2 text-white transition hover:bg-violet-800">
                        <ExternalLink className="h-3.5 w-3.5" />
                        مشاهده رسید
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
