"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff, Loader2, RefreshCw, Save, SlidersHorizontal } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type Service = { id: string; title: string; category: string; visible: boolean; enabled: boolean; standaloneSaleEnabled: boolean; fulfillmentReady: boolean; pricingMode: "quote" | "fixed" | "monthly"; unitPriceToman: number | null; updatedAt: string | null };
type ResponseData = { ok: boolean; services?: Service[]; message?: string; service?: Service };
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-black text-white transition hover:bg-violet-800 active:scale-[.98] disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50";

export default function PlusAddonAdminClient() {
  const [services, setServices] = useState<Service[]>([]);
  const [saved, setSaved] = useState<Record<string, Service>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setError(""); setLoading(true);
    try {
      const res = await fetch("/api/admin/rawag-plus/addons", { credentials: "same-origin", cache: "no-store" });
      const result = await res.json() as ResponseData;
      if (!res.ok || !result.ok || !result.services) throw Error(result.message || "دریافت خدمات ناموفق بود.");
      setServices(result.services);
      setSaved(Object.fromEntries(result.services.map((item) => [item.id, item])));
    } catch (err) { setError(err instanceof Error ? err.message : "خطا در دریافت خدمات"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => scheduleEffectTask(() => refresh()), [refresh]);

  function edit(id: string, property: "visible" | "enabled" | "standaloneSaleEnabled" | "fulfillmentReady", value: boolean) {
    setServices((items) => items.map((item) => item.id === id ? { ...item, [property]: value } : item));
    setMessage("");
  }

  async function save(item: Service) {
    if (busyId) return;
    setBusyId(item.id); setMessage(""); setError("");
    try {
      const response = await fetch("/api/admin/rawag-plus/addons", {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id, enabled: item.enabled, visible: item.visible, standaloneSaleEnabled:item.standaloneSaleEnabled, fulfillmentReady:item.fulfillmentReady, pricingMode: item.pricingMode, unitPriceToman: item.unitPriceToman,
          expectedUpdatedAt: saved[item.id]?.updatedAt ?? null,
        }),
      });
      const result = await response.json() as ResponseData;
      if (!response.ok || !result.ok || !result.service)
        throw Error(result.message || "ذخیره وضعیت خدمت ناموفق بود.");
      const updated = { ...item, updatedAt: result.service.updatedAt };
      setServices((items) => items.map((row) => row.id === item.id ? updated : row));
      setSaved((old) => ({ ...old, [item.id]: updated }));
      setMessage(`وضعیت «${item.title}» ذخیره شد. این تغییر در نمایش عمومی /pricing اعمال می‌شود.`);
    } catch (err) { setError(err instanceof Error ? err.message : "خطا در ذخیره"); }
    finally { setBusyId(null); }
  }

  return <main dir="rtl" className="mx-auto max-w-6xl space-y-5 pb-16">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-violet-100 bg-violet-50 px-5 py-6">
      <div>
        <div className="flex items-center gap-2 text-xs font-black text-violet-700"><SlidersHorizontal size={17}/> مدیریت رواج پلاس</div>
        <h1 className="mt-2 text-2xl font-black text-slate-950">مدیریت نمایش و فعال بودن خدمات</h1>
        <p className="mt-2 text-sm leading-7 text-slate-600">برای هر خدمت، نمایش، امکان ثبت درخواست و شیوه قیمت‌گذاری را تنظیم کن. خرید پولی تا اتصال درگاه همچنان بسته است؛ مبالغ صرفاً مرجع بررسی هستند.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/admin/rawag-plus" className={secondary}>بازگشت به رواج پلاس</Link>
        <button type="button" className={secondary} onClick={() => void refresh()} disabled={loading || !!busyId}><RefreshCw size={16}/> تازه‌سازی</button>
      </div>
    </header>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800">{error}</p>}
    {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-800"><CheckCircle2 className="ml-2 inline h-4 w-4"/>{message}</p>}
    {loading ? <div className="flex min-h-48 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-violet-700"/><span className="mr-2 text-sm text-slate-600">در حال بارگذاری…</span></div> :
    <div className="grid gap-3">
      {services.map((item) => {
        const changed = item.enabled !== saved[item.id]?.enabled || item.visible !== saved[item.id]?.visible || item.standaloneSaleEnabled !== saved[item.id]?.standaloneSaleEnabled || item.fulfillmentReady !== saved[item.id]?.fulfillmentReady || item.pricingMode !== saved[item.id]?.pricingMode || item.unitPriceToman !== saved[item.id]?.unitPriceToman;
        return <section key={item.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-black text-slate-900">{item.title}</h2>
            <p className="mt-1 text-xs text-slate-500">{item.id}</p>
            <p className="mt-2 text-xs font-bold text-slate-600">
              {item.visible ? "در صفحه عمومی نمایش داده می‌شود" : "از صفحه عمومی پنهان است"}
              {" · "}
              {item.enabled ? "جزئیات خدمت در دسترس است" : "جزئیات غیرفعال است"}
              {" · "}{item.standaloneSaleEnabled ? "فروش تکی مجاز" : "فروش تکی بسته"}
              {" · "}{item.fulfillmentReady ? "اجرای خدمت آماده" : "در دست اقدام"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500">شیوه قیمت‌گذاری:</span>
            {(["quote","fixed","monthly"] as const).map((mode) => (
              <button key={mode} type="button" onClick={() => setServices((items) => items.map((row) => row.id === item.id ? { ...row, pricingMode: mode, unitPriceToman: mode === "quote" ? null : row.unitPriceToman } : row))}
                className={`min-h-9 cursor-pointer rounded-xl border px-3 text-xs font-bold transition ${item.pricingMode === mode ? "border-violet-600 bg-violet-50 text-violet-700" : "border-slate-200 text-slate-500 hover:border-violet-200"}`}>
                {mode === "quote" ? "استعلام قیمت" : mode === "fixed" ? "قیمت ثابت" : "ماهانه"}
              </button>
            ))}
            {item.pricingMode !== "quote" && (
              <label className="text-xs font-bold text-slate-600">مبلغ هر واحد (تومان)
                <input type="number" min={1000} max={1000000000} step={1000} value={item.unitPriceToman ?? ""} onChange={(event) =>
                  setServices((items) => items.map((row) => row.id === item.id ? { ...row, unitPriceToman: event.target.value === "" ? null : Number(event.target.value) } : row))}
                  className="mr-2 h-10 w-36 rounded-xl border border-violet-100 bg-white px-3 text-sm outline-none focus:border-violet-300" />
              </label>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input className="h-4 w-4 accent-violet-700" type="checkbox" checked={item.visible}
                onChange={(event) => edit(item.id, "visible", event.target.checked)}/>
              {item.visible ? <Eye size={15}/> : <EyeOff size={15}/>} نمایش عمومی
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input className="h-4 w-4 accent-violet-700" type="checkbox" checked={item.standaloneSaleEnabled}
                onChange={event=>edit(item.id,"standaloneSaleEnabled",event.target.checked)}/> فروش تکی
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input className="h-4 w-4 accent-violet-700" type="checkbox" checked={item.fulfillmentReady}
                onChange={event=>edit(item.id,"fulfillmentReady",event.target.checked)}/> آماده اجرا
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input className="h-4 w-4 accent-violet-700" type="checkbox" checked={item.enabled}
                onChange={(event) => edit(item.id, "enabled", event.target.checked)}/>
              فعال
            </label>
            <button type="button" disabled={!changed || !!busyId} className={primary}
              onClick={() => void save(item)}>
              {busyId === item.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Save size={15}/>} ذخیره
            </button>
          </div>
        </section>;
      })}
    </div>}
  </main>;
}
