"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardCopy, Clock3, CreditCard, FileUp, LoaderCircle, ShieldCheck, XCircle } from "lucide-react";

type Transfer = {
  id: string;
  purpose?: "wallet_topup" | "campaign_support" | "need_support";
  needTitle?: string | null;
  needSlug?: string | null;
  campaignTitle?: string | null;
  campaignSlug?: string | null;
  amount: number;
  cardNumber: string;
  cardholderName: string;
  bankName: string | null;
  status: string;
  expiresAt: string;
  hasReceipt: boolean;
  submittedAt: string | null;
  reviewReason: string | null;
  orderCode: string;
};
const statusText: Record<string, string> = {
  awaiting_receipt: "در انتظار ارسال رسید",
  pending_review: "رسید ثبت شده؛ در انتظار تأیید ادمین",
  approved: "واریز تأیید و کیف پول شارژ شد",
  rejected: "رسید توسط ادمین رد شد",
  expired: "مهلت ارسال رسید به پایان رسید",
};
const money = (amount: number) => `${amount.toLocaleString("fa-IR")} تومان`;

export default function CardTransferClient({ id }: { id: string }) {
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [now, setNow] = useState(0);
  const refresh = useCallback(async () => {
    const response = await fetch(`/api/me/wallet/card-to-card/${encodeURIComponent(id)}`, { cache: "no-store", credentials: "include" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "پرونده کارت‌به‌کارت دریافت نشد.");
    setTransfer(data.topup as Transfer);
  }, [id]);
  useEffect(() => {
    const job = window.setTimeout(() => { void refresh().catch((cause) => setError(cause instanceof Error ? cause.message : "خطای دریافت اطلاعات")).finally(() => setLoading(false)); }, 0);
    const interval = window.setInterval(() => {
      setNow(Date.now());
      void refresh().catch(() => undefined);
    }, 20000);
    return () => { window.clearTimeout(job); window.clearInterval(interval); };
  }, [refresh]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const isCampaignSupport = transfer?.purpose === "campaign_support";
  const isNeedSupport = transfer?.purpose === "need_support";
  const remaining = transfer ? Math.max(0, Math.ceil((new Date(transfer.expiresAt).getTime() - now) / 1000)) : 0;
  const status = transfer?.status === "awaiting_receipt" && remaining === 0 && now > 0 ? "expired" : transfer?.status;
  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const seconds = String(remaining % 60).padStart(2, "0");

  async function upload() {
    if (!file || !transfer || busy || status !== "awaiting_receipt") return;
    if (file.size > 5 * 1024 * 1024) return setError("حداکثر حجم رسید ۵ مگابایت است.");
    setBusy(true); setError(""); setMessage("");
    try {
      const body = new FormData();
      body.append("receipt", file);
      const response = await fetch(`/api/me/wallet/card-to-card/${encodeURIComponent(id)}/receipt`, { method: "POST", credentials: "include", body });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "ارسال رسید ناموفق بود.");
      setFile(null);
      setMessage(data.message);
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ارسال رسید ناموفق بود."); }
    finally { setBusy(false); }
  }

  async function copyCard() {
    if (!transfer) return;
    try {
      await navigator.clipboard.writeText(transfer.cardNumber);
      setMessage("شماره کارت کپی شد.");
    } catch { setError("کپی خودکار ممکن نیست؛ شماره کارت را به‌صورت دستی انتخاب کن."); }
  }

  return (
    <main dir="rtl" className="min-h-dvh bg-[#fbf9ff] px-3 py-6 text-slate-950 sm:px-5">
      <div className="mx-auto w-full max-w-2xl space-y-4">
        <header className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-100 text-violet-700"><CreditCard className="h-6 w-6" /></span><div><h1 className="text-xl font-black sm:text-2xl">{isCampaignSupport ? "پرداخت همراهی با کارت‌به‌کارت" : isNeedSupport ? "حمایت مالی نیاز با کارت‌به‌کارت" : "شارژ کیف پول با کارت‌به‌کارت"}</h1><p className="mt-1 text-xs font-bold text-slate-500">پرداخت دستی با بررسی رسید توسط ادمین رواج</p></div></div>
        </header>
        {loading ? <div className="grid h-36 place-items-center rounded-3xl bg-white"><LoaderCircle className="h-6 w-6 animate-spin text-violet-700" /></div> : null}
        {error ? <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</p> : null}
        {message ? <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{message}</p> : null}
        {transfer && !loading ? (
          <>
            <section className="rounded-3xl border border-violet-100 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-black text-slate-500">مبلغ قابل انتقال</span>
                <span className="text-2xl font-black text-violet-700">{money(transfer.amount)}</span>
              </div>
              {isCampaignSupport && transfer.campaignTitle ? <p className="mt-3 text-sm font-black text-violet-700">همراهی: {transfer.campaignTitle}</p> : null}
              {isNeedSupport && transfer.needTitle ? <p className="mt-3 text-sm font-black text-violet-700">نیاز: {transfer.needTitle}</p> : null}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-600"><span>شناسه پرداخت رواج (تولید خودکار)</span><span dir="ltr" className="select-all break-all font-mono text-slate-900">{transfer.orderCode}</span></div>
              <div className="mt-5 rounded-2xl bg-violet-50/70 p-4">
                <p className="text-xs font-bold text-violet-700">شماره کارت مقصد</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <span dir="ltr" className="select-all break-all text-xl font-black tracking-wider text-slate-950">{transfer.cardNumber.replace(/(\d{4})(?=\d)/g, "$1 ")}</span>
                  <button type="button" onClick={() => void copyCard()} className="inline-flex h-10 items-center gap-2 rounded-xl border border-violet-200 bg-white px-3 text-xs font-black text-violet-700"><ClipboardCopy className="h-4 w-4" />کپی</button>
                </div>
                <p className="mt-3 text-sm font-black text-slate-800">{transfer.cardholderName} — {transfer.bankName}</p>
              </div>
              <div className={`mt-4 flex items-center justify-between gap-3 rounded-2xl p-4 ${status === "awaiting_receipt" ? "bg-amber-50 text-amber-800" : status === "approved" ? "bg-emerald-50 text-emerald-700" : status === "rejected" || status === "expired" ? "bg-rose-50 text-rose-700" : "bg-violet-50 text-violet-700"}`}>
                <div className="flex min-w-0 items-center gap-2"><ShieldCheck className="h-5 w-5 shrink-0" /><span className="text-xs font-black leading-6">{status === "approved" && isCampaignSupport ? "واریز تأیید و حمایت به همراهی اختصاص یافت" : status === "approved" && isNeedSupport ? "واریز تأیید و حمایت مالی نیاز ثبت شد" : statusText[status || ""] || status}</span></div>
                {status === "awaiting_receipt" ? <span dir="ltr" className="inline-flex shrink-0 items-center gap-1 text-xl font-black tabular-nums"><Clock3 className="h-4 w-4" />{minutes}:{seconds}</span> : status === "approved" ? <CheckCircle2 className="h-6 w-6" /> : status === "rejected" || status === "expired" ? <XCircle className="h-6 w-6" /> : null}
              </div>
              {transfer.reviewReason ? <p className="mt-3 rounded-xl bg-rose-50 p-3 text-xs font-bold leading-6 text-rose-700">توضیح بررسی: {transfer.reviewReason}</p> : null}
            </section>
            {status === "awaiting_receipt" ? (
              <section className="rounded-3xl border border-violet-100 bg-white p-5 shadow-sm sm:p-7">
                <h2 className="text-base font-black text-slate-900">بارگذاری رسید پرداخت</h2>
                <p className="mt-2 text-xs font-bold leading-6 text-slate-600">پس از انتقال مبلغ دقیق به کارت بالا، تصویر یا PDF رسید را در مهلت ۱۵ دقیقه‌ای ارسال کن. ارسال رسید به معنی تأیید واریز نیست.</p>
                <label className="group mt-4 flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-violet-200 bg-violet-50/40 p-5 text-center text-xs font-bold text-violet-700 transition-all duration-200 hover:border-violet-500 hover:bg-violet-50 hover:shadow-md hover:shadow-violet-100 focus-within:border-violet-600 focus-within:ring-4 focus-within:ring-violet-100">
                  <FileUp className="mb-3 h-8 w-8 transition-transform duration-200 group-hover:-translate-y-1" />
                  <span className="max-w-full break-all">{file ? file.name : "انتخاب تصویر یا PDF رسید (حداکثر ۵ مگابایت)"}</span>
                  <span className="mt-2 text-[11px] font-medium text-slate-500">{file ? "برای تغییر فایل، دوباره کلیک کن" : "برای انتخاب فایل کلیک کن"}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" aria-label="انتخاب فایل رسید پرداخت" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
                </label>
                <button type="button" disabled={!file || busy || remaining === 0} onClick={() => void upload()} className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white disabled:opacity-50">{busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <FileUp className="h-5 w-5" />}ارسال رسید برای بررسی</button>
              </section>
            ) : null}
            {transfer.hasReceipt ? <a href={`/api/me/wallet/card-to-card/${encodeURIComponent(id)}/receipt`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-violet-700 ring-1 ring-violet-100">مشاهده رسید ارسالی</a> : null}
            <p className="rounded-2xl bg-amber-50 p-4 text-xs font-bold leading-6 text-amber-800">{isCampaignSupport ? "این پرداخت فقط پس از بررسی واقعی انتقال وجه، تأیید ادمین و بررسی مجدد ظرفیت و حساب تسویه به همراهی اختصاص پیدا می‌کند. در صورت تغییر شرایط همراهی، بازپرداخت احتمالی باید جداگانه بررسی شود." : isNeedSupport ? "این حمایت فقط پس از تطبیق رسید با واریز واقعی در حساب بانکی و تأیید ادمین به آمار نیاز افزوده می‌شود. وجه به ثبت‌کننده نیاز منتقل نمی‌شود. درخواست بازپرداخت از بخش پرداخت‌های من قابل ثبت است و تا تأیید مالی، بازگشت وجه انجام‌شده محسوب نمی‌شود." : "موجودی کیف پول فقط پس از مشاهده دریافت واقعی وجه در حساب بانکی و تأیید ادمین افزایش می‌یابد. در صورت انقضای مهلت، برای رسید جدید از کیف پول یک درخواست تازه بساز."}</p>
          </>
        ) : null}
        <div className="text-center"><Link href={isCampaignSupport && transfer?.campaignSlug ? `/hamrahi/${encodeURIComponent(transfer.campaignSlug)}` : isNeedSupport && transfer?.needSlug ? `/needs/${encodeURIComponent(transfer.needSlug)}` : "/me?view=wallet"} className="inline-flex min-h-11 items-center rounded-xl bg-white px-5 text-xs font-black text-violet-700 ring-1 ring-violet-100">{isCampaignSupport ? "بازگشت به همراهی" : isNeedSupport ? "بازگشت به نیاز" : "بازگشت به کیف پول"}</Link></div>
      </div>
    </main>
  );
}
