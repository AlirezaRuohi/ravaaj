"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, MapPin, RefreshCcw, Trash2 } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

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

export function SavedAddressManager() {
  const [rows, setRows] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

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

  async function remove(id: string) {
    if (!window.confirm("این آدرس از دفترچه آدرس حذف شود؟")) return;
    setBusyId(id);
    try {
      const response = await fetch(`/api/me/addresses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "حذف آدرس ناموفق بود.");
      showDashboardToast({ type: "success", title: payload.message || "آدرس حذف شد." });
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
            <p className="mt-3 text-xs font-semibold leading-6 text-slate-600">{row.address}</p>
            <p dir="ltr" className="mt-2 text-left text-[11px] font-black text-slate-400">{row.postalCode}</p>
            <div className="mt-3 flex gap-2">
              {!row.isDefault ? <button type="button" disabled={busyId === row.id} onClick={() => makeDefault(row.id)} className="flex-1 rounded-xl bg-violet-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50">انتخاب به‌عنوان پیش‌فرض</button> : null}
              <button type="button" disabled={busyId === row.id} onClick={() => remove(row.id)} className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-black text-rose-700 disabled:opacity-50"><Trash2 className="h-4 w-4" />حذف</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
