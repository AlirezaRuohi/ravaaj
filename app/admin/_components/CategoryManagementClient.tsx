"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Eye, EyeOff, Loader2, Pencil, Plus, RefreshCw, Save, Search, Tags, Trash2, X } from "lucide-react";
import type { CategoryScope, ManagedContentCategory } from "@/lib/content-category-registry";

const SCOPE_OPTIONS: Array<{ value: CategoryScope; label: string }> = [
  { value: "products", label: "محصولات" },
  { value: "needs", label: "نیازها" },
  { value: "hamrahi", label: "همراهی‌ها" },
];

type Draft = {
  id?: string;
  title: string;
  description: string;
  image: string;
  scopes: CategoryScope[];
  active: boolean;
  sortOrder: string;
};

const EMPTY_DRAFT: Draft = {
  title: "",
  description: "",
  image: "",
  scopes: ["products", "needs", "hamrahi"],
  active: true,
  sortOrder: "0",
};

function toDraft(category: ManagedContentCategory): Draft {
  return {
    id: category.id,
    title: category.title,
    description: category.description,
    image: category.image ?? "",
    scopes: category.scopes,
    active: category.active,
    sortOrder: String(category.sortOrder),
  };
}

export function CategoryManagementClient() {
  const [categories, setCategories] = useState<ManagedContentCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/content-categories", { headers: { Accept: "application/json" }, cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "دریافت دسته‌بندی‌ها ناموفق بود.");
      setCategories(Array.isArray(payload.categories) ? payload.categories : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "دریافت دسته‌بندی‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const visible = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa");
    if (!normalized) return categories;
    return categories.filter((category) => [category.title, category.description, ...category.scopes].join(" ").toLocaleLowerCase("fa").includes(normalized));
  }, [categories, query]);

  function toggleScope(scope: CategoryScope) {
    if (!draft) return;
    setDraft({
      ...draft,
      scopes: draft.scopes.includes(scope) ? draft.scopes.filter((item) => item !== scope) : [...draft.scopes, scope],
    });
  }

  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/content-categories", {
        method: draft.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          ...draft,
          sortOrder: Number(draft.sortOrder) || 0,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "ذخیره دسته‌بندی ناموفق بود.");
      setMessage(draft.id ? "تغییرات دسته‌بندی ذخیره شد." : "دسته‌بندی جدید ساخته شد.");
      setDraft(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ذخیره دسته‌بندی ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  async function deactivate(category: ManagedContentCategory) {
    if (!category.active) return;
    if (!window.confirm(`دسته «${category.title}» غیرفعال شود؟ محتوای قبلی حذف نمی‌شود.`)) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/content-categories?id=${encodeURIComponent(category.id)}`, { method: "DELETE", headers: { Accept: "application/json" } });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "غیرفعال‌سازی ناموفق بود.");
      setMessage("دسته غیرفعال شد؛ محتوای قبلی دست‌نخورده باقی مانده است.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "غیرفعال‌سازی ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5" dir="rtl">
      <section className="rounded-[26px] border border-violet-100 bg-white p-5 shadow-[0_18px_55px_rgba(76,29,149,.06)] sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 ring-1 ring-violet-100">
              <Tags className="h-4 w-4" /> رجیستری مرکزی دسته‌بندی‌ها
            </div>
            <h1 className="text-2xl font-black text-slate-950 sm:text-3xl">مدیریت دسته‌بندی محتوا</h1>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-7 text-slate-500">
              دسته‌های محصولات، نیازها و همراهی‌ها از همین‌جا کنترل می‌شوند. هر دسته می‌تواند برای یک یا چند نوع محتوا فعال باشد.
            </p>
          </div>
          <button type="button" onClick={() => setDraft({ ...EMPTY_DRAFT })} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-black text-white shadow-[0_10px_28px_rgba(109,40,217,.2)] transition hover:bg-violet-800">
            <Plus className="h-4 w-4" /> دسته جدید
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pr-10 pl-3 text-sm font-bold outline-none transition focus:border-violet-300 focus:bg-white focus:ring-4 focus:ring-violet-100" placeholder="جستجو در دسته‌بندی‌ها…" />
          </label>
          <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 hover:bg-slate-50 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> بروزرسانی
          </button>
        </div>
      </section>

      {message ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">{message}</div> : null}
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div> : null}

      <section className="overflow-hidden rounded-[26px] border border-slate-200 bg-white shadow-[0_16px_45px_rgba(15,23,42,.04)]">
        {loading ? (
          <div className="flex min-h-52 items-center justify-center gap-2 text-sm font-bold text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /> در حال دریافت دسته‌بندی‌ها…</div>
        ) : visible.length === 0 ? (
          <div className="p-12 text-center text-sm font-bold text-slate-500">دسته‌بندی‌ای پیدا نشد.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visible.map((category) => (
              <article key={category.id} className={`grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center ${category.active ? "" : "bg-slate-50/70 opacity-70"}`}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-base font-black text-slate-900">{category.title}</strong>
                    <span className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-black ${category.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>
                      {category.active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      {category.active ? "فعال" : "غیرفعال"}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-black text-slate-500">ترتیب {category.sortOrder.toLocaleString("fa-IR")}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm font-semibold leading-6 text-slate-500">{category.description || "بدون توضیح"}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {SCOPE_OPTIONS.filter((option) => category.scopes.includes(option.value)).map((option) => (
                      <span key={option.value} className="rounded-lg bg-violet-50 px-2.5 py-1 text-[11px] font-black text-violet-700 ring-1 ring-violet-100">{option.label}</span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setDraft(toDraft(category))} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-700 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"><Pencil className="h-4 w-4" /> ویرایش</button>
                  {category.active ? <button type="button" onClick={() => void deactivate(category)} disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-xl border border-rose-200 bg-white px-3 text-xs font-black text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"><Trash2 className="h-4 w-4" /> غیرفعال</button> : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {draft ? (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/30 p-3 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label={draft.id ? "ویرایش دسته‌بندی" : "ساخت دسته‌بندی"}>
          <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-[26px] border border-violet-100 bg-white p-5 shadow-[0_30px_90px_rgba(15,23,42,.24)] sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div><p className="text-xs font-black text-violet-600">{draft.id ? "ویرایش" : "دسته جدید"}</p><h2 className="mt-1 text-xl font-black text-slate-950">{draft.id ? draft.title : "ساخت دسته‌بندی"}</h2></div>
              <button type="button" onClick={() => setDraft(null)} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200"><X className="h-5 w-5" /></button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5"><span className="text-xs font-black text-slate-700">نام دسته</span><input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" /></label>
              <label className="space-y-1.5"><span className="text-xs font-black text-slate-700">ترتیب نمایش</span><input type="number" min="0" value={draft.sortOrder} onChange={(event) => setDraft({ ...draft, sortOrder: event.target.value })} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" /></label>
              <label className="space-y-1.5 sm:col-span-2"><span className="text-xs font-black text-slate-700">توضیح</span><textarea rows={3} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold leading-6 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" /></label>
              <label className="space-y-1.5 sm:col-span-2"><span className="text-xs font-black text-slate-700">تصویر (اختیاری)</span><input value={draft.image} onChange={(event) => setDraft({ ...draft, image: event.target.value })} placeholder="/images/categories/... یا https://..." className="h-11 w-full rounded-xl border border-slate-200 px-3 text-left text-sm font-semibold outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" dir="ltr" /></label>
            </div>

            <fieldset className="mt-5"><legend className="mb-2 text-xs font-black text-slate-700">این دسته برای کدام محتواها باشد؟</legend><div className="grid gap-2 sm:grid-cols-3">{SCOPE_OPTIONS.map((option) => { const checked = draft.scopes.includes(option.value); return <button key={option.value} type="button" onClick={() => toggleScope(option.value)} className={`flex h-11 items-center justify-between rounded-xl border px-3 text-sm font-black transition ${checked ? "border-violet-300 bg-violet-50 text-violet-700" : "border-slate-200 bg-white text-slate-500"}`}><span>{option.label}</span><span className={`grid h-5 w-5 place-items-center rounded-md border ${checked ? "border-violet-600 bg-violet-600 text-white" : "border-slate-300"}`}>{checked ? <Check className="h-3.5 w-3.5" /> : null}</span></button>; })}</div></fieldset>

            <label className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-3"><span><strong className="block text-sm font-black text-slate-800">نمایش عمومی</strong><small className="mt-1 block text-xs font-semibold text-slate-500">با غیرفعال کردن، دسته از انتخاب‌های عمومی حذف می‌شود.</small></span><input type="checkbox" checked={draft.active} onChange={(event) => setDraft({ ...draft, active: event.target.checked })} className="h-5 w-5 accent-violet-700" /></label>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setDraft(null)} className="h-11 rounded-xl border border-slate-200 px-4 text-sm font-black text-slate-600 hover:bg-slate-50">انصراف</button>
              <button type="button" onClick={() => void save()} disabled={saving} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-black text-white hover:bg-violet-800 disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} ذخیره</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
