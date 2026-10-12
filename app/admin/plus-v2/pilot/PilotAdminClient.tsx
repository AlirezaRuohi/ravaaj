"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, RefreshCw } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type PlanKey = "discover" | "growth" | "peak";
type Grant = { id: string; ownerUserId: string; workspaceId: string | null; planKey: string;
  status: string; currentPeriodStart: string; currentPeriodEnd: string; createdAt: string };
type Data = { ok: boolean; enabled: boolean; checkoutAvailable: boolean; grants: Grant[]; message?: string };
const field = "mt-2 min-h-11 w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm outline-none focus:border-violet-500";
const btn = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-800 disabled:cursor-not-allowed disabled:opacity-40";
export default function PilotAdminClient() {
  const [data, setData] = useState<Data | null>(null);
  const [userId, setUserId] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [planKey, setPlanKey] = useState<PlanKey>("discover");
  const [days, setDays] = useState(3);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [revokeReasons, setRevokeReasons] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/plus-v2/pilot", { credentials: "same-origin", cache: "no-store" });
      const result = await res.json();
      if (!res.ok || !result.ok) throw Error(result.message || "دریافت دسترسی‌ها ناموفق بود.");
      setData(result);
    } catch (e) { setError(e instanceof Error ? e.message : "خطای دریافت اطلاعات"); }
  }, []);
  useEffect(() => scheduleEffectTask(() => load()), [load]);
  async function submit(body: Record<string, unknown>) {
    if (busy) return;
    setBusy(true); setNotice(""); setError("");
    try {
      const res = await fetch("/api/admin/plus-v2/pilot", { method: "POST",
        headers: { "Content-Type": "application/json" }, credentials: "same-origin",
        body: JSON.stringify(body) });
      const result = await res.json();
      if (!res.ok || !result.ok) throw Error(result.message || "درخواست اجرا نشد.");
      setNotice(result.message || "عملیات ثبت شد.");
      setConfirmed(false); setReason("");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "عملیات ناموفق بود."); }
    finally { setBusy(false); }
  }
  return <main dir="rtl" className="mx-auto max-w-5xl space-y-5 px-3 pb-16 pt-6 sm:px-6">
    <header className="rounded-[25px] border border-violet-100 bg-violet-50 p-6">
      <div className="flex items-center gap-2 text-xs font-black text-violet-700"><ShieldCheck size={18}/> رواج پلاس / تست بدون درگاه</div>
      <h1 className="mt-3 text-2xl font-black">دسترسی موقت آزمایشی</h1>
      <p className="mt-3 text-sm font-semibold leading-8 text-slate-600">
        مخصوص سوپر ادمین و فقط روی Preview دارای دیتابیس Staging مستقل. این دسترسی‌ها پولی نیستند، حداکثر ۷ روز اعتبار دارند و خودکار منقضی می‌شوند.
      </p>
      <Link href="/admin/plus-v2/pricing" className={btn + " mt-4"}>بازگشت به مدیریت قیمت</Link>
    </header>
    {!data?.enabled && <section role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold leading-7 text-amber-900">
      تست‌های بدون درگاه در این محیط خاموش است. قبل از فعال‌سازی باید دیتابیس Staging مستقل و پرچم اختصاصی Preview تنظیم شود. هیچ کاربری از این صفحه به پلن پولی دسترسی پیدا نمی‌کند.
    </section>}
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-800">{notice}</p>}
    <section className="rounded-[22px] border border-violet-100 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-black">ایجاد دسترسی آزمایشی بدون پرداخت</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-bold text-slate-700">شناسه واقعی کاربر
          <input className={field} value={userId} maxLength={120} onChange={e => { setUserId(e.target.value); setConfirmed(false); }}
            placeholder="شناسه کاربر در دیتابیس Staging" autoComplete="off"/>
        </label>
        <label className="text-xs font-bold text-slate-700">پلن
          <select value={planKey} className={field} onChange={e => { setPlanKey(e.target.value as PlanKey); setConfirmed(false); }}>
            <option value="discover">کشف (شخصی)</option><option value="growth">رشد (فضای کاری)</option><option value="peak">اوج (شخصی + فضای کاری)</option>
          </select>
        </label>
        {planKey !== "discover" && <label className="text-xs font-bold text-slate-700">شناسه فضای کاری
          <input className={field} value={workspaceId} onChange={e => { setWorkspaceId(e.target.value); setConfirmed(false); }}
            placeholder="فضای کاری متعلق به کاربر" maxLength={120} autoComplete="off"/>
        </label>}
        <label className="text-xs font-bold text-slate-700">مدت دسترسی (روز)
          <input type="number" className={field} min={1} max={7} step={1} value={days}
            onChange={e => { setDays(Number(e.target.value)); setConfirmed(false); }}/>
        </label>
      </div>
      <label className="mt-4 block text-xs font-bold text-slate-700">دلیل صدور (الزامی)
        <textarea className={field + " min-h-24"} value={reason} maxLength={500} rows={3}
          placeholder="مثلاً آزمایش کنترل سهمیه و تجربه کاربری"
          onChange={e => { setReason(e.target.value); setConfirmed(false); }}/>
      </label>
      {confirmed && <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold leading-7 text-amber-900">
        تأیید می‌کنی پلن آزمایشی «{planKey}» برای کاربر «{userId}» به مدت {days} روز، بدون دریافت وجه ایجاد شود؟
      </p>}
      <button type="button" className={btn + " mt-4"} disabled={!data?.enabled || busy || !userId.trim()
        || (planKey !== "discover" && !workspaceId.trim()) || reason.trim().length < 12
        || !Number.isInteger(days) || days < 1 || days > 7}
        onClick={() => {
          if (!confirmed) { setConfirmed(true); return; }
          void submit({ action: "grant", userId, workspaceId: planKey === "discover" ? null : workspaceId,
            planKey, days, reason });
        }}>
        {busy ? "در حال ثبت..." : confirmed ? "تأیید نهایی و صدور دسترسی" : "بررسی صدور دسترسی"}
      </button>
    </section>
    <section className="rounded-[22px] border border-violet-100 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-black">دسترسی‌های آزمایشی اخیر</h2>
        <button type="button" className={btn} onClick={() => void load()}><RefreshCw size={15}/> تازه‌سازی</button>
      </div>
      <div className="mt-4 space-y-3">
        {(data?.grants ?? []).map(grant => <article key={grant.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <p className="text-sm font-black text-slate-900">{grant.planKey} · {grant.status}</p>
          <p className="mt-2 text-xs leading-7 text-slate-600" dir="ltr">User: {grant.ownerUserId} · Workspace: {grant.workspaceId ?? "account"}</p>
          <p className="text-xs font-bold text-slate-500">انقضا: {new Date(grant.currentPeriodEnd).toLocaleString("fa-IR")}</p>
          {grant.status !== "canceled" && <div className="mt-3 flex flex-col gap-2">
            <label className="text-xs font-bold text-slate-600">دلیل لغو (حداقل ۱۲ حرف)
              <textarea rows={2} maxLength={500} className={field} value={revokeReasons[grant.id] ?? ""}
                onChange={e => setRevokeReasons(old => ({ ...old, [grant.id]: e.target.value }))} />
            </label>
            <button type="button" disabled={busy || !data?.enabled ||
              (revokeReasons[grant.id]?.trim().length ?? 0) < 12}
              className={btn + " !text-rose-700"}
              onClick={() => void submit({ action: "revoke", subscriptionId: grant.id,
                reason: revokeReasons[grant.id]?.trim() ?? "" })}>لغو زودتر از موعد</button>
          </div>}
        </article>)}
        {data?.enabled && data.grants.length === 0 && <p className="text-xs text-slate-500">هنوز دسترسی آزمایشی صادر نشده است.</p>}
      </div>
    </section>
  </main>;
}
