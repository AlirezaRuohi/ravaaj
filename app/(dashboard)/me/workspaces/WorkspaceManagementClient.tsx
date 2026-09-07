"use client";

import Link from "next/link";
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  ExternalLink,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  UserPlus,
  UserRound,
  UsersRound,
  WalletCards,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import PublicTeamManager from "./PublicTeamManager";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import {
  workspaceCapabilityLabels,
  workspaceOrganizationLabel,
  workspaceRelationshipLabel,
  workspaceRoleLabel,
  type WorkspaceIdentityCapabilities,
  type WorkspaceIdentityRelationship,
  type WorkspaceIdentityRole,
} from "@/lib/workspaces/identity";

type Workspace = {
  id: string;
  type: "personal" | "organization";
  displayName: string;
  slug: string;
  avatar: string | null;
  bio: string | null;
  websiteUrl: string | null;
  role: WorkspaceIdentityRole;
  organizationType: "startup" | "company" | "brand" | "team" | "other" | null;
  verificationStatus: "unverified" | "pending" | "verified" | "rejected" | null;
  relationship: WorkspaceIdentityRelationship;
  capabilities: WorkspaceIdentityCapabilities;
};

type WorkspaceDetail = Omit<Workspace, "relationship" | "capabilities"> & {
  organization?: {
    organizationType: Workspace["organizationType"];
    industry?: string | null;
    city?: string | null;
    verificationStatus: Workspace["verificationStatus"];
  } | null;
  billingProfile?: BillingProfile | null;
  payoutAccounts?: PayoutAccount[];
};

type Member = {
  id: string;
  role: string;
  joinedAt: string;
  user: {
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    avatar: string | null;
    lastLoginAt: string | null;
  };
};

type BillingProfile = {
  legalName: string | null;
  registrationNumber: string | null;
  nationalId: string | null;
  economicCode: string | null;
  billingAddress: string | null;
  financeEmail: string | null;
};

type PayoutAccount = {
  id: string;
  holderName: string;
  iban: string;
  status: string;
  isDefault: boolean;
};

function relationshipIcon(relationship: WorkspaceIdentityRelationship) {
  if (relationship === "personal") return UserRound;
  if (relationship === "owned") return Crown;
  return BriefcaseBusiness;
}

export default function WorkspaceManagementClient() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<WorkspaceDetail | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newBusiness, setNewBusiness] = useState({ displayName: "", organizationType: "startup", websiteUrl: "", industry: "" });
  const [profile, setProfile] = useState({ displayName: "", slug: "", websiteUrl: "", bio: "", organizationType: "startup", industry: "", city: "" });
  const [invite, setInvite] = useState({ identifier: "", role: "content" });
  const [inviteToken, setInviteToken] = useState("");
  const [billing, setBilling] = useState({ legalName: "", registrationNumber: "", nationalId: "", economicCode: "", billingAddress: "", financeEmail: "" });
  const [payout, setPayout] = useState({ holderName: "", iban: "" });

  const selected = useMemo(() => workspaces.find((item) => item.id === selectedId) ?? null, [workspaces, selectedId]);
  const activeWorkspace = useMemo(() => workspaces.find((item) => item.id === activeId) ?? null, [workspaces, activeId]);
  const personalWorkspaces = useMemo(() => workspaces.filter((item) => item.relationship === "personal"), [workspaces]);
  const ownedWorkspaces = useMemo(() => workspaces.filter((item) => item.relationship === "owned"), [workspaces]);
  const collaborationWorkspaces = useMemo(() => workspaces.filter((item) => item.relationship === "collaborating"), [workspaces]);
  const canAdmin = Boolean(selected?.capabilities.manageSettings);
  const canFinance = Boolean(selected?.capabilities.manageFinance);

  const loadWorkspaces = useCallback(async () => {
    const response = await fetch("/api/me/workspaces", { credentials: "include", cache: "no-store" });
    if (!response.ok) throw new Error("دریافت حساب‌ها و مجموعه‌ها ناموفق بود.");
    const data = await response.json() as { workspaces: Workspace[]; activeWorkspaceId: string | null };
    const nextWorkspaces = data.workspaces ?? [];
    setWorkspaces(nextWorkspaces);
    setActiveId(data.activeWorkspaceId ?? null);
    setSelectedId((current) => current && nextWorkspaces.some((item) => item.id === current)
      ? current
      : data.activeWorkspaceId ?? nextWorkspaces[0]?.id ?? null);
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
    setBilling({
      legalName: b?.legalName ?? "",
      registrationNumber: b?.registrationNumber ?? "",
      nationalId: b?.nationalId ?? "",
      economicCode: b?.economicCode ?? "",
      billingAddress: b?.billingAddress ?? "",
      financeEmail: b?.financeEmail ?? "",
    });
    if (membersResponse.ok) {
      const memberData = await membersResponse.json() as { members?: Member[] };
      setMembers(memberData.members ?? []);
    } else {
      setMembers([]);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const cancel = scheduleEffectTask(async () => {
      try {
        await loadWorkspaces();
      } catch (error) {
        if (alive) setMessage(error instanceof Error ? error.message : "خطا در دریافت هویت‌های فعالیت.");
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
    setDetail(null);
    setMembers([]);
    return scheduleEffectTask(() => loadDetail(selectedId));
  }, [selectedId, loadDetail]);

  async function switchActiveIdentity(workspace: Workspace) {
    if (workspace.id === activeId) {
      setSelectedId(workspace.id);
      return;
    }
    setSwitchingId(workspace.id);
    setMessage("");
    try {
      const response = await fetch("/api/me/workspaces/active", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: workspace.id }),
      });
      const data = await response.json() as { message?: string; activeWorkspaceId?: string };
      if (!response.ok) throw new Error(data.message || "تغییر هویت فعال ناموفق بود.");
      const nextActiveId = data.activeWorkspaceId ?? workspace.id;
      setActiveId(nextActiveId);
      setSelectedId(workspace.id);
      window.dispatchEvent(new CustomEvent("ravaj:workspace-changed", { detail: { workspaceId: nextActiveId } }));
      setMessage(`هویت فعال به «${workspace.displayName}» تغییر کرد. فعالیت‌های جدید از طرف این هویت ثبت می‌شوند.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تغییر هویت فعال ناموفق بود.");
    } finally {
      setSwitchingId(null);
    }
  }

  async function createBusiness() {
    if (!newBusiness.displayName.trim()) return setMessage("نام مجموعه را وارد کن.");
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/me/workspaces", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newBusiness),
      });
      const data = await response.json() as { message?: string; workspace?: { id?: string } };
      if (!response.ok) throw new Error(data.message || "ساخت مجموعه ناموفق بود.");
      await loadWorkspaces();
      if (data.workspace?.id) setSelectedId(data.workspace.id);
      setCreateOpen(false);
      setNewBusiness({ displayName: "", organizationType: "startup", websiteUrl: "", industry: "" });
      setMessage("مجموعه ساخته شد. برای فعالیت از طرف آن، دکمه «فعالیت با این هویت» را بزن.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ساخت مجموعه ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  async function saveProfile() {
    if (!selectedId || !canAdmin) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(selectedId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || "ذخیره ناموفق بود.");
      await Promise.all([loadWorkspaces(), loadDetail(selectedId)]);
      setMessage("اطلاعات این هویت ذخیره شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ذخیره ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  async function addMember() {
    if (!selectedId || !selected?.capabilities.manageMembers || !invite.identifier.trim()) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(selectedId)}/members`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(invite),
      });
      const data = await response.json() as { message?: string; result?: { inviteToken?: string } };
      if (!response.ok) throw new Error(data.message || "دعوت عضو ناموفق بود.");
      await loadDetail(selectedId);
      setInvite({ identifier: "", role: "content" });
      setMessage(data.result?.inviteToken ? `دعوت ساخته شد. کد دعوت: ${data.result.inviteToken}` : "عضو به مجموعه اضافه شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "دعوت عضو ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  async function acceptInvite() {
    if (!inviteToken.trim()) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/me/workspaces/invites", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: inviteToken.trim() }),
      });
      const data = await response.json() as { message?: string; workspaceId?: string; workspaceName?: string };
      if (!response.ok) throw new Error(data.message || "پذیرش دعوت ناموفق بود.");
      setInviteToken("");
      await loadWorkspaces();
      if (data.workspaceId) setSelectedId(data.workspaceId);
      setMessage(`به ${data.workspaceName || "مجموعه"} اضافه شدی. عضویت جدید به‌تنهایی هویت فعال را تغییر نمی‌دهد.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "پذیرش دعوت ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  async function saveBilling() {
    if (!selectedId || !canFinance) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(selectedId)}/billing`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(billing),
      });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || "ذخیره اطلاعات مالی ناموفق بود.");
      await loadDetail(selectedId);
      setMessage("اطلاعات صورتحساب ذخیره شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ذخیره اطلاعات مالی ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  async function addPayout() {
    if (!selectedId || !canFinance || !payout.holderName.trim() || !payout.iban.trim()) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(selectedId)}/payout-accounts`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payout, isDefault: true }),
      });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || "ثبت حساب تسویه ناموفق بود.");
      await loadDetail(selectedId);
      setPayout({ holderName: "", iban: "" });
      setMessage("حساب تسویه برای بررسی ثبت شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ثبت حساب تسویه ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <main dir="rtl" className="grid min-h-screen place-items-center bg-[#fbf9ff]"><Loader2 className="h-8 w-8 animate-spin text-violet-700" /></main>;
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#fbf9ff] px-4 py-6 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm">
          <div className="mb-3 flex justify-start">
            <Link href="/me" className="ravaj-back-link"><ArrowRight className="h-4 w-4" />بازگشت به داشبورد</Link>
          </div>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-black text-violet-700">هویت فعالیت</p>
              <h1 className="mt-1 text-2xl font-black sm:text-3xl">حساب‌ها و مجموعه‌ها</h1>
              <p className="mt-2 max-w-3xl text-sm font-semibold leading-7 text-slate-500">
                ورود و امنیت همیشه متعلق به خود توست. «هویت فعال» فقط تعیین می‌کند محصول، نیاز، همراهی و فعالیت‌های جدید به نام کدام حساب، شرکت یا تیم ثبت شوند.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center sm:min-w-[360px]">
              <Metric label="مجموعه‌های من" value={ownedWorkspaces.length} />
              <Metric label="همکاری‌ها" value={collaborationWorkspaces.length} />
              <Metric label="همه هویت‌ها" value={workspaces.length} />
            </div>
          </div>
        </header>

        {activeWorkspace ? (
          <section className="rounded-[28px] border border-emerald-100 bg-gradient-to-l from-emerald-50 via-white to-violet-50 p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-emerald-700 shadow-sm"><CheckCircle2 className="h-6 w-6" /></span>
                <div className="min-w-0">
                  <p className="text-[11px] font-black text-emerald-700">هویت فعال الان</p>
                  <h2 className="mt-1 truncate text-lg font-black text-slate-900">{activeWorkspace.displayName}</h2>
                  <p className="mt-1 text-xs font-bold text-slate-500">
                    {workspaceRelationshipLabel(activeWorkspace.relationship)} · {workspaceRoleLabel(activeWorkspace.role)}
                  </p>
                </div>
              </div>
              <p className="max-w-xl text-xs font-semibold leading-6 text-slate-500">
                فعالیت‌های جدیدی که هویت سازمانی دارند از طرف این حساب ثبت می‌شوند. تغییر این انتخاب، حساب ورود یا عضویت‌های دیگر تو را تغییر نمی‌دهد.
              </p>
            </div>
          </section>
        ) : null}

        {message ? <div className="rounded-2xl border border-violet-100 bg-violet-50 px-4 py-3 text-sm font-bold leading-6 text-violet-800">{message}</div> : null}

        <section className="rounded-[24px] border border-violet-100 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <strong className="text-sm font-black">برای یک شرکت یا تیم دعوت شده‌ای؟</strong>
              <p className="mt-1 text-[11px] font-bold text-slate-400">بعد از ورود با همان ایمیل یا موبایل دعوت‌شده، کد را ثبت کن. عضویت جدید خودکار هویت فعال نمی‌شود.</p>
            </div>
            <div className="flex min-w-0 gap-2 sm:w-[420px]">
              <input value={inviteToken} onChange={(event) => setInviteToken(event.target.value)} placeholder="کد دعوت" dir="ltr" className="h-11 min-w-0 flex-1 rounded-xl border border-violet-100 px-3 text-left text-xs font-bold outline-none" />
              <button type="button" disabled={saving || !inviteToken.trim()} onClick={() => void acceptInvite()} className="h-11 shrink-0 rounded-xl bg-slate-900 px-4 text-xs font-black text-white disabled:opacity-50">پیوستن</button>
            </div>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[340px_1fr]">
          <aside className="space-y-4 rounded-[28px] border border-violet-100 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <strong className="text-sm font-black">هویت‌های فعالیت من</strong>
                <p className="mt-1 text-[10px] font-bold text-slate-400">برای مدیریت، یک هویت را انتخاب کن؛ فعال‌سازی جداگانه و صریح است.</p>
              </div>
              <button type="button" onClick={() => setCreateOpen((value) => !value)} aria-label="ساخت مجموعه جدید" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-700 text-white"><Plus className="h-4 w-4" /></button>
            </div>

            <IdentityGroup
              title="حساب شخصی"
              description="هویت خودت در رواج"
              items={personalWorkspaces}
              selectedId={selectedId}
              activeId={activeId}
              switchingId={switchingId}
              onSelect={setSelectedId}
              onActivate={switchActiveIdentity}
            />
            <IdentityGroup
              title="مجموعه‌های من"
              description="شرکت‌ها و تیم‌هایی که مالکشان هستی"
              items={ownedWorkspaces}
              selectedId={selectedId}
              activeId={activeId}
              switchingId={switchingId}
              onSelect={setSelectedId}
              onActivate={switchActiveIdentity}
            />
            <IdentityGroup
              title="همکاری‌های من"
              description="مجموعه‌هایی که با نقش مشخص در آن‌ها کار می‌کنی"
              items={collaborationWorkspaces}
              selectedId={selectedId}
              activeId={activeId}
              switchingId={switchingId}
              onSelect={setSelectedId}
              onActivate={switchActiveIdentity}
            />

            {createOpen ? (
              <div className="space-y-2 rounded-2xl border border-violet-100 bg-violet-50/40 p-3">
                <p className="text-xs font-black text-violet-800">ساخت مجموعه جدید</p>
                <input value={newBusiness.displayName} onChange={(event) => setNewBusiness((value) => ({ ...value, displayName: event.target.value }))} placeholder="نام مجموعه" className="h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none" />
                <select value={newBusiness.organizationType} onChange={(event) => setNewBusiness((value) => ({ ...value, organizationType: event.target.value }))} className="h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold">
                  <option value="startup">استارتاپ</option><option value="company">شرکت</option><option value="brand">برند</option><option value="team">تیم</option><option value="other">مجموعه</option>
                </select>
                <input value={newBusiness.websiteUrl} onChange={(event) => setNewBusiness((value) => ({ ...value, websiteUrl: event.target.value }))} placeholder="وب‌سایت (اختیاری)" dir="ltr" className="h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-left text-sm font-bold outline-none" />
                <input value={newBusiness.industry} onChange={(event) => setNewBusiness((value) => ({ ...value, industry: event.target.value }))} placeholder="حوزه فعالیت" className="h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold outline-none" />
                <button type="button" disabled={saving} onClick={() => void createBusiness()} className="h-11 w-full rounded-xl bg-violet-700 text-sm font-black text-white disabled:opacity-60">ساخت مجموعه</button>
              </div>
            ) : null}
          </aside>

          {selected ? (
            <div className="space-y-4">
              <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-black">{selected.displayName}</h2>
                      {selected.verificationStatus === "verified" ? <ShieldCheck className="h-5 w-5 text-emerald-600" /> : null}
                      {activeId === selected.id ? <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black text-emerald-700">هویت فعال</span> : null}
                    </div>
                    <p className="mt-1 text-xs font-bold text-slate-400">
                      {selected.type === "organization" ? workspaceOrganizationLabel(selected.organizationType) : "حساب شخصی"} · {workspaceRoleLabel(selected.role)}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {workspaceCapabilityLabels(selected.capabilities).map((label) => <span key={label} className="rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-black text-slate-500">{label}</span>)}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeId !== selected.id ? (
                      <button type="button" disabled={Boolean(switchingId)} onClick={() => void switchActiveIdentity(selected)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-violet-700 px-3 text-xs font-black text-white disabled:opacity-60">
                        {switchingId === selected.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}فعالیت با این هویت
                      </button>
                    ) : null}
                    <Link href={`/makers/${encodeURIComponent(selected.slug)}`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-violet-50 px-3 text-xs font-black text-violet-700 no-underline"><ExternalLink className="h-4 w-4" />صفحه عمومی</Link>
                  </div>
                </div>
                <p className="mt-4 rounded-2xl bg-slate-50 px-3 py-3 text-xs font-semibold leading-6 text-slate-500">
                  {selected.relationship === "collaborating"
                    ? `در این مجموعه نقش «${workspaceRoleLabel(selected.role)}» داری. دسترسی‌ها از عضویت واقعی سمت سرور می‌آیند و با انتخاب هویت قابل افزایش نیستند.`
                    : selected.relationship === "owned"
                      ? "مالک این مجموعه هستی؛ مدیریت اعضا، محتوا، تنظیمات و امور مالی طبق دسترسی مالک انجام می‌شود."
                      : "این هویت شخصی توست و همیشه مستقل از شرکت‌ها و تیم‌هایی که در آن‌ها عضو هستی باقی می‌ماند."}
                </p>
              </section>

              {!detail || detail.id !== selected.id ? (
                <section className="grid min-h-48 place-items-center rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm"><Loader2 className="h-6 w-6 animate-spin text-violet-700" /></section>
              ) : (
                <>
                  <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm">
                    <div className="flex items-center gap-2"><Building2 className="h-5 w-5 text-violet-700" /><h3 className="text-base font-black">مشخصات این هویت</h3></div>
                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      <Field label="نام نمایشی" value={profile.displayName} onChange={(value) => setProfile((current) => ({ ...current, displayName: value }))} disabled={!canAdmin} />
                      <Field label="شناسه عمومی" value={profile.slug} onChange={(value) => setProfile((current) => ({ ...current, slug: value }))} disabled={!canAdmin} dir="ltr" />
                      <Field label="وب‌سایت" value={profile.websiteUrl} onChange={(value) => setProfile((current) => ({ ...current, websiteUrl: value }))} disabled={!canAdmin} dir="ltr" />
                      <Field label="حوزه فعالیت" value={profile.industry} onChange={(value) => setProfile((current) => ({ ...current, industry: value }))} disabled={!canAdmin || selected.type === "personal"} />
                      <div className="sm:col-span-2"><label className="mb-1.5 block text-xs font-black">معرفی</label><textarea value={profile.bio} onChange={(event) => setProfile((current) => ({ ...current, bio: event.target.value }))} disabled={!canAdmin} className="min-h-24 w-full rounded-2xl border border-violet-100 px-3 py-2 text-sm font-semibold outline-none disabled:bg-slate-50" /></div>
                    </div>
                    {canAdmin ? <button type="button" disabled={saving} onClick={() => void saveProfile()} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-black text-white disabled:opacity-60"><Save className="h-4 w-4" />ذخیره مشخصات</button> : null}
                  </section>

                  {selected.type === "organization" ? (
                    <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm">
                      <div className="flex items-center gap-2"><UsersRound className="h-5 w-5 text-violet-700" /><h3 className="text-base font-black">اعضا و نقش‌ها</h3></div>
                      <p className="mt-1 text-xs font-semibold text-slate-400">هر نفر می‌تواند در مجموعه‌های مختلف نقش متفاوت داشته باشد؛ نقش این مجموعه روی بقیه عضویت‌ها اثری ندارد.</p>
                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        {members.map((member) => (
                          <div key={member.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 p-3">
                            <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-50"><UserRound className="h-4 w-4" /></span>
                            <span className="min-w-0 flex-1"><strong className="block truncate text-xs font-black">{member.user.name || member.user.email || member.user.phone || "عضو مجموعه"}</strong><span className="text-[10px] font-bold text-slate-400">{workspaceRoleLabel(member.role)}</span></span>
                          </div>
                        ))}
                      </div>
                      {selected.capabilities.manageMembers ? (
                        <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_170px_auto]">
                          <input value={invite.identifier} onChange={(event) => setInvite((value) => ({ ...value, identifier: event.target.value }))} placeholder="ایمیل یا شماره موبایل" className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold outline-none" />
                          <select value={invite.role} onChange={(event) => setInvite((value) => ({ ...value, role: event.target.value }))} className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold"><option value="admin">مدیر</option><option value="content">مسئول محتوا</option><option value="finance">مسئول مالی</option></select>
                          <button type="button" disabled={saving || !invite.identifier.trim()} onClick={() => void addMember()} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-black text-white disabled:opacity-60"><UserPlus className="h-4 w-4" />دعوت عضو</button>
                        </div>
                      ) : null}
                    </section>
                  ) : null}

                  {canAdmin ? <PublicTeamManager workspaceId={selected.id} /> : null}

                  {canFinance ? (
                    <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm">
                      <div className="flex items-center gap-2"><CreditCard className="h-5 w-5 text-violet-700" /><h3 className="text-base font-black">صورتحساب و تسویه</h3></div>
                      <p className="mt-1 text-xs font-semibold text-slate-400">این اطلاعات به همین هویت تعلق دارد و با حساب‌ها یا مجموعه‌های دیگر مخلوط نمی‌شود.</p>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <Field label="نام حقوقی / صاحب صورتحساب" value={billing.legalName} onChange={(value) => setBilling((current) => ({ ...current, legalName: value }))} />
                        <Field label="شناسه ملی" value={billing.nationalId} onChange={(value) => setBilling((current) => ({ ...current, nationalId: value }))} dir="ltr" />
                        <Field label="شماره ثبت" value={billing.registrationNumber} onChange={(value) => setBilling((current) => ({ ...current, registrationNumber: value }))} dir="ltr" />
                        <Field label="ایمیل مالی" value={billing.financeEmail} onChange={(value) => setBilling((current) => ({ ...current, financeEmail: value }))} dir="ltr" />
                      </div>
                      <button type="button" disabled={saving} onClick={() => void saveBilling()} className="mt-3 h-11 rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-700 disabled:opacity-60">ذخیره اطلاعات صورتحساب</button>
                      <div className="mt-5 border-t border-slate-100 pt-4">
                        <div className="flex items-center gap-2"><WalletCards className="h-4 w-4 text-violet-700" /><strong className="text-sm font-black">حساب تسویه</strong></div>
                        {detail.payoutAccounts?.map((account) => <div key={account.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 p-3 text-xs font-bold"><span>{account.holderName} · {account.iban}</span><span className="text-slate-400">{account.status}{account.isDefault ? " · پیش‌فرض" : ""}</span></div>)}
                        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                          <input value={payout.holderName} onChange={(event) => setPayout((value) => ({ ...value, holderName: event.target.value }))} placeholder="نام صاحب حساب" className="h-11 rounded-xl border border-violet-100 px-3 text-sm font-bold outline-none" />
                          <input value={payout.iban} onChange={(event) => setPayout((value) => ({ ...value, iban: event.target.value }))} placeholder="IR..." dir="ltr" className="h-11 rounded-xl border border-violet-100 px-3 text-left text-sm font-bold outline-none" />
                          <button type="button" disabled={saving} onClick={() => void addPayout()} className="h-11 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-60">ثبت برای بررسی</button>
                        </div>
                      </div>
                    </section>
                  ) : null}

                  <section className="grid gap-3 sm:grid-cols-3">
                    <RevenueLink href="/me/revenue?view=promotions" icon={Building2} title="Promotion" text="افزایش دیده‌شدن محصولات" />
                    <RevenueLink href="/me/revenue?view=pro" icon={CreditCard} title="Ravaj Pro" text="ابزار رشد و تحلیل پیشرفته" />
                    <RevenueLink href="/me/revenue?view=insights" icon={WalletCards} title="B2B Insights" text="بینش تجمیعی تقاضای بازار" />
                  </section>
                </>
              )}
            </div>
          ) : (
            <section className="rounded-[28px] border border-dashed border-violet-200 bg-white p-8 text-center text-sm font-bold text-slate-400">هویتی برای نمایش پیدا نشد.</section>
          )}
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded-2xl bg-slate-50 px-3 py-3"><strong className="block text-lg font-black text-slate-900">{value.toLocaleString("fa-IR")}</strong><span className="mt-1 block text-[10px] font-black text-slate-400">{label}</span></div>;
}

function IdentityGroup({
  title,
  description,
  items,
  selectedId,
  activeId,
  switchingId,
  onSelect,
  onActivate,
}: {
  title: string;
  description: string;
  items: Workspace[];
  selectedId: string | null;
  activeId: string | null;
  switchingId: string | null;
  onSelect: (workspaceId: string) => void;
  onActivate: (workspace: Workspace) => Promise<void>;
}) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className="px-1"><p className="text-xs font-black text-slate-700">{title}</p><p className="mt-0.5 text-[10px] font-bold text-slate-400">{description}</p></div>
      {items.map((workspace) => {
        const Icon = relationshipIcon(workspace.relationship);
        const active = workspace.id === activeId;
        const selected = workspace.id === selectedId;
        return (
          <div key={workspace.id} className={`rounded-2xl border p-2 transition ${selected ? "border-violet-300 bg-violet-50" : "border-slate-100 bg-white hover:border-violet-100"}`}>
            <button type="button" onClick={() => onSelect(workspace.id)} className="flex w-full items-center gap-3 p-1 text-right">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? "bg-emerald-50 text-emerald-700" : "bg-violet-50 text-violet-700"}`}><Icon className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-black text-slate-900">{workspace.displayName}</span><span className="mt-1 block truncate text-[10px] font-bold text-slate-400">{workspace.type === "organization" ? workspaceOrganizationLabel(workspace.organizationType) : "حساب شخصی"} · {workspaceRoleLabel(workspace.role)}</span></span>
              {active ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : null}
            </button>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
              <span className="text-[10px] font-black text-slate-400">{workspaceRelationshipLabel(workspace.relationship)}</span>
              {active ? <span className="rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-black text-emerald-700">فعال</span> : <button type="button" disabled={Boolean(switchingId)} onClick={() => void onActivate(workspace)} className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-black text-violet-700 shadow-sm ring-1 ring-violet-100 disabled:opacity-50">{switchingId === workspace.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}فعال کن</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Field({ label, value, onChange, disabled, dir = "rtl" }: { label: string; value: string; onChange: (value: string) => void; disabled?: boolean; dir?: "rtl" | "ltr" }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-black">{label}</span><input value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} dir={dir} className={`h-11 w-full rounded-2xl border border-violet-100 px-3 text-sm font-bold outline-none focus:border-violet-300 disabled:bg-slate-50 ${dir === "ltr" ? "text-left" : "text-right"}`} /></label>;
}

function RevenueLink({ href, icon: Icon, title, text }: { href: string; icon: typeof Building2; title: string; text: string }) {
  return <Link href={href} className="rounded-[24px] border border-violet-100 bg-white p-4 no-underline shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200"><Icon className="h-5 w-5 text-violet-700" /><strong className="mt-3 block text-sm font-black text-slate-900">{title}</strong><span className="mt-1 block text-xs font-semibold leading-6 text-slate-400">{text}</span></Link>;
}
