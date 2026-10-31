"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import InvitationBanner from "@/components/invitations/InvitationBanner";
import { ArrowUpLeft, Check, Copy, ExternalLink, Gift, Link2, Loader2, Pencil, Plus, RefreshCw, Package, Search, Send, ShieldCheck, Sparkles, Trash2, X } from "lucide-react";
import type { PersonalInvitation } from "@/lib/invitations/personal";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { getPublicSiteUrl } from "@/lib/site-url";

type Notice = { ok: boolean; message: string };
type ListResponse = { items?: PersonalInvitation[]; nextCursor?: string | null; canWrite?: boolean; message?: string };
type MutationResponse = { ok?: boolean; item?: PersonalInvitation; message?: string };
const ENDPOINT = "/api/admin/personal-invitations";

const inputClass = "min-h-12 w-full min-w-0 rounded-2xl border border-violet-100 bg-white px-4 py-3 text-sm font-medium text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-100";
const labelClass = "mb-2 block text-xs font-black text-slate-700";
const buttonClass = "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 py-3 text-sm font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50";
const inviteUrl = (token: string) => `${getPublicSiteUrl()}/personal-invitation/${token}`;

export default function PersonalInvitationsClient({ embedded = false }: { embedded?: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [items, setItems] = useState<PersonalInvitation[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [working, setWorking] = useState(false);
  const [canWrite, setCanWrite] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [recipientName, setRecipientName] = useState("");
  const [productName, setProductName] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [editingToken, setEditingToken] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<PersonalInvitation | null>(null);

  const load = useCallback(async (cursor?: string) => {
    if (cursor) setLoadingMore(true);
    else setLoading(true);
    try {
      const response = await fetch(ENDPOINT + (cursor ? "?cursor=" + encodeURIComponent(cursor) : ""), {
        credentials: "include", cache: "no-store",
      });
      const payload = await response.json() as ListResponse;
      if (!response.ok) throw new Error(payload.message || "دریافت دعوت‌نامه‌ها انجام نشد.");
      setItems((current) => cursor ? [...current, ...(payload.items || [])] : (payload.items || []));
      setNextCursor(payload.nextCursor ?? null);
      setCanWrite(Boolean(payload.canWrite));
    } catch (error) {
      setNotice({ ok: false, message: error instanceof Error ? error.message : "خطا در ارتباط با سرور." });
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(() => { void load(); }), [load]);

  function reset() {
    setEditingToken(null);
    setRecipientName("");
    setProductName("");
    setProductUrl("");
  }

  function startEdit(item: PersonalInvitation) {
    setEditingToken(item.token);
    setRecipientName(item.recipientName);
    setProductName(item.productName);
    setProductUrl(item.productUrl);
    setNotice(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function update(requestBody: Record<string, unknown>, method: "POST" | "PATCH") {
    const response = await fetch(ENDPOINT, {
      method, credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    });
    const body = await response.json().catch(() => ({})) as MutationResponse;
    if (!response.ok || !body.ok || !body.item) throw new Error(body.message || "ذخیره دعوت‌نامه انجام نشد.");
    return body.item;
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || working) return;
    setNotice(null);
    setWorking(true);
    try {
      const wasEditing = Boolean(editingToken);
      await update({ ...(editingToken ? { token: editingToken } : {}), recipientName, productName, productUrl }, editingToken ? "PATCH" : "POST");
      await load();
      reset();
      setNotice({ ok: true, message: wasEditing ? "دعوت‌نامه به‌روزرسانی شد." : "دعوت‌نامه ذخیره شد. لینک اختصاصی آن آماده ارسال است." });

    } catch (error) {
      setNotice({ ok: false, message: error instanceof Error ? error.message : "خطا در ذخیره دعوت‌نامه." });
    } finally {
      setWorking(false);
    }
  }

  async function changeActive(item: PersonalInvitation) {
    if (working || !canWrite) return;
    setWorking(true);
    setNotice(null);
    try {
      const saved = await update({ token: item.token, active: !item.active }, "PATCH");
      setItems((current) => current.map((entry) => entry.token === item.token ? saved : entry));
      setNotice({ ok: true, message: saved.active ? "دعوت‌نامه دوباره فعال شد." : "دعوت‌نامه لغو شد و دیگر برای مخاطب باز نمی‌شود." });
    } catch (error) {
      setNotice({ ok: false, message: error instanceof Error ? error.message : "خطا در تغییر وضعیت." });
    } finally {
      setWorking(false);
    }
  }

  async function deleteInvitation() {
    if (!deleteTarget || working || !canWrite) return;
    setWorking(true);
    setNotice(null);
    try {
      const response = await fetch(ENDPOINT, {
        method: "DELETE", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: deleteTarget.token }),
      });
      const data = await response.json().catch(() => null) as { ok?: boolean; message?: string } | null;
      if (!response.ok || !data?.ok) throw new Error(data?.message || "حذف دعوت‌نامه انجام نشد.");
      const removed = deleteTarget.token;
      setItems((current) => current.filter((item) => item.token !== removed));
      if (editingToken === removed) reset();
      setDeleteTarget(null);
      setNotice({ ok: true, message: "دعوت‌نامه و اطلاعات اصلی آن برای همیشه از جدول دعوت‌نامه‌ها حذف شد." });
    } catch (error) {
      setNotice({ ok: false, message: error instanceof Error ? error.message : "خطا در حذف دعوت‌نامه." });
    } finally {
      setWorking(false);
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice({ ok: true, message: "لینک دعوت‌نامه کپی شد." });
    } catch {
      setNotice({ ok: false, message: "کپی خودکار ممکن نشد؛ آدرس را از کارت دعوت‌نامه انتخاب کن." });
    }
  }

  function shareTelegram(item: PersonalInvitation) {
    const text = "سلام " + item.recipientName + " عزیز، یک دعوت‌نامه اختصاصی از طرف رواج درباره «" + item.productName + "» برای شما آماده کرده‌ایم.";
    window.open("https://t.me/share/url?url=" + encodeURIComponent(inviteUrl(item.token)) + "&text=" + encodeURIComponent(text), "_blank", "noopener,noreferrer");
  }

  const visible = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa");
    if (!normalized) return items;
    return items.filter((item) =>
      [item.recipientName, item.productName, item.productUrl, item.token].some((value) => value.toLocaleLowerCase("fa").includes(normalized))
    );
  }, [items, query]);

  return (
    <div dir="rtl" className="space-y-6">
      {!embedded ? <div className="relative overflow-hidden rounded-[1.8rem] border border-violet-100 bg-gradient-to-l from-violet-100/75 via-white to-white px-5 py-7 shadow-sm sm:px-8">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/85 px-3 py-2 text-xs font-black text-violet-700"><Gift className="h-4 w-4" />رشد و ارتباط با سازندگان</span>
        <h1 className="mt-4 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">دعوت‌نامه‌های شخصی رواج</h1>
        <p className="mt-2 max-w-3xl text-sm font-medium leading-8 text-slate-600">برای سازنده‌ای که شناسایی کرده‌ای، دعوت‌نامه‌ای با نام خودش و محصولش بساز. لینک آماده را کپی کن یا مستقیم در تلگرام به اشتراک بگذار؛ حتی اگر مخاطب هنوز حساب رواج نداشته باشد.</p>
      </div> : null}
      {notice ? <div role="status" className={notice.ok ? "rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold leading-7 text-emerald-900" : "rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold leading-7 text-rose-800"}>{notice.message}</div> : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.04fr)_minmax(300px,.96fr)]">
        <form ref={formRef} onSubmit={(event) => { void save(event); }} className="min-w-0 rounded-[1.7rem] border border-violet-100 bg-white p-5 shadow-[0_15px_55px_rgba(40,18,86,.045)] sm:p-7">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-100 text-violet-700">{editingToken ? <Pencil className="h-5 w-5" /> : <Plus className="h-5 w-5" />}</span><h2 className="text-lg font-black text-slate-950">{editingToken ? "ویرایش دعوت‌نامه" : "ساخت دعوت‌نامه جدید"}</h2></div>
            {editingToken ? <button type="button" onClick={reset} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-black text-slate-500 hover:bg-slate-50"><X className="h-4 w-4" />انصراف</button> : null}
          </div>
          <div className="space-y-5">
            <div>
              <label htmlFor="invite-recipient" className={labelClass}>نام مخاطب</label>
              <input id="invite-recipient" required minLength={2} maxLength={90} autoComplete="off" className={inputClass} value={recipientName} onChange={(event) => setRecipientName(event.target.value)} placeholder="مثلاً مهندس رضایی" />
              <p className="mt-1.5 text-[11px] leading-6 text-slate-400">این نام در ابتدای دعوت‌نامه نمایش داده می‌شود.</p>
            </div>
            <div>
              <label htmlFor="invite-product" className={labelClass}>نام محصول مخاطب</label>
              <input id="invite-product" required minLength={2} maxLength={140} className={inputClass} value={productName} onChange={(event) => setProductName(event.target.value)} placeholder="مثلاً اپلیکیشن مدیریت مالی" />
            </div>
            <div>
              <label htmlFor="invite-url" className={labelClass}>لینک محصول</label>
              <div className="relative">
                <Link2 className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-400" />
                <input id="invite-url" type="url" dir="ltr" required maxLength={500} pattern="https://.*" className={inputClass + " pr-11 text-left"} value={productUrl} onChange={(event) => setProductUrl(event.target.value)} placeholder="https://example.com/product" />
              </div>
              <p className="mt-1.5 text-[11px] leading-6 text-slate-400">لینک کامل HTTPS؛ هنگام کلیک، محصول در تب جدید باز می‌شود.</p>
            </div>
          </div>
          <button type="submit" disabled={!canWrite || working || loading} className={buttonClass + " mt-7 w-full"}>
            {working ? <Loader2 className="h-5 w-5 animate-spin" /> : editingToken ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
            {editingToken ? "ذخیره تغییرات" : "ساخت لینک دعوت‌نامه"}
          </button>
          {!canWrite && !loading ? <p className="mt-3 text-xs font-bold text-rose-600">حساب فعلی اجازه ساخت یا تغییر دعوت‌نامه را ندارد.</p> : null}
        </form>

        <section className="relative flex min-w-0 flex-col overflow-hidden rounded-[1.7rem] border border-violet-100 bg-[radial-gradient(ellipse_at_40%_25%,rgba(221,214,254,.8),transparent_65%),linear-gradient(150deg,#ffffff,#fbfaff)] p-5 shadow-sm sm:p-7" aria-label="پیش‌نمایش دعوت‌نامه">
          <div className="flex items-center gap-2 text-sm font-black text-violet-700"><Sparkles className="h-4 w-4" />پیش‌نمایش اطلاعات مخاطب</div>
          <div className="relative mx-auto mt-3 w-full max-w-[370px]">
            <InvitationBanner className="h-auto w-full" />
          </div>
          <div className="relative mt-auto rounded-[1.3rem] border border-violet-100 bg-white/85 px-5 py-4 shadow-sm">
            <p className="break-words text-sm font-black text-violet-700">{recipientName.trim() || "نام مخاطب"} عزیز،</p>
            <h3 className="mt-2 text-lg font-black leading-8 text-slate-950">ما به آنچه ساخته‌اید توجه کرده‌ایم.</h3>
            <div className="mt-3 flex min-w-0 items-center gap-2 rounded-xl bg-violet-50 px-3 py-3 text-sm text-violet-800">
              <Package className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words font-black">{productName.trim() || "نام محصول شما"}</span>
            </div>
            <p className="mt-3 text-xs leading-6 text-slate-500">این فقط پیش‌نمایش است؛ آدرس نهایی پس از ذخیره ساخته می‌شود.</p>
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-[1.7rem] border border-violet-100 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div><h2 className="text-lg font-black text-slate-950">دعوت‌نامه‌های ساخته‌شده</h2><p className="mt-1 text-xs font-medium leading-6 text-slate-500">هر لینک را کپی، مشاهده، ویرایش یا لغو کن. لغو، سابقه دعوت را حذف نمی‌کند.</p></div>
          <div className="relative w-full max-w-sm"><Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="جست‌وجوی دعوت‌نامه‌ها" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="نام، محصول یا لینک..." className={inputClass + " pr-10"} /></div>
        </div>
        {loading ? <div className="flex min-h-36 items-center justify-center gap-2 text-sm font-bold text-violet-700"><Loader2 className="h-5 w-5 animate-spin" />در حال بارگذاری دعوت‌نامه‌ها...</div> : visible.length === 0 ? <div className="mt-6 rounded-2xl bg-slate-50 px-5 py-10 text-center text-sm font-medium text-slate-500">هنوز دعوت‌نامه‌ای با این مشخصات پیدا نشد.</div> : (
          <div className="mt-5 grid gap-3">
            {visible.map((item) => (
              <article key={item.token} className="min-w-0 rounded-2xl border border-slate-100 bg-[#fdfcff] p-4 transition-colors hover:border-violet-200 sm:p-5">
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0"><p className="break-words text-sm font-black text-slate-950 sm:text-base">{item.recipientName}</p><p className="mt-1 break-words text-xs font-semibold text-slate-600">{item.productName}</p></div>
                  <span className={item.active ? "rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[11px] font-black text-emerald-700" : "rounded-full border border-rose-100 bg-rose-50 px-3 py-1.5 text-[11px] font-black text-rose-700"}>{item.active ? "فعال" : "لغوشده"}</span>
                </div>
                <div dir="ltr" className="mt-4 break-all rounded-xl bg-white px-3 py-3 text-left text-[11px] font-semibold text-violet-700 ring-1 ring-violet-100">{inviteUrl(item.token)}</div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => void copy(inviteUrl(item.token))} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-violet-700 px-3 text-xs font-black text-white hover:bg-violet-800"><Copy className="h-4 w-4" />کپی لینک</button>
                  {item.active ? <a href={inviteUrl(item.token)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-violet-100 bg-white px-3 text-xs font-black text-violet-700 hover:bg-violet-50"><ExternalLink className="h-4 w-4" />نمایش</a> : null}
                  {item.active ? <button type="button" onClick={() => shareTelegram(item)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-sky-100 bg-sky-50 px-3 text-xs font-black text-sky-700 hover:bg-sky-100"><Send className="h-4 w-4" />ارسال در تلگرام</button> : null}
                  {canWrite ? <button type="button" onClick={() => setDeleteTarget(item)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-rose-100 bg-rose-50 px-3 text-xs font-black text-rose-700 hover:bg-rose-100"><Trash2 className="h-4 w-4" />حذف دائمی</button> : null}
                  {canWrite ? <button type="button" onClick={() => startEdit(item)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-black text-slate-600 hover:bg-slate-50"><Pencil className="h-4 w-4" />ویرایش</button> : null}
                  {canWrite ? <button type="button" disabled={working} onClick={() => void changeActive(item)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-black text-slate-600 hover:bg-slate-50 disabled:opacity-50">{item.active ? <X className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}{item.active ? "لغو لینک" : "فعال‌سازی"}</button> : null}
                </div>
              </article>
            ))}
          </div>
        )}
        {nextCursor ? <button type="button" disabled={loadingMore} onClick={() => void load(nextCursor)} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-violet-100 bg-violet-50 text-sm font-black text-violet-700 transition hover:bg-violet-100 disabled:opacity-50">{loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUpLeft className="h-4 w-4" />}نمایش دعوت‌نامه‌های بیشتر</button> : null}
        <p className="mt-5 flex items-start gap-2 text-[11px] leading-6 text-slate-400"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />دعوت‌نامه‌های شخصی مستقل از کدهای معرفی و پاداش رفرال رواج هستند.</p>
      </section>
      {deleteTarget ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/40 px-4 py-6 backdrop-blur-[3px]" role="alertdialog" aria-modal="true" aria-labelledby="personal-delete-title">
          <div className="w-full max-w-[440px] rounded-[1.6rem] bg-white p-5 shadow-2xl sm:p-7">
            <h2 id="personal-delete-title" className="text-lg font-black text-rose-700">حذف دائمی دعوت‌نامه</h2>
            <p className="mt-3 break-words text-sm leading-8 text-slate-600">
              دعوت‌نامه «{deleteTarget.recipientName}» برای محصول «{deleteTarget.productName}» از جدول اصلی دیتابیس حذف می‌شود و لینک آن دیگر کار نخواهد کرد. این عملیات قابل بازگشت نیست. فقط لاگ ممیزی امنیتی حفظ می‌شود.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" disabled={working} onClick={() => void deleteInvitation()} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-black text-white hover:bg-rose-700 disabled:opacity-50">
                {working ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}حذف غیرقابل بازگشت
              </button>
              <button type="button" disabled={working} onClick={() => setDeleteTarget(null)} className="min-h-11 rounded-xl border border-slate-200 px-5 text-sm font-black text-slate-700 hover:bg-slate-50">انصراف</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
