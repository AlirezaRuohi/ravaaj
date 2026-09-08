"use client";

import { Eye, EyeOff, Loader2, RefreshCw, Trash2, UserPlus, UsersRound, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import EntityContributorManager from "./EntityContributorManager";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type TeamMember = {
  id: string;
  displayName: string;
  publicTitle: string;
  status: string;
  consentAt: string | null;
  consentVisible: boolean;
  managerVisible: boolean;
  effectivelyVisible: boolean;
  publicOrder: number;
  registeredUsername: string | null;
};
type Invite = { id: string; status: string; recipient: string; accessRole: string | null; expiresAt: string; deliveryAttempts: number; teamMember: { displayName: string; publicTitle: string; status: string } };

type Props = { workspaceId: string };

export default function PublicTeamManager({ workspaceId }: Props) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ identifier: "", displayName: "", publicTitle: "", publicBio: "", portfolioUrl: "", websiteUrl: "", accessRole: "none" });

  const load = useCallback(async () => {
    const [teamResponse, inviteResponse] = await Promise.all([
      fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/public-team`, { credentials: "include", cache: "no-store" }),
      fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/invites`, { credentials: "include", cache: "no-store" }),
    ]);
    const teamData = await teamResponse.json().catch(() => ({})) as { members?: TeamMember[]; message?: string };
    const inviteData = await inviteResponse.json().catch(() => ({})) as { invites?: Invite[]; message?: string };
    if (!teamResponse.ok) throw new Error(teamData.message || "دریافت تیم عمومی ناموفق بود.");
    if (!inviteResponse.ok) throw new Error(inviteData.message || "دریافت دعوت‌ها ناموفق بود.");
    setMembers(teamData.members ?? []); setInvites(inviteData.invites ?? []);
  }, [workspaceId]);

  useEffect(() => {
    let alive = true;
    const cancel = scheduleEffectTask(async () => {
      try { await load(); } catch (error) { if (alive) setMessage(error instanceof Error ? error.message : "خطا"); }
      finally { if (alive) setLoading(false); }
    });
    return () => { alive = false; cancel(); };
  }, [load]);

  async function invite() {
    if (!form.identifier.trim() || !form.displayName.trim() || !form.publicTitle.trim()) return setMessage("ایمیل/موبایل، نام و عنوان عمومی را کامل کن.");
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/invites`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || "ساخت دعوت ناموفق بود.");
      setForm({ identifier: "", displayName: "", publicTitle: "", publicBio: "", portfolioUrl: "", websiteUrl: "", accessRole: "none" });
      await load(); setMessage("دعوت همکاری ساخته شد و فقط بعد از تأیید شخص فعال می‌شود.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطا"); }
    finally { setSaving(false); }
  }

  async function updateMember(member: TeamMember, patch: { managerVisible?: boolean; publicOrder?: number; remove?: boolean }) {
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/public-team`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memberId: member.id, ...patch }) });
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || "ویرایش عضو ناموفق بود.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطا"); }
    finally { setSaving(false); }
  }

  async function inviteAction(item: Invite, action: "resend" | "revoke") {
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/invites/${encodeURIComponent(item.id)}`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || "عملیات دعوت ناموفق بود.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطا"); }
    finally { setSaving(false); }
  }

  return <div className="space-y-4">
    <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2"><UsersRound className="h-5 w-5 text-violet-700" /><h3 className="text-base font-black">تیم عمومی سازنده</h3></div>
      <p className="mt-1 text-xs font-bold leading-6 text-slate-400">این بخش مستقل از دسترسی‌های داخلی Workspace است. نمایش هر همکار نیازمند رضایت خود او و فعال‌بودن نمایش توسط مدیر است.</p>
      {message ? <p className="mt-3 rounded-xl bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800">{message}</p> : null}
      {loading ? <div className="mt-4 flex items-center gap-2 text-xs font-black text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> در حال دریافت تیم...</div> : <>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">{members.filter((m) => m.status === "active").map((member) => <div key={member.id} className="rounded-2xl border border-slate-100 p-3">
          <div className="flex items-start justify-between gap-2"><div><strong className="text-sm font-black text-slate-900">{member.displayName}</strong><span className="mt-1 block text-xs font-bold text-slate-500">{member.publicTitle}</span></div><span className={`rounded-full px-2 py-1 text-[10px] font-black ${member.effectivelyVisible ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{member.effectivelyVisible ? "نمایش فعال" : "مخفی"}</span></div>
          {!member.consentVisible ? <p className="mt-2 text-[10px] font-bold text-amber-700">این همکار رضایت نمایش عمومی را متوقف کرده است.</p> : null}
          <div className="mt-3 flex flex-wrap items-center gap-2"><button type="button" disabled={saving || !member.consentVisible} onClick={() => void updateMember(member, { managerVisible: !member.managerVisible })} className="inline-flex h-8 items-center gap-1 rounded-lg border border-violet-100 px-2 text-[10px] font-black text-violet-700 disabled:opacity-40">{member.managerVisible ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}{member.managerVisible ? "توقف نمایش" : "نمایش"}</button><label className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-100 px-2 text-[10px] font-black text-slate-500">ترتیب<input key={member.publicOrder} type="number" min={0} max={10000} defaultValue={member.publicOrder} onBlur={(e) => { const value = Number(e.currentTarget.value); if (Number.isInteger(value) && value !== member.publicOrder) void updateMember(member, { publicOrder: value }); }} className="w-14 bg-transparent text-left outline-none" /></label><button type="button" disabled={saving} onClick={() => void updateMember(member, { remove: true })} className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-100 px-2 text-[10px] font-black text-rose-700"><Trash2 className="h-3 w-3" />حذف از تیم عمومی</button></div>
        </div>)}</div>

        <div className="mt-6 border-t border-slate-100 pt-5"><h4 className="text-sm font-black text-slate-900">دعوت همکار</h4><div className="mt-3 grid gap-2 sm:grid-cols-2"><input value={form.identifier} onChange={(e) => setForm((v) => ({ ...v, identifier: e.target.value }))} placeholder="ایمیل یا شماره موبایل" className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold outline-none" /><input value={form.displayName} onChange={(e) => setForm((v) => ({ ...v, displayName: e.target.value }))} placeholder="نام عمومی" className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold outline-none" /><input value={form.publicTitle} onChange={(e) => setForm((v) => ({ ...v, publicTitle: e.target.value }))} placeholder="عنوان؛ مثلاً طراح محصول" className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold outline-none" /><select value={form.accessRole} onChange={(e) => setForm((v) => ({ ...v, accessRole: e.target.value }))} className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold"><option value="none">فقط حضور عمومی</option><option value="content">دسترسی محتوا</option><option value="admin">دسترسی مدیر</option><option value="finance">دسترسی مالی</option></select><input value={form.portfolioUrl} onChange={(e) => setForm((v) => ({ ...v, portfolioUrl: e.target.value }))} placeholder="Portfolio (اختیاری)" dir="ltr" className="h-11 rounded-xl border border-violet-100 px-3 text-left text-sm font-bold outline-none" /><input value={form.websiteUrl} onChange={(e) => setForm((v) => ({ ...v, websiteUrl: e.target.value }))} placeholder="Website (اختیاری)" dir="ltr" className="h-11 rounded-xl border border-violet-100 px-3 text-left text-sm font-bold outline-none" /><textarea value={form.publicBio} onChange={(e) => setForm((v) => ({ ...v, publicBio: e.target.value }))} placeholder="معرفی کوتاه عمومی (اختیاری)" className="min-h-20 rounded-xl border border-violet-100 p-3 text-sm font-bold outline-none sm:col-span-2" /></div><button type="button" disabled={saving} onClick={() => void invite()} className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-60"><UserPlus className="h-4 w-4" /> ارسال دعوت همکاری</button></div>

        {invites.some((item) => item.status === "pending") ? <div className="mt-6 border-t border-slate-100 pt-5"><h4 className="text-sm font-black text-slate-900">دعوت‌های در انتظار</h4><div className="mt-3 space-y-2">{invites.filter((item) => item.status === "pending").map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3"><div><strong className="text-xs font-black text-slate-900">{item.teamMember.displayName}</strong><span dir="ltr" className="mt-1 block text-[10px] font-bold text-slate-400">{item.recipient || "کاربر رواج"}</span></div><div className="flex gap-1"><button type="button" disabled={saving} onClick={() => void inviteAction(item, "resend")} className="grid h-8 w-8 place-items-center rounded-lg bg-white text-violet-700" title="ارسال مجدد"><RefreshCw className="h-3.5 w-3.5" /></button><button type="button" disabled={saving} onClick={() => void inviteAction(item, "revoke")} className="grid h-8 w-8 place-items-center rounded-lg bg-white text-rose-700" title="لغو دعوت"><XCircle className="h-3.5 w-3.5" /></button></div></div>)}</div></div> : null}
      </>}
    </section>

    <EntityContributorManager workspaceId={workspaceId} />
  </div>;
}

// ویرایش معرفی public team: savePublicCopy
