"use client";

import { ExternalLink, Eye, EyeOff, Loader2, RotateCcw, Send, UserPlus, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type TeamMember = {
  id: string;
  memberType: "registered" | "external";
  displayName: string;
  publicTitle: string;
  publicBio: string | null;
  portfolioUrl: string | null;
  websiteUrl: string | null;
  consentVisible: boolean;
  managerVisible: boolean;
  publicVisible: boolean;
  publicOrder: number;
  destination: { kind: "internal" | "portfolio" | "website"; href: string } | null;
};
type Invite = { id: string; status: string; recipient: string; accessRole: string | null; expiresAt: string; lastDeliveredAt: string | null; deliveryAttempts: number; teamMember: { displayName: string; publicTitle: string; status: string } };

export default function PublicTeamManager({ workspaceId, canAdmin }: { workspaceId: string; canAdmin: boolean }) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ identifier: "", displayName: "", publicTitle: "", publicBio: "", portfolioUrl: "", websiteUrl: "", accessRole: "none" });

  const load = useCallback(async () => {
    setLoading(true);
    const [membersResponse, invitesResponse] = await Promise.all([
      fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/members`, { cache: "no-store", credentials: "include" }),
      fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/invites`, { cache: "no-store", credentials: "include" }),
    ]);
    if (membersResponse.ok) setMembers(((await membersResponse.json()) as { members?: TeamMember[] }).members ?? []);
    if (invitesResponse.ok) setInvites(((await invitesResponse.json()) as { invites?: Invite[] }).invites ?? []);
    setLoading(false);
  }, [workspaceId]);

  useEffect(() => scheduleEffectTask(load), [load]);

  async function createInvite() {
    if (!form.identifier.trim() || !form.displayName.trim() || !form.publicTitle.trim()) return setMessage("ایمیل/موبایل، نام و عنوان عمومی الزامی‌اند.");
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/invites`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || "ارسال دعوت ناموفق بود.");
      setForm({ identifier: "", displayName: "", publicTitle: "", publicBio: "", portfolioUrl: "", websiteUrl: "", accessRole: "none" });
      setMessage("دعوت با موفقیت ثبت شد؛ نمایش عمومی فقط بعد از تأیید همکار فعال می‌شود.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطا"); }
    finally { setSaving(false); }
  }

  async function patchMember(member: TeamMember, patch: Record<string, unknown>) {
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/members/${encodeURIComponent(member.id)}`, {
        method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch),
      });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || "ذخیره تغییرات ناموفق بود.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطا"); }
    finally { setSaving(false); }
  }

  async function inviteAction(inviteId: string, action: "resend" | "revoke") {
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/invites/${encodeURIComponent(inviteId)}`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }),
      });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || "عملیات ناموفق بود.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطا"); }
    finally { setSaving(false); }
  }

  if (loading) return <div className="flex min-h-32 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-violet-600" /></div>;

  return <div className="space-y-5">
    {message ? <div className="rounded-xl border border-violet-100 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800">{message}</div> : null}

    <div>
      <h4 className="text-sm font-black text-slate-900">تیم عمومی سازنده</h4>
      <p className="mt-1 text-xs font-semibold leading-6 text-slate-400">نقش عمومی از سطح دسترسی داخلی جداست. همکار باید خودش نمایش عمومی را تأیید کند.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {members.length ? members.map((member) => <div key={member.id} className="rounded-2xl border border-slate-100 p-3">
          <div className="flex items-start justify-between gap-2"><div className="min-w-0"><strong className="block truncate text-xs font-black">{member.displayName}</strong><span className="mt-1 block text-[11px] font-bold text-slate-500">{member.publicTitle}</span></div><span className={`rounded-full px-2 py-1 text-[10px] font-black ${member.publicVisible ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{member.publicVisible ? "عمومی" : member.consentVisible ? "مخفی توسط مدیر" : "مخفی توسط همکار"}</span></div>
          <div className="mt-3 flex flex-wrap gap-2">
            {canAdmin ? <button type="button" disabled={saving || !member.consentVisible} onClick={() => void patchMember(member, { managerVisible: !member.managerVisible })} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[10px] font-black disabled:opacity-40">{member.managerVisible ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}{member.managerVisible ? "مخفی‌کردن" : "نمایش"}</button> : null}
            {member.destination ? <a href={member.destination.href} target={member.destination.kind === "internal" ? undefined : "_blank"} rel={member.destination.kind === "internal" ? undefined : "noopener noreferrer ugc nofollow"} className="inline-flex h-8 items-center gap-1 rounded-lg bg-violet-50 px-2 text-[10px] font-black text-violet-700 no-underline"><ExternalLink className="h-3 w-3" /> مشاهده</a> : null}
          </div>
        </div>) : <div className="sm:col-span-2 rounded-2xl border border-dashed border-slate-200 p-5 text-center text-xs font-bold text-slate-400">هنوز همکار تأییدشده‌ای وجود ندارد.</div>}
      </div>
    </div>

    {canAdmin ? <div className="border-t border-slate-100 pt-5">
      <div className="flex items-center gap-2"><UserPlus className="h-4 w-4 text-violet-700" /><h4 className="text-sm font-black">دعوت همکار</h4></div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2"><input value={form.identifier} onChange={(e) => setForm((v) => ({ ...v, identifier: e.target.value }))} placeholder="ایمیل یا شماره موبایل" className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold outline-none" /><input value={form.displayName} onChange={(e) => setForm((v) => ({ ...v, displayName: e.target.value }))} placeholder="نام عمومی" className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold outline-none" /><input value={form.publicTitle} onChange={(e) => setForm((v) => ({ ...v, publicTitle: e.target.value }))} placeholder="عنوان عمومی؛ مثلا طراح محصول" className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold outline-none" /><select value={form.accessRole} onChange={(e) => setForm((v) => ({ ...v, accessRole: e.target.value }))} className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold"><option value="none">بدون دسترسی داخلی</option><option value="content">Content</option><option value="finance">Finance</option><option value="admin">Admin</option></select><input value={form.portfolioUrl} onChange={(e) => setForm((v) => ({ ...v, portfolioUrl: e.target.value }))} placeholder="لینک Portfolio (اختیاری)" dir="ltr" className="h-11 rounded-xl border border-violet-100 px-3 text-left text-sm font-bold outline-none" /><input value={form.websiteUrl} onChange={(e) => setForm((v) => ({ ...v, websiteUrl: e.target.value }))} placeholder="وب‌سایت شخصی (اختیاری)" dir="ltr" className="h-11 rounded-xl border border-violet-100 px-3 text-left text-sm font-bold outline-none" /><textarea value={form.publicBio} onChange={(e) => setForm((v) => ({ ...v, publicBio: e.target.value }))} placeholder="معرفی کوتاه (اختیاری)" className="min-h-20 rounded-xl border border-violet-100 px-3 py-2 text-sm font-bold outline-none sm:col-span-2" /></div>
      <button type="button" disabled={saving} onClick={() => void createInvite()} className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-50"><Send className="h-4 w-4" /> ارسال دعوت رضایت‌محور</button>
    </div> : null}

    {canAdmin && invites.some((item) => item.status === "pending") ? <div className="border-t border-slate-100 pt-5"><h4 className="text-sm font-black">دعوت‌های در انتظار</h4><div className="mt-3 space-y-2">{invites.filter((item) => item.status === "pending").map((invite) => <div key={invite.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs"><div><strong className="font-black">{invite.teamMember.displayName}</strong><span className="mr-2 text-slate-400">{invite.recipient}</span></div><div className="flex gap-1"><button type="button" disabled={saving} onClick={() => void inviteAction(invite.id, "resend")} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-black"><RotateCcw className="h-3 w-3" /> ارسال مجدد</button><button type="button" disabled={saving} onClick={() => void inviteAction(invite.id, "revoke")} className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-100 bg-white px-2 text-[10px] font-black text-rose-600"><X className="h-3 w-3" /> لغو</button></div></div>)}</div></div> : null}
  </div>;
}
