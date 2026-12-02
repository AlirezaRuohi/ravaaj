"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  BookOpenText,
  ExternalLink,
  FilePlus2,
  Loader2,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { getBlogArticleImagePath } from "@/app/blog/articleSeo";
import { AdminPagination } from "@/app/admin/_components/AdminPagination";
import { Badge, Button, Card, MetricCard, PageHeader, StatusBadge } from "@/app/admin/_components/AdminPrimitives";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { PersianArticleEditor } from "@/components/blog/PersianArticleEditor";
import { ArticleMediaLibrary } from "@/components/blog/ArticleMediaLibrary";
import type { ArticleAction } from "@/lib/blog/article-workflow";
import { sectionsToRichDocument, richDocumentToSections, type RichNode } from "@/lib/blog/rich-document";

type BlogCategoryKey = "product" | "marketing" | "users" | "growth" | "operations";
type BlogStatus = "draft" | "in_review" | "approved" | "scheduled" | "published" | "paused" | "removed";
type ArticleLink = { label: string; url: string };
type ArticleSection = { heading?: string; paragraphs: string[]; links: ArticleLink[] };

type AdminBlogArticle = {
  id: string;
  source: "legacy" | "managed";
  status: BlogStatus;
  isPublic: boolean;
  views30?: number;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  categoryKey: BlogCategoryKey;
  readTimeMinutes: number;
  readTime: string;
  sections: ArticleSection[];
  richDocument: RichNode;
  coverImage: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string[];
  publishedAt: string;
  scheduledAt: string | null;
  reviewedAt: string | null;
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
  richDocument: RichNode;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  status: Exclude<BlogStatus, "removed">;
};

type ListPayload = {
  data: AdminBlogArticle[];
  total: number;
  published: number;
  drafts: number;
  inReview: number;
  approved: number;
  scheduled: number;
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
  richDocument: { type: "doc", content: [{ type: "paragraph" }] },
  seoTitle: "",
  seoDescription: "",
  seoKeywords: "",
  status: "draft",
};

const PAGE_SIZE = 12;
const BLOG_STATUS_NAMES: Record<BlogStatus, string>={draft:"پیش‌نویس",in_review:"در انتظار بررسی",approved:"تأییدشده",scheduled:"زمان‌بندی‌شده",published:"منتشرشده",paused:"متوقف",removed:"بایگانی‌شده"};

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
    richDocument: article.richDocument ?? sectionsToRichDocument(article.sections),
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
    richDocument: draft.richDocument,
    sections: richDocumentToSections(draft.richDocument)
      .map((section) => ({...section,paragraphs:section.paragraphs.filter(Boolean)}))
      .filter((section) => section.paragraphs.length)
      .concat(!richDocumentToSections(draft.richDocument).some(x=>x.paragraphs.some(Boolean)) ? [{heading:"",paragraphs:["متن مقاله هنوز تکمیل نشده است."],links:[]}] : []),
    seoKeywords: draft.seoKeywords
      .split(/[،,\n]/g)
      .map((item) => item.trim())
      .filter(Boolean),
  };
}

function errorMessage(value: unknown) {
  if (value && typeof value === "object" && "error" in value) {
    const response = value as { error?: unknown; fields?: Record<string, string[]>; request_id?: string };
    const labels: Record<string, string> = {
      title: "عنوان", slug: "آدرس مقاله", excerpt: "خلاصه", categoryKey: "دسته‌بندی",
      readTimeMinutes: "زمان مطالعه", coverImage: "تصویر کاور", sections: "محتوای مقاله",
      seoTitle: "عنوان SEO", seoDescription: "توضیحات SEO", seoKeywords: "کلمات کلیدی", status: "وضعیت",
    };
    const fieldErrors = Object.entries(response.fields ?? {})
      .flatMap(([key, errors]) => (Array.isArray(errors) ? errors.slice(0, 1) : []).map((message) => `${labels[key] ?? key}: ${message}`))
      .slice(0, 3);
    const details = fieldErrors.length ? ` — ${fieldErrors.join("؛ ")}` : "";
    const reference = response.request_id ? ` (کد پیگیری: ${response.request_id})` : "";
    return `${String(response.error ?? "خطای نامشخص")}${details}${reference}`;
  }
  return "عملیات انجام نشد.";
}

export function BlogAdminClient({ mode, id, basePath = "/admin/articles", canWrite = true, canPublish = false }: { mode: "list" | "new" | "edit"; id?: string; basePath?: string; canWrite?: boolean; canPublish?: boolean }) {
  return mode === "list"
    ? <BlogList basePath={basePath} canWrite={canWrite} />
    : <BlogEditor id={id} isNew={mode === "new"} basePath={basePath} canPublish={canPublish} />;
}

function BlogList({ basePath, canWrite }: { basePath: string; canWrite: boolean }) {
  const [payload, setPayload] = useState<ListPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    const cancel = scheduleEffectTask(async () => {
      try {
        const response = await fetch("/api/admin/blog", { cache: "no-store" });
        const body = await response.json();
        if (!response.ok) throw new Error(errorMessage(body));
        if (active) {
          setPayload(body as ListPayload);
          setError("");
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "بارگذاری مقالات انجام نشد.");
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
      cancel();
    };
  }, []);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa-IR");
    return (payload?.data ?? []).filter((article) => {
      if (status !== "all" && article.status !== status) return false;
      if (category !== "all" && article.categoryKey !== category) return false;
      if (!normalized) return true;
      return `${article.title} ${article.slug} ${article.excerpt} ${article.category}`
        .toLocaleLowerCase("fa-IR")
        .includes(normalized);
    });
  }, [payload, query, status, category]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function clearFilters() {
    setQuery("");
    setStatus("all");
    setCategory("all");
    setPage(1);
  }

  async function removeFromList(article: AdminBlogArticle) {
    if (!canWrite || deletingId || !window.confirm(`مقاله «${article.title}» به بایگانی منتقل شود؟ امکان بازیابی از بخش بایگانی وجود دارد.`)) return;
    setDeletingId(article.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/blog/${encodeURIComponent(article.id)}`, { method: "DELETE" });
      const body = await response.json();
      if (!response.ok) throw new Error(errorMessage(body));
      setPayload((current) => current && ({
        ...current,
        data: current.data.filter((item) => item.id !== article.id),
        total: current.total - 1,
        published: current.published - Number(article.status === "published"),
        drafts: current.drafts - Number(article.status === "draft"),
        paused: current.paused - Number(article.status === "paused"),
      }));
      setMessage("مقاله به بایگانی منتقل شد و از نمایش عمومی خارج شد.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "انتقال مقاله به بایگانی انجام نشد.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      <PageHeader
        title="مقالات مجله"
        description="ساخت، ویرایش، پیش‌نویس و انتشار مقاله‌های مجله رواج همراه با تنظیمات SEO و محتوای ساختاریافته."
        badge="CMS"
        action={<div className="flex flex-wrap items-center gap-2">
          <Link href={`${basePath}/seo`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-sm font-black text-violet-700 hover:bg-violet-50">بررسی سئوی مقالات</Link>
          <Link href={`${basePath}/analytics`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-sm font-black text-violet-700 hover:bg-violet-50">آمار بازدید مقالات</Link>
          {canWrite ? <Link href={`${basePath}/new`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-black text-white hover:bg-violet-800">
            <FilePlus2 className="h-4 w-4" /> مقاله جدید
          </Link> : null}
        </div>}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="همه مقاله‌ها" value={(payload?.total ?? 0).toLocaleString("fa-IR")} icon={<BookOpenText className="h-4 w-4" />} />
        <MetricCard title="منتشرشده" value={(payload?.published ?? 0).toLocaleString("fa-IR")} tone="emerald" />
        <MetricCard title="پیش‌نویس" value={(payload?.drafts ?? 0).toLocaleString("fa-IR")} tone="amber" />
        <MetricCard title="در انتظار بررسی" value={(payload?.inReview ?? 0).toLocaleString("fa-IR")} tone="amber" />
        <MetricCard title="تأییدشده" value={(payload?.approved ?? 0).toLocaleString("fa-IR")} tone="emerald" />
        <MetricCard title="زمان‌بندی‌شده" value={(payload?.scheduled ?? 0).toLocaleString("fa-IR")} tone="violet" />
        <MetricCard title="متوقف" value={(payload?.paused ?? 0).toLocaleString("fa-IR")} tone="slate" />
      </div>

      <Card className="mb-4 p-3">
        <div className="grid gap-3 lg:grid-cols-[minmax(280px,1fr)_180px_200px_auto] lg:items-end">
          <Field label="جستجو">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="عنوان، اسلاگ یا متن مقاله…" className="admin-search-input pr-9" />
            </div>
          </Field>
          <Field label="وضعیت">
            <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="admin-search-input">
              <option value="all">همه وضعیت‌ها</option>
              <option value="published">منتشرشده</option>
              <option value="draft">پیش‌نویس</option>
              <option value="in_review">در انتظار بررسی</option>
              <option value="approved">تأیید شده</option>
              <option value="scheduled">زمان‌بندی شده</option>
              <option value="paused">متوقف</option>
            </select>
          </Field>
          <Field label="دسته‌بندی">
            <select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }} className="admin-search-input">
              <option value="all">همه دسته‌ها</option>
              {CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </Field>
          <Button variant="secondary" onClick={clearFilters} disabled={!query && status === "all" && category === "all"}>پاک کردن فیلترها</Button>
        </div>
      </Card>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {message ? <Notice tone="success">{message}</Notice> : null}
      {loading ? (
        <Card className="grid min-h-48 place-items-center p-6 text-slate-500"><Loader2 className="h-6 w-6 animate-spin" /></Card>
      ) : visible.length ? (
        <div className="grid gap-3">
          {visible.map((article) => (
            <Card key={article.id} className="overflow-hidden p-0">
              <div className="grid md:grid-cols-[220px_minmax(0,1fr)]">
                <RuntimeImage src={article.coverImage || getBlogArticleImagePath(article.slug)} alt={`کاور ${article.title}`} width={1200} height={630} loading="lazy" className="h-full min-h-36 w-full object-cover" />
                <div className="flex min-w-0 flex-col gap-3 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={article.status} /><span className="text-[10px] font-black text-violet-700">{BLOG_STATUS_NAMES[article.status]}</span>
                    <Badge tone="violet">{article.category}</Badge>
                    <Badge tone={article.source === "legacy" ? "slate" : "blue"}>{article.source === "legacy" ? "محتوای فعلی" : "CMS"}</Badge>
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-black leading-7 text-slate-950 sm:text-lg">{article.title}</h2>
                    <p className="mt-1 line-clamp-2 text-xs font-bold leading-6 text-slate-500">{article.excerpt}</p>
                  </div>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <span className="truncate text-[11px] font-bold text-slate-400" dir="ltr">/blog/{article.slug}</span>
                      <Link href={`${basePath}/analytics?articleId=${encodeURIComponent(article.id)}`} className="text-[11px] font-bold text-violet-700 underline-offset-2 hover:underline">۳۰ روز اخیر: {(article.views30 ?? 0).toLocaleString("fa-IR")} بازدید • جزئیات</Link>
                    </div>
                    <div className="flex gap-2">
                      {article.isPublic ? (
                        <Link href={`/blog/${article.slug}`} target="_blank" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-600 hover:bg-slate-50"><ExternalLink className="h-3.5 w-3.5" /> مشاهده</Link>
                      ) : null}
                      {canWrite ? (
                        <>
                          <Link href={`${basePath}/${encodeURIComponent(article.id)}`} className="inline-flex h-9 items-center rounded-xl bg-violet-700 px-3 text-xs font-black text-white hover:bg-violet-800">ویرایش مقاله</Link>
                          <button type="button" disabled={Boolean(deletingId)} onClick={() => void removeFromList(article)} className="inline-flex h-9 items-center gap-1 rounded-xl border border-rose-200 px-3 text-xs font-black text-rose-700 hover:bg-rose-50 disabled:opacity-50">
                            {deletingId === article.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} بایگانی
                          </button>
                        </>
                      ) : null}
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

function BlogEditor({ id, isNew, basePath, canPublish }: { id?: string; isNew: boolean; basePath: string; canPublish: boolean }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [article, setArticle] = useState<AdminBlogArticle | null>(null);
  const [loading, setLoading] = useState(!isNew);
  const [activeOperation, setActiveOperation] = useState<"save" | "cover" | "workflow" | "archive" | null>(null);
  const operationLock = useRef(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [draftReady, setDraftReady] = useState(false);
  const [localSavedAt, setLocalSavedAt] = useState("");
  const [scheduleLocal, setScheduleLocal] = useState("");
  const storageKey = `ravaaj:article-editor:${id || "new"}`;

  useEffect(() => {
    if (isNew || !id) return;
    let active = true;
    const cancel = scheduleEffectTask(async () => {
      try {
        const response = await fetch(`/api/admin/blog/${encodeURIComponent(id)}`, { cache: "no-store" });
        const body = await response.json();
        if (!response.ok) throw new Error(errorMessage(body));
        if (active) {
          const loaded = body.data as AdminBlogArticle;
          setArticle(loaded);
          setDraft(articleToDraft(loaded));
          if(loaded.scheduledAt){const d=new Date(loaded.scheduledAt);setScheduleLocal(new Date(d.getTime()-d.getTimezoneOffset()*60_000).toISOString().slice(0,16));}
          setError("");
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "بارگذاری مقاله انجام نشد.");
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
      cancel();
    };
  }, [id, isNew]);

  useEffect(() => {
    if (loading) return;
    // Schedule state updates after the effect to satisfy the project's quality gate.
    const cancel = scheduleEffectTask(() => {
      try {
        const saved = window.localStorage.getItem(storageKey);
        if (saved) {
          const entry = JSON.parse(saved) as { savedAt?: number; draft?: Draft };
          const remoteTime = article ? Date.parse(article.updatedAt) || 0 : 0;
          if (entry.draft && typeof entry.savedAt === "number" && entry.savedAt > remoteTime + 1000
            && window.confirm("پیش‌نویس ذخیره‌شده در این مرورگر پیدا شد. مایلید آن را بازیابی کنید؟")) {
            setDraft(entry.draft);
            setMessage("پیش‌نویس محلی بازیابی شد؛ برای ثبت آن روی سرور دکمه ذخیره را بزنید.");
          }
        }
      } catch { /* Private browsing may deny local storage. */ }
      setDraftReady(true);
    });
    return cancel;
  }, [loading, storageKey, article]);

  useEffect(() => {
    if(!draftReady || loading || activeOperation) return;
    const timer=window.setTimeout(()=>{
      try{window.localStorage.setItem(storageKey,JSON.stringify({savedAt:Date.now(),draft}));setLocalSavedAt("پیش‌نویس موقت در این مرورگر نگهداری شد.");}catch{/* Storage quota or private mode: explicit server save stays available. */}
    },1100);
    return ()=>window.clearTimeout(timer);
  },[draft,draftReady,loading,activeOperation,storageKey]);

  const coverPreview = draft.coverImage.trim() || (draft.slug.trim() ? getBlogArticleImagePath(normalizeSlug(draft.slug)) : "");
  const articleEditingLocked = Boolean(article && ["in_review", "approved", "scheduled", "published"].includes(article.status));
  const coverChanged = Boolean(article && draft.coverImage.trim() !== article.coverImage.trim());
  const hasUnsavedChanges = Boolean(
    article && JSON.stringify(cleanDraft(draft)) !== JSON.stringify(cleanDraft(articleToDraft(article))),
  );

  function beginOperation(operation: "save" | "cover" | "workflow" | "archive") {
    if (operationLock.current) return false;
    operationLock.current = true;
    setActiveOperation(operation);
    return true;
  }

  function endOperation() {
    operationLock.current = false;
    setActiveOperation(null);
  }

  async function save() {
    if (!beginOperation("save")) return;
    setError("");
    setMessage("");
    try {
      const endpoint = isNew ? "/api/admin/blog" : `/api/admin/blog/${encodeURIComponent(id ?? "")}`;
      const response = await fetch(endpoint, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cleanDraft(draft)),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(errorMessage(body));
      const saved = body.data as AdminBlogArticle;
      setArticle(saved);
      setDraft(articleToDraft(saved));
      setMessage(String(body.message ?? "تغییرات ذخیره شد."));
      try{window.localStorage.removeItem(storageKey);}catch{}
      setLocalSavedAt("");
      if (isNew) router.replace(`${basePath}/${encodeURIComponent(saved.id)}`);
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "ذخیره مقاله انجام نشد.");
    } finally {
      endOperation();
    }
  }

  async function saveCover() {
    if (!article || !id || !coverChanged || activeOperation || !beginOperation("cover")) return;
    setError("");
    setMessage("");
    try {
      // Never send the rest of the draft: publication status, text and SEO
      // must remain unchanged for this action.
      const response = await fetch(`/api/admin/blog/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverImage: draft.coverImage.trim() }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(errorMessage(body));
      const saved = body.data as AdminBlogArticle;
      setArticle(saved);
      setDraft(current => ({ ...current, coverImage: saved.coverImage }));
      setMessage(String(body.message ?? "تصویر کاور ذخیره شد."));
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "ذخیره تصویر کاور انجام نشد.");
    } finally {
      endOperation();
    }
  }

  async function workflow(action:ArticleAction) {
    if(!article||!id||activeOperation)return;
    if (hasUnsavedChanges) {
      setError("تغییرات ذخیره‌نشده دارید. ابتدا «ذخیره تغییرات» را بزنید و پس از موفقیت، مقاله را ارسال کنید.");
      return;
    }
    if(!window.confirm("مقاله با محتوای ذخیره‌شده فعلی برای این مرحله ارسال شود؟"))return;
    if (!beginOperation("workflow")) return;
    setError("");setMessage("");
    try {
      const scheduledAt=action==="schedule" && scheduleLocal ? new Date(scheduleLocal).toISOString() : undefined;
      const reason=action==="reject" ? window.prompt("دلیل بازگشت مقاله برای اصلاح:","") ?? "" : "";
      const response=await fetch(`/api/admin/blog/${encodeURIComponent(id)}/workflow`,{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,scheduledAt,reason}),
      });
      const data=await response.json();
      if(!response.ok)throw new Error(errorMessage(data));
      const saved=data.data as AdminBlogArticle;
      setArticle(saved);setDraft(articleToDraft(saved));setMessage(String(data.message??"وضعیت مقاله تغییر کرد."));router.refresh();
    }catch(e){setError(e instanceof Error?e.message:"تغییر وضعیت انجام نشد.");}
    finally{endOperation();}
  }

  async function remove() {
    if (!id || !article || activeOperation) return;
    if (!window.confirm("این مقاله از نمایش عمومی خارج و به بایگانی قابل بازیابی منتقل شود؟")) return;
    const confirmation = window.prompt(
      `برای تأیید، عنوان مقاله «${article.title}» را عیناً وارد کنید:`,
      "",
    );
    if (confirmation === null) return;
    if (confirmation.trim() !== article.title.trim()) {
      setError("عنوان واردشده با عنوان مقاله مطابقت ندارد؛ مقاله به بایگانی منتقل نشد.");
      return;
    }
    if (!beginOperation("archive")) return;
    setError("");setMessage("");
    try {
      const response = await fetch(`/api/admin/blog/${encodeURIComponent(id)}`, { method: "DELETE" });
      const body = await response.json();
      if (!response.ok) throw new Error(errorMessage(body));
      router.push(basePath);
      router.refresh();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "حذف مقاله انجام نشد.");
    } finally {
      endOperation();
    }
  }

  if (loading) return <Card className="grid min-h-64 place-items-center p-8"><Loader2 className="h-7 w-7 animate-spin text-violet-700" /></Card>;

  return (
    <>
      <PageHeader
        title={isNew ? "مقاله جدید" : "ویرایش مقاله"}
        description="متن مقاله، بخش‌ها، لینک‌ها، تصویر کاور و اطلاعات SEO را از همین صفحه مدیریت کنید."
        badge={article?.source === "legacy" ? "ورود محتوای فعلی به CMS" : undefined}
        back={{ href: basePath, label: "برگشت به مقالات" }}
        action={article?.status === "published" ? <Link href={`/blog/${article.slug}`} target="_blank" className="inline-flex h-11 items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-sm font-black text-violet-700 hover:bg-violet-50"><ExternalLink className="h-4 w-4" /> مشاهده عمومی</Link> : undefined}
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      {message ? <Notice tone="success">{message}</Notice> : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <h2 className="text-sm font-black text-slate-900">اطلاعات اصلی</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="عنوان مقاله" className="sm:col-span-2"><input disabled={Boolean(activeOperation) || articleEditingLocked} value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="admin-search-input" maxLength={180} /></Field>
              <Field label="اسلاگ URL" hint="بعد از انتشار با احتیاط تغییر دهید.">
                <div className="flex gap-2">
                  <input disabled={Boolean(activeOperation) || articleEditingLocked} value={draft.slug} onChange={(event) => setDraft((current) => ({ ...current, slug: event.target.value }))} className="admin-search-input min-w-0 flex-1" dir="ltr" maxLength={160} />
                  <Button type="button" variant="secondary" size="sm" disabled={Boolean(activeOperation) || articleEditingLocked} onClick={() => setDraft((current) => ({ ...current, slug: normalizeSlug(current.title) }))}>ساخت</Button>
                </div>
              </Field>
              <Field label="دسته‌بندی"><select disabled={Boolean(activeOperation) || articleEditingLocked} value={draft.categoryKey} onChange={(event) => setDraft((current) => ({ ...current, categoryKey: event.target.value as BlogCategoryKey }))} className="admin-search-input">{CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
              <Field label="خلاصه مقاله" hint={`${draft.excerpt.length.toLocaleString("fa-IR")} / ۶۰۰`} className="sm:col-span-2"><textarea disabled={Boolean(activeOperation) || articleEditingLocked} value={draft.excerpt} onChange={(event) => setDraft((current) => ({ ...current, excerpt: event.target.value }))} className="admin-search-input min-h-28 resize-y py-3" maxLength={600} /></Field>
              <Field label="زمان مطالعه (دقیقه)"><input disabled={Boolean(activeOperation) || articleEditingLocked} type="number" min={1} max={90} value={draft.readTimeMinutes} onChange={(event) => setDraft((current) => ({ ...current, readTimeMinutes: Number(event.target.value) }))} className="admin-search-input" /></Field>
              <Field label="وضعیت انتشار"><div className="admin-search-input flex items-center bg-slate-50 text-xs font-black">{({draft:"پیش‌نویس",in_review:"در انتظار بررسی",approved:"تأییدشده",scheduled:"زمان‌بندی‌شده",published:"منتشرشده",paused:"متوقف"})[draft.status]}</div></Field>
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="mb-4"><h2 className="text-sm font-black text-slate-900">ویرایشگر حرفه‌ای مقاله</h2><p className="mt-1 text-xs font-bold text-slate-500">نوشتن فارسی و انگلیسی، تیترها، لینک، جدول، تصویر، کد و پیش‌نمایش.</p></div>
            <PersianArticleEditor readonly={Boolean(activeOperation) || articleEditingLocked} value={draft.richDocument} onChange={(richDocument) => setDraft(current=>({...current,richDocument}))}/>
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="text-sm font-black text-slate-900">SEO مقاله</h2>
            <div className="mt-4 grid gap-4">
              <Field label="عنوان SEO" hint={`${draft.seoTitle.length.toLocaleString("fa-IR")} / ۱۸۰`}><input disabled={Boolean(activeOperation) || articleEditingLocked} value={draft.seoTitle} onChange={(event) => setDraft((current) => ({ ...current, seoTitle: event.target.value }))} className="admin-search-input" maxLength={180} /></Field>
              <Field label="توضیحات SEO" hint={`${draft.seoDescription.length.toLocaleString("fa-IR")} / ۳۲۰`}><textarea disabled={Boolean(activeOperation) || articleEditingLocked} value={draft.seoDescription} onChange={(event) => setDraft((current) => ({ ...current, seoDescription: event.target.value }))} className="admin-search-input min-h-24 resize-y py-3" maxLength={320} /></Field>
              <Field label="کلمات کلیدی" hint="با ویرگول جدا کنید."><input disabled={Boolean(activeOperation) || articleEditingLocked} value={draft.seoKeywords} onChange={(event) => setDraft((current) => ({ ...current, seoKeywords: event.target.value }))} className="admin-search-input" /></Field>
            </div>
          </Card>
        </div>

        <div className="space-y-4 xl:sticky xl:top-24">
          <Card className="overflow-hidden p-0">
            <div className="p-4"><h2 className="text-sm font-black text-slate-900">تصویر کاور</h2><p className="mt-1 text-xs font-bold leading-6 text-slate-500">URL یا مسیر رسانه را بدهید؛ خالی باشد رواج کاور خودکار می‌سازد.</p></div>
            {coverPreview ? <RuntimeImage src={coverPreview} alt="پیش‌نمایش کاور مقاله" width={1200} height={630} className="aspect-[1200/630] w-full object-cover" /> : <div className="grid aspect-[1200/630] place-items-center bg-violet-50 text-violet-300"><BookOpenText className="h-10 w-10" /></div>}
            <div className="p-4"><input disabled={Boolean(activeOperation) || (articleEditingLocked && !canPublish)} value={draft.coverImage} onChange={(event) => setDraft((current) => ({ ...current, coverImage: event.target.value }))} placeholder="/media/... یا https://..." className="admin-search-input" dir="ltr" /></div>
            {articleEditingLocked && canPublish ? (
              <div className="px-4 pb-4">
                <Button
                  className="w-full"
                  onClick={saveCover}
                  type="button"
                  disabled={!coverChanged || Boolean(activeOperation)}
                >
                  {activeOperation === "cover" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  ذخیره تصویر کاور
                </Button>
                <p className="mt-2 text-xs font-bold leading-6 text-slate-500">
                  فقط تصویر شاخص ذخیره می‌شود؛ مقاله منتشرشده باقی می‌ماند و متن، آدرس و اطلاعات SEO تغییر نمی‌کنند.
                </p>
              </div>
            ) : null}
          </Card>

          <ArticleMediaLibrary
            disabled={Boolean(activeOperation) || (articleEditingLocked && !canPublish)}
            allowInline={!articleEditingLocked}
            onCover={url=>setDraft(old=>({...old,coverImage:url}))}
            onInline={(url,alt,caption)=>setDraft(old=>({...old,richDocument:{...old.richDocument,content:[...(old.richDocument.content??[]),{type:"image",attrs:{src:url,alt,title:caption}},{type:"paragraph"}]}}))}
          />
          <Card className="p-4">
            <h2 className="text-sm font-black text-slate-900">انتشار و بررسی</h2>
            {article ? <div className="mt-3 flex flex-wrap gap-2"><StatusBadge status={article.status} /><Badge tone={article.source === "legacy" ? "slate" : "blue"}>{article.source === "legacy" ? "محتوای فعلی" : "CMS"}</Badge></div> : null}
            {article && !isNew ? <Link href={`${basePath}/${encodeURIComponent(article.id)}/preview`} target="_blank" className="mt-3 flex w-full justify-center rounded-xl border border-violet-200 p-3 text-xs font-black text-violet-700">پیش‌نمایش خصوصی مقاله</Link> : null}
            <Button className="mt-4 w-full" type="button" onClick={save} disabled={Boolean(activeOperation) || articleEditingLocked}>{activeOperation === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{isNew ? "ساخت مقاله" : "ذخیره تغییرات"}</Button>
            {article && !isNew ? <div className="mt-4 space-y-2 border-t border-violet-100 pt-4">
              <p className="text-xs font-bold leading-6 text-slate-500">ویرایش متن مقاله‌های در حال بررسی یا منتشرشده همچنان محدود است. {canPublish ? "برای عوض‌کردن تصویر بدون توقف انتشار، از دکمه «ذخیره تصویر کاور» در بخش تصویر کاور استفاده کن." : "تغییر کاور مقاله منتشرشده به مجوز انتشار مقالات نیاز دارد."}</p>
              {(["draft","paused"].includes(article.status))?<Button className="w-full" type="button" variant="secondary" onClick={()=>void workflow("submit_review")} disabled={Boolean(activeOperation)}>{activeOperation === "workflow" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}ارسال برای بررسی</Button>:null}
              {article.status==="in_review"?<div className="flex gap-2">{canPublish?<Button className="flex-1" type="button" onClick={()=>void workflow("approve")} disabled={Boolean(activeOperation)}>تأیید مقاله</Button>:null}{canPublish?<Button className="flex-1" type="button" variant="secondary" onClick={()=>void workflow("reject")} disabled={Boolean(activeOperation)}>بازگشت برای اصلاح</Button>:null}<Button className="flex-1" type="button" variant="ghost" onClick={()=>void workflow("withdraw")} disabled={Boolean(activeOperation)}>انصراف</Button></div>:null}
              {["approved","scheduled"].includes(article.status) && canPublish?<label className="block text-xs font-bold text-slate-600">زمان انتشار (منطقه زمانی مرورگر شما)<input type="datetime-local" className="admin-search-input mt-1" value={scheduleLocal} disabled={Boolean(activeOperation)} onChange={e=>setScheduleLocal(e.target.value)}/></label>:null}
              {canPublish && ["approved","scheduled","paused"].includes(article.status)?<div className="flex gap-2">
                <Button className="flex-1" type="button" onClick={()=>void workflow("publish")} disabled={Boolean(activeOperation)}>انتشار فوری</Button>
                {["approved","scheduled"].includes(article.status)?<Button className="flex-1" type="button" variant="secondary" onClick={()=>void workflow("schedule")} disabled={Boolean(activeOperation)||!scheduleLocal}>زمان‌بندی</Button>:null}
              </div>:null}
              {["approved","scheduled"].includes(article.status)?<Button className="w-full" type="button" variant="ghost" onClick={()=>void workflow("withdraw")} disabled={Boolean(activeOperation)}>بازگرداندن به پیش‌نویس</Button>:null}
              {canPublish && ["published","scheduled"].includes(article.status)?<Button className="w-full" type="button" variant="secondary" onClick={()=>void workflow("pause")} disabled={Boolean(activeOperation)}>توقف نمایش عمومی</Button>:null}
            </div>:null}
            {localSavedAt ? <p role="status" className="mt-3 text-center text-[11px] font-bold leading-6 text-slate-500">{localSavedAt}<br/>انتشار و ذخیره در سایت فقط با دکمه بالا انجام می‌شود.</p>:null}
            <Link href={basePath} className="mt-2 inline-flex h-10 w-full items-center justify-center rounded-xl text-xs font-black text-slate-500 hover:bg-slate-50">انصراف</Link>
          </Card>
          {!isNew ? (
            <Card className="border border-rose-200 bg-rose-50/50 p-4">
              <div className="flex items-start gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-100 text-rose-700">
                  <Trash2 className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-black text-rose-900">منطقه خطر</h2>
                  <p className="mt-1 text-xs font-bold leading-6 text-rose-800">
                    انتقال مقاله به بایگانی، آن را از نمایش عمومی خارج می‌کند. این عملیات از بخش بایگانی قابل بازیابی است.
                    برای جلوگیری از حذف تصادفی، باید عنوان مقاله را نیز تأیید کنید.
                  </p>
                  <Button
                    className="mt-3 w-full"
                    type="button"
                    variant="danger"
                    onClick={remove}
                    disabled={Boolean(activeOperation)}
                  >
                    {activeOperation === "archive" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    انتقال به بایگانی
                  </Button>
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

function Field({ label, hint, className = "", children }: { label: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <label className={className}>
      <span className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-black text-slate-600"><span>{label}</span>{hint ? <span className="font-bold text-slate-400">{hint}</span> : null}</span>
      {children}
    </label>
  );
}

function Notice({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return <Card className={`mb-4 p-4 text-sm font-black ${tone === "error" ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{children}</Card>;
}
