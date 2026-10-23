"use client";

import Link from "next/link";
import { ExternalLink, Globe2, Link2, Loader2, MapPin, Save } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { normalizePublicHttpUrl, normalizePublicSocialUrl } from "@/lib/public-profiles/validation";

type OrganizationType = "startup" | "company" | "brand" | "team" | "other";

type WorkspaceRecord = {
  id: string;
  type: "personal" | "organization";
  displayName: string;
  slug: string;
  avatar: string | null;
  bio: string | null;
  websiteUrl: string | null;
  publicProfile?: {
    socialLinks: Array<{ kind: string; url: string }> | null;
    visibility: "public" | "unlisted" | "private";
  } | null;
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
  linkedinUrl: string;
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
  linkedinUrl: "",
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
    linkedinUrl: Array.isArray(workspace.publicProfile?.socialLinks)
      ? workspace.publicProfile.socialLinks.find((link) => link.kind === "linkedin")?.url ?? ""
      : "",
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
  const [slugSaving, setSlugSaving] = useState(false);
  const [slugDraft, setSlugDraft] = useState("");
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
    setSlugDraft(next.slug);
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

  const identityForm = useMemo(() => ({ ...form, slug: saved.slug }), [form, saved.slug]);
  const savedIdentityForm = useMemo(() => ({ ...saved, slug: saved.slug }), [saved]);
  const dirty = JSON.stringify(identityForm) !== JSON.stringify(savedIdentityForm);
  const slugPreview = useMemo(() => normalizeSlugPreview(slugDraft), [slugDraft]);

  async function save() {
    if (!canEdit || saving) return;
    const displayName = form.displayName.trim();
    if (displayName.length < 2) {
      setMessage({ type: "error", text: "نام عمومی باید حداقل ۲ نویسه داشته باشد." });
      return;
    }
    if (form.websiteUrl.trim() && !normalizePublicHttpUrl(form.websiteUrl.trim())) {
      setMessage({ type: "error", text: "وب‌سایت یا سامانه باید آدرس عمومی معتبر داشته باشد." });
      return;
    }
    if (form.linkedinUrl.trim() && !normalizePublicSocialUrl("linkedin", form.linkedinUrl.trim())) {
      setMessage({ type: "error", text: "لینکدین باید یک لینک معتبر در linkedin.com باشد." });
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
          slug: undefined,
          avatar: form.avatar.trim(),
          bio: form.bio.trim(),
          websiteUrl: form.websiteUrl.trim(),
          linkedinUrl: form.linkedinUrl.trim(),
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

  async function saveSlug() {
    if (!canEdit || slugSaving) return;
    if (!slugPreview) {
      setMessage({ type: "error", text: "شناسه عمومی معتبر نیست." });
      return;
    }
    if (slugPreview === saved.slug) {
      setSlugDraft(saved.slug);
      return;
    }

    setSlugSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/slug`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: slugPreview }),
      });
      const data = await response.json().catch(() => ({})) as { ok?: boolean; slug?: string; previousSlug?: string; message?: string };
      if (!response.ok || !data.ok || !data.slug) throw new Error(data.message || "تغییر آدرس عمومی ناموفق بود.");
      setForm((current) => ({ ...current, slug: data.slug! }));
      setSaved((current) => ({ ...current, slug: data.slug! }));
      setSlugDraft(data.slug);
      setMessage({ type: "success", text: "آدرس عمومی تغییر کرد؛ آدرس قبلی به نشانی جدید هدایت می‌شود." });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "تغییر آدرس عمومی ناموفق بود." });
    } finally {
      setSlugSaving(false);
    }
  }

  if (loading) {
    return <div className="mt-5 flex min-h-48 items-center justify-center rounded-[28px] border border-violet-100 bg-white"><Loader2 className="h-5 w-5 animate-spin text-violet-700" /></div>;
  }

  return (
    <div className="mt-5 space-y-5">
      <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-black text-violet-600">هویت مستقل</p>
            <h2 className="mt-1 text-lg font-black text-slate-950">اطلاعات عمومی منتشرکننده</h2>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">انتخاب کن نام و تصویر تو یا کسب‌وکارت روی محصول‌ها، نیازها و همراهی‌ها چگونه نمایش داده شود.</p>
          </div>
          <Link href={`/creators/${encodeURIComponent(saved.slug || slugPreview)}`} target="_blank" className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-violet-100 px-3 text-xs font-black text-violet-700 no-underline transition-colors duration-150 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200">
            <ExternalLink className="h-4 w-4" /> پیش‌نمایش عمومی
          </Link>
        </div>

        {!canEdit ? <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-800">برای ویرایش این هویت باید مالک یا مدیر فعال فضای کاری باشی. اطلاعات فعلی را می‌توانی مشاهده کنی.</div> : null}
        <div aria-live="polite" aria-atomic="true">{message ? <div className={`mt-4 rounded-2xl border p-4 text-xs font-black ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>{message.text}</div> : null}</div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="نام عمومی / برند" value={form.displayName} onChange={(displayName) => setForm((current) => ({ ...current, displayName }))} disabled={!canEdit} maxLength={100} />
          <Field label="آدرس لوگو یا آواتار" value={form.avatar} onChange={(avatar) => setForm((current) => ({ ...current, avatar }))} disabled={!canEdit} maxLength={500} dir="ltr" placeholder="https://..." />
          <Field label="وب‌سایت یا سامانه سازنده" value={form.websiteUrl} onChange={(websiteUrl) => setForm((current) => ({ ...current, websiteUrl }))} disabled={!canEdit} maxLength={500} dir="ltr" placeholder="https://example.com" icon={<Globe2 className="h-4 w-4 text-violet-600" />} />
          <Field label="لینکدین سازنده" value={form.linkedinUrl} onChange={(linkedinUrl) => setForm((current) => ({ ...current, linkedinUrl }))} disabled={!canEdit} maxLength={500} dir="ltr" placeholder="https://www.linkedin.com/company/example" icon={<ExternalLink className="h-4 w-4 text-violet-600" />} />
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

        <p className="mt-3 text-xs font-semibold leading-6 text-slate-500">وب‌سایت یا سامانه و لینکدین پس از ذخیره، در بخش معرفی صفحه سازنده نمایش داده می‌شوند؛ لینکدین در صورت خصوصی نبودن پروفایل عمومی قابل مشاهده است.</p>

        <label className="mt-4 block">
          <span className="mb-2 block text-xs font-black text-slate-600">معرفی عمومی</span>
          <textarea disabled={!canEdit} value={form.bio} onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))} rows={6} maxLength={1000} className="w-full resize-y rounded-[22px] border border-violet-100 bg-white p-4 text-sm font-semibold leading-8 text-slate-700 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100 disabled:bg-slate-50" placeholder="این هویت چه می‌سازد و برای چه کسانی؟" />
        </label>

        {canEdit ? (
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button type="button" disabled={!dirty || saving} onClick={() => void save()} className="inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[18px] bg-violet-700 px-5 text-sm font-black text-white transition-colors duration-150 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} ذخیره هویت
            </button>
            <button type="button" disabled={!dirty || saving} onClick={() => setForm(saved)} className="min-h-12 flex-1 cursor-pointer rounded-[18px] border border-violet-100 bg-white px-5 text-sm font-black text-slate-600 transition-colors duration-150 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50">لغو تغییرات</button>
          </div>
        ) : null}
      </section>

      <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Link2 className="h-4 w-4" /></span>
          <div>
            <h3 className="text-sm font-black text-slate-950">تغییر آدرس عمومی</h3>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
              این عملیات از تغییر نام برند جداست. بعد از تغییر، آدرس قبلی به آدرس جدید هدایت می‌شود.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <Field label="شناسه جدید" value={slugDraft} onChange={setSlugDraft} disabled={!canEdit || slugSaving} maxLength={64} dir="ltr" />
            <p dir="ltr" className="mt-2 truncate text-left text-[10px] font-bold text-slate-400">/creators/{slugPreview || saved.slug}</p>
          </div>
          {canEdit ? (
            <button
              type="button"
              disabled={slugSaving || !slugPreview || slugPreview === saved.slug}
              onClick={() => void saveSlug()}
              className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-[18px] border border-violet-200 bg-violet-50 px-5 text-xs font-black text-violet-700 transition-colors duration-150 hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {slugSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
              تغییر آدرس
            </button>
          ) : null}
        </div>
      </section>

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
