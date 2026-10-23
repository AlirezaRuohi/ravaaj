"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff, Loader2, RefreshCw, Save, SlidersHorizontal } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import PlusOrdersAdminClient from "./PlusOrdersAdminClient";

type Service = { id: string; title: string; category: string; visible: boolean; enabled: boolean; deliveryReady: boolean; orderable: boolean; saleConfigReady: boolean; updatedAt: string | null };
type ResponseData = { ok: boolean; services?: Service[]; message?: string; service?: Service };
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-black text-white transition hover:bg-violet-800 active:scale-[.98] disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50";

export default function PlusAddonAdminClient() {
  const [services, setServices] = useState<Service[]>([]);
  const [saved, setSaved] = useState<Record<string, Service>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, { ok: boolean; text: string }>>({});
  const savedRef = useRef<Record<string, Service>>({});
  const draftsRef = useRef<Service[]>([]);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setError(""); setLoading(true);
    try {
      const res = await fetch("/api/admin/rawag-plus/addons", { credentials: "same-origin", cache: "no-store" });
      const result = await res.json() as ResponseData;
      if (!res.ok || !result.ok || !result.services) throw Error(result.message || "دریافت خدمات ناموفق بود.");
      setServices(result.services.map((remote) => {
        const draft = draftsRef.current.find((row) => row.id === remote.id);
        const base = savedRef.current[remote.id];
        if (!draft || !base) return remote;
        return { ...remote,
          visible: draft.visible !== base.visible ? draft.visible : remote.visible,
          enabled: draft.enabled !== base.enabled ? draft.enabled : remote.enabled,
          deliveryReady: draft.deliveryReady !== base.deliveryReady ? draft.deliveryReady : remote.deliveryReady,
          orderable: draft.orderable !== base.orderable ? draft.orderable : remote.orderable,
        };
      }));
      const versions = Object.fromEntries(result.services.map((item) => [item.id, item]));
      savedRef.current = versions;
      setSaved(versions);
    } catch (err) { setError(err instanceof Error ? err.message : "خطا در دریافت خدمات"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { draftsRef.current = services; }, [services]);
  useEffect(() => scheduleEffectTask(() => refresh()), [refresh]);

  function edit(id: string, property: "visible" | "enabled" | "deliveryReady" | "orderable", value: boolean) {
    setServices((items) => items.map((item) => item.id === id ? { ...item, [property]: value } : item));
    setFeedback((old) => { const next = { ...old }; delete next[id]; return next; });
  }

  async function save(item: Service) {
    if (busyId) return;
    setBusyId(item.id); setFeedback((old) => { const next = { ...old }; delete next[item.id]; return next; }); setError("");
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
      setServices((items) => items.map((row) => row.id === item.id ? {
        ...updated,
        visible: row.visible !== item.visible ? row.visible : updated.visible,
        enabled: row.enabled !== item.enabled ? row.enabled : updated.enabled,
        deliveryReady: row.deliveryReady !== item.deliveryReady ? row.deliveryReady : updated.deliveryReady,
        orderable: row.orderable !== item.orderable ? row.orderable : updated.orderable,
      } : row));
      savedRef.current = { ...savedRef.current, [item.id]: updated };
      setSaved((old) => ({ ...old, [item.id]: updated }));
      setFeedback((old) => ({ ...old, [item.id]: { ok: true, text: "وضعیت این خدمت ذخیره شد." } }));
    } catch (err) { setFeedback((old) => ({ ...old, [item.id]: { ok: false, text: err instanceof Error ? err.message : "خطا در ذخیره" } })); }
    finally { setBusyId(null); }
  }

  return <main dir="rtl" className="mx-auto max-w-6xl space-y-5 pb-16">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-violet-100 bg-violet-50 px-5 py-6">
      <div>
        <div className="flex items-center gap-2 text-xs font-black text-violet-700"><SlidersHorizontal size={17}/> مدیریت رواج پلاس</div>
        <h1 className="mt-2 text-2xl font-black text-slate-950">مدیریت نمایش، آمادگی و سفارش خدمات</h1>
        <p className="mt-2 text-sm leading-7 text-slate-600">نمایش عمومی، مشاهده جزئیات و آمادگی ارائه هر خدمت به‌صورت مستقل تنظیم می‌شود.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/admin/rawag-plus" className={secondary}>بازگشت به رواج پلاس</Link>
        <button type="button" className={secondary} onClick={() => void refresh()} disabled={loading || !!busyId}><RefreshCw size={16}/> تازه‌سازی</button>
      </div>
    </header>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800">{error}</p>}

    {loading ? <div className="flex min-h-48 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-violet-700"/><span className="mr-2 text-sm text-slate-600">در حال بارگذاری…</span></div> :
    <div className="grid gap-3">
      {services.map((item) => {
        const changed = item.enabled !== saved[item.id]?.enabled || item.visible !== saved[item.id]?.visible || item.deliveryReady !== saved[item.id]?.deliveryReady || item.orderable !== saved[item.id]?.orderable;
        return <section key={item.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="min-w-0">
            <h2 className="text-base font-black text-slate-900">{item.title}</h2>
            <p className="mt-1 text-xs text-slate-500">{item.id}</p>
            <p className="mt-2 text-xs font-bold text-slate-600">
              {item.visible ? "در صفحه عمومی نمایش داده می‌شود" : "از صفحه عمومی پنهان است"}
              {" · "}
              {item.enabled ? "مشاهده جزئیات فعال" : "مشاهده جزئیات غیرفعال"}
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
            <label className={"flex items-center gap-2 text-xs font-bold " + (item.saleConfigReady && item.enabled && item.deliveryReady ? "cursor-pointer text-slate-700" : "cursor-not-allowed text-slate-500")} title={!item.saleConfigReady ? "شماره کارت و مبلغ این خدمت هنوز تنظیم نشده‌اند." : !item.deliveryReady || !item.enabled ? "ابتدا خدمت را فعال و آماده ارائه کن." : "فعال‌کردن ثبت سفارش"}>
              <input type="checkbox" checked={item.orderable} disabled={!item.saleConfigReady || !item.enabled || !item.deliveryReady} onChange={(event) => edit(item.id, "orderable", event.target.checked)} className="h-4 w-4 accent-violet-700" />
              قابل سفارش
            </label>
            <label className="min-w-[190px] flex-1 text-xs font-bold text-slate-600">
              دلیل تغییر
              <input className="admin-input mt-1 w-full" maxLength={500} aria-describedby={"plus-reason-help-" + item.id} value={reasons[item.id] ?? ""}
                onChange={(event) => setReasons((old) => ({ ...old, [item.id]: event.target.value }))}
                placeholder="علت تنظیم این خدمت…" />
              <span id={"plus-reason-help-" + item.id} className={"mt-1 block text-[11px] " + (changed && (reasons[item.id]?.trim().length ?? 0) < 8 ? "text-rose-600" : "text-slate-500")}>{changed ? "برای ذخیره تغییر، حداقل ۸ نویسه دلیل بنویس." : "برای تغییر وضعیت، دلیل لازم است."}</span>
            </label>
            <button type="button" disabled={!changed || !!busyId || (reasons[item.id]?.trim().length ?? 0) < 8} className={primary}
              onClick={() => void save(item)}>
              {busyId === item.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Save size={15}/>} ذخیره
            </button>
          </div>
          {feedback[item.id] ? <p role={feedback[item.id].ok ? "status" : "alert"} className={"rounded-lg px-3 py-2 text-xs font-bold " + (feedback[item.id].ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800")}>{feedback[item.id].text}</p> : null}
        </section>;
      })}
    </div>}
    <PlusOrdersAdminClient />
  </main>;
}
