"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Gift, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import { RawagSelect } from "@/components/forms/RawagSelect";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type Plan = { id: string; key: string; name: string };
type GiftRow = {
  id: string; userId: string; userName: string; workspaceId: string; workspaceName: string;
  planKey: string | null; planName: string | null; status: string; reason: string | null;
  startsAt: string; endsAt: string;
};
type GiftResponse = { ok: boolean; plans?: Plan[]; recent?: GiftRow[]; message?: string };

const inputClass = "admin-input mt-2 w-full min-w-0";
const labelClass = "min-w-0 text-xs font-black text-slate-600";
const date = (v: string) => new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(v));

export default function ManualGiftAdminClient() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [recent, setRecent] = useState<GiftRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [userId, setUserId] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [planKey, setPlanKey] = useState("");
  const [days, setDays] = useState("30");
  const [startAt, setStartAt] = useState("");
  const [reason, setReason] = useState("");
  const requestKey = useRef<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/rawag-plus/gifts", { cache: "no-store", credentials: "same-origin" });
      const data = await response.json() as GiftResponse;
      if (!response.ok || !data.ok) throw Error(data.message || "دریافت اطلاعات هدایا ناموفق بود.");
      setPlans(data.plans || []);
      setRecent(data.recent || []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "دریافت هدایا ناموفق بود."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => scheduleEffectTask(() => load()), [load]);

  async function submit() {
    if (saving || !userId.trim() || !workspaceId.trim() || !planKey || reason.trim().length < 10) return;
    setError(""); setSuccess(""); setSaving(true);
    try {
      if (!requestKey.current) requestKey.current = window.crypto.randomUUID();
      const response = await fetch("/api/admin/rawag-plus/gifts", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: userId.trim(), workspaceId: workspaceId.trim(), planKey,
          days: Number(days), ...(startAt ? { startAt: new Date(startAt).toISOString() } : {}),
          reason: reason.trim(), requestKey: requestKey.current,
        }),
      });
      const data = await response.json() as GiftResponse & { grantId?: string; replay?: boolean };
      if (!response.ok || !data.ok) throw Error(data.message || "ثبت هدیه ناموفق بود.");
      setSuccess(data.replay ? "این درخواست قبلا ثبت شده است؛ هدیه جدیدی ایجاد نشد." : "هدیه با بازه زمانی مشخص ثبت و Audit شد.");
      requestKey.current = null;
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ثبت هدیه ناموفق بود."); }
    finally { setSaving(false); }
  }

  return <section dir="rtl" className="min-w-0 space-y-4 rounded-[24px] border border-violet-100 bg-white p-4 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 font-black text-slate-900"><Gift className="size-5 text-violet-700"/> هدیه هدفمند پلن</h2>
        <p className="mt-2 text-xs font-bold leading-6 text-slate-500">هدیه به حساب احراز شده و فضای کاری مجاز داده می‌شود. مدت و دلیل اجباری‌اند؛ تداخل با اشتراک دیگر رد می‌شود.</p>
      </div>
      <button type="button" onClick={() => void load()} disabled={saving || loading}
        className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-violet-200 px-3 text-xs font-black text-violet-700 disabled:opacity-50"><RefreshCw size={16}/> تازه‌سازی</button>
    </div>
    {error ? <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs font-bold leading-6 text-rose-700">{error}</p> : null}
    {success ? <p role="status" className="rounded-xl bg-emerald-50 p-3 text-xs font-bold leading-6 text-emerald-700">{success}</p> : null}
    {!loading && !plans.length ? <div className="flex items-center gap-3 rounded-xl bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-900"><ShieldAlert className="size-5 shrink-0"/> هیچ‌کدام از پلن‌های کشف، رشد و اوج با دسترسی معتبر در پایگاه داده آماده نیستند؛ اعطای هدیه تا رفع این مورد بسته است. برای تنظیم و استفاده از پلن، ابتدا آن را در دیتابیس و مجوزهای دسترسی آماده کن.</div> : null}
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <label className={labelClass}>شناسه کاربر دریافت‌کننده
        <input className={inputClass} value={userId} maxLength={128} onChange={(e) => { setUserId(e.target.value); requestKey.current = null; }} placeholder="شناسه کاربر تایید شده" dir="ltr"/>
      </label>
      <label className={labelClass}>شناسه فضای کاری
        <input className={inputClass} value={workspaceId} maxLength={128} onChange={(e) => { setWorkspaceId(e.target.value); requestKey.current = null; }} placeholder="شناسه فضای کاری" dir="ltr"/>
      </label>
      <RawagSelect label="پلن هدیه" value={planKey} onChange={(v) => { setPlanKey(v); requestKey.current = null; }}
        options={[{ value: "", label: "انتخاب پلن آماده" }, ...plans.map((p) => ({ value: p.key, label: p.name }))]} />
      <label className={labelClass}>مدت هدیه (روز، ۱ تا ۳۶۵)
        <input className={inputClass} type="number" inputMode="numeric" min={1} max={365} value={days} onChange={(e) => { setDays(e.target.value); requestKey.current = null; }}/>
      </label>
      <label className={labelClass}>شروع هدیه (اختیاری؛ خالی یعنی همین حالا)
        <input className={inputClass} type="datetime-local" value={startAt} onChange={(e) => { setStartAt(e.target.value); requestKey.current = null; }}/>
      </label>
      <label className={labelClass}>دلیل و مرجع اعطا (حداقل ۱۰ کاراکتر)
        <textarea className="admin-textarea mt-2 w-full" rows={2} maxLength={500} value={reason} onChange={(e) => { setReason(e.target.value); requestKey.current = null; }} placeholder="علت اعطا و شناسه پرونده…"/>
      </label>
    </div>
    <button type="button" onClick={() => void submit()}
      disabled={loading || saving || !plans.some((p) => p.key === planKey) || !userId.trim() || !workspaceId.trim() ||
        !Number.isInteger(Number(days)) || Number(days) < 1 || Number(days) > 365 || reason.trim().length < 10}
      className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-xs font-black text-white transition-colors hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50">
      {saving ? <Loader2 className="size-4 animate-spin" /> : <Gift className="size-4" />} ثبت هدیه و سابقه مدیریتی
    </button>
    <div className="border-t border-slate-100 pt-4">
      <h3 className="font-black text-slate-900">آخرین هدیه‌های دستی</h3>
      {loading ? <p className="mt-3 text-xs font-bold text-slate-500">در حال دریافت…</p> :
        !recent.length ? <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs font-bold text-slate-500">هدیه دستی ثبت نشده است.</p> :
        <div className="mt-3 grid min-w-0 gap-2 sm:grid-cols-2">
          {recent.map((gift) => <article key={gift.id} className="min-w-0 rounded-xl border border-slate-100 p-3 text-xs">
            <div className="flex flex-wrap justify-between gap-2">
              <Link href={"/admin/rawag-plus/workspaces/" + encodeURIComponent(gift.workspaceId)} className="font-black text-violet-700 hover:underline">{gift.workspaceName}</Link>
              <span className="font-bold text-slate-600">{gift.planName || gift.planKey || "نامشخص"}</span>
            </div>
            <p className="mt-1 break-words text-slate-600">{gift.userName}</p>
            <p className="mt-2 font-bold text-slate-500">{date(gift.startsAt)} تا {date(gift.endsAt)}</p>
            <p className="mt-1 break-words text-slate-500">{gift.reason || "بدون دلیل"}</p>
          </article>)}
        </div>}
    </div>
  </section>;
}
