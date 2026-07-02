"use client";

import { useState } from "react";
import { Loader2, LockKeyhole, Mail, ShieldCheck } from "lucide-react";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!email || !password) {
      setError("ایمیل و رمز عبور را وارد کن.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "ورود ناموفق بود.");
      window.location.href = data.redirectTo || "/admin";
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-slate-50 px-4">
      <section className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-7 shadow-xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-violet-50 text-violet-700">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-black text-slate-900">ورود مدیریت رواج</h1>
          <p className="mt-1 text-xs font-bold text-slate-500">این بخش فقط برای ادمین‌هاست.</p>
        </div>

        <label className="mb-1.5 block text-sm font-extrabold text-slate-700">ایمیل</label>
        <div className="mb-4 flex h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-violet-400">
          <Mail className="h-5 w-5 shrink-0 text-slate-400" />
          <input
            dir="ltr"
            type="email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }}
            placeholder="admin@ravaj.local"
            className="w-full bg-transparent text-left text-sm font-bold text-slate-800 outline-none"
          />
        </div>

        <label className="mb-1.5 block text-sm font-extrabold text-slate-700">رمز عبور</label>
        <div className="mb-5 flex h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-violet-400">
          <LockKeyhole className="h-5 w-5 shrink-0 text-slate-400" />
          <input
            dir="ltr"
            type="password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); if (error) setError(""); }}
            onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
            placeholder="••••••••"
            className="w-full bg-transparent text-left text-sm font-bold text-slate-800 outline-none"
          />
        </div>

        <button
          type="button"
          onClick={submit}
          disabled={loading}
          className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 text-sm font-black text-white transition hover:bg-violet-800 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
          ورود به پنل
        </button>

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-600">
            {error}
          </div>
        ) : null}
      </section>
    </main>
  );
}
