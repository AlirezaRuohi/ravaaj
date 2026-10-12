"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MessagesSquare, Send, LockKeyhole } from "lucide-react";

type Visibility = { visible: boolean; reason?: string; requiresPlan?: boolean };
export default function PlusV2EarlyChatPanel({ slug }: { slug: string }) {
  const [status, setStatus] = useState<Visibility | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/plus-v2/discover/chat/${encodeURIComponent(slug)}`, { signal: controller.signal, cache: "no-store" })
      .then((r) => r.ok ? r.json() : null)
      .then((body) => {
        if (!controller.signal.aborted) {
          setStatus(body?.status ?? { visible: false });
          setLoggedIn(Boolean(body?.loggedIn));
        }
      }).catch(() => { if (!controller.signal.aborted) setStatus({ visible: false }); });
    return () => controller.abort();
  }, [slug]);
  if (!status?.visible) return null;
  const canPost = loggedIn && !status.requiresPlan;
  async function send() {
    if (!canPost || busy || !message.trim()) return;
    setBusy(true); setFeedback("");
    try {
      const response = await fetch(`/api/plus-v2/discover/chat/${encodeURIComponent(slug)}`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: message.trim() }),
      });
      const body: { ok?: boolean; message?: string; code?: string } = await response.json();
      if (!response.ok || !body.ok) throw Error(body.message ?? "ارسال پیام انجام نشد.");
      setMessage(""); setFeedback("پیام برای سازنده ارسال شد. پاسخ‌ها را در بخش گفت‌وگوهای رواج پلاس می‌بینی.");
    } catch (error) { setFeedback(error instanceof Error ? error.message : "خطا در ارسال."); }
    finally { setBusy(false); }
  }
  return (
    <section dir="rtl" aria-label="گفت‌وگوی خصوصی با سازنده"
      className="mx-auto my-7 w-full max-w-6xl rounded-[26px] border border-violet-100 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><MessagesSquare size={22} /></span>
        <div>
          <h2 className="text-base font-black text-slate-900">گفت‌وگوی مستقیم با سازنده</h2>
          <p className="mt-1 text-xs font-semibold leading-7 text-slate-600">
            سازنده گفت‌وگوی خصوصی را فعال کرده است. قبل از عرضه، این امکان مخصوص پلن کشف و اوج است؛ بعد از عرضه در صورت فعال ماندن توسط سازنده رایگان است.
          </p>
        </div>
      </div>
      {canPost ? (
        <div className="mt-4">
          <label htmlFor={`discover-chat-${slug}`} className="text-xs font-bold text-slate-700">پیام تو به سازنده</label>
          <textarea id={`discover-chat-${slug}`} value={message} onChange={(event) => setMessage(event.target.value)}
            rows={3} maxLength={2000} placeholder="سؤال خودت را درباره این محصول بنویس..."
            className="mt-2 block w-full resize-y rounded-xl border border-violet-200 p-3 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-xs font-bold leading-7 text-slate-600">{feedback}</p>
            <button type="button" disabled={!message.trim() || busy} onClick={() => void send()}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-violet-700 px-5 text-xs font-black text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50">
              <Send size={16} /> {busy ? "در حال ارسال..." : "ارسال پیام"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-violet-50 p-4">
          <p className="inline-flex items-center gap-2 text-xs font-bold text-violet-800"><LockKeyhole size={16} /> {loggedIn ? "برای گفت‌وگوی پیش از عرضه، پلن کشف یا اوج لازم است." : "برای شروع گفت‌وگو وارد حساب خود شو."}</p>
          <Link href={loggedIn ? "/rawag-plus-preview" : `/auth?next=${encodeURIComponent(`/products/${slug}`)}`}
            className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-xs font-black text-violet-700 shadow-sm">
            {loggedIn ? "مشاهده پلن‌ها" : "ورود به رواج"}
          </Link>
        </div>
      )}
    </section>
  );
}
