"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { CheckCircle2, Clock3, KeyRound, Laptop, LogOut, Mail, Monitor, RefreshCw, Save, ShieldAlert, ShieldCheck, Smartphone, UserRound, XCircle } from "lucide-react";
import { AdminToast, Badge, Button, Card, PageHeader } from "./AdminPrimitives";
import { NotificationSettingsV2Panel } from "@/components/notifications/NotificationSettingsV2Panel";

type AdminAccount = { name?: string; email: string; role: string; mustChangePassword?: boolean; mfaEnabled?: boolean };
type AdminSessionRow = {
  id: string; ipAddress: string | null; userAgent: string | null; createdAt: string; lastSeenAt: string;
  expiresAt: string; revokedAt: string | null; revokedReason: string | null; active: boolean; current: boolean;
};
type AccountSection = "profile" | "security" | "notifications" | "sessions";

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
  const [currentPassword, setCurrentPassword] = useState("");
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
  const [activeSection, setActiveSection] = useState<AccountSection>(admin.mustChangePassword ? "security" : "profile");
  const [mfaEnabled, setMfaEnabled] = useState(Boolean(admin.mfaEnabled));
  const [mfaSaving, setMfaSaving] = useState(false);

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
    const response = await fetch("/api/admin/auth/password-change", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password, confirmPassword, ...(!admin.mustChangePassword ? { currentPassword } : {}) }),
    });
    const json = await response.json().catch(() => ({}));
    setMessage({ type: response.ok ? "ok" : "error", text: json.message ?? "تغییر رمز انجام نشد." });
    if (response.ok) {
      setCurrentPassword("");
      setPassword("");
      setConfirmPassword("");
      window.location.replace("/admin");
      return;
    }
    setSaving(false);
  }
  async function saveProfile() {
    setSaving(true); setMessage(null);
    const response = await fetch("/api/admin/auth/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email }) });
    const json = await response.json().catch(() => ({}));
    setMessage({ type: response.ok ? "ok" : "error", text: json.message ?? "ذخیره مشخصات انجام نشد." });
    setSaving(false);
  }
  async function toggleMfa(nextValue: boolean) {
    setMfaSaving(true); setMessage(null);
    try {
      const response = await fetch("/api/admin/auth/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mfaEnabled: nextValue }) });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.message ?? "تغییر وضعیت ورود دومرحله‌ای انجام نشد.");
      setMfaEnabled(nextValue);
      setMessage({ type: "ok", text: json.message ?? (nextValue ? "ورود دومرحله‌ای فعال شد." : "ورود دومرحله‌ای غیرفعال شد.") });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "تغییر وضعیت ورود دومرحله‌ای انجام نشد." });
    } finally { setMfaSaving(false); }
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
  const accountTabs: Array<{ id: AccountSection; label: string; description: string; icon: typeof UserRound }> = [
    { id: "profile", label: "پروفایل", description: "نام و ایمیل ورود", icon: UserRound },
    { id: "security", label: "امنیت", description: "تغییر رمز عبور", icon: ShieldAlert },
    { id: "notifications", label: "اعلان‌های من", description: "کانال‌ها و دستگاه‌ها", icon: Mail },
    { id: "sessions", label: "نشست‌ها", description: `${activeSessions.length} نشست فعال`, icon: Clock3 },
  ];

  return <div dir="rtl" className="space-y-5">
    <PageHeader title="حساب ادمین" description="مشخصات، امنیت و نشست‌های ورود حساب مدیریتی را از یک جای مشخص کنترل کن." badge={admin.role} />
    {admin.mustChangePassword ? <div role="alert" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm font-black leading-7 text-amber-900"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" /><span>برای فعال‌شدن دسترسی پنل، رمز اولیه را در بخش امنیت همین صفحه تغییر بده. سپس نشست فعلی به‌صورت امن بسته می‌شود و باید یک بار با رمز جدید وارد پنل شوی. تا تکمیل این مرحله، بخش‌های دیگر پنل در دسترس نیستند.</span></div> : null}
    <AdminToast message={message} onClose={closeMessage} />

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 bg-slate-50/70 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex min-w-0 items-center gap-4">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-violet-700 text-xl font-black text-white shadow-sm">{(name || email).trim().slice(0, 1).toUpperCase()}</div>
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="truncate text-xl font-black text-slate-950">{name || email}</h2><Badge tone="violet">{admin.role}</Badge></div><p dir="ltr" className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-500"><Mail className="h-4 w-4" />{email}</p></div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3"><AccountStat label="فعال" value={activeSessions.length} tone="emerald" /><AccountStat label="غیرفعال" value={inactiveSessions.length} tone="slate" /><AccountStat label="کل نشست‌ها" value={sessions.length} tone="violet" /></div>
        </div>
      </div>
      <nav aria-label="بخش‌های حساب ادمین" className="grid gap-2 p-2 sm:grid-cols-2 xl:grid-cols-4">
        {accountTabs.filter((tab) => !admin.mustChangePassword || tab.id === "security").map((tab) => { const Icon = tab.icon; const selected = activeSection === tab.id; return <button key={tab.id} type="button" onClick={() => setActiveSection(tab.id)} aria-current={selected ? "page" : undefined} className={`flex min-h-14 items-center gap-3 rounded-xl px-4 py-2 text-right transition ${selected ? "bg-violet-700 text-white shadow-sm" : "bg-white text-slate-600 hover:bg-slate-50"}`}><Icon className="h-5 w-5 shrink-0" /><span><span className="block text-xs font-black">{tab.label}</span><span className={`mt-0.5 block text-[11px] font-bold ${selected ? "text-violet-100" : "text-slate-400"}`}>{tab.description}</span></span></button>; })}
      </nav>
    </section>

    {activeSection === "profile" ? <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="p-5 sm:p-6"><SectionHeading icon={<UserRound className="h-5 w-5" />} title="مشخصات حساب" description="اطلاعاتی که در پنل برای شناسایی شما نمایش داده می‌شود." /><div className="mt-5 grid gap-4 sm:grid-cols-2"><Field label="نام نمایشی"><input className="admin-input" value={name} onChange={(event) => setName(event.target.value)} /></Field><Field label="ایمیل ورود"><input className="admin-input" dir="ltr" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></Field></div><div className="mt-5 flex justify-end"><Button onClick={() => void saveProfile()} disabled={saving || !name.trim() || !email.trim()}><Save className="h-4 w-4" />ذخیره مشخصات</Button></div></Card>
      <Card className="border-violet-100 bg-violet-50/40 p-5 sm:p-6"><SectionHeading icon={<ShieldCheck className="h-5 w-5" />} title="وضعیت حساب" description="سطح دسترسی فعلی شما در پنل." /><div className="mt-5 space-y-3"><InfoRow label="نقش پنل" value={admin.role} /><InfoRow label="وضعیت نشست فعلی" value="فعال" tone="emerald" /><InfoRow label="تاریخچه نشست" value={storageAvailable ? "در دسترس" : "در حال آماده‌سازی"} /></div></Card>
    </div> : null}

    {activeSection === "security" ? <div className="grid max-w-4xl gap-4"><Card className="p-5 sm:p-6"><SectionHeading icon={<KeyRound className="h-5 w-5" />} title="تغییر رمز عبور" description={admin.mustChangePassword ? "تکمیل ضروری اولین ورود؛ پس از ذخیره، دوباره با رمز جدید وارد پنل مدیریت شو." : "برای امنیت بیشتر، رمز جدیدی انتخاب کنید که فقط خودتان می‌دانید."} /><div className="mt-5 grid gap-4 sm:grid-cols-2">
        {!admin.mustChangePassword ? (
          <Field label="رمز فعلی">
            <input className="admin-input text-right" dir="rtl" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
          </Field>
        ) : null}
        <Field label="رمز جدید"><input className="admin-input text-right" dir="rtl" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="حداقل ۸ کاراکتر، شامل حرف و عدد" /></Field><Field label="تکرار رمز جدید"><input className="admin-input text-right" dir="rtl" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></Field></div><div className="mt-5 flex justify-end"><Button onClick={() => void submit()} disabled={saving || !password || !confirmPassword || (!admin.mustChangePassword && !currentPassword)}>{saving ? "در حال ذخیره…" : "تغییر رمز ورود"}</Button></div></Card><Card className={`p-5 sm:p-6 ${mfaEnabled ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200 bg-slate-50/60"}`}><div className="flex flex-wrap items-start justify-between gap-5"><SectionHeading icon={mfaEnabled ? <ShieldCheck className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />} title="ورود دومرحله‌ای" description={mfaEnabled ? "پس از رمز عبور، کد ۶ رقمی به ایمیل ادمین ارسال می‌شود." : "ورود فقط با ایمیل و رمز عبور انجام می‌شود."} /><Badge tone={mfaEnabled ? "emerald" : "slate"}>{mfaEnabled ? "فعال" : "غیرفعال"}</Badge></div><div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/80 bg-white/80 px-4 py-3"><div><p className="text-sm font-black text-slate-800">محافظت با کد ایمیل</p><p className="mt-1 text-xs font-bold text-slate-500">می‌توانید این قابلیت را برای حساب خودتان تغییر دهید.</p></div><Button type="button" variant={mfaEnabled ? "secondary" : "primary"} size="sm" onClick={() => void toggleMfa(!mfaEnabled)} disabled={mfaSaving}>{mfaSaving ? "در حال ذخیره…" : mfaEnabled ? "غیرفعال کردن" : "فعال کردن"}</Button></div></Card></div> : null}

    {activeSection === "notifications" ? <NotificationSettingsV2Panel scope="admin" /> : null}

    {false ? <div></div> : null}

    {activeSection === "sessions" ? <Card className="p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><SectionHeading icon={<Clock3 className="h-5 w-5" />} title="نشست‌های ورود" description="دستگاه‌های متصل به حساب را بررسی و نشست‌های مشکوک را قطع کن." /><Button type="button" variant="secondary" size="sm" onClick={() => void loadSessions()} disabled={sessionsLoading}><RefreshCw className={sessionsLoading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />به‌روزرسانی</Button></div>{sessionsError ? <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">{sessionsError}</div> : null}{!storageAvailable && !sessionsError ? <div role="status" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">تاریخچه نشست‌ها هنوز روی سرور فعال نشده است.</div> : null}{sessionsLoading ? <p className="mt-6 text-sm font-bold text-slate-500">در حال دریافت نشست‌ها…</p> : <div className="mt-6 space-y-6"><SessionList title="نشست‌های فعال" sessions={activeSessions} onRevoke={revokeSession} revokingId={revokingId} empty="نشست فعال دیگری ثبت نشده است." /><SessionList title="نشست‌های غیرفعال" sessions={inactiveSessions} empty="نشست غیرفعالی ثبت نشده است." /></div>}</Card> : null}
  </div>;
}

function AccountStat({ label, value, tone }: { label: string; value: number; tone: "emerald" | "slate" | "violet" }) {
  const styles = { emerald: "border-emerald-100 bg-emerald-50 text-emerald-800", slate: "border-slate-200 bg-white text-slate-800", violet: "border-violet-100 bg-violet-50 text-violet-800" };
  return <div className={`min-w-[76px] rounded-xl border px-3 py-2 text-center ${styles[tone]}`}><p className="text-[10px] font-black opacity-70">{label}</p><p className="mt-0.5 text-xl font-black tabular-nums">{value}</p></div>;
}

function SectionHeading({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return <div className="flex items-start gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">{icon}</div><div><h2 className="text-base font-black text-slate-950">{title}</h2><p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p></div></div>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-black text-slate-600">{label}</span>{children}</label>;
}

function InfoRow({ label, value, tone = "slate" }: { label: string; value: string; tone?: "slate" | "emerald" }) {
  return <div className="flex items-center justify-between gap-3 border-b border-violet-100/70 pb-3 text-sm last:border-0 last:pb-0"><span className="font-bold text-slate-500">{label}</span><span className={tone === "emerald" ? "font-black text-emerald-700" : "font-black text-slate-800"}>{value}</span></div>;
}

function SessionList({ title, sessions, empty, onRevoke, revokingId }: { title: string; sessions: AdminSessionRow[]; empty: string; onRevoke?: (session: AdminSessionRow) => void; revokingId?: string | null }) {
  return <section aria-labelledby={`admin-${title}`}><h3 id={`admin-${title}`} className="text-sm font-black text-slate-800">{title}</h3>{sessions.length === 0 ? <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-5 text-sm font-bold text-slate-500">{empty}</p> : <div className="mt-3 space-y-3">{sessions.map((session) => <SessionRow key={session.id} session={session} onRevoke={onRevoke} revoking={revokingId === session.id} />)}</div>}</section>;
}

function SessionRow({ session, onRevoke, revoking }: { session: AdminSessionRow; onRevoke?: (session: AdminSessionRow) => void; revoking: boolean }) {
  const { device, browser } = getDeviceInfo(session.userAgent);
  return <article className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex flex-wrap items-start gap-3"><div className={session.active ? "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700" : "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500"}><DeviceIcon userAgent={session.userAgent} /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-black text-slate-900">{device} · {browser}</p>{session.current ? <Badge tone="violet">این دستگاه</Badge> : null}{session.active ? <Badge tone="emerald"><CheckCircle2 className="h-3 w-3" />فعال</Badge> : <Badge tone="slate"><XCircle className="h-3 w-3" />غیرفعال</Badge>}</div><p className="mt-1 break-all text-xs font-bold text-slate-500">IP: {session.ipAddress || "ثبت نشده"}</p></div>{session.active && !session.current && onRevoke ? <Button type="button" variant="danger" size="sm" onClick={() => onRevoke(session)} disabled={revoking}><LogOut className="h-4 w-4" />{revoking ? "در حال خروج…" : "خروج از نشست"}</Button> : null}</div><dl className="mt-4 grid gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-3"><div><dt className="font-bold text-slate-400">ایجاد</dt><dd className="mt-1 font-black text-slate-700">{formatDate(session.createdAt)}</dd></div><div><dt className="font-bold text-slate-400">آخرین فعالیت</dt><dd className="mt-1 font-black text-slate-700">{formatDate(session.lastSeenAt)}</dd></div><div><dt className="font-bold text-slate-400">{session.active ? "انقضا" : "غیرفعال‌شدن"}</dt><dd className="mt-1 font-black text-slate-700">{formatDate(session.active ? session.expiresAt : session.revokedAt || session.expiresAt)}</dd></div></dl>{!session.active && session.revokedReason ? <p className="mt-3 text-xs font-bold text-slate-500">علت: {session.revokedReason === "logout" ? "خروج از حساب" : "قطع دستی نشست"}</p> : null}</article>;
}
