"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Globe2, MapPin, Pencil, Phone, RefreshCcw, Save, Trash2, UserRound, X } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { BeautifulLocationSelect } from "@/components/forms/BeautifulLocationSelect";
import { IRAN_PROVINCES, citiesForProvince } from "@/lib/iran-locations";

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

type AddressDraft = Omit<SavedAddress, "isDefault">;

function normalizeDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export function SavedAddressManager() {
  const [rows, setRows] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [editing, setEditing] = useState<AddressDraft | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/me/addresses", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "دریافت آدرس‌ها ناموفق بود.");
      setRows(Array.isArray(payload.data) ? payload.data : []);
    } catch (error) {
      showDashboardToast({ type: "error", title: error instanceof Error ? error.message : "دریافت آدرس‌ها ناموفق بود." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(load), [load]);

  async function makeDefault(id: string) {
    setBusyId(id);
    try {
      const response = await fetch("/api/me/addresses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isDefault: true }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "تغییر آدرس پیش‌فرض ناموفق بود.");
      showDashboardToast({ type: "success", title: payload.message || "آدرس پیش‌فرض تغییر کرد." });
      await load();
    } catch (error) {
      showDashboardToast({ type: "error", title: error instanceof Error ? error.message : "تغییر آدرس پیش‌فرض ناموفق بود." });
    } finally {
      setBusyId("");
    }
  }

  async function saveEdit() {
    if (!editing) return;
    const recipientPhone = normalizeDigits(editing.recipientPhone).replace(/\D/g, "").slice(0, 11);
    const postalCode = normalizeDigits(editing.postalCode).replace(/\D/g, "").slice(0, 10);
    if (editing.recipientName.trim().length < 3) return showDashboardToast({ type: "error", title: "نام گیرنده را کامل وارد کن." });
    if (!/^09\d{9}$/.test(recipientPhone)) return showDashboardToast({ type: "error", title: "شماره همراه گیرنده معتبر نیست." });
    if (!editing.province || !citiesForProvince(editing.province).includes(editing.city as never)) return showDashboardToast({ type: "error", title: "استان و شهر را درست انتخاب کن." });
    if (editing.address.trim().length < 10) return showDashboardToast({ type: "error", title: "نشانی را کامل‌تر وارد کن." });
    if (!/^\d{10}$/.test(postalCode)) return showDashboardToast({ type: "error", title: "کد پستی باید ۱۰ رقم باشد." });

    setBusyId(editing.id);
    try {
      const response = await fetch("/api/me/addresses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editing,
          label: editing.label.trim() || "آدرس ارسال",
          recipientName: editing.recipientName.trim(),
          recipientPhone,
          address: editing.address.trim(),
          postalCode,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "ویرایش آدرس ناموفق بود.");
      showDashboardToast({ type: "success", title: payload.message || "آدرس ویرایش شد." });
      setEditing(null);
      await load();
    } catch (error) {
      showDashboardToast({ type: "error", title: error instanceof Error ? error.message : "ویرایش آدرس ناموفق بود." });
    } finally {
      setBusyId("");
    }
  }

  async function remove(id: string) {
    if (!window.confirm("این آدرس از دفترچه آدرس حذف شود؟")) return;
    setBusyId(id);
    try {
      const response = await fetch(`/api/me/addresses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "حذف آدرس ناموفق بود.");
      showDashboardToast({ type: "success", title: payload.message || "آدرس حذف شد." });
      if (editing?.id === id) setEditing(null);
      await load();
    } catch (error) {
      showDashboardToast({ type: "error", title: error instanceof Error ? error.message : "حذف آدرس ناموفق بود." });
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="rounded-[26px] border border-violet-100 bg-violet-50/40 p-4 text-right sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-black text-slate-800"><MapPin className="h-4 w-4 text-violet-600" />دفترچه آدرس ارسال</h3>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">تا ۱۲ آدرس ذخیره می‌شود. آدرس پیش‌فرض در خرید هدیه فیزیکی پیشنهاد می‌شود.</p>
        </div>
        <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-violet-100 bg-white px-3 py-2 text-xs font-black text-violet-700 disabled:opacity-50"><RefreshCcw className="h-4 w-4" />به‌روزرسانی</button>
      </div>
      {loading ? <p className="mt-4 text-xs font-black text-slate-400">در حال دریافت آدرس‌ها…</p> : null}
      {!loading && rows.length === 0 ? <p className="mt-4 rounded-2xl bg-white p-4 text-xs font-bold text-slate-500">پس از تکمیل نشانی پیش‌فرض یا ذخیره آدرس هنگام پرداخت، آدرس‌ها اینجا نمایش داده می‌شوند.</p> : null}
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {rows.map((row) => (
          <article key={row.id} className="rounded-2xl border border-violet-100 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-black text-slate-800">{row.label || "آدرس ارسال"}</p>
                <p className="mt-1 text-xs font-bold text-slate-500">{row.province}، {row.city}</p>
              </div>
              {row.isDefault ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />پیش‌فرض</span> : null}
            </div>
            <p className="mt-3 text-xs font-black text-slate-700">{row.recipientName} · <span dir="ltr">{row.recipientPhone}</span></p>
            <p className="mt-2 text-xs font-semibold leading-6 text-slate-600">{row.address}</p>
            <p dir="ltr" className="mt-2 text-left text-[11px] font-black text-slate-400">{row.postalCode}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {!row.isDefault ? <button type="button" disabled={busyId === row.id} onClick={() => makeDefault(row.id)} className="flex-1 rounded-xl bg-violet-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50">انتخاب به‌عنوان پیش‌فرض</button> : null}
              <button type="button" disabled={busyId === row.id} onClick={() => setEditing({ id: row.id, label: row.label, recipientName: row.recipientName, recipientPhone: row.recipientPhone, province: row.province, city: row.city, address: row.address, postalCode: row.postalCode })} className="inline-flex items-center justify-center gap-1 rounded-xl border border-violet-100 bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 disabled:opacity-50"><Pencil className="h-4 w-4" />ویرایش</button>
              <button type="button" disabled={busyId === row.id} onClick={() => remove(row.id)} className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-black text-rose-700 disabled:opacity-50"><Trash2 className="h-4 w-4" />حذف</button>
            </div>
          </article>
        ))}
      </div>

      {editing ? <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="ویرایش آدرس ذخیره‌شده">
        <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[28px] bg-white p-5 shadow-2xl sm:p-6">
          <div className="flex items-center justify-between gap-3"><div><h4 className="text-base font-black text-slate-900">ویرایش آدرس ارسال</h4><p className="mt-1 text-xs font-bold text-slate-500">استان و شهر دقیقاً از همان فهرست تنظیمات حساب انتخاب می‌شوند.</p></div><button type="button" onClick={() => setEditing(null)} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600" aria-label="بستن"><X className="h-4 w-4" /></button></div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5"><span className="text-xs font-black text-slate-600">عنوان آدرس</span><input value={editing.label} onChange={(event) => setEditing((current) => current ? { ...current, label: event.target.value } : current)} maxLength={80} className="h-12 w-full rounded-2xl border border-violet-100 px-4 text-sm font-bold outline-none focus:border-violet-400" placeholder="خانه، محل کار…" /></label>
            <label className="space-y-1.5"><span className="flex items-center gap-1 text-xs font-black text-slate-600"><UserRound className="h-3.5 w-3.5" />نام گیرنده</span><input value={editing.recipientName} onChange={(event) => setEditing((current) => current ? { ...current, recipientName: event.target.value } : current)} maxLength={120} className="h-12 w-full rounded-2xl border border-violet-100 px-4 text-sm font-bold outline-none focus:border-violet-400" /></label>
            <label className="space-y-1.5"><span className="flex items-center gap-1 text-xs font-black text-slate-600"><Phone className="h-3.5 w-3.5" />شماره همراه گیرنده</span><input dir="ltr" inputMode="numeric" value={editing.recipientPhone} onChange={(event) => setEditing((current) => current ? { ...current, recipientPhone: normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 11) } : current)} className="h-12 w-full rounded-2xl border border-violet-100 px-4 text-left text-sm font-bold outline-none focus:border-violet-400" /></label>
            <span />
            <BeautifulLocationSelect label="استان" icon={MapPin} value={editing.province} options={IRAN_PROVINCES} placeholder="استان را انتخاب کن" onChange={(province) => setEditing((current) => current ? { ...current, province, city: "" } : current)} />
            <BeautifulLocationSelect label="شهر" icon={Globe2} value={editing.city} options={citiesForProvince(editing.province)} placeholder={editing.province ? "شهر را انتخاب کن" : "ابتدا استان را انتخاب کن"} disabled={!editing.province} onChange={(city) => setEditing((current) => current ? { ...current, city } : current)} />
            <label className="space-y-1.5 sm:col-span-2"><span className="text-xs font-black text-slate-600">نشانی کامل</span><textarea value={editing.address} onChange={(event) => setEditing((current) => current ? { ...current, address: event.target.value } : current)} rows={4} maxLength={800} className="w-full rounded-2xl border border-violet-100 p-4 text-sm font-bold outline-none focus:border-violet-400" /></label>
            <label className="space-y-1.5"><span className="text-xs font-black text-slate-600">کد پستی</span><input dir="ltr" inputMode="numeric" value={editing.postalCode} onChange={(event) => setEditing((current) => current ? { ...current, postalCode: normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 10) } : current)} className="h-12 w-full rounded-2xl border border-violet-100 px-4 text-left text-sm font-bold outline-none focus:border-violet-400" /></label>
          </div>
          <div className="mt-5 flex gap-2"><button type="button" onClick={saveEdit} disabled={busyId === editing.id} className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white disabled:opacity-50"><Save className="h-4 w-4" />{busyId === editing.id ? "در حال ذخیره…" : "ذخیره ویرایش"}</button><button type="button" onClick={() => setEditing(null)} className="h-12 rounded-2xl border border-slate-200 px-5 text-sm font-black text-slate-600">انصراف</button></div>
        </div>
      </div> : null}
    </section>
  );
}
