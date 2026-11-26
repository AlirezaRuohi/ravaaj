"use client";

import { useEffect, useState, type FormEvent } from "react";

type Comment = { id: string; name: string; text: string; createdAt: string };
type CommentPage = { comments: Comment[]; nextCursor: string | null };
const dateFormat = new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Tehran" });

async function fetchComments(endpoint: string, signal?: AbortSignal): Promise<CommentPage> {
  const timeout = AbortSignal.timeout(12_000);
  const response = await fetch(endpoint, { cache: "no-store", signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  const data = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(data?.comments) || (data.nextCursor !== null && typeof data.nextCursor !== "string")) {
    throw new Error("دریافت دیدگاه‌ها انجام نشد.");
  }
  return data as CommentPage;
}

export function ArticleComments({ slug }: { slug: string }) {
  const endpoint = "/api/blog/" + encodeURIComponent(slug) + "/comments";
  const [page, setPage] = useState<CommentPage | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetchComments(endpoint, controller.signal).then((result) => {
      if (!controller.signal.aborted) { setPage(result); setError(""); }
    }).catch(() => {
      if (!controller.signal.aborted) setError("دریافت دیدگاه‌ها انجام نشد.");
    });
    return () => controller.abort();
  }, [endpoint, retry]);

  async function loadMore() {
    if (!page?.nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const result = await fetchComments(endpoint + "?cursor=" + encodeURIComponent(page.nextCursor));
      setPage((previous) => previous ? { comments: [...previous.comments, ...result.comments.filter((item) => !previous.comments.some((old) => old.id === item.id))], nextCursor: result.nextCursor } : result);
    } catch { setError("دریافت دیدگاه‌های بیشتر انجام نشد."); }
    finally { setLoadingMore(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || text.trim().length < 3) return;
    setSending(true);
    setFeedback("");
    setSubmitError("");
    try {
      const response = await fetch(endpoint, { method: "POST", signal: AbortSignal.timeout(15_000), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text.trim() }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "ثبت دیدگاه انجام نشد.");
      setText("");
      setFeedback(result.message);
    } catch (cause) { setSubmitError(cause instanceof Error ? cause.message : "ثبت دیدگاه انجام نشد."); }
    finally { setSending(false); }
  }

  return (
    <section id="comments" aria-labelledby="article-comments-title" className="mt-10 rounded-3xl border border-violet-100 bg-white p-5 sm:p-8">
      <h2 id="article-comments-title" className="text-2xl font-extrabold text-slate-950">دیدگاه کاربران</h2>
      <p className="mt-2 text-base leading-8 text-slate-600">نظرت درباره این مقاله را با ما به اشتراک بگذار.</p>
      <form onSubmit={submit} className="mt-5 space-y-3">
        <label htmlFor="article-comment-text" className="block text-sm font-bold text-slate-700">دیدگاه شما</label>
        <textarea id="article-comment-text" value={text} onChange={(event) => setText(event.target.value)} required minLength={3} maxLength={1000} rows={4} className="w-full resize-y rounded-xl border border-violet-200 bg-white p-4 text-base leading-8 text-slate-900 outline-none focus:border-violet-500" placeholder="دیدگاهت را بنویس..." />
        <button type="submit" disabled={sending || text.trim().length < 3} className="rounded-xl bg-violet-700 px-5 py-3 font-bold text-white disabled:opacity-50">{sending ? "در حال ثبت..." : "ثبت دیدگاه"}</button>
        {feedback && <p role="status" className="text-sm text-emerald-700">{feedback}</p>}
        {submitError && <p role="alert" className="text-sm text-red-700">{submitError}</p>}
      </form>
      <div className="mt-7 space-y-4 border-t border-violet-100 pt-5">
        {!page && !error && <p role="status" className="text-sm text-slate-500">در حال دریافت دیدگاه‌ها...</p>}
        {error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-slate-700">{error}<button type="button" className="font-bold text-violet-700" onClick={() => { if (page?.nextCursor) void loadMore(); else { setError(""); setRetry((value) => value + 1); } }}>تلاش دوباره</button></div>}
        {page && !error && page.comments.length === 0 && <p className="text-base text-slate-500">هنوز دیدگاهی منتشر نشده است.</p>}
        {page?.comments.map((comment) => (
          <article key={comment.id} className="rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold text-slate-900">{comment.name}</h3><time dateTime={comment.createdAt} className="text-sm text-slate-500">{dateFormat.format(new Date(comment.createdAt))}</time></div>
            <p className="mt-3 whitespace-pre-wrap break-words text-base leading-8 text-slate-700">{comment.text}</p>
          </article>
        ))}
        {page?.nextCursor && !error && <button type="button" disabled={loadingMore} onClick={() => void loadMore()} className="rounded-xl border border-violet-200 px-4 py-2 font-bold text-violet-700 disabled:opacity-50">{loadingMore ? "در حال دریافت..." : "دیدگاه‌های بیشتر"}</button>}
      </div>
    </section>
  );
}
