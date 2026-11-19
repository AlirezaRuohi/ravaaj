"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";

import { Loader2, UsersRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

type Membership = {
  id: string;
  displayName: string;
  publicTitle: string;
  consentVisible: boolean;
  managerVisible: boolean;
  effectivelyVisible: boolean;
  workspace: { id: string; slug: string; displayName: string; status: string };
};

export default function MyTeamMembershipsPanel() {
  const [items, setItems] = useState<Membership[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const response = await fetch("/api/me/team-memberships", { credentials: "include", cache: "no-store" });
    const data = await response.json().catch(() => ({})) as { memberships?: Membership[]; message?: string };
    if (!response.ok) throw new Error(data.message || "دریافت همکاری‌ها ناموفق بود.");
    setItems(data.memberships ?? []);
  }, []);

  useEffect(() => {
    let alive = true;
    const cancel = scheduleEffectTask(async () => {
      try { await load(); } catch (error) { if (alive) setMessage(error instanceof Error ? error.message : "خطا"); }
      finally { if (alive) setLoading(false); }
    });
    return () => { alive = false; cancel(); };
  }, [load]);

  async function setVisibility(item: Membership, visible: boolean) {
    setSavingId(item.id); setMessage("");
    try {
      const response = await fetch("/api/me/team-memberships", {
        method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: item.id, visible }),
      });
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || "ثبت تغییر ناموفق بود.");
      await load();
      showDashboardToast({ type: "success", title: visible ? "نمایش عضویت فعال شد" : "نمایش عضویت متوقف شد" });
    } catch (error) {
      const text = error instanceof Error ? error.message : "تغییر نمایش عضویت انجام نشد.";
      setMessage(text);
      showDashboardToast({ type: "error", title: "تنظیم نمایش ذخیره نشد", description: text });
    }
    finally { setSavingId(null); }
  }

  if (loading) return <section className="rounded-[24px] border border-violet-100 bg-white p-5"><div className="flex items-center gap-2 text-xs font-black text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> در حال دریافت همکاری‌ها...</div></section>;
  if (message && !items.length) return <section className="rounded-[24px] border border-rose-100 bg-white p-5"><p className="text-xs font-bold text-rose-700">{message}</p><button type="button" onClick={() => void load().then(() => setMessage("")).catch((error) => setMessage(error instanceof Error ? error.message : "دوباره تلاش کن."))} className="mt-3 min-h-11 cursor-pointer rounded-xl bg-rose-50 px-4 text-xs font-black text-rose-700">تلاش دوباره</button></section>;
  if (!items.length) return null;

  return <section className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-sm">
    <div className="flex items-center gap-2"><UsersRound className="h-5 w-5 text-violet-700" /><h2 className="text-base font-black text-slate-950">نمایش من در تیم سازندگان</h2></div>
    <p className="mt-1 text-xs font-bold leading-6 text-slate-500">رضایت نمایش هر همکاری مستقل است. مدیر مجموعه نمی‌تواند بعد از توقف نمایش توسط تو، رضایت را دوباره فعال کند.</p>
    {message ? <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{message}</p> : null}
    <div className="mt-4 space-y-2">{items.map((item) => {
      const status = item.workspace.status !== "active" ? "فضای کاری موقتاً غیرفعال است" : item.effectivelyVisible ? "در صفحه سازنده نمایش داده می‌شوی" : item.consentVisible && !item.managerVisible ? "نمایش توسط مدیر مجموعه متوقف شده" : "نمایش عمومی را متوقف کرده‌ای";
      return <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-3">
        <div><strong className="block text-sm font-black text-slate-900">{item.workspace.displayName}</strong><span className="mt-0.5 block text-xs font-bold text-slate-500">{item.publicTitle} · {status}</span></div>
        <button type="button" disabled={savingId === item.id} onClick={() => void setVisibility(item, !item.consentVisible)} className="h-9 rounded-xl border border-violet-200 bg-white px-3 text-xs font-black text-violet-700 disabled:opacity-60">{savingId === item.id ? "در حال ذخیره..." : item.consentVisible ? "توقف نمایش" : "اجازه نمایش"}</button>
      </div>;
    })}</div>
  </section>;
}
