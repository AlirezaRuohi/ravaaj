"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CreditCard, FlaskConical, Save, ShieldCheck } from "lucide-react";

type Settings = {
  manualReleaseEnabled: boolean;
  version: number; demoEnabled: boolean; manualEnabled: boolean; cardNumberMasked: string;
  cardholder: string; bankName: string; testCodeConfigured: boolean; updatedAt: string | null;
};
export default function Phase71PaymentSettings() {
  const [saved, setSaved] = useState<Settings | null>(null);
  const [form, setForm] = useState({
    demoEnabled: false, manualEnabled: false, cardNumber: "", cardholder: "",
    bankName: "", testCode: "", reason: "",
  });
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/payment-methods", { credentials: "same-origin", cache: "no-store" });
      const body = await response.json() as { ok?: boolean; code?: string; settings?: Settings };
      if (!response.ok || !body.settings) throw Error(body.code || "دریافت تنظیمات ممکن نشد.");
      setSaved(body.settings);
      setForm(previous => ({ ...previous, demoEnabled: body.settings!.demoEnabled,
        manualEnabled: body.settings!.manualEnabled, cardholder: body.settings!.cardholder,
        bankName: body.settings!.bankName, cardNumber: "", testCode: "", reason: "" }));
      setNotice("");
    } catch (error) { setNotice(error instanceof Error ? error.message : "خطا در دریافت تنظیمات"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const id = window.setTimeout(() => { void refresh(); }, 0); return () => window.clearTimeout(id); }, [refresh]);
  async function save() {
    if (!saved || busy) return;
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/admin/payment-methods", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, expectedVersion: saved.version }),
      });
      const body = await response.json() as { ok?: boolean; code?: string; settings?: Settings };
      if (!response.ok || !body.ok || !body.settings) throw Error(body.code || "ذخیره تنظیمات ناموفق بود.");
      setSaved(body.settings);
      setForm(previous => ({ ...previous, cardNumber: "", testCode: "", reason: "" }));
      setNotice("تنظیمات ثبت شد. کد تست پس از ثبت دوباره نمایش داده نمی‌شود.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "ثبت تنظیمات ناموفق بود."); }
    finally { setBusy(false); }
  }
  const inputClass = "mt-2 min-h-11 w-full min-w-0 max-w-full rounded-xl border border-violet-200 bg-white px-3 text-base text-slate-900 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100 sm:text-sm";
  return <section dir="rtl" className="w-full min-w-0 max-w-full space-y-5 rounded-[26px] border border-violet-100 bg-white p-4 shadow-sm sm:p-6" aria-label="کنترل پرداخت فاز ۷.۱">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-lg font-black text-slate-900">کنترل روش‌های پرداخت — فاز ۷.۱</h2>
        <p className="mt-1 text-xs font-semibold leading-7 text-slate-600">تغییر روش‌ها، کد محرمانه تست و مشخصات مقصد کارت‌به‌کارت؛ فقط با مجوز تنظیمات ادمین.</p>
      </div>
      <Link href="/admin/manual-payments" className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-violet-200 px-4 text-xs font-black text-violet-700 transition hover:bg-violet-50">صف بررسی رسیدها</Link>
    </div>
    {loading ? <p role="status">در حال دریافت تنظیمات...</p> : null}
    {notice ? <p role="status" aria-live="polite" className="rounded-xl bg-violet-50 p-3 text-sm font-bold text-violet-800">{notice}</p> : null}
    {saved && !saved.manualReleaseEnabled ? <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-7 text-amber-900">پرداخت کارت‌به‌کارت در پنل قابل تنظیم است، اما انتشار مالی هنوز قفل است. پس از تایید گیت‌های انتشار، کلید محیطی RAWAG_PLUS_V2_MANUAL_PAYMENTS_ENABLED باید توسط مدیر انتشار فعال شود. در حال حاضر پولی از کاربران دریافت نمی‌شود.</p> : null}
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-2xl border border-violet-100 p-4">
        <div className="flex items-center gap-2"><FlaskConical size={18} className="text-violet-700"/><strong className="text-sm">پرداخت تستی</strong></div>
        <p className="mt-2 text-xs leading-7 text-slate-600">فقط با کد محرمانه حداقل ۱۲ کاراکتری کار می‌کند. کد هش می‌شود؛ هیچ تراکنش بانکی یا دسترسی پولی واقعی ایجاد نمی‌کند.</p>
        <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-bold focus-within:outline-2 focus-within:outline-violet-400"><input type="checkbox" checked={form.demoEnabled} onChange={e=>setForm(p=>({...p,demoEnabled:e.target.checked}))} className="size-4 accent-violet-700"/>فعال باشد</label>
        <label className="block text-xs font-bold">تعیین یا تغییر کد محرمانه
          <input type="password" autoComplete="new-password" minLength={12} maxLength={128}
            placeholder={saved?.testCodeConfigured ? "کد قبلی تنظیم شده؛ برای تغییر کد جدید بده" : "حداقل ۱۲ کاراکتر"}
            value={form.testCode} onChange={e=>setForm(p=>({...p,testCode:e.target.value}))} className={inputClass}/>
        </label>
      </div>
      <div className="rounded-2xl border border-violet-100 p-4">
        <div className="flex items-center gap-2"><CreditCard size={18} className="text-violet-700"/><strong className="text-sm">کارت‌به‌کارت با تأیید دستی</strong></div>
        <p className="mt-2 text-xs leading-7 text-slate-600">۱۵ دقیقه فرصت انتقال و بارگذاری رسید است. ادمین باید واریز را مستقلاً با گردش حساب مطابقت دهد.</p>
        <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-bold"><input type="checkbox" checked={form.manualEnabled} onChange={e=>setForm(p=>({...p,manualEnabled:e.target.checked}))} className="size-4 accent-violet-700"/>فعال باشد</label>
        <label className="block text-xs font-bold">شماره کارت مقصد
          <input inputMode="numeric" dir="ltr" maxLength={16} value={form.cardNumber} onChange={e=>setForm(p=>({...p,cardNumber:e.target.value.replace(/\D/g,"")}))}
            placeholder={saved?.cardNumberMasked ?? "شماره ۱۶ رقمی"} className={inputClass}/>
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-bold">نام صاحب کارت<input value={form.cardholder} maxLength={90} onChange={e=>setForm(p=>({...p,cardholder:e.target.value}))} className={inputClass}/></label>
          <label className="block text-xs font-bold">نام بانک<input value={form.bankName} maxLength={90} onChange={e=>setForm(p=>({...p,bankName:e.target.value}))} className={inputClass}/></label>
        </div>
      </div>
    </div>
    <div className="grid gap-2 sm:grid-cols-2">
      {[["زرین‌پال","zarinpal"],["به‌پرداخت ملت","behpardakht"]].map(([label,id])=>
        <div key={id} className="flex min-h-14 items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 text-xs font-bold text-slate-600">
          <span>{label}</span><span className="rounded-full bg-slate-200 px-2.5 py-1 text-slate-600">غیرفعال · اتصال هنوز انجام نشده</span>
        </div>)}
    </div>
    <label className="block text-xs font-bold text-slate-700">دلیل تغییر (الزامی)
      <input value={form.reason} maxLength={300} onChange={e=>setForm(p=>({...p,reason:e.target.value}))}
        placeholder="حداقل ۸ کاراکتر؛ در لاگ مدیریت ثبت می‌شود" className={inputClass}/>
    </label>
    <button type="button" disabled={busy || loading || !saved || form.reason.trim().length<8}
      onClick={()=>void save()} className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-black text-white transition hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-40">
      {busy ? "در حال ذخیره..." : <><Save size={18}/> ذخیره تنظیمات</>}
    </button>
    <p className="flex items-start gap-2 text-xs font-semibold leading-7 text-slate-600"><ShieldCheck size={17} className="mt-1 shrink-0 text-violet-600"/>فعال بودن روش پرداخت فقط همان روش را قابل انتخاب می‌کند؛ قیمت مصوب و کنترل امنیتی همچنان لازم‌اند.</p>
  </section>;
}
