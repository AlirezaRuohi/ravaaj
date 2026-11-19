"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";

import {
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

type AccessRole = "owner" | "admin" | "content" | "finance";

type AccessMember = {
  id: string;
  role: AccessRole;
  joinedAt: string;
  user: {
    displayName: string;
    avatar: string | null;
    email: string | null;
    phone: string | null;
  };
};

type AccessInvite = {
  id: string;
  recipient: string;
  role: Exclude<AccessRole, "owner">;
  expiresAt: string;
  createdAt: string;
};

const ROLE_COPY: Record<AccessRole, { label: string; description: string }> = {
  content: {
    label: "مدیریت محتوا",
    description: "مدیریت محتوای متعلق به همین هویت.",
  },
  finance: {
    label: "امور مالی",
    description: "دسترسی به امور مالی مجاز همین هویت.",
  },
  admin: {
    label: "مدیر",
    description: "مدیریت محتوا، امور مالی و اعضا طبق قواعد موجود.",
  },
  owner: {
    label: "مالک",
    description: "صاحب هویت؛ از دعوت عادی قابل اعطا نیست.",
  },
};

function roleCopy(role: AccessRole) {
  return ROLE_COPY[role] ?? { label: "عضو", description: "دسترسی این هویت." };
}

export default function WorkspaceAccessManager({
  workspaceId,
  workspaceName,
  canAdmin,
}: {
  workspaceId: string;
  workspaceName: string;
  canAdmin: boolean;
}) {
  const [members, setMembers] = useState<AccessMember[]>([]);
  const [invites, setInvites] = useState<AccessInvite[]>([]);
  const [loading, setLoading] = useState(canAdmin);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [role, setRole] = useState<Exclude<AccessRole, "owner">>("content");
  const [fieldError, setFieldError] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<AccessMember | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const revokeTriggerRef = useRef<HTMLElement | null>(null);

  const load = useCallback(async () => {
    if (!canAdmin) return;
    setLoading(true);
    setLoadFailed(false);
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/members`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({})) as {
        members?: AccessMember[];
        invites?: AccessInvite[];
        message?: string;
      };
      if (!response.ok) throw new Error(data.message || "دریافت افراد دارای دسترسی ناموفق بود.");
      setMembers(data.members ?? []);
      setInvites(data.invites ?? []);
    } catch (error) {
      setLoadFailed(true);
      setMessage({ type: "error", text: error instanceof Error ? error.message : "دریافت اطلاعات ناموفق بود." });
    } finally {
      setLoading(false);
    }
  }, [canAdmin, workspaceId]);

  useEffect(() => scheduleEffectTask(load), [load]);

  function openRevoke(member: AccessMember, trigger: HTMLElement) {
    revokeTriggerRef.current = trigger;
    setRevokeTarget(member);
    requestAnimationFrame(() => {
      dialogRef.current?.showModal();
      dialogRef.current?.querySelector<HTMLButtonElement>("[data-dialog-cancel]")?.focus();
    });
  }

  function closeRevoke() {
    dialogRef.current?.close();
    setRevokeTarget(null);
    requestAnimationFrame(() => revokeTriggerRef.current?.focus());
  }

  function notifyOperation(result: { type: "success" | "error"; text: string }) {
    setMessage(result);
    showDashboardToast({ type: result.type, title: result.type === "success" ? "عملیات دسترسی انجام شد" : "عملیات دسترسی ناموفق بود", description: result.text });
  }

  async function createInvite() {
    if (!canAdmin || saving) return;
    if (!identifier.trim()) {
      setFieldError("ایمیل یا شماره موبایل را وارد کن.");
      return;
    }
    setFieldError("");
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/members`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), role }),
      });
      const data = await response.json().catch(() => ({})) as {
        message?: string;
        invite?: { deliveryStatus?: string };
      };
      if (!response.ok) throw new Error(data.message || "ثبت دعوت دسترسی ناموفق بود.");
      setIdentifier("");
      setRole("content");
      setInviteOpen(false);
      notifyOperation({
        type: "success",
        text: data.invite?.deliveryStatus === "failed"
          ? "دعوت دسترسی در سرور ثبت شد، اما پیام دعوت تحویل نشد. می‌توانی از فهرست دعوت‌های معلق دوباره ارسال کنی."
          : "دعوت دسترسی ثبت و برای گیرنده ارسال شد. تا پذیرش، هیچ مجوزی فعال نمی‌شود.",
      });
      await load();
    } catch (error) {
      notifyOperation({ type: "error", text: error instanceof Error ? error.message : "ثبت دعوت ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  async function changeRole(member: AccessMember, nextRole: Exclude<AccessRole, "owner">) {
    if (saving || member.role === "owner" || member.role === nextRole) return;
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(member.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || "تغییر نقش ناموفق بود.");
      notifyOperation({ type: "success", text: `نقش ${member.user.displayName} تغییر کرد.` });
      await load();
    } catch (error) {
      notifyOperation({ type: "error", text: error instanceof Error ? error.message : "تغییر نقش ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  async function revokeMember() {
    if (!revokeTarget || saving) return;
    const target = revokeTarget;
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(target.id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || "لغو دسترسی ناموفق بود.");
      dialogRef.current?.close();
      setRevokeTarget(null);
      notifyOperation({
        type: "success",
        text: `دسترسی ${target.user.displayName} لغو شد. معرفی عمومی او، اگر وجود داشته باشد، تغییر نکرد.`,
      });
      await load();
      requestAnimationFrame(() => revokeTriggerRef.current?.focus());
    } catch (error) {
      notifyOperation({ type: "error", text: error instanceof Error ? error.message : "لغو دسترسی ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  async function inviteAction(invite: AccessInvite, action: "resend" | "revoke") {
    if (saving) return;
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/members/invites/${encodeURIComponent(invite.id)}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await response.json().catch(() => ({})) as { message?: string; deliveryStatus?: string };
      if (!response.ok) throw new Error(data.message || "عملیات دعوت ناموفق بود.");
      notifyOperation({
        type: "success",
        text: action === "revoke"
          ? "دعوت دسترسی لغو شد."
          : data.deliveryStatus === "failed"
            ? "دعوت معتبر ماند، اما ارسال مجدد تحویل نشد."
            : "دعوت دسترسی دوباره ارسال شد.",
      });
      await load();
    } catch (error) {
      notifyOperation({ type: "error", text: error instanceof Error ? error.message : "عملیات دعوت ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  if (!canAdmin) {
    return (
      <section id="access-members" className="scroll-mt-24 rounded-[28px] border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-black text-slate-950">افراد دارای دسترسی</h2>
        <p className="mt-2 text-xs font-bold leading-6 text-slate-500">
          فقط مالک یا مدیر این هویت می‌تواند دسترسی افراد را مشاهده یا تغییر دهد.
        </p>
      </section>
    );
  }

  return (
    <section id="access-members" className="scroll-mt-24 rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="access-heading">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-violet-700" aria-hidden="true" />
            <h2 id="access-heading" className="text-base font-black text-slate-950">افراد دارای دسترسی</h2>
          </div>
          <p className="mt-2 text-xs font-bold leading-6 text-slate-500">
            اگر شخص دیگری هم قرار است محتوای این شرکت را مدیریت کند، به او دسترسی بده. هر فرد با حساب خودش وارد می‌شود.
          </p>
          <p className="mt-1 text-[11px] font-bold leading-5 text-slate-400">
            این دسترسی فقط برای همین هویت است و با معرفی عمومی یا کیف پول شخصی افراد یکی نیست.
          </p>
        </div>
        <button
          type="button"
          aria-expanded={inviteOpen}
          onClick={() => {
            setInviteOpen((value) => !value);
            setFieldError("");
          }}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white transition-[background-color,box-shadow] duration-150 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 active:bg-violet-900"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {inviteOpen ? "بستن دعوت" : "دادن دسترسی"}
        </button>
      </div>

      <div aria-live="polite" aria-atomic="true">
        {message ? (
          <div className={`mt-4 rounded-2xl border p-3 text-xs font-black leading-6 ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
            {message.text}
          </div>
        ) : null}
      </div>

      {inviteOpen ? (
        <div className="mt-5 rounded-[22px] border border-violet-100 bg-violet-50/30 p-4 motion-safe:animate-[fadeIn_.2s_ease-out] sm:p-5">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(220px,.8fr)]">
            <label className="block">
              <span className="mb-2 block text-xs font-black text-slate-600">ایمیل یا شماره موبایل</span>
              <input
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                autoComplete="email"
                className="h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold text-slate-700 outline-none transition-[border-color,box-shadow] duration-150 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-black text-slate-600">نقش</span>
              <select
                value={role}
                onChange={(event) => setRole(event.target.value as Exclude<AccessRole, "owner">)}
                className="h-11 w-full cursor-pointer rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold text-slate-700 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
              >
                <option value="content">مدیریت محتوا</option>
                <option value="finance">امور مالی</option>
                <option value="admin">مدیر</option>
              </select>
            </label>
          </div>
          <p className="mt-3 text-[11px] font-bold leading-5 text-slate-500">
            <strong>{roleCopy(role).label}:</strong> {roleCopy(role).description}
          </p>
          {fieldError ? <p className="mt-2 text-xs font-bold text-rose-700" role="alert">{fieldError}</p> : null}
          <button
            type="button"
            disabled={saving}
            onClick={() => void createInvite()}
            className="mt-4 inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white transition-colors duration-150 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
            ثبت دعوت دسترسی
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="mt-5 flex min-h-28 items-center justify-center gap-2 text-xs font-black text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          در حال دریافت دسترسی‌ها…
        </div>
      ) : loadFailed ? null : (
        <>
          <div className="mt-5 hidden overflow-hidden rounded-[20px] border border-slate-100 md:block">
            <table className="w-full table-fixed border-collapse text-right">
              <thead className="bg-slate-50 text-[11px] font-black text-slate-500">
                <tr>
                  <th className="w-[34%] px-4 py-3">شخص</th>
                  <th className="w-[24%] px-4 py-3">نقش</th>
                  <th className="w-[24%] px-4 py-3">دامنه</th>
                  <th className="w-[18%] px-4 py-3">اقدام</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member) => (
                  <MemberRow key={member.id} member={member} saving={saving} onRole={changeRole} onRevoke={openRevoke} />
                ))}
              </tbody>
            </table>
            {!members.length ? <p className="p-5 text-center text-xs font-bold text-slate-500">هنوز عضو فعالی وجود ندارد.</p> : null}
          </div>

          <div className="mt-5 grid gap-3 md:hidden">
            {members.map((member) => (
              <MemberCard key={member.id} member={member} saving={saving} onRole={changeRole} onRevoke={openRevoke} />
            ))}
            {!members.length ? (
              <div className="rounded-[20px] border border-dashed border-slate-200 p-5 text-center text-xs font-bold text-slate-500">
                هنوز عضو فعالی وجود ندارد. برای همکاری مشترک از «دادن دسترسی» استفاده کن.
              </div>
            ) : null}
          </div>
        </>
      )}

      {invites.length ? (
        <div className="mt-6 border-t border-slate-100 pt-5">
          <h3 className="text-sm font-black text-slate-900">دعوت‌های معلق</h3>
          <p className="mt-1 text-[11px] font-bold text-slate-500">تا زمانی که گیرنده با حساب خودش نپذیرد، دسترسی فعال نمی‌شود.</p>
          <div className="mt-3 space-y-2">
            {invites.map((invite) => (
              <div key={invite.id} className="flex min-w-0 flex-col gap-3 rounded-xl bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <span dir="ltr" className="block break-all text-left text-xs font-black text-slate-800">{invite.recipient}</span>
                  <span className="mt-1 block text-[10px] font-bold text-slate-500">{roleCopy(invite.role).label} · در انتظار پذیرش</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={saving} onClick={() => void inviteAction(invite, "resend")} className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-black text-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> ارسال مجدد</button>
                  <button type="button" disabled={saving} onClick={() => void inviteAction(invite, "revoke")} className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border border-rose-100 bg-white px-3 text-[10px] font-black text-rose-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 disabled:cursor-not-allowed disabled:opacity-50"><X className="h-3.5 w-3.5" aria-hidden="true" /> لغو دعوت</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <dialog
        ref={dialogRef}
        onCancel={(event) => {
          event.preventDefault();
          closeRevoke();
        }}
        className="w-[min(92vw,480px)] rounded-[24px] border border-rose-100 bg-white p-0 text-right shadow-2xl backdrop:bg-slate-950/30"
      >
        {revokeTarget ? (
          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-2 text-rose-700">
              <Trash2 className="h-5 w-5" aria-hidden="true" />
              <h3 className="text-base font-black">لغو دسترسی</h3>
            </div>
            <p className="mt-4 text-sm font-bold leading-7 text-slate-700">
              دسترسی <strong>{revokeTarget.user.displayName}</strong> به هویت <strong>{workspaceName}</strong> لغو می‌شود.
              درخواست بعدی او به منابع محافظت‌شده این هویت رد خواهد شد.
            </p>
            <p className="mt-2 text-xs font-bold leading-6 text-slate-500">
              این کار فقط مجوز داخلی را لغو می‌کند و معرفی عمومی او، اگر وجود داشته باشد، خودکار حذف نمی‌شود.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
              <button data-dialog-cancel type="button" disabled={saving} onClick={closeRevoke} className="min-h-11 flex-1 cursor-pointer rounded-xl border border-slate-200 px-4 text-xs font-black text-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50">انصراف</button>
              <button type="button" disabled={saving} onClick={() => void revokeMember()} className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-black text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 disabled:cursor-not-allowed disabled:opacity-50">
                {saving ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                لغو دسترسی
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </section>
  );
}

function RoleSelect({
  member,
  saving,
  onRole,
}: {
  member: AccessMember;
  saving: boolean;
  onRole: (member: AccessMember, role: Exclude<AccessRole, "owner">) => void;
}) {
  if (member.role === "owner") {
    return (
      <div>
        <strong className="text-xs font-black text-slate-800">مالک</strong>
        <p className="mt-1 text-[10px] font-bold leading-5 text-slate-500">{ROLE_COPY.owner.description}</p>
      </div>
    );
  }
  return (
    <label className="block">
      <span className="sr-only">نقش {member.user.displayName}</span>
      <select
        value={member.role}
        disabled={saving}
        onChange={(event) => onRole(member, event.target.value as Exclude<AccessRole, "owner">)}
        className="min-h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-2 text-xs font-black text-slate-700 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <option value="content">مدیریت محتوا</option>
        <option value="finance">امور مالی</option>
        <option value="admin">مدیر</option>
      </select>
    </label>
  );
}

function MemberIdentity({ member }: { member: AccessMember }) {
  return (
    <div className="min-w-0">
      <strong className="block break-words text-xs font-black text-slate-900">{member.user.displayName}</strong>
      {member.user.email ? <span dir="ltr" className="mt-1 block break-all text-left text-[10px] font-bold text-slate-500">{member.user.email}</span> : null}
      {!member.user.email && member.user.phone ? <span dir="ltr" className="mt-1 block break-all text-left text-[10px] font-bold text-slate-500">{member.user.phone}</span> : null}
    </div>
  );
}

function MemberRow({
  member,
  saving,
  onRole,
  onRevoke,
}: {
  member: AccessMember;
  saving: boolean;
  onRole: (member: AccessMember, role: Exclude<AccessRole, "owner">) => void;
  onRevoke: (member: AccessMember, trigger: HTMLElement) => void;
}) {
  const copy = roleCopy(member.role);
  return (
    <tr>
      <td className="min-w-0 px-4 py-3 align-top"><MemberIdentity member={member} /></td>
      <td className="px-4 py-3 align-top"><RoleSelect member={member} saving={saving} onRole={onRole} /></td>
      <td className="px-4 py-3 align-top"><p className="break-words text-[10px] font-bold leading-5 text-slate-500">{copy.description}</p></td>
      <td className="px-4 py-3 align-top">
        {member.role === "owner" ? (
          <span className="text-[10px] font-bold text-slate-400">محافظت‌شده</span>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={(event) => onRevoke(member, event.currentTarget)}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border border-rose-100 px-3 text-[10px] font-black text-rose-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> لغو
          </button>
        )}
      </td>
    </tr>
  );
}

function MemberCard({
  member,
  saving,
  onRole,
  onRevoke,
}: {
  member: AccessMember;
  saving: boolean;
  onRole: (member: AccessMember, role: Exclude<AccessRole, "owner">) => void;
  onRevoke: (member: AccessMember, trigger: HTMLElement) => void;
}) {
  return (
    <article className="min-w-0 rounded-[20px] border border-slate-100 p-4">
      <MemberIdentity member={member} />
      <div className="mt-3"><RoleSelect member={member} saving={saving} onRole={onRole} /></div>
      <p className="mt-2 text-[10px] font-bold leading-5 text-slate-500">{roleCopy(member.role).description}</p>
      {member.role !== "owner" ? (
        <button
          type="button"
          disabled={saving}
          onClick={(event) => onRevoke(member, event.currentTarget)}
          className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border border-rose-100 px-3 text-[10px] font-black text-rose-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> لغو دسترسی
        </button>
      ) : null}
    </article>
  );
}
