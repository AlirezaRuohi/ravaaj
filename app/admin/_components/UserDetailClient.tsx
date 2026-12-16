"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Ban, CheckCircle2, CircleDollarSign, ClipboardList, Copy, Edit3, Eye, EyeOff, FileText, KeyRound, LayoutDashboard, MessageSquareText, RefreshCw, Save, ShieldAlert, Ticket, UserCog, XCircle } from "lucide-react";
import { AdminToast, Badge, Button, Card, MetricCard, PageHeader, RiskBadge, StatusBadge, cn } from "./AdminPrimitives";
import { formatMoney, getRisk, getStatus, type AnyRecord } from "../_lib/admin-config";
import { DeleteUserDialog, UserFormFields, userToForm, type UserForm } from "./UserAdminClient";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { ActionHub } from "./ActionHub";
import { UserOnboardingPanel } from "./UserOnboardingPanel";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";
import { ResilientImage } from "@/components/media/ResilientImage";

type ToastMessage = { type: "ok" | "error" | "warning"; text: string } | null;
type DetailTab = "overview" | "edit" | "onboarding" | "security" | "activity";

const DETAIL_TABS: Array<{ id: DetailTab; label: string; description: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "خلاصه پرونده", description: "وضعیت و عملیات اصلی", icon: LayoutDashboard },
  { id: "edit", label: "ویرایش اطلاعات", description: "مشخصات و وضعیت حساب", icon: Edit3 },
  { id: "onboarding", label: "پاسخ‌های فرم آشنایی", description: "هدف، نقش و مسیر آشنایی", icon: ClipboardList },
  { id: "security", label: "امنیت و محدودیت‌ها", description: "رمز عبور و کنترل حساب", icon: ShieldAlert },
  { id: "activity", label: "فعالیت‌ها", description: "رکوردهای مرتبط کاربر", icon: Activity },
];
function asNumber(value: unknown) {
  const numeric = Number(String(value ?? "0").replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[^\d-]/g, ""));
  return Number.isFinite(numeric) ? numeric : 0;
}

function userInitials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("") || "ک";
}

function formatAdminPersianDateTime(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw || raw === "—") return "—";

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;

  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: "Asia/Tehran",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

function compactIdentifier(value: unknown) {
  const id = String(value ?? "").trim();
  if (!id) return "—";
  if (id.length <= 20) return id;
  return `${id.slice(0, 8)}…${id.slice(-7)}`;
}

async function copyTextToClipboard(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  if (!copied) throw new Error("copy failed");
}

const QUICK_STATUSES = [
  { status: "active", label: "فعال‌سازی", tone: "success" as const, icon: CheckCircle2 },
  { status: "limited", label: "محدودسازی", tone: "warning" as const, icon: ShieldAlert },
  { status: "suspended", label: "تعلیق موقت", tone: "warning" as const, icon: Ban },
  { status: "banned", label: "مسدودسازی", tone: "danger" as const, icon: XCircle },
];

const RESTRICTION_OPTIONS = [
  { value: "commenting", label: "ثبت کامنت", description: "کاربر نمی‌تواند روی محتوا نظر ثبت کند." },
  { value: "messaging", label: "پیام خصوصی", description: "ارسال پیام مستقیم برای کاربر بسته می‌شود." },
  { value: "supporting", label: "همراهی و پرداخت", description: "حمایت، سفارش و پرداخت جدید مسدود می‌شود." },
  { value: "need_posting", label: "ثبت نیاز", description: "ثبت نیاز جدید برای کاربر غیرفعال می‌شود." },
  { value: "campaign_follow", label: "دنبال‌کردن کمپین", description: "امکان دنبال‌کردن یا مشارکت در کمپین بسته می‌شود." },
  { value: "product_submit", label: "ثبت محصول", description: "ارسال محصول یا محتوای جدید مجاز نیست." },
  { value: "withdrawal", label: "برداشت و تسویه", description: "درخواست برداشت یا تسویه متوقف می‌شود." },
];

async function readUserDetailJson(res: Response) {
  const text = await res.text();
  try { return JSON.parse(text); }
  catch { return { error: text || "پاسخ API قابل خواندن نیست" }; }
}

export function UserDetailClient({ id }: { id: string }) {
  const [record, setRecord] = useState<AnyRecord | null>(null);
  const [related, setRelated] = useState<Record<string, AnyRecord[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<UserForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [message, setMessage] = useState<ToastMessage>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnyRecord | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [canResetPassword, setCanResetPassword] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordReason, setPasswordReason] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordMode, setPasswordMode] = useState<"temporary" | "manual">("temporary");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [canSetManualPassword, setCanSetManualPassword] = useState(false);
  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [handoverTargetId, setHandoverTargetId] = useState("");
  const [handoverTicketId, setHandoverTicketId] = useState("");
  const [handoverReason, setHandoverReason] = useState("");
  const [handoverBusy, setHandoverBusy] = useState(false);


  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const safeId = encodeURIComponent(String(id).trim());
      const [detailRes, relatedRes, accessRes] = await Promise.all([
        fetch(`/api/admin/users/${safeId}`, { cache: "no-store" }),
        fetch(`/api/admin/users/${safeId}/related`, { cache: "no-store" }),
        fetch("/api/admin/me", { cache: "no-store" }),
      ]);
      const detail = await readUserDetailJson(detailRes);
      const rel = await readUserDetailJson(relatedRes);
      const access = await readUserDetailJson(accessRes);
      if (!detailRes.ok) throw new Error(detail?.error ?? "کاربر پیدا نشد");
      const item = detail.data ?? detail.item;
      setRecord(item);
      setForm(userToForm(item));
      setRelated(rel.related ?? {});
      const permissions = Array.isArray(access?.data?.permissions) ? access.data.permissions.map(String) : [];
      const roleKey = String(access?.data?.admin?.role ?? "")
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_");
      const isSuperAdmin = roleKey === "super_admin" || roleKey === "سوپر_ادمین";
      setCanResetPassword(isSuperAdmin || permissions.includes("*") || permissions.includes("users.*") || permissions.includes("users.credentials_reset"));
      setCanSetManualPassword(isSuperAdmin);
      if (!isSuperAdmin) setPasswordMode("temporary");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => scheduleEffectTask(load), [load]);
  useEffect(() => scheduleEffectTask(() => {
    if (window.location.hash === "#edit") {
      setEditing(true);
      setActiveTab("edit");
    }
    if (window.location.hash === "#password") {
      setPasswordOpen(true);
      setActiveTab("security");
    }
  }), []);

  async function submitHandover() {
    if (handoverBusy || !record?.id) return;
    if (!handoverTargetId.trim() || !handoverTicketId.trim() || handoverReason.trim().length < 10) {
      setMessage({ type: "warning", text: "شناسه حساب احرازشده، تیکت ادغام و دلیل حداقل ۱۰ کاراکتری الزامی‌اند." });
      return;
    }
    setHandoverBusy(true);
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(handoverTargetId.trim())}/merge`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceUserId: String(record.id), supportTicketId: handoverTicketId.trim(), reason: handoverReason.trim() }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "تحویل پروفایل ناموفق بود.");
      setMessage({ type: body?.data?.pendingApproval ? "warning" : "ok", text: body.message || "درخواست تحویل ثبت شد." });
      if (!body?.data?.pendingApproval) await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "ثبت درخواست تحویل ناموفق بود." });
    } finally {
      setHandoverBusy(false);
    }
  }

  const copyUserId = useCallback(async () => {
    const userId = String(record?.id ?? "").trim();
    if (!userId) return;

    try {
      await copyTextToClipboard(userId);
      setMessage({ type: "ok", text: "شناسه کامل کاربر کپی شد." });
    } catch {
      setMessage({ type: "error", text: "کپی شناسه انجام نشد. دوباره تلاش کن." });
    }
  }, [record]);

  const activity = useMemo(() => {
    const payments = [...(related.payments ?? []), ...(related.manualPayments ?? [])];
    return {
      payments,
      products: related.products ?? [],
      comments: related.comments ?? [],
      tickets: related.tickets ?? [],
      needs: related.needs ?? [],
      signals: related.signals ?? [],
      complaints: related.complaints ?? [],
      badges: related.badges ?? [],
      refunds: related.refunds ?? [],
    };
  }, [related]);

  function updateRestriction(value: string) {
    if (!form) return;
    setForm({
      ...form,
      restrictions: form.restrictions.includes(value)
        ? form.restrictions.filter((item) => item !== value)
        : [...form.restrictions, value],
    });
  }

  async function save(nextForm = form) {
    if (!nextForm || !record || avatarUploading || saving) return;
    if (!nextForm.name.trim()) {
      setMessage({ type: "warning", text: "نام کاربر برای ذخیره الزامی است." });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(String(record.id))}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error ?? "ذخیره تغییرات کاربر ناموفق بود");
      const pendingApproval = Boolean(json?.data?.pendingApproval);
      setMessage({
        type: pendingApproval ? "warning" : "ok",
        text: json?.message ?? (pendingApproval ? "تغییر حساس برای تأیید ادمین دوم ثبت شد." : "تغییرات کاربر ذخیره شد."),
      });
      if (!pendingApproval) {
        setEditing(false);
        await load();
      }
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "ذخیره تغییرات ناموفق بود" });
    } finally {
      setSaving(false);
    }
  }

  async function quickStatus(status: string) {
    if (!form) return;
    const next = { ...form, status, restrictionReason: form.restrictionReason || `تغییر وضعیت سریع به ${status}` };
    setForm(next);
    await save(next);
  }

  async function resetPassword() {
    if (!record) return;
    if (passwordMode === "manual") {
      const validation = validatePasswordPolicy(newPassword);
      if (!validation.ok) {
        setPasswordError(validation.message);
        setMessage({ type: "warning", text: validation.message });
        return;
      }
      if (validation.password !== confirmPassword.normalize("NFKC")) {
        setPasswordError("تکرار رمز عبور با رمز جدید یکسان نیست.");
        setMessage({ type: "warning", text: "تکرار رمز عبور با رمز جدید یکسان نیست." });
        return;
      }
    }
    if (!passwordReason.trim()) {
      setMessage({ type: "warning", text: "دلیل تغییر رمز را برای Audit وارد کن." });
      return;
    }
    setResettingPassword(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(String(record.id))}/password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: passwordMode, password: passwordMode === "manual" ? newPassword : undefined, confirmPassword: passwordMode === "manual" ? confirmPassword : undefined, reason: passwordReason.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error ?? "تغییر رمز کاربر ناموفق بود");
      setMessage({ type: "ok", text: json?.message ?? "رمز عبور کاربر تغییر کرد." });
      setTemporaryPassword(passwordMode === "temporary" ? String(json?.data?.temporaryPassword ?? "") : "");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordReason("");
      setPasswordError("");
      setPasswordOpen(passwordMode === "temporary" && Boolean(json?.data?.temporaryPassword));
      setShowPassword(false);
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "تغییر رمز کاربر ناموفق بود" });
    } finally {
      setResettingPassword(false);
    }
  }

  async function deleteUser(target: AnyRecord, reason: string) {
    if (saving) return;
    setDeleteError("");
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(String(target.id))}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "soft", reason }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((json?.error ?? "حذف کاربر ناموفق بود") + (json?.request_id ? " (شناسه پیگیری: " + json.request_id + ")" : ""));
      const pendingApproval = Boolean(json?.data?.pendingApproval);
      setMessage({ type: pendingApproval ? "warning" : "ok", text: json?.message ?? (pendingApproval ? "درخواست حذف برای تأیید دوم ثبت شد." : "عملیات حذف انجام شد.") });
      setDeleteTarget(null);
      setDeleteError("");
      await load();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "حذف کاربر ناموفق بود");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Card className="p-10 text-center text-sm font-black text-slate-400">در حال دریافت پرونده کاربر…</Card>;
  if (error || !record || !form) return <Card className="border-rose-100 bg-rose-50 p-4 text-sm font-black text-rose-700">{error || "کاربر پیدا نشد"}</Card>;

  const name = String(record.name ?? record.title ?? "کاربر");
  const status = getStatus(record);
  const restrictions = Array.isArray(record.restrictions) ? record.restrictions : [];

  return (
    <div className="space-y-4">
      <PageHeader
        title={name}
        description="پرونده کامل کاربر: اطلاعات حساب، محدودیت‌ها، فعالیت، کامنت‌ها، پرداخت‌ها، تیکت‌ها و Audit تغییرات."
        badge="User 360"
        parent={{ href: "/admin/users", label: "کاربران" }}
        back={{ href: "/admin/users", label: "بازگشت" }}
        action={<div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={load}><RefreshCw className="h-4 w-4" />به‌روزرسانی</Button>{canResetPassword ? <Button variant="secondary" onClick={() => { setTemporaryPassword(""); setPasswordOpen(true); setActiveTab("security"); }}><KeyRound className="h-4 w-4" />تغییر رمز عبور</Button> : null}<Button onClick={() => { const nextEditing = !editing; setEditing(nextEditing); setActiveTab(nextEditing ? "edit" : "overview"); }}><Edit3 className="h-4 w-4" />{editing ? "بستن ویرایش" : "ویرایش کاربر"}</Button></div>}
      />
      <AdminToast message={message} onClose={() => setMessage(null)} />

      <nav aria-label="بخش‌های پرونده کاربر" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          {DETAIL_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === "edit") setEditing(true);
                }}
                aria-current={selected ? "page" : undefined}
                className={cn("flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 text-right transition", selected ? "bg-violet-700 text-white shadow-md shadow-violet-100" : "bg-slate-50 text-slate-600 hover:bg-slate-100")}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0"><span className="block text-xs font-black">{tab.label}</span><span className={cn("mt-0.5 block text-[10px] font-bold", selected ? "text-violet-100" : "text-slate-400")}>{tab.description}</span></span>
              </button>
            );
          })}
        </div>
      </nav>

      <Card className="overflow-hidden">
        <div className="h-1 bg-violet-700" />
        <div className="grid gap-4 p-5 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-center">
          <div className="flex min-w-0 items-start gap-4">
            <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-[1.3rem] bg-violet-50 text-lg font-black text-violet-700 ring-1 ring-violet-100">{String(record.avatarUrl ?? record.avatar ?? "").trim() ? <ResilientImage src={String(record.avatarUrl ?? record.avatar)} alt={name} className="h-full w-full object-cover" fallback={userInitials(name)} /> : userInitials(name)}</div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><h2 className="truncate text-xl font-black text-slate-950">{name}</h2><StatusBadge status={status} /><RiskBadge risk={getRisk(record)} /></div>
              <p className="mt-2 text-sm font-bold leading-7 text-slate-500">{record.maskedPhone ?? record.phone ?? "موبایل ثبت نشده"} · {record.email ?? "ایمیل ثبت نشده"} · {record.city ?? "شهر نامشخص"}</p>
              <div className="mt-2 flex flex-wrap gap-2"><Badge tone={Boolean(record.verified ?? record.profileCompleted) ? "emerald" : "slate"}>{Boolean(record.verified ?? record.profileCompleted) ? "پروفایل تاییدشده" : "تکمیل‌نشده"}</Badge>{record.provisionedByAdmin === true ? <Badge tone="violet">ثبت‌شده توسط ادمین</Badge> : null}{record.provisionedByAdmin === true ? <Badge tone={record.claimStatus === "handed_over" ? "emerald" : "amber"}>{record.claimStatus === "handed_over" ? "تحویل‌داده‌شده" : "تحویل‌داده‌نشده"}</Badge> : null}{restrictions.length ? <Badge tone="amber">{restrictions.length} محدودیت فعال</Badge> : <Badge tone="emerald">بدون محدودیت</Badge>}</div>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
            <p className="text-xs font-black text-slate-400">آخرین وضعیت عملیاتی</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center">
              <Mini label="عضویت" value={formatAdminPersianDateTime(record.joinedAt ?? record.createdAt)} />
              <Mini label="آخرین فعالیت" value={formatAdminPersianDateTime(record.lastLoginAt ?? record.updatedAt)} />
              <Mini label="اعتبار هدیه" value={formatMoney(asNumber(record.credit))} />
              <Mini
                label="شناسه"
                value={compactIdentifier(record.id)}
                title={`نام کاربر: ${name}`}
                interactive
                onClick={() => void copyUserId()}
              />
            </div>
          </div>
        </div>
      </Card>

      {activeTab === "overview" ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="پرداخت‌ها" value={activity.payments.length} description="پرداخت درگاه و دستی" tone="emerald" icon={<CircleDollarSign className="h-5 w-5" />} />
        <MetricCard title="کامنت‌ها" value={activity.comments.length} description="کامنت‌های ثبت‌شده توسط کاربر" icon={<MessageSquareText className="h-5 w-5" />} />
        <MetricCard title="تیکت‌ها" value={activity.tickets.length} description="پرونده‌های پشتیبانی" tone={activity.tickets.length ? "amber" : "slate"} icon={<Ticket className="h-5 w-5" />} />
        <MetricCard title="شکایت/ریسک" value={activity.complaints.length} description="گزارش، شکایت و ریسک مرتبط" tone={activity.complaints.length || ["high", "critical"].includes(getRisk(record)) ? "rose" : "slate"} icon={<ShieldAlert className="h-5 w-5" />} />
      </div> : null}

      <div className={cn("grid gap-4", activeTab === "overview" || activeTab === "security" ? "xl:grid-cols-[minmax(0,1fr)_360px]" : "xl:grid-cols-1")}>
        <div className="space-y-4">
          {activeTab === "edit" && editing ? (
            <Card className="overflow-visible">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
                <div><p className="text-sm font-black text-slate-950">ویرایش اختصاصی کاربر</p><p className="mt-1 text-xs font-bold text-slate-500">این فرم فقط برای کاربران است و از فرم عمومی موجودیت‌ها جداست.</p></div>
                <Button onClick={() => save()} disabled={saving || avatarUploading}><Save className="h-4 w-4" />{saving ? "در حال ذخیره…" : "ذخیره تغییرات"}</Button>
              </div>
              <div className="p-4"><UserFormFields form={form} onChange={(update) => setForm((current) => current ? typeof update === "function" ? update(current) : update : current)} onToggleRestriction={updateRestriction} onAvatarBusyChange={setAvatarUploading} /></div>
            </Card>
          ) : null}

          {activeTab === "security" && canResetPassword && !(record.provisionedByAdmin === true && record.claimStatus !== "handed_over") ? (
            <Card id="user-password-card" className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-violet-700" /><p className="text-sm font-black text-slate-950">امنیت حساب و رمز عبور</p></div>
                  <p className="mt-2 text-xs font-bold leading-6 text-slate-500">مدیر کل می‌تواند برای این کاربر رمز جدید تعیین کند. پس از تغییر، همه نشست‌های فعال کاربر بسته می‌شوند و ورود با کد یک‌بارمصرف همچنان فعال می‌ماند.</p>
                </div>
                <Button variant="secondary" onClick={() => { setPasswordOpen((value) => !value); if (passwordOpen) setTemporaryPassword(""); }} disabled={resettingPassword}>{passwordOpen ? "بستن" : "تغییر رمز عبور"}</Button>
              </div>
              {passwordOpen ? (
                <div className="mt-4 grid gap-3 lg:grid-cols-2">
                  <fieldset className="lg:col-span-2">
                    <legend className="mb-2 text-xs font-black text-slate-600">روش بازنشانی</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-3", passwordMode === "temporary" ? "border-violet-300 bg-violet-50/60" : "border-slate-200 bg-white")}>
                        <input type="radio" name="password-reset-mode" checked={passwordMode === "temporary"} onChange={() => { setPasswordMode("temporary"); setPasswordError(""); }} className="mt-1 accent-violet-700" />
                        <span><span className="block text-xs font-black text-slate-800">رمز موقت امن</span><span className="mt-1 block text-[11px] font-bold leading-5 text-slate-500">۳۰ دقیقه اعتبار و اجبار تغییر در اولین ورود</span></span>
                      </label>
                      {canSetManualPassword ? <label className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-3", passwordMode === "manual" ? "border-violet-300 bg-violet-50/60" : "border-slate-200 bg-white")}>
                        <input type="radio" name="password-reset-mode" checked={passwordMode === "manual"} onChange={() => { setPasswordMode("manual"); setPasswordError(""); }} className="mt-1 accent-violet-700" />
                        <span><span className="block text-xs font-black text-slate-800">رمز دستی</span><span className="mt-1 block text-[11px] font-bold leading-5 text-slate-500">فقط برای سوپر ادمین؛ رمز هرگز در Audit ذخیره نمی‌شود</span></span>
                      </label> : null}
                    </div>
                  </fieldset>
                  {passwordMode === "manual" ? <label className="block">
                    <span className="mb-1.5 block text-xs font-black text-slate-600">رمز جدید</span>
                    <div className="flex items-center rounded-2xl border border-slate-200 bg-white px-3 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
                      <input type={showPassword ? "text" : "password"} value={newPassword} onChange={(event) => { setNewPassword(event.target.value); setPasswordError(""); }} autoComplete="new-password" minLength={8} maxLength={128} aria-invalid={Boolean(passwordError)} aria-describedby="admin-password-help admin-password-error" dir="rtl" className="min-w-0 flex-1 bg-transparent py-3 text-right text-sm font-bold text-slate-900 outline-none" placeholder="حداقل ۸ کاراکتر؛ شامل حرف و عدد" />
                      <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "پنهان کردن رمز" : "نمایش رمز"} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-violet-700">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                    </div>
                    <span id="admin-password-help" className="mt-1.5 block text-[11px] font-bold text-slate-400">حداقل ۸ کاراکتر، شامل حداقل یک حرف و یک عدد</span>
                    {passwordError ? <span id="admin-password-error" role="alert" className="mt-1 block text-xs font-black text-rose-700">{passwordError}</span> : null}
                  </label> : null}
                  {passwordMode === "manual" ? <label className="block">
                    <span className="mb-1.5 block text-xs font-black text-slate-600">تکرار رمز جدید</span>
                    <input type={showPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => { setConfirmPassword(event.target.value); setPasswordError(""); }} autoComplete="new-password" minLength={8} maxLength={128} aria-invalid={Boolean(passwordError)} dir="rtl" className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-3 text-right text-sm font-bold text-slate-900 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
                  </label> : null}
                  <label className="block lg:col-span-2">
                    <span className="mb-1.5 block text-xs font-black text-slate-600">دلیل تغییر رمز</span>
                    <textarea value={passwordReason} onChange={(event) => setPasswordReason(event.target.value)} rows={2} maxLength={1200} className="w-full resize-none rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold leading-6 text-slate-800 outline-none focus:border-violet-300 focus:ring-4 focus-within:ring-violet-100" placeholder="مثلاً: درخواست کاربر در تیکت پشتیبانی" />
                  </label>
                  <div className="lg:col-span-2">
                    <Button onClick={() => void resetPassword()} disabled={resettingPassword} className="w-full justify-center"><KeyRound className="h-4 w-4" />{resettingPassword ? "در حال بازنشانی…" : passwordMode === "temporary" ? "ساخت رمز موقت و بستن نشست‌ها" : "ثبت رمز جدید و بستن نشست‌ها"}</Button>
                  </div>
                  {temporaryPassword ? <div className="lg:col-span-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4" role="status">
                    <p className="text-xs font-black text-emerald-800">رمز موقت را فقط همین حالا به کاربر منتقل کنید</p>
                    <div className="mt-2 flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2" dir="ltr">
                      <code className="min-w-0 flex-1 select-all text-center text-lg font-black tracking-[0.18em] text-slate-900">{temporaryPassword}</code>
                      <button type="button" onClick={() => void navigator.clipboard?.writeText(temporaryPassword)} aria-label="کپی رمز موقت" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-emerald-700 hover:bg-emerald-50"><Copy className="h-4 w-4" /></button>
                    </div>
                    <p className="mt-2 text-[11px] font-bold leading-5 text-emerald-700">این رمز در سیستم ذخیره نمی‌شود و کاربر باید حداکثر تا ۳۰ دقیقه آن را به رمز دائمی تبدیل کند.</p>
                  </div> : null}
                </div>
              ) : null}
            </Card>
          ) : null}

          {activeTab === "onboarding" ? <UserOnboardingPanel key={id} userId={id} formatDate={formatAdminPersianDateTime} /> : null}
          {activeTab === "overview" ? <RelatedSection title="محصولات این پروفایل" rows={activity.products} empty="محصولی برای این شخص ثبت نشده" hrefBase="/admin/products" /> : null}
          {activeTab === "activity" ? <>
            <RelatedSection title="محصولات این شخص" rows={activity.products} empty="محصولی ثبت نشده" hrefBase="/admin/products" />
            <RelatedSection title="کامنت‌های کاربر" rows={activity.comments} empty="کامنتی برای این کاربر ثبت نشده" hrefBase="/admin/comments" />
            <RelatedSection title="پرداخت‌ها و همراهی‌ها" rows={activity.payments} empty="پرداختی برای این کاربر پیدا نشد" hrefBase="/admin/payments" />
            <RelatedSection title="نیازها و سیگنال‌ها" rows={[...activity.needs, ...activity.signals]} empty="نیاز یا سیگنالی برای این کاربر ثبت نشده" hrefBase="/admin/needs" />
            <RelatedSection title="تیکت‌ها و شکایت‌ها" rows={[...activity.tickets, ...activity.complaints]} empty="پرونده پشتیبانی فعالی دیده نشد" hrefBase="/admin/tickets" />
          </> : null}
        </div>

        <div className="space-y-4 xl:sticky xl:top-4 xl:self-start">
          {activeTab === "overview" ? <>
            <ActionHub slug="users" entity="users" record={record} onDone={load} compact />
            {record.provisionedByAdmin === true && record.claimStatus !== "handed_over" ? (
              <Card className="space-y-3 p-4">
                <p className="text-sm font-black text-slate-950">تحویل کنترل‌شده پروفایل</p>
                <p className="text-xs font-bold leading-6 text-slate-600">فقط پس از تأیید راه تماس در حساب واقعی دریافت‌کننده و بررسی مستند مالکیت، از مسیر ادغام حساب استفاده کن. نام مشابه یا ورود اطلاعات تماس به تنهایی کافی نیست.</p>
                <input className="admin-input" value={handoverTargetId} onChange={(e) => setHandoverTargetId(e.target.value)} placeholder="شناسه حساب واقعی دریافت‌کننده" dir="ltr" aria-label="شناسه حساب دریافت‌کننده" />
                <input className="admin-input" value={handoverTicketId} onChange={(e) => setHandoverTicketId(e.target.value)} placeholder="شناسه تیکت معتبر ادغام" dir="ltr" aria-label="شناسه تیکت ادغام" />
                <textarea className="admin-textarea min-h-20" value={handoverReason} onChange={(e) => setHandoverReason(e.target.value)} placeholder="دلیل و مستند بررسی مالکیت (حداقل ۱۰ کاراکتر)" aria-label="دلیل تحویل" />
                <Button onClick={() => void submitHandover()} disabled={handoverBusy} className="w-full justify-center">{handoverBusy ? "در حال بررسی…" : "بررسی و ثبت تحویل پروفایل"}</Button>
              </Card>
            ) : null}
            <Card className="p-4">
              <div className="flex items-center gap-2"><UserCog className="h-5 w-5 text-violet-700" /><p className="text-sm font-black text-slate-950">اقدام‌های سریع حساب</p></div>
              <p className="mt-2 text-xs font-bold leading-6 text-slate-500">برای تغییر وضعیت کلی حساب، یکی از اقدام‌های زیر را انتخاب کنید.</p>
              <div className="mt-3 grid gap-2">
                {QUICK_STATUSES.map((item) => { const Icon = item.icon; return <Button key={item.status} variant={item.tone} onClick={() => quickStatus(item.status)} disabled={saving || status === item.status} className="w-full justify-start"><Icon className="h-4 w-4" />{item.label}</Button>; })}
                {status === "removed" ? <Link href="/admin/deletion-archive" className="inline-flex min-h-11 w-full items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 text-xs font-black text-amber-800 no-underline hover:bg-amber-100"><Ban className="h-4 w-4" />این حساب حذف شده؛ مشاهده بایگانی</Link> : <Button variant="danger" onClick={() => { setDeleteError(""); setMessage(null); setDeleteTarget(record); }} disabled={saving} className="w-full justify-start"><Ban className="h-4 w-4" />حذف حساب کاربری</Button>}
              </div>
            </Card>
          </> : null}
          {activeTab === "security" ? <Card className="overflow-hidden border-amber-200">
            <div className="border-b border-amber-100 bg-amber-50/70 p-4">
              <div className="flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-amber-700" /><p className="text-sm font-black text-slate-950">محدودیت‌های دقیق حساب</p></div>
              <p className="mt-2 text-xs font-bold leading-6 text-amber-900/75">هر گزینه فقط همان قابلیت را می‌بندد؛ وضعیت «محدود» به‌تنهایی تعیین نمی‌کند چه چیزی متوقف شود.</p>
            </div>
            <div className="space-y-2 p-4">
              {RESTRICTION_OPTIONS.map((item) => {
                const checked = form.restrictions.includes(item.value);
                return (
                  <label key={item.value} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition", checked ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-white hover:border-amber-200 hover:bg-amber-50/40")}>
                    <input type="checkbox" checked={checked} onChange={() => updateRestriction(item.value)} className="mt-1 h-4 w-4 shrink-0 accent-amber-600" />
                    <span className="min-w-0"><span className="block text-xs font-black text-slate-900">{item.label}</span><span className="mt-1 block text-[11px] font-bold leading-5 text-slate-500">{item.description}</span></span>
                  </label>
                );
              })}
              <label className="block pt-2"><span className="mb-1.5 block text-xs font-black text-slate-600">دلیل محدودیت (برای Audit)</span><textarea className="admin-textarea min-h-24" value={form.restrictionReason} onChange={(event) => setForm({ ...form, restrictionReason: event.target.value })} placeholder="مثلاً: گزارش سوءاستفاده در پرداخت" /></label>
              <Button onClick={() => void save({ ...form, status: form.restrictions.length ? "limited" : form.status })} disabled={saving} className="w-full justify-center"><Save className="h-4 w-4" />{saving ? "در حال ذخیره…" : "ذخیره محدودیت‌ها"}</Button>
              <p className="text-[11px] font-bold leading-5 text-slate-400">{form.restrictions.length ? `${form.restrictions.length} محدودیت انتخاب شده` : "هیچ محدودیت جزئی فعالی انتخاب نشده است"}</p>
            </div>
          </Card> : null}
        </div>
      </div>
      {deleteTarget ? <DeleteUserDialog user={deleteTarget} saving={saving} error={deleteError} onClose={() => { if (saving) return; setDeleteTarget(null); setDeleteError(""); }} onDelete={deleteUser} /> : null}
    </div>
  );
}

function Mini({
  label,
  value,
  title,
  interactive = false,
  onClick,
}: {
  label: string;
  value: unknown;
  title?: string;
  interactive?: boolean;
  onClick?: () => void;
}) {
  const content = (
    <>
      <p className="text-[10px] font-black text-slate-400">{label}</p>
      <div className="mt-1 flex min-w-0 items-center justify-center gap-1.5">
        {interactive ? <Copy className="h-3.5 w-3.5 shrink-0 text-violet-500" aria-hidden="true" /> : null}
        <p className={cn(
          "min-w-0 whitespace-normal break-words text-[11px] font-black leading-5 text-slate-800",
          interactive && "font-mono tabular-nums",
        )}>
          {String(value ?? "—")}
        </p>
      </div>
    </>
  );

  if (interactive) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title}
        aria-label={`${label}؛ برای کپی شناسه کامل کلیک کنید`}
        className="group rounded-2xl bg-white p-2 ring-1 ring-slate-100 transition duration-200 hover:-translate-y-0.5 hover:bg-violet-50 hover:ring-violet-200 hover:shadow-[0_8px_20px_rgba(124,58,237,.10)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
      >
        {content}
      </button>
    );
  }

  return <div className="rounded-2xl bg-white p-2 ring-1 ring-slate-100">{content}</div>;
}

function RelatedSection({ title, rows, empty, hrefBase }: { title: string; rows: AnyRecord[]; empty: string; hrefBase: string }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-white p-4"><div><p className="text-sm font-black text-slate-950">{title}</p><p className="mt-1 text-xs font-bold text-slate-400">{rows.length} رکورد مرتبط</p></div><Badge>{rows.length}</Badge></div>
      <div className="divide-y divide-slate-100">
        {rows.length ? rows.slice(0, 8).map((row) => <RelatedRow key={String(row.id ?? row.title)} row={row} hrefBase={hrefBase} />) : <div className="p-6 text-center text-xs font-black text-slate-400">{empty}</div>}
      </div>
    </Card>
  );
}

function RelatedRow({ row, hrefBase }: { row: AnyRecord; hrefBase: string }) {
  const id = String(row.id ?? "");
  const title = String(row.title ?? row.subject ?? row.body ?? row.id ?? "رکورد");
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-3">
      <div className="min-w-0 flex items-start gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-slate-50 text-slate-500 ring-1 ring-slate-100"><FileText className="h-4 w-4" /></div>
        <div className="min-w-0"><p className="truncate text-sm font-black text-slate-800">{title}</p><div className="mt-1 flex flex-wrap gap-1.5"><Badge>{id}</Badge><StatusBadge status={getStatus(row)} /><RiskBadge risk={getRisk(row)} /></div></div>
      </div>
      {id ? <Link href={`${hrefBase}/${encodeURIComponent(id)}`} className="inline-flex h-8 items-center rounded-xl bg-slate-100 px-3 text-xs font-black text-slate-700 transition hover:bg-slate-200">مشاهده</Link> : null}
    </div>
  );
}
