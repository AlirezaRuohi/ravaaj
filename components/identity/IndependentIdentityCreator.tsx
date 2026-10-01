"use client";

import { BriefcaseBusiness, Loader2, Plus } from "lucide-react";
import { useState } from "react";

type OrganizationType = "startup" | "company" | "brand" | "team" | "other";

export default function IndependentIdentityCreator() {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    displayName: "",
    slug: "",
    organizationType: "brand" as OrganizationType,
    websiteUrl: "",
    industry: "",
    city: "",
  });

  async function create() {
    if (saving) return;
    if (form.displayName.trim().length < 2) {
      setMessage("نام هویت مستقل باید حداقل ۲ نویسه داشته باشد.");
      return;
    }
    if (form.websiteUrl.trim() && !/^https?:\/\//i.test(form.websiteUrl.trim())) {
      setMessage("وب‌سایت باید با http:// یا https:// شروع شود.");
      return;
    }

    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/me/workspaces", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          displayName: form.displayName.trim(),
          slug: form.slug.trim(),
          websiteUrl: form.websiteUrl.trim(),
          industry: form.industry.trim(),
          city: form.city.trim(),
        }),
      });
      const data = await response.json().catch(() => ({})) as { ok?: boolean; workspace?: { id: string }; message?: string };
      if (!response.ok || !data.ok || !data.workspace?.id) throw new Error(data.message || "ساخت هویت مستقل ناموفق بود.");
      window.location.assign(`/me/workspaces?view=identity&workspace=${encodeURIComponent(data.workspace.id)}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ساخت هویت مستقل ناموفق بود.");
      setSaving(false);
    }
  }

  return (
    <section className="mt-5 rounded-[28px] border border-dashed border-violet-200 bg-violet-50/40 p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2"><BriefcaseBusiness className="h-4 w-4 text-violet-700" /><h2 className="text-sm font-black text-slate-900">هویت مستقل جدید</h2></div>
          <p className="mt-2 text-xs font-bold leading-6 text-slate-500">برای برند، تیم یا شرکت می‌توانی یک هویت مستقل بسازی؛ بدون اینکه مجبور باشی همکار دعوت کنی یا Plus داشته باشی.</p>
        </div>
        <button type="button" onClick={() => setOpen((value) => !value)} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-black text-violet-700 shadow-sm ring-1 ring-violet-100">
          <Plus className="h-4 w-4" /> {open ? "بستن فرم" : "ساخت هویت مستقل"}
        </button>
      </div>

      {open ? (
        <div className="mt-5 border-t border-violet-100 pt-5">
          {message ? <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-black text-rose-700">{message}</div> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={form.displayName} onChange={(event) => setForm((current) => ({ ...current, displayName: event.target.value }))} maxLength={100} placeholder="نام برند یا تیم" className="h-11 rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none" />
            <input dir="ltr" value={form.slug} onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value }))} maxLength={64} placeholder="public-slug (اختیاری)" className="h-11 rounded-xl border border-violet-100 bg-white px-3 text-left text-sm font-bold outline-none" />
            <select value={form.organizationType} onChange={(event) => setForm((current) => ({ ...current, organizationType: event.target.value as OrganizationType }))} className="h-11 rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold">
              <option value="brand">برند</option><option value="startup">استارتاپ</option><option value="company">شرکت</option><option value="team">تیم</option><option value="other">سایر</option>
            </select>
            <input value={form.industry} onChange={(event) => setForm((current) => ({ ...current, industry: event.target.value }))} maxLength={120} placeholder="حوزه فعالیت" className="h-11 rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none" />
            <input value={form.city} onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))} maxLength={80} placeholder="شهر عمومی" className="h-11 rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none" />
            <input dir="ltr" value={form.websiteUrl} onChange={(event) => setForm((current) => ({ ...current, websiteUrl: event.target.value }))} maxLength={500} placeholder="https://example.com" className="h-11 rounded-xl border border-violet-100 bg-white px-3 text-left text-sm font-bold outline-none" />
          </div>
          <button type="button" disabled={saving} onClick={() => void create()} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-50">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} ساخت و رفتن به ویرایش
          </button>
        </div>
      ) : null}
    </section>
  );
}
