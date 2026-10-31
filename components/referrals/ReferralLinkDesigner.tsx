"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Copy, ExternalLink, Gift, Link2, Loader2, Plus, Search, ShieldCheck, Trash2, Users, X } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { getPublicSiteUrl } from "@/lib/site-url";
import PersonalInvitationsClient from "@/app/admin/personal-invitations/PersonalInvitationsClient";

type Metrics = { views: number; uniqueVisitors: number; signups: number; conversionRate: number };
type StandardLink = {
  code: string;
  ownerUserId: string | null;
  ownerName?: string | null;
  kind: "standard";
  createdBy?: "admin" | "user";
  active: boolean;
  createdAt: string;
  metrics: Metrics;
};
type UserOption = { id: string; name: string | null; username: string | null };
type Tab = "standard" | "personal" | "links";
const CODE_PATTERN = /^[A-Za-z][A-Za-z0-9-]{3,15}$/;
const ENDPOINT = "/api/admin/referral-links";
const linkUrl = (code: string) => `${getPublicSiteUrl()}/?ref=${encodeURIComponent(code.toUpperCase())}`;
const fieldClass = "min-h-12 w-full min-w-0 rounded-2xl border border-violet-100 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-100";
const actionClass = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-45";
const format = (value: number) => value.toLocaleString("fa-IR");

export function ReferralLinkDesigner({ mode }: { mode: "admin" }) {
  const [tab, setTab] = useState<Tab>("standard");
  const [links, setLinks] = useState<StandardLink[]>([]);
  const [nativeLimited, setNativeLimited] = useState(false);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [ownerUserId, setOwnerUserId] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [users, setUsers] = useState<UserOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [code, setCode] = useState("");
  const [standardResult, setStandardResult] = useState("");
  const [listQuery, setListQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<StandardLink | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(ENDPOINT, { credentials: "include", cache: "no-store" });
      const data = await response.json() as { links?: StandardLink[]; nativeLimited?: boolean; message?: string };
      if (!response.ok) throw new Error(data.message || "دریافت لینک‌های دعوت انجام نشد.");
      setLinks((data.links ?? []).filter((item) => item.kind === "standard"));
      setNativeLimited(Boolean(data.nativeLimited));
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "دریافت لینک‌ها ناموفق بود." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(() => { void load(); }), [load]);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("view") === "personal") scheduleEffectTask(() => setTab("personal"));
  }, []);

  async function searchUsers() {
    if (userQuery.trim().length < 2) return;
    setSearching(true);
    try {
      const response = await fetch(ENDPOINT + "?q=" + encodeURIComponent(userQuery.trim()), { credentials: "include", cache: "no-store" });
      const data = await response.json() as { users?: UserOption[]; message?: string };
      if (!response.ok) throw new Error(data.message || "خطا در جست‌وجو");
      setUsers(data.users ?? []);
      if (!data.users?.length) setNotice({ ok: false, text: "کاربری پیدا نشد." });
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "جست‌وجو ناموفق بود." });
    } finally {
      setSearching(false);
    }
  }

  async function send(method: "POST" | "PATCH" | "DELETE", payload: Record<string, unknown>) {
    const response = await fetch(ENDPOINT, { method, credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await response.json().catch(() => null) as { ok?: boolean; standardLink?: string; message?: string } | null;
    if (!response.ok || !data?.ok) throw new Error(data?.message || "عملیات ناموفق بود.");
    return data;
  }

  async function createStandard() {
    if (working || (!code.trim() && !ownerUserId)) return;
    setWorking(true);
    setNotice(null);
    try {
      const result = await send("POST", { action: "standard", ownerUserId, code: code.trim() });
      setStandardResult(result.standardLink || "");
      setNotice({ ok: true, text: "لینک استاندارد آماده است. بازدید و ثبت‌نام آن از این به بعد ثبت می‌شود." });
      setCode("");
      await load();
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "ساخت لینک ناموفق بود." });
    } finally {
      setWorking(false);
    }
  }

  async function toggle(link: StandardLink) {
    setWorking(true);
    setNotice(null);
    try {
      await send("PATCH", { code: link.code, active: !link.active });
      await load();
      setNotice({ ok: true, text: link.active ? "لینک غیرفعال شد." : "لینک دوباره فعال شد." });
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "تغییر وضعیت ناموفق بود." });
    } finally {
      setWorking(false);
    }
  }

  async function removeLink() {
    if (!deleteTarget || working) return;
    setWorking(true);
    try {
      await send("DELETE", { code: deleteTarget.code });
      setDeleteTarget(null);
      await load();
      setNotice({ ok: true, text: "لینک حذف شد و دیگر قابل استفاده نیست." });
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "حذف لینک ناموفق بود." });
    } finally {
      setWorking(false);
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice({ ok: true, text: "آدرس کپی شد." });
    } catch {
      setNotice({ ok: false, text: "کپی خودکار ممکن نشد؛ آدرس را دستی کپی کن." });
    }
  }

  const filtered = useMemo(() => links.filter((link) => !listQuery.trim() ||
    [link.code, link.ownerName || "", link.ownerUserId || ""].some((value) => value.toLocaleLowerCase("fa").includes(listQuery.trim().toLocaleLowerCase("fa")))
  ), [links, listQuery]);
  const totals = useMemo(() => links.reduce((totals, link) => ({
    views: totals.views + (link.metrics?.views || 0),
    uniqueVisitors: totals.uniqueVisitors + (link.metrics?.uniqueVisitors || 0),
    signups: totals.signups + (link.metrics?.signups || 0),
  }), { views: 0, uniqueVisitors: 0, signups: 0 }), [links]);
  const codeValid = CODE_PATTERN.test(code.trim()) && !code.includes("--") && !code.endsWith("-");

  return (
    <section dir="rtl" data-mode={mode} className="mx-auto w-full max-w-[1120px] space-y-5">
      <div className="flex flex-wrap gap-2 rounded-[1.4rem] border border-violet-100 bg-white p-2 shadow-sm">
        {([
          { id: "standard", title: "لینک استاندارد", icon: Link2 },
          { id: "personal", title: "دعوت‌نامه اختصاصی", icon: Gift },
          { id: "links", title: "لینک‌ها و آمار", icon: Activity },
        ] as const).map(({ id, title, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => { setTab(id); setNotice(null); }} className={"inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-xs font-black transition-colors sm:min-w-[175px] " + (tab === id ? "bg-violet-700 text-white shadow-sm" : "text-slate-600 hover:bg-violet-50 hover:text-violet-800")}>
            <Icon className="h-4 w-4" />{title}
          </button>
        ))}
      </div>

      {notice ? <div role="status" className={notice.ok ? "rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-800" : "rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-700"}>{notice.text}</div> : null}

      {tab === "personal" ? <PersonalInvitationsClient embedded /> : null}

      {tab === "standard" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="min-w-0 space-y-5 rounded-[1.6rem] border border-violet-100 bg-white p-5 shadow-sm sm:p-7">
            <div><h2 className="text-lg font-black text-slate-950">لینک دعوت استاندارد</h2><p className="mt-2 text-xs font-medium leading-7 text-slate-500">بدون انتخاب کاربر، برای کمپین‌ها و شبکه‌های اجتماعی یک شناسه بساز. می‌توانی لینک را به حساب کاربر موجود هم متصل کنی؛ بدون صاحب، پاداش رفرال وجود ندارد.</p></div>
            <div>
              <label htmlFor="standard-invite-code" className="mb-2 block text-xs font-black text-slate-700">شناسه لینک دعوت</label>
              <input id="standard-invite-code" dir="ltr" className={fieldClass + " text-left"} maxLength={16} value={code} onChange={(e) => { setCode(e.target.value.replace(/[^A-Za-z0-9-]/g, "").slice(0,16)); setStandardResult(""); }} placeholder="NEWCAMPAIGN2026" />
              <p className="mt-2 text-[11px] leading-6 text-slate-400">۴ تا ۱۶ حرف، عدد یا خط تیره انگلیسی؛ اولین کاراکتر حتماً حرف باشد. اگر کاربر انتخاب شده باشد می‌توانی خالی بگذاری تا لینک اصلی او دریافت شود.</p>
            </div>
            <div className="rounded-2xl border border-violet-100 bg-[#fcfbff] p-4">
              <div className="mb-3 flex items-center gap-2"><Users className="h-4 w-4 text-violet-700" /><h3 className="text-xs font-black text-slate-800">صاحب لینک (اختیاری)</h3></div>
              {ownerUserId ? <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-100 bg-white px-3 py-3 text-xs font-black text-violet-700"><span className="min-w-0 truncate">{ownerName}</span><button type="button" onClick={() => { setOwnerUserId(""); setOwnerName(""); }} className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600"><X className="h-4 w-4" />برداشتن انتخاب</button></div> : <div className="flex flex-wrap gap-2">
                <input aria-label="جست‌وجوی کاربر" value={userQuery} onChange={(e) => setUserQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void searchUsers(); } }} className={fieldClass + " min-w-[150px] flex-1"} placeholder="نام یا شماره کاربر..." />
                <button type="button" disabled={searching || userQuery.trim().length < 2} onClick={() => void searchUsers()} className={actionClass}>{searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}جست‌وجو</button>
              </div>}
              {users.length && !ownerUserId ? <div className="admin-scrollbar mt-3 max-h-44 space-y-1 overflow-y-auto rounded-xl bg-white p-2">{users.map((user) => <button key={user.id} type="button" onClick={() => { setOwnerUserId(user.id); setOwnerName(user.name || user.username || "کاربر"); setUsers([]); }} className="w-full rounded-lg px-3 py-3 text-right text-xs font-bold text-slate-700 hover:bg-violet-50">{user.name || user.username || user.id.slice(0, 12)}</button>)}</div> : null}
            </div>
            <button type="button" disabled={working || (!ownerUserId && !codeValid) || (Boolean(code.trim()) && !codeValid)} onClick={() => void createStandard()} className={actionClass + " w-full"}>
              {working ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{code.trim() ? "ساخت لینک استاندارد" : "دریافت لینک اصلی کاربر"}
            </button>
          </section>

          <section className="min-w-0 rounded-[1.6rem] border border-violet-100 bg-gradient-to-bl from-violet-50 via-white to-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-2 text-sm font-black text-violet-700"><Link2 className="h-5 w-5" />پیش‌نمایش لینک</div>
            <div dir="ltr" className="mt-6 break-all rounded-2xl border border-violet-100 bg-white px-4 py-5 text-left text-sm font-bold text-slate-800">{standardResult || (code.trim() && codeValid ? linkUrl(code) : linkUrl("CODE"))}</div>
            <p className="mt-4 text-xs font-medium leading-8 text-slate-600">هر بازدید تأییدشده توسط مرورگر در آمار ثبت می‌شود. بازدیدکننده یکتا با شناسه ناشناس مرورگر شمارش می‌شود و ثبت‌نام تنها پس از تأیید حساب ثبت خواهد شد.</p>
            <p className="mt-3 text-[11px] leading-6 text-slate-500">این گزارش‌ها از زمان فعال شدن سیستم جدید شروع می‌شوند؛ آمار قبل از آن در دسترس نیست.</p>
            {standardResult ? <button type="button" onClick={() => void copy(standardResult)} className={actionClass + " mt-6 w-full"}><Copy className="h-4 w-4" />کپی لینک ساخته‌شده</button> : null}
          </section>
        </div>
      ) : null}

      {tab === "links" ? (
        <section className="space-y-5 rounded-[1.6rem] border border-violet-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="text-lg font-black text-slate-950">آمار لینک‌های استاندارد</h2><p className="mt-1 text-[11px] leading-6 text-slate-500">بازدید و ثبت‌نام، از زمان راه‌اندازی رهگیری این نسخه؛ ثبت‌نام‌ها با کد همان لینک ثبت می‌شوند.</p></div>
            <button type="button" onClick={() => void load()} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-violet-100 px-4 text-xs font-black text-violet-700 hover:bg-violet-50"><Activity className="h-4 w-4" />به‌روزرسانی آمار</button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {([{ name: "کل بازدیدها", value: totals.views }, { name: "بازدیدکننده یکتا (به‌ازای هر لینک)", value: totals.uniqueVisitors }, { name: "ثبت‌نام تأییدشده", value: totals.signups }] as const).map((stat) => (
              <div key={stat.name} className="rounded-2xl border border-violet-100 bg-violet-50/50 p-4"><p className="text-[11px] font-bold leading-6 text-slate-500">{stat.name}</p><strong className="mt-2 block text-2xl font-black text-violet-800">{format(stat.value)}</strong></div>
            ))}
          </div>
          <input aria-label="فیلتر لینک‌ها" value={listQuery} onChange={(e) => setListQuery(e.target.value)} className={fieldClass} placeholder="جست‌وجو در کدها و صاحبان لینک..." />
          {loading ? <div className="flex justify-center gap-2 py-12 text-violet-700"><Loader2 className="h-5 w-5 animate-spin" />در حال بارگذاری آمار...</div> : !filtered.length ? <div className="rounded-xl bg-slate-50 p-7 text-center text-sm text-slate-500">هنوز لینک استانداردی ثبت نشده است.</div> : (
            <div className="grid gap-3">
              {filtered.map((link) => (
                <article key={link.code} className="min-w-0 rounded-2xl border border-violet-100 bg-[#fdfcff] p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0"><strong dir="ltr" className="block text-left text-sm font-black text-slate-900">{link.code}</strong><p className="mt-1 text-[11px] text-slate-500">{link.ownerName || "لینک عمومی بدون صاحب حساب"}</p></div>
                    <span className={"rounded-full px-3 py-1.5 text-xs font-black " + (link.active ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>{link.active ? "فعال" : "غیرفعال"}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {([
                      ["کل بازدید", link.metrics?.views ?? 0, ""],
                      ["مرورگر یکتا", link.metrics?.uniqueVisitors ?? 0, ""],
                      ["ثبت‌نام", link.metrics?.signups ?? 0, ""],
                      ["نرخ تبدیل", link.metrics?.conversionRate ?? 0, "%"],
                    ] as const).map(([label, value, suffix]) => (
                      <div key={label} className="rounded-xl bg-white p-3 ring-1 ring-violet-50"><p className="text-[11px] text-slate-500">{label}</p><strong className="mt-1 block text-lg font-black text-slate-900">{format(value)}{suffix}</strong></div>
                    ))}
                  </div>
                  <p dir="ltr" className="mt-4 break-all rounded-xl bg-white px-3 py-3 text-left text-xs font-bold text-violet-700 ring-1 ring-violet-50">{linkUrl(link.code)}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => void copy(linkUrl(link.code))} className={actionClass}><Copy className="h-4 w-4" />کپی</button>
                    <a href={linkUrl(link.code)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-violet-100 bg-white px-3 text-xs font-black text-violet-700 hover:bg-violet-50"><ExternalLink className="h-4 w-4" />باز کردن</a>
                    {link.createdBy === "admin" ? (
                      <>
                        <button type="button" disabled={working} onClick={() => void toggle(link)} className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-700 hover:bg-slate-50">{link.active ? "غیرفعال‌سازی" : "فعال‌سازی"}</button>
                        <button type="button" disabled={working} onClick={() => setDeleteTarget(link)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-rose-100 bg-rose-50 px-3 text-xs font-black text-rose-700 hover:bg-rose-100"><Trash2 className="h-4 w-4" />حذف لینک</button>
                      </>
                    ) : <span className="inline-flex min-h-11 items-center rounded-xl bg-slate-50 px-3 text-[11px] font-bold text-slate-500">کد اصلی کاربر؛ غیرقابل حذف از این صفحه</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
          {nativeLimited ? <p role="status" className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-900">بیش از هزار کد اصلی کاربران وجود دارد؛ فقط هزار کد جدید در این نمایش قابل مشاهده‌اند.</p> : null}
          <p className="flex items-start gap-2 text-[11px] leading-6 text-slate-500"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />تعداد بازدیدکنندگان یکتا برای هر لینک جدا محاسبه می‌شود؛ یک مرورگر که دو لینک مختلف را دیده باشد، در هر دو لینک شمرده خواهد شد.</p>
        </section>
      ) : null}

      {deleteTarget ? (
        <div role="alertdialog" aria-modal="true" aria-labelledby="standard-delete-title" className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/40 px-4 backdrop-blur-[3px]">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 id="standard-delete-title" className="text-lg font-black text-rose-700">حذف لینک {deleteTarget.code}</h2>
            <p className="mt-3 text-xs font-medium leading-7 text-slate-600">این لینک دیگر معتبر نخواهد بود. اطلاعات تاریخی ثبت‌نام کاربران و ممیزی سیستم مستقل از حذف این لینک حفظ می‌شوند.</p>
            <div className="mt-5 flex gap-2">
              <button type="button" disabled={working} onClick={() => void removeLink()} className="min-h-11 flex-1 rounded-xl bg-rose-600 px-4 text-sm font-black text-white hover:bg-rose-700 disabled:opacity-40">تأیید حذف</button>
              <button type="button" disabled={working} onClick={() => setDeleteTarget(null)} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-black text-slate-700">انصراف</button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
