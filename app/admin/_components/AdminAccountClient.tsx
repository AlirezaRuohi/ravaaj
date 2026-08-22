"use client";

import { useState } from "react";
import { KeyRound, Save, ShieldCheck } from "lucide-react";
import { AdminToast, Button, Card, PageHeader } from "./AdminPrimitives";

export function AdminAccountClient({ admin }: { admin: { name?: string; email: string; role: string; mustChangePassword?: boolean } }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState(admin.name ?? "");
  const [email, setEmail] = useState(admin.email);
  const [message, setMessage] = useState<{ type: "ok" | "error" | "warning"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  async function submit() {
    setSaving(true); setMessage(null);
    const response = await fetch("/api/admin/auth/password-change", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password, confirmPassword }) });
    const json = await response.json().catch(() => ({}));
    setMessage({ type: response.ok ? "ok" : "error", text: json.message ?? "تغییر رمز انجام نشد." });
    if (response.ok) { setPassword(""); setConfirmPassword(""); }
    setSaving(false);
  }
  async function saveProfile() {
    setSaving(true); setMessage(null);
    const response = await fetch("/api/admin/auth/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email }) });
    const json = await response.json().catch(() => ({}));
    setMessage({ type: response.ok ? "ok" : "error", text: json.message ?? "ذخیره مشخصات انجام نشد." });
    setSaving(false);
  }
  return <div dir="rtl" className="space-y-5"><PageHeader title="حساب ادمین" description="نام، ایمیل و رمز ورود حساب خودت را مدیریت کن." badge={admin.role} />{admin.mustChangePassword ? <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-black text-amber-800">برای فعال‌شدن دسترسی پنل، رمز اولیه را همین حالا تغییر بده.</div> : null}<AdminToast message={message} onClose={() => setMessage(null)} /><Card className="max-w-2xl p-5"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-violet-50 text-violet-700"><ShieldCheck className="h-5 w-5" /></span><div><p className="font-black text-slate-950">{name || email}</p><p dir="ltr" className="text-xs font-bold text-slate-400">{email}</p></div></div><div className="mt-5 grid gap-4 sm:grid-cols-2"><label><span className="mb-1.5 block text-xs font-black text-slate-600">نام نمایشی</span><input className="admin-input" value={name} onChange={(event) => setName(event.target.value)} /></label><label><span className="mb-1.5 block text-xs font-black text-slate-600">ایمیل ورود</span><input className="admin-input" dir="ltr" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label></div><div className="mt-3 flex justify-end"><Button onClick={() => void saveProfile()} disabled={saving || !name.trim() || !email.trim()}><Save className="h-4 w-4" />ذخیره مشخصات</Button></div><div className="my-6 border-t border-slate-100" /><div className="grid gap-4 sm:grid-cols-2"><label><span className="mb-1.5 block text-xs font-black text-slate-600">رمز جدید</span><div className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-slate-400" /><input className="admin-input" dir="ltr" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="حداقل ۸ کاراکتر، شامل حرف و عدد" /></div></label><label><span className="mb-1.5 block text-xs font-black text-slate-600">تکرار رمز جدید</span><input className="admin-input" dir="ltr" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label></div><div className="mt-5 flex justify-end"><Button onClick={() => void submit()} disabled={saving || !password || !confirmPassword}>{saving ? "در حال ذخیره…" : "تغییر رمز ورود"}</Button></div></Card></div>;
}
