"use client";

import Link from "next/link";
import { ExternalLink, Loader2, MapPin, Save, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { UserAvatar } from "@/components/UserAvatar";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type OrganizationType = "startup" | "company" | "brand" | "team" | "other";

type WorkspaceRecord = {
  id: string;
  type: "personal" | "organization";
  displayName: string;
  slug: string;
  avatar: string | null;
  bio: string | null;
  websiteUrl: string | null;
  organization: {
    organizationType: OrganizationType;
    industry: string | null;
    city: string | null;
  } | null;
};

type FormState = {
  displayName: string;
  slug: string;
  avatar: string;
  bio: string;
  websiteUrl: string;
  organizationType: OrganizationType;
  industry: string;
  city: string;
};

const EMPTY: FormState = {
  displayName: "",
  slug: "",
  avatar: "",
  bio: "",
  websiteUrl: "",
  organizationType: "other",
  industry: "",
  city: "",
};

function fromWorkspace(workspace: WorkspaceRecord): FormState {
  return {
    displayName: workspace.displayName ?? "",
    slug: workspace.slug ?? "",
    avatar: workspace.avatar ?? "",
    bio: workspace.bio ?? "",
    websiteUrl: workspace.websiteUrl ?? "",
    organizationType: workspace.organization?.organizationType ?? "other",
    industry: workspace.organization?.industry ?? "",
    city: workspace.organization?.city ?? "",
  };
}

function normalizeSlugPreview(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[‌‍‎‏]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export default function WorkspaceIdentityEditor({
  workspaceId,
  canEdit,
}: {
  workspaceId: string;
  canEdit: boolean;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saved, setSaved] = useState<FormState>(EMPTY);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}`, {
      credentials: "include",
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({})) as { workspace?: WorkspaceRecord; message?: string };
    if (!response.ok || !data.workspace) throw new Error(data.message || "دریافت هویت مستقل ناموفق بود.");
    const next = fromWorkspace(data.workspace);
    setForm(next);
    setSaved(next);
  }, [workspaceId]);

  useEffect(() => {
    let alive = true;
    const cancel = scheduleEffectTask(async () => {
      try {
        await load();
      } catch (error) {
        if (alive) setMessage({ type: "error", text: error instanceof Error ? error.message : "خطا در دریافت هویت" });
      } finally {
        if (alive) setLoading(false);
      }
    });
    return () => { alive = false; cancel(); };
  }, [load]);

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const slugPreview = useMemo(() => normalizeSlugPreview(form.slug), [form.slug]);

  async function save() {
    if (!canEdit || saving) return;
    const displayName = form.displayName.trim();
    if (displayName.length < 2) {
      setMessage({ type: "error", text: "نام عمومی باید حداقل ۲ نویسه داشته باشد." });
      return;
    }
    if (!slugPreview) {
      setMessage({ type: "error", text: "شناسه عمومی معتبر نیست." });
      return;
    }
    if (form.websiteUrl.trim() && !/^https?:\/\//i.test(form.websiteUrl.trim())) {
      setMessage({ type: "error", text: "وب‌سایت باید با http:// یا https:// شروع شود." });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          displayName,
          slug: slugPreview,
          avatar: form.avatar.trim(),
          bio: form.bio.trim(),
          websiteUrl: form.websiteUrl.trim(),
          industry: form.industry.trim(),
          city: form.city.trim(),
        }),
      });
      const data = await response.json().catch(() => ({})) as { ok?: boolean; workspace?: WorkspaceRecord; message?: string };
      if (!response.ok || !data.ok || !data.workspace) throw new Error(data.message || "ذخیره هویت مستقل ناموفق بود.");
      const next = fromWorkspace(data.workspace);
      setForm(next);
      setSaved(next);
      setMessage({ type: "success", text: "هویت عمومی با موفقیت ذخیره شد." });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "ذخیره هویت ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="mt-5 flex min-h-48 items-center justify-center rounded-[28px] border border-violet-100 bg-white"><Loader2 className="h-5 w-5 animate-spin text-violet-700" /></div>;
  }

  return (
    <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-black text-violet-600">هویت مستقل</p>
            <h2 className="mt-1 text-lg font-black text-slate-950">اطلاعات عمومی منتشرکننده</h2>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">نام برند به ساخت تیم یا Plus وابسته نیست. همکاران را فقط در صورت نیاز اضافه کن.</p>
          </div>
          <Link href={`/makers/${encodeURIComponent(saved.slug || slugPreview)}`} target="_blank" className="inline-flex h-10 items-center gap-2 rounded-xl border border-violet-100 px-3 text-xs font-black text-violet-700 no-underline">
            <ExternalLink className="h-4 w-4" /> پیش‌نمایش عمومی
          </Link>
        </div>

        {!canEdit ? <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-800">برای ویرایش این هویت باید مالک یا مدیر فعال فضای کاری باشی. اطلاعات فعلی را می‌توانی مشاهده کنی.</div> : null}
        {message ? <div className={`mt-4 rounded-2xl border p-4 text-xs font-black ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>{message.text}</div> : null}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="نام عمومی / برند" value={form.displayName} onChange={(displayName) => setForm((current) => ({ ...current, displayName }))} disabled={!canEdit} maxLength={100} />
          <Field label="شناسه عمومی" value={form.slug} onChange={(slug) => setForm((current) => ({ ...current, slug }))} disabled={!canEdit} maxLength={64} dir="ltr" />
          <Field label="آدرس لوگو یا آواتار" value={form.avatar} onChange={(avatar) => setForm((current) => ({ ...current, avatar }))} disabled={!canEdit} maxLength={500} dir="ltr" placeholder="https://..." />
          <Field label="وب‌سایت" value={form.websiteUrl} onChange={(websiteUrl) => setForm((current) => ({ ...current, websiteUrl }))} disabled={!canEdit} maxLength={500} dir="ltr" placeholder="https://example.com" />
          <label className="block">
            <span className="mb-2 block text-xs font-black text-slate-600">نوع هویت</span>
            <select disabled={!canEdit} value={form.organizationType} onChange={(event) => setForm((current) => ({ ...current, organizationType: event.target.value as OrganizationType }))} className="h-12 w-full rounded-[18px] border border-violet-100 bg-white px-3 text-sm font-bold text-slate-700 outline-none disabled:bg-slate-50">
              <option value="startup">استارتاپ</option>
              <option value="company">شرکت</option>
              <option value="brand">برند</option>
              <option value="team">تیم</option>
              <option value="other">سایر</option>
            </select>
          </label>
          <Field label="حوزه فعالیت" value={form.industry} onChange={(industry) => setForm((current) => ({ ...current, industry }))} disabled={!canEdit} maxLength={120} />
          <Field label="شهر عمومی" value={form.city} onChange={(city) => setForm((current) => ({ ...current, city }))} disabled={!canEdit} maxLength={80} icon={<MapPin className="h-4 w-4" />} />
        </div>

        <label className="mt-4 block">
          <span className="mb-2 block text-xs font-black text-slate-600">معرفی عمومی</span>
          <textarea disabled={!canEdit} value={form.bio} onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))} rows={6} maxLength={1000} className="w-full resize-y rounded-[22px] border border-violet-100 bg-white p-4 text-sm font-semibold leading-8 text-slate-700 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100 disabled:bg-slate-50" placeholder="این هویت چه می‌سازد و برای چه کسانی؟" />
        </label>

        {canEdit ? (
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button type="button" disabled={!dirty || saving} onClick={() => void save()} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[18px] bg-violet-700 px-5 text-sm font-black text-white disabled:opacity-50">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} ذخیره هویت
            </button>
            <button type="button" disabled={!dirty || saving} onClick={() => setForm(saved)} className="min-h-12 flex-1 rounded-[18px] border border-violet-100 bg-white px-5 text-sm font-black text-slate-600 disabled:opacity-50">لغو تغییرات</button>
          </div>
        ) : null}
      </section>

      <aside className="sticky top-24 rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm">
        <p className="text-xs font-black text-violet-700">پیش‌نمایش عمومی</p>
        <div className="mt-4 overflow-hidden rounded-[24px] border border-violet-100">
          <div className="h-20 bg-[radial-gradient(circle_at_70%_20%,rgba(124,58,237,.25),transparent_42%),linear-gradient(120deg,#ede9fe,#fff)]" />
          <div className="px-4 pb-5">
            <UserAvatar avatar={form.avatar || null} name={form.displayName} className="-mt-8 h-16 w-16 rounded-[22px] border-4 border-white text-sm shadow" />
            <h3 className="mt-3 text-lg font-black text-slate-950">{form.displayName || "نام هویت"}</h3>
            <p dir="ltr" className="mt-1 truncate text-left text-xs font-black text-violet-700">rawag.ir/makers/{slugPreview || "slug"}</p>
            <p className="mt-3 text-xs font-bold leading-6 text-slate-500">{form.bio || "معرفی عمومی هویت در اینجا دیده می‌شود."}</p>
            {form.city ? <p className="mt-3 flex items-center gap-1 text-[11px] font-bold text-slate-400"><MapPin className="h-3.5 w-3.5" />{form.city}</p> : null}
          </div>
        </div>
        <div className="mt-4 rounded-[20px] bg-violet-50/60 p-4">
          <div className="flex items-center gap-2 text-xs font-black text-slate-700"><ShieldCheck className="h-4 w-4 text-violet-700" /> مرز دسترسی</div>
          <p className="mt-2 text-[11px] font-bold leading-6 text-slate-500">نقش‌های داخلی، اطلاعات مالی، اعضای مخفی و داده‌های billing در این پیش‌نمایش عمومی قرار نمی‌گیرند.</p>
        </div>
      </aside>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  disabled,
  maxLength,
  dir = "rtl",
  placeholder,
  icon,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  maxLength: number;
  dir?: "rtl" | "ltr";
  placeholder?: string;
  icon?: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-black text-slate-600">{label}</span>
      <span className="flex h-12 items-center gap-2 rounded-[18px] border border-violet-100 bg-white px-3 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
        {icon}
        <input dir={dir} disabled={disabled} value={value} onChange={(event) => onChange(event.target.value)} maxLength={maxLength} placeholder={placeholder} className={`h-full min-w-0 flex-1 bg-transparent text-sm font-bold text-slate-700 outline-none disabled:text-slate-400 ${dir === "ltr" ? "text-left" : "text-right"}`} />
      </span>
    </label>
  );
}
