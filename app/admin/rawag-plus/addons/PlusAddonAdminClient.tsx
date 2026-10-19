"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff, Loader2, RefreshCw, Save, SlidersHorizontal } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type Service = { id: string; title: string; category: string; visible: boolean; enabled: boolean; deliveryReady: boolean; orderable: boolean; updatedAt: string | null };
type ResponseData = { ok: boolean; services?: Service[]; message?: string; service?: Service };
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-black text-white transition hover:bg-violet-800 active:scale-[.98] disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50";

export default function PlusAddonAdminClient() {
  const [services, setServices] = useState<Service[]>([]);
  const [saved, setSaved] = useState<Record<string, Service>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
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

  function edit(id: string, property: "visible" | "enabled" | "deliveryReady", value: boolean) {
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
          id: item.id, enabled: item.enabled, visible: item.visible,
          deliveryReady: item.deliveryReady, orderable: item.orderable,
          reason: reasons[item.id]?.trim() || "",
          expectedUpdatedAt: saved[item.id]?.updatedAt ?? null,
        }),
      });
      const result = await response.json() as ResponseData;
      if (!response.ok || !result.ok || !result.service)
        throw Error(result.message || "ذخیره وضعیت خدمت ناموفق بود.");
      const updated = { ...item, ...result.service };
      setReasons((old) => ({ ...old, [item.id]: "" }));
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
        <h1 className="mt-2 text-2xl font-black text-slate-950">مدیریت نمایش، آمادگی و سفارش خدمات</h1>
        <p className="mt-2 text-sm leading-7 text-slate-600">برای هر خدمت نمایش عمومی، دسترسی به جزئیات و آمادگی ارائه را مستقل تنظیم کن. فروش فقط پس از اتصال مسیر سفارش و تایید عملیاتی باز می‌شود؛ فعلا غیرفعال است.</p>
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
        const changed = item.enabled !== saved[item.id]?.enabled || item.visible !== saved[item.id]?.visible || item.deliveryReady !== saved[item.id]?.deliveryReady;
        return <section key={item.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-black text-slate-900">{item.title}</h2>
            <p className="mt-1 text-xs text-slate-500">{item.id}</p>
            <p className="mt-2 text-xs font-bold text-slate-600">
              {item.visible ? "در صفحه عمومی نمایش داده می‌شود" : "از صفحه عمومی پنهان است"}
              {" · "}
              {item.enabled ? "جزئیات قابل مشاهده" : "جزئیات غیرفعال است"}
              {" · "}
              {item.deliveryReady ? "آمادگی ارائه تایید شده" : "ارائه هنوز آماده نیست"}
              {" · "}
              {item.orderable ? "قابل سفارش" : "فروش بسته است"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input className="h-4 w-4 accent-violet-700" type="checkbox" checked={item.visible}
                onChange={(event) => edit(item.id, "visible", event.target.checked)}/>
              {item.visible ? <Eye size={15}/> : <EyeOff size={15}/>} نمایش عمومی
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input className="h-4 w-4 accent-violet-700" type="checkbox" checked={item.enabled}
                onChange={(event) => edit(item.id, "enabled", event.target.checked)}/>
              فعال
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input className="h-4 w-4 accent-violet-700" type="checkbox" checked={item.deliveryReady}
                onChange={(event) => edit(item.id, "deliveryReady", event.target.checked)}/>
              آماده ارائه
            </label>
            <label className="flex cursor-not-allowed items-center gap-2 text-xs font-bold text-slate-500" title="مسیر سفارش هنوز پیاده‌سازی نشده است">
              <input type="checkbox" checked={item.orderable} disabled className="h-4 w-4 accent-violet-700" />
              قابل سفارش (قفل)
            </label>
            <label className="min-w-[190px] flex-1 text-xs font-bold text-slate-600">
              دلیل تغییر
              <input className="admin-input mt-1 w-full" maxLength={500} value={reasons[item.id] ?? ""}
                onChange={(event) => setReasons((old) => ({ ...old, [item.id]: event.target.value }))}
                placeholder="علت تنظیم این خدمت…" />
            </label>
            <button type="button" disabled={!changed || !!busyId || (reasons[item.id]?.trim().length ?? 0) < 8} className={primary}
              onClick={() => void save(item)}>
              {busyId === item.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Save size={15}/>} ذخیره
            </button>
          </div>
        </section>;
      })}
    </div>}
  </main>;
}
