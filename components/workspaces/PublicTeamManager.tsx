"use client";

import {
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { isValidEmailAddress, isValidIranianMobile, isValidPublicHttpUrl, isValidTextInput } from "@/lib/validation/input-validation";

type TeamMember = {
  id: string;
  memberType: "registered" | "external";
  displayName: string;
  publicTitle: string;
  publicBio: string | null;
  portfolioUrl: string | null;
  websiteUrl: string | null;
  status: string;
  consentAt: string | null;
  consentVisible: boolean;
  managerVisible: boolean;
  effectivelyVisible: boolean;
  publicOrder: number;
  destination: { kind: "internal" | "portfolio" | "website"; href: string } | null;
};

type Invite = {
  id: string;
  status: string;
  recipient: string;
  expiresAt: string;
  lastDeliveredAt: string | null;
  deliveryAttempts: number;
  teamMember: { displayName: string; publicTitle: string; status: string };
};

type FormState = {
  identifier: string;
  displayName: string;
  publicTitle: string;
  publicBio: string;
  portfolioUrl: string;
  websiteUrl: string;
};

const EMPTY_FORM: FormState = {
  identifier: "",
  displayName: "",
  publicTitle: "",
  publicBio: "",
  portfolioUrl: "",
  websiteUrl: "",
};

function visibilityLabel(member: TeamMember) {
  if (!member.consentAt) return "در انتظار تأیید";
  if (!member.consentVisible) return "مخفی به انتخاب عضو";
  if (!member.managerVisible) return "مخفی توسط مدیر";
  if (member.effectivelyVisible) return "در حال نمایش";
  return "مخفی";
}

export default function PublicTeamManager({
  workspaceId,
  canAdmin,
}: {
  workspaceId: string;
  canAdmin: boolean;
}) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(canAdmin);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [fieldError, setFieldError] = useState("");
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [editForm, setEditForm] = useState<Omit<FormState, "identifier">>({
    displayName: "",
    publicTitle: "",
    publicBio: "",
    portfolioUrl: "",
    websiteUrl: "",
  });

  const load = useCallback(async () => {
    if (!canAdmin) return;
    setLoading(true);
    setLoadFailed(false);
    try {
      const [membersResponse, invitesResponse] = await Promise.all([
        fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/members`, {
          cache: "no-store",
          credentials: "include",
        }),
        fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/invites`, {
          cache: "no-store",
          credentials: "include",
        }),
      ]);
      const membersData = await membersResponse.json().catch(() => ({})) as { members?: TeamMember[]; message?: string };
      const invitesData = await invitesResponse.json().catch(() => ({})) as { invites?: Invite[]; message?: string };
      if (!membersResponse.ok) throw new Error(membersData.message || "دریافت اعضای معرفی‌شده ناموفق بود.");
      if (!invitesResponse.ok) throw new Error(invitesData.message || "دریافت دعوت‌های معرفی عمومی ناموفق بود.");
      setMembers(membersData.members ?? []);
      setInvites(invitesData.invites ?? []);
    } catch (error) {
      setLoadFailed(true);
      setMessage({ type: "error", text: error instanceof Error ? error.message : "دریافت اطلاعات ناموفق بود." });
    } finally {
      setLoading(false);
    }
  }, [canAdmin, workspaceId]);

  useEffect(() => scheduleEffectTask(load), [load]);

  function validateInvite() {
    const identifier = form.identifier.trim();
    if (!identifier) return "ایمیل یا شماره موبایل را وارد کن.";
    if (identifier.includes("@") ? !isValidEmailAddress(identifier) : !isValidIranianMobile(identifier)) {
      return "ایمیل یا شماره موبایل معتبر نیست.";
    }
    if (!isValidTextInput(form.displayName, { min: 2, max: 100 })) return "نام عمومی باید بین ۲ تا ۱۰۰ نویسه معتبر باشد.";
    if (!isValidTextInput(form.publicTitle, { min: 2, max: 140 })) return "عنوان عضو باید بین ۲ تا ۱۴۰ نویسه معتبر باشد.";
    if (!isValidTextInput(form.publicBio, { max: 1200, multiline: true })) return "معرفی عمومی حداکثر ۱۲۰۰ نویسه مجاز است.";
    if (form.portfolioUrl.trim() && !isValidPublicHttpUrl(form.portfolioUrl, { max: 500, httpsOnly: true, allowBareDomain: true })) return "لینک نمونه‌کار باید یک آدرس عمومی HTTPS معتبر باشد.";
    if (form.websiteUrl.trim() && !isValidPublicHttpUrl(form.websiteUrl, { max: 500, httpsOnly: true, allowBareDomain: true })) return "وب‌سایت باید یک آدرس عمومی HTTPS معتبر باشد.";
    return "";
  }

  async function createInvite() {
    if (!canAdmin || saving) return;
    const validation = validateInvite();
    setFieldError(validation);
    if (validation) return;

    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/invites`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: form.identifier.trim(),
          displayName: form.displayName.trim(),
          publicTitle: form.publicTitle.trim(),
          publicBio: form.publicBio.trim(),
          portfolioUrl: form.portfolioUrl.trim(),
          websiteUrl: form.websiteUrl.trim(),
        }),
      });
      const data = await response.json().catch(() => ({})) as {
        message?: string;
        invite?: { deliveryStatus?: string };
      };
      if (!response.ok) throw new Error(data.message || "ثبت دعوت معرفی عمومی ناموفق بود.");
      setForm(EMPTY_FORM);
      setFieldError("");
      setInviteOpen(false);
      setMessage({
        type: "success",
        text: data.invite?.deliveryStatus === "failed"
          ? "دعوت ثبت شد، اما سرویس ارسال آن را تحویل نداد. از بخش دعوت‌های در انتظار می‌توانی دوباره ارسال کنی."
          : "دعوت معرفی عمومی ثبت شد. نمایش فقط بعد از رضایت خود شخص فعال می‌شود.",
      });
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "ثبت دعوت ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  async function patchMember(member: TeamMember, patch: Record<string, unknown>, successText: string) {
    if (saving) return;
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/members/${encodeURIComponent(member.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || "ذخیره تغییرات ناموفق بود.");
      setEditingId(null);
      setMessage({ type: "success", text: successText });
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "ذخیره تغییرات ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  async function inviteAction(inviteId: string, action: "resend" | "revoke") {
    if (saving) return;
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/team/invites/${encodeURIComponent(inviteId)}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await response.json().catch(() => ({})) as { message?: string; deliveryStatus?: string };
      if (!response.ok) throw new Error(data.message || "عملیات دعوت ناموفق بود.");
      setMessage({
        type: "success",
        text: action === "revoke"
          ? "دعوت معرفی عمومی لغو شد."
          : data.deliveryStatus === "failed"
            ? "دعوت همچنان معتبر است، اما ارسال مجدد تحویل نشد."
            : "دعوت دوباره ارسال شد.",
      });
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "عملیات دعوت ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  function startEdit(member: TeamMember) {
    setEditingId(member.id);
    setEditForm({
      displayName: member.displayName,
      publicTitle: member.publicTitle,
      publicBio: member.publicBio ?? "",
      portfolioUrl: member.portfolioUrl ?? "",
      websiteUrl: member.websiteUrl ?? "",
    });
  }

  if (!canAdmin) {
    return (
      <section className="rounded-[28px] border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-black text-slate-950">اعضای معرفی‌شده</h2>
        <p className="mt-2 text-xs font-bold leading-6 text-slate-500">
          افراد معرفی‌شده فقط با دسترسی مالک یا مدیر قابل مدیریت‌اند.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="public-team-heading">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <h2 id="public-team-heading" className="text-base font-black text-slate-950">اعضای معرفی‌شده</h2>
          <p className="mt-2 text-xs font-bold leading-6 text-slate-500">
            افرادی را معرفی کن که در ساخت این کسب‌وکار نقش دارند. معرفی آن‌ها دسترسی مدیریتی ایجاد نمی‌کند.
          </p>
        </div>
        <button
          type="button"
          aria-expanded={inviteOpen}
          onClick={() => {
            setInviteOpen((value) => !value);
            setFieldError("");
          }}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 text-xs font-black text-violet-700 transition-[background-color,border-color,box-shadow] duration-150 hover:border-violet-300 hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 active:bg-violet-200"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {inviteOpen ? "بستن فرم" : "معرفی عضو"}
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
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="ایمیل یا شماره موبایل" value={form.identifier} onChange={(identifier) => setForm((value) => ({ ...value, identifier }))} autoComplete="email" />
            <Field label="نام عمومی" value={form.displayName} onChange={(displayName) => setForm((value) => ({ ...value, displayName }))} maxLength={100} />
            <Field label="عنوان" value={form.publicTitle} onChange={(publicTitle) => setForm((value) => ({ ...value, publicTitle }))} maxLength={140} placeholder="مثلاً طراح محصول" />
            <Field label="لینک نمونه‌کار (اختیاری)" value={form.portfolioUrl} onChange={(portfolioUrl) => setForm((value) => ({ ...value, portfolioUrl }))} dir="ltr" maxLength={500} placeholder="https://..." />
            <Field label="وب‌سایت (اختیاری)" value={form.websiteUrl} onChange={(websiteUrl) => setForm((value) => ({ ...value, websiteUrl }))} dir="ltr" maxLength={500} placeholder="https://..." />
            <label className="block sm:col-span-2">
              <span className="mb-2 block text-xs font-black text-slate-600">معرفی کوتاه (اختیاری)</span>
              <textarea
                value={form.publicBio}
                onChange={(event) => setForm((value) => ({ ...value, publicBio: event.target.value }))}
                maxLength={1200}
                className="min-h-24 w-full resize-y rounded-[18px] border border-violet-100 bg-white p-3 text-sm font-bold leading-7 text-slate-700 outline-none transition-[border-color,box-shadow] duration-150 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
              />
            </label>
          </div>
          {fieldError ? <p className="mt-2 text-xs font-bold text-rose-700" role="alert">{fieldError}</p> : null}
          <button
            type="button"
            disabled={saving}
            onClick={() => void createInvite()}
            className="mt-4 inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white transition-[background-color,box-shadow] duration-150 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
            ثبت دعوت معرفی
          </button>
        </div>
      ) : null}

      <div className="mt-5">
        {loading ? (
          <div className="flex min-h-28 items-center justify-center gap-2 text-xs font-black text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            در حال دریافت اعضا…
          </div>
        ) : loadFailed ? null : members.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {members.map((member) => {
              const editing = editingId === member.id;
              return (
                <article key={member.id} className="min-w-0 rounded-[20px] border border-slate-100 p-4">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0">
                      <strong className="block break-words text-sm font-black text-slate-900">{member.displayName}</strong>
                      <span className="mt-1 block break-words text-xs font-bold text-slate-500">{member.publicTitle}</span>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black ${member.effectivelyVisible ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {visibilityLabel(member)}
                    </span>
                  </div>

                  {member.publicBio ? <p className="mt-3 break-words text-xs font-semibold leading-6 text-slate-500">{member.publicBio}</p> : null}

                  {editing ? (
                    <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4">
                      <Field label="نام عمومی" value={editForm.displayName} onChange={(displayName) => setEditForm((value) => ({ ...value, displayName }))} maxLength={100} />
                      <Field label="عنوان" value={editForm.publicTitle} onChange={(publicTitle) => setEditForm((value) => ({ ...value, publicTitle }))} maxLength={140} />
                      <label className="block">
                        <span className="mb-2 block text-xs font-black text-slate-600">معرفی کوتاه</span>
                        <textarea
                          value={editForm.publicBio}
                          onChange={(event) => setEditForm((value) => ({ ...value, publicBio: event.target.value }))}
                          maxLength={1200}
                          className="min-h-20 w-full resize-y rounded-[18px] border border-violet-100 p-3 text-sm font-bold outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                        />
                      </label>
                      <Field label="لینک نمونه‌کار" value={editForm.portfolioUrl} onChange={(portfolioUrl) => setEditForm((value) => ({ ...value, portfolioUrl }))} dir="ltr" maxLength={500} />
                      <Field label="وب‌سایت" value={editForm.websiteUrl} onChange={(websiteUrl) => setEditForm((value) => ({ ...value, websiteUrl }))} dir="ltr" maxLength={500} />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={saving || editForm.displayName.trim().length < 2 || !editForm.publicTitle.trim()}
                          onClick={() => void patchMember(member, editForm, "اطلاعات معرفی عمومی ذخیره شد.")}
                          className="min-h-11 cursor-pointer rounded-xl bg-violet-700 px-4 text-xs font-black text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          ذخیره
                        </button>
                        <button type="button" disabled={saving} onClick={() => setEditingId(null)} className="min-h-11 cursor-pointer rounded-xl border border-slate-200 px-4 text-xs font-black text-slate-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50">
                          انصراف
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" disabled={saving} onClick={() => startEdit(member)} className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 px-3 text-[11px] font-black text-slate-600 transition-colors duration-150 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50"><Pencil className="h-3.5 w-3.5" aria-hidden="true" /> ویرایش</button>
                      <button
                        type="button"
                        disabled={saving || !member.consentVisible}
                        onClick={() => void patchMember(member, { managerVisible: !member.managerVisible }, member.managerVisible ? "عضو از نمایش عمومی مخفی شد." : "عضو دوباره در نمایش عمومی قرار گرفت.")}
                        className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 px-3 text-[11px] font-black text-slate-600 transition-colors duration-150 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-40"
                        title={!member.consentVisible ? "این شخص رضایت نمایش را غیرفعال کرده و مدیر نمی‌تواند آن را دور بزند." : undefined}
                      >
                        {member.managerVisible ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                        {member.managerVisible ? "مخفی‌کردن" : "نمایش"}
                      </button>
                      {member.destination ? (
                        <a
                          href={member.destination.href}
                          target={member.destination.kind === "internal" ? undefined : "_blank"}
                          rel={member.destination.kind === "internal" ? undefined : "noopener noreferrer ugc nofollow"}
                          className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl bg-violet-50 px-3 text-[11px] font-black text-violet-700 no-underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> مشاهده
                        </a>
                      ) : null}
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void patchMember(member, { remove: true }, "عضو از معرفی عمومی حذف شد. دسترسی داخلی او، اگر وجود داشته باشد، تغییر نکرد.")}
                        className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border border-rose-100 px-3 text-[11px] font-black text-rose-700 transition-colors duration-150 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> حذف از معرفی
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[20px] border border-dashed border-slate-200 p-5 text-center text-xs font-bold leading-6 text-slate-500">
            هنوز کسی را برای نمایش عمومی معرفی نکرده‌ای. این بخش اختیاری است.
          </div>
        )}
      </div>

      {invites.some((item) => item.status === "pending") ? (
        <div className="mt-6 border-t border-slate-100 pt-5">
          <h3 className="text-sm font-black text-slate-900">در انتظار تأیید شخص</h3>
          <div className="mt-3 space-y-2">
            {invites.filter((item) => item.status === "pending").map((invite) => (
              <div key={invite.id} className="flex min-w-0 flex-col gap-3 rounded-xl bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <strong className="block break-words text-xs font-black text-slate-900">{invite.teamMember.displayName}</strong>
                  <span dir="ltr" className="mt-1 block break-all text-left text-[10px] font-bold text-slate-500">{invite.recipient || "کاربر رواج"}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={saving} onClick={() => void inviteAction(invite.id, "resend")} className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-black text-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50" aria-label={`ارسال مجدد دعوت معرفی ${invite.teamMember.displayName}`}><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> ارسال مجدد</button>
                  <button type="button" disabled={saving} onClick={() => void inviteAction(invite.id, "revoke")} className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border border-rose-100 bg-white px-3 text-[10px] font-black text-rose-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 disabled:cursor-not-allowed disabled:opacity-50" aria-label={`لغو دعوت معرفی ${invite.teamMember.displayName}`}><X className="h-3.5 w-3.5" aria-hidden="true" /> لغو دعوت</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  dir = "rtl",
  maxLength = 500,
  placeholder,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  dir?: "rtl" | "ltr";
  maxLength?: number;
  placeholder?: string;
  autoComplete?: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-black text-slate-600">{label}</span>
      <input
        dir={dir}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold text-slate-700 outline-none transition-[border-color,box-shadow] duration-150 focus:border-violet-300 focus:ring-4 focus:ring-violet-100 ${dir === "ltr" ? "text-left" : "text-right"}`}
      />
    </label>
  );
}
