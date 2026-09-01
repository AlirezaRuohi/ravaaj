"use client";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type Membership = { id: string; publicTitle: string; consentVisible: boolean; managerVisible: boolean; publicVisible: boolean; workspace: { displayName: string; slug: string; status: string } };
export default function OwnTeamVisibility() {
  const [rows, setRows] = useState<Membership[]>([]); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState<string | null>(null);
  const load = useCallback(async () => { const r=await fetch('/api/me/team-members',{credentials:'include',cache:'no-store'}); if(r.ok)setRows(((await r.json()) as {memberships?:Membership[]}).memberships??[]); setLoading(false); },[]);
  useEffect(()=>scheduleEffectTask(load),[load]);
  async function toggle(row: Membership){ setSaving(row.id); try { const r=await fetch(`/api/me/team-members/${encodeURIComponent(row.id)}`,{method:'PATCH',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({visible:!row.consentVisible})}); if(r.ok) await load(); } finally { setSaving(null); } }
  if(loading) return <section className="rounded-[30px] border border-violet-100 bg-white p-5"><Loader2 className="h-5 w-5 animate-spin text-violet-600" /></section>;
  if(!rows.length) return null;
  return <section className="rounded-[30px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6"><h2 className="text-base font-black text-slate-950">نمایش من در تیم‌ها</h2><p className="mt-1 text-xs font-bold leading-6 text-slate-400">حتی بعد از قبول دعوت، هر زمان بخواهی می‌توانی نمایش خودت را در صفحه سازنده متوقف کنی.</p><div className="mt-4 space-y-2">{rows.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-3"><div><strong className="block text-xs font-black">{row.workspace.displayName}</strong><span className="mt-1 block text-[11px] font-bold text-slate-500">{row.publicTitle}</span>{row.consentVisible && !row.managerVisible ? <span className="mt-1 block text-[10px] font-bold text-amber-600">مدیر فعلاً نمایش این کارت را غیرفعال کرده است.</span>:null}</div><button type="button" disabled={saving===row.id} onClick={()=>void toggle(row)} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-violet-100 px-3 text-[11px] font-black text-violet-700 disabled:opacity-50">{row.consentVisible?<EyeOff className="h-3.5 w-3.5"/>:<Eye className="h-3.5 w-3.5"/>}{row.consentVisible?'عدم نمایش':'اجازه نمایش'}</button></div>)}</div></section>;
}
