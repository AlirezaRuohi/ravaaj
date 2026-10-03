"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, ExternalLink, Eye, EyeOff, Globe2, Loader2, MapPin, Save, ShieldCheck, UserRound } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { IdentityImpactPreview } from "@/components/identity/IdentityImpactPreview";
import { readyAvatars } from "@/lib/avatars";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import MyTeamMembershipsPanel from "./MyTeamMembershipsPanel";

type Visibility = "private" | "unlisted" | "public";
type SocialKind = "instagram" | "linkedin" | "github" | "x" | "telegram" | "youtube" | "aparat" | "other";
type SocialLink = { kind: SocialKind; url: string };

type Profile = {
  displayName: string;
  avatarRef: string | null;
  headline: string;
  bio: string;
  publicCity: string;
  websiteUrl: string;
  portfolioUrl: string;
  socialLinks: SocialLink[];
  followAccountIdentity: boolean;
  visibility: Visibility;
};

type Payload = {
  ok: boolean;
  username: string | null;
  publicUrl: string | null;
  profile: Profile;
  accountSuggestions: { displayName: string; avatarRef: string | null; bio: string; publicCity: string };
};

const SOCIALS: Array<{ kind: SocialKind; label: string; placeholder: string }> = [
  { kind: "instagram", label: "اینستاگرام", placeholder: "instagram.com/..." },
  { kind: "linkedin", label: "لینکدین", placeholder: "linkedin.com/in/..." },
  { kind: "github", label: "گیت‌هاب", placeholder: "github.com/..." },
  { kind: "x", label: "X", placeholder: "x.com/..." },
  { kind: "telegram", label: "تلگرام", placeholder: "t.me/..." },
  { kind: "youtube", label: "یوتیوب", placeholder: "youtube.com/@..." },
  { kind: "aparat", label: "آپارات", placeholder: "aparat.com/..." },
];

const EMPTY_PROFILE: Profile = { displayName: "", avatarRef: null, headline: "", bio: "", publicCity: "", websiteUrl: "", portfolioUrl: "", socialLinks: [], followAccountIdentity: false, visibility: "private" };

export default function PublicProfileEditorClient({ embedded = false }: { embedded?: boolean }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const [savedProfile, setSavedProfile] = useState<Profile>(EMPTY_PROFILE);
  const [suggestions, setSuggestions] = useState<Payload["accountSuggestions"]>({ displayName: "", avatarRef: null, bio: "", publicCity: "" });
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    const response = await fetch("/api/me/public-profile", { credentials: "include", cache: "no-store" });
    const data = await response.json().catch(() => ({})) as Partial<Payload> & { message?: string };
    if (!response.ok || !data.profile) throw new Error(data.message || "دریافت پروفایل عمومی ناموفق بود.");
    setUsername(data.username ?? null);
    setPublicUrl(data.publicUrl ?? null);
    setProfile(data.profile);
    setSavedProfile(data.profile);
    setSuggestions(data.accountSuggestions ?? { displayName: "", avatarRef: null, bio: "", publicCity: "" });
  }, []);

  useEffect(() => {
    let alive = true;
    const cancel = scheduleEffectTask(async () => {
      try {
        await load();
      } catch (error) {
        if (alive) setMessage({ type: "error", text: error instanceof Error ? error.message : "خطا در دریافت اطلاعات" });
      } finally {
        if (alive) setLoading(false);
      }
    });
    return () => { alive = false; cancel(); };
  }, [load]);

  const socialMap = useMemo(() => new Map(profile.socialLinks.map((item) => [item.kind, item.url])), [profile.socialLinks]);
  const dirty = JSON.stringify(profile) !== JSON.stringify(savedProfile);
  const effectiveDisplayName = profile.followAccountIdentity ? (suggestions.displayName || "سازنده رواج") : profile.displayName;
  const effectiveAvatar = profile.followAccountIdentity ? suggestions.avatarRef : profile.avatarRef;

  function setSocial(kind: SocialKind, url: string) {
    setProfile((current) => {
      const without = current.socialLinks.filter((item) => item.kind !== kind);
      return { ...current, socialLinks: url.trim() ? [...without, { kind, url }] : without };
    });
  }

  function copyAccountSuggestions() {
    setProfile((current) => ({
      ...current,
      displayName: current.displayName || suggestions.displayName,
      avatarRef: current.avatarRef || suggestions.avatarRef,
      followAccountIdentity: false,
      bio: current.bio || suggestions.bio,
      publicCity: current.publicCity || suggestions.publicCity,
    }));
    setMessage({ type: "success", text: "اطلاعات حساب فقط داخل فرم کپی شد؛ تا زمانی که ذخیره نکنی عمومی نمی‌شود." });
  }

  async function save() {
    if (saving) return;
    setSaving(true); setMessage(null);
    try {
      const response = await fetch("/api/me/public-profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const data = await response.json().catch(() => ({})) as { ok?: boolean; message?: string; profile?: Profile; publicUrl?: string | null; code?: string };
      if (!response.ok || !data.ok || !data.profile) throw new Error(data.message || "ذخیره پروفایل ناموفق بود.");
      setProfile(data.profile);
      setSavedProfile(data.profile);
      setPublicUrl(data.publicUrl ?? null);
      setMessage({ type: "success", text: data.message || "پروفایل ذخیره شد." });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "ذخیره پروفایل ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div dir="rtl" className="w-full py-6"><div className="flex w-full items-center justify-center rounded-[30px] border border-violet-100 bg-white p-12 text-sm font-black text-slate-500"><Loader2 className="ml-2 h-5 w-5 animate-spin text-violet-700" />در حال دریافت پروفایل عمومی…</div></div>;

  return (
    <div dir="rtl" className="w-full">
      <div className="w-full">
        {embedded ? (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black text-slate-950 sm:text-2xl">پروفایل عمومی من</h2>
              <p className="mt-1 text-xs font-bold text-slate-500">خودت مشخص می‌کنی چه اطلاعاتی بیرون از حساب نمایش داده شود.</p>
            </div>
            {publicUrl ? <Link href={publicUrl} target="_blank" className="inline-flex h-10 items-center gap-2 rounded-xl border border-violet-100 bg-white px-3 text-xs font-black text-violet-700 no-underline"><ExternalLink className="h-4 w-4" />مشاهده صفحه عمومی</Link> : null}
          </div>
        ) : (
          <div className="mb-5">
            <DashboardPageHeader
              eyebrow="هویت عمومی"
              title="پروفایل عمومی من"
              subtitle="خودت مشخص می‌کنی چه اطلاعاتی بیرون از حساب نمایش داده شود."
              icon={UserRound}
              actions={(
                <>
                  <Link
                    href="/me?view=account"
                    aria-label="بازگشت به حساب من"
                    title="بازگشت به حساب من"
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 no-underline"
                  >
                    <ArrowRight className="h-4 w-4" />
                    حساب من
                  </Link>
                  {publicUrl ? (
                    <Link href={publicUrl} target="_blank" className="inline-flex h-11 items-center gap-2 rounded-xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 no-underline">
                      <ExternalLink className="h-4 w-4" />
                      مشاهده صفحه عمومی
                    </Link>
                  ) : null}
                </>
              )}
            />
          </div>
        )}

        {!username ? <div className="mb-5 rounded-[24px] border border-amber-200 bg-amber-50 p-4 text-sm font-bold leading-7 text-amber-800">برای انتشار عمومی یا «فقط با لینک»، ابتدا باید در <Link href="/me?view=account" className="font-black underline">حساب من</Link> یک نام کاربری معتبر ثبت کنی. پیش‌نویس خصوصی را می‌توانی همین حالا ذخیره کنی.</div> : null}
        {message ? <div className={`mb-5 rounded-[22px] border p-4 text-sm font-bold ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>{message.text}</div> : null}

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <section className="rounded-[30px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-black text-slate-950">هویت عمومی</h2><p className="mt-1 text-xs font-bold text-slate-400">این بخش از اطلاعات خصوصی حساب جداست.</p></div><button type="button" onClick={copyAccountSuggestions} className="rounded-xl bg-violet-50 px-3 py-2 text-xs font-black text-violet-700">کپی از اطلاعات حساب</button></div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <button type="button" aria-pressed={profile.followAccountIdentity} onClick={() => setProfile((p) => ({ ...p, followAccountIdentity: true }))} className={`rounded-[20px] border p-4 text-right transition ${profile.followAccountIdentity ? "border-violet-400 bg-violet-50 ring-4 ring-violet-100" : "border-violet-100 bg-white hover:bg-violet-50/50"}`}>
                  <strong className="block text-sm font-black text-slate-900">دنبال‌کردن پروفایل شخصی</strong>
                  <span className="mt-1 block text-[11px] font-bold leading-5 text-slate-500">نام و تصویر عمومی با نام و آواتار حساب به‌روز می‌شوند؛ اگر نام حساب خالی باشد «سازنده رواج» نمایش داده می‌شود.</span>
                </button>
                <button type="button" aria-pressed={!profile.followAccountIdentity} onClick={() => setProfile((p) => ({ ...p, followAccountIdentity: false }))} className={`rounded-[20px] border p-4 text-right transition ${!profile.followAccountIdentity ? "border-violet-400 bg-violet-50 ring-4 ring-violet-100" : "border-violet-100 bg-white hover:bg-violet-50/50"}`}>
                  <strong className="block text-sm font-black text-slate-900">تنظیم مستقل</strong>
                  <span className="mt-1 block text-[11px] font-bold leading-5 text-slate-500">نام و تصویر ذخیره‌شده در این بخش مستقل می‌مانند و تغییرات حساب ورود آن‌ها را بازنویسی نمی‌کند.</span>
                </button>
              </div>
              {profile.followAccountIdentity ? <div className="mt-4 rounded-2xl border border-violet-100 bg-violet-50/50 p-3 text-xs font-bold leading-6 text-violet-800">نام و تصویر مؤثر فعلی: <strong>{effectiveDisplayName || "سازنده رواج"}</strong>. ایمیل، موبایل و نام کاربری هرگز به‌عنوان نام عمومی fallback نمی‌شوند.</div> : null}
              <div className={`mt-5 flex flex-wrap gap-2 ${profile.followAccountIdentity ? "opacity-50" : ""}`}>
                {readyAvatars.map((avatar) => <button type="button" key={avatar.id} aria-label={`انتخاب آواتار ${avatar.label}`} onClick={() => setProfile((p) => ({ ...p, avatarRef: avatar.id }))} className={`rounded-[20px] border p-1.5 transition ${profile.avatarRef === avatar.id ? "border-violet-500 ring-4 ring-violet-100" : "border-violet-100"}`}><UserAvatar avatar={avatar.id} name={profile.displayName} className="h-12 w-12 rounded-2xl text-xs" /></button>)}
                {suggestions.avatarRef && !readyAvatars.some((avatar) => avatar.id === suggestions.avatarRef) ? <button type="button" aria-label="استفاده از آواتار فعلی حساب" onClick={() => setProfile((p) => ({ ...p, avatarRef: suggestions.avatarRef }))} className={`rounded-[20px] border p-1.5 transition ${profile.avatarRef === suggestions.avatarRef ? "border-violet-500 ring-4 ring-violet-100" : "border-violet-100"}`} title="آواتار فعلی حساب"><UserAvatar avatar={suggestions.avatarRef} name={profile.displayName} className="h-12 w-12 rounded-2xl text-xs" /></button> : null}
                <button type="button" aria-label="نمایش پروفایل بدون آواتار" onClick={() => setProfile((p) => ({ ...p, avatarRef: null }))} className={`grid h-[62px] w-[62px] place-items-center rounded-[20px] border text-xs font-black ${profile.avatarRef === null ? "border-violet-500 bg-violet-50 text-violet-700 ring-4 ring-violet-100" : "border-violet-100 text-slate-400"}`}>بدون<br/>عکس</button>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2"><Field label="نام نمایشی عمومی" value={profile.displayName} onChange={(v) => setProfile((p) => ({ ...p, displayName: v }))} placeholder="مثلاً مینا حیدری" maxLength={100} /><Field label="عنوان کوتاه" value={profile.headline} onChange={(v) => setProfile((p) => ({ ...p, headline: v }))} placeholder="طراح محصول و هم‌بنیان‌گذار" maxLength={140} /><Field label="موقعیت عمومی" value={profile.publicCity} onChange={(v) => setProfile((p) => ({ ...p, publicCity: v }))} placeholder="تهران" maxLength={100} icon={<MapPin className="h-4 w-4" />} /><div className="rounded-2xl border border-violet-100 bg-violet-50/40 p-3"><span className="text-[11px] font-black text-slate-500">آدرس صفحه</span><p dir="ltr" className="mt-2 truncate text-left text-xs font-black text-violet-700">{username ? `rawag.ir/people/${username}` : "نیازمند نام کاربری"}</p></div></div>
              <label className="mt-4 block"><span className="mb-2 block text-xs font-black text-slate-600">درباره من</span><textarea value={profile.bio} onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))} maxLength={1200} rows={6} placeholder="معرفی‌ای که می‌خواهی در صفحه عمومی دیده شود…" className="w-full resize-y rounded-[22px] border border-violet-100 bg-white p-4 text-sm font-semibold leading-8 text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" /></label>
            </section>

            <section className="rounded-[30px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6"><h2 className="text-base font-black text-slate-950">لینک‌ها و نمونه‌کار</h2><p className="mt-1 text-xs font-bold text-slate-400">این لینک‌ها به‌عنوان محتوای کاربر و خارج از رواج باز می‌شوند.</p><div className="mt-5 grid gap-4 sm:grid-cols-2"><Field label="وب‌سایت شخصی" value={profile.websiteUrl} onChange={(v) => setProfile((p) => ({ ...p, websiteUrl: v }))} placeholder="https://example.com" dir="ltr" /><Field label="Portfolio / نمونه‌کار" value={profile.portfolioUrl} onChange={(v) => setProfile((p) => ({ ...p, portfolioUrl: v }))} placeholder="https://portfolio.example" dir="ltr" /></div><div className="mt-5 grid gap-3 sm:grid-cols-2">{SOCIALS.map((social) => <Field key={social.kind} label={social.label} value={socialMap.get(social.kind) ?? ""} onChange={(v) => setSocial(social.kind, v)} placeholder={social.placeholder} dir="ltr" />)}</div></section>

            <section className="rounded-[30px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-violet-700" /><h2 className="text-base font-black text-slate-950">وضعیت انتشار</h2></div><div className="mt-4 grid gap-3 sm:grid-cols-3"><VisibilityCard active={profile.visibility === "private"} icon={EyeOff} title="خصوصی" text="فقط خودت در تنظیمات می‌بینی." onClick={() => setProfile((p) => ({ ...p, visibility: "private" }))} /><VisibilityCard active={profile.visibility === "unlisted"} icon={Eye} title="فقط با لینک" text="با URL دیده می‌شود، اما noindex است." onClick={() => setProfile((p) => ({ ...p, visibility: "unlisted" }))} /><VisibilityCard active={profile.visibility === "public"} icon={Globe2} title="عمومی" text="صفحه عمومی و قابل ایندکس." onClick={() => setProfile((p) => ({ ...p, visibility: "public" }))} /></div></section>

            <div className="flex flex-col gap-3 sm:flex-row"><button type="button" onClick={() => void save()} disabled={saving || !dirty} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[18px] bg-gradient-to-l from-violet-700 to-purple-500 px-5 text-sm font-black text-white shadow-[0_16px_34px_rgba(109,40,217,.22)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{saving ? "در حال ذخیره…" : "ذخیره پروفایل عمومی"}</button><button type="button" onClick={() => setProfile(savedProfile)} disabled={!dirty || saving} className="min-h-12 flex-1 rounded-[18px] border border-violet-100 bg-white px-5 text-sm font-black text-slate-600 disabled:opacity-50">لغو تغییرات</button></div>
          </div>

          <IdentityImpactPreview
            displayName={effectiveDisplayName}
            avatar={effectiveAvatar}
          />
        </div>
      </div>
          {!embedded ? <div className="mx-auto mt-4 w-full max-w-[920px]"><MyTeamMembershipsPanel /></div> : null}
</div>
  );
}

function Field({ label, value, onChange, placeholder, dir = "rtl", maxLength = 500, icon }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; dir?: "rtl" | "ltr"; maxLength?: number; icon?: ReactNode }) {
  return <label className="block"><span className="mb-2 block text-xs font-black text-slate-600">{label}</span><span className="flex h-12 items-center gap-2 rounded-[18px] border border-violet-100 bg-white px-3 transition focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">{icon}<input dir={dir} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength} className={`h-full min-w-0 flex-1 bg-transparent text-sm font-bold text-slate-700 outline-none ${dir === "ltr" ? "text-left" : "text-right"}`} /></span></label>;
}

function VisibilityCard({ active, icon: Icon, title, text, onClick }: { active: boolean; icon: typeof Globe2; title: string; text: string; onClick: () => void }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`rounded-[22px] border p-4 text-right transition ${active ? "border-violet-400 bg-violet-50 ring-4 ring-violet-100" : "border-violet-100 bg-white hover:bg-violet-50/50"}`}><span className={`grid h-9 w-9 place-items-center rounded-xl ${active ? "bg-violet-700 text-white" : "bg-violet-50 text-violet-700"}`}><Icon className="h-4 w-4" /></span><strong className="mt-3 block text-sm font-black text-slate-900">{title}</strong><span className="mt-1 block text-[11px] font-bold leading-5 text-slate-500">{text}</span></button>;
}
