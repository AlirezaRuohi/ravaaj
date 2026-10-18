"use client";

import { useCallback, useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { Check, Copy, Loader2, Palette, Pencil, Plus, RefreshCw, ShieldCheck, Users, X } from "lucide-react";

export type CustomReferralLink = {
  code: string;
  ownerUserId: string | null;
  title: string;
  description: string;
  theme: "violet" | "blue" | "orange";
  active: boolean;
  createdBy: "user" | "admin";
  createdAt: string;
};

type UserOption = { id: string; name: string | null; username: string | null };

const THEMES = [
  { id: "violet", label: "بنفش رواج", dot: "bg-violet-600", soft: "bg-violet-50 border-violet-200", strong: "bg-violet-700 hover:bg-violet-800" },
  { id: "blue", label: "آبی", dot: "bg-sky-600", soft: "bg-sky-50 border-sky-200", strong: "bg-sky-700 hover:bg-sky-800" },
  { id: "orange", label: "نارنجی", dot: "bg-orange-500", soft: "bg-orange-50 border-orange-200", strong: "bg-orange-600 hover:bg-orange-700" },
] as const;

function address(code: string) {
  return `https://rawag.ir/invite/${encodeURIComponent(code.toLowerCase())}`;
}

export function ReferralLinkDesigner({
  mode,
}: {
  mode: "admin";
}) {
  const admin = mode === "admin";
  const endpoint = "/api/admin/referral-links";
  const [links, setLinks] = useState<CustomReferralLink[]>([]);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("به رواج دعوت شدی!");
  const [description, setDescription] = useState("بیا محصولات دیجیتال تازه را کشف کنیم و با سازندگان و فرصت‌های جدید آشنا شویم.");
  const [theme, setTheme] = useState<CustomReferralLink["theme"]>("violet");
  const [editing, setEditing] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState("");
  const [ownerUserId, setOwnerUserId] = useState("");
  const [selectedOwnerName, setSelectedOwnerName] = useState("");
  const [standardLink, setStandardLink] = useState("");
  const [standardWorking, setStandardWorking] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [users, setUsers] = useState<UserOption[]>([]);
  const [searching, setSearching] = useState(false);

  const reload = useCallback(async () => {
    const response = await fetch(endpoint, { credentials: "include", cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json() as { links?: CustomReferralLink[] };
    if (Array.isArray(data.links)) setLinks(data.links);
  }, [endpoint]);

  useEffect(() => {
    return scheduleEffectTask(() => { void reload(); });
  }, [reload]);

  async function searchOwners() {
    if (userQuery.trim().length < 2) {
      setNotice({ ok: false, text: "برای جست‌وجوی کاربر، حداقل دو حرف وارد کن." });
      return;
    }
    setSearching(true);
    try {
      const response = await fetch(`${endpoint}?q=${encodeURIComponent(userQuery.trim())}`, { credentials: "include" });
      if (!response.ok) throw new Error("جست‌وجوی کاربران انجام نشد.");
      const data = await response.json() as { users?: UserOption[] };
      setUsers(data.users ?? []);
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "خطای جست‌وجو" });
    } finally {
      setSearching(false);
    }
  }

  function edit(link: CustomReferralLink) {
    setEditing(link.code);
    setCode(link.code);
    setTitle(link.title);
    setDescription(link.description);
    setTheme(link.theme);
    setNotice(null);
  }

  function resetForm() {
    setEditing(null);
    setCode("");
    setTitle("به رواج دعوت شدی!");
    setDescription("بیا محصولات دیجیتال تازه را کشف کنیم و با سازندگان و فرصت‌های جدید آشنا شویم.");
    setTheme("violet");
  }

  async function request(method: "POST" | "PATCH", body: Record<string, unknown>) {
    setWorking(true);
    setNotice(null);
    try {
      const response = await fetch(endpoint, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json() as { ok?: boolean; message?: string };
      if (!response.ok || !data.ok) throw new Error(data.message || "ذخیره لینک انجام نشد.");
      setNotice({ ok: true, text: method === "POST" ? "لینک اختصاصی ساخته شد." : "تغییرات لینک ذخیره شد." });
      await reload();
      resetForm();
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "خطای ذخیره‌سازی لینک" });
    } finally {
      setWorking(false);
    }
  }

  async function toggle(link: CustomReferralLink) {
    if (working) return;
    await request("PATCH", { code: link.code, active: !link.active });
  }

  async function makeStandardInvite() {
    if (!ownerUserId || standardWorking || working) return;
    setStandardWorking(true);
    setNotice(null);
    setStandardLink("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "standard", ownerUserId }),
      });
      const data = await response.json() as { ok?: boolean; message?: string; standardLink?: string };
      if (!response.ok || !data.ok || !data.standardLink) throw new Error(data.message || "دریافت لینک استاندارد انجام نشد.");
      setStandardLink(data.standardLink);
      setNotice({ ok: true, text: "لینک استاندارد این کاربر آماده است. همین لینک در دعوت دوستان او هم استفاده می‌شود." });
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "خطا در ساخت لینک استاندارد" });
    } finally {
      setStandardWorking(false);
    }
  }

  async function copyStandardInvite() {
    if (!standardLink) return;
    try {
      await navigator.clipboard.writeText(standardLink);
      setNotice({ ok: true, text: "لینک دعوت استاندارد کپی شد." });
    } catch {
      setNotice({ ok: false, text: "کپی خودکار انجام نشد؛ لینک را از کادر انتخاب کن." });
    }
  }

  async function copy(linkCode: string) {
    try {
      await navigator.clipboard.writeText(address(linkCode));
      setCopied(linkCode);
      setNotice({ ok: true, text: "لینک در کلیپ‌بورد کپی شد." });
    } catch {
      setNotice({ ok: false, text: "کپی خودکار انجام نشد. لینک را از کادر انتخاب و کپی کن." });
    }
  }

  const selectedTheme = THEMES.find((item) => item.id === theme) ?? THEMES[0];
  const normalizedCode = code.trim().toLowerCase();
  const previewLink = normalizedCode ? address(normalizedCode) : "https://rawag.ir/invite/your-name";

  return (
    <section dir="rtl" className="space-y-4 rounded-[1.75rem] border border-violet-100 bg-white p-4 shadow-[0_10px_30px_rgba(76,29,149,0.035)] sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Palette className="h-5 w-5" /></span>
        <div>
          <h2 className="text-base font-black text-slate-900 sm:text-lg">مدیریت روش‌های دعوت</h2>
          <p className="mt-1 text-xs font-medium leading-7 text-slate-500">ادمین می‌تواند برای هر کاربر لینک استاندارد بسازد یا دعوت‌نامه‌ای با شناسه، پیام و رنگ اختصاصی طراحی کند. کد دعوت اصلی و سوابق پاداش تغییر نمی‌کنند.</p>
        </div>
      </div>

      {admin ? (
        <div className="rounded-2xl border border-violet-100 bg-slate-50/80 p-3">
          <p className="mb-2 text-xs font-bold text-slate-700">صاحب لینک دعوت</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => { setOwnerUserId(""); setSelectedOwnerName(""); setStandardLink(""); }} className={`rounded-xl px-3 py-2 text-xs font-bold transition ${!ownerUserId ? "bg-violet-700 text-white" : "bg-white text-slate-500 hover:bg-violet-50"}`}>لینک عمومی رواج (بدون پاداش معرفی)</button>
            {ownerUserId ? <span className="inline-flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-[11px] font-bold text-violet-700"><Users className="h-4 w-4" /> کاربر انتخاب‌شده: {selectedOwnerName || ownerUserId.slice(0, 18)} <button type="button" onClick={() => { setOwnerUserId(""); setSelectedOwnerName(""); setStandardLink(""); }} aria-label="حذف انتخاب کاربر"><X className="h-3 w-3" /></button></span> : null}
          </div>
          <div className="mt-3 flex gap-2">
            <input className="min-w-0 flex-1 rounded-xl border border-violet-100 bg-white px-3 py-2 text-xs outline-none focus:border-violet-400" value={userQuery} onChange={(event) => setUserQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void searchOwners(); } }} placeholder="جست‌وجوی نام، شماره یا ایمیل کاربر" />
            <button type="button" disabled={searching} onClick={() => void searchOwners()} className="rounded-xl bg-violet-700 px-3 py-2 text-xs font-black text-white disabled:opacity-50">{searching ? "..." : "جست‌وجو"}</button>
          </div>
          {users.length ? (
            <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-xl border border-violet-100 bg-white p-1 [scrollbar-color:#a78bfa_#f5f3ff] [scrollbar-width:thin]">
              {users.map((user) => (
                <button type="button" key={user.id} onClick={() => { setOwnerUserId(user.id); setSelectedOwnerName(user.name || user.username || "کاربر بدون نام"); setStandardLink(""); setUsers([]); }} className="flex w-full items-center justify-between gap-3 rounded-lg p-2 text-right text-xs font-bold text-slate-700 transition hover:bg-violet-50">
                  <span>{user.name || user.username || "کاربر بدون نام"}</span><span className="truncate font-mono text-[10px] text-slate-400" dir="ltr">{user.id.slice(0, 12)}</span>
                </button>
              ))}
            </div>
          ) : null}
          <p className="mt-2 text-[11px] font-medium leading-5 text-slate-500">برای لینک شخصیِ ادمین، کاربر را از نتایج انتخاب کن. بدون انتخاب کاربر، لینک فقط برای معرفی عمومی ساخته می‌شود و پاداشی ندارد.</p>
        </div>
      ) : null}

      <section className="rounded-[1.4rem] border border-violet-100 bg-gradient-to-l from-violet-50/80 via-white to-white p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700"><Copy className="h-5 w-5" /></span>
          <div>
            <h3 className="text-sm font-black text-slate-900">روش اول: لینک دعوت استاندارد</h3>
            <p className="mt-1 text-xs font-medium leading-6 text-slate-500">دقیقاً همان لینک قدیمی کاربران رواج به شکل rawag.ir/?ref=CODE. ابتدا کاربر را در بالا انتخاب کن؛ کد اصلی او بدون تغییر استفاده می‌شود.</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={!ownerUserId || standardWorking || working} onClick={() => void makeStandardInvite()} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-40">
            {standardWorking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
            {standardWorking ? "در حال آماده‌سازی…" : "دریافت لینک استاندارد کاربر"}
          </button>
          {standardLink ? <button type="button" onClick={() => void copyStandardInvite()} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-700 transition hover:bg-violet-50"><Copy className="h-4 w-4" /> کپی لینک</button> : null}
        </div>
        {standardLink ? <input aria-label="لینک استاندارد کاربر" value={standardLink} readOnly dir="ltr" onFocus={(event) => event.currentTarget.select()} className="mt-3 w-full min-w-0 rounded-xl border border-violet-100 bg-white px-3 py-3 text-left text-xs font-black text-slate-700 outline-none focus:border-violet-400" /> : null}
        {!ownerUserId ? <p className="mt-3 text-[11px] font-medium text-slate-500">برای دعوت با پاداش، کاربر صاحب لینک را از جست‌وجوی بالا انتخاب کن. بدون کاربر فقط می‌توان از آدرس اصلی rawag.ir برای معرفی عمومی استفاده کرد.</p> : null}
      </section>

      <div className="flex items-start gap-3 pt-1">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-700"><Palette className="h-5 w-5" /></span>
        <div>
          <h3 className="text-sm font-black text-slate-900">روش دوم: دعوت‌نامه با طراحی اختصاصی</h3>
          <p className="mt-1 text-xs font-medium leading-6 text-slate-500">صفحه مستقل با نشانی دلخواه، عنوان، توضیح و رنگ؛ فقط مدیران رواج می‌توانند این نوع لینک را بسازند و ویرایش کنند.</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={(event) => {
          event.preventDefault();
          void request(editing ? "PATCH" : "POST", {
            code: code.trim(),
            title: title.trim(),
            description: description.trim(),
            theme,
            ...(admin && !editing ? { ownerUserId: ownerUserId || null } : {}),
          });
        }} className="min-w-0 space-y-3">
          <div>
            <label htmlFor="referral-custom-code" className="mb-1.5 block text-xs font-black text-slate-700">شناسه اختصاصی لینک</label>
            <input id="referral-custom-code" value={code} disabled={Boolean(editing)} maxLength={16} dir="ltr" onChange={(event) => setCode(event.target.value.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 16))} placeholder="YOUR-NAME" className="w-full min-w-0 rounded-xl border border-violet-100 bg-white px-3 py-2.5 text-left text-sm font-black text-slate-800 outline-none transition focus:border-violet-500 disabled:bg-slate-50" />
            <p className="mt-1 text-[11px] text-slate-400">۴ تا ۱۶ حرف انگلیسی، عدد یا خط تیره؛ شروع با حرف. آدرس ثبت‌شده قابل تغییر نیست ولی می‌توان لینک دیگری ساخت.</p>
          </div>
          <div>
            <label htmlFor="referral-custom-title" className="mb-1.5 block text-xs font-black text-slate-700">عنوان دعوت‌نامه</label>
            <input id="referral-custom-title" value={title} maxLength={65} onChange={(event) => setTitle(event.target.value)} className="w-full min-w-0 rounded-xl border border-violet-100 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-violet-500" />
          </div>
          <div>
            <label htmlFor="referral-custom-desc" className="mb-1.5 block text-xs font-black text-slate-700">متن دعوت</label>
            <textarea id="referral-custom-desc" value={description} maxLength={220} rows={3} onChange={(event) => setDescription(event.target.value)} className="min-h-[94px] w-full min-w-0 resize-y rounded-xl border border-violet-100 bg-white px-3 py-2.5 text-sm leading-7 outline-none transition focus:border-violet-500" />
          </div>
          <div>
            <span className="mb-2 block text-xs font-black text-slate-700">رنگ دعوت‌نامه</span>
            <div className="flex flex-wrap gap-2">
              {THEMES.map((item) => (
                <button key={item.id} type="button" onClick={() => setTheme(item.id)} aria-pressed={item.id === theme} className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${theme === item.id ? "border-violet-400 bg-violet-50 text-violet-900" : "border-slate-100 bg-white text-slate-500 hover:border-violet-200"}`}>
                  <span className={`h-4 w-4 rounded-full ${item.dot}`} /> {item.label}
                  {theme === item.id ? <Check className="h-3 w-3" /> : null}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button disabled={working || code.trim().length < 4} type="submit" className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-40">
              {working ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {editing ? "ذخیره تغییرات" : "ساخت لینک اختصاصی"}
            </button>
            {editing ? <button type="button" onClick={resetForm} className="rounded-xl bg-slate-100 px-4 text-xs font-black text-slate-600 hover:bg-slate-200">لغو</button> : null}
          </div>
        </form>
        <div className={`flex min-w-0 flex-col justify-center rounded-2xl border p-4 ${selectedTheme.soft}`}>
          <div className="rounded-[1.5rem] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-black text-slate-900">رواج</span>
              <span className="rounded-full bg-slate-50 px-3 py-1 text-[10px] font-bold text-slate-500">پیش‌نمایش دعوت</span>
            </div>
            <h3 className="mt-7 break-words text-xl font-black leading-9 text-slate-900">{title || "عنوان دعوت‌نامه"}</h3>
            <p className="mt-3 whitespace-pre-line break-words text-xs leading-7 text-slate-500">{description || "متن دعوت‌نامه"}</p>
            <div className={`mt-6 rounded-xl py-3 text-center text-xs font-black text-white ${selectedTheme.strong}`}>پذیرفتن دعوت و ورود به رواج</div>
          </div>
          <div className="mt-4 min-w-0 rounded-xl bg-white/80 px-3 py-3">
            <p className="mb-1 text-[10px] font-bold text-slate-500">آدرس پیش‌نمایش</p>
            <p dir="ltr" className="break-all text-left text-xs font-bold text-slate-700">{previewLink}</p>
          </div>
        </div>
      </div>

      {notice ? <p role="status" className={`rounded-xl px-3 py-2 text-xs font-bold leading-6 ${notice.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{notice.text}</p> : null}

      <div className="space-y-2 border-t border-violet-100 pt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-black text-slate-900">لینک‌های ساخته‌شده</h3>
          <button type="button" onClick={() => void reload()} className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-700 hover:text-violet-900"><RefreshCw className="h-3.5 w-3.5" /> به‌روزرسانی</button>
        </div>
        {links.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-xs leading-7 text-slate-500">هنوز دعوت‌نامه اختصاصی ساخته نشده است. از فرم روش دوم استفاده کن.</p> : (
          <div className="grid gap-2">
            {links.map((link) => (
              <div key={link.code} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-violet-100 bg-slate-50/50 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-800">{link.title}</p>
                  <p className="mt-1 break-all text-left text-[11px] text-slate-500" dir="ltr">{address(link.code)}</p>
                  <p className="mt-1 text-[10px] font-bold text-slate-400">{link.active ? "فعال" : "غیرفعال"}{admin ? ` · ${link.ownerUserId ? "مالک: " + link.ownerUserId.slice(0, 14) : "دعوت عمومی"}` : ""}{link.createdBy === "admin" ? " · ساخته‌شده توسط ادمین" : ""}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" disabled={working} onClick={() => void copy(link.code)} className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-white px-3 text-[11px] font-black text-violet-700 ring-1 ring-violet-100 transition hover:bg-violet-50"><Copy className="h-3.5 w-3.5" />{copied === link.code ? "کپی شد" : "کپی"}</button>
                  {(admin || link.createdBy === "user") ? <button type="button" onClick={() => edit(link)} className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-white px-3 text-[11px] font-black text-slate-700 ring-1 ring-slate-100 transition hover:bg-slate-100"><Pencil className="h-3.5 w-3.5" />ویرایش</button> : null}
                  {(admin || link.createdBy === "user") ? (
                    <button type="button" disabled={working} onClick={() => void toggle(link)} className={`inline-flex min-h-9 items-center gap-1 rounded-xl px-3 text-[11px] font-black transition disabled:opacity-50 ${link.active ? "bg-rose-50 text-rose-700 hover:bg-rose-100" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"}`}>{link.active ? "غیرفعال‌کردن" : "فعال‌کردن"}</button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <p className="flex items-start gap-2 text-[11px] leading-6 text-slate-400"><ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-violet-500" /> لینک استاندارد کاربران همچنان بدون تغییر کار می‌کند. دعوت‌نامه‌های اختصاصی هم فقط از پنل ادمین مدیریت می‌شوند. پاداش فقط برای دعوت معتبر و تکمیل پروفایل طبق قوانین رواج محاسبه می‌شود.</p>
    </section>
  );
}
