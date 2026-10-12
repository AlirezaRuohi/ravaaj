"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { BellRing, ChevronLeft, CircleOff, Headset, MessagesSquare, SearchCheck, Sparkles, Settings2, RefreshCw, Gift, Send } from "lucide-react";

type Account = { earlyPrivateMessages: boolean; partnerOffers: boolean; productSelectionRequestsPerMonth: number; personalNotifications: boolean; adFree: boolean; prioritySupport: boolean };
type Preferences = { categories: string[]; budgetMin: number | null; budgetMax: number | null; notificationsOptIn: boolean };
type Selection = { id: string; status: string; brief: string; staffReply: string | null; windowEnd: string; createdAt: string };
type Overview = { ok: boolean; featureEnabled: boolean; account: Account; preferences: Preferences | null;
  selectionRequests: Selection[]; quotaGrant?: { planKey: string; currentPeriodEnd: string } | null };
type Offer = { id: string; productId: string; title: string; terms: string; remaining: number; claimed: boolean; endsAt: string };
type Match = { id: string; slug: string; title: string; priceAmount: number | null; category: string | null };
type Thread = { id: string; productId: string; status: string; updatedAt: string; messages: { body: string; side: string }[] };
type ThreadDetail = { id: string; status: string; messages: { id: string; body: string; side: string; createdAt: string }[] };
const request = async <T,>(url: string, input?: Record<string, unknown>): Promise<T> => {
  const response = await fetch(url, input ? { method: "POST", credentials: "same-origin",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) } : { credentials: "same-origin", cache: "no-store" });
  const result = await response.json();
  if (!response.ok || !result.ok) throw Error(result.message || "این عملیات در حال حاضر در دسترس نیست.");
  return result as T;
};
const statusNames: Record<string, string> = { pending: "در انتظار بررسی", in_review: "در حال بررسی", answered: "پاسخ داده شد", closed: "بسته شده" };
function Head({ icon: Icon, title, subtitle }: { icon: typeof Sparkles; title: string; subtitle: string }) {
  return <div className="flex gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Icon size={21} /></span>
    <div><h2 className="text-base font-black text-slate-900">{title}</h2><p className="mt-1 text-xs font-semibold leading-7 text-slate-500">{subtitle}</p></div></div>;
}
const inputClass = "min-h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100";
const buttonClass = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-xs font-black text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-40";
const cardClass = "rounded-[24px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6";

export default function PlusV2DiscoverClient() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [brief, setBrief] = useState("");
  const [category, setCategory] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [categories, setCategories] = useState("");
  const [budgetMinPref, setBudgetMinPref] = useState("");
  const [budgetMaxPref, setBudgetMaxPref] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedThread, setSelectedThread] = useState<ThreadDetail | null>(null);
  const [workspaceId, setWorkspaceId] = useState("");
  const [makerSlug, setMakerSlug] = useState("");
  const [preLaunch, setPreLaunch] = useState(false);
  const [postLaunch, setPostLaunch] = useState(false);
  const [reply, setReply] = useState("");
  const [offerTitle, setOfferTitle] = useState("");
  const [offerTerms, setOfferTerms] = useState("");
  const [offerCapacity, setOfferCapacity] = useState("25");
  const [offerCode, setOfferCode] = useState("");
  const [offerUrl, setOfferUrl] = useState("");
  const [offerStart, setOfferStart] = useState("");
  const [offerEnd, setOfferEnd] = useState("");
  const [redemption, setRedemption] = useState<{ code: string | null; url: string | null; terms: string } | null>(null);
  const load = useCallback(async () => {
    try {
      const state = await request<Overview>("/api/me/revenue/plus-v2/discover");
      setOverview(state);
      setCategories(Array.isArray(state.preferences?.categories) ? state.preferences.categories.join("، ") : "");
      setBudgetMinPref(state.preferences?.budgetMin?.toString() ?? "");
      setBudgetMaxPref(state.preferences?.budgetMax?.toString() ?? "");
      setOptIn(Boolean(state.preferences?.notificationsOptIn));
      if (state.featureEnabled) {
        const queries = await Promise.allSettled([
          request<{ offers: Offer[] }>("/api/me/revenue/plus-v2/discover?action=offers"),
          request<{ matches: Match[] }>("/api/me/revenue/plus-v2/discover?action=matches"),
          request<{ threads: Thread[] }>("/api/me/revenue/plus-v2/discover?action=threads"),
        ]);
        if (queries[0].status === "fulfilled") setOffers(queries[0].value.offers);
        if (queries[1].status === "fulfilled") setMatches(queries[1].value.matches);
        if (queries[2].status === "fulfilled") setThreads(queries[2].value.threads);
      }
      setNotice("");
    } catch (error) { setNotice(error instanceof Error ? error.message : "اطلاعات دریافت نشد."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => scheduleEffectTask(() => load()), [load]);

  async function submit(action: Record<string, unknown>, success: string, reload = true) {
    if (busy) return;
    setBusy(true); setNotice("");
    try {
      await request("/api/me/revenue/plus-v2/discover", action);
      setNotice(success);
      if (reload) await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "درخواست ثبت نشد."); }
    finally { setBusy(false); }
  }
  const enabled = overview?.featureEnabled === true;
  const account = overview?.account;
  const allowSelection = enabled && (account?.productSelectionRequestsPerMonth ?? 0) > 0;
  const allowPref = enabled && Boolean(account?.personalNotifications);
  const allowOffers = enabled && Boolean(account?.partnerOffers);
  const perks = [
    { icon: MessagesSquare, label: "گفت‌وگوی پیش از لانچ", on: account?.earlyPrivateMessages },
    { icon: Gift, label: "پیشنهاد همکاران", on: account?.partnerOffers },
    { icon: SearchCheck, label: "راهنمای انتخاب", on: allowSelection },
    { icon: BellRing, label: "اعلان شخصی", on: account?.personalNotifications },
    { icon: CircleOff, label: "حذف تبلیغات", on: account?.adFree },
    { icon: Headset, label: "پشتیبانی اولویت‌دار", on: account?.prioritySupport },
  ];
  const sectionDisabled = !enabled;
  return <main dir="rtl" className="mx-auto w-full max-w-6xl space-y-5 px-3 pb-16 pt-5 sm:px-6">
    <section className="rounded-[28px] border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-white p-6 sm:p-9">
      <p className="text-xs font-black text-violet-700">رواج پلاس / فاز کشف</p>
      <h1 className="mt-2 text-2xl font-black text-slate-950 sm:text-3xl">امکانات کشف و ارتباط</h1>
      <p className="mt-3 max-w-3xl text-sm font-semibold leading-8 text-slate-600">پیشنهادهای واقعی، ارتباط مستقیم با سازنده، راهنمای انتخاب و اعلان محصولات مناسب علاقه تو؛ همه با مدیریت و تنظیمات شخصی.</p>
      <Link href="/me/revenue/plus-v2" className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-black text-violet-700 shadow-sm"><ChevronLeft size={17} /> وضعیت اشتراک و سهمیه‌ها</Link>
    </section>
    {loading ? <p role="status" className="text-sm font-bold text-slate-600">در حال بررسی امکانات حساب...</p> : null}
    {notice ? <p role="status" className="rounded-xl border border-violet-100 bg-violet-50 p-4 text-xs font-bold leading-7 text-violet-900">{notice}</p> : null}
    {!enabled && !loading ? <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold leading-7 text-amber-900">این فاز فعلاً در پیش‌نمایش است. تا انجام مهاجرت دیتابیس و بررسی نهایی، امکانات فعال و قابل خرید نیستند.</p> : null}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {perks.map(({ icon: Icon, label, on }) => <div key={label} className="rounded-2xl border border-violet-100 bg-white p-4">
        <Icon size={22} className="text-violet-600" /><p className="mt-3 text-xs font-black text-slate-800">{label}</p>
        <p className={"mt-1 text-[11px] font-bold " + (on ? "text-emerald-700" : "text-slate-400")}>{on ? "فعال در حساب تو" : "غیرفعال"}</p>
      </div>)}
    </div>
    <section className={cardClass}>
      <Head icon={SearchCheck} title="یک درخواست راهنمای انتخاب محصول در ماه" subtitle="تیم رواج درخواست را بررسی می‌کند؛ نتیجه یک پیشنهاد کارشناسی است، نه تضمین خرید یا تناسب قطعی." />
      <form className="mt-5 grid gap-3" onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void submit({ action: "selection", brief, category, budgetMax: budgetMax ? Number(budgetMax) : null },
          "درخواست انتخاب محصول ثبت شد.");
      }}>
        <label className="text-xs font-bold text-slate-700">نیاز و معیارهای تو
          <textarea required disabled={!allowSelection || busy} maxLength={1600} rows={4} value={brief}
            onChange={(event) => setBrief(event.target.value)}
            placeholder="چه کاری قرار است انجام دهی و چه چیزهایی برایت مهم‌اند؟"
            className={inputClass + " mt-2 min-h-28 p-3"} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold text-slate-700">حوزه محصول (اختیاری)
            <input disabled={!allowSelection || busy} maxLength={70} value={category} onChange={(event) => setCategory(event.target.value)} className={inputClass + " mt-2"} /></label>
          <label className="text-xs font-bold text-slate-700">حداکثر بودجه به تومان (اختیاری)
            <input disabled={!allowSelection || busy} type="number" min={0} value={budgetMax} onChange={(event) => setBudgetMax(event.target.value)} className={inputClass + " mt-2"} /></label>
        </div>
        <div className="flex flex-wrap items-center gap-3"><button disabled={!allowSelection || busy || !brief.trim()} type="submit" className={buttonClass}><Send size={16} /> ثبت درخواست</button>
          {!allowSelection && <Link href="/rawag-plus-preview" className="text-xs font-black text-violet-700">مقایسه پلن‌ها</Link>}</div>
      </form>
      {overview?.selectionRequests.length ? <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
        <h3 className="text-xs font-black text-slate-800">درخواست‌های قبلی</h3>
        {overview.selectionRequests.map((item) => <div key={item.id} className="rounded-xl bg-slate-50 p-3 text-xs leading-7 text-slate-600">
          <span className="font-black text-violet-700">{statusNames[item.status] ?? item.status}</span>
          <p>{item.brief}</p>{item.staffReply ? <p className="mt-1 border-r-2 border-violet-300 pr-3 text-slate-900"><strong>پاسخ رواج:</strong> {item.staffReply}</p> : null}
        </div>)}
      </div> : null}
    </section>
    <section className={cardClass}>
      <Head icon={BellRing} title="علاقه‌مندی‌ها و اعلان‌های متناسب" subtitle="اعلان تنها در صورت رضایت تو و داشتن اشتراک معتبر فعال می‌شود. بودجه به تومان است؛ پیشنهادهای فاقد قیمت دقیق، در جست‌وجوی بودجه‌دار نمایش داده نمی‌شوند." />
      <form className="mt-5 space-y-3" onSubmit={(event) => {
        event.preventDefault();
        void submit({ action: "preferences", categories: categories.split(/[,،]/).map((c) => c.trim()).filter(Boolean),
          budgetMin: budgetMinPref ? Number(budgetMinPref) : null, budgetMax: budgetMaxPref ? Number(budgetMaxPref) : null,
          notificationsOptIn: optIn }, "تنظیمات علاقه‌مندی ذخیره شد.");
      }}>
        <label className="block text-xs font-bold text-slate-700">دسته‌های مورد علاقه (حداکثر ۸ دسته، جداشده با ویرگول)
          <input disabled={sectionDisabled || busy} value={categories} onChange={(event) => setCategories(event.target.value)} className={inputClass + " mt-2"} placeholder="مثلاً ابزارهای هوش مصنوعی، طراحی" /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold text-slate-700">حداقل بودجه
            <input disabled={sectionDisabled || busy} type="number" min={0} value={budgetMinPref} onChange={(event) => setBudgetMinPref(event.target.value)} className={inputClass + " mt-2"} /></label>
          <label className="text-xs font-bold text-slate-700">حداکثر بودجه
            <input disabled={sectionDisabled || busy} type="number" min={0} value={budgetMaxPref} onChange={(event) => setBudgetMaxPref(event.target.value)} className={inputClass + " mt-2"} /></label>
        </div>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-violet-50 p-3 text-xs font-black text-slate-800">
          <input type="checkbox" checked={optIn} disabled={!allowPref || busy} onChange={(event) => setOptIn(event.target.checked)} className="size-4 accent-violet-700" />
          اعلان درون‌برنامه‌ای درباره محصولات مطابق انتخاب من فعال باشد
        </label>
        <button type="submit" disabled={!enabled || busy} className={buttonClass}><Settings2 size={16} /> ذخیره تنظیمات</button>
      </form>
      {matches.length ? <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
        <h3 className="text-xs font-black text-slate-800">محصول‌های مطابق علاقه تو</h3>
        {matches.map((item) => <Link key={item.id} href={`/products/${encodeURIComponent(item.slug)}`}
          className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 text-xs font-bold text-violet-800 hover:bg-violet-50">
          <span>{item.title}</span><ChevronLeft size={16} /></Link>)}
      </div> : null}
    </section>
    <section className={cardClass}>
      <Head icon={Gift} title="پیشنهادهای تأییدشده همکاران" subtitle="تنها پیشنهادهای دارای شرایط استفاده، ظرفیت و تاریخ معتبر دیده می‌شوند. دریافت کد یا لینک به معنی خرید قطعی نیست." />
      {!allowOffers ? <p className="mt-4 text-xs font-bold text-slate-500">این بخش با اشتراک کشف یا اوج فعال می‌شود.</p> :
        offers.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">
          {offers.map((offer) => <article key={offer.id} className="rounded-xl border border-violet-100 p-4">
            <h3 className="text-sm font-black text-slate-900">{offer.title}</h3>
            <p className="mt-2 whitespace-pre-wrap text-xs font-semibold leading-7 text-slate-600">{offer.terms}</p>
            <p className="mt-2 text-xs font-black text-violet-700">ظرفیت باقی‌مانده: {offer.remaining.toLocaleString("fa-IR")}</p>
            <button type="button" disabled={busy} className={buttonClass + " mt-3"} onClick={() => {
              setBusy(true); setRedemption(null); setNotice("");
              void request<{ result: { redemptionCode: string | null; redemptionUrl: string | null; terms: string } }>(
                "/api/me/revenue/plus-v2/discover", { action: "redeem", offerId: offer.id })
                .then((result) => { setRedemption({ code: result.result.redemptionCode, url: result.result.redemptionUrl, terms: result.result.terms }); setNotice("پیشنهاد برای حساب تو رزرو شد."); })
                .catch((e: unknown) => setNotice(e instanceof Error ? e.message : "رزرو ناموفق بود."))
                .finally(() => { setBusy(false); void load(); });
            }}>{offer.claimed ? "مشاهده دوباره کد" : "دریافت پیشنهاد"}</button>
          </article>)}
        </div> : <p className="mt-4 text-xs font-bold text-slate-500">در حال حاضر پیشنهاد تأییدشده دارای ظرفیت وجود ندارد.</p>}
      {redemption ? <div role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold leading-7 text-emerald-900">
        {redemption.code && <p>کد استفاده: <span dir="ltr" className="select-all font-black">{redemption.code}</span></p>}
        {redemption.url && <a href={redemption.url} target="_blank" rel="noopener noreferrer" className="underline">بازکردن لینک استفاده از پیشنهاد</a>}
        <p>{redemption.terms}</p>
      </div> : null}
    </section>
    <section className={cardClass}>
      <Head icon={MessagesSquare} title="پیام‌های خصوصی و پاسخ‌های سازنده" subtitle="فقط خودت و اعضای مجاز تیم سازنده به گفت‌وگوی مربوط دسترسی دارند." />
      <div className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="space-y-2">
          {threads.map((thread) => <button key={thread.id} type="button"
            className="block min-h-12 w-full cursor-pointer rounded-xl border border-violet-100 bg-white p-3 text-right text-xs font-bold text-slate-700 hover:bg-violet-50"
            onClick={() => { void request<{ thread: ThreadDetail }>(`/api/me/revenue/plus-v2/discover?action=thread&threadId=${encodeURIComponent(thread.id)}`)
              .then((r) => setSelectedThread(r.thread)).catch((e: unknown) => setNotice(e instanceof Error ? e.message : "خطای دریافت گفت‌وگو")); }}>
            <span className="block text-violet-700">محصول {thread.productId.slice(0,14)}</span>
            <span className="mt-1 block line-clamp-1">{thread.messages[0]?.body ?? "بدون پیام"}</span>
          </button>)}
          {!threads.length && <p className="text-xs font-bold leading-7 text-slate-500">هنوز گفت‌وگویی نداری. از صفحه محصول موردنظر شروع کن.</p>}
        </div>
        {selectedThread && <div className="rounded-xl bg-slate-50 p-4">
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {selectedThread.messages.map((item) => <div key={item.id} className={"max-w-[90%] rounded-xl p-3 text-xs font-semibold leading-7 " + (item.side === "maker" ? "mr-auto bg-violet-100" : "ml-auto bg-white")}>
              <span className="block text-[10px] font-black text-violet-700">{item.side === "maker" ? "سازنده" : "کاربر"}</span>{item.body}
            </div>)}
          </div>
          {workspaceId ? <div className="mt-4 space-y-2">
            <textarea rows={2} maxLength={2000} value={reply} onChange={(event) => setReply(event.target.value)}
              className={inputClass + " p-3"} placeholder="پاسخ سازنده" />
            <button type="button" disabled={busy || !reply.trim()} className={buttonClass}
              onClick={() => void submit({ action: "reply", threadId: selectedThread.id, message: reply },
                "پاسخ ارسال شد.", false)}><Send size={15} /> ارسال پاسخ سازنده</button>
          </div> : null}
        </div>}
      </div>
    </section>
    <section className={cardClass}>
      <Head icon={Settings2} title="ابزار سازندگان: تنظیم گفت‌وگو و پیشنهاد همکاری" subtitle="فعال‌سازی گفت‌وگو کاملاً اختیاری است. پیشنهادهای همکاران پس از تأیید مدیریت رواج برای اعضای کشف قابل استفاده می‌شوند." />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-bold text-slate-700">اسلاگ محصول خودت
          <input value={makerSlug} disabled={sectionDisabled} onChange={(event) => setMakerSlug(event.target.value)} className={inputClass + " mt-2"} placeholder="product-slug" /></label>
        <label className="text-xs font-bold text-slate-700">شناسه فضای کاری (برای صندوق سازنده)
          <input value={workspaceId} disabled={sectionDisabled} onChange={(event) => setWorkspaceId(event.target.value)} className={inputClass + " mt-2"} placeholder="workspaceId" /></label>
      </div>
      <div className="mt-4 flex flex-wrap gap-5">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={preLaunch} onChange={(e) => setPreLaunch(e.target.checked)} disabled={sectionDisabled} className="size-4 accent-violet-700" /> گفت‌وگوی پیش از لانچ</label>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={postLaunch} onChange={(e) => setPostLaunch(e.target.checked)} disabled={sectionDisabled} className="size-4 accent-violet-700" /> گفت‌وگوی رایگان بعد از لانچ</label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={!enabled || busy || !makerSlug.trim()} className={buttonClass} onClick={() =>
          void submit({ action: "chat-setting", slug: makerSlug, preLaunchEnabled: preLaunch, postLaunchEnabled: postLaunch }, "تنظیمات گفت‌وگوی محصول ذخیره شد.")}>ذخیره تنظیمات گفت‌وگو</button>
        <button type="button" disabled={!enabled || busy || !workspaceId.trim()} className="min-h-11 cursor-pointer rounded-xl border border-violet-200 px-4 text-xs font-black text-violet-700 disabled:opacity-40" onClick={() => {
          void request<{ threads: Thread[] }>(`/api/me/revenue/plus-v2/discover?action=threads&workspaceId=${encodeURIComponent(workspaceId)}`)
            .then((r) => { setThreads(r.threads); setNotice("صندوق گفت‌وگوهای فضای کاری بارگذاری شد."); })
            .catch((error: unknown) => setNotice(error instanceof Error ? error.message : "صندوق در دسترس نیست."));
        }}>صندوق پیام سازنده</button>
      </div>
      <div className="mt-6 border-t border-slate-100 pt-5">
        <h3 className="text-sm font-black text-slate-900">ثبت پیشنهاد برای بررسی رواج</h3>
        <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => {
          event.preventDefault();
          void submit({ action: "create-offer", slug: makerSlug, title: offerTitle, terms: offerTerms,
            capacity: Number(offerCapacity), redemptionCode: offerCode, redemptionUrl: offerUrl,
            startsAt: offerStart ? new Date(offerStart).toISOString() : null,
            endsAt: offerEnd ? new Date(offerEnd).toISOString() : null }, "پیشنهاد ثبت شد و منتظر بررسی مدیریت است.");
        }}>
          <label className="text-xs font-bold text-slate-700">عنوان پیشنهاد
            <input required maxLength={120} disabled={sectionDisabled} value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} className={inputClass + " mt-2"} /></label>
          <label className="text-xs font-bold text-slate-700">ظرفیت نفرات
            <input type="number" min={1} max={5000} disabled={sectionDisabled} value={offerCapacity} onChange={(e) => setOfferCapacity(e.target.value)} className={inputClass + " mt-2"} /></label>
          <label className="text-xs font-bold text-slate-700">شروع اعتبار
            <input type="datetime-local" required disabled={sectionDisabled} value={offerStart} onChange={(e) => setOfferStart(e.target.value)} className={inputClass + " mt-2"} /></label>
          <label className="text-xs font-bold text-slate-700">پایان اعتبار
            <input type="datetime-local" required disabled={sectionDisabled} value={offerEnd} onChange={(e) => setOfferEnd(e.target.value)} className={inputClass + " mt-2"} /></label>
          <label className="text-xs font-bold text-slate-700">کد استفاده (اختیاری با لینک)
            <input maxLength={120} disabled={sectionDisabled} value={offerCode} onChange={(e) => setOfferCode(e.target.value)} className={inputClass + " mt-2"} /></label>
          <label className="text-xs font-bold text-slate-700">لینک HTTPS استفاده (اختیاری با کد)
            <input type="url" disabled={sectionDisabled} value={offerUrl} onChange={(e) => setOfferUrl(e.target.value)} className={inputClass + " mt-2"} placeholder="https://" /></label>
          <label className="text-xs font-bold text-slate-700 sm:col-span-2">شرایط و محدودیت‌های پیشنهاد
            <textarea required rows={3} maxLength={2000} disabled={sectionDisabled} value={offerTerms} onChange={(e) => setOfferTerms(e.target.value)} className={inputClass + " mt-2 p-3"} /></label>
          <button type="submit" disabled={!enabled || busy || !makerSlug.trim()} className={buttonClass + " sm:w-fit"}><Gift size={16} /> ارسال برای تأیید</button>
        </form>
      </div>
    </section>
    <div className="flex flex-wrap gap-2">
      <Link className="text-xs font-black text-violet-700" href="/me?view=support">پشتیبانی رواج</Link>
      <button type="button" className="inline-flex min-h-10 cursor-pointer items-center gap-2 px-2 text-xs font-black text-violet-700" onClick={() => { setLoading(true); void load(); }}><RefreshCw size={15} /> به‌روزرسانی</button>
    </div>
  </main>;
}
