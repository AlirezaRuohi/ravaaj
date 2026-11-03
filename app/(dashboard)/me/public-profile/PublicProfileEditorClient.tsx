"use client";
import { FileDropPasteArea } from "@/components/media/FileDropPasteArea";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowRight, AtSign, Briefcase, Camera, Check, ChevronDown, Code2, ExternalLink, Eye, EyeOff, Globe2, Link2, Loader2, MapPin, PlayCircle, Plus, Save, Send, ShieldCheck, Trash2, Upload, UserRound, Video, X, type LucideIcon } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { SquareImageCropper } from "@/components/forms/SquareImageCropper";
import { RequiredFieldsTooltip } from "@/components/forms/RequiredFieldsTooltip";
import { uploadManagedMedia } from "@/lib/media/client-upload";
import { mediaUploadPolicyError } from "@/lib/media/upload-policy";
import { readyAvatars } from "@/lib/avatars";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { isPublicProfileUsernameReady } from "@/lib/auth/username-policy";
import { publicCreatorProfileIssues } from "@/lib/public-profiles/publication-policy";
import {
  PUBLIC_PROFILE_LIMITS,
  normalizePublicAvatarRef,
  PUBLIC_SOCIAL_LINK_KINDS,
  normalizePublicHttpUrl,
  normalizePublicSocialUrl,
  type PublicPortfolioLink,
  type PublicSocialLink,
  type PublicSocialLinkKind,
} from "@/lib/public-profiles/validation";
import { validatePublicProfileTextInput } from "@/lib/validation/profile-input-validation";
import MyTeamMembershipsPanel from "./MyTeamMembershipsPanel";

type Visibility = "private" | "unlisted" | "public";
type ProfileTab = "identity" | "links";
type Profile = {
  displayName: string;
  avatarRef: string | null;
  headline: string;
  bio: string;
  publicCity: string;
  websiteUrl: string;
  portfolioUrl: string;
  portfolioLinks: PublicPortfolioLink[];
  socialLinks: PublicSocialLink[];
  followAccountIdentity: boolean;
  visibility: Visibility;
};
type Payload = {
  ok: boolean;
  userId: string;
  username: string | null;
  publicUrl: string | null;
  profile: Profile;
  accountSuggestions: { displayName: string; avatarRef: string | null; bio: string; publicCity: string };
};
type ApiFailure = { ok?: boolean; code?: string; message?: string; error?: string; fieldErrors?: Record<string, string> };
const TAB_INFO: Array<{ id: ProfileTab; title: string }> = [
  { id: "identity", title: "هویت و معرفی" },
  { id: "links", title: "لینک‌ها و نمونه‌کار" },
];
const SOCIAL_NAMES: Record<PublicSocialLinkKind, string> = {
  instagram: "اینستاگرام", linkedin: "لینکدین", github: "گیت‌هاب", x: "ایکس",
  telegram: "تلگرام", youtube: "یوتیوب", aparat: "آپارات", other: "لینک دیگر",
};
const SOCIAL_ICONS: Record<PublicSocialLinkKind, LucideIcon> = {
  instagram: Camera, linkedin: Briefcase, github: Code2, x: AtSign,
  telegram: Send, youtube: Video, aparat: PlayCircle, other: Link2,
};

function SocialIcon({ kind }: { kind: PublicSocialLinkKind }) {
  const Icon = SOCIAL_ICONS[kind];
  return <Icon className="h-4 w-4" aria-hidden="true" />;
}
const EMPTY: Profile = {
  displayName: "", avatarRef: null, headline: "", bio: "", publicCity: "",
  websiteUrl: "", portfolioUrl: "", portfolioLinks: [], socialLinks: [],
  followAccountIdentity: false, visibility: "private",
};
const EMPTY_SUGGESTIONS = { displayName: "", avatarRef: null, bio: "", publicCity: "" };

function cn(...classes: Array<string | false | undefined | null>) {
  return classes.filter(Boolean).join(" ");
}
function isProfileTab(value: string | null): value is ProfileTab {
  return TAB_INFO.some((item) => item.id === value);
}
function errorText(data: ApiFailure, fallback: string) {
  return data.message || data.error || fallback;
}
function readDraft(key: string): Profile | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const result = JSON.parse(raw) as { profile?: Profile };
    if (!result.profile || !Array.isArray(result.profile.socialLinks) || !Array.isArray(result.profile.portfolioLinks)) return null;
    const updatedAt = (result as { updatedAt?: unknown }).updatedAt;
    if (typeof updatedAt !== "number" || Date.now() - updatedAt > 24 * 60 * 60 * 1000) return null;
    return result.profile;
  } catch { return null; }
}
function normalizeProfile(profile: Partial<Profile>): Profile {
  return {
    ...EMPTY, ...profile,
    portfolioLinks: Array.isArray(profile.portfolioLinks)
      ? profile.portfolioLinks
      : profile.portfolioUrl ? [{ id: "legacy", title: "", url: profile.portfolioUrl }] : [],
    socialLinks: Array.isArray(profile.socialLinks) ? profile.socialLinks : [],
  };
}

export default function PublicProfileEditorClient({ embedded = false }: { embedded?: boolean }) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile>(EMPTY);
  const [savedProfile, setSavedProfile] = useState<Profile>(EMPTY);
  const [suggestions, setSuggestions] = useState<Payload["accountSuggestions"]>(EMPTY_SUGGESTIONS);
  const [tab, setTab] = useState<ProfileTab>("identity");
  const [allowPrivateDraft, setAllowPrivateDraft] = useState(false);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [avatarCropFile, setAvatarCropFile] = useState<File | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState("");
  const avatarUploadInputRef = useRef<HTMLInputElement>(null);
  const [addingLink, setAddingLink] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [storageKey, setStorageKey] = useState("");
  const ownerIdRef = useRef<string | null>(null);
  const [accountHref, setAccountHref] = useState("/me?view=account&accountTab=profile");
  const tabRefs = useRef<Partial<Record<ProfileTab, HTMLButtonElement | null>>>({});
  const previewRef = useRef<HTMLDivElement>(null);
  const dirty = JSON.stringify(profile) !== JSON.stringify(savedProfile);
  const usernameReady = isPublicProfileUsernameReady(username);
  const gated = !usernameReady && !allowPrivateDraft;
  const effectiveDisplayName = profile.followAccountIdentity
    ? suggestions.displayName || "سازنده رواج"
    : profile.displayName.trim() || "سازنده رواج";
  const effectiveAvatar = profile.followAccountIdentity ? suggestions.avatarRef : profile.avatarRef;
  const socialMap = useMemo(() => new Map(profile.socialLinks.map((item) => [item.kind, item.url])), [profile.socialLinks]);
  const publicationTitle = savedProfile.visibility === "public" ? "پروفایل تو عمومی است"
    : savedProfile.visibility === "unlisted" ? "پروفایل تو فقط با لینک قابل مشاهده است" : "پروفایل تو هنوز منتشر نشده است";
  const publicationDescription = savedProfile.visibility === "public" ? "دیگران می‌توانند صفحه عمومی تو را ببینند."
    : savedProfile.visibility === "unlisted" ? "هر کسی که لینک مستقیم را داشته باشد می‌تواند این صفحه را ببیند؛ صفحه برای نمایش در نتایج جستجو تنظیم نشده است."
    : "این صفحه برای دیگران قابل مشاهده نیست.";

  const load = useCallback(async (key: string, preserveCurrent = false) => {
    const response = await fetch("/api/me/public-profile", { credentials: "include", cache: "no-store" });
    const data = await response.json().catch(() => ({})) as Partial<Payload> & ApiFailure;
    if (!response.ok || !data.profile || typeof data.userId !== "string") throw new Error(errorText(data, "دریافت اطلاعات پروفایل انجام نشد."));
    const incoming = normalizeProfile(data.profile);
    const scopedKey = "rawag-public-identity-draft:" + data.userId + ":" + key;
    const sameOwner = ownerIdRef.current === data.userId;
    ownerIdRef.current = data.userId;
    setStorageKey(scopedKey);
    setUsername(data.username ?? null);
    setPublicUrl(data.publicUrl ?? null);
    setSavedProfile(incoming);
    setProfile((current) => preserveCurrent && sameOwner ? current : (readDraft(scopedKey) ?? incoming));
    setSuggestions(data.accountSuggestions ?? EMPTY_SUGGESTIONS);
    setLoadError("");
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const key = params.get("workspace") || "default";
    const cancelInitial = scheduleEffectTask(() => {
      const requested = params.get("profileTab");
      if (isProfileTab(requested)) setTab(requested);
      const returnTo = window.location.pathname + window.location.search;
      const accountParams = new URLSearchParams({ view: "account", accountTab: "profile", returnTo });
      if (params.get("workspace")) accountParams.set("workspace", params.get("workspace")!);
      setAccountHref("/me?" + accountParams.toString());
    });
    const onPop = () => {
      const next = new URLSearchParams(window.location.search).get("profileTab");
      setTab(isProfileTab(next) ? next : "identity");
    };
    window.addEventListener("popstate", onPop);
    const cancel = scheduleEffectTask(async () => {
      try { await load(key); }
      catch (error) { setLoadError(error instanceof Error ? error.message : "دریافت اطلاعات انجام نشد."); }
      finally { setLoading(false); }
    });
    return () => { cancelInitial(); cancel(); window.removeEventListener("popstate", onPop); };
  }, [load]);

  useEffect(() => {
    if (loading || loadError || !storageKey) return;
    try {
      if (dirty) window.sessionStorage.setItem(storageKey, JSON.stringify({ profile, updatedAt: Date.now() }));
      else window.sessionStorage.removeItem(storageKey);
    } catch { /* Storage may be disabled; the mounted form still holds the draft. */ }
  }, [profile, dirty, loading, loadError, storageKey]);

  useEffect(() => {
    const refresh = () => {
      const key = new URLSearchParams(window.location.search).get("workspace") || "default";
      void load(key, true).catch(() => {});
    };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [load, storageKey]);

  function selectTab(next: ProfileTab) {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("profileTab", next);
    window.history.pushState(window.history.state, "", url.pathname + url.search + url.hash);
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, current: ProfileTab) {
    const index = TAB_INFO.findIndex((item) => item.id === current);
    let nextIndex: number;
    if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TAB_INFO.length - 1;
    else if (event.key === "ArrowLeft") nextIndex = (index + 1) % TAB_INFO.length;
    else if (event.key === "ArrowRight") nextIndex = (index - 1 + TAB_INFO.length) % TAB_INFO.length;
    else return;
    event.preventDefault();
    const next = TAB_INFO[nextIndex].id;
    selectTab(next);
    tabRefs.current[next]?.focus();
  }

  function setSocial(kind: PublicSocialLinkKind, url: string) {
    setProfile((current) => ({
      ...current,
      socialLinks: current.socialLinks.map((item) => item.kind === kind ? { ...item, url } : item),
    }));
    setFieldErrors((errors) => ({ ...errors, ["socialLinks." + kind]: "" }));
  }
  function addSocial(kind: PublicSocialLinkKind) {
    setProfile((p) => p.socialLinks.some((item) => item.kind === kind) ? p
      : { ...p, socialLinks: [...p.socialLinks, { kind, url: "" }] });
    setAddingLink(false);
  }
  function updateLinkedin(url: string) {
    setProfile((current) => ({
      ...current,
      socialLinks: url.trim()
        ? current.socialLinks.some((item) => item.kind === "linkedin")
          ? current.socialLinks.map((item) => item.kind === "linkedin" ? { ...item, url } : item)
          : [...current.socialLinks, { kind: "linkedin", url }]
        : current.socialLinks.filter((item) => item.kind !== "linkedin"),
    }));
    setFieldErrors((errors) => ({ ...errors, "socialLinks.linkedin": "" }));
  }
  function addPortfolio() {
    if (profile.portfolioLinks.length >= PUBLIC_PROFILE_LIMITS.portfolioLinks) return;
    const id = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID() : "new-" + Date.now().toString(36);
    setProfile((p) => ({ ...p, portfolioLinks: [...p.portfolioLinks, { id, title: "", url: "" }] }));
  }
  function updatePortfolio(id: string, key: "title" | "url", value: string) {
    setProfile((p) => ({
      ...p, portfolioLinks: p.portfolioLinks.map((link) => link.id === id ? { ...link, [key]: value } : link),
    }));
    setFieldErrors((errors) => ({ ...errors, ["portfolio." + id + ".title"]: "", ["portfolio." + id + ".url"]: "" }));
  }

  function choosePublicAvatar(file: File | undefined) {
    if (!file) return;
    const error = mediaUploadPolicyError({
      mimeType: file.type,
      bytes: file.size,
      kind: "image",
      usage: "public_avatar",
    });
    if (error) {
      setAvatarUploadError(error);
      showDashboardToast({ type: "error", title: "تصویر معتبر نیست", description: error });
      return;
    }
    setAvatarUploadError("");
    setAvatarCropFile(file);
  }

  async function uploadPublicAvatar(blob: Blob) {
    if (avatarUploading) return;
    const error = mediaUploadPolicyError({
      mimeType: blob.type,
      bytes: blob.size,
      kind: "image",
      usage: "public_avatar",
    });
    if (error) {
      setAvatarUploadError(error);
      showDashboardToast({ type: "error", title: "خروجی تصویر معتبر نیست", description: error });
      return;
    }
    setAvatarUploading(true);
    setAvatarUploadError("");
    try {
      const upload = new FormData();
      upload.append("file", new File([blob], "public-avatar.webp", { type: "image/webp" }));
      upload.append("kind", "image");
      upload.append("usage", "public_avatar");
      upload.append("entityType", "user");
      upload.append("entityId", "self");
      const response = await uploadManagedMedia(upload);
      const data = await response.json().catch(() => ({})) as { url?: string; message?: string };
      const avatar = normalizePublicAvatarRef(data.url);
      if (!response.ok || !avatar || !avatar.startsWith("https://")) {
        throw new Error(data.message || "بارگذاری تصویر کامل نشد.");
      }
      setProfile((current) => ({ ...current, avatarRef: avatar, followAccountIdentity: false }));
      setAvatarCropFile(null);
      setAvatarPickerOpen(false);
      showDashboardToast({ type: "success", title: "تصویر آماده است", description: "برای ثبت تصویر در هویت عمومی، ذخیره تغییرات را بزن." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "آپلود تصویر ناموفق بود.";
      setAvatarUploadError(message);
      showDashboardToast({ type: "error", title: "آپلود تصویر ناموفق بود", description: message });
    } finally {
      setAvatarUploading(false);
    }
  }

  function copyAccountSuggestions() {
    setProfile((p) => ({
      ...p, displayName: p.displayName || suggestions.displayName,
      avatarRef: p.avatarRef || suggestions.avatarRef,
      bio: p.bio || suggestions.bio, publicCity: p.publicCity || suggestions.publicCity,
      followAccountIdentity: false,
    }));
    showDashboardToast({ type: "info", title: "اطلاعات به پیش‌نویس اضافه شد", description: "تا زمانی که ذخیره نکنی عمومی نمی‌شود." });
  }

  function validateDraft(): boolean {
    const errors: Record<string, string> = {};
    const textIssues = validatePublicProfileTextInput({
      displayName: profile.displayName,
      headline: profile.headline,
      bio: profile.bio,
      publicCity: profile.publicCity,
    });
    for (const issue of textIssues) errors[issue.field] = issue.message;
    for (const link of profile.portfolioLinks) {
      if (!link.url.trim() || link.url.trim().length > PUBLIC_PROFILE_LIMITS.externalUrl || !normalizePublicHttpUrl(link.url))
        errors["portfolio." + link.id + ".url"] = "لینک عمومی معتبر وارد کن.";
      if (link.title.length > PUBLIC_PROFILE_LIMITS.portfolioTitle)
        errors["portfolio." + link.id + ".title"] = "عنوان نمونه‌کار بیش از حد طولانی است.";
    }
    for (const social of profile.socialLinks) {
      if (!social.url.trim() || social.url.trim().length > PUBLIC_PROFILE_LIMITS.externalUrl || !normalizePublicSocialUrl(social.kind, social.url))
        errors["socialLinks." + social.kind] = "آدرس باید معتبر و متعلق به همین شبکه باشد.";
    }
    if (profile.websiteUrl.trim() && !normalizePublicHttpUrl(profile.websiteUrl))
      errors.websiteUrl = "آدرس وب‌سایت معتبر نیست.";
    if (profile.visibility !== "private" && !usernameReady) errors.visibility = "برای انتشار ابتدا نام کاربری ثبت کن.";
    Object.assign(errors, publicCreatorProfileIssues({
      visibility: profile.visibility,
      followAccountIdentity: profile.followAccountIdentity,
      displayName: profile.displayName,
      accountName: suggestions.displayName,
      bio: profile.bio,
    }));
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      const first = Object.keys(errors)[0];
      if (first === "visibility") previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      else selectTab(first.startsWith("portfolio.") || first.startsWith("socialLinks.") || first === "websiteUrl" ? "links" : "identity");
      showDashboardToast({ type: "error", title: "برخی اطلاعات نیاز به اصلاح دارند", description: errors[first] });
      return false;
    }
    return true;
  }

  async function save() {
    if (saving || avatarUploading || !dirty || !validateDraft()) return;
    setSaving(true);
    setFormError("");
    try {
      const response = await fetch("/api/me/public-profile", {
        method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...profile, portfolioUrl: profile.portfolioLinks[0]?.url || "", portfolioLinks: profile.portfolioLinks }),
      });
      const data = await response.json().catch(() => ({})) as ApiFailure & { profile?: Profile; publicUrl?: string | null };
      if (!response.ok || !data.ok || !data.profile) {
        if (data.code === "USERNAME_REQUIRED") {
          setUsername(null);
          setAllowPrivateDraft(false);
          showDashboardToast({ type: "error", title: "نام کاربری لازم است", description: errorText(data, "برای انتشار نام کاربری ثبت کن."), actionLabel: "ثبت نام کاربری", actionHref: accountHref });
          return;
        }
        if (data.fieldErrors) {
          const errors: Record<string, string> = {};
          for (const [key, text] of Object.entries(data.fieldErrors)) {
            const match = /^portfolioLinks\.(\d+)\.(title|url)$/.exec(key);
            if (match) {
              const item = profile.portfolioLinks[Number(match[1])];
              if (item) errors["portfolio." + item.id + "." + match[2]] = text;
            } else errors[key] = text;
          }
          setFieldErrors(errors);
          const first = Object.keys(errors)[0];
          if (first?.startsWith("portfolio.") || first?.startsWith("socialLinks.") || first === "websiteUrl") selectTab("links");
          else if (first === "visibility") previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          else if (first) selectTab("identity");
        }
        if (data.code === "DISPLAY_NAME_REQUIRED") {
          setFieldErrors((current) => ({ ...current, displayName: data.message || "نام نمایشی عمومی را وارد کن." }));
          selectTab("identity");
        }
        const message = errorText(data, "ذخیره پروفایل انجام نشد.");
        setFormError(message);
        showDashboardToast({ type: "error", title: "پروفایل ذخیره نشد", description: message });
        return;
      }
      const next = normalizeProfile(data.profile);
      setProfile(next);
      setSavedProfile(next);
      setPublicUrl(data.publicUrl ?? null);
      window.sessionStorage.removeItem(storageKey);
      showDashboardToast({ type: "success", title: "تغییرات ذخیره شد", description: errorText(data, "وضعیت انتشار پروفایل به‌روز شد.") });
    } catch (error) {
      const message = error instanceof Error ? error.message : "ارتباط با سرور برقرار نشد.";
      setFormError(message);
      showDashboardToast({ type: "error", title: "ذخیره انجام نشد", description: message });
    } finally {
      setSaving(false);
    }
  }

  const saveMissingFields = dirty ? Array.from(new Set([
    ...Object.keys(publicCreatorProfileIssues({
      visibility: profile.visibility,
      followAccountIdentity: profile.followAccountIdentity,
      displayName: profile.displayName,
      accountName: suggestions.displayName,
      bio: profile.bio,
    })).map((field) => field === "displayName" ? "نام نمایشی عمومی" : field === "bio" ? "بخش درباره من" : field),
    ...profile.portfolioLinks.flatMap((link, index) => [
      !link.url.trim() || link.url.trim().length > PUBLIC_PROFILE_LIMITS.externalUrl || !normalizePublicHttpUrl(link.url)
        ? `لینک نمونه‌کار ${(index + 1).toLocaleString("fa-IR")}`
        : "",
      link.title.length > PUBLIC_PROFILE_LIMITS.portfolioTitle
        ? `عنوان نمونه‌کار ${(index + 1).toLocaleString("fa-IR")}`
        : "",
    ]),
    ...profile.socialLinks
      .filter((social) => !social.url.trim() || social.url.trim().length > PUBLIC_PROFILE_LIMITS.externalUrl || !normalizePublicSocialUrl(social.kind, social.url))
      .map((social) => `لینک ${SOCIAL_NAMES[social.kind]}`),
    profile.websiteUrl.trim() && !normalizePublicHttpUrl(profile.websiteUrl) ? "لینک وب‌سایت" : "",
    profile.visibility !== "private" && !usernameReady ? "نام کاربری برای انتشار" : "",
  ].filter(Boolean))) : [];

  if (loading) return (
    <div dir="rtl" className="dashboard-card flex min-h-48 items-center justify-center gap-2 p-8 text-sm font-black text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin text-violet-700" />در حال دریافت اطلاعات…
    </div>
  );
  if (loadError) return (
    <section dir="rtl" className="dashboard-card mx-auto max-w-2xl p-6 text-center">
      <h2 className="text-lg font-black text-slate-950">اطلاعات پروفایل دریافت نشد</h2>
      <p className="mt-2 text-sm font-bold leading-7 text-slate-600">{loadError}</p>
      <button type="button" className="mt-5 min-h-11 cursor-pointer rounded-2xl bg-violet-700 px-6 text-sm font-black text-white" onClick={() => { setLoading(true); const workspaceKey = new URLSearchParams(window.location.search).get("workspace") || "default"; void load(workspaceKey).catch((error) => setLoadError(error instanceof Error ? error.message : "خطا در دریافت اطلاعات")).finally(() => setLoading(false)); }}>تلاش دوباره</button>
    </section>
  );

  return (
    <div dir="rtl" className="w-full min-w-0 space-y-5">
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-xl font-black text-slate-950">هویت عمومی من</h2><p className="mt-1 text-xs font-bold text-slate-500">فقط اطلاعاتی که انتخاب می‌کنی نمایش داده می‌شوند.</p></div>
          {publicUrl ? <Link href={publicUrl} target="_blank" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 no-underline"><ExternalLink className="h-4 w-4" />مشاهده صفحه</Link> : null}
        </div>
      ) : (
        <DashboardPageHeader
          eyebrow="هویت عمومی"
          title="هویت عمومی من"
          subtitle="نام، معرفی و لینک‌های عمومی خودت را جدا از اطلاعات خصوصی حساب مدیریت کن."
          icon={UserRound}
          actions={<>
            <Link href={accountHref} aria-label="بازگشت به حساب من" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 no-underline"><ArrowRight className="h-4 w-4" />حساب من</Link>
            {publicUrl ? <Link href={publicUrl} target="_blank" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 no-underline"><ExternalLink className="h-4 w-4" />صفحه عمومی</Link> : null}
          </>}
        />
      )}

      {!gated ? (
        <section aria-label="وضعیت نمایش پروفایل" className="flex flex-col gap-3 rounded-[22px] border border-violet-100 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
              {savedProfile.visibility === "private" ? <EyeOff className="h-5 w-5" /> : savedProfile.visibility === "unlisted" ? <Link2 className="h-5 w-5" /> : <Globe2 className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-900">{publicationTitle}</p>
              <p className="mt-1 text-xs font-semibold leading-6 text-slate-500">{publicationDescription}</p>
              {dirty ? <p role="status" className="mt-2 text-xs font-bold text-amber-700">تغییرات جدید هنوز ذخیره نشده‌اند.</p> : null}
            </div>
          </div>
          <button type="button" onClick={() => window.requestAnimationFrame(() => previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }))} className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white px-3 text-[11px] font-black text-violet-700 xl:hidden">
            <Eye className="h-4 w-4" />مشاهده پیش‌نمایش
          </button>
        </section>
      ) : null}

      {!usernameReady && allowPrivateDraft ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-amber-200 bg-amber-50 p-4 text-xs font-bold leading-6 text-amber-900">
                  <span>تا ثبت نام کاربری، فقط ذخیره خصوصی ممکن است. بخش انتشار غیرفعال است.</span>
                  <Link href={accountHref} className="font-black text-violet-700 underline">ثبت نام کاربری</Link>
                </div>
      ) : null}

      <div className={cn("relative isolate min-w-0", gated && "min-h-[34rem] overflow-hidden rounded-[28px]")}>
        <div inert={gated || saving} aria-hidden={gated} className={cn("space-y-5", gated && "pointer-events-none h-[34rem] select-none overflow-hidden blur-[3px] opacity-40", saving && "opacity-75")}>
        <nav role="tablist" aria-label="بخش‌های هویت عمومی" className="grid grid-cols-2 gap-2 rounded-[24px] border border-violet-100 bg-white p-2">
          {TAB_INFO.map((item) => (
            <button
              key={item.id}
              ref={(element) => { tabRefs.current[item.id] = element; }}
              id={"public-profile-tab-" + item.id}
              role="tab"
              type="button"
              tabIndex={tab === item.id ? 0 : -1}
              aria-selected={tab === item.id}
              aria-controls={"public-profile-panel-" + item.id}
              onClick={() => selectTab(item.id)}
              onKeyDown={(event) => onTabKeyDown(event, item.id)}
              className={cn(
                "min-h-12 cursor-pointer rounded-[18px] px-3 text-xs font-black transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-violet-600 motion-reduce:transition-none",
                tab === item.id ? "bg-violet-700 text-white shadow-[0_10px_24px_rgba(109,40,217,0.16)]" : "text-slate-600 hover:bg-violet-50",
              )}
            >{item.title}</button>
          ))}
        </nav>

        <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
          <div className="min-w-0 space-y-5">
            <div id={"public-profile-panel-" + tab} role="tabpanel" aria-labelledby={"public-profile-tab-" + tab} tabIndex={0} className="dashboard-card min-w-0 space-y-5 p-4 outline-none sm:p-6">
              {tab === "identity" ? (
                <>
                  <div><h2 className="text-base font-black text-slate-950">هویت و معرفی</h2><p className="mt-1 text-xs font-bold leading-6 text-slate-500">فیلدهای ستاره‌دار برای انتشار عمومی یا فقط با لینک ضروری‌اند؛ پیش‌نویس خصوصی بدون تکمیل آن‌ها هم قابل ذخیره است.</p></div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Choice active={profile.followAccountIdentity} title="دنبال‌کردن نام و تصویر حساب" text="نام و آواتار مؤثر با حساب هماهنگ می‌شود." onClick={() => setProfile((p) => ({ ...p, followAccountIdentity: true }))} />
                    <Choice active={!profile.followAccountIdentity} title="تنظیم مستقل" text="نام و تصویر دلخواه مخصوص صفحه عمومی." onClick={() => setProfile((p) => ({ ...p, followAccountIdentity: false }))} />
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-[22px] border border-violet-100 bg-violet-50/40 p-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar avatar={effectiveAvatar} name={effectiveDisplayName} className="h-14 w-14 shrink-0 rounded-2xl" />
                      <div className="min-w-0"><p className="truncate text-sm font-black text-slate-900">{effectiveDisplayName}</p><p className="text-[11px] font-bold text-slate-500">تصویر مؤثر صفحه عمومی</p></div>
                    </div>
                    <button type="button" disabled={profile.followAccountIdentity} onClick={() => setAvatarPickerOpen((open) => !open)} aria-expanded={avatarPickerOpen} className="min-h-11 shrink-0 cursor-pointer rounded-xl border border-violet-200 bg-white px-3 text-xs font-black text-violet-700 disabled:cursor-not-allowed disabled:opacity-50">تغییر تصویر</button>
                  </div>
                  {avatarPickerOpen && !profile.followAccountIdentity ? (
                    <div className="min-w-0 space-y-4 rounded-2xl border border-violet-100 bg-white p-3 sm:p-4">
                      {avatarCropFile ? (
                        <SquareImageCropper
                          file={avatarCropFile}
                          busy={avatarUploading}
                          viewport={220}
                          output={512}
                          outputMimeType="image/webp"
                          title="تنظیم تصویر هویت عمومی"
                          hint="قاب تصویر را جابه‌جا کن؛ خروجی WebP مربعی و مناسب نمایش عمومی ذخیره می‌شود."
                          confirmLabel="برش و آپلود تصویر"
                          onCancel={() => setAvatarCropFile(null)}
                          onConfirm={(blob) => { void uploadPublicAvatar(blob); }}
                        />
                      ) : (
                        <>
                          <div className="flex flex-wrap gap-2">
                            {readyAvatars.map((avatar) => (
                              <button key={avatar.id} type="button" aria-label={"انتخاب آواتار " + avatar.label} aria-pressed={profile.avatarRef === avatar.id} onClick={() => setProfile((p) => ({ ...p, avatarRef: avatar.id }))} className={cn("min-h-12 min-w-12 cursor-pointer rounded-2xl border p-1.5 transition hover:border-violet-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100", profile.avatarRef === avatar.id ? "border-violet-500 ring-2 ring-violet-200" : "border-violet-100")}>
                                <UserAvatar avatar={avatar.id} name={profile.displayName} className="h-10 w-10 rounded-xl" />
                              </button>
                            ))}
                            {suggestions.avatarRef && !readyAvatars.some((a) => a.id === suggestions.avatarRef) ? (
                              <button type="button" aria-label="استفاده از تصویر حساب" onClick={() => setProfile((p) => ({ ...p, avatarRef: suggestions.avatarRef }))} className="rounded-xl border border-violet-200 p-1.5 transition hover:border-violet-300"><UserAvatar avatar={suggestions.avatarRef} name={profile.displayName} className="h-10 w-10 rounded-xl" /></button>
                            ) : null}
                          </div>
                          <FileDropPasteArea ariaLabel="تصویر هویت عمومی" disabled={avatarUploading} onFiles={(files) => choosePublicAvatar(files[0])} className="rounded-2xl border border-dashed border-violet-200 bg-violet-50/50 p-4">
                            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                              <div className="min-w-0">
                                <p className="text-xs font-black text-slate-900">آیکون یا تصویر اختصاصی</p>
                                <p className="mt-1 text-[11px] font-bold leading-6 text-slate-500">فقط PNG یا WebP · حداکثر ۲ مگابایت · پیشنهاد: تصویر مربعی ۵۱۲×۵۱۲</p>
                              </div>
                              <button type="button" disabled={avatarUploading} onClick={() => avatarUploadInputRef.current?.click()} className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white shadow-sm transition hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
                                {avatarUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                                انتخاب تصویر
                              </button>
                            </div>
                          </FileDropPasteArea>
                        </>
                      )}
                      <input ref={avatarUploadInputRef} type="file" accept="image/png,image/webp" className="hidden" aria-label="انتخاب تصویر اختصاصی هویت عمومی" disabled={avatarUploading} onChange={(event) => { choosePublicAvatar(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
                      {avatarUploadError ? <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{avatarUploadError}</p> : null}
                      <p className="text-[10px] font-bold text-slate-500">انتخاب تصویر، آواتار حساب شخصی را تغییر نمی‌دهد و تا ذخیره هویت عمومی منتشر نمی‌شود.</p>
                    </div>
                  ) : null}
                  <Field id="public-display-name" label="نام نمایشی عمومی" required value={profile.followAccountIdentity ? effectiveDisplayName : profile.displayName} disabled={profile.followAccountIdentity} onChange={(value) => setProfile((p) => ({ ...p, displayName: value }))} maxLength={100} error={fieldErrors.displayName} placeholder="مثلاً مینا حیدری" />
                  <Field id="public-headline" label="عنوان کوتاه" value={profile.headline} onChange={(value) => setProfile((p) => ({ ...p, headline: value }))} maxLength={140} placeholder="طراح محصول و هم‌بنیان‌گذار" />
                  <label className="block">
                    <span className="mb-2 block text-xs font-black text-slate-600">درباره من <span aria-hidden="true" className="text-rose-600">*</span></span>
                    <textarea value={profile.bio} onChange={(event) => setProfile((p) => ({ ...p, bio: event.target.value }))} rows={5} maxLength={1200} placeholder="معرفی عمومی کوتاه..." aria-invalid={Boolean(fieldErrors.bio)} aria-describedby={fieldErrors.bio ? "public-bio-error" : undefined} className={cn("h-44 w-full min-w-0 resize-none overflow-y-auto rounded-[20px] border bg-white p-4 text-sm font-semibold leading-8 text-slate-700 outline-none focus:ring-2", fieldErrors.bio ? "border-rose-400 focus:ring-rose-100" : "border-violet-100 focus:border-violet-300 focus:ring-violet-100")} />
                    {fieldErrors.bio ? <span id="public-bio-error" className="mt-1 block text-[11px] font-bold leading-5 text-rose-700">{fieldErrors.bio}</span> : null}
                  </label>
                  <details className="group overflow-hidden rounded-2xl border border-violet-100 bg-slate-50/40">
                    <summary className="flex min-h-16 w-full cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-xs font-black text-slate-700 transition-colors hover:bg-violet-50/70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-violet-200 [&::-webkit-details-marker]:hidden">گزینه‌های تکمیلی <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" /></summary>
                    <div className="space-y-3 border-t border-violet-100 px-5 pb-5 pt-4">
                      <Field id="public-city" label="موقعیت عمومی" value={profile.publicCity} onChange={(value) => setProfile((p) => ({ ...p, publicCity: value }))} maxLength={100} placeholder="تهران" icon={<MapPin className="h-4 w-4" />} />
                      <div dir="ltr" className="break-all rounded-xl bg-white p-3 text-left text-xs font-black text-violet-700">{usernameReady ? "rawag.ir/people/" + username : "پس از ثبت نام کاربری، نشانی ساخته می‌شود"}</div>
                      <button type="button" onClick={copyAccountSuggestions} className="min-h-11 cursor-pointer rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-700">کپی از اطلاعات حساب</button>
                    </div>
                  </details>
                </>
              ) : null}

              {tab === "links" ? (
                <>
                  <div><h2 className="text-base font-black text-slate-950">نمونه‌کارها</h2><p className="mt-1 text-xs font-bold leading-6 text-slate-500">تا {PUBLIC_PROFILE_LIMITS.portfolioLinks.toLocaleString("fa-IR")} لینک با عنوان اختیاری اضافه کن.</p></div>
                  {profile.portfolioLinks.length === 0 ? <p className="rounded-2xl bg-slate-50 p-4 text-xs font-bold text-slate-500">هنوز نمونه‌کاری اضافه نکرده‌ای.</p> : null}
                  {profile.portfolioLinks.map((item, index) => (
                    <div key={item.id} className="rounded-[20px] border border-violet-100 bg-white p-3">
                      <div className="flex items-center justify-between gap-2"><strong className="text-xs font-black text-slate-700">نمونه‌کار {(index + 1).toLocaleString("fa-IR")}</strong><button type="button" onClick={() => setProfile((p) => ({ ...p, portfolioLinks: p.portfolioLinks.filter((link) => link.id !== item.id) }))} className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-xl px-3 text-xs font-black text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" />حذف</button></div>
                      <div className="mt-2 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
                        <Field id={"portfolio-title-" + item.id} label="عنوان (اختیاری)" value={item.title} onChange={(value) => updatePortfolio(item.id, "title", value)} maxLength={80} error={fieldErrors["portfolio." + item.id + ".title"]} placeholder="طراحی وب‌سایت" />
                        <Field id={"portfolio-url-" + item.id} label="نشانی نمونه‌کار" value={item.url} onChange={(value) => updatePortfolio(item.id, "url", value)} dir="ltr" placeholder="https://example.com" maxLength={500} error={fieldErrors["portfolio." + item.id + ".url"]} />
                      </div>
                    </div>
                  ))}
                  <button type="button" disabled={profile.portfolioLinks.length >= PUBLIC_PROFILE_LIMITS.portfolioLinks} onClick={addPortfolio} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 text-xs font-black text-violet-700 hover:bg-violet-100 disabled:opacity-40"><Plus className="h-4 w-4" />افزودن نمونه‌کار</button>
                  <div className="border-t border-violet-100 pt-5"><h2 className="text-base font-black text-slate-950">لینک‌های ارتباطی</h2><p className="mt-1 text-xs font-bold leading-6 text-slate-500">فقط شبکه‌هایی که خودت اضافه می‌کنی در صفحه نمایش داده می‌شوند.</p></div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="public-creator-website" label="وب‌سایت یا سامانه سازنده" icon={<Globe2 className="h-4 w-4" />} value={profile.websiteUrl} onChange={(value) => setProfile((p) => ({ ...p, websiteUrl: value }))} dir="ltr" maxLength={500} placeholder="https://example.com" error={fieldErrors.websiteUrl} />
                    <Field id="public-creator-linkedin" label="لینکدین سازنده" icon={<SocialIcon kind="linkedin" />} value={socialMap.get("linkedin") ?? ""} onChange={updateLinkedin} dir="ltr" maxLength={500} placeholder="https://www.linkedin.com/in/username" error={fieldErrors["socialLinks.linkedin"]} />
                  </div>
                  <p className="text-xs font-semibold leading-6 text-slate-500">لینک‌های سازنده پس از ذخیره در صفحه عمومی سازنده نمایش داده می‌شوند. این تنظیمات از اطلاعات خصوصی حساب جدا هستند.</p>
                  {profile.socialLinks.filter((social) => social.kind !== "linkedin").map((social) => (
                    <div key={social.kind} className="flex items-end gap-2">
                      <div className="min-w-0 flex-1"><Field id={"social-" + social.kind} label={SOCIAL_NAMES[social.kind]} icon={<SocialIcon kind={social.kind} />} value={socialMap.get(social.kind) ?? ""} onChange={(value) => setSocial(social.kind, value)} dir="ltr" maxLength={500} placeholder="https://" error={fieldErrors["socialLinks." + social.kind]} /></div>
                      <button type="button" aria-label={"حذف لینک " + SOCIAL_NAMES[social.kind]} onClick={() => setProfile((p) => ({ ...p, socialLinks: p.socialLinks.filter((item) => item.kind !== social.kind) }))} className="grid h-12 w-11 cursor-pointer place-items-center rounded-xl bg-rose-50 text-rose-600"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  ))}
                  {addingLink ? (
                    <div className="grid gap-2 rounded-[20px] border border-violet-200 bg-violet-50 p-3 sm:grid-cols-3">
                      {PUBLIC_SOCIAL_LINK_KINDS.filter((kind) => kind !== "linkedin" && !profile.socialLinks.some((item) => item.kind === kind)).map((kind) => <button type="button" key={kind} onClick={() => addSocial(kind)} className="min-h-11 cursor-pointer rounded-xl bg-white px-3 text-xs font-black text-violet-700">{SOCIAL_NAMES[kind]}</button>)}
                      <button type="button" onClick={() => setAddingLink(false)} className="min-h-11 cursor-pointer rounded-xl border border-violet-200 bg-white px-3 text-xs font-black text-slate-600"><X className="ml-1 inline h-4 w-4" />بستن</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setAddingLink(true)} aria-expanded={addingLink} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 text-xs font-black text-violet-700 hover:bg-violet-100"><Plus className="h-4 w-4" />افزودن لینک</button>
                  )}
                </>
              ) : null}


            </div>

            <div className="sticky bottom-[calc(4.8rem+env(safe-area-inset-bottom))] z-20 rounded-[22px] border border-violet-100 bg-white/95 p-3 shadow-[0_8px_35px_rgba(76,29,149,0.10)] backdrop-blur-xl lg:bottom-3">
              {formError ? <p className="mb-2 rounded-xl bg-rose-50 p-2 text-xs font-bold leading-6 text-rose-700">{formError}</p> : null}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <span className="text-[11px] font-bold text-slate-500 sm:flex-1">{dirty ? "تغییرات آماده ذخیره هستند." : "تغییری برای ذخیره وجود ندارد."}</span>
                <RequiredFieldsTooltip missingFields={saveMissingFields} disabled={saving || !dirty} className="w-full sm:w-auto">
                  <button type="button" disabled={saving || !dirty} onClick={() => void save()} className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-purple-500 px-5 text-sm font-black text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{saving ? "در حال ذخیره…" : "ذخیره تغییرات"}</button>
                </RequiredFieldsTooltip>
                <button type="button" disabled={saving || !dirty} onClick={() => { setProfile(savedProfile); setFieldErrors({}); setFormError(""); }} className="min-h-12 cursor-pointer rounded-2xl border border-violet-100 bg-white px-4 text-xs font-black text-slate-600 disabled:cursor-not-allowed disabled:opacity-40">لغو تغییرات</button>
              </div>
            </div>
          </div>

          <div ref={previewRef} className="min-w-0 space-y-4 xl:sticky xl:top-5">
            <section className="dashboard-card min-w-0 space-y-4 p-5">
              <div className="flex items-center justify-between gap-2"><strong className="text-sm font-black text-violet-700">پیش‌نمایش صفحه شخصی</strong>{dirty ? <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-black text-amber-700">ذخیره‌نشده</span> : <Check className="h-4 w-4 text-emerald-600" />}</div>
              <div className="flex min-w-0 items-center gap-3"><UserAvatar avatar={effectiveAvatar} name={effectiveDisplayName} className="h-16 w-16 shrink-0 rounded-[20px]" /><div className="min-w-0"><p className="break-words text-base font-black text-slate-950">{effectiveDisplayName}</p>{profile.headline ? <p className="mt-1 break-words text-xs font-bold leading-6 text-slate-600">{profile.headline}</p> : null}</div></div>
              {profile.bio ? <p className="line-clamp-5 whitespace-pre-line break-words border-t border-violet-50 pt-3 text-xs font-semibold leading-7 text-slate-600">{profile.bio}</p> : null}
              {profile.portfolioLinks.length || profile.websiteUrl || profile.socialLinks.length ? (
                <div className="flex flex-wrap gap-2 border-t border-violet-50 pt-3">
                  {profile.portfolioLinks.filter((item) => item.url.trim()).map((item, index) => <span key={item.id} className="min-w-0 max-w-full truncate rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700">{item.title || "نمونه‌کار " + (index + 1).toLocaleString("fa-IR")}</span>)}
                  {profile.websiteUrl ? <span className="rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700">وب‌سایت</span> : null}
                  {profile.socialLinks.filter((item) => item.url.trim()).map((item) => <span key={item.kind} className="rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700">{SOCIAL_NAMES[item.kind]}</span>)}
                </div>
              ) : null}
              <p className="text-[11px] font-bold leading-6 text-slate-400">این فقط پیش‌نمایش اطلاعات فرم است و نشان‌دهنده انتشار آن نیست.</p>
            </section>

            <section aria-label="انتشار و حریم خصوصی پروفایل" className="dashboard-card min-w-0 space-y-4 p-4 sm:p-5">
              <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-violet-700" /><h2 className="text-sm font-black text-slate-950">انتشار و حریم خصوصی</h2></div>
              <div className="rounded-2xl border border-violet-100 bg-violet-50/60 p-3">
                <p className="text-[11px] font-bold text-violet-700">وضعیت فعلی صفحه (ذخیره‌شده)</p>
                <p className="mt-1 text-sm font-black text-slate-900">{publicationTitle}</p>
                <p className="mt-1 text-xs font-semibold leading-6 text-slate-600">{publicationDescription}</p>
              </div>
              <div>
                <p className="mb-2 text-xs font-black text-slate-700">چه کسانی بتوانند صفحه تو را ببینند؟</p>
                <div className="grid gap-2">
                  <VisibilityCard active={profile.visibility === "private"} icon={EyeOff} title="خصوصی" text="فقط خودت در پنل می‌بینی؛ دیگران به صفحه دسترسی ندارند." onClick={() => setProfile((p) => ({ ...p, visibility: "private" }))} />
                  <VisibilityCard active={profile.visibility === "unlisted"} icon={Eye} title="فقط با لینک" text="هر کسی که لینک مستقیم را داشته باشد می‌بیند؛ برای ایندکس در موتورهای جست‌وجو تنظیم نشده است." disabled={!usernameReady} onClick={() => setProfile((p) => ({ ...p, visibility: "unlisted" }))} />
                  <VisibilityCard active={profile.visibility === "public"} icon={Globe2} title="عمومی" text="همه می‌توانند صفحه را ببینند و امکان نمایش آن در نتایج جست‌وجو وجود دارد." disabled={!usernameReady} onClick={() => setProfile((p) => ({ ...p, visibility: "public" }))} />
                </div>
              </div>
              {dirty ? (
                <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-black leading-6 text-amber-800">حالت انتخاب‌شده هنوز اعمال نشده است. برای تغییر وضعیت واقعی، «ذخیره تغییرات» را بزن.</p>
              ) : (
                <p role="status" className="text-xs font-bold leading-6 text-emerald-700">این تنظیمات ذخیره شده‌اند.</p>
              )}
              {!usernameReady ? <Link href={accountHref} className="block text-xs font-black text-violet-700 underline">برای انتشار عمومی یا فقط با لینک، ابتدا نام کاربری ثبت کن.</Link> : null}
              {fieldErrors.visibility ? <p role="alert" className="text-xs font-black text-rose-700">{fieldErrors.visibility}</p> : null}
              <button type="button" disabled={saving || !dirty || avatarUploading} onClick={() => void save()} className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-40">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {saving ? "در حال ذخیره…" : "ذخیره تغییرات"}
              </button>
            </section>
          </div>
        </div>

      </div>
        {gated ? (
          <section role="region" aria-label="ثبت نام کاربری برای انتشار" className="absolute inset-0 z-20 flex items-center justify-center p-3 sm:p-6">
            <div className="mx-auto w-full max-w-2xl rounded-[28px] border border-amber-200 bg-white px-5 py-7 text-center shadow-[0_20px_55px_rgba(120,53,15,0.08)] sm:p-8">
                      <span className="mx-auto grid h-14 w-14 place-items-center rounded-[20px] bg-amber-50 text-amber-700"><ShieldCheck className="h-7 w-7" /></span>
                      <h2 className="mt-4 text-lg font-black text-slate-950">برای شروع انتشار، نام کاربری لازم است</h2>
                      <p className="mx-auto mt-2 max-w-md text-sm font-bold leading-8 text-slate-600">برای ساخت آدرس عمومی پروفایلت، ابتدا یک نام کاربری ثبت کن. نام کاربری بخشی از نشانی rawag.ir/people/username است؛ نام نمایشی پروفایل را جدا انتخاب می‌کنی.</p>
                      <div className="mt-5 flex flex-col items-stretch justify-center gap-2 sm:flex-row">
                        <Link href={accountHref} className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-violet-700 px-5 text-sm font-black text-white no-underline hover:bg-violet-800">ثبت نام کاربری</Link>
                        <button type="button" className="min-h-12 cursor-pointer rounded-2xl border border-violet-200 bg-violet-50 px-5 text-sm font-black text-violet-700 hover:bg-violet-100" onClick={() => { setAllowPrivateDraft(true); setProfile((p) => ({ ...p, visibility: "private" })); }}>ادامه به‌صورت پیش‌نویس خصوصی</button>
                      </div>
                    </div>
          </section>
        ) : null}
      </div>

      {!embedded ? <div className="mx-auto w-full max-w-[920px]"><MyTeamMembershipsPanel /></div> : null}
    </div>
  );
}

function Field({ id, label, value, onChange, placeholder, dir = "rtl", maxLength = 500, icon, disabled = false, error, required = false }: {
  id: string; label: string; value: string; onChange: (value: string) => void; placeholder?: string;
  dir?: "rtl" | "ltr"; maxLength?: number; icon?: ReactNode; disabled?: boolean; error?: string; required?: boolean;
}) {
  return <label htmlFor={id} className="block min-w-0">
    <span className="mb-2 block text-xs font-black text-slate-600">{label}{required ? <> <span aria-hidden="true" className="text-rose-600">*</span></> : null}</span>
    <span className={cn("flex h-12 min-w-0 items-center gap-2 rounded-[18px] border bg-white px-3 transition focus-within:ring-2", error ? "border-rose-400 focus-within:ring-rose-100" : "border-violet-100 focus-within:ring-violet-100", disabled && "bg-slate-50 opacity-70")}>
      {icon}
      <input id={id} dir={dir} disabled={disabled} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} maxLength={maxLength} aria-invalid={Boolean(error)} aria-describedby={error ? id + "-error" : undefined} className={cn("h-full min-w-0 flex-1 bg-transparent text-sm font-bold text-slate-700 outline-none disabled:cursor-not-allowed", dir === "ltr" ? "text-left" : "text-right")} />
    </span>
    {error ? <span id={id + "-error"} className="mt-1 block text-[11px] font-bold leading-5 text-rose-700">{error}</span> : null}
  </label>;
}
function Choice({ active, title, text, onClick }: { active: boolean; title: string; text: string; onClick: () => void }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={cn("min-h-20 cursor-pointer rounded-[20px] border p-3 text-right transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-violet-600", active ? "border-violet-300 bg-violet-50 text-violet-900" : "border-violet-100 bg-white hover:bg-violet-50/40")}>
    <strong className="block text-xs font-black">{title}</strong><span className="mt-1 block text-[11px] font-semibold leading-6 text-slate-500">{text}</span>
  </button>;
}
function VisibilityCard({ active, icon: Icon, title, text, onClick, disabled = false }: { active: boolean; icon: typeof Globe2; title: string; text: string; onClick: () => void; disabled?: boolean }) {
  return <button type="button" aria-pressed={active} disabled={disabled} onClick={onClick} className={cn("min-h-32 cursor-pointer rounded-[20px] border p-3 text-right transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-violet-600 disabled:cursor-not-allowed disabled:opacity-40", active ? "border-violet-400 bg-violet-50 ring-2 ring-violet-100" : "border-violet-100 bg-white hover:bg-violet-50/50")}>
    <span className={cn("grid h-9 w-9 place-items-center rounded-xl", active ? "bg-violet-700 text-white" : "bg-violet-50 text-violet-700")}><Icon className="h-4 w-4" /></span>
    <strong className="mt-2 block text-xs font-black text-slate-900">{title}</strong>
    <span className="mt-1 block text-[11px] font-semibold leading-5 text-slate-500">{text}</span>
  </button>;
}
