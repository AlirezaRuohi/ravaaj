"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BookOpenText,
  ExternalLink,
  FilePlus2,
  Link2,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { getBlogArticleImagePath } from "@/app/blog/articleSeo";
import { AdminPagination } from "./AdminPagination";
import { Badge, Button, Card, MetricCard, PageHeader, StatusBadge } from "./AdminPrimitives";

type BlogCategoryKey = "product" | "marketing" | "users" | "growth" | "operations";
type BlogStatus = "draft" | "published" | "paused" | "removed";
type ArticleLink = { label: string; url: string };
type ArticleSection = { heading?: string; paragraphs: string[]; links: ArticleLink[] };

type AdminBlogArticle = {
  id: string;
  source: "legacy" | "managed";
  status: BlogStatus;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  categoryKey: BlogCategoryKey;
  readTimeMinutes: number;
  readTime: string;
  sections: ArticleSection[];
  coverImage: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string[];
  publishedAt: string;
  updatedAt: string;
};

type Draft = {
  title: string;
  slug: string;
  excerpt: string;
  categoryKey: BlogCategoryKey;
  readTimeMinutes: number;
  coverImage: string;
  sections: ArticleSection[];
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  status: "draft" | "published" | "paused";
};

type ListPayload = {
  data: AdminBlogArticle[];
  total: number;
  published: number;
  drafts: number;
  paused: number;
};

const CATEGORIES: Array<{ value: BlogCategoryKey; label: string }> = [
  { value: "product", label: "ساخت محصول" },
  { value: "marketing", label: "معرفی و بازاریابی" },
  { value: "users", label: "کاربر و بازخورد" },
  { value: "growth", label: "رشد و عرضه" },
  { value: "operations", label: "کار تیم و اجرا" },
];

const EMPTY_DRAFT: Draft = {
  title: "",
  slug: "",
  excerpt: "",
  categoryKey: "product",
  readTimeMinutes: 5,
  coverImage: "",
  sections: [{ heading: "", paragraphs: [""], links: [] }],
  seoTitle: "",
  seoDescription: "",
  seoKeywords: "",
  status: "draft",
};

const PAGE_SIZE = 12;

function normalizeSlug(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 160);
}

function articleToDraft(article: AdminBlogArticle): Draft {
  return {
    title: article.title,
    slug: article.slug,
    excerpt: article.excerpt,
    categoryKey: article.categoryKey,
    readTimeMinutes: article.readTimeMinutes,
    coverImage: article.coverImage,
    sections: article.sections.map((section) => ({
      heading: section.heading ?? "",
      paragraphs: section.paragraphs.length ? section.paragraphs : [""],
      links: section.links ?? [],
    })),
    seoTitle: article.seoTitle ?? "",
    seoDescription: article.seoDescription ?? "",
    seoKeywords: (article.seoKeywords ?? []).join("، "),
    status: article.status === "removed" ? "draft" : article.status,
  };
}

function cleanDraft(draft: Draft) {
  return {
    ...draft,
    slug: normalizeSlug(draft.slug),
    readTimeMinutes: Math.max(1, Math.min(90, Number(draft.readTimeMinutes) || 5)),
    sections: draft.sections.map((section) => ({
      heading: section.heading?.trim() ?? "",
      paragraphs: section.paragraphs.map((item) => item.trim()).filter(Boolean),
      links: section.links
        .map((link) => ({ label: link.label.trim(), url: link.url.trim() }))
        .filter((link) => link.label && link.url),
    })).filter((section) => section.paragraphs.length),
    seoKeywords: draft.seoKeywords
      .split(/[،,\n]/g)
      .map((item) => item.trim())
      .filter(Boolean),
  };
}

function errorMessage(value: unknown) {
  if (value && typeof value === "object" && "error" in value) return String((value as { error?: unknown }).error ?? "خطای نامشخص");
  return "عملیات انجام نشد.";
}

export function BlogAdminClient({ mode, id }: { mode: "list" | "new" | "edit"; id?: string }) {
  if (mode === "list") return <BlogList />;
  return <BlogEditor id={id} isNew={mode === "new"} />;
}

function BlogList() {
  const [payload, setPayload] = useState<ListPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/admin/blog", { cache: "no-store" });
        const body = await response.json();
        if (!response.ok) throw new Error(errorMessage(body));
        if (!cancelled) {
          setPayload(body as ListPayload);
          setError("");
        }
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "بارگذاری مقالات انجام نشد.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa-IR");
    return (payload?.data ?? []).filter((article) => {
      if (status !== "all" && article.status !== status) return false;
      if (category !== "all" && article.categoryKey !== category) return false;
      if (!normalized) return true;
      return `${article.title} ${article.slug} ${article.excerpt} ${article.category}`.toLocaleLowerCase("fa-IR").includes(normalized);
    });
  }, [payload, query, status, category]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function resetFilters() {
    setQuery("");
    setStatus("all");
    setCategory("all");
    setPage(1);
  }

  return (
    <>
      <PageHeader
        title="مقالات مجله"
        description="ساخت، ویرایش، پیش‌نویس و انتشار مقاله‌های مجله رواج همراه با تنظیمات SEO و محتوای ساختاریافته."
        badge="CMS"
        action={(
          <Link href="/admin/blog/new" className="inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-black text-white transition hover:bg-violet-800">
            <FilePlus2 className="h-4 w-4" />
            مقاله جدید
          </Link>
        )}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="همه مقاله‌ها" value={(payload?.total ?? 0).toLocaleString("fa-IR")} icon={<BookOpenText className="h-4 w-4" />} />
        <MetricCard title="منتشرشده" value={(payload?.published ?? 0).toLocaleString("fa-IR")} tone="emerald" />
        <MetricCard title="پیش‌نویس" value={(payload?.drafts ?? 0).toLocaleString("fa-IR")} tone="amber" />
        <MetricCard title="متوقف" value={(payload?.paused ?? 0).toLocaleString("fa-IR")} tone="slate" />
      </div>

      <Card className="mb-4 p-3">
        <div className="grid gap-3 lg:grid-cols-[minmax(280px,1fr)_180px_200px_auto] lg:items-end">
          <label className="relative block">
            <span className="mb-1.5 block text-[11px] font-black text-slate-500">جستجو</span>
            <Search className="pointer-events-none absolute bottom-3.5 right-3 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(event) => { setQuery(event.target.value); setPage(1); }}
              placeholder="عنوان، اسلاگ یا متن مقاله…"
              className="admin-search-input pr-9"
            />
          </label>
          <label>
            <span className="mb-1.5 block text-[11px] font-black text-slate-500">وضعیت</span>
            <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="admin-search-input">
              <option value="all">همه وضعیت‌ها</option>
              <option value="published">منتشرشده</option>
              <option value="draft">پیش‌نویس</option>
              <option value="paused">متوقف</option>
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-[11px] font-black text-slate-500">دسته‌بندی</span>
            <select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }} className="admin-search-input">
              <option value="all">همه دسته‌ها</option>
              {CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <Button variant="secondary" onClick={resetFilters} disabled={!query && status === "all" && category === "all"}>پاک کردن فیلترها</Button>
        </div>
      </Card>

      {error ? <Card className="mb-4 border-rose-200 bg-rose-50 p-4 text-sm font-black text-rose-700">{error}</Card> : null}
      {loading ? (
        <Card className="grid min-h-48 place-items-center p-6 text-slate-500"><Loader2 className="h-6 w-6 animate-spin" /></Card>
      ) : visible.length ? (
        <div className="grid gap-3">
          {visible.map((article) => (
            <Card key={article.id} className="overflow-hidden p-0">
              <div className="grid gap-0 md:grid-cols-[220px_minmax(0,1fr)]">
                <RuntimeImage
                  src={article.coverImage || getBlogArticleImagePath(article.slug)}
                  alt={`کاور ${article.title}`}
                  width={1200}
                  height={630}
                  loading="lazy"
                  className="h-full min-h-36 w-full object-cover"
                />
                <div className="flex min-w-0 flex-col gap-3 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={article.status} />
                    <Badge tone="violet">{article.category}</Badge>
                    {article.source === "legacy" ? <Badge>محتوای فعلی</Badge> : <Badge tone="blue">مدیریت‌شده</Badge>}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-black leading-7 text-slate-950 sm:text-lg">{article.title}</h2>
                    <p className="mt-1 line-clamp-2 text-xs font-bold leading-6 text-slate-500">{article.excerpt}</p>
                  </div>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                    <span className="truncate text-[11px] font-bold text-slate-400" dir="ltr">/blog/{article.slug}</span>
                    <div className="flex flex-wrap gap-2">
                      {article.status === "published" ? (
                        <Link href={`/blog/${article.slug}`} target="_blank" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-600 hover:bg-slate-50">
                          <ExternalLink className="h-3.5 w-3.5" /> پیش‌نمایش
                        </Link>
                      ) : null}
                      <Link href={`/admin/blog/${encodeURIComponent(article.id)}`} className="inline-flex h-9 items-center rounded-xl bg-violet-700 px-3 text-xs font-black text-white hover:bg-violet-800">ویرایش مقاله</Link>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-8 text-center">
          <BookOpenText className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-3 text-sm font-black text-slate-700">مقاله‌ای با این فیلتر پیدا نشد.</p>
        </Card>
      )}

      <AdminPagination page={safePage} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} disabled={loading} />
    </>
  );
}

function BlogEditor({ id, isNew }: { id?: string; isNew: boolean }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [article, setArticle] = useState<AdminBlogArticle | null>(null);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (isNew || !id) return;
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch(`/api/admin/blog/${encodeURIComponent(id)}`, { cache: "no-store" });
        const body = await response.json();
        if (!response.ok) throw new Error(errorMessage(body));
        if (!cancelled) {
          const loaded = body.data as AdminBlogArticle;
          setArticle(loaded);
          setDraft(articleToDraft(loaded));
          setError("");
        }
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "بارگذاری مقاله انجام نشد.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [id, isNew]);

  const coverPreview = draft.coverImage.trim() || (draft.slug.trim() ? getBlogArticleImagePath(normalizeSlug(draft.slug)) : "");

  function updateSection(index: number, updater: (section: ArticleSection) => ArticleSection) {
    setDraft((current) => ({
      ...current,
      sections: current.sections.map((section, sectionIndex) => sectionIndex === index ? updater(section) : section),
    }));
  }

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = cleanDraft(draft);
      const endpoint = isNew ? "/api/admin/blog" : `/api/admin/blog/${encodeURIComponent(id ?? "")}`;
      const response = await fetch(endpoint, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(errorMessage(body));
      const saved = body.data as AdminBlogArticle;
      setArticle(saved);
      setDraft(articleToDraft(saved));
      setMessage(String(body.message ?? "تغییرات ذخیره شد."));
      if (isNew) router.replace(`/admin/blog/${encodeURIComponent(saved.id)}`);
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "ذخیره مقاله انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!id || !window.confirm("این مقاله از انتشار خارج و از فهرست مدیریت حذف شود؟")) return;
    setDeleting(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/blog/${encodeURIComponent(id)}`, { method: "DELETE" });
      const body = await response.json();
      if (!response.ok) throw new Error(errorMessage(body));
      router.push("/admin/blog");
      router.refresh();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "حذف مقاله انجام نشد.");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <Card className="grid min-h-64 place-items-center p-8"><Loader2 className="h-7 w-7 animate-spin text-violet-700" /></Card>;
  }

  return (
    <>
      <PageHeader
        title={isNew ? "مقاله جدید" : "ویرایش مقاله"}
        description="متن مقاله، بخش‌ها، لینک‌ها، تصویر کاور و اطلاعات SEO را از همین صفحه مدیریت کنید."
        badge={article?.source === "legacy" ? "ورود محتوای فعلی به CMS" : undefined}
        back={{ href: "/admin/blog", label: "برگشت به مقالات" }}
        action={article?.status === "published" ? (
          <Link href={`/blog/${article.slug}`} target="_blank" className="inline-flex h-11 items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-sm font-black text-violet-700 hover:bg-violet-50">
            <ExternalLink className="h-4 w-4" /> مشاهده عمومی
          </Link>
        ) : undefined}
      />

      {error ? <Card className="mb-4 border-rose-200 bg-rose-50 p-4 text-sm font-black text-rose-700">{error}</Card> : null}
      {message ? <Card className="mb-4 border-emerald-200 bg-emerald-50 p-4 text-sm font-black text-emerald-700">{message}</Card> : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <h2 className="text-sm font-black text-slate-900">اطلاعات اصلی</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="عنوان مقاله" className="sm:col-span-2">
                <input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="admin-search-input" maxLength={180} />
              </Field>
              <Field label="اسلاگ URL" hint="بعد از انتشار تغییر اسلاگ را با احتیاط انجام دهید.">
                <div className="flex gap-2">
                  <input value={draft.slug} onChange={(event) => setDraft((current) => ({ ...current, slug: event.target.value }))} className="admin-search-input min-w-0 flex-1" dir="ltr" maxLength={160} />
                  <Button type="button" variant="secondary" size="sm" onClick={() => setDraft((current) => ({ ...current, slug: normalizeSlug(current.title) }))}>ساخت</Button>
                </div>
              </Field>
              <Field label="دسته‌بندی">
                <select value={draft.categoryKey} onChange={(event) => setDraft((current) => ({ ...current, categoryKey: event.target.value as BlogCategoryKey }))} className="admin-search-input">
                  {CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </Field>
              <Field label="خلاصه مقاله" className="sm:col-span-2" hint={`${draft.excerpt.length.toLocaleString("fa-IR")} / ۶۰۰`}>
                <textarea value={draft.excerpt} onChange={(event) => setDraft((current) => ({ ...current, excerpt: event.target.value }))} className="admin-search-input min-h-28 resize-y py-3" maxLength={600} />
              </Field>
              <Field label="زمان مطالعه (دقیقه)">
                <input type="number" min={1} max={90} value={draft.readTimeMinutes} onChange={(event) => setDraft((current) => ({ ...current, readTimeMinutes: Number(event.target.value) }))} className="admin-search-input" />
              </Field>
              <Field label="وضعیت انتشار">
                <select value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value as Draft["status"] }))} className="admin-search-input">
                  <option value="draft">پیش‌نویس</option>
                  <option value="published">منتشرشده</option>
                  <option value="paused">متوقف</option>
                </select>
              </Field>
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-black text-slate-900">محتوای مقاله</h2>
                <p className="mt-1 text-xs font-bold text-slate-500">هر بخش می‌تواند عنوان، چند پاراگراف و لینک مرتبط داشته باشد.</p>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={() => setDraft((current) => ({ ...current, sections: [...current.sections, { heading: "", paragraphs: [""], links: [] }] }))}>
                <Plus className="h-4 w-4" /> افزودن بخش
              </Button>
            </div>

            <div className="mt-4 space-y-4">
              {draft.sections.map((section, sectionIndex) => (
                <div key={sectionIndex} className="rounded-2xl border border-violet-100 bg-violet-50/30 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-black text-violet-700">بخش {(sectionIndex + 1).toLocaleString("fa-IR")}</span>
                    <button type="button" onClick={() => setDraft((current) => ({ ...current, sections: current.sections.filter((_, index) => index !== sectionIndex) }))} disabled={draft.sections.length <= 1} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30" aria-label="حذف بخش">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <input value={section.heading ?? ""} onChange={(event) => updateSection(sectionIndex, (current) => ({ ...current, heading: event.target.value }))} placeholder="عنوان بخش (اختیاری)" className="admin-search-input mt-3" maxLength={180} />

                  <div className="mt-3 space-y-2">
                    {section.paragraphs.map((paragraph, paragraphIndex) => (
                      <div key={paragraphIndex} className="flex items-start gap-2">
                        <textarea value={paragraph} onChange={(event) => updateSection(sectionIndex, (current) => ({ ...current, paragraphs: current.paragraphs.map((item, index) => index === paragraphIndex ? event.target.value : item) }))} placeholder="متن پاراگراف…" className="admin-search-input min-h-28 flex-1 resize-y py-3" maxLength={6000} />
                        <button type="button" onClick={() => updateSection(sectionIndex, (current) => ({ ...current, paragraphs: current.paragraphs.filter((_, index) => index !== paragraphIndex) }))} disabled={section.paragraphs.length <= 1} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30" aria-label="حذف پاراگراف"><X className="h-4 w-4" /></button>
                      </div>
                    ))}
                    <Button type="button" variant="ghost" size="sm" onClick={() => updateSection(sectionIndex, (current) => ({ ...current, paragraphs: [...current.paragraphs, ""] }))}><Plus className="h-4 w-4" /> پاراگراف جدید</Button>
                  </div>

                  <div className="mt-4 border-t border-violet-100 pt-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-black text-slate-600"><Link2 className="h-3.5 w-3.5" /> لینک‌های این بخش</span>
                      <Button type="button" variant="ghost" size="sm" onClick={() => updateSection(sectionIndex, (current) => ({ ...current, links: [...current.links, { label: "", url: "" }] }))}><Plus className="h-4 w-4" /> لینک</Button>
                    </div>
                    <div className="space-y-2">
                      {section.links.map((link, linkIndex) => (
                        <div key={linkIndex} className="grid gap-2 sm:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)_40px]">
                          <input value={link.label} onChange={(event) => updateSection(sectionIndex, (current) => ({ ...current, links: current.links.map((item, index) => index === linkIndex ? { ...item, label: event.target.value } : item) }))} placeholder="متن لینک" className="admin-search-input" />
                          <input value={link.url} onChange={(event) => updateSection(sectionIndex, (current) => ({ ...current, links: current.links.map((item, index) => index === linkIndex ? { ...item, url: event.target.value } : item) }))} placeholder="/products یا https://…" className="admin-search-input" dir="ltr" />
                          <button type="button" onClick={() => updateSection(sectionIndex, (current) => ({ ...current, links: current.links.filter((_, index) => index !== linkIndex) }))} className="grid h-10 w-10 place-items-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="حذف لینک"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="text-sm font-black text-slate-900">SEO مقاله</h2>
            <div className="mt-4 grid gap-4">
              <Field label="عنوان SEO" hint={`${draft.seoTitle.length.toLocaleString("fa-IR")} / ۱۸۰ — خالی باشد از عنوان مقاله استفاده می‌شود.`}>
                <input value={draft.seoTitle} onChange={(event) => setDraft((current) => ({ ...current, seoTitle: event.target.value }))} className="admin-search-input" maxLength={180} />
              </Field>
              <Field label="توضیحات SEO" hint={`${draft.seoDescription.length.toLocaleString("fa-IR")} / ۳۲۰ — خالی باشد از خلاصه استفاده می‌شود.`}>
                <textarea value={draft.seoDescription} onChange={(event) => setDraft((current) => ({ ...current, seoDescription: event.target.value }))} className="admin-search-input min-h-24 resize-y py-3" maxLength={320} />
              </Field>
              <Field label="کلمات کلیدی" hint="با ویرگول فارسی یا انگلیسی جدا کنید.">
                <input value={draft.seoKeywords} onChange={(event) => setDraft((current) => ({ ...current, seoKeywords: event.target.value }))} className="admin-search-input" />
              </Field>
            </div>
          </Card>
        </div>

        <div className="space-y-4 xl:sticky xl:top-24">
          <Card className="overflow-hidden p-0">
            <div className="p-4">
              <h2 className="text-sm font-black text-slate-900">تصویر کاور</h2>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">می‌توانید URL یا مسیر رسانه را وارد کنید؛ اگر خالی باشد رواج خودکار یک کاور برندشده می‌سازد.</p>
            </div>
            {coverPreview ? (
              <RuntimeImage src={coverPreview} alt="پیش‌نمایش کاور مقاله" width={1200} height={630} className="aspect-[1200/630] w-full object-cover" />
            ) : (
              <div className="grid aspect-[1200/630] place-items-center bg-violet-50 text-violet-300"><BookOpenText className="h-10 w-10" /></div>
            )}
            <div className="p-4">
              <input value={draft.coverImage} onChange={(event) => setDraft((current) => ({ ...current, coverImage: event.target.value }))} placeholder="/media/... یا https://..." className="admin-search-input" dir="ltr" />
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-sm font-black text-slate-900">انتشار</h2>
            {article ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <StatusBadge status={article.status} />
                <Badge tone={article.source === "legacy" ? "slate" : "blue"}>{article.source === "legacy" ? "محتوای فعلی" : "CMS"}</Badge>
              </div>
            ) : null}
            <Button className="mt-4 w-full" onClick={save} disabled={saving || deleting}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isNew ? "ساخت مقاله" : "ذخیره تغییرات"}
            </Button>
            {!isNew ? (
              <Button className="mt-2 w-full" variant="danger" onClick={remove} disabled={saving || deleting}>
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                حذف مقاله
              </Button>
            ) : null}
            <Link href="/admin/blog" className="mt-2 inline-flex h-10 w-full items-center justify-center rounded-xl text-xs font-black text-slate-500 hover:bg-slate-50">انصراف</Link>
          </Card>
        </div>
      </div>
    </>
  );
}

function Field({ label, hint, className = "", children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={className}>
      <span className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-black text-slate-600">
        <span>{label}</span>
        {hint ? <span className="font-bold text-slate-400">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}
