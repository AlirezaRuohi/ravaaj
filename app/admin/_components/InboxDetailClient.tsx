"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CornerDownLeft,
  Download,
  History,
  Save,
  Send,
  StickyNote,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { AdminToast, Badge, Button, Card, EmptyState, FilterSelect, PageHeader } from "./AdminPrimitives";
import {
  InboxStatusBadge,
  ReplyStatusBadge,
  formatInboxDateTime,
  inboxChangeStatusOptions,
  isEmailContact,
  type InboxMessage,
} from "./ContactInboxShared";

type ToastMessage = { type: "ok" | "error" | "warning"; text: string } | null;

type InboxDetailResponse = { message?: InboxMessage; error?: string };
type ReplyDraftResponse = { reply?: { id: string; subject: string; body: string; status: string; updatedAt: string }; error?: string };

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: "include",
    ...init,
    headers: { Accept: "application/json", "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const payload = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !payload) {
    throw new Error(payload?.error || "عملیات ناموفق بود.");
  }
  return payload;
}

export function InboxDetailClient({ id }: { id: string }) {
  const [message, setMessage] = useState<InboxMessage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState<ToastMessage>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [statusDraft, setStatusDraft] = useState("new");
  const [statusNote, setStatusNote] = useState("");
  const [statusSaving, setStatusSaving] = useState(false);

  const [noteText, setNoteText] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);

  const [draftId, setDraftId] = useState("");
  const [savedSubject, setSavedSubject] = useState("");
  const [savedBody, setSavedBody] = useState("");
  const [replySubject, setReplySubject] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [draftSaving, setDraftSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const editorInitialized = useRef(false);
  const autoReadAttempted = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const payload = await apiRequest<InboxDetailResponse>(`/api/admin/inbox/${encodeURIComponent(id)}`);
      if (!payload.message) throw new Error("پیام پیدا نشد.");
      setMessage(payload.message);
      setStatusDraft(payload.message.status);
      if (!editorInitialized.current) {
        const editable = payload.message.replies.find((reply) => reply.status === "draft" || reply.status === "failed");
        if (editable) {
          setDraftId(editable.id);
          setSavedSubject(editable.subject);
          setSavedBody(editable.body);
          setReplySubject(editable.subject);
          setReplyBody(editable.body);
        } else {
          setReplySubject(`پاسخ: ${payload.message.subject}`.slice(0, 160));
        }
        editorInitialized.current = true;
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "دریافت پیام ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => scheduleEffectTask(() => {
    void load();
  }), [load, refreshKey]);

  // Opening an unread message marks it as read exactly once.
  useEffect(() => {
    if (!message || message.status !== "new" || autoReadAttempted.current) return;
    autoReadAttempted.current = true;
    const controller = new AbortController();
    void apiRequest(`/api/admin/inbox/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "read" }),
    })
      .then(() => setRefreshKey((value) => value + 1))
      .catch(() => {
        autoReadAttempted.current = false;
      });
    return () => controller.abort();
  }, [id, message]);

  useEffect(() => {
    if (!confirmOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setConfirmOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [confirmOpen]);

  async function changeStatus() {
    if (!message || statusSaving) return;
    setStatusSaving(true);
    try {
      const payload = await apiRequest<{ message?: string; unchanged?: boolean }>(`/api/admin/inbox/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: statusDraft, note: statusNote.trim() || null }),
      });
      setToast({ type: "ok", text: payload.message || "وضعیت پیام به‌روزرسانی شد." });
      setStatusNote("");
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setToast({ type: "error", text: error instanceof Error ? error.message : "تغییر وضعیت ناموفق بود." });
    } finally {
      setStatusSaving(false);
    }
  }

  async function addNote() {
    if (!message || noteSaving) return;
    if (noteText.trim().length < 2) {
      setToast({ type: "warning", text: "متن یادداشت را وارد کن." });
      return;
    }
    setNoteSaving(true);
    try {
      await apiRequest(`/api/admin/inbox/${encodeURIComponent(id)}/notes`, {
        method: "POST",
        body: JSON.stringify({ body: noteText.trim() }),
      });
      setNoteText("");
      setToast({ type: "ok", text: "یادداشت داخلی ثبت شد. این یادداشت برای کاربر نمایش داده نمی‌شود." });
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setToast({ type: "error", text: error instanceof Error ? error.message : "ثبت یادداشت ناموفق بود." });
    } finally {
      setNoteSaving(false);
    }
  }

  async function saveDraft() {
    if (!message || draftSaving) return;
    setDraftSaving(true);
    try {
      const payload = await apiRequest<ReplyDraftResponse>(`/api/admin/inbox/${encodeURIComponent(id)}/replies`, {
        method: "POST",
        body: JSON.stringify({ replyId: draftId || undefined, subject: replySubject.trim(), body: replyBody.trim() }),
      });
      if (payload.reply?.id) setDraftId(payload.reply.id);
      setSavedSubject(replySubject.trim());
      setSavedBody(replyBody.trim());
      setToast({ type: "ok", text: payload.reply ? "پیش‌نویس پاسخ ذخیره شد. هنوز ایمیلی ارسال نشده است." : "پیش‌نویس ذخیره شد." });
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setToast({ type: "error", text: error instanceof Error ? error.message : "ذخیره پیش‌نویس ناموفق بود." });
    } finally {
      setDraftSaving(false);
    }
  }

  function requestSend() {
    if (!message || sending) return;
    if (!draftId) {
      setToast({ type: "warning", text: "ابتدا پاسخ را به‌عنوان پیش‌نویس ذخیره کن." });
      return;
    }
    if (replySubject.trim() !== savedSubject || replyBody.trim() !== savedBody) {
      setToast({ type: "warning", text: "تغییرات ذخیره‌نشده داری؛ اول پیش‌نویس را ذخیره کن." });
      return;
    }
    setConfirmOpen(true);
  }

  async function sendReply() {
    if (!message || sending) return;
    setSending(true);
    try {
      const payload = await apiRequest<{ message?: string }>(`/api/admin/inbox/${encodeURIComponent(id)}/replies/${encodeURIComponent(draftId)}/send`, {
        method: "POST",
        body: JSON.stringify({ requestId: crypto.randomUUID(), confirm: true }),
      });
      setConfirmOpen(false);
      setToast({ type: "ok", text: payload.message || "ایمیل پاسخ ارسال شد." });
      setDraftId("");
      setSavedSubject("");
      setSavedBody("");
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setConfirmOpen(false);
      setToast({ type: "error", text: error instanceof Error ? error.message : "ارسال پاسخ ناموفق بود." });
      setRefreshKey((value) => value + 1);
    } finally {
      setSending(false);
    }
  }

  if (loading && !message) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="در حال بارگذاری پیام">
        <div className="h-28 animate-pulse rounded-3xl bg-slate-100" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="h-72 animate-pulse rounded-3xl bg-slate-100" />
          <div className="h-72 animate-pulse rounded-3xl bg-slate-100" />
        </div>
      </div>
    );
  }

  if (!message) {
    return (
      <Card className="p-6">
        <EmptyState
          title="پیام قابل نمایش نیست"
          description={loadError || "این پیام پیدا نشد یا حذف شده است."}
          action={<Link href="/admin/inbox"><Button variant="secondary">بازگشت به صندوق پیام‌ها</Button></Link>}
        />
      </Card>
    );
  }

  const emailCapable = isEmailContact(message.contact);
  const dirty = replySubject.trim() !== savedSubject || replyBody.trim() !== savedBody;

  return (
    <div className="space-y-4">
      <PageHeader
        title={message.subject || "بدون موضوع"}
        description={`پیام ${message.name} — ارسال ${formatInboxDateTime(message.createdAt)} — شناسه ${message.id}`}
        back={{ href: "/admin/inbox", label: "بازگشت به صندوق پیام‌ها" }}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <InboxStatusBadge status={message.status} />
            {message.riskLevel && message.riskLevel !== "low" ? <Badge tone="rose">ریسک {message.riskLevel}</Badge> : null}
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="order-2 space-y-4 lg:order-1">
          <Card className="p-4 sm:p-5">
            <h2 className="text-sm font-black text-slate-900">متن پیام</h2>
            <p className="mt-3 whitespace-pre-wrap break-words text-[13px] font-medium leading-8 text-slate-700">{message.body}</p>
            {message.attachment ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-100 bg-violet-50/50 p-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-black text-slate-800">{message.attachment.name}</p>
                  <p className="mt-0.5 text-[11px] font-bold text-slate-500">
                    {message.attachment.contentType}
                    {message.attachment.size ? ` — ${Math.round(message.attachment.size / 1024).toLocaleString("fa-IR")} کیلوبایت` : ""}
                  </p>
                </div>
                <a
                  href={message.attachment.downloadUrl}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-black text-violet-700 ring-1 ring-violet-200 transition hover:bg-violet-50"
                >
                  <Download className="h-4 w-4" />
                  دریافت امن فایل
                </a>
              </div>
            ) : null}
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-black text-slate-900">
                <CornerDownLeft className="h-4 w-4 text-violet-600" />
                پاسخ به پیام
              </h2>
              {draftId ? <Badge tone="amber">پیش‌نویس ذخیره‌شده</Badge> : null}
            </div>
            <p className="mt-1.5 text-[11px] font-bold leading-6 text-slate-500">
              پاسخ ابتدا به‌عنوان پیش‌نویس ذخیره می‌شود؛ ایمیل واقعی فقط با تأیید صریح تو ارسال خواهد شد.
            </p>
            {!emailCapable ? (
              <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] font-bold leading-6 text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                راه ارتباطی این پیام ایمیل نیست؛ ارسال پاسخ ایمیلی ممکن نیست اما می‌توانی یادداشت داخلی ثبت کنی.
              </p>
            ) : null}
            <div className="mt-3 space-y-3">
              <label className="block text-[11px] font-black text-slate-500">
                موضوع
                <input
                  value={replySubject}
                  onChange={(event) => setReplySubject(event.target.value)}
                  className="admin-input mt-1"
                  maxLength={160}
                  disabled={sending}
                  aria-label="موضوع پاسخ"
                />
              </label>
              <label className="block text-[11px] font-black text-slate-500">
                متن پاسخ
                <textarea
                  value={replyBody}
                  onChange={(event) => setReplyBody(event.target.value)}
                  className="admin-textarea mt-1 min-h-[180px]"
                  maxLength={8000}
                  disabled={sending}
                  placeholder="پاسخ خود را برای کاربر بنویس…"
                  aria-label="متن پاسخ"
                />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={saveDraft} disabled={draftSaving || sending}>
                <Save className="h-4 w-4" />
                {draftSaving ? "در حال ذخیره…" : "ذخیره پیش‌نویس"}
              </Button>
              <Button variant="primary" onClick={requestSend} disabled={!emailCapable || sending || draftSaving || !draftId || dirty}>
                <Send className="h-4 w-4" />
                {sending ? "در حال ارسال…" : "ارسال ایمیل پاسخ"}
              </Button>
              {dirty && draftId ? <span className="text-[11px] font-bold text-amber-700">تغییرات ذخیره‌نشده</span> : null}
            </div>
          </Card>

          {message.replies.some((reply) => reply.status !== "draft") ? (
            <Card className="p-4 sm:p-5">
              <h2 className="text-sm font-black text-slate-900">سابقه ارسال پاسخ</h2>
              <ul className="mt-3 space-y-2">
                {message.replies.filter((reply) => reply.status !== "draft").map((reply) => (
                  <li key={reply.id} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <ReplyStatusBadge status={reply.status} />
                      <span className="text-[11px] font-bold text-slate-500">{reply.sentAt ? `ارسال: ${formatInboxDateTime(reply.sentAt)}` : `آخرین تلاش: ${formatInboxDateTime(reply.updatedAt)}`}</span>
                      {reply.attempts > 1 ? <span className="text-[10px] font-bold text-slate-400">تلاش {reply.attempts.toLocaleString("fa-IR")}</span> : null}
                    </div>
                    <p className="mt-1.5 text-xs font-black text-slate-800">{reply.subject}</p>
                    {reply.lastError ? (
                      <p className="mt-1 break-words text-[11px] font-bold text-rose-600">خطا: {reply.lastError}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card className="p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-sm font-black text-slate-900">
              <StickyNote className="h-4 w-4 text-amber-600" />
              یادداشت‌های داخلی
            </h2>
            <p className="mt-1 text-[11px] font-bold leading-6 text-slate-500">این یادداشت‌ها خصوصی هستند و هرگز برای کاربر یا در ایمیل نمایش داده نمی‌شوند.</p>
            <textarea
              value={noteText}
              onChange={(event) => setNoteText(event.target.value)}
              className="admin-textarea mt-3 min-h-[96px]"
              maxLength={2000}
              placeholder="یادداشت داخلی برای پیگیری این پیام…"
              aria-label="یادداشت داخلی"
            />
            <div className="mt-2 flex justify-end">
              <Button variant="secondary" size="sm" onClick={addNote} disabled={noteSaving || noteText.trim().length < 2}>
                {noteSaving ? "در حال ثبت…" : "ثبت یادداشت"}
              </Button>
            </div>
            {message.notes.length ? (
              <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                {message.notes.map((note) => (
                  <li key={note.id} className="rounded-2xl bg-amber-50/60 p-3">
                    <p className="whitespace-pre-wrap break-words text-xs font-medium leading-7 text-slate-700">{note.body}</p>
                    <p className="mt-1.5 text-[10px] font-bold text-slate-400">
                      {note.authorEmail || "مدیر"} — {formatInboxDateTime(note.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-center text-[11px] font-bold text-slate-400">هنوز یادداشتی ثبت نشده است.</p>
            )}
          </Card>
        </div>

        <div className="order-1 space-y-4 lg:order-2">
          <Card className="p-4">
            <h2 className="text-sm font-black text-slate-900">تغییر وضعیت</h2>
            <div className="mt-3 space-y-2">
              <FilterSelect label="وضعیت جدید" value={statusDraft} onChange={setStatusDraft} options={inboxChangeStatusOptions} />
              <label className="block text-[11px] font-black text-slate-500">
                توضیح (اختیاری)
                <input
                  value={statusNote}
                  onChange={(event) => setStatusNote(event.target.value)}
                  className="admin-input mt-1"
                  maxLength={500}
                  placeholder="دلیل تغییر وضعیت…"
                  aria-label="توضیح تغییر وضعیت"
                />
              </label>
              <Button className="w-full" onClick={changeStatus} disabled={statusSaving || statusDraft === message.status}>
                {statusSaving ? "در حال ثبت…" : "ثبت وضعیت"}
              </Button>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-sm font-black text-slate-900">اطلاعات پیام</h2>
            <dl className="mt-3 space-y-2 text-[11px] font-bold">
              <div className="flex items-center justify-between gap-2"><dt className="text-slate-400">فرستنده</dt><dd className="truncate text-slate-800">{message.name}</dd></div>
              <div className="flex items-center justify-between gap-2"><dt className="text-slate-400">راه ارتباطی</dt><dd dir="ltr" className="truncate text-slate-800">{message.contact}</dd></div>
              <div className="flex items-center justify-between gap-2"><dt className="text-slate-400">تاریخ ارسال</dt><dd className="text-slate-800">{formatInboxDateTime(message.createdAt)}</dd></div>
              <div className="flex items-center justify-between gap-2"><dt className="text-slate-400">آخرین تغییر</dt><dd className="text-slate-800">{formatInboxDateTime(message.updatedAt)}</dd></div>
              {message.user ? (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">حساب کاربری</dt>
                  <dd><Link href={`/admin/users/${encodeURIComponent(message.user.id)}`} className="text-violet-700 hover:underline">{message.user.name || message.user.email}</Link></dd>
                </div>
              ) : null}
            </dl>
          </Card>

          <Card className="p-4">
            <h2 className="flex items-center gap-2 text-sm font-black text-slate-900">
              <History className="h-4 w-4 text-slate-500" />
              تاریخچه وضعیت
            </h2>
            <ol className="mt-3 space-y-3">
              {message.statusEvents.map((event) => (
                <li key={event.id} className="relative border-r-2 border-violet-100 pr-3">
                  <span className="absolute right-[-5px] top-1 h-2 w-2 rounded-full bg-violet-500" aria-hidden="true" />
                  <p className="text-[11px] font-black text-slate-800">
                    {event.fromStatus
                      ? <>از <InboxStatusBadge status={event.fromStatus} /> به <InboxStatusBadge status={event.toStatus} /></>
                      : <InboxStatusBadge status={event.toStatus} />}
                  </p>
                  {event.note ? <p className="mt-1 text-[11px] font-medium leading-6 text-slate-600">{event.note}</p> : null}
                  <p className="mt-1 text-[10px] font-bold text-slate-400">
                    {event.changedByEmail || "سیستم"} — {formatInboxDateTime(event.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      {confirmOpen ? (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/40 p-4" role="dialog" aria-modal="true" aria-labelledby="send-reply-title">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_28px_80px_rgba(15,23,42,0.25)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="send-reply-title" className="text-base font-black text-slate-950">ارسال ایمیل پاسخ؟</h2>
                <p className="mt-2 text-xs font-bold leading-6 text-slate-500">
                  این اقدام ایمیل را به‌صورت واقعی برای <span dir="ltr" className="font-black text-slate-800">{message.contact}</span> ارسال می‌کند و قابل بازگشت نیست.
                </p>
              </div>
              <button type="button" onClick={() => setConfirmOpen(false)} aria-label="بستن" className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 rounded-2xl bg-slate-50 p-3">
              <p className="text-[11px] font-black text-slate-700">{replySubject}</p>
              <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-[11px] font-medium leading-6 text-slate-500">{replyBody}</p>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={sending}>انصراف</Button>
              <Button variant="primary" onClick={sendReply} disabled={sending}>
                <CheckCircle2 className="h-4 w-4" />
                {sending ? "در حال ارسال…" : "تأیید و ارسال ایمیل"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <AdminToast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}
