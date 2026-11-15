"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Megaphone, Save } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { EMPTY_SITE_NOTICE, type SiteNoticeInput } from "@/lib/notifications/site-notice";

function tehranInputToIso(value: string): string | null {
  if (!value) return null;
  const result = new Date(`${value}:00+03:30`);
  return Number.isFinite(result.getTime()) ? result.toISOString() : null;
}

function isoToTehranInput(value: string | null): string {
  if (!value) return "";
  const result = new Date(Date.parse(value) + 3.5 * 60 * 60 * 1000);
  return Number.isFinite(result.getTime()) ? result.toISOString().slice(0, 16) : "";
}

export function SiteNoticeAdminPanel() {
  const [form, setForm] = useState<SiteNoticeInput>({ ...EMPTY_SITE_NOTICE });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/site-notice", { credentials: "include", cache: "no-store" });
      const data = await res.json() as { notice?: SiteNoticeInput; error?: string };
      if (!res.ok) throw new Error(data.error || "دریافت اطلاعیه ناموفق بود.");
      if (data.notice) setForm(data.notice);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "اطلاعیه قابل دریافت نیست.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(load), [load]);

  async function save(nextForm: SiteNoticeInput = form) {
    if (saving) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/admin/site-notice", {
        method: "PUT", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextForm),
      });
      const data = await res.json() as { notice?: SiteNoticeInput; error?: string; message?: string };
      if (!res.ok) throw new Error(data.error || "ذخیره اطلاعیه انجام نشد.");
      if (data.notice) setForm(data.notice);
      setSuccess(data.message || "تغییرات ذخیره شد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ذخیره اطلاعیه ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-violet-100 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-start gap-3">
        <Megaphone className="mt-1 h-5 w-5 text-violet-700" />
        <div>
          <h2 className="text-base font-black text-slate-950">اطلاعیه عمومی سایت</h2>
          <p className="mt-1 text-xs leading-6 text-slate-500">پیام زمان‌دار برای کاربران واردشده و مهمانان؛ با رسیدن زمان پایان خودکار پنهان می‌شود.</p>
        </div>
      </div>
      {loading ? <p className="py-4 text-sm text-slate-500">در حال دریافت تنظیمات…</p> : (
        <div className="grid gap-4">
          <label className="flex cursor-pointer items-center gap-3 text-sm font-bold text-slate-800">
            <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} className="h-4 w-4 accent-violet-700" />
            اطلاعیه فعال باشد
          </label>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="grid gap-1 text-xs font-bold text-slate-700">نوع اطلاعیه
              <select value={form.tone} onChange={(e) => setForm({ ...form, tone: e.target.value as SiteNoticeInput["tone"] })} className="h-11 rounded-xl border border-slate-200 px-3">
                <option value="maintenance">تعمیرات و نگهداری</option>
                <option value="warning">هشدار</option>
                <option value="info">اطلاع‌رسانی</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-700">مخاطبان
              <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value as SiteNoticeInput["audience"] })} className="h-11 rounded-xl border border-slate-200 px-3">
                <option value="all">همه (مهمان و عضو)</option>
                <option value="signed_in">فقط کاربران واردشده</option>
                <option value="guests">فقط مهمانان</option>
              </select>
            </label>
          </div>
          <label className="grid gap-1 text-xs font-bold text-slate-700">عنوان
            <input maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="سایت تا ساعت ۱۸ در دست تعمیر است" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
          </label>
          <label className="grid gap-1 text-xs font-bold text-slate-700">متن
            <textarea maxLength={1500} rows={3} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="ممکن است بعضی بخش‌ها موقتاً در دسترس نباشند." className="rounded-xl border border-slate-200 p-3 text-sm" />
          </label>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="grid gap-1 text-xs font-bold text-slate-700">شروع (به وقت تهران)
              <input type="datetime-local" value={isoToTehranInput(form.startsAt)} onChange={(e) => setForm({ ...form, startsAt: tehranInputToIso(e.target.value) })} className="h-11 rounded-xl border border-slate-200 px-3" />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-700">پایان (به وقت تهران)
              <input type="datetime-local" value={isoToTehranInput(form.endsAt)} onChange={(e) => setForm({ ...form, endsAt: tehranInputToIso(e.target.value) })} className="h-11 rounded-xl border border-slate-200 px-3" />
            </label>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
            <input type="checkbox" checked={form.dismissible} onChange={(e) => setForm({ ...form, dismissible: e.target.checked })} className="h-4 w-4 accent-violet-700" />
            کاربر اجازه بستن اطلاعیه را داشته باشد
          </label>
          {form.tone === "maintenance" ? <p className="flex items-center gap-2 text-xs text-amber-700"><AlertTriangle className="h-4 w-4" />برای اطلاعیه تعمیرات، زمان پایان الزامی است. این ویژگی سایت را از دسترس خارج نمی‌کند.</p> : null}
          {error ? <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">{error}</p> : null}
          {success ? <p role="status" className="rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-700">{success}</p> : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={() => void save({ ...form, enabled: false })} disabled={saving || !form.enabled} className="min-h-11 rounded-xl border border-rose-200 px-4 text-xs font-bold text-rose-700">غیرفعال‌کردن</button>
            <button type="button" disabled={saving} onClick={() => void save()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-bold text-white disabled:opacity-50"><Save className="h-4 w-4" />{saving ? "در حال ذخیره…" : "ذخیره و انتشار"}</button>
          </div>
        </div>
      )}
    </section>
  );
}
