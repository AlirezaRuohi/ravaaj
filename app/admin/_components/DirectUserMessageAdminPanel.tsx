"use client";

import { useEffect, useRef, useState } from "react";
import { MessageSquare, Search, Send } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type UserRow = { id: string; name: string | null; email: string | null; username: string | null };

export function DirectUserMessageAdminPanel() {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [selected, setSelected] = useState<UserRow | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const requestId = useRef<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3 || selected) {
      return scheduleEffectTask(() => setUsers([]));
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/admin/direct-messages?q=${encodeURIComponent(trimmed)}`, { credentials: "include", cache: "no-store", signal: controller.signal });
        const data = await response.json() as { users?: UserRow[]; error?: string };
        if (!response.ok) throw new Error(data.error || "جست‌وجوی کاربران انجام نشد.");
        setUsers(data.users ?? []);
        setError("");
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "جست‌وجو ناموفق بود.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 450);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query, selected]);

  async function send() {
    if (!selected || sending) return;
    if (!window.confirm(`پیام برای «${selected.name || selected.username || selected.email || selected.id}» ثبت شود؟`)) return;
    setSending(true); setFeedback(""); setError("");
    requestId.current ??= crypto.randomUUID();
    try {
      const response = await fetch("/api/admin/direct-messages", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selected.id, title, body, requestId: requestId.current }),
      });
      const data = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(data.error || "ارسال پیام انجام نشد.");
      setFeedback(data.message || "پیام در مرکز اعلان‌های کاربر ثبت شد.");
      setTitle(""); setBody(""); requestId.current = null;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ثبت پیام انجام نشد.");
    } finally { setSending(false); }
  }

  return <section className="rounded-2xl border border-violet-100 bg-white p-4 shadow-sm sm:p-5">
    <div className="mb-4 flex items-start gap-3"><MessageSquare className="mt-1 h-5 w-5 text-violet-700"/><div>
      <h2 className="text-base font-black text-slate-950">ارسال پیام اختصاصی به کاربر</h2>
      <p className="mt-1 text-xs leading-6 text-slate-500">پیام فقط داخل اعلان‌های حساب کاربر نمایش داده می‌شود؛ ایمیل یا پیامک ارسال نخواهد شد.</p>
    </div></div>
    <div className="grid gap-3">
      <label className="grid gap-1 text-xs font-bold text-slate-700">پیداکردن کاربر (نام، نام کاربری یا ایمیل)
        <div className="relative"><Search className="absolute right-3 top-3 h-4 w-4 text-slate-400"/>
          <input value={query} onChange={(e) => { setQuery(e.target.value); setSelected(null); requestId.current = null; }} placeholder="حداقل سه کاراکتر" className="h-11 w-full rounded-xl border border-slate-200 pr-9 pl-3 text-sm"/>
        </div>
      </label>
      {loading ? <p className="text-xs text-slate-500">در حال جست‌وجو…</p> : null}
      {!selected && users.length ? <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-100">
        {users.map((user) => <button key={user.id} type="button" className="block w-full border-b border-slate-100 px-3 py-3 text-right text-xs hover:bg-violet-50 last:border-b-0"
          onClick={() => { setSelected(user); setUsers([]); setFeedback(""); requestId.current = null; }}>
          <span className="block font-black text-slate-900">{user.name || user.username || "بدون نام"}</span>
          <span className="mt-1 block text-slate-500" dir="ltr">{user.email || user.username || user.id}</span>
        </button>)}
      </div> : null}
      {selected ? <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-violet-50 px-3 py-2 text-xs font-bold text-violet-900">
        <span>گیرنده: {selected.name || selected.username || selected.email || selected.id}</span>
        <button type="button" onClick={() => { setSelected(null); setUsers([]); requestId.current = null; }} className="rounded-lg border border-violet-200 px-3 py-2">تغییر کاربر</button>
      </div> : null}
      <label className="grid gap-1 text-xs font-bold text-slate-700">عنوان پیام
        <input maxLength={120} value={title} onChange={(e) => { setTitle(e.target.value); requestId.current = null; }} className="h-11 rounded-xl border border-slate-200 px-3 text-sm" placeholder="پیام مدیریت رواج" />
      </label>
      <label className="grid gap-1 text-xs font-bold text-slate-700">متن پیام
        <textarea rows={4} maxLength={1500} value={body} onChange={(e) => { setBody(e.target.value); requestId.current = null; }} className="rounded-xl border border-slate-200 p-3 text-sm" placeholder="متن پیام اختصاصی را وارد کن…" />
      </label>
      {error ? <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">{error}</p> : null}
      {feedback ? <p role="status" className="rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-700">{feedback}</p> : null}
      <div className="flex justify-end"><button type="button" disabled={!selected || !title.trim() || !body.trim() || sending}
        onClick={() => void send()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-40">
        <Send className="h-4 w-4"/>{sending ? "در حال ارسال…" : "ارسال پیام"}
      </button></div>
    </div>
  </section>;
}
