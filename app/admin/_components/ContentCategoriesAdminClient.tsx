"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Check,
  CirclePlus,
  Edit3,
  FolderTree,
  Image as ImageIcon,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AdminToast, Badge, Card, MetricCard, PageHeader, cn } from "./AdminPrimitives";

type Scope = "product" | "need" | "idea" | "campaign";

type Usage = {
  products: number;
  needs: number;
  ideas: number;
  campaigns: number;
  total: number;
};

type Category = {
  id: string;
  slug: string;
  title: string;
  description: string;
  image: string;
  aliases: string[];
  scopes: Scope[];
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
  usage: Usage;
};

type ApiPayload = {
  data?: Category[] | Category;
  total?: number;
  active?: number;
  message?: string;
  error?: string;
  code?: string;
  usage?: Usage;
};

type Draft = {
  id?: string;
  slug: string;
  title: string;
  description: string;
  image: string;
  aliases: string;
  scopes: Scope[];
  sortOrder: string;
  isActive: boolean;
};

const ALL_SCOPES: Scope[] = ["product", "need", "idea", "campaign"];
const EMPTY_DRAFT: Draft = {
  slug: "",
  title: "",
  description: "",
  image: "",
  aliases: "",
  scopes: [...ALL_SCOPES],
  sortOrder: "100",
  isActive: true,
};

function fa(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value);
}

function scopeLabel(scope: Scope) {
  if (scope === "product") return "محصول";
  if (scope === "need") return "نیاز";
  if (scope === "idea") return "ایده";
  return "همراهی";
}

function normalizeSlugPreview(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function draftFromCategory(category: Category): Draft {
  return {
    id: category.id,
    slug: category.slug,
    title: category.title,
    description: category.description,
    image: category.image,
    aliases: category.aliases.join("، "),
    scopes: [...category.scopes],
    sortOrder: String(category.sortOrder),
    isActive: category.isActive,
  };
}

function parsedAliases(value: string) {
  return value
    .split(/[،,\n]/g)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 20);
}

function parsedOrder(value: string) {
  const numeric = Number(value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))));
  return Number.isFinite(numeric) ? Math.max(0, Math.min(10_000, Math.floor(numeric))) : 100;
}

export function ContentCategoriesAdminClient() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [editorOpen, setEditorOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [showInactive, setShowInactive] = useState(true);
  const [deleteArmed, setDeleteArmed] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "error" | "warning"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/content-categories", { cache: "no-store" });
      const payload = await response.json().catch(() => ({})) as ApiPayload;
      if (!response.ok) throw new Error(payload.error || "دریافت دسته‌بندی‌ها ناموفق بود.");
      setCategories(Array.isArray(payload.data) ? payload.data : []);
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "دریافت دسته‌بندی‌ها ناموفق بود." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const visible = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa-IR");
    return categories.filter((category) => {
      if (!showInactive && !category.isActive) return false;
      if (!normalized) return true;
      return [category.title, category.slug, category.description, ...category.aliases]
        .some((value) => value.toLocaleLowerCase("fa-IR").includes(normalized));
    });
  }, [categories, query, showInactive]);

  const totals = useMemo(() => ({
    active: categories.filter((item) => item.isActive).length,
    inactive: categories.filter((item) => !item.isActive).length,
    used: categories.filter((item) => item.usage.total > 0).length,
    content: categories.reduce((sum, item) => sum + item.usage.total, 0),
  }), [categories]);

  function openCreate() {
    const maxOrder = categories.reduce((max, item) => Math.max(max, item.sortOrder), 0);
    setDraft({ ...EMPTY_DRAFT, sortOrder: String(maxOrder + 10) });
    setEditorOpen(true);
    setDeleteArmed(null);
  }

  function openEdit(category: Category) {
    setDraft(draftFromCategory(category));
    setEditorOpen(true);
    setDeleteArmed(null);
  }

  function closeEditor() {
    if (saving) return;
    setEditorOpen(false);
    setDraft(EMPTY_DRAFT);
  }

  function toggleScope(scope: Scope) {
    setDraft((current) => {
      const exists = current.scopes.includes(scope);
      const scopes = exists ? current.scopes.filter((item) => item !== scope) : [...current.scopes, scope];
      return { ...current, scopes };
    });
  }

  async function saveDraft() {
    const slug = normalizeSlugPreview(draft.slug);
    if (draft.title.trim().length < 2 || slug.length < 2) {
      setMessage({ type: "warning", text: "عنوان و اسلاگ معتبر برای دسته‌بندی وارد کن." });
      return;
    }
    if (!draft.scopes.length) {
      setMessage({ type: "warning", text: "حداقل یک نوع محتوا را برای این دسته‌بندی انتخاب کن." });
      return;
    }

    setSaving(true);
    try {
      const body = {
        ...(draft.id ? { id: draft.id } : {}),
        slug,
        title: draft.title.trim(),
        description: draft.description.trim(),
        image: draft.image.trim(),
        aliases: parsedAliases(draft.aliases),
        scopes: draft.scopes,
        sortOrder: parsedOrder(draft.sortOrder),
        isActive: draft.isActive,
      };
      const response = await fetch("/api/admin/content-categories", {
        method: draft.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => ({})) as ApiPayload;
      if (!response.ok) throw new Error(payload.error || "ذخیره دسته‌بندی ناموفق بود.");
      setMessage({ type: "ok", text: payload.message || "دسته‌بندی ذخیره شد." });
      closeEditor();
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "ذخیره دسته‌بندی ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  async function patchCategory(category: Category, changes: Partial<Category>) {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/content-categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: category.id, ...changes }),
      });
      const payload = await response.json().catch(() => ({})) as ApiPayload;
      if (!response.ok) throw new Error(payload.error || "تغییر دسته‌بندی ناموفق بود.");
      setMessage({ type: "ok", text: payload.message || "تغییرات ذخیره شد." });
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "تغییر دسته‌بندی ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  async function move(category: Category, direction: -1 | 1) {
    const ordered = [...categories].sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, "fa"));
    const index = ordered.findIndex((item) => item.id === category.id);
    const other = ordered[index + direction];
    if (!other) return;
    const currentOrder = category.sortOrder;
    const otherOrder = other.sortOrder;
    await patchCategory(category, { sortOrder: otherOrder });
    if (currentOrder !== otherOrder) await patchCategory(other, { sortOrder: currentOrder });
  }

  async function remove(category: Category) {
    if (deleteArmed !== category.id) {
      setDeleteArmed(category.id);
      window.setTimeout(() => setDeleteArmed((current) => current === category.id ? null : current), 5000);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/content-categories", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: category.id }),
      });
      const payload = await response.json().catch(() => ({})) as ApiPayload;
      if (!response.ok) throw new Error(payload.error || "حذف دسته‌بندی ناموفق بود.");
      setMessage({ type: "ok", text: payload.message || "دسته‌بندی حذف شد." });
      setDeleteArmed(null);
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "حذف دسته‌بندی ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="مدیریت دسته‌بندی محتوا"
        description="دسته‌بندی‌های محصولات، نیازها، ایده‌ها و همراهی‌ها را از یک نقطه مدیریت کن؛ ترتیب، وضعیت انتشار و حوزه استفاده هم از همین‌جا کنترل می‌شود."
        badge="Taxonomy"
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading || saving}
              className="inline-flex h-10 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> به‌روزرسانی
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-10 items-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white shadow-lg shadow-violet-100 transition hover:bg-violet-800"
            >
              <CirclePlus className="h-4 w-4" /> دسته‌بندی جدید
            </button>
          </div>
        }
      />

      <AdminToast message={message} onClose={() => setMessage(null)} />

      <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="دسته‌بندی فعال" value={fa(totals.active)} description="در API عمومی قابل استفاده‌اند" icon={<FolderTree className="h-5 w-5" />} />
        <MetricCard title="غیرفعال" value={fa(totals.inactive)} description="حذف نشده‌اند و قابل بازگشت‌اند" tone="slate" icon={<Archive className="h-5 w-5" />} />
        <MetricCard title="دسته‌بندی استفاده‌شده" value={fa(totals.used)} description="حداقل یک محتوا به آن وابسته است" tone="emerald" icon={<Check className="h-5 w-5" />} />
        <MetricCard title="اتصال محتوایی" value={fa(totals.content)} description="مجموع استفاده فعلی در محصول، نیاز و ایده" tone="amber" icon={<FolderTree className="h-5 w-5" />} />
      </div>

      <Card className="mb-4 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block w-full lg:max-w-lg">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جست‌وجو در عنوان، اسلاگ یا نام جایگزین..."
              className="h-11 w-full rounded-2xl border border-slate-200 bg-slate-50 pr-11 pl-4 text-sm font-bold text-slate-700 outline-none transition focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-100"
            />
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-black text-slate-600">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(event) => setShowInactive(event.target.checked)}
              className="h-4 w-4 accent-violet-700"
            />
            نمایش غیرفعال‌ها
          </label>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 bg-slate-50 px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-black text-slate-950">دسته‌بندی‌ها</p>
              <p className="mt-1 text-xs font-bold text-slate-500">حذف دسته‌ای که روی محتوا استفاده شده مسدود است؛ در آن حالت از غیرفعال‌کردن استفاده کن.</p>
            </div>
            <Badge tone="violet">{fa(visible.length)} مورد</Badge>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm font-black text-slate-400">در حال دریافت دسته‌بندی‌ها…</div>
        ) : visible.length ? (
          <div className="divide-y divide-slate-100">
            {visible.map((category) => (
              <div key={category.id} className={cn("p-4 sm:p-5", !category.isActive && "bg-slate-50/70")}>
                <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-black text-slate-950">{category.title}</h3>
                      <Badge tone={category.isActive ? "emerald" : "slate"}>{category.isActive ? "فعال" : "غیرفعال"}</Badge>
                      <code className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-500" dir="ltr">{category.slug}</code>
                    </div>
                    {category.description ? <p className="mt-2 max-w-4xl text-xs font-bold leading-6 text-slate-500">{category.description}</p> : null}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {category.scopes.map((scope) => <Badge key={scope} tone="violet">{scopeLabel(scope)}</Badge>)}
                      <Badge tone="slate">ترتیب {fa(category.sortOrder)}</Badge>
                      <Badge tone={category.usage.total ? "amber" : "slate"}>استفاده {fa(category.usage.total)}</Badge>
                    </div>
                    {category.aliases.length ? (
                      <p className="mt-3 text-[11px] font-bold leading-5 text-slate-400">نام‌های جایگزین: {category.aliases.join("، ")}</p>
                    ) : null}
                    {category.usage.total ? (
                      <p className="mt-2 text-[11px] font-bold text-slate-400">
                        محصول {fa(category.usage.products)} · نیاز {fa(category.usage.needs)} · ایده {fa(category.usage.ideas)}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 xl:justify-end">
                    <button type="button" onClick={() => void move(category, -1)} disabled={saving} aria-label="انتقال به بالا" className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:text-violet-700 disabled:opacity-40"><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" onClick={() => void move(category, 1)} disabled={saving} aria-label="انتقال به پایین" className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:text-violet-700 disabled:opacity-40"><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" onClick={() => void patchCategory(category, { isActive: !category.isActive })} disabled={saving} className={cn("h-9 rounded-xl px-3 text-xs font-black transition disabled:opacity-40", category.isActive ? "bg-amber-50 text-amber-700 hover:bg-amber-100" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100")}>{category.isActive ? "غیرفعال" : "فعال"}</button>
                    <button type="button" onClick={() => openEdit(category)} disabled={saving} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-700 transition hover:border-violet-200 hover:text-violet-700 disabled:opacity-40"><Edit3 className="h-3.5 w-3.5" /> ویرایش</button>
                    <button
                      type="button"
                      onClick={() => void remove(category)}
                      disabled={saving}
                      className={cn("inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-black transition disabled:opacity-40", deleteArmed === category.id ? "bg-rose-600 text-white" : "bg-rose-50 text-rose-700 hover:bg-rose-100")}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> {deleteArmed === category.id ? "تأیید حذف" : "حذف"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center text-sm font-black text-slate-400">دسته‌بندی مطابق فیلتر پیدا نشد.</div>
        )}
      </Card>

      {editorOpen ? (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/35 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-label={draft.id ? "ویرایش دسته‌بندی" : "ساخت دسته‌بندی"}>
          <div className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur sm:px-6">
              <div>
                <p className="text-lg font-black text-slate-950">{draft.id ? "ویرایش دسته‌بندی" : "دسته‌بندی جدید"}</p>
                <p className="mt-1 text-xs font-bold text-slate-500">این اطلاعات منبع مرکزی دسته‌بندی برای همه بخش‌های محتواست.</p>
              </div>
              <button type="button" onClick={closeEditor} className="grid h-10 w-10 place-items-center rounded-2xl bg-slate-100 text-slate-600 transition hover:bg-slate-200" aria-label="بستن"><X className="h-5 w-5" /></button>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-xs font-black text-slate-600">عنوان</span>
                  <input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 px-4 text-sm font-bold outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100" placeholder="مثلاً سلامت و پزشکی" />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-black text-slate-600">Slug</span>
                  <input dir="ltr" value={draft.slug} onChange={(event) => setDraft((current) => ({ ...current, slug: event.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 px-4 text-left text-sm font-bold outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100" placeholder="health" />
                  {draft.slug ? <span className="mt-1 block text-[10px] font-bold text-slate-400" dir="ltr">{normalizeSlugPreview(draft.slug)}</span> : null}
                </label>
              </div>

              <label className="block">
                <span className="mb-2 block text-xs font-black text-slate-600">توضیح کوتاه</span>
                <textarea value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} rows={3} className="w-full resize-none rounded-2xl border border-slate-200 px-4 py-3 text-sm font-bold leading-7 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100" placeholder="توضیحی که در صفحه دسته‌بندی و بخش‌های کشف نمایش داده می‌شود." />
              </label>

              <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_160px]">
                <label className="block">
                  <span className="mb-2 block text-xs font-black text-slate-600">تصویر</span>
                  <div className="relative">
                    <ImageIcon className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input dir="ltr" value={draft.image} onChange={(event) => setDraft((current) => ({ ...current, image: event.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 pr-11 pl-4 text-left text-sm font-bold outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100" placeholder="/images/categories/health.png" />
                  </div>
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-black text-slate-600">ترتیب نمایش</span>
                  <input dir="ltr" inputMode="numeric" value={draft.sortOrder} onChange={(event) => setDraft((current) => ({ ...current, sortOrder: event.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 px-4 text-center text-sm font-black outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />
                </label>
              </div>

              <label className="block">
                <span className="mb-2 block text-xs font-black text-slate-600">نام‌های جایگزین</span>
                <input value={draft.aliases} onChange={(event) => setDraft((current) => ({ ...current, aliases: event.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 px-4 text-sm font-bold outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100" placeholder="AI، هوش مصنوعی، Artificial Intelligence" />
                <span className="mt-1 block text-[10px] font-bold text-slate-400">با ویرگول فارسی یا انگلیسی جدا کن. برای سازگاری با دسته‌بندی‌های قدیمی هم استفاده می‌شود.</span>
              </label>

              <div>
                <span className="mb-2 block text-xs font-black text-slate-600">قابل استفاده برای</span>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {ALL_SCOPES.map((scope) => {
                    const checked = draft.scopes.includes(scope);
                    return (
                      <button key={scope} type="button" onClick={() => toggleScope(scope)} className={cn("flex h-11 items-center justify-between rounded-xl border px-3 text-xs font-black transition", checked ? "border-violet-300 bg-violet-50 text-violet-700" : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50")}>
                        {scopeLabel(scope)}
                        <span className={cn("grid h-5 w-5 place-items-center rounded-md border", checked ? "border-violet-600 bg-violet-600 text-white" : "border-slate-300")}>{checked ? <Check className="h-3.5 w-3.5" /> : null}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <p className="text-sm font-black text-slate-800">دسته‌بندی فعال باشد</p>
                  <p className="mt-1 text-[11px] font-bold leading-5 text-slate-500">غیرفعال‌کردن دسته را نگه می‌دارد ولی از فهرست عمومی انتخاب‌ها خارج می‌کند.</p>
                </div>
                <input type="checkbox" checked={draft.isActive} onChange={(event) => setDraft((current) => ({ ...current, isActive: event.target.checked }))} className="h-5 w-5 accent-violet-700" />
              </label>
            </div>

            <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t border-slate-100 bg-white/95 p-4 backdrop-blur sm:flex-row sm:justify-end sm:px-6">
              <button type="button" onClick={closeEditor} disabled={saving} className="h-11 rounded-xl border border-slate-200 px-5 text-sm font-black text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">انصراف</button>
              <button type="button" onClick={() => void saveDraft()} disabled={saving} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-black text-white transition hover:bg-violet-800 disabled:opacity-50"><Save className="h-4 w-4" /> {saving ? "در حال ذخیره…" : "ذخیره دسته‌بندی"}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
