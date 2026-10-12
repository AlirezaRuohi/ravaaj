"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheck, CircleAlert, History, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import { PLUS_ADDONS } from "@/lib/revenue/plus-v2-addons";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type PlanKey = "discover" | "growth" | "peak";
type Price = { amount: number; currency: string; priceVersion: number; active: boolean; approvedAt: string | null; updatedAt: string };
type PlanPrice = Price & { planKey: PlanKey; termMonths: number };
type AddonPrice = Price & { code: string; termMonths: number; units: number };
type HistoryItem = { id: string; targetEntity: string; targetId: string; actorEmail: string | null; reason: string | null;
  createdAt: string; beforeValue: unknown; afterValue: unknown };
type Catalog = { ok: boolean; plans: PlanPrice[]; addons: AddonPrice[]; history: HistoryItem[]; message?: string };
const plans = [{ key: "discover", title: "کشف" }, { key: "growth", title: "رشد" },
  { key: "peak", title: "اوج" }] as const;
const durations = [1, 3, 6, 12];
const cls = "min-h-11 w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-violet-500 focus-visible:ring-2 focus-visible:ring-violet-100";
const btn = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-800 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-40";
const priceText = (n: number) => n.toLocaleString("fa-IR");
const fmt = (v: string) => new Date(v).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" });
const historyValue = (value: unknown) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "—";
  const row = value as Record<string, unknown>;
  return `${typeof row.amount === "number" ? priceText(row.amount) + " تومان" : "بدون قیمت"} · نسخه ${String(row.priceVersion ?? "—")} · ${row.active ? "فعال" : "غیرفعال"}`;
};

export default function PricingAdminClient({ allowPilot }: { allowPilot: boolean }) {
  const [type, setType] = useState<"plan" | "addon">("plan");
  const [planKey, setPlanKey] = useState<PlanKey>("discover");
  const [code, setCode] = useState<string>(PLUS_ADDONS[0]?.id ?? "ad-free");
  const [termMonths, setTermMonths] = useState(1);
  const [units, setUnits] = useState(1);
  const [amount, setAmount] = useState("");
  const [active, setActive] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/plus-v2/pricing", { cache: "no-store", credentials: "same-origin" });
      const body = await response.json();
      if (!response.ok || !body.ok) throw Error(body.message || "دریافت قیمت‌ها ناموفق بود.");
      setCatalog(body);
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "دریافت قیمت‌ها ناموفق بود."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => scheduleEffectTask(() => load()), [load]);

  const current = useMemo(() => type === "plan"
    ? catalog?.plans.find(p => p.planKey === planKey && p.termMonths === termMonths)
    : catalog?.addons.find(p => p.code === code && p.termMonths === termMonths && p.units === units),
    [catalog, type, planKey, code, termMonths, units]);
  const chosenName = type === "plan"
    ? plans.find(p => p.key === planKey)?.title ?? planKey
    : PLUS_ADDONS.find(x => x.id === code)?.title ?? code;

  function changeField(work: () => void) {
    work(); setConfirmed(false); setMessage("");
  }
  function selectPlan(p: PlanPrice) {
    setType("plan"); setPlanKey(p.planKey); setTermMonths(p.termMonths);
    setAmount(String(p.amount)); setActive(p.active); setConfirmed(false); setMessage("");
    document.getElementById("pricing-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function selectAddon(p: AddonPrice) {
    setType("addon"); setCode(p.code); setTermMonths(p.termMonths); setUnits(p.units);
    setAmount(String(p.amount)); setActive(p.active); setConfirmed(false); setMessage("");
    document.getElementById("pricing-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  const validAmount = /^\d+$/.test(amount) && Number.isSafeInteger(Number(amount))
    && Number(amount) > 0 && Number(amount) <= 2147483647;
  const canSave = Boolean(validAmount && reason.trim().length >= 8 && reason.trim().length <= 500
    && Number.isInteger(units) && units >= 1 && units <= 2048);

  async function save() {
    if (!confirmed) { setConfirmed(true); return; }
    if (!canSave || saving) return;
    setSaving(true); setError(""); setMessage("");
    try {
      const payload = { type, ...(type === "plan" ? { planKey } : { code, units }), termMonths,
        amount: Number(amount), active, reason: reason.trim(), expectedVersion: current?.priceVersion ?? 0 };
      const res = await fetch("/api/admin/plus-v2/pricing", { method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw Error(data.message || "قیمت ثبت نشد.");
      setMessage(`قیمت ${chosenName} ثبت شد (نسخه ${Number(data.record.version).toLocaleString("fa-IR")}). فروش هنوز فعال نیست.`);
      setReason(""); setConfirmed(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطای ثبت قیمت");
      setConfirmed(false);
      await load();
    } finally { setSaving(false); }
  }
  return <main dir="rtl" className="mx-auto w-full max-w-6xl space-y-6 px-3 pb-16 pt-6 sm:px-6">
    <section className="rounded-[26px] border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-white p-6 sm:p-9">
      <div className="flex items-center gap-2 text-xs font-black text-violet-700"><Wallet size={18} /> رواج پلاس / مدیریت مالی</div>
      <h1 className="mt-2 text-2xl font-black text-slate-950 sm:text-3xl">قیمت پلن‌ها و خدمات افزوده</h1>
      <p className="mt-3 max-w-3xl text-sm font-semibold leading-8 text-slate-600">قیمت هر سه پلن و همه ۱۸ خدمت را همین‌جا مدیریت کن. هر تغییر دلیل و تاریخچه دارد؛ قیمت سفارش‌های قبلی با ویرایش این صفحه عوض نمی‌شود.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/admin/plus-v2/discover" className={btn}>مدیریت خدمات کشف</Link>
        <Link href="/admin/plus-v2/growth" className={btn}>مدیریت خدمات رشد</Link>
        {allowPilot && <Link href="/admin/plus-v2/pilot" className={btn}>آزمایش پلن‌ها بدون درگاه</Link>}
        <button type="button" className={btn} disabled={loading || saving} onClick={() => void load()}><RefreshCw size={16}/> تازه‌سازی</button>
      </div>
    </section>
    <section className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold leading-7 text-amber-900">
      <ShieldCheck size={21} className="mt-1 shrink-0"/>
      ثبت قیمت یا تأیید آن، درگاه پرداخت و فروش عمومی را روشن نمی‌کند. مبلغ پرداخت فقط از قیمت مصوب دیتابیس خوانده می‌شود و باید جداگانه در درگاه واقعی تأیید شود.
    </section>
    {loading && <p role="status" className="text-sm text-slate-500">در حال دریافت قیمت‌های مصوب...</p>}
    {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800"><CircleAlert size={18}/>{error}</p>}
    {message && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-900"><BadgeCheck size={18}/>{message}</p>}
    <section id="pricing-editor" className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="نوع قیمت‌گذاری">
        <button role="tab" aria-selected={type === "plan"} type="button" onClick={() => changeField(() => { setType("plan"); setAmount(""); })}
          className={`${btn} ${type === "plan" ? "!border-violet-600 !bg-violet-700 !text-white" : ""}`}>پلن‌ها (۳ پلن)</button>
        <button role="tab" aria-selected={type === "addon"} type="button" onClick={() => changeField(() => { setType("addon"); setAmount(""); })}
          className={`${btn} ${type === "addon" ? "!border-violet-600 !bg-violet-700 !text-white" : ""}`}>خدمات جانبی (۱۸ خدمت)</button>
      </div>
      <h2 className="mt-6 text-lg font-black text-slate-900">ویرایش قیمت {type === "plan" ? "اشتراک" : "خدمت جانبی"}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {type === "plan" ?
          <label className="text-xs font-black text-slate-700">پلن
            <select value={planKey} onChange={e => changeField(() => { setPlanKey(e.target.value as PlanKey); setAmount(""); })} className={cls + " mt-2"}>
              {plans.map(p => <option key={p.key} value={p.key}>{p.title}</option>)}
            </select>
          </label> :
          <label className="text-xs font-black text-slate-700">خدمت جانبی
            <select value={code} onChange={e => changeField(() => { setCode(e.target.value); setAmount(""); })} className={cls + " mt-2"}>
              {PLUS_ADDONS.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </label>}
        <label className="text-xs font-black text-slate-700">دوره اعتبار
          <select value={termMonths} onChange={e => changeField(() => { setTermMonths(Number(e.target.value)); setAmount(""); })} className={cls + " mt-2"}>
            {durations.map(m => <option key={m} value={m}>{m.toLocaleString("fa-IR")} ماه</option>)}
          </select>
        </label>
        {type === "addon" && <label className="text-xs font-black text-slate-700">تعداد واحد / اعتبار
          <input type="number" min={1} max={2048} step={1} className={cls + " mt-2"} value={units}
            onChange={e => changeField(() => { setUnits(Number(e.target.value)); setAmount(""); })}/>
        </label>}
        <label className="text-xs font-black text-slate-700">قیمت نهایی (تومان)
          <input type="number" min={1} max={2147483647} step={1} inputMode="numeric"
            placeholder="مبلغ مصوب را وارد کن" className={cls + " mt-2"} value={amount}
            onChange={e => changeField(() => setAmount(e.target.value))}/>
        </label>
      </div>
      <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs font-bold leading-7 text-slate-600">
        قیمت فعلی: {current ? `${priceText(current.amount)} تومان · نسخه ${priceText(current.priceVersion)} · ${current.active ? "منتشرشده" : "غیرفعال"}` : "ثبت نشده"}
        {current && <button type="button" className="mr-3 cursor-pointer text-violet-700 underline focus-visible:outline-2" onClick={() => {
          setAmount(String(current.amount)); setActive(current.active); setConfirmed(false);
        }}>استفاده از قیمت فعلی</button>}
      </div>
      <label className="mt-5 flex cursor-pointer items-start gap-3 text-xs font-bold leading-7 text-slate-700">
        <input type="checkbox" className="mt-1 size-5 accent-violet-700" checked={active}
          onChange={e => changeField(() => setActive(e.target.checked))}/>
        قیمت بعد از ذخیره در کاتالوگ مصوب قابل استعلام باشد. خاموش‌کردن این گزینه، سفارش‌های قبلی را حذف نمی‌کند.
      </label>
      <label className="mt-5 block text-xs font-black text-slate-700">دلیل تغییر (الزامی، حداقل ۸ حرف)
        <textarea rows={2} maxLength={500} className={cls + " mt-2 min-h-24"} value={reason}
          placeholder="مثلاً بازنگری تعرفه خدمات در فصل جدید" onChange={e => changeField(() => setReason(e.target.value))}/>
      </label>
      {confirmed && <div role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold leading-7 text-amber-900">
        تأیید نهایی: قیمت {chosenName} برای {termMonths.toLocaleString("fa-IR")} ماه، مبلغ {Number(amount).toLocaleString("fa-IR")} تومان و وضعیت «{active ? "منتشرشده" : "غیرفعال"}» ثبت شود؟
      </div>}
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="min-h-11 cursor-pointer rounded-xl bg-violet-700 px-5 text-xs font-black text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-40"
          disabled={!canSave || saving || loading || !catalog} onClick={() => void save()}>
          {saving ? "در حال ثبت..." : confirmed ? "تأیید و ثبت تغییر" : "بررسی و تأیید قیمت"}
        </button>
        {confirmed && <button type="button" className={btn} onClick={() => setConfirmed(false)}>بازگشت و اصلاح</button>}
      </div>
    </section>
    <section className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-sm sm:p-7">
      <h2 className="text-lg font-black text-slate-900">قیمت‌های ثبت‌شده</h2>
      <p className="mt-2 text-xs font-semibold leading-6 text-slate-500">برای ویرایش هر ردیف، آن را انتخاب کن. قیمت‌های بدون تأیید به کاربران فروخته نمی‌شوند.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {(type === "plan" ? (catalog?.plans ?? []) : (catalog?.addons ?? [])).map(item => {
          const isPlan = "planKey" in item;
          const label = isPlan ? plans.find(x => x.key === item.planKey)?.title ?? item.planKey
            : PLUS_ADDONS.find(x => x.id === item.code)?.title ?? item.code;
          return <article key={isPlan ? `p:${item.planKey}:${item.termMonths}` : `a:${item.code}:${item.termMonths}:${item.units}`}
            className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="text-sm font-black text-slate-900">{label}</h3>
              <span className={`rounded-lg px-2 py-1 text-[11px] font-black ${item.active ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{item.active ? "مصوب" : "غیرفعال"}</span>
            </div>
            <p className="mt-2 text-xs font-bold text-slate-700">{priceText(item.amount)} تومان · {priceText(item.termMonths)} ماه
              {!isPlan && ` · ${priceText(item.units)} واحد`}</p>
            <p className="mt-1 text-xs text-slate-500">نسخه {priceText(item.priceVersion)} · ویرایش {fmt(item.updatedAt)}</p>
            <button type="button" className={btn + " mt-3"} onClick={() => isPlan ? selectPlan(item) : selectAddon(item)}>ویرایش این قیمت</button>
          </article>;
        })}
      </div>
      {!loading && (type === "plan" ? !catalog?.plans.length : !catalog?.addons.length) &&
        <p className="mt-4 text-xs font-bold text-slate-500">هنوز قیمتی ثبت نشده است.</p>}
    </section>
    <section className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-sm sm:p-7">
      <h2 className="flex items-center gap-2 text-lg font-black text-slate-900"><History size={19} className="text-violet-700"/> تاریخچه ۵۰ تغییر آخر</h2>
      <div className="mt-4 space-y-3">
        {(catalog?.history ?? []).map(item => <article key={item.id} className="rounded-2xl border border-slate-100 p-4 text-xs leading-7 text-slate-700">
          <div className="flex flex-wrap justify-between gap-2 font-black">
            <span dir="ltr" className="text-slate-900">{item.targetId}</span>
            <time dateTime={item.createdAt} className="text-slate-500">{fmt(item.createdAt)}</time>
          </div>
          <p>مدیر: {item.actorEmail ?? "نامشخص"}</p>
          <p>قبل: {historyValue(item.beforeValue)} | بعد: {historyValue(item.afterValue)}</p>
          <p>دلیل: {item.reason || "ثبت نشده"}</p>
        </article>)}
        {!catalog?.history.length && <p className="text-xs text-slate-500">هنوز تغییری ثبت نشده است.</p>}
      </div>
    </section>
  </main>;
}
