"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, CreditCard, ExternalLink, Loader2, RefreshCw, Save, ShieldCheck, XCircle } from "lucide-react";
import { PageHeader } from "./AdminPrimitives";

type Settings = { enabled: boolean; cardNumber: string; cardholderName: string; bankName: string };
type TransferRow = {
  id: string; amount: number; status: string; orderCode: string; userId: string;
  purpose?: "campaign_support" | "need_support" | "wallet_topup"; campaignTitle?: string | null; campaignSlug?: string | null; needTitle?: string | null; needSlug?: string | null;
  user: { name: string | null; email: string | null; phone: string | null };
  createdAt: string; expiresAt: string; submittedAt: string | null;
  reviewedAt: string | null; reviewReason: string | null; transferReference: string | null;
  bankReference: string | null; hasReceipt: boolean;
};
type Payload = { config: Settings; canConfigure: boolean; storageReady: boolean; total: number; page: number; size: number; rows: TransferRow[] };
const LABELS: Record<string, string> = {
  awaiting_receipt: "در انتظار رسید",
  pending_review: "نیازمند بررسی",
  approved: "تأیید شده",
  rejected: "رد شده",
  expired: "مهلت ارسال پایان یافته",
};
const fmt = (amount: number) => `${amount.toLocaleString("fa-IR")} تومان`;

export default function CardTransferAdminClient() {
  const [data, setData] = useState<Payload | null>(null);
  const [form, setForm] = useState<Settings>({ enabled: false, cardNumber: "", cardholderName: "", bankName: "" });
  const [status, setStatus] = useState("pending_review");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reviewing, setReviewing] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [bankReference, setBankReference] = useState<Record<string, string>>({});
  const [reason, setReason] = useState<Record<string, string>>({});
  const [bankChecked, setBankChecked] = useState<Record<string, boolean>>({});
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/card-to-card?status=${encodeURIComponent(status)}&page=${page}`, { credentials: "include", cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "دریافت درخواست‌های کارت‌به‌کارت ناموفق بود.");
      setData(result as Payload);
      setForm(result.config as Settings);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "دریافت پرونده‌ها ناموفق بود.");
    } finally { setLoading(false); }
  }, [status, page]);
  useEffect(() => { const handle = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(handle); }, [load]);

  async function saveSettings() {
    if (!data?.canConfigure) return;
    setSaving(true); setMessage(""); setError("");
    try {
      const response = await fetch("/api/admin/card-to-card", { method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(form) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "ذخیره تنظیمات ناموفق بود.");
      setMessage("تنظیمات کارت مقصد ذخیره شد.");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ذخیره تنظیمات ناموفق بود."); }
    finally { setSaving(false); }
  }

  async function review(id: string, decision: "approve" | "reject") {
    if (reviewing) return;
    if (decision === "approve" && !bankChecked[id]) return setError("ابتدا تطبیق واریز با صورتحساب بانک را تأیید کن.");
    const target = data?.rows.find((row) => row.id === id);
    const effect = target?.purpose === "need_support" ? "حمایت مالی را به آمار نیاز اضافه می‌کند؛ پول به ثبت‌کننده نیاز منتقل نمی‌شود." : target?.purpose === "campaign_support" ? "حمایت را به همراهی تخصیص می‌دهد." : "کیف پول را شارژ می‌کند.";
    if (!window.confirm(decision === "approve" ? `از دریافت واقعی وجه در حساب بانکی مطمئن هستی؟ این تأیید ${effect}` : "رسید پرداخت رد شود؟")) return;
    setReviewing(id); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/admin/card-to-card/${encodeURIComponent(id)}/review`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, bankChecked: Boolean(bankChecked[id]), bankReference: bankReference[id] || "", reason: reason[id] || "" }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "ثبت تصمیم ناموفق بود.");
      setMessage(result.message);
      setBankChecked((current) => ({ ...current, [id]: false }));
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ثبت تصمیم ناموفق بود."); }
    finally { setReviewing(""); }
  }

  return (
    <div dir="rtl" className="space-y-5">
      <PageHeader title="کارت‌به‌کارت و رسیدها" description="تنظیم کارت مقصد، مشاهده رسیدهای محرمانه و تأیید مالی فقط پس از بررسی واقعی صورت‌حساب بانک" badge="عملیات مالی حساس" />
      {message ? <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{message}</p> : null}
      {error ? <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</p> : null}
      <section className="rounded-3xl border border-violet-100 bg-white p-4 sm:p-6">
        <div className="mb-4 flex items-center gap-2"><CreditCard className="h-5 w-5 text-violet-700" /><h2 className="text-base font-black text-slate-900">کارت مقصد</h2></div>
        {!data?.storageReady ? <p className="mb-4 rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-700">فضای Private Blob برای ذخیره امن رسید آماده نیست؛ کارت‌به‌کارت نباید فعال شود.</p> : null}
        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-xs font-bold text-slate-600">شماره کارت (۱۶ رقم)
            <input dir="ltr" inputMode="numeric" autoComplete="off" disabled={!data?.canConfigure} value={form.cardNumber} onChange={(event) => setForm((v) => ({ ...v, cardNumber: event.target.value }))} className="mt-2 h-12 w-full rounded-xl border border-violet-100 bg-white px-3 text-left text-sm font-bold outline-none focus:ring-2 focus:ring-violet-400 disabled:bg-slate-50" />
          </label>
          <label className="text-xs font-bold text-slate-600">نام صاحب کارت
            <input disabled={!data?.canConfigure} value={form.cardholderName} onChange={(event) => setForm((v) => ({ ...v, cardholderName: event.target.value }))} className="mt-2 h-12 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-violet-400 disabled:bg-slate-50" />
          </label>
          <label className="text-xs font-bold text-slate-600">نام بانک
            <input disabled={!data?.canConfigure} value={form.bankName} onChange={(event) => setForm((v) => ({ ...v, bankName: event.target.value }))} className="mt-2 h-12 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-violet-400 disabled:bg-slate-50" />
          </label>
        </div>
        {data?.canConfigure ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-700"><input type="checkbox" checked={form.enabled} onChange={(event) => setForm((v) => ({ ...v, enabled: event.target.checked }))} className="h-4 w-4 accent-violet-700" />فعال‌سازی کارت‌به‌کارت برای کاربران</label>
            <button type="button" disabled={saving || loading} onClick={() => void saveSettings()} className="inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-bold text-white disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}ذخیره تنظیمات</button>
          </div>
        ) : <p className="mt-3 text-xs font-bold text-amber-700">فقط مدیر دارای مجوز تنظیمات می‌تواند کارت مقصد را تغییر دهد.</p>}
      </section>

      <section className="rounded-3xl border border-violet-100 bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-black text-slate-950">پرونده‌های پرداخت کارت‌به‌کارت</h2>
          <button type="button" onClick={() => void load()} className="inline-flex h-10 items-center gap-2 rounded-xl border border-violet-100 px-3 text-xs font-black text-violet-700"><RefreshCw className="h-4 w-4" />بروزرسانی</button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {["pending_review", "awaiting_receipt", "approved", "rejected", "expired", "all"].map((value) => (
            <button key={value} type="button" onClick={() => { setPage(1); setStatus(value); }} aria-pressed={status === value} className={`rounded-xl border px-3 py-2 text-xs font-bold ${status === value ? "border-violet-700 bg-violet-700 text-white" : "border-slate-200 bg-white text-slate-600"}`}>{value === "all" ? "همه" : LABELS[value]}</button>
          ))}
        </div>
        {loading ? <div className="grid h-28 place-items-center"><Loader2 className="h-6 w-6 animate-spin text-violet-700" /></div> : !data?.rows.length ? <p className="mt-4 rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">پرونده‌ای با این وضعیت ثبت نشده است.</p> : (
          <div className="mt-4 space-y-3">
            {data.rows.map((row) => (
              <article key={row.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-slate-900">{row.user.name || row.user.phone || row.user.email || "کاربر"} — {fmt(row.amount)}</p>
                    <p className="mt-1 text-xs font-bold text-violet-700">{row.purpose === "campaign_support" ? `پرداخت همراهی: ${row.campaignTitle || "همراهی"}` : row.purpose === "need_support" ? `حمایت مالی نیاز: ${row.needTitle || "نیاز"}` : "شارژ کیف پول"}</p>
                    <p className="mt-1 break-all text-xs font-bold text-slate-500" dir="ltr">{row.orderCode}</p>
                    <p className="mt-2 text-xs text-slate-500">ثبت: {new Date(row.createdAt).toLocaleString("fa-IR")} | آخرین مهلت ارسال: {new Date(row.expiresAt).toLocaleString("fa-IR")}</p>
                    {row.transferReference ? <p className="mt-1 text-xs text-slate-600">شماره پیگیری اعلامی کاربر: {row.transferReference}</p> : null}
                    {row.bankReference ? <p className="mt-1 text-xs text-emerald-700">شناسه بانکی تأییدشده: {row.bankReference}</p> : null}
                    {row.reviewReason ? <p className="mt-1 text-xs text-rose-700">علت رد: {row.reviewReason}</p> : null}
                  </div>
                  <span className="rounded-full bg-violet-50 px-3 py-2 text-xs font-bold text-violet-700">{LABELS[row.status] || row.status}</span>
                </div>
                {row.hasReceipt ? <a href={`/api/me/wallet/card-to-card/${encodeURIComponent(row.id)}/receipt`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl bg-slate-100 px-4 text-xs font-bold text-slate-700"><ExternalLink className="h-4 w-4" />مشاهده رسید خصوصی</a> : null}
                {row.status === "pending_review" ? (
                  <div className="mt-4 grid gap-3 rounded-2xl bg-violet-50/50 p-3 md:grid-cols-2">
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-slate-700">شناسه یکتای تراکنش در صورت‌حساب بانک
                        <input value={bankReference[row.id] || ""} onChange={(event) => setBankReference((v) => ({ ...v, [row.id]: event.target.value }))} maxLength={100} className="mt-2 h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm outline-none" />
                      </label>
                      <label className="flex items-start gap-2 text-xs font-bold leading-6 text-slate-700"><input type="checkbox" checked={Boolean(bankChecked[row.id])} onChange={(event) => setBankChecked((v) => ({ ...v, [row.id]: event.target.checked }))} className="mt-1 h-4 w-4 accent-violet-700" />دریافت وجه، مبلغ و شناسه را در صورت‌حساب بانک بررسی و تطبیق دادم.</label>
                      <button type="button" disabled={Boolean(reviewing) || !bankChecked[row.id] || (bankReference[row.id] || "").trim().length < 6} onClick={() => void review(row.id, "approve")} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-black text-white disabled:opacity-50"><CheckCircle2 className="h-4 w-4" />{row.purpose === "campaign_support" ? "تأیید و تخصیص به همراهی" : row.purpose === "need_support" ? "تأیید حمایت مالی نیاز" : "تأیید و شارژ کیف پول"}</button>
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-slate-700">علت رد و توضیح برای کاربر
                        <textarea rows={2} maxLength={1000} value={reason[row.id] || ""} onChange={(event) => setReason((v) => ({ ...v, [row.id]: event.target.value }))} className="mt-2 w-full rounded-xl border border-rose-100 bg-white p-3 text-sm outline-none" />
                      </label>
                      <button type="button" disabled={Boolean(reviewing) || (reason[row.id] || "").trim().length < 5} onClick={() => void review(row.id, "reject")} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-black text-white disabled:opacity-50"><XCircle className="h-4 w-4" />رد رسید</button>
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
        <div className="mt-5 flex items-center justify-between gap-3 text-xs font-bold text-slate-500">
          <span>جمع پرونده‌ها: {(data?.total || 0).toLocaleString("fa-IR")}</span>
          <div className="flex items-center gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((v) => Math.max(1, v - 1))} className="rounded-xl border border-slate-200 px-3 py-2 disabled:opacity-40">قبلی</button><span>{page.toLocaleString("fa-IR")}</span><button type="button" disabled={!data || page * data.size >= data.total} onClick={() => setPage((v) => v + 1)} className="rounded-xl border border-slate-200 px-3 py-2 disabled:opacity-40">بعدی</button></div>
        </div>
      </section>
      <div className="flex items-center gap-2 rounded-2xl bg-amber-50 p-4 text-xs font-bold leading-6 text-amber-800"><ShieldCheck className="h-5 w-5 shrink-0" />داشتن تصویر رسید به معنای دریافت وجه نیست. تأیید فقط پس از مشاهده تراکنش در صورت‌حساب بانک مجاز است.</div>
    </div>
  );
}
