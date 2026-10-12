"use client";

import { useEffect, useState } from "react";
import { BellRing, BellOff, ShieldCheck } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type State = { ok?: boolean; enabled?: boolean; following?: boolean; optedIn?: boolean; message?: string };
export default function PlusV2GrowthConsentPanel({ workspaceId }: { workspaceId: string }) {
  const [state, setState] = useState<State | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    const cancel = scheduleEffectTask(() => {
    fetch(`/api/plus-v2/growth/consent?workspaceId=${encodeURIComponent(workspaceId)}`, { credentials: "same-origin", cache: "no-store" })
      .then(async r => r.ok ? r.json() : null)
      .then(value => { if (active) setState(value); })
      .catch(() => { if (active) setState(null); });
    });
    return () => { active = false; cancel(); };
  }, [workspaceId]);
  async function update(optIn: boolean) {
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/plus-v2/growth/consent", { method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId, optIn }) });
      const payload = await response.json();
      if (!response.ok || !payload.ok) throw Error(payload.message || "تنظیمات ذخیره نشد.");
      setState(prev => ({ ...prev, optedIn: Boolean(payload.result?.optedIn) }));
      setMessage(optIn ? "رضایت دریافت معرفی‌های این سازنده ثبت شد." : "رضایت دریافت معرفی‌های این سازنده لغو شد.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "عملیات ناموفق بود."); }
    finally { setBusy(false); }
  }
  if (!state?.enabled || !state.following) return null;
  return <section dir="rtl" className="mx-auto my-5 w-full max-w-7xl rounded-[22px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="flex items-start gap-3"><ShieldCheck size={22} className="mt-1 shrink-0 text-violet-700"/>
      <div><h2 className="text-sm font-black text-slate-900">معرفی‌های اختصاصی سازنده</h2>
        <p className="mt-2 text-xs font-semibold leading-7 text-slate-600">اگر این سازنده را دنبال می‌کنی، می‌توانی با رضایت جداگانه معرفی‌های درون‌برنامه‌ای او را دریافت کنی. لغو رضایت در هر زمان ممکن است.</p></div>
    </div>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button type="button" disabled={busy} onClick={() => void update(!state.optedIn)}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white hover:bg-violet-800 disabled:opacity-40">
        {state.optedIn ? <BellOff size={16}/> : <BellRing size={16}/>}
        {state.optedIn ? "لغو رضایت ارسال" : "مایلم معرفی‌ها را دریافت کنم"}
      </button>
      <span className="text-xs font-bold text-slate-500">{state.optedIn ? "رضایت فعال" : "ارسال خاموش"}</span>
    </div>
    {message && <p role="status" className="mt-3 text-xs font-bold text-violet-800">{message}</p>}
  </section>;
}
