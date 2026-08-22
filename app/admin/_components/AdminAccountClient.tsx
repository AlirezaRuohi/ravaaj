"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, KeyRound, Laptop, LogOut, Monitor, RefreshCw, Save, ShieldCheck, Smartphone, XCircle } from "lucide-react";
import { AdminToast, Badge, Button, Card, PageHeader } from "./AdminPrimitives";

type AdminAccount = { name?: string; email: string; role: string; mustChangePassword?: boolean };
type AdminSessionRow = {
  id: string; ipAddress: string | null; userAgent: string | null; createdAt: string; lastSeenAt: string;
  expiresAt: string; revokedAt: string | null; revokedReason: string | null; active: boolean; current: boolean;
};

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function getDeviceInfo(userAgent: string | null) {
  const value = userAgent ?? "";
  const device = /iPad|Tablet/i.test(value) ? "تبلت" : /iPhone|Android.*Mobile|Mobile/i.test(value) ? "موبایل" : "رایانه";
  const browser = /Edg\//i.test(value) ? "Edge" : /Chrome\//i.test(value) ? "Chrome" : /Firefox\//i.test(value) ? "Firefox" : /Safari\//i.test(value) && !/Chrome\//i.test(value) ? "Safari" : "مرورگر ناشناس";
  return { device, browser };
}

function DeviceIcon({ userAgent }: { userAgent: string | null }) {
  const { device } = getDeviceInfo(userAgent);
  const Icon = device === "موبایل" ? Smartphone : device === "تبلت" ? Laptop : Monitor;
  return <Icon className="h-5 w-5" aria-hidden="true" />;
}

export function AdminAccountClient({ admin }: { admin: AdminAccount }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState(admin.name ?? "");
  const [email, setEmail] = useState(admin.email);
  const [message, setMessage] = useState<{ type: "ok" | "error" | "warning"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [sessions, setSessions] = useState<AdminSessionRow[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const closeMessage = useCallback(() => setMessage(null), []);
  const loadSessions = useCallback(async () => {
    setSessionsLoading(true); setSessionsError(null);
    try {
      const response = await fetch("/api/admin/auth/sessions", { credentials: "include", cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message ?? "نشست‌ها دریافت نشدند.");
      setSessions(Array.isArray(payload.sessions) ? payload.sessions : []);
      setStorageAvailable(payload.storageAvailable !== false);
    } catch (error) {
      setSessionsError(error instanceof Error ? error.message : "نشست‌ها دریافت نشدند.");
    } finally { setSessionsLoading(false); }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { void loadSessions(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadSessions]);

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
  async function revokeSession(session: AdminSessionRow) {
    if (!window.confirm("از این نشست خارج شویم؟")) return;
    setRevokingId(session.id);
    try {
      const response = await fetch("/api/admin/auth/sessions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: session.id }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message ?? "خروج از نشست انجام نشد.");
      setMessage({ type: "ok", text: "نشست غیرفعال شد." });
      await loadSessions();
    } catch (error) { setMessage({ type: "error", text: error instanceof Error ? error.message : "خروج از نشست انجام نشد." }); }
    finally { setRevokingId(null); }
  }

  const activeSessions = useMemo(() => sessions.filter((session) => session.active), [sessions]);
  const inactiveSessions = useMemo(() => sessions.filter((session) => !session.active), [sessions]);
  return <div dir="rtl" className="space-y-5">
    <PageHeader title="حساب ادمین" description="نام، ایمیل و رمز ورود حساب خودت را مدیریت کن." badge={admin.role} />
    {admin.mustChangePassword ? <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-black text-amber-800">برای فعال‌شدن دسترسی پنل، رمز اولیه را همین حالا تغییر بده.</div> : null}
    <AdminToast message={message} onClose={closeMessage} />
    <Card className="max-w-2xl p-5">
      <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-violet-50 text-violet-700"><ShieldCheck className="h-5 w-5" /></span><div><p className="font-black text-slate-950">{name || email}</p><p dir="ltr" className="text-xs font-bold text-slate-400">{email}</p></div></div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2"><label><span className="mb-1.5 block text-xs font-black text-slate-600">نام نمایشی</span><input className="admin-input" value={name} onChange={(event) => setName(event.target.value)} /></label><label><span className="mb-1.5 block text-xs font-black text-slate-600">ایمیل ورود</span><input className="admin-input" dir="ltr" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label></div>
      <div className="mt-3 flex justify-end"><Button onClick={() => void saveProfile()} disabled={saving || !name.trim() || !email.trim()}><Save className="h-4 w-4" />ذخیره مشخصات</Button></div><div className="my-6 border-t border-slate-100" />
      <div className="grid gap-4 sm:grid-cols-2"><label><span className="mb-1.5 block text-xs font-black text-slate-600">رمز جدید</span><div className="relative"><KeyRound className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" /><input className="admin-input text-right !pl-10" dir="rtl" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="حداقل ۸ کاراکتر، شامل حرف و عدد" /></div></label><label><span className="mb-1.5 block text-xs font-black text-slate-600">تکرار رمز جدید</span><input className="admin-input text-right" dir="rtl" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label></div>
      <div className="mt-5 flex justify-end"><Button onClick={() => void submit()} disabled={saving || !password || !confirmPassword}>{saving ? "در حال ذخیره…" : "تغییر رمز ورود"}</Button></div>
    </Card>
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2"><Clock3 className="h-5 w-5 text-violet-700" /><h2 className="text-lg font-black text-slate-950">نشست‌های ورود</h2></div><p className="mt-1 text-sm font-bold text-slate-500">دستگاه‌هایی که با حساب ادمین وارد شده‌اند را بررسی و نشست‌های دیگر را قطع کن.</p></div><Button type="button" variant="secondary" size="sm" onClick={() => void loadSessions()} disabled={sessionsLoading}><RefreshCw className={sessionsLoading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />به‌روزرسانی</Button></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3"><p className="text-xs font-black text-emerald-700">فعال</p><p className="mt-1 text-2xl font-black tabular-nums text-emerald-900">{activeSessions.length}</p></div><div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-xs font-black text-slate-600">غیرفعال</p><p className="mt-1 text-2xl font-black tabular-nums text-slate-900">{inactiveSessions.length}</p></div><div className="rounded-xl border border-violet-100 bg-violet-50/60 p-3"><p className="text-xs font-black text-violet-700">مجموع ثبت‌شده</p><p className="mt-1 text-2xl font-black tabular-nums text-violet-900">{sessions.length}</p></div></div>
      {sessionsError ? <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">{sessionsError}</div> : null}{!storageAvailable && !sessionsError ? <div role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">تاریخچه نشست‌ها هنوز روی سرور فعال نشده است.</div> : null}
      {sessionsLoading ? <p className="mt-6 text-sm font-bold text-slate-500">در حال دریافت نشست‌ها…</p> : <div className="mt-6 space-y-6"><SessionList title="نشست‌های فعال" sessions={activeSessions} onRevoke={revokeSession} revokingId={revokingId} empty="نشست فعال دیگری ثبت نشده است." /><SessionList title="نشست‌های غیرفعال" sessions={inactiveSessions} empty="نشست غیرفعالی ثبت نشده است." /></div>}
    </Card>
  </div>;
}

function SessionList({ title, sessions, empty, onRevoke, revokingId }: { title: string; sessions: AdminSessionRow[]; empty: string; onRevoke?: (session: AdminSessionRow) => void; revokingId?: string | null }) {
  return <section aria-labelledby={`admin-${title}`}><h3 id={`admin-${title}`} className="text-sm font-black text-slate-800">{title}</h3>{sessions.length === 0 ? <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-5 text-sm font-bold text-slate-500">{empty}</p> : <div className="mt-3 space-y-3">{sessions.map((session) => <SessionRow key={session.id} session={session} onRevoke={onRevoke} revoking={revokingId === session.id} />)}</div>}</section>;
}

function SessionRow({ session, onRevoke, revoking }: { session: AdminSessionRow; onRevoke?: (session: AdminSessionRow) => void; revoking: boolean }) {
  const { device, browser } = getDeviceInfo(session.userAgent);
  return <article className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex flex-wrap items-start gap-3"><div className={session.active ? "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700" : "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500"}><DeviceIcon userAgent={session.userAgent} /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-black text-slate-900">{device} · {browser}</p>{session.current ? <Badge tone="violet">این دستگاه</Badge> : null}{session.active ? <Badge tone="emerald"><CheckCircle2 className="h-3 w-3" />فعال</Badge> : <Badge tone="slate"><XCircle className="h-3 w-3" />غیرفعال</Badge>}</div><p className="mt-1 break-all text-xs font-bold text-slate-500">IP: {session.ipAddress || "ثبت نشده"}</p></div>{session.active && !session.current && onRevoke ? <Button type="button" variant="danger" size="sm" onClick={() => onRevoke(session)} disabled={revoking}><LogOut className="h-4 w-4" />{revoking ? "در حال خروج…" : "خروج از نشست"}</Button> : null}</div><dl className="mt-4 grid gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-3"><div><dt className="font-bold text-slate-400">ایجاد</dt><dd className="mt-1 font-black text-slate-700">{formatDate(session.createdAt)}</dd></div><div><dt className="font-bold text-slate-400">آخرین فعالیت</dt><dd className="mt-1 font-black text-slate-700">{formatDate(session.lastSeenAt)}</dd></div><div><dt className="font-bold text-slate-400">{session.active ? "انقضا" : "غیرفعال‌شدن"}</dt><dd className="mt-1 font-black text-slate-700">{formatDate(session.active ? session.expiresAt : session.revokedAt || session.expiresAt)}</dd></div></dl>{!session.active && session.revokedReason ? <p className="mt-3 text-xs font-bold text-slate-500">علت: {session.revokedReason === "logout" ? "خروج از حساب" : "قطع دستی نشست"}</p> : null}</article>;
}
