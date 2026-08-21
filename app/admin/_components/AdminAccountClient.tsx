"use client";

import { useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { Button, Card, PageHeader } from "./AdminPrimitives";

export function AdminAccountClient({ admin }: { admin: { name?: string; email: string; role: string } }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  async function submit() {
    setSaving(true); setMessage(null);
    const response = await fetch("/api/admin/auth/password-change", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password, confirmPassword }) });
    const json = await response.json().catch(() => ({}));
    setMessage({ ok: response.ok, text: json.message ?? "تغییر رمز انجام نشد." });
    if (response.ok) { setPassword(""); setConfirmPassword(""); }
    setSaving(false);
  }
  return <div dir="rtl" className="space-y-5"><PageHeader title="حساب ادمین" description="این حساب مستقل از کاربران رواج است. رمز ورود خودت را تغییر بده و تنظیمات امنیتی حسابت را بررسی کن." badge={admin.role} /><Card className="max-w-2xl p-5"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-violet-50 text-violet-700"><ShieldCheck className="h-5 w-5" /></span><div><p className="font-black text-slate-950">{admin.name || admin.email}</p><p dir="ltr" className="text-xs font-bold text-slate-400">{admin.email}</p></div></div>{message ? <p role={message.ok ? "status" : "alert"} className={`mt-4 rounded-xl px-3 py-2 text-sm font-black ${message.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{message.text}</p> : null}<div className="mt-5 grid gap-4 sm:grid-cols-2"><label><span className="mb-1.5 block text-xs font-black text-slate-600">رمز جدید</span><div className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-slate-400" /><input className="admin-input" dir="ltr" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="حداقل ۸ کاراکتر، شامل حرف و عدد" /></div></label><label><span className="mb-1.5 block text-xs font-black text-slate-600">تکرار رمز جدید</span><input className="admin-input" dir="ltr" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label></div><div className="mt-5 flex justify-end"><Button onClick={() => void submit()} disabled={saving || !password || !confirmPassword}>{saving ? "در حال ذخیره…" : "تغییر رمز ورود"}</Button></div></Card></div>;
}
