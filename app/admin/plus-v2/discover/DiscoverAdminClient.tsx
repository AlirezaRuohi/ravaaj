"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, XCircle, Clock, RefreshCw, Headset } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type Offer = { id: string; productId: string; workspaceId: string; title: string; terms: string; capacity: number; used: number; status: string; startsAt: string; endsAt: string };
type Selection = { id: string; userId: string; brief: string; category: string | null; budgetMax: number | null; status: string; createdAt: string };
type Ticket = { id: string; userId: string | null; subject: string; status: string; createdAt: string };
type Data = { ok: boolean; enabled: boolean; offers: Offer[]; selections: Selection[]; priorityTickets: Ticket[] };
const card = "rounded-[24px] border border-violet-100 bg-white p-5 shadow-sm";
const button = "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-800 hover:bg-violet-50 disabled:opacity-50";
export default function DiscoverAdminClient() {
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [replies, setReplies] = useState<Record<string, string>>({});
  async function load() {
    try {
      const response = await fetch("/api/admin/plus-v2/discover", { cache: "no-store" });
      if (!response.ok) throw Error("اطلاعات مدیریت در دسترس نیست.");
      setData(await response.json());
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطای دریافت اطلاعات"); }
  }
  useEffect(() => scheduleEffectTask(() => load()), []);
  async function patch(action: Record<string, unknown>) {
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/plus-v2/discover", { method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) });
      const body = await response.json();
      if (!response.ok || !body.ok) throw Error(body.message ?? body.code ?? "درخواست انجام نشد.");
      setMessage("تغییر ثبت شد.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "عملیات ناموفق بود."); }
    finally { setBusy(false); }
  }
  return <main dir="rtl" className="mx-auto w-full max-w-6xl space-y-5 px-3 py-7 sm:px-6">
    <section className="rounded-[25px] border border-violet-100 bg-violet-50 p-6">
      <span className="text-xs font-black text-violet-700">رواج پلاس / مدیریت فاز ۳</span>
      <h1 className="mt-2 text-2xl font-black text-slate-900">مدیریت پیشنهادها و درخواست‌های کشف</h1>
      <p className="mt-2 text-sm font-semibold leading-8 text-slate-600">پیشنهادهای همکاران را فقط پس از بررسی شرایط، محصول و ظرفیت تأیید کن. پاسخ به درخواست کاربران و صف اولویت پشتیبانی اینجا نمایش داده می‌شود.</p>
      <Link href="/admin/plus-v2/pricing" className={button + " mt-3"}>قیمت پلن‌ها و خدمات جانبی</Link>
      <Link href="/admin/plus-v2/growth" className={button + " mt-3"}>مدیریت درخواست‌های رشد و اوج</Link>
      <button type="button" className={button + " mt-3"} onClick={() => void load()}><RefreshCw size={16} /> به‌روزرسانی</button>
    </section>
    {message && <p role="status" className="rounded-xl bg-violet-50 p-3 text-xs font-bold leading-7 text-violet-900">{message}</p>}
    {data?.enabled === false && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-7 text-amber-900">فاز ۳ در این محیط غیرفعال است؛ هیچ درخواست عملیاتی پردازش نمی‌شود.</p>}
    <section className={card}>
      <h2 className="text-lg font-black text-slate-900">پیشنهادهای ثبت‌شده همکاران</h2>
      <div className="mt-4 space-y-3">
        {data?.offers.map((offer) => <article key={offer.id} className="rounded-xl border border-violet-100 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-black text-slate-800">{offer.title}</h3>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{offer.status}</span>
          </div>
          <p className="mt-2 whitespace-pre-line text-xs font-semibold leading-7 text-slate-600">{offer.terms}</p>
          <p className="mt-2 text-xs font-semibold text-slate-500">ظرفیت: {offer.used.toLocaleString("fa-IR")} از {offer.capacity.toLocaleString("fa-IR")} | {new Date(offer.startsAt).toLocaleDateString("fa-IR")} تا {new Date(offer.endsAt).toLocaleDateString("fa-IR")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {offer.status !== "approved" && <button type="button" disabled={busy || !data.enabled} className={button + " text-emerald-700"}
              onClick={() => void patch({ action: "offer", id: offer.id, status: "approved" })}><CheckCircle2 size={16} /> تأیید</button>}
            {offer.status !== "paused" && <button type="button" disabled={busy || !data.enabled} className={button}
              onClick={() => void patch({ action: "offer", id: offer.id, status: "paused" })}><Clock size={16} /> توقف</button>}
            {offer.status !== "rejected" && <button type="button" disabled={busy || !data.enabled} className={button + " text-rose-700"}
              onClick={() => void patch({ action: "offer", id: offer.id, status: "rejected" })}><XCircle size={16} /> رد</button>}
          </div>
        </article>)}
        {!data?.offers.length && <p className="text-xs font-bold text-slate-500">پیشنهاد در انتظار یا فعال وجود ندارد.</p>}
      </div>
    </section>
    <section className={card}>
      <h2 className="text-lg font-black text-slate-900">درخواست‌های انتخاب محصول</h2>
      <div className="mt-4 space-y-3">
        {data?.selections.map((item) => <article key={item.id} className="rounded-xl bg-slate-50 p-4">
          <span className="text-xs font-black text-violet-700">{item.status === "pending" ? "در انتظار بررسی" : "در حال بررسی"}</span>
          <p className="mt-1 whitespace-pre-line text-xs font-semibold leading-7 text-slate-800">{item.brief}</p>
          <p className="mt-1 text-[11px] font-bold text-slate-500">{item.category ?? "بدون دسته"} {item.budgetMax ? "· بودجه " + item.budgetMax.toLocaleString("fa-IR") + " تومان" : ""}</p>
          <label className="mt-3 block text-xs font-bold text-slate-800">پاسخ تیم رواج
            <textarea value={replies[item.id] ?? ""} onChange={(event) => setReplies((state) => ({ ...state, [item.id]: event.target.value }))}
              maxLength={4000} rows={3} className="mt-2 w-full rounded-xl border border-violet-200 bg-white p-3 text-sm outline-none focus:border-violet-500" />
          </label>
          <button type="button" className={button + " mt-2"} disabled={busy || !data.enabled || !replies[item.id]?.trim()}
            onClick={() => void patch({ action: "selection", id: item.id, reply: replies[item.id] })}>ثبت پاسخ نهایی</button>
        </article>)}
        {!data?.selections.length && <p className="text-xs font-bold text-slate-500">درخواست منتظر رسیدگی وجود ندارد.</p>}
      </div>
    </section>
    <section className={card}>
      <div className="flex items-center gap-2"><Headset size={22} className="text-violet-600" /><h2 className="text-lg font-black text-slate-900">صف پشتیبانی اولویت‌دار</h2></div>
      <p className="mt-2 text-xs font-semibold leading-7 text-slate-500">اولویت به معنی رسیدگی مقدم بر درخواست معمولی است، نه تضمین زمان مشخص پاسخ.</p>
      <div className="mt-4 space-y-2">
        {data?.priorityTickets.map((item) => <Link href={`/admin/tickets/${encodeURIComponent(item.id)}`} key={item.id}
          className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-violet-100 p-3 text-xs font-black text-slate-800 hover:bg-violet-50">
          <span>{item.subject}</span><span className="text-violet-700">{item.status}</span>
        </Link>)}
        {!data?.priorityTickets?.length && <p className="text-xs font-bold text-slate-500">تیکت باز اولویت‌دار وجود ندارد.</p>}
      </div>
    </section>
  </main>;
}
