"use client";

import { useState, type FormEvent } from "react";
import { Gift, Loader2, MessageSquareText, Star } from "lucide-react";

type Offer = { id: string; title: string; description: string | null; ctaLabel: string | null; ctaUrl: string | null; endsAt: string };
type FeedbackForm = { id: string; title: string; prompt: string; allowAnonymous: boolean } | null;

export default function ProductGrowthToolsPublic({ productSlug, offers, feedbackForm }: { productSlug: string; offers: Offer[]; feedbackForm: FeedbackForm }) {
  const [rating, setRating] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");

  async function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!feedbackForm) return;
    setBusy(true);
    setResult("");
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(productSlug)}/feedback`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formId: feedbackForm.id, rating, message }),
      });
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || "ثبت بازخورد ناموفق بود.");
      setRating(null);
      setMessage("");
      setResult("بازخوردت ثبت شد؛ ممنون که به بهتر شدن محصول کمک کردی.");
    } catch (error) {
      setResult(error instanceof Error ? error.message : "ثبت بازخورد ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  if (!offers.length && !feedbackForm) return null;

  return (
    <section dir="rtl" className="mx-auto mt-5 grid max-w-7xl gap-5 px-4 pb-8 sm:px-6 lg:grid-cols-2 lg:px-8">
      {offers.length ? (
        <div className="rounded-[28px] border border-amber-200 bg-gradient-to-l from-amber-50 to-white p-5 sm:p-6">
          <div className="flex items-center gap-2 text-amber-800"><Gift className="h-5 w-5" /><h2 className="font-black">پیشنهادهای ویژه</h2></div>
          <div className="mt-4 space-y-3">
            {offers.map((offer) => (
              <article key={offer.id} className="rounded-2xl border border-amber-100 bg-white p-4">
                <h3 className="font-black text-slate-950">{offer.title}</h3>
                {offer.description ? <p className="mt-2 text-xs font-bold leading-6 text-slate-600">{offer.description}</p> : null}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-amber-700">تا {new Date(offer.endsAt).toLocaleDateString("fa-IR")}</span>
                  {offer.ctaUrl ? <a href={offer.ctaUrl} target="_blank" rel="noreferrer" className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-black text-white no-underline">{offer.ctaLabel || "مشاهده پیشنهاد"}</a> : null}
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : null}

      {feedbackForm ? (
        <form onSubmit={submitFeedback} className="rounded-[28px] border border-violet-100 bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2 text-violet-700"><MessageSquareText className="h-5 w-5" /><h2 className="font-black">{feedbackForm.title}</h2></div>
          <p className="mt-2 text-xs font-bold leading-6 text-slate-600">{feedbackForm.prompt}</p>
          <div className="mt-4 flex gap-1.5" aria-label="امتیاز">
            {[1, 2, 3, 4, 5].map((value) => (
              <button key={value} type="button" onClick={() => setRating(value)} className={`grid h-9 w-9 place-items-center rounded-xl border ${rating != null && value <= rating ? "border-amber-300 bg-amber-50 text-amber-500" : "border-slate-200 text-slate-300"}`} aria-label={`${value} از ۵`}>
                <Star className="h-4 w-4" fill={rating != null && value <= rating ? "currentColor" : "none"} />
              </button>
            ))}
          </div>
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={2000} placeholder="نظرت را برای سازنده بنویس…" className="mt-3 min-h-24 w-full rounded-2xl border border-slate-200 p-3 text-sm font-semibold outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />
          <button disabled={busy || (!rating && !message.trim())} className="mt-3 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-40">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}ارسال بازخورد</button>
          {result ? <p className="mt-3 text-xs font-black leading-6 text-slate-600">{result}</p> : null}
        </form>
      ) : null}
    </section>
  );
}
