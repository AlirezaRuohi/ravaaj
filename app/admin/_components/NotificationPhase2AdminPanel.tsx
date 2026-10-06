"use client";

import { LoaderCircle, Save, ShieldCheck, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type AdminRow = { id: string; name: string; email: string; role: string; eligibleEventTypes: string[] };
type EventRow = { type: string; label: string; selectedAdminIds: string[]; inheritedDefault: boolean };

export function NotificationPhase2AdminPanel() {
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [draft, setDraft] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  const load = useCallback(async () => {
    setFeedback("");
    try {
      const response = await fetch("/api/admin/notification-recipients", { cache: "no-store", credentials: "include" });
      if (!response.ok) {
        if (response.status === 403) { setLoading(false); return; }
        throw new Error("دریافت تنظیمات گیرندگان انجام نشد.");
      }
      const payload = await response.json() as { admins?: AdminRow[]; events?: EventRow[] };
      const nextEvents = Array.isArray(payload.events) ? payload.events : [];
      setAdmins(Array.isArray(payload.admins) ? payload.admins : []);
      setEvents(nextEvents);
      setDraft(Object.fromEntries(nextEvents.map((event) => [event.type, event.selectedAdminIds])));
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "دریافت تنظیمات گیرندگان انجام نشد.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => scheduleEffectTask(load), [load]);

  const toggle = (eventType: string, adminId: string) => {
    setDraft((current) => {
      const ids = new Set(current[eventType] ?? []);
      if (ids.has(adminId)) ids.delete(adminId); else ids.add(adminId);
      return { ...current, [eventType]: Array.from(ids) };
    });
  };

  const save = async (eventType: string) => {
    if (busy) return;
    setBusy(eventType); setFeedback("");
    try {
      const response = await fetch("/api/admin/notification-recipients", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventType, adminIds: draft[eventType] ?? [] }),
      });
      const payload = await response.json().catch(() => ({})) as { error?: string; message?: string; events?: EventRow[] };
      if (!response.ok) throw new Error(payload.error || "ذخیره گیرندگان انجام نشد.");
      const nextEvents = Array.isArray(payload.events) ? payload.events : events;
      setEvents(nextEvents);
      setDraft(Object.fromEntries(nextEvents.map((event) => [event.type, event.selectedAdminIds])));
      setFeedback(payload.message || "گیرندگان ذخیره شدند.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "ذخیره گیرندگان انجام نشد.");
    } finally { setBusy(null); }
  };

  if (!loading && !events.length && !feedback) return null;
  return (
    <section className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-[0_12px_36px_rgba(76,29,149,.06)]">
      <div className="flex flex-col gap-3 border-b border-violet-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div><div className="flex items-center gap-2 text-violet-700"><Users className="h-5 w-5" /><span className="text-xs font-black">اعلان‌های عملیاتی فاز ۲</span></div><h2 className="mt-2 text-lg font-black text-slate-950">گیرندگان مدیریتی</h2><p className="mt-1 max-w-3xl text-xs font-bold leading-6 text-slate-500">برای ثبت‌نام، بررسی محتوا، پشتیبانی، مالی و اختلال ارسال مشخص کن کدام مدیران اعلان داخل پنل و ایمیل را دریافت کنند. فقط مدیر فعال و دارای دسترسی مرتبط قابل انتخاب است.</p></div>
        <div className="rounded-2xl bg-emerald-50 px-3 py-2 text-[11px] font-black text-emerald-700"><ShieldCheck className="ml-1 inline h-4 w-4" />SMS اعلان‌ها خاموش است</div>
      </div>
      {feedback ? <div role="status" aria-live="polite" className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600">{feedback}</div> : null}
      {loading ? <div className="grid place-items-center py-10 text-violet-600"><LoaderCircle className="h-6 w-6 animate-spin" /></div> : null}
      {!loading ? <div className="mt-4 grid gap-4 xl:grid-cols-2">{events.map((event) => {
        const selected=new Set(draft[event.type]??[]);
        return <article key={event.type} className="rounded-2xl border border-slate-100 p-4">
          <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><h3 className="text-sm font-black text-slate-900">{event.label}</h3><p className="mt-1 text-[10px] font-bold text-slate-400">{event.inheritedDefault ? "پیش‌فرض فعلی: مدیران کل فعال و مجاز" : "انتخاب اختصاصی ذخیره شده"}</p></div><button type="button" disabled={Boolean(busy)} onClick={() => void save(event.type)} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-violet-700 px-3 text-xs font-black text-white disabled:opacity-50">{busy===event.type?<LoaderCircle className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>} ذخیره</button></div>
          <div className="mt-3 grid gap-2">{admins.map((admin) => {
            const eligible=admin.eligibleEventTypes.includes(event.type);
            return <label key={admin.id} className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2 ${eligible?"cursor-pointer border-slate-100 bg-slate-50/70":"cursor-not-allowed border-slate-100 bg-slate-50 opacity-45"}`}><input type="checkbox" disabled={!eligible||Boolean(busy)} checked={eligible&&selected.has(admin.id)} onChange={() => toggle(event.type,admin.id)} className="h-4 w-4 accent-violet-700"/><span className="min-w-0 flex-1"><span className="block truncate text-xs font-black text-slate-800">{admin.name||admin.email}</span><span className="mt-0.5 block truncate text-[10px] font-bold text-slate-400">{admin.role} · {admin.email}</span></span></label>;
          })}</div>
        </article>;
      })}</div> : null}
    </section>
  );
}
