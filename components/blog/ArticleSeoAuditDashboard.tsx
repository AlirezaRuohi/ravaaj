"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { auditArticleSeo } from "@/lib/blog/article-seo-audit";
import type { RichNode } from "@/lib/blog/rich-document";

type Article = {
  id: string;
  slug: string;
  title: string;
  status: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  richDocument: RichNode;
};

export function ArticleSeoAuditDashboard() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let active = true;
    const cancel = scheduleEffectTask(async () => {
      try {
        const response = await fetch("/api/admin/blog", { cache: "no-store" });
        if (!response.ok) throw new Error("دریافت اطلاعات مقالات انجام نشد.");
        const payload = await response.json() as { data?: Article[] };
        if (active) setArticles(Array.isArray(payload.data) ? payload.data : []);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "خطا در دریافت اطلاعات.");
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => { active = false; cancel(); };
  }, []);

  const audited = useMemo(() => articles
    .filter((article) => article.status !== "removed")
    .map((article) => ({ ...article, audit: auditArticleSeo(article) }))
    .sort((a, b) => a.audit.score - b.audit.score), [articles]);

  const visible = audited.filter((article) => {
    if (filter === "published" && article.status !== "published") return false;
    if (filter === "needs-work" && article.audit.score >= 100) return false;
    return [article.title, article.slug].some((value) => value.toLocaleLowerCase("fa-IR").includes(query.trim().toLocaleLowerCase("fa-IR")));
  });
  const hasIssues = audited.filter((article) => article.audit.score < 100).length;
  return <main dir="rtl" className="space-y-5 p-4 sm:p-7">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-black text-slate-950">بررسی سئوی مقالات</h1>
        <p className="mt-2 text-sm leading-7 text-slate-600">چک‌لیست تحریریه برای بهبود عنوان، توضیحات، ساختار متن، لینک داخلی و ALT تصویر؛ این امتیاز رتبه یا ایندکس گوگل نیست.</p>
      </div>
      <Link href="/admin/articles" className="rounded-xl border border-violet-200 px-4 py-3 text-sm font-bold text-violet-700">بازگشت به مقالات</Link>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-2xl border bg-white p-5"><p className="text-xs text-slate-500">مقالات بررسی‌شده</p><strong className="text-2xl">{audited.length.toLocaleString("fa-IR")}</strong></div>
      <div className="rounded-2xl border bg-white p-5"><p className="text-xs text-slate-500">نیازمند بازبینی</p><strong className="text-2xl">{hasIssues.toLocaleString("fa-IR")}</strong></div>
      <div className="rounded-2xl border bg-white p-5"><p className="text-xs text-slate-500">بدون هشدار در چک‌لیست</p><strong className="text-2xl">{(audited.length - hasIssues).toLocaleString("fa-IR")}</strong></div>
    </div>
    <div className="flex flex-wrap gap-3">
      <input aria-label="جستجوی مقاله" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجوی عنوان یا آدرس..." className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm" />
      <select aria-label="فیلتر مقالات" value={filter} onChange={(event) => setFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
        <option value="all">همه</option><option value="published">منتشرشده</option><option value="needs-work">نیازمند بازبینی</option>
      </select>
    </div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
    {loading ? <p className="p-6 text-slate-500">در حال دریافت مقالات…</p> : visible.length === 0 ? <p className="rounded-xl bg-white p-6 text-slate-500">مقاله‌ای با این فیلتر پیدا نشد.</p> :
      <div className="grid gap-3">{visible.map((article) =>
        <section key={article.id} className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-black text-slate-900">{article.title}</h2>
              <p dir="ltr" className="mt-1 truncate text-xs text-slate-500">/blog/{article.slug}</p>
              <p className="mt-1 text-xs text-slate-500">{article.status === "published" ? "منتشرشده" : "غیرعمومی یا در انتظار انتشار"}</p>
            </div>
            <div className="flex items-center gap-3">
              <strong className="text-lg text-violet-700">{article.audit.score.toLocaleString("fa-IR")}٪</strong>
              <Link href={`/admin/articles/${encodeURIComponent(article.id)}`} className="rounded-lg bg-violet-700 px-4 py-2 text-xs font-bold text-white">اصلاح مقاله</Link>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {article.audit.checks.filter((check) => !check.passed).map((check) =>
              <span key={check.id} title={check.guidance} className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{check.label}: {check.guidance}</span>)}
            {article.audit.checks.every((check) => check.passed) && <span className="text-xs font-bold text-emerald-700">همه موارد چک‌لیست رعایت شده‌اند.</span>}
          </div>
        </section>)}</div>}
  </main>;
}
