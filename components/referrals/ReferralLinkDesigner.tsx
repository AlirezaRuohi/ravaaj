"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, ExternalLink, LayoutTemplate, Link2, Loader2, Palette, Pencil, Plus, RefreshCw, Search, ShieldCheck, Trash2, Users, X } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

export type CustomReferralLink = {
  code: string;
  ownerUserId: string | null;
  ownerName?: string | null;
  kind: "standard" | "custom";
  title: string;
  description: string;
  theme: "violet" | "blue" | "orange";
  active: boolean;
  createdBy: "user" | "admin";
  createdAt: string;
};

type UserOption = { id: string; name: string | null; username: string | null };
type Tab = "standard" | "custom" | "links";
type Notice = { ok: boolean; text: string };
const ENDPOINT = "/api/admin/referral-links";
const CODE_PATTERN = /^[A-Za-z][A-Za-z0-9-]{3,15}$/;
const THEMES = [
  { value: "violet", title: "بنفش رواج", swatch: "bg-violet-600", background: "bg-violet-50", button: "bg-violet-700" },
  { value: "blue", title: "آبی", swatch: "bg-sky-600", background: "bg-sky-50", button: "bg-sky-700" },
  { value: "orange", title: "نارنجی", swatch: "bg-orange-500", background: "bg-orange-50", button: "bg-orange-600" },
] as const;

const classicUrl = (code: string) => `https://rawag.ir/?ref=${encodeURIComponent(code.toUpperCase())}`;
const landingUrl = (code: string) => `https://rawag.ir/invite/${encodeURIComponent(code.toLowerCase())}`;
const linkUrl = (link: CustomReferralLink) => link.kind === "standard" ? classicUrl(link.code) : landingUrl(link.code);

export function ReferralLinkDesigner({ mode }: { mode: "admin" }) {
  const [tab, setTab] = useState<Tab>("standard");
  const [links, setLinks] = useState<CustomReferralLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [ownerUserId, setOwnerUserId] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [users, setUsers] = useState<UserOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("به رواج دعوت شدی!");
  const [description, setDescription] = useState("بیا محصولات دیجیتال تازه را کشف کنیم و با سازندگان و فرصت‌های جدید آشنا شویم.");
  const [theme, setTheme] = useState<CustomReferralLink["theme"]>("violet");
  const [editing, setEditing] = useState<string | null>(null);
  const [standardResult, setStandardResult] = useState("");
  const [listQuery, setListQuery] = useState("");
  const [listKind, setListKind] = useState<"all" | "standard" | "custom">("all");
  const [deleteTarget, setDeleteTarget] = useState<CustomReferralLink | null>(null);

  const reload = useCallback(async () => {
    try {
      const response = await fetch(ENDPOINT, { credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error("دریافت لینک‌های دعوت انجام نشد.");
      const data = await response.json() as { links?: CustomReferralLink[] };
      setLinks(Array.isArray(data.links) ? data.links : []);
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "خطا در دریافت لینک‌ها" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(() => { void reload(); }), [reload]);

  function changeTab(next: Tab) {
    setTab(next);
    setNotice(null);
    setCode("");
    setStandardResult("");
    setEditing(null);
  }

  function chooseOwner(user: UserOption) {
    setOwnerUserId(user.id);
    setOwnerName(user.name || user.username || "کاربر بدون نام");
    setStandardResult("");
    setUsers([]);
    setUserQuery("");
  }

  function clearOwner() {
    setOwnerUserId("");
    setOwnerName("");
    setStandardResult("");
    setUsers([]);
  }

  async function searchOwners() {
    const query = userQuery.trim();
    if (query.length < 2) {
      setNotice({ ok: false, text: "برای جست‌وجوی کاربر، حداقل دو نویسه وارد کن." });
      return;
    }
    setSearching(true);
    setNotice(null);
    try {
      const response = await fetch(`${ENDPOINT}?q=${encodeURIComponent(query)}`, { credentials: "include", cache: "no-store" });
      const data = await response.json() as { users?: UserOption[]; message?: string };
      if (!response.ok) throw new Error(data.message || "جست‌وجوی کاربران انجام نشد.");
      setUsers(Array.isArray(data.users) ? data.users : []);
      if (!data.users?.length) setNotice({ ok: false, text: "کاربری با این مشخصات پیدا نشد." });
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "خطای جست‌وجو" });
    } finally {
      setSearching(false);
    }
  }

  async function send(method: "POST" | "PATCH" | "DELETE", payload: Record<string, unknown>) {
    const response = await fetch(ENDPOINT, {
      method,
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => null) as ({ ok?: boolean; message?: string; standardLink?: string }) | null;
    if (!response.ok || !data?.ok) throw new Error(data?.message || "درخواست انجام نشد.");
    return data;
  }

  async function createStandard() {
    if ((!ownerUserId && !code.trim()) || working) return;
    setWorking(true);
    setNotice(null);
    setStandardResult("");
    try {
      const data = await send("POST", { action: "standard", ownerUserId, code: code.trim() });
      setStandardResult(data.standardLink || "");
      setNotice({ ok: true, text: code.trim() ? (ownerUserId ? "کد استاندارد اختصاصی ثبت شد؛ لینک قبلی کاربر همچنان معتبر است." : "لینک عمومی رواج بدون وابستگی به حساب کاربری ساخته شد.") : "لینک اصلی کاربر آماده شد." });
      await reload();
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "خطای ساخت لینک" });
    } finally {
      setWorking(false);
    }
  }

  async function createBranded() {
    if (working) return;
    setWorking(true);
    setNotice(null);
    try {
      await send(editing ? "PATCH" : "POST", {
        action: editing ? undefined : "custom",
        code: code.trim(),
        title: title.trim(),
        description: description.trim(),
        theme,
        ...(!editing ? { ownerUserId: ownerUserId || null } : {}),
      });
      setNotice({ ok: true, text: editing ? "دعوت‌نامه به‌روزرسانی شد." : "دعوت‌نامه اختصاصی ساخته شد." });
      setEditing(null);
      setCode("");
      setTitle("به رواج دعوت شدی!");
      setDescription("بیا محصولات دیجیتال تازه را کشف کنیم و با سازندگان و فرصت‌های جدید آشنا شویم.");
      setTheme("violet");
      await reload();
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "خطای ذخیره دعوت‌نامه" });
    } finally {
      setWorking(false);
    }
  }

  function editBranded(link: CustomReferralLink) {
    if (link.kind !== "custom") return;
    setEditing(link.code);
    setCode(link.code);
    setTitle(link.title);
    setDescription(link.description);
    setTheme(link.theme);
    setOwnerUserId(link.ownerUserId || "");
    setOwnerName(link.ownerName || (link.ownerUserId ? "کاربر مرتبط" : ""));
    setTab("custom");
    setNotice(null);
  }

  async function toggle(link: CustomReferralLink) {
    if (working) return;
    setWorking(true);
    setNotice(null);
    try {
      await send("PATCH", { code: link.code, active: !link.active });
      setNotice({ ok: true, text: link.active ? "لینک غیرفعال شد. سابقه دعوت‌ها حفظ می‌شود." : "لینک دوباره فعال شد." });
      await reload();
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "تغییر وضعیت انجام نشد." });
    } finally {
      setWorking(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || working) return;
    const target = deleteTarget;
    setWorking(true);
    setNotice(null);
    try {
      await send("DELETE", { code: target.code });
      setDeleteTarget(null);
      if (editing === target.code) {
        setEditing(null);
        setCode("");
      }
      setNotice({ ok: true, text: "لینک حذف شد و دیگر دعوت جدیدی با آن انجام نمی‌شود. سوابق قبلی محفوظ مانده‌اند." });
      await reload();
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "حذف لینک ناموفق بود." });
    } finally {
      setWorking(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice({ ok: true, text: "لینک کپی شد." });
    } catch {
      setNotice({ ok: false, text: "کپی خودکار انجام نشد؛ می‌توانی آدرس را انتخاب و کپی کنی." });
    }
  }

  const filteredLinks = useMemo(() => links.filter((link) => {
    if (listKind !== "all" && link.kind !== listKind) return false;
    if (!listQuery.trim()) return true;
    const query = listQuery.trim().toLowerCase();
    return [link.code, link.title, link.ownerUserId ?? "", link.ownerName ?? ""].some((value) => value.toLowerCase().includes(query));
  }), [links, listKind, listQuery]);

  const selectedTheme = THEMES.find((item) => item.value === theme) ?? THEMES[0];
  const isValidCode = CODE_PATTERN.test(code.trim()) && !code.includes("--") && !code.endsWith("-");
  const inputClass = "min-h-11 w-full min-w-0 rounded-2xl border border-violet-100 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition-all duration-200 placeholder:text-slate-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-100";
  const actionClass = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-xs font-black text-white transition-all duration-200 hover:bg-violet-800 hover:shadow-md hover:shadow-violet-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none";

  return (
    <section dir="rtl" data-mode={mode} className="mx-auto w-full max-w-[1120px] space-y-5">
      <div className="flex flex-wrap gap-2 rounded-[1.4rem] border border-violet-100 bg-white p-2 shadow-sm">
        {([
          { id: "standard", label: "لینک استاندارد", icon: Link2 },
          { id: "custom", label: "دعوت‌نامه اختصاصی", icon: Palette },
          { id: "links", label: "لینک‌های ساخته‌شده", icon: LayoutTemplate },
        ] as const).map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => changeTab(id)} aria-pressed={tab === id} className={`inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl px-3 text-xs font-black transition-all duration-200 sm:min-w-[150px] ${tab === id ? "bg-violet-700 text-white shadow-md shadow-violet-100" : "text-slate-600 hover:bg-violet-50 hover:text-violet-800"}`}>
            <Icon className="h-4 w-4 shrink-0" />{label}
            {id === "links" && links.length ? <span className={`rounded-full px-2 py-0.5 text-[10px] ${tab === id ? "bg-white/20" : "bg-violet-50 text-violet-700"}`}>{links.length.toLocaleString("fa-IR")}</span> : null}
          </button>
        ))}
      </div>

      {tab !== "links" ? (
        <div className="rounded-[1.6rem] border border-violet-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Users className="h-5 w-5" /></span>
            <div>
              <h2 className="text-base font-black text-slate-900">انتخاب صاحب لینک</h2>
              <p className="mt-1 text-xs leading-7 text-slate-500">{tab === "standard" ? "می‌توانی به کاربر مشخص لینک اختصاص بدهی یا بدون انتخاب کاربر، لینک عمومی رواج بسازی؛ دعوت عمومی پاداش کاربری ندارد." : "در دعوت‌نامه طراحی‌شده می‌توانی صاحب لینک را انتخاب کنی یا آن را به‌صورت عمومی، بدون پاداش معرفی، بسازی."}</p>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {ownerUserId ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-100 bg-violet-50/70 p-3">
                <div className="flex min-w-0 items-center gap-2 text-xs font-black text-violet-800"><Check className="h-4 w-4 shrink-0" />{ownerName || "کاربر انتخاب‌شده"}<span dir="ltr" className="max-w-[130px] truncate text-[10px] font-medium text-violet-500">{ownerUserId}</span></div>
                {!editing ? <button type="button" onClick={clearOwner} className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-black text-violet-700 hover:bg-violet-100"><X className="h-3.5 w-3.5" /> تغییر کاربر</button> : null}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <input aria-label="جست‌وجوی کاربر برای لینک دعوت" value={userQuery} onChange={(event) => setUserQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void searchOwners(); } }} placeholder="نام، نام کاربری، شماره یا ایمیل..." className={`${inputClass} flex-1 sm:w-[320px]`} />
                <button type="button" disabled={searching} onClick={() => void searchOwners()} className={actionClass}>{searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}جست‌وجو</button>
              </div>
            )}
            {users.length && !ownerUserId ? (
              <div className="max-h-52 space-y-1 overflow-y-auto rounded-2xl border border-violet-100 bg-white p-2 [scrollbar-color:#a78bfa_#f5f3ff] [scrollbar-width:thin]">
                {users.map((user) => (
                  <button type="button" key={user.id} onClick={() => chooseOwner(user)} className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-3 text-right text-xs font-black text-slate-700 transition-colors hover:bg-violet-50">
                    <span className="truncate">{user.name || user.username || "کاربر بدون نام"}</span>
                    <span className="truncate font-mono text-[10px] font-normal text-slate-400" dir="ltr">{user.id.slice(0, 14)}</span>
                  </button>
                ))}
              </div>
            ) : null}
            {!ownerUserId ? <span className="text-[11px] text-slate-500">لینک بدون صاحب، عمومی است و پاداش دعوت به هیچ حسابی تعلق نمی‌گیرد.</span> : null}
          </div>
        </div>
      ) : null}

      {tab === "standard" ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.8fr)]">
          <div className="min-w-0 rounded-[1.6rem] border border-violet-100 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-lg font-black text-slate-950">لینک دعوت استاندارد</h2>
            <p className="mt-2 text-xs leading-7 text-slate-500">با انتخاب کاربر، کد اصلی او را دریافت یا کد دلخواهی برایش بساز. بدون انتخاب کاربر هم می‌توانی با کد دلخواه، لینک استاندارد عمومی رواج ایجاد کنی.</p>
            <label htmlFor="standard-code" className="mt-5 block text-xs font-black text-slate-700">کد دلخواه <span className="font-medium text-slate-400">(اختیاری)</span></label>
            <div className="mt-2 flex min-w-0 flex-col gap-2 rounded-2xl border border-violet-100 bg-slate-50 p-2 sm:flex-row sm:items-center">
              <span dir="ltr" className="shrink-0 px-2 text-left text-xs font-bold text-slate-500">rawag.ir/?ref=</span>
              <input id="standard-code" dir="ltr" value={code} maxLength={16} onChange={(event) => { setCode(event.target.value.replace(/[^A-Za-z0-9-]/g, "").slice(0, 16)); setStandardResult(""); }} placeholder="MYTEAM2026" className="min-h-10 min-w-0 flex-1 rounded-xl bg-white px-3 text-left text-sm font-black text-violet-700 outline-none ring-1 ring-violet-100 focus:ring-violet-400" />
            </div>
            <p className="mt-2 text-[11px] leading-6 text-slate-400">۴ تا ۱۶ نویسه انگلیسی؛ با حرف شروع شود. خالی‌گذاشتن شناسه فقط هنگام انتخاب کاربر برای دریافت کد اصلی مجاز است.</p>
            <button type="button" disabled={working || (!ownerUserId && !code.trim()) || (Boolean(code.trim()) && !isValidCode)} onClick={() => void createStandard()} className={`${actionClass} mt-5 w-full sm:w-auto`}>{working ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{code.trim() ? ownerUserId ? "ساخت کد استاندارد کاربر" : "ساخت لینک عمومی استاندارد" : "دریافت لینک اصلی کاربر"}</button>
          </div>
          <div className="min-w-0 rounded-[1.6rem] border border-violet-100 bg-gradient-to-bl from-violet-50 via-white to-white p-4 sm:p-6">
            <div className="flex items-center gap-2 text-xs font-black text-violet-700"><Link2 className="h-4 w-4" /> پیش‌نمایش لینک</div>
            <div className="mt-6 rounded-2xl border border-violet-100 bg-white px-4 py-5 text-left" dir="ltr"><p className="break-all text-sm font-bold text-slate-800">{standardResult || (code.trim() && isValidCode ? classicUrl(code) : "https://rawag.ir/?ref=CODE")}</p></div>
            <p className="mt-4 text-xs leading-7 text-slate-500">{standardResult ? "لینک آماده استفاده است و از همان سیستم ثبت معرف رواج استفاده می‌کند." : "کد دلخواه بدون کاربر هم قابل ساخت است؛ در این حالت صفحه رواج باز می‌شود اما پاداش معرفی به کاربری تعلق نمی‌گیرد."}</p>
            {standardResult ? <button type="button" onClick={() => void copy(standardResult)} className={`${actionClass} mt-5 w-full`}><Copy className="h-4 w-4" />کپی لینک فعال</button> : null}
          </div>
        </div>
      ) : null}

      {tab === "custom" ? (
        <div className="grid min-w-0 gap-5 lg:grid-cols-2">
          <form onSubmit={(event) => { event.preventDefault(); void createBranded(); }} className="min-w-0 space-y-4 rounded-[1.6rem] border border-violet-100 bg-white p-4 shadow-sm sm:p-6">
            <div>
              <h2 className="text-lg font-black text-slate-950">{editing ? "ویرایش دعوت‌نامه" : "ساخت دعوت‌نامه اختصاصی"}</h2>
              <p className="mt-2 text-xs leading-7 text-slate-500">صفحه مستقل با ظاهر اختصاصی، پیام دلخواه و نشانی قابل اشتراک‌گذاری.</p>
            </div>
            <div><label htmlFor="branded-code" className="mb-2 block text-xs font-black text-slate-700">نشانی اختصاصی</label><input id="branded-code" disabled={Boolean(editing)} dir="ltr" value={code} maxLength={16} onChange={(event) => setCode(event.target.value.replace(/[^A-Za-z0-9-]/g, "").slice(0, 16))} placeholder="MYINVITE" className={inputClass} /><p className="mt-1 text-[11px] text-slate-400">مثال: rawag.ir/invite/myinvite</p></div>
            <div><label htmlFor="branded-title" className="mb-2 block text-xs font-black text-slate-700">عنوان صفحه دعوت</label><input id="branded-title" maxLength={65} value={title} onChange={(event) => setTitle(event.target.value)} className={inputClass} /></div>
            <div><label htmlFor="branded-description" className="mb-2 block text-xs font-black text-slate-700">پیام دعوت</label><textarea id="branded-description" rows={3} maxLength={220} value={description} onChange={(event) => setDescription(event.target.value)} className={`${inputClass} min-h-[108px] resize-y leading-7`} /></div>
            <div><p className="mb-2 text-xs font-black text-slate-700">رنگ دعوت‌نامه</p><div className="flex flex-wrap gap-2">{THEMES.map((item) => <button key={item.value} type="button" aria-pressed={theme === item.value} onClick={() => setTheme(item.value)} className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-[11px] font-black transition-colors ${theme === item.value ? "border-violet-400 bg-violet-50 text-violet-800" : "border-slate-100 bg-white text-slate-500 hover:border-violet-200"}`}><span className={`h-4 w-4 rounded-full ${item.swatch}`} />{item.title}{theme === item.value ? <Check className="h-3.5 w-3.5" /> : null}</button>)}</div></div>
            <div className="flex flex-wrap gap-2 pt-2"><button type="submit" disabled={working || !isValidCode} className={`${actionClass} flex-1`}>{working ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{editing ? "ذخیره تغییرات" : "ساخت دعوت‌نامه"}</button>{editing ? <button type="button" onClick={() => { setEditing(null); setCode(""); setNotice(null); }} className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-100 px-4 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-200"><X className="h-4 w-4" />لغو</button> : null}</div>
          </form>
          <div className={`min-w-0 self-start rounded-[1.6rem] border border-violet-100 ${selectedTheme.background} p-4 sm:p-6`}>
            <div className="mb-3 flex items-center gap-2 text-xs font-black text-slate-600"><LayoutTemplate className="h-4 w-4" /> پیش‌نمایش زنده</div>
            <div className="rounded-[1.4rem] bg-white p-5 shadow-sm sm:p-7">
              <div className="flex items-center justify-between gap-2"><span className="text-xl font-black text-slate-950">رواج</span><span className="rounded-full bg-slate-50 px-3 py-1 text-[10px] font-black text-slate-500">دعوت‌نامه اختصاصی</span></div>
              <h3 className="mt-8 break-words text-xl font-black leading-9 text-slate-950">{title || "عنوان دعوت‌نامه"}</h3>
              <p className="mt-3 whitespace-pre-line break-words text-xs font-medium leading-7 text-slate-600">{description || "متن دعوت"}</p>
              <div className={`mt-8 rounded-2xl px-3 py-3 text-center text-xs font-black text-white ${selectedTheme.button}`}>پذیرفتن دعوت و ورود به رواج</div>
            </div>
            <p className="mt-4 break-all rounded-xl bg-white/80 p-3 text-left text-xs font-bold text-slate-700" dir="ltr">{code.trim() ? landingUrl(code) : "https://rawag.ir/invite/YOURCODE"}</p>
          </div>
        </div>
      ) : null}

      {tab === "links" ? (
        <div className="min-w-0 rounded-[1.6rem] border border-violet-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-black text-slate-950">لینک‌های ثبت‌شده</h2><p className="mt-1 text-xs leading-7 text-slate-500">جست‌وجو، مشاهده، ویرایش، فعال/غیرفعال‌کردن یا حذف لینک‌های اختصاصی. حذف کد اصلی کاربران مجاز نیست.</p></div><button type="button" onClick={() => void reload()} className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 hover:bg-violet-100"><RefreshCw className="h-4 w-4" />بازخوانی</button></div>
          <div className="mt-5 flex flex-wrap gap-3"><input value={listQuery} onChange={(event) => setListQuery(event.target.value)} placeholder="جست‌وجوی لینک، کد یا صاحب لینک…" className={`${inputClass} flex-1 sm:w-[290px]`} /><div className="flex flex-wrap gap-1.5 rounded-2xl bg-violet-50 p-1.5">{([{id:"all",label:"همه"},{id:"standard",label:"استاندارد"},{id:"custom",label:"طراحی‌شده"}] as const).map((item) => <button type="button" key={item.id} aria-pressed={listKind===item.id} onClick={() => setListKind(item.id)} className={`min-h-9 cursor-pointer rounded-xl px-3 text-[11px] font-black transition-colors ${listKind===item.id ? "bg-white text-violet-800 shadow-sm" : "text-slate-600 hover:text-violet-700"}`}>{item.label}</button>)}</div></div>
          <div className="mt-4 space-y-2">{loading ? <p className="py-10 text-center text-xs text-slate-500">در حال دریافت لینک‌ها…</p> : filteredLinks.length ? filteredLinks.map((link) => <div key={link.code} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-violet-100 bg-white px-4 py-4 transition-colors hover:bg-violet-50/30 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-black text-slate-900">{link.kind==="standard" ? link.code : link.title}</h3><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${link.kind==="standard" ? "bg-sky-50 text-sky-700" : "bg-violet-50 text-violet-700"}`}>{link.kind==="standard"?"استاندارد":"طراحی‌شده"}</span><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${link.active?"bg-emerald-50 text-emerald-700":"bg-rose-50 text-rose-700"}`}>{link.active?"فعال":"غیرفعال"}</span></div><p dir="ltr" className="break-all text-left text-[11px] font-semibold text-slate-500">{linkUrl(link)}</p><p className="text-[11px] text-slate-400">{link.ownerUserId ? `صاحب لینک: ${link.ownerName || link.ownerUserId.slice(0,14)}` : "لینک عمومی رواج"}</p></div>
            <div className="flex shrink-0 flex-wrap gap-1.5"><a href={linkUrl(link)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-slate-50 px-3 text-[11px] font-black text-slate-700 transition-colors hover:bg-slate-100"><ExternalLink className="h-3.5 w-3.5" />بازکردن</a><button type="button" onClick={() => void copy(linkUrl(link))} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-violet-50 px-3 text-[11px] font-black text-violet-700 hover:bg-violet-100"><Copy className="h-3.5 w-3.5" />کپی</button>{link.kind==="custom" ? <button type="button" onClick={() => editBranded(link)} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-slate-50 px-3 text-[11px] font-black text-slate-700 hover:bg-slate-100"><Pencil className="h-3.5 w-3.5" />ویرایش</button> : null}<button type="button" disabled={working} onClick={() => void toggle(link)} className={`inline-flex min-h-9 cursor-pointer items-center rounded-xl px-3 text-[11px] font-black transition-colors disabled:opacity-50 ${link.active ? "bg-rose-50 text-rose-700 hover:bg-rose-100" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"}`}>{link.active?"غیرفعال‌کردن":"فعال‌کردن"}</button><button type="button" disabled={working} onClick={() => setDeleteTarget(link)} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-100 bg-white px-3 text-[11px] font-black text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" />حذف لینک</button></div>
          </div>) : <p className="rounded-2xl bg-slate-50 p-8 text-center text-xs leading-7 text-slate-500">لینکی با این فیلتر پیدا نشد.</p>}</div>
        </div>
      ) : null}

      {deleteTarget ? (
        <div role="alertdialog" aria-modal="true" aria-labelledby="referral-delete-heading" className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[1.6rem] border border-rose-100 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-700"><Trash2 className="h-5 w-5" /><h3 id="referral-delete-heading" className="text-lg font-black">حذف لینک اختصاصی</h3></div>
            <p className="mt-3 break-all text-left text-xs font-semibold text-slate-700" dir="ltr">{linkUrl(deleteTarget)}</p>
            <p className="mt-3 text-xs font-medium leading-7 text-slate-600">این لینک دیگر قابل استفاده نخواهد بود و از فهرست حذف می‌شود. برای جلوگیری از تغییر آمار و نسبت‌دهی دعوت‌های قبلی، تاریخچه و شناسه لینک در سوابق سیستم محفوظ می‌ماند.</p>
            <div className="mt-5 flex gap-2"><button type="button" disabled={working} onClick={() => setDeleteTarget(null)} className="min-h-11 flex-1 cursor-pointer rounded-xl bg-slate-100 px-3 text-xs font-black text-slate-700 hover:bg-slate-200">انصراف</button><button type="button" disabled={working} onClick={() => void confirmDelete()} className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-600 px-3 text-xs font-black text-white hover:bg-rose-700 disabled:opacity-50">{working ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}تأیید حذف</button></div>
          </div>
        </div>
      ) : null}
      {notice ? <p role="status" className={`rounded-2xl px-4 py-3 text-xs font-black leading-7 ${notice.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{notice.text}</p> : null}
      <p className="flex gap-2 rounded-2xl bg-white px-4 py-3 text-[11px] leading-7 text-slate-500"><ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-violet-600" />کد اصلی هر کاربر، لینک‌های قبلی و تاریخچه پاداش‌ها محفوظ می‌مانند. فقط مدیران دارای مجوز می‌توانند کد یا دعوت‌نامه اختصاصی ثبت کنند. پاداش تنها برای دعوت معتبر مطابق قوانین رواج محاسبه می‌شود.</p>
    </section>
  );
}
