"use client";

import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { fetchDashboardJson } from "@/lib/dashboard/client-request";

type Membership = {
  id: string;
  publicTitle: string;
  consentVisible: boolean;
  managerVisible: boolean;
  publicVisible: boolean;
  workspace: { displayName: string; slug: string; status: string };
};

export default function OwnTeamVisibility() {
  const [rows, setRows] = useState<Membership[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchDashboardJson<{ memberships?: Membership[] }>("/api/me/team-members", {}, { dedupe: false });
      setRows(data.memberships ?? []);
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "دریافت اعضای تیم انجام نشد.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(load), [load]);

  async function toggle(row: Membership) {
    if (saving) return;
    setSaving(row.id);
    try {
      const data = await fetchDashboardJson<{ ok?: boolean }>(
        "/api/me/team-members/" + encodeURIComponent(row.id),
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ visible: !row.consentVisible }),
        },
        { requireOk: true },
      );
      if (data.ok === false) throw new Error("تغییر اجازه نمایش از سمت سرور تأیید نشد.");
      await load();
      showDashboardToast({ type: "success", title: "تنظیم نمایش تیم به‌روز شد" });
    } catch (error) {
      showDashboardToast({ type: "error", title: "تغییر نمایش تیم انجام نشد", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
    } finally {
      setSaving(null);
    }
  }

  if (loading && !rows.length) return (
    <section className="rounded-[30px] border border-violet-100 bg-white p-5">
      <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
    </section>
  );

  if (loadError) return (
    <section className="rounded-[24px] border border-rose-100 bg-white p-5">
      <p className="text-xs font-bold text-rose-700">{loadError}</p>
      <button type="button" onClick={() => void load()} className="mt-3 min-h-11 cursor-pointer rounded-xl bg-rose-50 px-4 text-xs font-black text-rose-700">تلاش دوباره</button>
    </section>
  );

  if (!rows.length) return null;
  return (
    <section className="rounded-[30px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-base font-black text-slate-950">نمایش من در تیم‌ها</h2>
      <p className="mt-1 text-xs font-bold leading-6 text-slate-400">بعد از قبول دعوت نیز می‌توانی نمایش خودت را در صفحه سازنده غیرفعال کنی.</p>
      <div className="mt-4 space-y-2">
        {rows.map((row) => (
          <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-3">
            <div>
              <strong className="block text-xs font-black">{row.workspace.displayName}</strong>
              <span className="mt-1 block text-[11px] font-bold text-slate-500">{row.publicTitle}</span>
              {row.consentVisible && !row.managerVisible ? <span className="mt-1 block text-[10px] font-bold text-amber-600">مدیر فعلاً نمایش این کارت را غیرفعال کرده است.</span> : null}
            </div>
            <button type="button" disabled={Boolean(saving)} onClick={() => void toggle(row)} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-violet-100 px-3 text-[11px] font-black text-violet-700 disabled:cursor-not-allowed disabled:opacity-50">
              {saving === row.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : row.consentVisible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {row.consentVisible ? "عدم نمایش" : "اجازه نمایش"}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
