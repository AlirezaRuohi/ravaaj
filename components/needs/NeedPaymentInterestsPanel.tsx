"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ClipboardList, ExternalLink, Loader2, RefreshCw, Trash2, WalletCards } from "lucide-react";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

type PaymentInterest = {
  slug: string;
  title: string;
  amount: number | null;
  createdAt: string;
  updatedAt: string;
  isPublic: boolean;
};

function formatInterestAmount(amount: number | null) {
  return amount === null ? "مبلغ مشخص نشده" : `${amount.toLocaleString("fa-IR")} تومان`;
}

export default function NeedPaymentInterestsPanel() {
  const [items, setItems] = useState<PaymentInterest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [confirmSlug, setConfirmSlug] = useState<string | null>(null);
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/me/need-payment-interests", { credentials: "include", cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => ({})) as { items?: PaymentInterest[]; message?: string };
        if (!response.ok) throw new Error(data.message || "دریافت آمادگی‌های پرداخت انجام نشد.");
        return data.items ?? [];
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        setItems(data);
        setError("");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "دریافت اطلاعات انجام نشد.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refreshKey]);

  async function cancelInterest(slug: string) {
    if (pendingSlug) return;
    setPendingSlug(slug);
    try {
      const response = await fetch(`/api/needs/${encodeURIComponent(slug)}/willing-to-pay`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: false }),
      });
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || "لغو اعلام آمادگی انجام نشد.");
      setItems((previous) => previous.filter((item) => item.slug !== slug));
      setConfirmSlug(null);
      showDashboardToast({ type: "success", title: "اعلام آمادگی پرداخت لغو شد" });
    } catch (cause) {
      showDashboardToast({ type: "error", title: "لغو اعلام آمادگی ناموفق بود", description: cause instanceof Error ? cause.message : "دوباره تلاش کن." });
    } finally {
      setPendingSlug(null);
    }
  }

  return (
    <section className="space-y-4" dir="rtl">
      <div className="rounded-3xl border border-violet-100 bg-white p-4 shadow-[0_14px_40px_rgba(109,40,217,0.06)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700"><WalletCards className="h-5 w-5" /></span>
            <div>
              <h2 className="text-lg font-black text-slate-950">آمادگی‌های پرداخت من</h2>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">نیازهایی که اعلام کرده‌ای در صورت ساخته شدن راه‌حل حاضر به پرداخت برایشان هستی.</p>
            </div>
          </div>
          {!loading && !error ? <span className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700">{items.length.toLocaleString("fa-IR")} مورد فعال</span> : null}
        </div>
        <p className="mt-4 rounded-2xl bg-slate-50 px-4 py-3 text-xs font-bold leading-6 text-slate-600">این موارد فقط اعلام علاقه هستند؛ هیچ پرداخت یا تعهد مالی ایجاد نشده است. هر زمان بخواهی می‌توانی مبلغ را ویرایش کنی یا اعلام آمادگی را لغو کنی.</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-3xl border border-slate-100 bg-white p-10 text-sm font-bold text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /> در حال دریافت آمادگی‌های پرداخت…</div>
      ) : error ? (
        <div className="rounded-3xl border border-rose-100 bg-white p-6 text-center">
          <p className="text-sm font-bold text-rose-600">{error}</p>
          <button type="button" onClick={() => { setLoading(true); setError(""); setRefreshKey((key) => key + 1); }} className="mt-4 inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white hover:bg-violet-800"><RefreshCw className="h-4 w-4" /> تلاش مجدد</button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-violet-200 bg-white px-6 py-12 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-violet-300" />
          <h3 className="mt-3 text-sm font-black text-slate-800">هنوز اعلام آمادگی پرداختی نداری</h3>
          <p className="mt-2 text-xs font-bold leading-6 text-slate-500">در صفحه هر نیاز می‌توانی مبلغی که حاضر به پرداخت هستی را اعلام کنی.</p>
          <Link href="/needs" className="mt-5 inline-flex h-10 items-center rounded-xl bg-violet-700 px-5 text-xs font-black text-white hover:bg-violet-800">مشاهده نیازها</Link>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {items.map((item) => (
            <article key={item.slug} className="rounded-3xl border border-violet-100 bg-white p-4 shadow-[0_12px_32px_rgba(76,29,149,0.04)] sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700">آمادگی ثبت‌شده</span>
                <span className="text-[11px] font-bold text-slate-400">ثبت: {new Date(item.createdAt).toLocaleDateString("fa-IR")}</span>
              </div>
              <h3 className="mt-3 break-words text-sm font-black leading-7 text-slate-900">{item.title}</h3>
              <p className="mt-3 text-xs font-bold text-slate-500">مبلغ اعلام‌شده</p>
              <p className="mt-1 text-lg font-black tabular-nums text-violet-700">{formatInterestAmount(item.amount)}</p>
              {!item.isPublic ? <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">این نیاز فعلاً عمومی نیست؛ لغو اعلام آمادگی همچنان امکان‌پذیر است.</p> : null}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                {item.isPublic ? (
                  <Link href={`/needs/${encodeURIComponent(item.slug)}`} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-violet-100 px-3 text-xs font-black text-violet-700 transition hover:bg-violet-50"><ExternalLink className="h-3.5 w-3.5" /> مشاهده و ویرایش مبلغ</Link>
                ) : null}
                <button type="button" disabled={Boolean(pendingSlug)} onClick={() => setConfirmSlug(item.slug)} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-100 px-3 text-xs font-black text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" /> لغو اعلام آمادگی</button>
              </div>
              {confirmSlug === item.slug ? (
                <div className="mt-3 rounded-2xl border border-rose-100 bg-rose-50/40 p-3">
                  <p className="text-xs font-bold leading-6 text-slate-700">اعلام آمادگی تو برای این نیاز لغو شود؟ آمار حاضر به پرداخت نیز به‌روزرسانی می‌شود.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" disabled={Boolean(pendingSlug)} onClick={() => void cancelInterest(item.slug)} className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-black text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50">{pendingSlug === item.slug ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} تأیید لغو</button>
                    <button type="button" disabled={Boolean(pendingSlug)} onClick={() => setConfirmSlug(null)} className="inline-flex h-9 cursor-pointer items-center rounded-xl bg-white px-3 text-xs font-black text-slate-600 hover:bg-slate-100 disabled:opacity-50">انصراف</button>
                  </div>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
