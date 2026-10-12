"use client";

import { useEffect, useState } from "react";
import { PLUS_ADDONS } from "@/lib/revenue/plus-v2-addons";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type Price = { code: string; termMonths: number; units: number; amount: number; priceVersion: number; active: boolean; approvedAt: string | null };
const inputStyle = "mt-2 min-h-11 w-full rounded-xl border border-violet-200 bg-white px-3 text-sm outline-none focus:border-violet-500";
export default function AddonAdminClient() {
  const [prices, setPrices] = useState<Price[]>([]);
  const [code, setCode] = useState("ad-free");
  const [termMonths, setTermMonths] = useState(1);
  const [units, setUnits] = useState(1);
  const [amount, setAmount] = useState("");
  const [active, setActive] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      const res = await fetch("/api/admin/plus-v2/addons", { credentials: "same-origin", cache: "no-store" });
      const body = await res.json();
      if (!res.ok || !body.ok) throw Error("قیمت‌ها دریافت نشد.");
      setPrices(body.prices);
    } catch (error) { setNotice(error instanceof Error ? error.message : "خطای دریافت اطلاعات"); }
  }
  useEffect(() => scheduleEffectTask(() => { void load(); }), []);
  async function save() {
    if (busy) return;
    setBusy(true); setNotice("");
    try {
      const res = await fetch("/api/admin/plus-v2/addons", { method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, termMonths, units, amount: Number(amount), active }) });
      const body = await res.json();
      if (!res.ok || !body.ok) throw Error(body.message || "ثبت قیمت انجام نشد.");
      setNotice("قیمت و نسخه آن در دیتابیس ثبت شد. ثبت قیمت به‌تنهایی فروش را فعال نمی‌کند.");
      await load();
    } catch (e) { setNotice(e instanceof Error ? e.message : "ثبت ناموفق بود."); }
    finally { setBusy(false); }
  }
  return <main dir="rtl" className="mx-auto max-w-5xl space-y-5 px-3 py-7 sm:px-6">
    <header className="rounded-[24px] border border-violet-100 bg-violet-50 p-6">
      <p className="text-xs font-black text-violet-700">رواج پلاس / مدیریت فروشگاه</p>
      <h1 className="mt-2 text-2xl font-black">مدیریت قیمت خدمات افزوده</h1>
      <p className="mt-3 text-xs font-bold leading-7 text-slate-600">نسخه قیمت هنگام هر ویرایش افزایش می‌یابد. تأیید قیمت به معنی فعال‌سازی درگاه یا فروش عمومی نیست.</p>
    </header>
    {notice && <p role="status" className="rounded-xl bg-violet-50 p-3 text-xs font-bold text-violet-800">{notice}</p>}
    <section className="rounded-[24px] border border-violet-100 bg-white p-6">
      <h2 className="text-lg font-black">ثبت یا ویرایش قیمت</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-bold">خدمت
          <select value={code} onChange={e => setCode(e.target.value)} className={inputStyle}>
            {PLUS_ADDONS.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}
          </select>
        </label>
        <label className="text-xs font-bold">دوره
          <select className={inputStyle} value={termMonths} onChange={e => setTermMonths(Number(e.target.value))}>
            {[1,3,6,12].map(month => <option key={month} value={month}>{month} ماه</option>)}
          </select>
        </label>
        <label className="text-xs font-bold">تعداد واحد
          <input className={inputStyle} type="number" min={1} max={2048} value={units} onChange={e => setUnits(Number(e.target.value))}/>
        </label>
        <label className="text-xs font-bold">مبلغ به تومان
          <input className={inputStyle} type="number" min={1} max={2147483647} value={amount} onChange={e => setAmount(e.target.value)}/>
        </label>
      </div>
      <label className="mt-4 flex cursor-pointer items-center gap-3 text-xs font-black text-slate-700">
        <input type="checkbox" className="size-4 accent-violet-700" checked={active} onChange={e => setActive(e.target.checked)}/>
        این قیمت توسط مدیر تأیید و در کاتالوگ قابل استعلام باشد.
      </label>
      <button type="button" disabled={busy || !amount || Number(amount) < 1} onClick={() => void save()}
        className="mt-5 min-h-11 rounded-xl bg-violet-700 px-5 text-xs font-black text-white disabled:opacity-40">ثبت و نسخه‌بندی قیمت</button>
    </section>
    <section className="rounded-[24px] border border-violet-100 bg-white p-6">
      <h2 className="text-lg font-black">قیمت‌های ثبت‌شده</h2>
      <div className="mt-4 space-y-2">
        {prices.map(x => <div key={`${x.code}:${x.termMonths}:${x.units}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 text-xs font-bold">
          <span>{PLUS_ADDONS.find(i => i.id === x.code)?.title ?? x.code} · {x.units} واحد · {x.termMonths} ماه</span>
          <span>{x.amount.toLocaleString("fa-IR")} تومان · نسخه {x.priceVersion} · {x.active ? "تأییدشده" : "غیرفعال"}</span>
        </div>)}
        {!prices.length && <p className="text-xs text-slate-500">هنوز قیمتی در دیتابیس ثبت نشده است.</p>}
      </div>
    </section>
  </main>;
}
