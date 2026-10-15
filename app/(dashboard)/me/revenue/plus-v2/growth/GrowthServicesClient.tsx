"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { CalendarClock, Megaphone, FileText, Users, BriefcaseBusiness, RefreshCw, ChevronLeft } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type Kind = "boost" | "linkedin" | "article" | "followers" | "consultation";
type Limits = {
  sevenDayBoostsPerMonth: number; linkedinPostsPerMonth: number; articlesPerPeriod: number;
  articleMinConsecutiveMonths: number; followerCampaignsPerMonth: number;
  followerRecipientsPerMonth: number; consultationMinutesPerMonth: number;
};
type Item = { id: string; kind: Kind; status: string; brief: string; productId: string | null;
  requestedRecipients: number; deliveredRecipients: number; reservedUnits: number;
  scheduledStart: string | null; scheduledEnd: string | null; quotaStart: string; quotaEnd: string;
  proofUrl: string | null; adminNote: string | null; createdAt: string };
type Overview = { ok: boolean; enabled: boolean; plan: string; limits?: Limits;
  products?: { id: string; title: string; slug: string }[]; requests: Item[]; message?: string };
type WorkspaceOption = { id: string; displayName: string };

const CATALOG: Array<{ kind: Kind; name: string; detail: string; icon: typeof Megaphone }> = [
  { kind: "boost", name: "بوست هفت‌روزه", detail: "درخواست معرفی برجسته یک محصول منتشرشده؛ زمان شروع پس از بررسی ظرفیت مشخص می‌شود.", icon: Megaphone },
  { kind: "linkedin", name: "معرفی در لینکدین", detail: "سفارش محتوای معرفی، مشروط به بررسی و انتشار توسط تیم رواج.", icon: BriefcaseBusiness },
  { kind: "article", name: "مقاله معرفی", detail: "یک مقاله در هر خرید اشتراک؛ انتشار پس از بررسی و تأیید محتوا.", icon: FileText },
  { kind: "followers", name: "کمپین دنبال‌کنندگان", detail: "ارسال درون‌برنامه‌ای فقط به دنبال‌کنندگان رضایت‌داده؛ تماس یا شماره مخاطبان در دسترس سازنده قرار نمی‌گیرد.", icon: Users },
  { kind: "consultation", name: "جلسه مشاوره", detail: "جلسه ۲۰ دقیقه‌ای رشد یا ۴۵ دقیقه‌ای اوج بر اساس زمان‌های تأییدشده.", icon: CalendarClock },
];
const statuses: Record<string, string> = {
  pending: "در انتظار بررسی", approved: "تأییدشده", scheduled: "زمان‌بندی‌شده",
  fulfilled: "انجام‌شده", rejected: "رد شده", canceled: "لغوشده",
};
const card = "rounded-[24px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6";
const field = "mt-2 min-h-11 w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100";
const button = "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-40";
const formatDate = (date: string) => new Date(date).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" });

export default function GrowthServicesClient({ workspaces, initialWorkspaceId }: { workspaces: WorkspaceOption[]; initialWorkspaceId: string }) {
  const [workspaceId, setWorkspaceId] = useState(initialWorkspaceId);
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [kind, setKind] = useState<Kind>("boost");
  const [brief, setBrief] = useState("");
  const [productId, setProductId] = useState("");
  const [recipients, setRecipients] = useState("50");
  const [confirmConsent, setConfirmConsent] = useState(false);
  const [key, setKey] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/me/revenue/plus-v2/growth?workspaceId=${encodeURIComponent(workspaceId)}`,
        { credentials: "same-origin", cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw Error(json.message || "امکان دریافت اطلاعات وجود ندارد.");
      setData(json);
    } catch (error) { setFeedback(error instanceof Error ? error.message : "خطای دریافت اطلاعات."); setData(null); }
    finally { setLoading(false); }
  }, [workspaceId]);
  useEffect(() => scheduleEffectTask(() => load()), [load]);
  async function write(body: Record<string, unknown>) {
    if (busy) return;
    setBusy(true); setFeedback("");
    try {
      const response = await fetch("/api/me/revenue/plus-v2/growth", { method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId, ...body }) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw Error(result.message || "درخواست ثبت نشد.");
      setFeedback(body.action === "cancel" ? "درخواست لغو شد." : result.result?.duplicate
        ? "این درخواست قبلاً ثبت شده و دوباره از سهمیه کم نشد." : "درخواست ثبت شد و در انتظار بررسی رواج است.");
      if (body.action === "reserve") {
        setKey("");
        setBrief(""); setConfirmConsent(false);
      }
      await load();
    } catch (error) { setFeedback(error instanceof Error ? error.message : "عملیات انجام نشد."); }
    finally { setBusy(false); }
  }
  const limits = data?.limits;
  const names = CATALOG.find(x => x.kind === kind);
  const options = data?.products ?? [];
  const limit = kind === "boost" ? limits?.sevenDayBoostsPerMonth : kind === "linkedin" ? limits?.linkedinPostsPerMonth
    : kind === "article" ? limits?.articlesPerPeriod : kind === "followers" ? limits?.followerCampaignsPerMonth
    : limits?.consultationMinutesPerMonth ? 1 : 0;
  const used = (data?.requests ?? []).filter(x => x.kind === kind &&
    ["pending", "approved", "scheduled", "fulfilled"].includes(x.status)
    && x.quotaEnd && new Date(x.quotaEnd) > new Date()).length;
  const eligible = data?.enabled && (data.plan === "growth" || data.plan === "peak");
  const productRequired = kind === "boost" || kind === "followers";
  return <main dir="rtl" className="mx-auto w-full max-w-6xl space-y-5 px-3 pb-16 pt-6 sm:px-6">
    <section className="rounded-[26px] border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-white p-6 sm:p-9">
      <p className="text-xs font-black text-violet-700">رواج پلاس / رشد و خدمات اختصاصی</p>
      <h1 className="mt-2 text-2xl font-black text-slate-950 sm:text-3xl">درخواست خدمات رشد</h1>
      <p className="mt-3 max-w-3xl text-sm font-semibold leading-8 text-slate-600">
        سهمیه‌ها برای یک فضای کاری هستند. هر خدمت ابتدا رزرو و بعد از بررسی ظرفیت توسط تیم رواج اجرا می‌شود؛ بازدید، فروش یا رتبه گوگل تضمین نیست.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href="/me/revenue/plus-v2" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-xs font-black text-violet-700"><ChevronLeft size={16}/> سهمیه‌های حساب</Link>
        <button type="button" onClick={() => void load()} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-700"><RefreshCw size={16}/> به‌روزرسانی</button>
      </div>
    </section>
    {workspaces.length > 1 && <label className="block text-xs font-bold text-slate-700">فضای کاری
      <select className={field} value={workspaceId} onChange={e => { setWorkspaceId(e.target.value); setData(null); setKey(""); }}>
        {workspaces.map(x => <option key={x.id} value={x.id}>{x.displayName}</option>)}
      </select>
    </label>}
    {loading && <p role="status" className="text-xs font-bold text-slate-500">در حال بررسی پلن و سهمیه‌ها...</p>}
    {feedback && <p role="status" className="rounded-xl border border-violet-100 bg-violet-50 p-3 text-xs font-bold leading-7 text-violet-800">{feedback}</p>}
    {!data?.enabled && !loading && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold leading-7 text-amber-900">این فاز فعلاً خاموش است؛ رزرو واقعی تا تأیید مهاجرت و ظرفیت فعال نخواهد شد.</p>}
    <section className={card}>
      <h2 className="text-base font-black text-slate-900">انتخاب خدمت</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CATALOG.map(({ kind: option, name, detail, icon: Icon }) => <button key={option} type="button"
          aria-pressed={kind === option} onClick={() => { setKind(option); setKey(""); }} className={`min-h-32 cursor-pointer rounded-2xl border p-4 text-right transition focus-visible:outline-2 focus-visible:outline-violet-500 ${kind === option ? "border-violet-500 bg-violet-50" : "border-slate-100 bg-white hover:border-violet-200"}`}>
          <Icon size={20} className="text-violet-700" /><span className="mt-2 block text-sm font-black text-slate-900">{name}</span>
          <span className="mt-2 block text-xs font-semibold leading-6 text-slate-500">{detail}</span>
        </button>)}
      </div>
      {limits && <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs font-bold text-slate-700">
        سهمیه این خدمت: {Number(limit ?? 0).toLocaleString("fa-IR")} {kind === "consultation" ? "جلسه" : "درخواست"} {kind === "followers" ? "در هر ماه" : "در هر خرید اشتراک"}
        {kind === "followers" ? `، با حداکثر ${limits.followerRecipientsPerMonth.toLocaleString("fa-IR")} ارسال در ماه` : ""}
        {kind === "consultation" ? `، هر جلسه ${limits.consultationMinutesPerMonth.toLocaleString("fa-IR")} دقیقه` : ""}
        {kind !== "article" && ` | درخواست‌های رزروشده: ${used.toLocaleString("fa-IR")}`}
      </p>}
    </section>
    <section className={card}>
      <h2 className="text-base font-black text-slate-900">ثبت درخواست {names?.name}</h2>
      <form className="mt-4 space-y-4" onSubmit={(e: FormEvent) => {
        e.preventDefault();
        const submissionKey = key || crypto.randomUUID();
        setKey(submissionKey);
        void write({ action: "reserve", kind, idempotencyKey: submissionKey, brief,
          productId: productRequired ? productId : undefined,
          requestedRecipients: kind === "followers" ? Number(recipients) : undefined,
          consentConfirmed: kind === "followers" ? confirmConsent : undefined });
      }}>
        {productRequired && <label className="block text-xs font-black text-slate-700">محصول منتشرشده
          <select className={field} required value={productId} onChange={e => setProductId(e.target.value)} disabled={!eligible || busy}>
            <option value="">محصول موردنظر را انتخاب کن</option>
            {options.map(x => <option value={x.id} key={x.id}>{x.title}</option>)}
          </select>
        </label>}
        <label className="block text-xs font-black text-slate-700">توضیحات و هدف درخواست
          <textarea className={field + " min-h-28"} required maxLength={1500} rows={4} value={brief}
            onChange={e => setBrief(e.target.value)} disabled={!eligible || busy}
            placeholder="نام محصول، پیام اصلی، مخاطب هدف و توضیحات ضروری را وارد کن." />
        </label>
        {kind === "followers" && <>
          <label className="block text-xs font-black text-slate-700">حداکثر تعداد گیرندگان رضایت‌داده
            <input type="number" min={1} max={Math.min(2000, limits?.followerRecipientsPerMonth ?? 2000)}
              className={field} value={recipients} onChange={e => setRecipients(e.target.value)} disabled={!eligible || busy} />
          </label>
          <label className="flex cursor-pointer items-start gap-3 text-xs font-bold leading-7 text-slate-700">
            <input type="checkbox" checked={confirmConsent} onChange={e => setConfirmConsent(e.target.checked)} className="mt-1 size-4 accent-violet-700" />
            می‌پذیرم که پیام فقط به دنبال‌کنندگانی ارسال شود که جداگانه رضایت داده‌اند؛ هیچ اطلاعات تماس یا فهرست خصوصی دریافت نمی‌کنم.
          </label>
        </>}
        <button type="submit" className={button} disabled={!eligible || busy || !brief.trim() || (productRequired && !productId) || (kind === "followers" && !confirmConsent)}>
          {busy ? "در حال ثبت..." : "ثبت درخواست و رزرو سهمیه"}
        </button>
      </form>
    </section>
    <section className={card}>
      <h2 className="text-base font-black text-slate-900">درخواست‌ها و رسید انجام خدمات</h2>
      <div className="mt-4 space-y-3">
        {(data?.requests ?? []).map(row => <article key={row.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-sm font-black text-slate-900">{CATALOG.find(x => x.kind === row.kind)?.name}</h3>
            <span className="rounded-lg bg-white px-2 py-1 text-xs font-black text-violet-700">{statuses[row.status] ?? row.status}</span></div>
          <p className="mt-2 whitespace-pre-wrap text-xs font-semibold leading-7 text-slate-700">{row.brief}</p>
          {row.kind === "followers" && <p className="mt-2 text-xs font-bold text-slate-600">ارسال موفق: {row.deliveredRecipients.toLocaleString("fa-IR")} از {row.requestedRecipients.toLocaleString("fa-IR")} سقف انتخابی</p>}
          {row.scheduledStart && <p className="mt-2 text-xs font-bold text-slate-600">شروع: {formatDate(row.scheduledStart)} | پایان: {row.scheduledEnd ? formatDate(row.scheduledEnd) : "—"}</p>}
          {row.adminNote && <p className="mt-2 rounded-lg bg-white p-3 text-xs leading-7 text-slate-700">پاسخ تیم رواج: {row.adminNote}</p>}
          {row.proofUrl && <a href={row.proofUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs font-black text-violet-700 underline">مشاهده رسید انتشار</a>}
          {row.status === "pending" && <button type="button" disabled={busy} onClick={() => void write({ action: "cancel", requestId: row.id })}
            className="mt-3 min-h-11 cursor-pointer rounded-xl border border-rose-200 px-4 text-xs font-black text-rose-700 disabled:opacity-40">لغو قبل از بررسی</button>}
          {row.status === "scheduled" && row.kind === "consultation" && row.scheduledStart
            && <button type="button" disabled={busy} onClick={() => void write({ action: "cancel", requestId: row.id })}
              className="mt-3 min-h-11 cursor-pointer rounded-xl border border-rose-200 px-4 text-xs font-black text-rose-700">لغو جلسه (بیش از ۲۴ ساعت مانده)</button>}
        </article>)}
        {!data?.requests.length && <p className="text-xs font-bold text-slate-500">درخواستی برای این فضای کاری ثبت نشده است.</p>}
      </div>
    </section>
  </main>;
}
