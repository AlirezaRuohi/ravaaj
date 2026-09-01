"use client";

import Link from "next/link";
import { ArrowRight, Building2, CheckCircle2, CreditCard, ExternalLink, Loader2, Plus, Save, ShieldCheck, UserPlus, UserRound, UsersRound, WalletCards } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import WorkspaceSwitcher from "@/components/workspaces/WorkspaceSwitcher";
import PublicTeamManager from "./PublicTeamManager";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type Workspace = {
  id: string;
  type: "personal" | "organization";
  displayName: string;
  slug: string;
  avatar: string | null;
  bio: string | null;
  websiteUrl: string | null;
  role: "owner" | "admin" | "content" | "finance";
  organizationType: "startup" | "company" | "brand" | "team" | "other" | null;
  verificationStatus: "unverified" | "pending" | "verified" | "rejected" | null;
};

type WorkspaceDetail = Workspace & {
  organization?: { organizationType: Workspace["organizationType"]; industry?: string | null; city?: string | null; verificationStatus: Workspace["verificationStatus"] } | null;
  billingProfile?: BillingProfile | null;
  payoutAccounts?: PayoutAccount[];
};

type Member = { id: string; role: string; joinedAt: string; user: { id: string; name: string | null; email: string | null; phone: string | null; avatar: string | null; lastLoginAt: string | null } };
type BillingProfile = { legalName: string | null; registrationNumber: string | null; nationalId: string | null; economicCode: string | null; billingAddress: string | null; financeEmail: string | null };
type PayoutAccount = { id: string; holderName: string; iban: string; status: string; isDefault: boolean };

function orgLabel(type: Workspace["organizationType"]) {
  return type === "startup" ? "استارتاپ" : type === "company" ? "شرکت" : type === "brand" ? "برند" : type === "team" ? "تیم" : "سایر";
}

export default function WorkspaceManagementClient() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<WorkspaceDetail | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newBusiness, setNewBusiness] = useState({ displayName: "", organizationType: "startup", websiteUrl: "", industry: "" });
  const [profile, setProfile] = useState({ displayName: "", slug: "", websiteUrl: "", bio: "", organizationType: "startup", industry: "", city: "" });
  const [invite, setInvite] = useState({ identifier: "", role: "content" });
  const [inviteToken, setInviteToken] = useState("");
  const [billing, setBilling] = useState({ legalName: "", registrationNumber: "", nationalId: "", economicCode: "", billingAddress: "", financeEmail: "" });
  const [payout, setPayout] = useState({ holderName: "", iban: "" });

  const selected = useMemo(() => workspaces.find((item) => item.id === selectedId) ?? null, [workspaces, selectedId]);
  const canAdmin = selected?.role === "owner" || selected?.role === "admin";
  const canFinance = canAdmin || selected?.role === "finance";

  const loadWorkspaces = useCallback(async () => {
    const response = await fetch("/api/me/workspaces", { credentials: "include", cache: "no-store" });
    if (!response.ok) throw new Error("دریافت حساب‌ها ناموفق بود.");
    const data = await response.json() as { workspaces: Workspace[]; activeWorkspaceId: string | null };
    setWorkspaces(data.workspaces ?? []);
    setActiveId(data.activeWorkspaceId ?? null);
    setSelectedId((current) => current && data.workspaces.some((item) => item.id === current) ? current : data.activeWorkspaceId ?? data.workspaces[0]?.id ?? null);
  }, []);

  const loadDetail = useCallback(async (workspaceId: string) => {
    const [detailResponse, membersResponse] = await Promise.all([
      fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}`, { credentials: "include", cache: "no-store" }),
      fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/members`, { credentials: "include", cache: "no-store" }),
    ]);
    if (!detailResponse.ok) return;
    const data = await detailResponse.json() as { workspace: WorkspaceDetail };
    const workspace = data.workspace;
    setDetail(workspace);
    setProfile({
      displayName: workspace.displayName ?? "",
      slug: workspace.slug ?? "",
      websiteUrl: workspace.websiteUrl ?? "",
      bio: workspace.bio ?? "",
      organizationType: workspace.organization?.organizationType ?? "startup",
      industry: workspace.organization?.industry ?? "",
      city: workspace.organization?.city ?? "",
    });
    const b = workspace.billingProfile;
    setBilling({ legalName: b?.legalName ?? "", registrationNumber: b?.registrationNumber ?? "", nationalId: b?.nationalId ?? "", economicCode: b?.economicCode ?? "", billingAddress: b?.billingAddress ?? "", financeEmail: b?.financeEmail ?? "" });
    if (membersResponse.ok) {
      const memberData = await membersResponse.json() as { members?: Member[] };
      setMembers(memberData.members ?? []);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const cancel = scheduleEffectTask(async () => {
      try {
        await loadWorkspaces();
      } catch (error) {
        if (alive) setMessage(error instanceof Error ? error.message : "خطا");
      } finally {
        if (alive) setLoading(false);
      }
    });
    return () => {
      alive = false;
      cancel();
    };
  }, [loadWorkspaces]);

  useEffect(() => {
    if (!selectedId) return;
    return scheduleEffectTask(() => loadDetail(selectedId));
  }, [selectedId, loadDetail]);

  async function createBusiness() {
    if (!newBusiness.displayName.trim()) return setMessage("نام مجموعه را وارد کن.");
    setSaving(true); setMessage("");
    try {
      const response = await fetch("/api/me/workspaces", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newBusiness) });
      const data = await response.json() as { message?: string; activeWorkspaceId?: string };
      if (!response.ok) throw new Error(data.message || "ساخت مجموعه ناموفق بود.");
      await loadWorkspaces();
      if (data.activeWorkspaceId) setSelectedId(data.activeWorkspaceId);
      setCreateOpen(false);
      setNewBusiness({ displayName: "", organizationType: "startup", websiteUrl: "", industry: "" });
      setMessage("فضای کاری مجموعه ساخته شد.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطا"); } finally { setSaving(false); }
  }

  async function saveProfile() {
    if (!selectedId || !canAdmin) return;
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(selectedId)}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile) });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || "ذخیره ناموفق بود.");
      await Promise.all([loadWorkspaces(), loadDetail(selectedId)]);
      setMessage("اطلاعات حساب ذخیره شد.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطا"); } finally { setSaving(false); }
  }

  async function addMember() {
    if (!selectedId || !canAdmin || !invite.identifier.trim()) return;
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(selectedId)}/members`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(invite) });
      const data = await response.json() as { message?: string; result?: { inviteToken?: string } };
      if (!response.ok) throw new Error(data.message || "دعوت عضو ناموفق بود.");
      await loadDetail(selectedId);
      setInvite({ identifier: "", role: "content" });
      setMessage(data.result?.inviteToken ? `دعوت ساخته شد. کد دعوت: ${data.result.inviteToken}` : "عضو به تیم اضافه شد.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطا"); } finally { setSaving(false); }
  }


  async function acceptInvite() {
    if (!inviteToken.trim()) return;
    setSaving(true); setMessage("");
    try {
      const response = await fetch("/api/me/workspaces/invites", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: inviteToken.trim() }) });
      const data = await response.json() as { message?: string; workspaceId?: string; workspaceName?: string };
      if (!response.ok) throw new Error(data.message || "پذیرش دعوت ناموفق بود.");
      setInviteToken("");
      await loadWorkspaces();
      if (data.workspaceId) setSelectedId(data.workspaceId);
      setMessage(`به ${data.workspaceName || "تیم"} اضافه شدی.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطا"); } finally { setSaving(false); }
  }

  async function saveBilling() {
    if (!selectedId || !canFinance) return;
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(selectedId)}/billing`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(billing) });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || "ذخیره اطلاعات مالی ناموفق بود.");
      await loadDetail(selectedId);
      setMessage("اطلاعات صورتحساب ذخیره شد.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطا"); } finally { setSaving(false); }
  }

  async function addPayout() {
    if (!selectedId || !canFinance || !payout.holderName.trim() || !payout.iban.trim()) return;
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(selectedId)}/payout-accounts`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payout, isDefault: true }) });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || "ثبت حساب تسویه ناموفق بود.");
      await loadDetail(selectedId);
      setPayout({ holderName: "", iban: "" });
      setMessage("حساب تسویه برای بررسی ثبت شد.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "خطا"); } finally { setSaving(false); }
  }

  if (loading) return <main dir="rtl" className="grid min-h-screen place-items-center bg-[#fbf9ff]"><Loader2 className="h-8 w-8 animate-spin text-violet-700" /></main>;

  return (
    <main dir="rtl" className="min-h-screen bg-[#fbf9ff] px-4 py-6 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-col gap-4 rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-3 flex justify-start">
              <Link href="/me" className="ravaj-back-link"><ArrowRight className="h-4 w-4" />بازگشت به داشبورد</Link>
            </div>
            <p className="text-xs font-black text-violet-700">هویت و مالکیت در رواج</p>
            <h1 className="mt-1 text-2xl font-black">حساب‌ها، شرکت‌ها و تیم‌ها</h1>
            <p className="mt-2 max-w-2xl text-sm font-semibold leading-7 text-slate-500">هر فعالیت تجاری از طرف یک فضای کاری انجام می‌شود؛ ورود و امنیت همیشه متعلق به یک انسان است.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2"><WorkspaceSwitcher /></div>
        </header>

        {message ? <div className="rounded-2xl border border-violet-100 bg-violet-50 px-4 py-3 text-sm font-bold text-violet-800">{message}</div> : null}

        <section className="rounded-[24px] border border-violet-100 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><strong className="text-sm font-black">کد دعوت تیم داری؟</strong><p className="mt-1 text-[11px] font-bold text-slate-400">بعد از ورود با همان ایمیل/موبایلی که دعوت شده، کد را اینجا ثبت کن.</p></div>
            <div className="flex min-w-0 gap-2 sm:w-[420px]"><input value={inviteToken} onChange={(e) => setInviteToken(e.target.value)} placeholder="کد دعوت" dir="ltr" className="h-11 min-w-0 flex-1 rounded-xl border border-violet-100 px-3 text-left text-xs font-bold outline-none" /><button type="button" disabled={saving || !inviteToken.trim()} onClick={() => void acceptInvite()} className="h-11 shrink-0 rounded-xl bg-slate-900 px-4 text-xs font-black text-white disabled:opacity-50">پیوستن به تیم</button></div>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[300px_1fr]">
          <aside className="space-y-3 rounded-[28px] border border-violet-100 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between"><strong className="text-sm font-black">حساب‌های من</strong><button type="button" onClick={() => setCreateOpen((v) => !v)} className="grid h-9 w-9 place-items-center rounded-xl bg-violet-700 text-white"><Plus className="h-4 w-4" /></button></div>
            {workspaces.map((item) => (
              <button key={item.id} type="button" onClick={() => setSelectedId(item.id)} className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-right transition ${selectedId === item.id ? "border-violet-300 bg-violet-50" : "border-slate-100 bg-white hover:bg-slate-50"}`}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">{item.type === "organization" ? <Building2 className="h-5 w-5" /> : <UserRound className="h-5 w-5" />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-black">{item.displayName}</span><span className="block text-[11px] font-bold text-slate-400">{item.type === "organization" ? orgLabel(item.organizationType) : "حساب شخصی"} · {item.role}</span></span>
                {activeId === item.id ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : null}
              </button>
            ))}
            {createOpen ? <div className="space-y-2 rounded-2xl border border-violet-100 bg-violet-50/40 p-3"><input value={newBusiness.displayName} onChange={(e) => setNewBusiness((v) => ({ ...v, displayName: e.target.value }))} placeholder="نام مجموعه" className="h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none" /><select value={newBusiness.organizationType} onChange={(e) => setNewBusiness((v) => ({ ...v, organizationType: e.target.value }))} className="h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold"><option value="startup">استارتاپ</option><option value="company">شرکت</option><option value="brand">برند</option><option value="team">تیم</option><option value="other">سایر</option></select><input value={newBusiness.websiteUrl} onChange={(e) => setNewBusiness((v) => ({ ...v, websiteUrl: e.target.value }))} placeholder="وب‌سایت (اختیاری)" dir="ltr" className="h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-left text-sm font-bold outline-none" /><input value={newBusiness.industry} onChange={(e) => setNewBusiness((v) => ({ ...v, industry: e.target.value }))} placeholder="حوزه فعالیت" className="h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none" /><button type="button" disabled={saving} onClick={() => void createBusiness()} className="h-11 w-full rounded-xl bg-violet-700 text-sm font-black text-white disabled:opacity-60">ساخت فضای کاری</button></div> : null}
          </aside>

          {selected && detail ? <div className="space-y-4">
            <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2"><h2 className="text-xl font-black">{detail.displayName}</h2>{detail.organization?.verificationStatus === "verified" ? <ShieldCheck className="h-5 w-5 text-emerald-600" /> : null}</div><p className="mt-1 text-xs font-bold text-slate-400">مالکیت محتوا و خریدهای تجاری این حساب</p></div><Link href={`/makers/${encodeURIComponent(detail.slug)}`} className="inline-flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 no-underline"><ExternalLink className="h-4 w-4" /> صفحه عمومی</Link></div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2"><Field label="نام نمایشی" value={profile.displayName} onChange={(v) => setProfile((p) => ({ ...p, displayName: v }))} disabled={!canAdmin} /><Field label="شناسه عمومی" value={profile.slug} onChange={(v) => setProfile((p) => ({ ...p, slug: v }))} disabled={!canAdmin} dir="ltr" /><Field label="وب‌سایت" value={profile.websiteUrl} onChange={(v) => setProfile((p) => ({ ...p, websiteUrl: v }))} disabled={!canAdmin} dir="ltr" /><Field label="حوزه فعالیت" value={profile.industry} onChange={(v) => setProfile((p) => ({ ...p, industry: v }))} disabled={!canAdmin || selected.type === "personal"} /><div className="sm:col-span-2"><label className="mb-1.5 block text-xs font-black">معرفی</label><textarea value={profile.bio} onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))} disabled={!canAdmin} className="min-h-24 w-full rounded-2xl border border-violet-100 px-3 py-2 text-sm font-semibold outline-none disabled:bg-slate-50" /></div></div>
              {canAdmin ? <button type="button" disabled={saving} onClick={() => void saveProfile()} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-black text-white disabled:opacity-60"><Save className="h-4 w-4" /> ذخیره پروفایل</button> : null}
            </section>

            {selected.type === "organization" ? <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm"><div className="flex items-center gap-2"><UsersRound className="h-5 w-5 text-violet-700" /><h3 className="text-base font-black">دسترسی‌های داخلی تیم</h3></div><div className="mt-4 grid gap-2 sm:grid-cols-2">{members.map((member) => <div key={member.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 p-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-50"><UserRound className="h-4 w-4" /></span><span className="min-w-0 flex-1"><strong className="block truncate text-xs font-black">{member.user.name || member.user.email || member.user.phone || "عضو تیم"}</strong><span className="text-[10px] font-bold text-slate-400">{member.role}</span></span></div>)}</div>{canAdmin ? <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_150px_auto]"><input value={invite.identifier} onChange={(e) => setInvite((v) => ({ ...v, identifier: e.target.value }))} placeholder="ایمیل یا شماره موبایل" className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold outline-none" /><select value={invite.role} onChange={(e) => setInvite((v) => ({ ...v, role: e.target.value }))} className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold"><option value="admin">Admin</option><option value="content">Content</option><option value="finance">Finance</option></select><button type="button" onClick={() => void addMember()} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-black text-white"><UserPlus className="h-4 w-4" /> دعوت دسترسی</button></div> : null}</section> : null}

            {canAdmin ? <PublicTeamManager workspaceId={selected.id} /> : null}

            {canFinance ? <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm"><div className="flex items-center gap-2"><CreditCard className="h-5 w-5 text-violet-700" /><h3 className="text-base font-black">صورتحساب و تسویه</h3></div><p className="mt-1 text-xs font-semibold text-slate-400">این اطلاعات فقط هنگام استفاده از قابلیت‌های مالی لازم است.</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><Field label="نام حقوقی / صاحب صورتحساب" value={billing.legalName} onChange={(v) => setBilling((b) => ({ ...b, legalName: v }))} /><Field label="شناسه ملی" value={billing.nationalId} onChange={(v) => setBilling((b) => ({ ...b, nationalId: v }))} dir="ltr" /><Field label="شماره ثبت" value={billing.registrationNumber} onChange={(v) => setBilling((b) => ({ ...b, registrationNumber: v }))} dir="ltr" /><Field label="ایمیل مالی" value={billing.financeEmail} onChange={(v) => setBilling((b) => ({ ...b, financeEmail: v }))} dir="ltr" /></div><button type="button" onClick={() => void saveBilling()} className="mt-3 h-11 rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-700">ذخیره اطلاعات صورتحساب</button><div className="mt-5 border-t border-slate-100 pt-4"><div className="flex items-center gap-2"><WalletCards className="h-4 w-4 text-violet-700" /><strong className="text-sm font-black">حساب تسویه</strong></div>{detail.payoutAccounts?.map((account) => <div key={account.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 p-3 text-xs font-bold"><span>{account.holderName} · {account.iban}</span><span className="text-slate-400">{account.status}{account.isDefault ? " · پیش‌فرض" : ""}</span></div>)}<div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><input value={payout.holderName} onChange={(e) => setPayout((v) => ({ ...v, holderName: e.target.value }))} placeholder="نام صاحب حساب" className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold outline-none" /><input value={payout.iban} onChange={(e) => setPayout((v) => ({ ...v, iban: e.target.value }))} placeholder="IR..." dir="ltr" className="h-11 rounded-xl border border-violet-100 px-3 text-left text-sm font-bold outline-none" /><button type="button" onClick={() => void addPayout()} className="h-11 rounded-xl bg-violet-700 px-4 text-xs font-black text-white">ثبت برای بررسی</button></div></div></section> : null}

            <section className="grid gap-3 sm:grid-cols-3"><RevenueLink href="/me/revenue?view=promotions" icon={Building2} title="Promotion" text="افزایش دیده‌شدن محصولات" /><RevenueLink href="/me/revenue?view=pro" icon={CreditCard} title="Ravaj Pro" text="ابزار رشد و تحلیل پیشرفته" /><RevenueLink href="/me/revenue?view=insights" icon={WalletCards} title="B2B Insights" text="بینش تجمیعی تقاضای بازار" /></section>
          </div> : null}
        </section>
      </div>
    </main>
  );
}

function Field({ label, value, onChange, disabled, dir = "rtl" }: { label: string; value: string; onChange: (value: string) => void; disabled?: boolean; dir?: "rtl" | "ltr" }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-black">{label}</span><input value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} dir={dir} className={`h-11 w-full rounded-2xl border border-violet-100 px-3 text-sm font-bold outline-none focus:border-violet-300 disabled:bg-slate-50 ${dir === "ltr" ? "text-left" : "text-right"}`} /></label>;
}

function RevenueLink({ href, icon: Icon, title, text }: { href: string; icon: typeof Building2; title: string; text: string }) {
  return <Link href={href} className="rounded-[24px] border border-violet-100 bg-white p-4 no-underline shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200"><Icon className="h-5 w-5 text-violet-700" /><strong className="mt-3 block text-sm font-black text-slate-900">{title}</strong><span className="mt-1 block text-xs font-semibold leading-6 text-slate-400">{text}</span></Link>;
}
