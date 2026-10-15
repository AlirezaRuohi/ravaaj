"use client";

import { useEffect, useState } from "react";
import { MessageSquareHeart, Send, CheckCircle2 } from "lucide-react";
import type { PlusV2FeedbackTarget } from "@/lib/revenue/plus-v2-feedback";

type Config = { id: string; choices: string[]; textEnabled: boolean };
export default function PlusV2FeedbackPanel({ targetType, targetId }: { targetType: PlusV2FeedbackTarget; targetId: string }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [choiceIndex, setChoiceIndex] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [response, setResponse] = useState("");
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/plus-v2/feedback/${targetType}/${encodeURIComponent(targetId)}`, {
      cache: "no-store", signal: controller.signal,
    }).then((result) => result.ok ? result.json() : null)
      .then((payload: { config?: Config | null } | null) => {
        if (!controller.signal.aborted) setConfig(payload?.config ?? null);
      }).catch(() => undefined);
    return () => controller.abort();
  }, [targetId, targetType]);
  if (!config) return null;

  async function submit() {
    if (!config || (choiceIndex === null && !message.trim()) || sending) return;
    setSending(true); setResponse("");
    try {
      const res = await fetch(`/api/plus-v2/feedback/${targetType}/${encodeURIComponent(targetId)}`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choiceIndex, message: message.trim() }),
      });
      const payload: { ok?: boolean; code?: string; message?: string } = await res.json();
      if (!res.ok || !payload.ok) {
        setResponse(res.status === 401 ? "برای ثبت بازخورد ابتدا وارد حساب شو." : payload.message ?? "ارسال انجام نشد؛ دوباره تلاش کن.");
        return;
      }
      setCompleted(true); setResponse("بازخورد تو ثبت شد. ممنون که کمک می‌کنی رواج بهتر شود.");
    } catch {
      setResponse("ارتباط برقرار نشد. دوباره تلاش کن.");
    } finally {
      setSending(false);
    }
  }
  return (
    <section dir="rtl" aria-labelledby={`v2-feedback-${targetType}-title`} className="mx-auto my-6 w-full max-w-5xl rounded-[25px] border border-violet-100 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-50 text-violet-700"><MessageSquareHeart size={23} aria-hidden="true" /></span>
        <div><h2 id={`v2-feedback-${targetType}-title`} className="text-base font-black text-slate-900">نظرت برای ما مهم است</h2>
          <p className="mt-1 text-xs font-semibold leading-6 text-slate-500">یک واکنش انتخاب کن یا نظرت را بنویس.</p></div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="واکنش اختصاصی">
        {config.choices.map((label, index) => (
          <button type="button" key={index} aria-pressed={choiceIndex === index} onClick={() => setChoiceIndex((old) => old === index ? null : index)}
            disabled={completed}
            className={`min-h-12 rounded-xl border px-3 py-2 text-xs font-black transition-colors focus-visible:outline-2 focus-visible:outline-violet-500 disabled:cursor-default ${choiceIndex === index ? "border-violet-600 bg-violet-700 text-white" : "cursor-pointer border-violet-100 bg-violet-50 text-violet-800 hover:border-violet-400 hover:bg-violet-100"}`}>
            {label}
          </button>
        ))}
      </div>
      {config.textEnabled ? (
        <div className="mt-4"><label htmlFor={`v2-message-${targetId}`} className="text-xs font-bold text-slate-700">توضیح بیشتر (اختیاری)</label>
          <textarea id={`v2-message-${targetId}`} maxLength={2000} rows={3} value={message} disabled={completed}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="چه چیزی را بهتر کنیم؟"
            className="mt-2 block w-full resize-y rounded-xl border border-violet-100 bg-white p-3 text-sm leading-7 text-slate-800 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100" />
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-xs font-bold leading-6 text-slate-600">{response}</p>
        {completed ? <span className="inline-flex items-center gap-2 text-sm font-black text-emerald-700"><CheckCircle2 size={17} /> ثبت شد</span>
          : <button type="button" disabled={sending || (choiceIndex === null && !message.trim())}
              onClick={() => void submit()}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50">
              <Send size={15} aria-hidden="true" /> {sending ? "در حال ارسال..." : "ثبت بازخورد"}
            </button>}
      </div>
    </section>
  );
}
