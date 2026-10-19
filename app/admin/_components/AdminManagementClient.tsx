"use client";

import { useCallback, useEffect, useState } from "react";
import { Edit3, Eye, EyeOff, Plus, RefreshCw, ShieldCheck, Trash2, UserCog, UserX, X } from "lucide-react";
import { AdminToast, Badge, Button, Card, PageHeader, cn } from "./AdminPrimitives";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type AdminRow = { id: string; userId: string | null; email: string; name: string; role: string; permissions: string[]; status: string; mfaEnabled: boolean; mustChangePassword: boolean; lastSeenAt: string | null; createdAt: string };
// `linkMode` keeps the two ways of creating a panel account apart: a standalone
// admin, or a promotion of one existing account whose identifier the operator
// types. The whole user list is deliberately not fetched here — it leaked every
// account into the form and only one of them was ever needed.
type Draft = { id?: string; userId: string; linkMode: "standalone" | "existing"; name: string; email: string; role: string; status: "active" | "disabled"; mfaEnabled: boolean; password: string };
const ROLE_OPTIONS = ["super_admin", "admin", "ادمین عملیات", "ادمین محتوا", "ادمین کمپین", "ادمین مالی", "ادمین احراز و اعتماد", "ادمین پشتیبانی", "ادمین رشد و لانچ", "تحلیل‌گر", "ممیز/Auditor"];
const EMPTY: Draft = { userId: "", linkMode: "standalone", name: "", email: "", role: "admin", status: "active", mfaEnabled: true, password: "" };

export function AdminManagementClient() {
  const [rows, setRows] = useState<AdminRow[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error" | "warning"; text: string } | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const closeMessage = useCallback(() => setMessage(null), []);

  const load = useCallback(async () => {
    setLoading(true);
    const response = await fetch("/api/admin/admins", { cache: "no-store" });
    const json = await response.json().catch(() => ({}));
    if (response.ok) setRows(Array.isArray(json.data) ? json.data : []);
    else setMessage({ type: "error", text: json.error ?? "دریافت ادمین‌ها انجام نشد." });
    setLoading(false);
  }, []);
  useEffect(() => scheduleEffectTask(load), [load]);

  useEffect(() => {
    if (!draft) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) {
        setDraft(null);
        setShowPassword(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [draft, saving]);

  async function save() {
    if (!draft) return;
    const identifier = draft.linkMode === "existing" ? draft.userId.trim() : "";
    if (!draft.id && draft.linkMode === "existing" && !identifier) {
      setMessage({ type: "error", text: "شناسه کاربر را وارد کنید یا گزینه حساب مستقل را انتخاب کنید." });
      return;
    }
    setSaving(true); setMessage(null);
    try {
      const response = await fetch(draft.id ? `/api/admin/admins/${encodeURIComponent(draft.id)}` : "/api/admin/admins", { method: draft.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...draft, userId: identifier }) });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage({ type: "error", text: json.error ?? json.message ?? "ذخیره ادمین انجام نشد." });
        return;
      }
      setDraft(null);
      setShowPassword(false);
      setMessage({ type: json.reloginRequired ? "warning" : "ok", text: json.message ?? "ذخیره شد." });
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "ارتباط با سرور برای ذخیره ادمین برقرار نشد." });
    } finally {
      setSaving(false);
    }
  }

  async function demote(admin: AdminRow) {
    if (!window.confirm("این ادمین به کاربر عادی برگردانده شود؟")) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/admins/${encodeURIComponent(admin.id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ demoteToUser: true }) });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error ?? "تنزل ادمین انجام نشد.");
      setMessage({ type: "ok", text: json.message ?? "ادمین به کاربر برگردانده شد." });
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "تنزل ادمین انجام نشد." });
    } finally { setSaving(false); }
  }

  /** Deleting the panel account is the only removal that also works for a standalone admin. */
  async function remove(admin: AdminRow) {
    const confirmation = admin.userId
      ? `حساب ادمین «${admin.name}» حذف شود؟ کاربر متصل به آن به کاربر عادی برمی‌گردد.`
      : `حساب ادمین «${admin.name}» حذف شود؟ این کار قابل بازگشت نیست.`;
    if (!window.confirm(confirmation)) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/admins/${encodeURIComponent(admin.id)}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: "حذف حساب ادمین از پنل مدیریت" }) });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error ?? "حذف ادمین انجام نشد.");
      setMessage({ type: "ok", text: json.message ?? "حساب ادمین حذف شد." });
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "حذف ادمین انجام نشد." });
    } finally { setSaving(false); }
  }

  return <div dir="rtl" className="space-y-5">
    <PageHeader title="مدیریت ادمین‌ها" description="حساب‌های پنل از کاربران عادی جدا هستند. فقط سوپرادمین می‌تواند نقش، وضعیت، رمز و ورود دومرحله‌ای ادمین‌ها را تنظیم کند." badge="فقط سوپرادمین" action={<div className="flex gap-2"><Button variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4" />به‌روزرسانی</Button><Button onClick={() => setDraft({ ...EMPTY })}><Plus className="h-4 w-4" />ادمین جدید</Button></div>} />
    <AdminToast message={message} onClose={closeMessage} />
    <Card className="overflow-hidden"><div className="grid gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 text-xs font-black text-slate-500 sm:grid-cols-[1.4fr_1.2fr_1fr_.8fr_.8fr_auto]"><span>ادمین</span><span>ایمیل</span><span>نقش</span><span>وضعیت</span><span>ورود OTP</span><span>عملیات</span></div>{loading ? <div className="p-8 text-center text-sm font-bold text-slate-400">در حال دریافت ادمین‌ها…</div> : rows.map((admin) => <div key={admin.id} className="grid items-center gap-3 border-b border-slate-100 px-4 py-4 text-sm sm:grid-cols-[1.4fr_1.2fr_1fr_.8fr_.8fr_auto]"><div className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><UserCog className="h-5 w-5" /></span><div className="min-w-0"><p className="truncate font-black text-slate-900">{admin.name}</p><p className="truncate text-[11px] font-bold text-slate-400">{admin.userId ? "متصل به حساب کاربری" : "حساب مستقل پنل"}</p></div></div><span dir="ltr" className="truncate text-left text-xs font-bold text-slate-600">{admin.email}</span><span className="text-xs font-black text-slate-700">{admin.role}</span><div className="flex flex-wrap gap-1.5"><Badge tone={admin.status === "active" ? "emerald" : "rose"}>{admin.status === "active" ? "فعال" : "غیرفعال"}</Badge>{admin.mustChangePassword ? <Badge tone="amber">تغییر رمز لازم</Badge> : null}</div><Badge tone={admin.mfaEnabled ? "violet" : "slate"}>{admin.mfaEnabled ? "فعال" : "خاموش"}</Badge><div className="flex flex-wrap gap-2"><Button variant="secondary" size="sm" onClick={() => setDraft({ id: admin.id, userId: admin.userId ?? "", linkMode: "standalone", name: admin.name, email: admin.email, role: admin.role, status: admin.status === "active" ? "active" : "disabled", mfaEnabled: admin.mfaEnabled, password: "" })}><Edit3 className="h-4 w-4" />ویرایش</Button>{admin.userId ? <Button variant="secondary" size="sm" disabled={saving} onClick={() => void demote(admin)}><UserX className="h-4 w-4" />بازگردانی به کاربر</Button> : null}<Button variant="danger" size="sm" disabled={saving} onClick={() => void remove(admin)}><Trash2 className="h-4 w-4" />حذف ادمین</Button></div></div>)}</Card>
    {draft ? <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) { setDraft(null); setShowPassword(false); } }}><div className="relative w-full max-w-2xl rounded-3xl border border-violet-100 bg-white p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="admin-editor-title"><button type="button" onClick={() => { if (!saving) { setDraft(null); setShowPassword(false); } }} disabled={saving} aria-label="بستن فرم" title="بستن فرم" className="absolute left-3 top-3 grid h-10 w-10 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-300 disabled:cursor-not-allowed disabled:opacity-50"><X className="h-5 w-5" /></button><div className="flex items-start justify-between gap-4 pl-10"><div><p className="text-xs font-black text-violet-700">پنل مدیریت</p><h2 id="admin-editor-title" className="mt-1 text-xl font-black text-slate-950">{draft.id ? "ویرایش ادمین" : "ساخت ادمین جدید"}</h2></div><ShieldCheck className="h-6 w-6 text-violet-700" /></div><div className="mt-5 grid gap-4 sm:grid-cols-2">{!draft.id ? <fieldset className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:col-span-2"><legend className="px-1 text-xs font-black text-slate-600">نوع حساب ادمین</legend><div className="grid gap-2 sm:grid-cols-2"><label className={cn("flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2 transition", draft.linkMode === "standalone" ? "border-violet-300 bg-white" : "border-slate-200 bg-white/60")}><input type="radio" name="admin-link-mode" className="mt-1 h-4 w-4 accent-violet-600" checked={draft.linkMode === "standalone"} onChange={() => setDraft({ ...draft, linkMode: "standalone", userId: "" })} /><span><span className="block text-sm font-black text-slate-800">حساب مستقل</span><span className="mt-0.5 block text-[11px] font-bold text-slate-500">ادمین تازه، بدون اتصال به هیچ حساب کاربری</span></span></label><label className={cn("flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2 transition", draft.linkMode === "existing" ? "border-violet-300 bg-white" : "border-slate-200 bg-white/60")}><input type="radio" name="admin-link-mode" className="mt-1 h-4 w-4 accent-violet-600" checked={draft.linkMode === "existing"} onChange={() => setDraft({ ...draft, linkMode: "existing" })} /><span><span className="block text-sm font-black text-slate-800">ارتقا از کاربر موجود</span><span className="mt-0.5 block text-[11px] font-bold text-slate-500">شناسه کاربر را وارد کنید تا همان حساب، ادمین شود</span></span></label></div>{draft.linkMode === "existing" ? <label className="mt-3 block"><span className="mb-1.5 block text-xs font-black text-slate-600">شناسه کاربر</span><input className="admin-input" dir="ltr" autoComplete="off" value={draft.userId} onChange={(event) => setDraft({ ...draft, userId: event.target.value })} placeholder="cmri7cile0001l4045m2atxg6" /><span className="mt-1.5 block text-[11px] font-bold text-slate-500">شناسه را از نشانی صفحه همان کاربر در بخش «کاربران» بردارید؛ ایمیل، شماره موبایل یا نام کاربری هم پذیرفته می‌شود. اگر کاربری با آن پیدا نشود یا از قبل ادمین باشد، خطا نشان داده می‌شود.</span></label> : null}</fieldset> : null}<label className="block"><span className="mb-1.5 block text-xs font-black text-slate-600">{!draft.id && draft.linkMode === "existing" ? "نام نمایشی (خالی بماند = نام همان کاربر)" : "نام نمایشی"}</span><input className="admin-input" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label><label className="block"><span className="mb-1.5 block text-xs font-black text-slate-600">{!draft.id && draft.linkMode === "existing" ? "ایمیل ورود (خالی بماند = ایمیل همان کاربر)" : "ایمیل ورود"}</span><input className="admin-input" dir="ltr" type="email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} /></label><label className="block"><span className="mb-1.5 block text-xs font-black text-slate-600">نقش</span><select className="admin-input" value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })}>{ROLE_OPTIONS.map((role) => <option key={role} value={role}>{role}</option>)}</select></label><label className="block"><span className="mb-1.5 block text-xs font-black text-slate-600">وضعیت</span><select className="admin-input" value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as Draft["status"] })}><option value="active">فعال</option><option value="disabled">غیرفعال</option></select></label><label className="block sm:col-span-2"><span className="mb-1.5 block text-xs font-black text-slate-600">{draft.id ? "رمز جدید (اختیاری)" : "رمز اولیه"}</span><div className="relative"><input className="admin-input pl-12 pr-3 text-right" dir="rtl" type={showPassword ? "text" : "password"} autoComplete="new-password" value={draft.password} onChange={(event) => setDraft({ ...draft, password: event.target.value })} placeholder="۸+ کاراکتر؛ حرف کوچک، حرف بزرگ، عدد و کاراکتر ویژه" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "مخفی کردن رمز" : "نمایش رمز"} title={showPassword ? "مخفی کردن رمز" : "نمایش رمز"} className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-xl text-slate-400 transition hover:bg-violet-50 hover:text-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-300">{showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button></div></label><label className={cn("flex min-h-16 cursor-pointer items-center justify-between gap-4 rounded-2xl border px-4 py-3 transition", draft.mfaEnabled ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50")}><span><span className="block text-sm font-black text-slate-800">تأیید دو مرحله‌ای</span><span className="mt-1 block text-[11px] font-bold text-slate-500">{draft.mfaEnabled ? "کد ایمیل هنگام ورود اجباری است" : "ورود فقط با ایمیل و رمز انجام می‌شود"}</span></span><input type="checkbox" checked={draft.mfaEnabled} onChange={(event) => setDraft({ ...draft, mfaEnabled: event.target.checked })} className="h-5 w-5 accent-emerald-600" aria-label="روشن یا خاموش کردن تأیید دو مرحله‌ای" /></label></div><div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => { setDraft(null); setShowPassword(false); }}>انصراف</Button><Button onClick={() => void save()} disabled={saving}>{saving ? "در حال ذخیره…" : "ذخیره ادمین"}</Button></div></div></div> : null}
  </div>;
}
