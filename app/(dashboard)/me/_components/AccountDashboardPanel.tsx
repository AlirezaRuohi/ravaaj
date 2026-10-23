"use client";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import Link from "next/link";
import { uploadManagedMedia } from "@/lib/media/client-upload";
import { createPortal } from "react-dom";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Activity,
  ArrowLeft,
  AtSign,
  Box,
  CalendarRange,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe2,
  ExternalLink,
  Heart,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  MonitorSmartphone,
  Pencil,
  Send,
  Settings,
  ShieldCheck,
  UploadCloud,
  User,
  X,
  type LucideIcon,
} from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { avatarById, normalizeReadyAvatarId, readyAvatars } from "@/lib/avatars";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";
import { isPublicProfileUsernameReady } from "@/lib/auth/username-policy";
import { normalizePublicHttpUrl, normalizePublicSocialUrl } from "@/lib/public-profiles/validation";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import {
  MEDIA_UPLOAD_RULES,
  UploadRulesDialog,
  validateUploadFile,
  type UploadRule,
} from "@/components/media/UploadRulesDialog";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { ModalPortal } from "@/components/dashboard/ModalPortal";
import { useHasMounted } from "@/lib/hooks/useHasMounted";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { toEnglishDigits } from "@/lib/auth/phone";
import { IRAN_PROVINCES, citiesForProvince, formatIranLocation, parseIranLocation } from "@/lib/iran-locations";
import { isValidIranIban, normalizeIranIban } from "@/lib/campaign-taxonomy";
import { BeautifulLocationSelect } from "@/components/forms/BeautifulLocationSelect";
import RecentAccountActivityPanel from "./RecentAccountActivityPanel";
import AccountPhoneField from "./AccountPhoneField";
import {
  ACCOUNT_SETTINGS_TAB_STORAGE_KEY,
  normalizeAccountSettingsTab,
  type AccountSettingsTab,
} from "@/lib/notifications/dashboard-settings-navigation";

type Tone = "violet" | "emerald" | "orange";

type AccountSession = {
  id: string;
  current: boolean;
  kind: "desktop" | "mobile" | "tablet" | "unknown";
  browser: string;
  os: string;
  deviceLabel: string;
  createdAt: string | null;
};


// `status: "unavailable"` covers a database where the optional credential table
// is not deployed yet — the card then explains itself instead of offering an
// action that could only fail.
type AccountPasswordState = {
  status: "loading" | "ready" | "unavailable";
  hasPassword: boolean;
  changedAt: string | null;
  note: string;
};

type AccountPasswordFeedback = { type: "error" | "success"; text: string } | null;

const ACCOUNT_SETTINGS_TABS: Array<{
  id: AccountSettingsTab;
  label: string;
  description: string;
  icon: LucideIcon;
}> = [
  { id: "profile", label: "پروفایل و نشانی", description: "اطلاعات حساب و نشانی", icon: User },
  { id: "security", label: "امنیت و احراز", description: "رمز عبور، تسویه و نشست‌ها", icon: LockKeyhole },
  { id: "activity", label: "فعالیت اخیر", description: "تاریخچه کارهای حساب", icon: Activity },
];

function readStoredAccountSettingsTab() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACCOUNT_SETTINGS_TAB_STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeAccountSettingsTab(tab: AccountSettingsTab) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACCOUNT_SETTINGS_TAB_STORAGE_KEY, tab);
  } catch {
    // Storage can be unavailable in strict/private browser environments.
  }
}

const toneClasses: Record<Tone, { soft: string; text: string }> = {
  violet: { soft: "bg-violet-50", text: "text-violet-700" },
  emerald: { soft: "bg-emerald-50", text: "text-emerald-700" },
  orange: { soft: "bg-orange-50", text: "text-orange-700" },
};

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function toFa(value: number) {
  return value.toLocaleString("fa-IR");
}

function normalizeEmailOtpInput(value: string) {
  return toEnglishDigits(value).replace(/\D/g, "").slice(0, 5);
}

function formatOtpCountdown(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  const twoDigits = new Intl.NumberFormat("fa-IR", {
    minimumIntegerDigits: 2,
    useGrouping: false,
  });
  return `${minutes.toLocaleString("fa-IR")}:${twoDigits.format(seconds)}`;
}

function TabPageHeader({
  eyebrow,
  title,
  subtitle,
  icon: Icon,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
}) {
  return (
    <section className="dashboard-card dashboard-panel-enter overflow-hidden p-4 sm:p-5 xl:p-6">
      <div className="min-w-0 text-right">
        <span className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{eyebrow}</span>
        </span>
        <h1 className="break-words text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
          {title}
        </h1>
        <p className="mt-2 max-w-3xl break-words text-sm font-bold leading-7 text-slate-500">
          {subtitle}
        </p>
      </div>
    </section>
  );
}

function SectionShell({
  title,
  subtitle,
  icon: Icon,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="dashboard-card p-4 sm:p-5">
      <div className="mb-4 flex items-start gap-3 text-right">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-lg font-black text-slate-950">{title}</h2>
          {subtitle ? (
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
              {subtitle}
            </p>
          ) : null}
        </div>
      </div>
      {children}
    </section>
  );
}

function StatusList({
  items,
}: {
  items: Array<{
    title: string;
    description: string;
    status: string;
    tone: Tone;
    icon: LucideIcon;
  }>;
}) {
  return (
    <div className="space-y-3">
      {items.map((item) => {
        const Icon = item.icon;
        const tone = toneClasses[item.tone];
        return (
          <article
            key={item.title}
            className="grid gap-3 rounded-3xl border border-violet-100 bg-white p-3 text-right transition hover:bg-violet-50/35 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center"
          >
            <span
              className={cn(
                "grid h-10 w-10 place-items-center rounded-2xl",
                tone.soft,
                tone.text,
              )}
            >
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-black text-slate-950">{item.title}</p>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                {item.description}
              </p>
            </div>
            <span
              className={cn(
                "w-fit rounded-full px-3 py-1 text-[11px] font-black",
                tone.soft,
                tone.text,
              )}
            >
              {item.status}
            </span>
          </article>
        );
      })}
    </div>
  );
}

// آواتارهای آماده از ماژول مشترک (تا هدر سایت هم همان آواتار را نشان دهد) — [[lib/avatars]]
// readyAvatars + ReadyAvatar از "@/lib/avatars" import می‌شوند.

function EditableField({
  label,
  value,
  onChange,
  icon: Icon,
  placeholder,
  dir = "rtl",
  type = "text",
  id,
  maxLength,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  icon: LucideIcon;
  placeholder?: string;
  dir?: "rtl" | "ltr";
  type?: string;
  id?: string;
  maxLength?: number;
  disabled?: boolean;
}) {
  return (
    <label className="block text-right">
      <span className="mb-2 block text-xs font-black text-slate-600">
        {label}
      </span>
      <span className="flex h-[54px] items-center gap-3 rounded-[22px] border border-violet-100 bg-white px-4 shadow-[0_10px_28px_rgba(76,29,149,0.035)] transition focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
        <Icon className="h-5 w-5 shrink-0 text-violet-600" />
        <input
          id={id}
          dir={dir}
          type={type}
          maxLength={maxLength}
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-sm font-extrabold text-slate-700 outline-none placeholder:text-slate-300"
        />
      </span>
    </label>
  );
}


function EmailAccountField({
  email,
  verified,
  onClick,
}: {
  email?: string | null;
  verified: boolean;
  onClick: () => void;
}) {
  return (
    <div className="text-right">
      <span className="mb-2 block text-xs font-black text-slate-600">ایمیل حساب</span>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "group flex h-[54px] w-full items-center gap-3 rounded-[18px] border bg-white px-3.5 text-right shadow-[0_8px_22px_rgba(76,29,149,0.03)] transition hover:border-violet-200 hover:shadow-[0_12px_28px_rgba(76,29,149,0.06)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100",
          verified ? "border-emerald-100" : "border-violet-100",
        )}
        aria-label={verified ? "مشاهده یا تغییر ایمیل حساب" : "افزودن ایمیل حساب"}
      >
        <span
          className={cn(
            "grid h-9 w-9 shrink-0 place-items-center rounded-xl transition group-hover:scale-105",
            verified ? "bg-emerald-50 text-emerald-600" : "bg-violet-50 text-violet-600",
          )}
        >
          <Mail className="h-[18px] w-[18px]" />
        </span>

        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "block truncate text-sm font-black",
              verified ? "text-slate-800" : "text-slate-600",
            )}
            dir={verified ? "ltr" : "rtl"}
          >
            {verified && email ? email : "ایمیل ثبت نشده"}
          </span>
        </span>

        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-black transition",
            verified
              ? "bg-emerald-50 text-emerald-700 group-hover:bg-emerald-100"
              : "bg-violet-50 text-violet-700 group-hover:bg-violet-100",
          )}
        >
          {verified ? "تغییر" : "افزودن"}
          <ArrowLeft className="h-3.5 w-3.5" />
        </span>
      </button>
    </div>
  );
}

function SettingsActionRow({
  title,
  desc,
  actionLabel,
  onAction,
  icon: Icon,
  busy = false,
  disabled = false,
  status,
}: {
  title: string;
  desc: string;
  actionLabel: string;
  onAction: () => void;
  icon: LucideIcon;
  busy?: boolean;
  disabled?: boolean;
  status?: string;
}) {
  return (
    <div className="flex w-full flex-col gap-3 rounded-[24px] border border-slate-100 bg-slate-50/80 p-4 text-right sm:flex-row sm:items-center sm:justify-between">
      <span className="flex min-w-0 items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-violet-700">
          <Icon className="h-5 w-5" />
        </span>
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-black text-slate-800">{title}</span>
            {status ? (
              <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-700">{status}</span>
            ) : null}
          </span>
          <span className="mt-1 block text-xs font-semibold leading-6 text-slate-500">{desc}</span>
        </span>
      </span>
      <button
        type="button"
        onClick={onAction}
        disabled={disabled || busy}
        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-xs font-black text-violet-700 ring-1 ring-violet-100 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
        {busy ? "در حال انجام" : actionLabel}
      </button>
    </div>
  );
}

// کراپرِ آواتار: تصویر را در یک ویوپورتِ دایره‌ایِ ثابت نشان می‌دهد؛ کاربر می‌کشد و زوم می‌کند
// تا قسمتِ دلخواه را انتخاب کند، سپس همان ناحیه روی canvas برش خورده و آپلود می‌شود.
function AvatarCropper({
  file,
  busy,
  onCancel,
  onConfirm,
}: {
  file: File;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (blob: Blob) => void;
}) {
  const VIEWPORT = 264;
  const OUTPUT = 320;
  const [src, setSrc] = useState("");
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    const url = URL.createObjectURL(file);
    queueMicrotask(() => {
      if (active) setSrc(url);
    });
    const im = document.createElement("img");
    im.onload = () => {
      if (active) setNat({ w: im.naturalWidth, h: im.naturalHeight });
    };
    im.src = url;
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const coverScale = nat ? Math.max(VIEWPORT / nat.w, VIEWPORT / nat.h) : 1;
  const eff = coverScale * zoom;
  const dispW = nat ? nat.w * eff : VIEWPORT;
  const dispH = nat ? nat.h * eff : VIEWPORT;

  const clamp = (o: { x: number; y: number }) => ({
    x: Math.min(0, Math.max(VIEWPORT - dispW, o.x)),
    y: Math.min(0, Math.max(VIEWPORT - dispH, o.y)),
  });

  useEffect(() => {
    if (!nat) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setOffset(clamp({ x: (VIEWPORT - dispW) / 2, y: (VIEWPORT - dispH) / 2 }));
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nat, zoom]);

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    setOffset(
      clamp({
        x: drag.current.ox + (e.clientX - drag.current.x),
        y: drag.current.oy + (e.clientY - drag.current.y),
      }),
    );
  };
  const onUp = () => {
    drag.current = null;
  };

  async function confirm() {
    if (!nat || !src) return;
    const img = document.createElement("img");
    img.src = src;
    try {
      await img.decode();
    } catch {
      /* ادامه */
    }
    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT;
    canvas.height = OUTPUT;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(
      img,
      -offset.x / eff,
      -offset.y / eff,
      VIEWPORT / eff,
      VIEWPORT / eff,
      0,
      0,
      OUTPUT,
      OUTPUT,
    );
    canvas.toBlob(
      (blob) => {
        if (blob) onConfirm(blob);
      },
      "image/jpeg",
      0.9,
    );
  }

  return (
    <div className="flex flex-col items-center">
      <div
        className="relative overflow-hidden rounded-full bg-slate-800 shadow-[0_18px_44px_rgba(15,23,42,0.18)] ring-4 ring-white"
        style={{
          width: VIEWPORT,
          height: VIEWPORT,
          touchAction: "none",
          cursor: "grab",
        }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {src ? (
          <RuntimeImage
            src={src}
            alt=""
            draggable={false}
            className="absolute max-w-none select-none"
            style={{
              left: offset.x,
              top: offset.y,
              width: dispW,
              height: dispH,
            }}
          />
        ) : null}
        <div className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-black/10" />
      </div>
      <p className="mt-3 text-[11px] font-bold text-slate-500">
        تصویر را بکش تا قسمتِ دلخواه داخل دایره بیفتد.
      </p>
      <div className="mt-2 flex w-full max-w-[280px] items-center gap-2">
        <span className="text-xs font-black text-slate-400">−</span>
        <input
          type="range"
          min={1}
          max={3}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="h-1.5 flex-1 cursor-pointer accent-violet-600"
        />
        <span className="text-xs font-black text-slate-400">+</span>
      </div>
      <div className="mt-4 flex w-full max-w-[280px] gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={confirm}
          className="flex-1 rounded-2xl bg-violet-700 py-2.5 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-60"
        >
          {busy ? "در حال آماده‌سازی…" : "تأیید برش"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 text-xs font-black text-slate-600 transition hover:bg-violet-50"
        >
          انصراف
        </button>
      </div>
    </div>
  );
}

function AccountAvatarModal({
  selectedAvatarId,
  uploadedAvatar,
  name,
  onSaveAvatar,
  onUploadCropped,
  onClose,
  saveBusy,
}: {
  selectedAvatarId: string;
  uploadedAvatar: string | null;
  name?: string | null;
  onSaveAvatar: (avatar: string) => Promise<boolean>;
  onUploadCropped: (blob: Blob) => Promise<string | null>;
  onClose: () => void;
  saveBusy: boolean;
}) {
  const [activeTab, setActiveTab] = useState<"ready" | "upload">("ready");
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [draftAvatarId, setDraftAvatarId] = useState(selectedAvatarId);
  const [draftUploadedAvatar, setDraftUploadedAvatar] = useState(uploadedAvatar);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarError, setAvatarError] = useState("");
  const [uploadRule, setUploadRule] = useState<{
    rule: UploadRule;
    onContinue: () => void;
  } | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const baseSelected = draftAvatarId.replace(/:i$/, "");
  const showInitials = draftAvatarId.endsWith(":i");
  const selectedAvatar = draftUploadedAvatar ?? draftAvatarId;
  const initialAvatar = uploadedAvatar ?? selectedAvatarId;
  const hasChanges = selectedAvatar !== initialAvatar;
  const mounted = useHasMounted();

  function openUploadRule(rule: UploadRule, onContinue: () => void) {
    setUploadRule({
      rule,
      onContinue: () => {
        setUploadRule(null);
        window.setTimeout(onContinue, 0);
      },
    });
  }

  function selectReadyAvatar(id: string) {
    if (saveBusy || uploadBusy) return;
    setDraftAvatarId(id);
    setDraftUploadedAvatar(null);
    setAvatarError("");
  }

  function toggleInitials(enabled: boolean) {
    const avatar = avatarById(baseSelected);
    if (!avatar || avatar.image || saveBusy || uploadBusy) return;
    setDraftAvatarId(enabled ? `${baseSelected}:i` : baseSelected);
  }

  async function saveAvatar() {
    if (!hasChanges || saveBusy || uploadBusy) return;
    const saved = await onSaveAvatar(selectedAvatar);
    if (saved) onClose();
  }

  if (!mounted) {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/35 px-3 py-4 backdrop-blur-sm"
      dir="rtl"
      role="dialog"
      aria-modal="true"
    >
      <UploadRulesDialog
        rule={uploadRule?.rule ?? null}
        onClose={() => setUploadRule(null)}
        onContinue={() => uploadRule?.onContinue()}
      />
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        onClick={saveBusy || uploadBusy ? undefined : onClose}
        aria-label="بستن انتخاب تصویر پروفایل"
      />

      <div className="dashboard-panel-enter relative max-h-[calc(100dvh-28px)] w-full max-w-[720px] overflow-hidden rounded-[32px] border border-violet-100 bg-white text-right shadow-[0_34px_110px_rgba(15,23,42,0.22)]">
        <div className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-violet-100/90 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-8 h-52 w-52 rounded-full bg-amber-100/70 blur-3xl" />

        <div className="relative grid md:grid-cols-[220px_1fr]">
          <div className="hidden border-l border-violet-100/80 bg-gradient-to-b from-violet-50/95 to-white p-5 md:block">
            <div className="flex h-full min-h-[330px] flex-col justify-between rounded-[26px] border border-white/80 bg-white/70 p-4">
              <div>
                <span className="inline-flex rounded-full bg-white px-3 py-2 text-xs font-black text-violet-700 shadow-sm">
                  پیش‌نمایش پروفایل
                </span>
                <UserAvatar
                  avatar={selectedAvatar}
                  name={name}
                  className="mx-auto mt-7 h-28 w-28 rounded-[34px] text-3xl shadow-[0_24px_52px_rgba(124,58,237,0.25)]"
                  imgClassName={
                    draftUploadedAvatar
                      ? "h-full w-full object-cover"
                      : "h-full w-full object-contain p-3"
                  }
                />
                <p className="mt-5 text-center text-sm font-black text-slate-800">
                  {name?.trim() || "کاربر رواج"}
                </p>
                <p className="mt-1 text-center text-xs font-bold text-slate-500">
                  پیش‌نمایش آواتار
                </p>
              </div>
            </div>
          </div>

          <div className="relative p-4 sm:p-5">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-black text-slate-950 sm:text-2xl">
                  انتخاب تصویر پروفایل
                </h3>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                  تصویر را انتخاب کن و در پایان ذخیره را بزن.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={saveBusy || uploadBusy}
                className="group grid h-10 w-10 place-items-center rounded-2xl bg-slate-50 text-slate-500 transition hover:bg-violet-50 hover:text-violet-700 disabled:cursor-wait disabled:opacity-50"
              >
                <X className="h-5 w-5 transition-transform duration-300 group-hover:rotate-90" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2 rounded-[22px] bg-violet-50 p-1">
              {[
                { id: "ready", label: "آواتار آماده" },
                { id: "upload", label: "آپلود تصویر" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as "ready" | "upload")}
                  disabled={saveBusy || uploadBusy}
                  className={cn(
                    "rounded-[18px] px-4 py-3 text-xs font-black transition disabled:cursor-wait disabled:opacity-60",
                    activeTab === tab.id
                      ? "bg-white text-violet-700 shadow-sm"
                      : "text-slate-500 hover:text-violet-700",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === "ready" ? (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {readyAvatars.map((avatar) => {
                    const grad = !avatar.image;
                    const value =
                      grad && showInitials ? `${avatar.id}:i` : avatar.id;
                    const isSelected =
                      !draftUploadedAvatar && baseSelected === avatar.id;
                    return (
                      <button
                        key={avatar.id}
                        type="button"
                        onClick={() => selectReadyAvatar(value)}
                        disabled={saveBusy || uploadBusy}
                        className={cn(
                          "group relative flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-[24px] border p-2 text-center transition-all duration-300 hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0",
                          isSelected
                            ? "border-violet-300 bg-violet-50 shadow-[0_16px_34px_rgba(124,58,237,0.10)]"
                            : "border-violet-100 bg-white hover:border-violet-200",
                        )}
                      >
                        <UserAvatar
                          avatar={value}
                          name={name}
                          className="h-11 w-11 rounded-2xl text-sm shadow-sm"
                          imgClassName="h-full w-full object-contain p-1"
                        />
                        <span className="text-[11px] font-black text-slate-600">
                          {avatar.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-2xl border border-violet-100 bg-violet-50/50 p-3">
                  <input
                    type="checkbox"
                    checked={showInitials}
                    onChange={(event) => toggleInitials(event.target.checked)}
                    disabled={saveBusy || uploadBusy}
                    className="mt-0.5 h-4 w-4 cursor-pointer accent-violet-600 disabled:cursor-wait disabled:opacity-50"
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-black text-slate-800">
                      مخففِ نامم را روی آواتار نشان بده
                    </span>
                    <span className="mt-0.5 block text-[11px] font-bold leading-5 text-slate-500">
                      فقط روی آواتارهای رنگی اثر دارد؛ روی لوگوی رواج یا عکسِ
                      آپلودی نمایش داده نمی‌شود.
                    </span>
                  </span>
                </label>
              </>
            ) : cropFile ? (
              <AvatarCropper
                file={cropFile}
                busy={uploadBusy}
                onCancel={() => setCropFile(null)}
                onConfirm={async (blob) => {
                  setUploadBusy(true);
                  try {
                    const uploadedUrl = await onUploadCropped(blob);
                    if (uploadedUrl) {
                      setDraftUploadedAvatar(uploadedUrl);
                      setAvatarError("");
                    }
                  } finally {
                    setUploadBusy(false);
                    setCropFile(null);
                  }
                }}
              />
            ) : (
              <>
                <button
                  type="button"
                  disabled={saveBusy || uploadBusy}
                  onClick={() =>
                    openUploadRule(MEDIA_UPLOAD_RULES.avatar, () =>
                      avatarInputRef.current?.click(),
                    )
                  }
                  className="flex min-h-[220px] w-full cursor-pointer flex-col items-center justify-center rounded-[26px] border border-dashed border-violet-200 bg-violet-50/50 p-5 text-center transition hover:bg-violet-50 disabled:cursor-wait disabled:opacity-60"
                >
                  <span className="grid h-16 w-16 place-items-center overflow-hidden rounded-[24px] bg-white text-violet-700 shadow-[0_18px_38px_rgba(124,58,237,0.10)]">
                    {draftUploadedAvatar ? (
                      <RuntimeImage
                        src={draftUploadedAvatar}
                        alt="پیش‌نمایش عکس پروفایل"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <UploadCloud className="h-8 w-8" />
                    )}
                  </span>
                  <span className="mt-4 block text-sm font-black text-slate-800">
                    برای انتخاب عکس کلیک کن
                  </span>
                  <span className="mt-1 block text-xs font-bold leading-6 text-slate-500">
                    PNG، JPG یا WEBP — بعد از انتخاب، قاب را تنظیم می‌کنی.
                  </span>
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    const error = file
                      ? validateUploadFile(file, MEDIA_UPLOAD_RULES.avatar)
                      : "";
                    if (error) setAvatarError(error);
                    else if (file) {
                      setAvatarError("");
                      setCropFile(file);
                    }
                    event.target.value = "";
                  }}
                  className="hidden"
                />
                {avatarError ? (
                  <p className="mt-2 rounded-2xl bg-rose-50 px-3 py-2 text-xs font-black text-rose-600 ring-1 ring-rose-100">
                    {avatarError}
                  </p>
                ) : null}
              </>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saveBusy || uploadBusy}
                className="rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-black text-slate-600 transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-50"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => void saveAvatar()}
                disabled={!hasChanges || saveBusy || uploadBusy}
                className="min-w-[132px] rounded-2xl bg-violet-700 px-6 py-2.5 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
              >
                {saveBusy ? "در حال ذخیره…" : "ذخیره آواتار"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

type CreatorVerificationState = "loading" | "not_started" | "pending" | "verified" | "rejected";
type CreatorVerificationSnapshot = {
  state: CreatorVerificationState;
  missing: string[];
};

type EmailFeedback = {
  title: string;
  message: string;
  suggestion?: string;
  requestId?: string;
} | null;

function emailFeedbackFromPayload(
  payload: unknown,
  fallbackTitle: string,
  fallbackMessage: string,
): NonNullable<EmailFeedback> {
  const data = payload && typeof payload === "object"
    ? payload as Record<string, unknown>
    : {};
  return {
    title:
      typeof data.title === "string" && data.title.trim()
        ? data.title.trim()
        : fallbackTitle,
    message:
      typeof data.message === "string" && data.message.trim()
        ? data.message.trim()
        : fallbackMessage,
    suggestion:
      typeof data.suggestion === "string" && data.suggestion.trim()
        ? data.suggestion.trim()
        : undefined,
    requestId:
      typeof data.requestId === "string" && data.requestId.trim()
        ? data.requestId.trim()
        : undefined,
  };
}

function EmailVerificationModal({
  open,
  onClose,
  emailDraft,
  onEmailDraftChange,
  emailCode,
  onEmailCodeChange,
  step,
  busy,
  expiresSeconds,
  resendSeconds,
  expired,
  canResend,
  feedback,
  onRequest,
  onVerify,
  onEditEmail,
}: {
  open: boolean;
  onClose: () => void;
  emailDraft: string;
  onEmailDraftChange: (value: string) => void;
  emailCode: string;
  onEmailCodeChange: (value: string) => void;
  step: "idle" | "code";
  busy: boolean;
  expiresSeconds: number;
  resendSeconds: number;
  expired: boolean;
  canResend: boolean;
  feedback: EmailFeedback;
  onRequest: () => void;
  onVerify: () => void;
  onEditEmail: () => void;
}) {
  if (!open) return null;

  return (
    <ModalPortal onClose={onClose} className="px-3 py-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-email-dialog-title"
        onClick={(event) => event.stopPropagation()}
        className="dashboard-panel-enter relative w-full max-w-[460px] overflow-hidden rounded-[30px] border border-slate-200 bg-white text-right shadow-[0_28px_80px_rgba(15,23,42,0.18)]"
      >
        <div className="p-5 sm:p-6">
          <header className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                {step === "code" ? <LockKeyhole className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
              </span>
              <div className="min-w-0">
                <h2 id="account-email-dialog-title" className="text-lg font-black text-slate-950">
                  {step === "code" ? "تأیید ایمیل" : "افزودن ایمیل"}
                </h2>
                {step === "code" ? (
                  <p className="mt-1 text-xs font-bold text-slate-500">
                    کد ارسال‌شده را وارد کن.
                  </p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="بستن پنجره ثبت ایمیل"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          {feedback ? (
            <div className="mt-4 rounded-2xl border border-rose-100 bg-rose-50/80 p-3.5">
              <p className="text-xs font-black text-rose-700">{feedback.title}</p>
              <p className="mt-1 text-[11px] font-bold leading-6 text-rose-600">{feedback.message}</p>
              {feedback.suggestion ? (
                <p className="mt-1 text-[11px] font-bold leading-6 text-slate-600">{feedback.suggestion}</p>
              ) : null}
              {feedback.requestId ? (
                <p className="mt-2 text-[10px] font-black text-slate-400">
                  شناسه پیگیری: <span dir="ltr">{feedback.requestId}</span>
                </p>
              ) : null}
            </div>
          ) : null}

          <form
            className="mt-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (step === "code") onVerify();
              else onRequest();
            }}
          >
            {step === "idle" ? (
              <>
                <label className="block">
                  <span className="mb-2 block text-xs font-black text-slate-600">آدرس ایمیل</span>
                  <span className="flex h-[54px] items-center gap-3 rounded-[18px] border border-violet-100 bg-white px-4 shadow-[0_10px_28px_rgba(76,29,149,0.045)] transition focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
                    <Mail className="h-5 w-5 shrink-0 text-violet-600" />
                    <input
                      type="email"
                      dir="ltr"
                      autoComplete="email"
                      value={emailDraft}
                      onChange={(event) => onEmailDraftChange(event.target.value)}
                      placeholder="name@example.com"
                      className="h-full min-w-0 flex-1 bg-transparent text-left text-sm font-bold text-slate-900 outline-none placeholder:text-slate-300"
                      autoFocus
                    />
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={busy || !emailDraft.trim()}
                  className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-[16px] bg-violet-700 px-5 text-sm font-black text-white shadow-[0_14px_30px_rgba(109,40,217,0.20)] transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {busy ? "در حال ارسال کد" : "ارسال کد تأیید"}
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-violet-50/70 px-3.5 py-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-black text-slate-400">کد ارسال شد به</p>
                    <p className="mt-1 truncate text-xs font-black text-slate-800" dir="ltr">{emailDraft}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onEditEmail}
                    className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[10px] font-black text-violet-700 ring-1 ring-violet-100"
                  >
                    تغییر ایمیل
                  </button>
                </div>

                <label className="mt-4 block">
                  <span className="mb-2 block text-xs font-black text-slate-600">کد تأیید</span>
                  <span className="flex h-[58px] items-center rounded-[18px] border border-violet-100 bg-white px-4 shadow-[0_10px_28px_rgba(76,29,149,0.045)] transition focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
                    <input
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      dir="ltr"
                      value={emailCode}
                      disabled={expired}
                      onChange={(event) => onEmailCodeChange(normalizeEmailOtpInput(event.target.value))}
                      placeholder="•••••"
                      aria-label="کد تأیید ایمیل"
                      className="h-full min-w-0 flex-1 bg-transparent pl-[0.45em] text-center text-2xl font-black tracking-[0.45em] text-slate-950 outline-none placeholder:text-slate-300 disabled:cursor-not-allowed disabled:opacity-50"
                      autoFocus
                    />
                  </span>
                </label>

                <div className="mt-3 flex items-center justify-between gap-3 text-[11px] font-bold">
                  <span className={expired ? "text-rose-500" : "text-slate-400"}>
                    {expired ? "اعتبار کد تمام شده است" : `اعتبار کد ${formatOtpCountdown(expiresSeconds)}`}
                  </span>
                  <button
                    type="button"
                    onClick={onRequest}
                    disabled={busy || !canResend}
                    className="rounded-full px-2 py-1 text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:text-slate-300"
                  >
                    {canResend ? "ارسال دوباره" : `ارسال مجدد تا ${formatOtpCountdown(resendSeconds)}`}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={busy || expired || emailCode.length !== 5}
                  className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-[16px] bg-violet-700 px-5 text-sm font-black text-white shadow-[0_14px_30px_rgba(109,40,217,0.20)] transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {busy ? "در حال بررسی کد" : "تأیید و ثبت ایمیل"}
                </button>
              </>
            )}
          </form>
        </div>
      </section>
    </ModalPortal>
  );
}

function formatSessionDate(value: string | null) {
  if (!value) return "زمان ورود نامشخص";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "زمان ورود نامشخص";
  return `ورود در ${parsed.toLocaleDateString("fa-IR", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })}، ${parsed.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })}`;
}

function ActiveSessionsModal({
  open,
  sessions,
  selectedIds,
  loading,
  busy,
  onClose,
  onReload,
  onToggle,
  onRevoke,
}: {
  open: boolean;
  sessions: AccountSession[];
  selectedIds: string[];
  loading: boolean;
  busy: boolean;
  onClose: () => void;
  onReload: () => void;
  onToggle: (sessionId: string) => void;
  onRevoke: () => void;
}) {
  if (!open) return null;
  const selectableCount = sessions.filter((session) => !session.current).length;

  return (
    <ModalPortal onClose={busy ? () => undefined : onClose} className="px-3 py-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="active-sessions-title"
        onClick={(event) => event.stopPropagation()}
        className="dashboard-panel-enter w-full max-w-[560px] overflow-hidden rounded-[30px] border border-slate-200 bg-white text-right shadow-[0_28px_80px_rgba(15,23,42,0.18)]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
              <MonitorSmartphone className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 id="active-sessions-title" className="text-lg font-black text-slate-950">نشست‌های فعال</h2>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">دستگاه‌هایی را که نمی‌شناسی انتخاب و از حساب خارج کن.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="بستن مدیریت نشست‌ها"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="max-h-[430px] overflow-y-auto p-4 sm:p-5">
          {loading ? (
            <div className="grid min-h-40 place-items-center rounded-[22px] bg-slate-50">
              <div className="text-center">
                <LoaderCircle className="mx-auto h-6 w-6 animate-spin text-violet-600" />
                <p className="mt-3 text-xs font-black text-slate-500">در حال دریافت نشست‌ها</p>
              </div>
            </div>
          ) : sessions.length ? (
            <div className="space-y-2.5">
              {sessions.map((session) => {
                const selected = selectedIds.includes(session.id);
                return (
                  <button
                    key={session.id}
                    type="button"
                    disabled={session.current || busy}
                    onClick={() => onToggle(session.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-[20px] border p-3.5 text-right transition",
                      session.current
                        ? "cursor-default border-emerald-100 bg-emerald-50/60"
                        : selected
                          ? "border-violet-300 bg-violet-50 ring-4 ring-violet-100"
                          : "border-slate-100 bg-slate-50/70 hover:border-violet-200 hover:bg-white",
                    )}
                  >
                    <span className={cn(
                      "grid h-11 w-11 shrink-0 place-items-center rounded-2xl transition-colors duration-200 motion-reduce:transition-none",
                      session.current ? "bg-white text-emerald-600" : "bg-white text-violet-700",
                    )}>
                      <MonitorSmartphone className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-black text-slate-800">{session.deviceLabel}</span>
                        {session.current ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-black text-emerald-700">همین مرورگر</span>
                        ) : null}
                      </span>
                      <span className="mt-1 block text-[11px] font-bold text-slate-400">{formatSessionDate(session.createdAt)}</span>
                    </span>
                    {!session.current ? (
                      <span className={cn(
                        "grid h-6 w-6 shrink-0 place-items-center rounded-full border transition",
                        selected ? "border-violet-600 bg-violet-600 text-white" : "border-slate-300 bg-white text-transparent",
                      )}>
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-[22px] border border-dashed border-slate-200 bg-slate-50 px-4 py-9 text-center">
              <p className="text-sm font-black text-slate-600">نشست فعالی پیدا نشد</p>
              <button type="button" onClick={onReload} className="mt-3 text-xs font-black text-violet-700">تلاش دوباره</button>
            </div>
          )}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-11 rounded-2xl border border-slate-200 bg-white px-5 text-xs font-black text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            بستن
          </button>
          <button
            type="button"
            onClick={onRevoke}
            disabled={busy || selectedIds.length === 0}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 text-xs font-black text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            {busy
              ? "در حال خروج"
              : selectedIds.length
                ? `خروج از ${selectedIds.length.toLocaleString("fa-IR")} دستگاه`
                : selectableCount
                  ? "دستگاهی انتخاب نشده"
                  : "دستگاه دیگری وجود ندارد"}
          </button>
        </footer>
      </section>
    </ModalPortal>
  );
}

function formatPasswordChangedAt(value: string | null) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return `آخرین تغییر: ${parsed.toLocaleDateString("fa-IR", { year: "numeric", month: "short", day: "numeric" })}`;
}

function PasswordFieldRow({
  id,
  label,
  value,
  placeholder,
  autoComplete,
  visible,
  onChange,
  onToggleVisible,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  autoComplete: "current-password" | "new-password";
  visible: boolean;
  onChange: (value: string) => void;
  onToggleVisible: () => void;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-black text-slate-600" htmlFor={id}>{label}</label>
      <div className="flex h-12 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-100">
        <input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          dir="rtl"
          className="min-w-0 flex-1 bg-transparent text-right text-sm font-bold text-slate-900 outline-none placeholder:text-right placeholder:text-slate-400"
        />
        <button
          type="button"
          onClick={onToggleVisible}
          aria-label={visible ? "پنهان کردن رمز" : "نمایش رمز"}
          title={visible ? "پنهان کردن رمز" : "نمایش رمز"}
          className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-violet-700"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

/**
 * One dialog for both cases: an account that already has a password must prove
 * it before replacing it, and an OTP-only account sets its first one with no
 * current password to type. Recovery stays one click away for anyone who does
 * not remember the current password.
 */
function AccountPasswordModal({
  open,
  hasPassword,
  currentPassword,
  newPassword,
  confirmPassword,
  visible,
  busy,
  feedback,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onConfirmPasswordChange,
  onToggleVisible,
  onClose,
  onSubmit,
}: {
  open: boolean;
  hasPassword: boolean;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  visible: boolean;
  busy: boolean;
  feedback: AccountPasswordFeedback;
  onCurrentPasswordChange: (value: string) => void;
  onNewPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onToggleVisible: () => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  if (!open) return null;

  return (
    <ModalPortal onClose={busy ? () => undefined : onClose} className="px-3 py-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-password-title"
        onClick={(event) => event.stopPropagation()}
        className="dashboard-panel-enter w-full max-w-[520px] overflow-hidden rounded-[30px] border border-slate-200 bg-white text-right shadow-[0_28px_80px_rgba(15,23,42,0.18)]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
              <KeyRound className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 id="account-password-title" className="text-lg font-black text-slate-950">
                {hasPassword ? "تغییر رمز عبور" : "تعیین رمز عبور"}
              </h2>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                {hasPassword ? "رمز فعلی را وارد کن؛ رمز جدید باید شامل حرف کوچک، حرف بزرگ، عدد و کاراکتر ویژه باشد." : "حداقل ۸ کاراکتر، شامل حرف کوچک، حرف بزرگ، عدد و کاراکتر ویژه."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="بستن فرم رمز عبور"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
          className="space-y-3 p-4 sm:p-5"
        >
          {hasPassword ? (
            <PasswordFieldRow
              id="account-password-current"
              label="رمز فعلی"
              value={currentPassword}
              placeholder="رمز فعلی"
              autoComplete="current-password"
              visible={visible}
              onChange={onCurrentPasswordChange}
              onToggleVisible={onToggleVisible}
            />
          ) : null}
          <PasswordFieldRow
            id="account-password-new"
            label={hasPassword ? "رمز جدید" : "رمز عبور"}
            value={newPassword}
            placeholder="۸+ کاراکتر؛ کوچک، بزرگ، عدد و ویژه"
            autoComplete="new-password"
            visible={visible}
            onChange={onNewPasswordChange}
            onToggleVisible={onToggleVisible}
          />
          <PasswordFieldRow
            id="account-password-confirm"
            label="تکرار رمز جدید"
            value={confirmPassword}
            placeholder="تکرار رمز جدید"
            autoComplete="new-password"
            visible={visible}
            onChange={onConfirmPasswordChange}
            onToggleVisible={onToggleVisible}
          />

          {feedback ? (
            <p
              role="alert"
              className={cn(
                "rounded-[20px] border px-4 py-3 text-[11px] font-bold leading-6",
                feedback.type === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700",
              )}
            >
              {feedback.text}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            {/* حسابی که رمز ندارد، رمزی هم برای فراموش‌کردن ندارد. */}
            {hasPassword ? (
              <Link
                href="/auth/password/forgot"
                className="text-[11px] font-black text-violet-700 underline-offset-4 hover:underline"
              >
                فراموشی رمز
              </Link>
            ) : (
              <span aria-hidden="true" />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="h-11 cursor-pointer rounded-2xl border border-slate-200 bg-white px-5 text-xs font-black text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                {busy ? "در حال ذخیره" : hasPassword ? "ثبت رمز جدید" : "ثبت رمز عبور"}
              </button>
            </div>
          </div>
        </form>
      </section>
    </ModalPortal>
  );
}

export default function AccountDashboardPanel() {
  const { user, refresh } = useCurrentUser();
  const [form, setForm] = useState({
    name: "",
    username: "",
    province: "",
    city: "",
    address: "",
    postalCode: "",
    bio: "",
    websiteUrl: "",
    linkedinUrl: "",
  });
  const [savedForm, setSavedForm] = useState({
    name: "",
    username: "",
    province: "",
    city: "",
    address: "",
    postalCode: "",
    bio: "",
    websiteUrl: "",
    linkedinUrl: "",
  });
  const [creatorLinksLoading, setCreatorLinksLoading] = useState(true);
  const [creatorLinksError, setCreatorLinksError] = useState(false);
  const [creatorLinksReload, setCreatorLinksReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [emailDraft, setEmailDraft] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailStep, setEmailStep] = useState<"idle" | "code">("idle");
  const [emailBusy, setEmailBusy] = useState(false);
  const emailRequestInFlightRef = useRef(false);
  const [emailExpiresAt, setEmailExpiresAt] = useState<number | null>(null);
  const [emailResendAt, setEmailResendAt] = useState<number | null>(null);
  const [emailClock, setEmailClock] = useState(0);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<EmailFeedback>(null);
  const initializedEmailUserRef = useRef<string | null>(null);
  const profileSectionRef = useRef<HTMLDivElement | null>(null);
  const [creatorVerification, setCreatorVerification] = useState<CreatorVerificationSnapshot>({
    state: "loading",
    missing: [],
  });
  const [creatorVerificationBusy, setCreatorVerificationBusy] = useState(false);
  const [settlementAccount, setSettlementAccount] = useState<{ iban: string; maskedIban: string; accountHolderName: string; status: "loading" | "missing" | "pending" | "verified" | "rejected" }>({ iban: "", maskedIban: "", accountHolderName: "", status: "loading" });
  const [settlementIbanDraft, setSettlementIbanDraft] = useState("");
  const [settlementAccountHolderDraft, setSettlementAccountHolderDraft] = useState("");
  const [settlementBusy, setSettlementBusy] = useState(false);
  const [sessionActionBusy, setSessionActionBusy] = useState(false);
  const [passwordState, setPasswordState] = useState<AccountPasswordState>({ status: "loading", hasPassword: false, changedAt: null, note: "" });
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<AccountPasswordFeedback>(null);
  const [passwordForm, setPasswordForm] = useState({ current: "", next: "", confirm: "" });
  const passwordStateUserRef = useRef<string | null>(null);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [activeSessions, setActiveSessions] = useState<AccountSession[]>([]);
  const [selectedSessionIds, setSelectedSessionIds] = useState<string[]>([]);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [selectedAvatarId, setSelectedAvatarId] = useState(readyAvatars[0].id);
  const [uploadedAvatar, setUploadedAvatar] = useState<string | null>(null);
  const [device, setDevice] = useState("—");
  const [activeSettingsTab, setActiveSettingsTab] = useState<AccountSettingsTab>("profile");
  const [returnToPublicProfile, setReturnToPublicProfile] = useState<string | null>(null);
  useEffect(() => scheduleEffectTask(() => {
    const requested = new URLSearchParams(window.location.search).get("returnTo");
    if (!requested) return;
    const parsed = new URL(requested, window.location.origin);
    if (parsed.origin === window.location.origin && parsed.pathname === "/me/public-profile") {
      setReturnToPublicProfile(parsed.pathname + parsed.search);
    }
  }), []);

  const settingsTabRefs = useRef<Partial<Record<AccountSettingsTab, HTMLButtonElement | null>>>({});

  function syncAccountSettingsTabFromLocation() {
    const url = new URL(window.location.href);
    const rawUrlTab = url.searchParams.get("accountTab");
    const storedTab = readStoredAccountSettingsTab();
    const nextTab = rawUrlTab === null
      ? normalizeAccountSettingsTab(storedTab)
      : normalizeAccountSettingsTab(rawUrlTab);

    setActiveSettingsTab(nextTab);
    storeAccountSettingsTab(nextTab);

    const expectedUrlTab = nextTab === "profile" ? null : nextTab;
    if (rawUrlTab !== expectedUrlTab) {
      if (expectedUrlTab) url.searchParams.set("accountTab", expectedUrlTab);
      else url.searchParams.delete("accountTab");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }

  function selectSettingsTab(tab: AccountSettingsTab) {
    setActiveSettingsTab(tab);
    storeAccountSettingsTab(tab);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (tab === "profile") url.searchParams.delete("accountTab");
    else url.searchParams.set("accountTab", tab);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }

  function handleSettingsTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, tab: AccountSettingsTab) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const currentIndex = ACCOUNT_SETTINGS_TABS.findIndex((item) => item.id === tab);
    const nextIndex = event.key === "Home"
      ? 0
      : event.key === "End"
        ? ACCOUNT_SETTINGS_TABS.length - 1
        : event.key === "ArrowLeft"
          ? (currentIndex + 1) % ACCOUNT_SETTINGS_TABS.length
          : (currentIndex - 1 + ACCOUNT_SETTINGS_TABS.length) % ACCOUNT_SETTINGS_TABS.length;
    const nextTab = ACCOUNT_SETTINGS_TABS[nextIndex]?.id ?? "profile";
    selectSettingsTab(nextTab);
    window.requestAnimationFrame(() => settingsTabRefs.current[nextTab]?.focus());
  }

  useEffect(() => {
    const cancelInitialSync = scheduleEffectTask(syncAccountSettingsTabFromLocation);
    window.addEventListener("popstate", syncAccountSettingsTabFromLocation);
    return () => {
      cancelInitialSync();
      window.removeEventListener("popstate", syncAccountSettingsTabFromLocation);
    };
  }, []);

  // مرورگر/سیستم‌عاملِ فعلی برای «خلاصه حساب» (سمت کلاینت تا hydration mismatch نشود)
  useEffect(() => scheduleEffectTask(() => {
    const ua = navigator.userAgent;
    const browser = /Edg/.test(ua)
      ? "Edge"
      : /Chrome/.test(ua)
        ? "Chrome"
        : /Firefox/.test(ua)
          ? "Firefox"
          : /Safari/.test(ua)
            ? "Safari"
            : "مرورگر";
    const os = /Windows/.test(ua)
      ? "Windows"
      : /Mac/.test(ua)
        ? "macOS"
        : /Android/.test(ua)
          ? "Android"
          : /iPhone|iPad/.test(ua)
            ? "iOS"
            : /Linux/.test(ua)
              ? "Linux"
              : "";
    setDevice(os ? `${browser} روی ${os}` : browser);
  }), []);

  // وضعیت رمز عبور فقط وقتی تبِ «امنیت و احراز» باز می‌شود خوانده می‌شود تا
  // هر بار باز شدن داشبورد یک کوئری اضافه به جدولِ اختیاریِ credential نزند.
  useEffect(() => scheduleEffectTask(() => {
    if (activeSettingsTab !== "security" || !user) return;
    if (passwordStateUserRef.current === user.id) return;
    passwordStateUserRef.current = user.id;
    void loadPasswordState();
  }), [activeSettingsTab, user]);

  useEffect(() => scheduleEffectTask(() => {
    if (!user) return;
    const location = parseIranLocation(user.city);
    const nextForm = {
      name: user.name ?? "",
      username: user.username ?? "",
      province: location.province,
      city: location.city,
      address: user.address ?? "",
      postalCode: user.postalCode ?? "",
      bio: user.bio ?? "",
    };
    setForm((current) => ({ ...current, ...nextForm }));
    setSavedForm((current) => ({ ...current, ...nextForm }));

    const isNewUserSnapshot = initializedEmailUserRef.current !== user.id;
    initializedEmailUserRef.current = user.id;
    // وضعیت OTP فقط تا وقتی همین پنل mount است نگه داشته می‌شود. جابه‌جایی
    // بین تب‌های مرورگر state را از بین نمی‌برد، اما خروج از صفحه یا refresh
    // عمداً فرایند را از ابتدا شروع می‌کند.
    if (isNewUserSnapshot) {
      setEmailDraft(user.email ?? "");
      setEmailStep("idle");
      setEmailCode("");
      setEmailExpiresAt(null);
      setEmailResendAt(null);
      setEmailFeedback(null);
    }
    if (user.avatar) {
      const isUrl =
        user.avatar.startsWith("/") ||
        user.avatar.startsWith("http") ||
        user.avatar.startsWith("data:");
      if (isUrl) {
        setUploadedAvatar(user.avatar);
      } else {
        const readyAvatarId = normalizeReadyAvatarId(user.avatar);
        if (readyAvatarId) {
          setSelectedAvatarId(readyAvatarId);
          setUploadedAvatar(null);
        }
      }
    }
  }), [user]);

  useEffect(() => {
    if (emailStep !== "code") return;
    const updateClock = () => setEmailClock(Date.now());
    const cancelInitialUpdate = scheduleEffectTask(updateClock);
    const timer = window.setInterval(updateClock, 1000);
    return () => {
      cancelInitialUpdate();
      window.clearInterval(timer);
    };
  }, [emailStep, emailExpiresAt, emailResendAt]);

  // وضعیت احراز و تسویه از سرور خوانده می‌شود و بعد از refresh پایدار می‌ماند.
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/me/creator-verification", { credentials: "include" })
        .then((response) => response.json().catch(() => ({}))),
      fetch("/api/me/settlement-account", { credentials: "include" })
        .then((response) => response.json().catch(() => ({}))),
    ])
      .then(([verificationPayload, settlementPayload]) => {
        if (!active) return;
        if (verificationPayload.state) {
          setCreatorVerification({
            state: verificationPayload.state,
            missing: Array.isArray(verificationPayload.missing)
              ? verificationPayload.missing.filter((item: unknown): item is string => typeof item === "string")
              : [],
          });
        } else {
          setCreatorVerification({ state: "not_started", missing: [] });
        }
        const settlementIban = typeof settlementPayload.iban === "string" ? settlementPayload.iban : "";
        const settlementStatus = ["missing", "pending", "verified", "rejected"].includes(String(settlementPayload.status))
          ? settlementPayload.status as "missing" | "pending" | "verified" | "rejected"
          : "missing";
        const accountHolderName = typeof settlementPayload.accountHolderName === "string" ? settlementPayload.accountHolderName : "";
        setSettlementAccount({ iban: settlementIban, maskedIban: typeof settlementPayload.maskedIban === "string" ? settlementPayload.maskedIban : "", accountHolderName, status: settlementStatus });
        setSettlementIbanDraft(settlementIban);
        setSettlementAccountHolderDraft(accountHolderName);
      })
      .catch(() => {
        if (active) {
          setCreatorVerification({ state: "not_started", missing: [] });
          setSettlementAccount({ iban: "", maskedIban: "", accountHolderName: "", status: "missing" });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const controller = new AbortController();
    const loadCreatorLinks = async () => {
      setCreatorLinksLoading(true);
      setCreatorLinksError(false);
      try {
        const response = await fetch("/api/auth/profile", {
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => ({})) as {
          ok?: boolean;
          websiteUrl?: string;
          linkedinUrl?: string;
        };
        if (!response.ok || payload.ok !== true) throw new Error("Creator links fetch failed");
        if (!active) return;
        const links = {
          websiteUrl: payload.websiteUrl ?? "",
          linkedinUrl: payload.linkedinUrl ?? "",
        };
        setForm((current) => ({ ...current, ...links }));
        setSavedForm((current) => ({ ...current, ...links }));
      } catch {
        if (active) setCreatorLinksError(true);
      } finally {
        if (active) setCreatorLinksLoading(false);
      }
    };
    const cancel = scheduleEffectTask(() => { void loadCreatorLinks(); });
    return () => { active = false; cancel(); controller.abort(); };
  }, [user?.id, creatorLinksReload]);

  const normalizeProfileValue = (value: string | null | undefined) => (value ?? "").trim();
  const isProfileDirty = (
    normalizeProfileValue(form.name) !== normalizeProfileValue(savedForm.name)
    || normalizeProfileValue(form.username) !== normalizeProfileValue(savedForm.username)
    || normalizeProfileValue(form.province) !== normalizeProfileValue(savedForm.province)
    || normalizeProfileValue(form.city) !== normalizeProfileValue(savedForm.city)
    || normalizeProfileValue(form.address) !== normalizeProfileValue(savedForm.address)
    || normalizeProfileValue(form.postalCode) !== normalizeProfileValue(savedForm.postalCode)
    || (form.bio ?? "") !== (savedForm.bio ?? "")
    || normalizeProfileValue(form.websiteUrl) !== normalizeProfileValue(savedForm.websiteUrl)
    || normalizeProfileValue(form.linkedinUrl) !== normalizeProfileValue(savedForm.linkedinUrl)
  );

  const userName = form.name.trim() || user?.name?.trim() || "—";
  const avatarName = form.name.trim() || user?.name || "";
  async function saveSettlementAccount() {
    const iban = normalizeIranIban(settlementIbanDraft);
    if (!isValidIranIban(iban)) {
      showDashboardToast({ type: "error", title: "شماره شبا معتبر نیست", description: "شماره شبا باید با IR شروع شود و ۲۴ رقم معتبر داشته باشد." });
      return;
    }
    const accountHolderName = settlementAccountHolderDraft.trim().replace(/\s+/g, " ");
    if (accountHolderName.length < 3 || /\d/.test(accountHolderName)) {
      showDashboardToast({ type: "error", title: "نام صاحب حساب کامل نیست", description: "نام صاحب حساب را بدون عدد و مطابق حساب بانکی وارد کن." });
      return;
    }
    setSettlementBusy(true);
    try {
      const response = await fetch("/api/me/settlement-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ iban, accountHolderName }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok) {
        showDashboardToast({ type: "error", title: "حساب تسویه ذخیره نشد", description: payload.message || "چند لحظه بعد دوباره تلاش کن." });
        return;
      }
      setSettlementAccount({ iban: payload.iban || iban, maskedIban: payload.maskedIban || "", accountHolderName: payload.accountHolderName || accountHolderName, status: payload.status || "pending" });
      setSettlementIbanDraft(payload.iban || iban);
      setSettlementAccountHolderDraft(payload.accountHolderName || accountHolderName);
      showDashboardToast({ type: "success", title: "حساب تسویه ثبت شد", description: payload.message || "شماره شبا برای بررسی ارسال شد." });
    } catch {
      showDashboardToast({ type: "error", title: "حساب تسویه ذخیره نشد", description: "اتصال را بررسی کن و دوباره تلاش کن." });
    } finally {
      setSettlementBusy(false);
    }
  }

  function handleCreatorVerificationAction() {
    if (creatorVerificationBusy || creatorVerification.state === "loading") return;

    const missing = creatorVerification.missing;
    if (missing.length) {
      if (missing.includes("تأیید ایمیل")) {
        setEmailFeedback(null);
        setEmailDraft(user?.email ?? "");
        setEmailStep("idle");
        setEmailCode("");
        setEmailExpiresAt(null);
        setEmailResendAt(null);
        setEmailModalOpen(true);
        return;
      }

      selectSettingsTab("profile");
      window.requestAnimationFrame(() => {
        profileSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      showDashboardToast({
        type: "info",
        title: "ابتدا اطلاعات حساب را کامل کن",
        description: `باقی‌مانده: ${missing.join("، ")}`,
      });
      return;
    }

    void requestCreatorVerification();
  }

  async function requestCreatorVerification() {
    if (creatorVerificationBusy || creatorVerification.missing.length) return;
    setCreatorVerificationBusy(true);
    try {
      const response = await fetch("/api/me/creator-verification", {
        method: "POST",
        credentials: "include",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok) {
        const missing = Array.isArray(payload.missing)
          ? payload.missing.filter((item: unknown): item is string => typeof item === "string")
          : [];
        setCreatorVerification((current) => ({ ...current, missing }));
        if (missing.includes("تأیید ایمیل")) setEmailModalOpen(true);
        showDashboardToast({
          type: "error",
          title: payload.title || "درخواست ارسال نشد",
          description: payload.message || "اطلاعات حساب را کامل کن و دوباره تلاش کن.",
        });
        return;
      }
      setCreatorVerification({
        state: payload.state || "pending",
        missing: [],
      });
      showDashboardToast({
        type: "success",
        title: payload.state === "verified" ? "احراز سازنده تأیید شده" : "درخواست احراز ارسال شد",
        description: payload.message,
      });
    } catch {
      showDashboardToast({
        type: "error",
        title: "درخواست ارسال نشد",
        description: "اتصال را بررسی کن و دوباره تلاش کن.",
      });
    } finally {
      setCreatorVerificationBusy(false);
    }
  }

  async function loadActiveSessions() {
    if (sessionsLoading) return;
    setSessionsLoading(true);
    try {
      const response = await fetch("/api/me/security/sessions", { credentials: "include" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok || !Array.isArray(payload.sessions)) {
        throw new Error(payload.message || "نشست‌های فعال دریافت نشدند.");
      }
      setActiveSessions(
        payload.sessions.filter((session: unknown): session is AccountSession => {
          if (!session || typeof session !== "object") return false;
          const row = session as Partial<AccountSession>;
          return typeof row.id === "string" && typeof row.current === "boolean";
        }),
      );
      setSelectedSessionIds([]);
    } catch (error) {
      showDashboardToast({
        type: "error",
        title: "نشست‌ها دریافت نشدند",
        description: error instanceof Error ? error.message : "دوباره تلاش کن.",
      });
      setActiveSessions([]);
    } finally {
      setSessionsLoading(false);
    }
  }

  async function loadPasswordState() {
    try {
      const response = await fetch("/api/me/security/password", { credentials: "include", cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok) {
        setPasswordState({
          status: "unavailable",
          hasPassword: false,
          changedAt: null,
          note: typeof payload.message === "string" ? payload.message : "وضعیت رمز عبور دریافت نشد. کمی بعد دوباره تلاش کن.",
        });
        return;
      }
      setPasswordState({
        status: payload.schemaReady === false ? "unavailable" : "ready",
        hasPassword: Boolean(payload.hasPassword),
        changedAt: typeof payload.changedAt === "string" ? payload.changedAt : null,
        note: typeof payload.message === "string" ? payload.message : "",
      });
    } catch {
      setPasswordState({
        status: "unavailable",
        hasPassword: false,
        changedAt: null,
        note: "وضعیت رمز عبور دریافت نشد. اتصال را بررسی کن.",
      });
    }
  }

  function openPasswordEditor() {
    setPasswordForm({ current: "", next: "", confirm: "" });
    setPasswordVisible(false);
    setPasswordFeedback(null);
    setPasswordModalOpen(true);
    void loadPasswordState();
  }

  function closePasswordEditor() {
    if (passwordBusy) return;
    setPasswordModalOpen(false);
    setPasswordForm({ current: "", next: "", confirm: "" });
    setPasswordVisible(false);
    setPasswordFeedback(null);
  }

  function openSessionManager() {
    setSessionModalOpen(true);
    setSelectedSessionIds([]);
    void loadActiveSessions();
  }

  function toggleSessionSelection(sessionId: string) {
    setSelectedSessionIds((current) =>
      current.includes(sessionId)
        ? current.filter((value) => value !== sessionId)
        : [...current, sessionId],
    );
  }

  async function revokeSelectedSessions() {
    if (sessionActionBusy || selectedSessionIds.length === 0) return;
    setSessionActionBusy(true);
    try {
      const response = await fetch("/api/me/security/sessions", {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionIds: selectedSessionIds }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok) {
        throw new Error(payload.message || "خروج دستگاه‌ها انجام نشد.");
      }
      const removed = new Set(selectedSessionIds);
      setActiveSessions((current) => current.filter((session) => !removed.has(session.id)));
      setSelectedSessionIds([]);
      showDashboardToast({
        type: "success",
        title: "دسترسی دستگاه قطع شد",
        description: payload.message,
      });
    } catch (error) {
      showDashboardToast({
        type: "error",
        title: "عملیات انجام نشد",
        description: error instanceof Error ? error.message : "دوباره تلاش کن.",
      });
    } finally {
      setSessionActionBusy(false);
    }
  }

  async function submitPasswordChange() {
    if (passwordBusy) return;
    const requiresCurrent = passwordState.hasPassword;
    if (requiresCurrent && !passwordForm.current) {
      setPasswordFeedback({ type: "error", text: "رمز فعلی را وارد کن." });
      return;
    }
    const validation = validatePasswordPolicy(passwordForm.next);
    if (!validation.ok) {
      setPasswordFeedback({ type: "error", text: validation.message });
      return;
    }
    if (passwordForm.next.normalize("NFKC") !== passwordForm.confirm.normalize("NFKC")) {
      setPasswordFeedback({ type: "error", text: "تکرار رمز عبور با رمز جدید یکسان نیست." });
      return;
    }

    setPasswordBusy(true);
    setPasswordFeedback(null);
    try {
      const response = await fetch("/api/me/security/password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(requiresCurrent ? { currentPassword: passwordForm.current } : {}),
          password: passwordForm.next,
          confirmPassword: passwordForm.confirm,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok) {
        setPasswordFeedback({ type: "error", text: typeof payload.message === "string" ? payload.message : "تغییر رمز عبور انجام نشد." });
        return;
      }
      if (typeof payload.redirectTo === "string" && payload.redirectTo.startsWith("/")) {
        window.location.assign(payload.redirectTo);
        return;
      }
      setPasswordModalOpen(false);
      setPasswordForm({ current: "", next: "", confirm: "" });
      setPasswordVisible(false);
      showDashboardToast({
        type: "success",
        title: requiresCurrent ? "رمز عبور تغییر کرد" : "رمز عبور تعیین شد",
        description: typeof payload.message === "string" ? payload.message : undefined,
      });
      await loadPasswordState();
    } catch {
      setPasswordFeedback({ type: "error", text: "ارتباط با سرور برقرار نشد. دوباره تلاش کن." });
    } finally {
      setPasswordBusy(false);
    }
  }

  async function saveProfile(extra?: { avatar?: string }) {
    if (saving) return false;
    if (!extra?.avatar && (creatorLinksLoading || creatorLinksError)) {
      showDashboardToast({ type: "error", title: "لینک‌های سازنده دریافت نشد", description: "ابتدا دریافت لینک‌ها را دوباره امتحان کن." });
      return false;
    }
    if (!extra?.avatar && form.websiteUrl.trim() && !normalizePublicHttpUrl(form.websiteUrl)) {
      showDashboardToast({ type: "error", title: "وب‌سایت معتبر نیست", description: "یک آدرس عمومی معتبر وارد کن." });
      document.getElementById("account-creator-website")?.focus();
      return false;
    }
    if (!extra?.avatar && form.linkedinUrl.trim() && !normalizePublicSocialUrl("linkedin", form.linkedinUrl)) {
      showDashboardToast({ type: "error", title: "لینکدین معتبر نیست", description: "لینک باید متعلق به linkedin.com باشد." });
      document.getElementById("account-creator-linkedin")?.focus();
      return false;
    }
    if (form.address.trim().length > 0 && form.address.trim().length < 10) {
      showDashboardToast({ type: "error", title: "نشانی کامل نیست", description: "برای نشانی دست‌کم ۱۰ نویسه وارد کن." });
      document.getElementById("account-shipping-address")?.focus();
      return false;
    }
    if (form.postalCode && !/^\d{10}$/.test(form.postalCode)) {
      showDashboardToast({ type: "error", title: "کد پستی معتبر نیست", description: "کد پستی باید ۱۰ رقم باشد." });
      document.getElementById("account-postal-code")?.focus();
      return false;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: form.name,
          username: form.username,
          city: formatIranLocation(form.province, form.city),
          address: form.address,
          postalCode: form.postalCode,
          bio: form.bio,
          ...(!extra?.avatar ? { websiteUrl: form.websiteUrl, linkedinUrl: form.linkedinUrl } : {}),
          ...extra,
        }),
      });
      const data = await res.json().catch(() => ({})) as { ok?: boolean; message?: string; error?: string; user?: typeof user; creatorLinks?: { websiteUrl: string; linkedinUrl: string } };
      if (!res.ok || data.ok === false || !data.user) {
        const message = data.message || data.error || "ذخیره توسط سرور تأیید نشد.";
        showDashboardToast({
          type: "error",
          title: "ذخیره پروفایل ناموفق بود",
          description: message,
        });
        return false;
      }
      const savedUser = data.user;
      if (savedUser) {
        const savedLocation = parseIranLocation(savedUser.city);
        const nextForm = {
          name: savedUser.name ?? "",
          username: savedUser.username ?? "",
          province: savedLocation.province,
          city: savedLocation.city,
          address: savedUser.address ?? "",
          postalCode: savedUser.postalCode ?? "",
          bio: savedUser.bio ?? "",
          websiteUrl: data.creatorLinks?.websiteUrl ?? form.websiteUrl,
          linkedinUrl: data.creatorLinks?.linkedinUrl ?? form.linkedinUrl,
        };
        setForm((current) => ({ ...current, ...nextForm }));
        setSavedForm((current) => ({ ...current, ...nextForm }));
        if (typeof savedUser.avatar === "string" && savedUser.avatar.trim()) {
          const savedAvatar = savedUser.avatar.trim();
          const isUrl = savedAvatar.startsWith("/") || savedAvatar.startsWith("http") || savedAvatar.startsWith("data:");
          if (isUrl) {
            setUploadedAvatar(savedAvatar);
          } else {
            const readyAvatarId = normalizeReadyAvatarId(savedAvatar);
            if (readyAvatarId) {
              setSelectedAvatarId(readyAvatarId);
              setUploadedAvatar(null);
            }
          }
        }
      }
      showDashboardToast({ type: "success", title: "پروفایل ذخیره شد" });
      await refresh();
      if (!extra?.avatar && returnToPublicProfile && !isPublicProfileUsernameReady(user?.username) && isPublicProfileUsernameReady(savedUser?.username)) {
        window.location.assign(returnToPublicProfile);
      }
      return true;
    } catch {
      const message = "ذخیره ناموفق بود. اتصال را بررسی کن.";
      showDashboardToast({
        type: "error",
        title: "ذخیره پروفایل ناموفق بود",
        description: message,
      });
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function requestEmailVerification() {
    if (emailRequestInFlightRef.current) return;

    const normalizedEmail = emailDraft.trim().toLowerCase();
    setEmailFeedback(null);
    if (!normalizedEmail) {
      setEmailFeedback({
        title: "ایمیل را وارد کن",
        message: "برای دریافت کد، ابتدا آدرس ایمیل را کامل وارد کن.",
      });
      return;
    }

    emailRequestInFlightRef.current = true;
    setEmailBusy(true);
    try {
      const res = await fetch("/api/auth/email/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: normalizedEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const feedback = emailFeedbackFromPayload(
          data,
          "کد ارسال نشد",
          "در ارسال ایمیل مشکلی پیش آمد.",
        );
        setEmailFeedback(feedback);
        showDashboardToast({
          type: "error",
          title: feedback.title,
          description: feedback.message,
        });
        return;
      }
      if (data.alreadyVerified) {
        setEmailStep("idle");
        setEmailCode("");
        setEmailExpiresAt(null);
        setEmailResendAt(null);
        setEmailModalOpen(false);
        await refresh();
        showDashboardToast({ type: "success", title: "این ایمیل قبلاً تأیید شده است" });
        return;
      }

      const now = Date.now();
      const expiresIn = Math.max(60, Number(data.expiresIn) || 90);
      const resendAfter = Math.max(1, Number(data.resendAfter) || 90);
      setEmailDraft(normalizedEmail);
      setEmailStep("code");
      setEmailCode(typeof data.devCode === "string" ? data.devCode : "");
      setEmailExpiresAt(now + expiresIn * 1000);
      setEmailResendAt(now + resendAfter * 1000);
      setEmailClock(now);
      showDashboardToast({
        type: "success",
        title: "کد تأیید ارسال شد",
        description: `کد پنج‌رقمی به ${normalizedEmail} فرستاده شد.`,
      });
    } catch {
      const feedback = {
        title: "ارتباط برقرار نشد",
        message: "به سرور دسترسی نداریم.",
        suggestion: "اتصال اینترنت را بررسی کن و دوباره تلاش کن.",
      };
      setEmailFeedback(feedback);
      showDashboardToast({
        type: "error",
        title: feedback.title,
        description: feedback.message,
      });
    } finally {
      emailRequestInFlightRef.current = false;
      setEmailBusy(false);
    }
  }

  async function verifyAndLinkEmail() {
    const normalizedCode = normalizeEmailOtpInput(emailCode);
    setEmailFeedback(null);
    if (normalizedCode.length !== 5) {
      setEmailFeedback({
        title: "کد کامل نیست",
        message: "کد پنج‌رقمی ارسال‌شده به ایمیل را وارد کن.",
      });
      return;
    }

    setEmailBusy(true);
    try {
      const res = await fetch("/api/auth/email/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: emailDraft.trim().toLowerCase(), code: normalizedCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const feedback = emailFeedbackFromPayload(
          data,
          "ثبت ایمیل انجام نشد",
          "نتوانستیم ایمیل را ثبت کنیم.",
        );
        setEmailFeedback(feedback);
        showDashboardToast({
          type: "error",
          title: feedback.title,
          description: feedback.message,
        });
        return;
      }

      setEmailStep("idle");
      setEmailCode("");
      setEmailExpiresAt(null);
      setEmailResendAt(null);
      setEmailFeedback(null);
      setEmailModalOpen(false);
      await refresh();
      showDashboardToast({
        type: "success",
        title: "ایمیل تأیید شد",
        description: "ایمیل با موفقیت به حساب کاربری متصل شد.",
      });
    } catch {
      const feedback = {
        title: "ارتباط برقرار نشد",
        message: "به سرور دسترسی نداریم.",
        suggestion: "اتصال اینترنت را بررسی کن و دوباره تلاش کن.",
      };
      setEmailFeedback(feedback);
      showDashboardToast({
        type: "error",
        title: feedback.title,
        description: feedback.message,
      });
    } finally {
      setEmailBusy(false);
    }
  }

  const emailSecondsLeft = emailExpiresAt
    ? Math.max(0, Math.ceil((emailExpiresAt - emailClock) / 1000))
    : 0;
  const emailResendSecondsLeft = emailResendAt
    ? Math.max(0, Math.ceil((emailResendAt - emailClock) / 1000))
    : 0;
  const emailCodeExpired = emailStep === "code" && emailSecondsLeft === 0;
  const canResendEmailCode = emailStep === "code" && emailResendSecondsLeft === 0;

  function editPendingEmail() {
    setEmailStep("idle");
    setEmailCode("");
    setEmailExpiresAt(null);
    setEmailResendAt(null);
    setEmailFeedback(null);
  }

  const saveSelectedAvatar = async (avatar: string) => {
    if (avatarSaving) return false;
    const normalizedReadyId = normalizeReadyAvatarId(avatar);
    const avatarValue = normalizedReadyId ?? avatar.trim();
    if (!avatarValue) return false;

    setAvatarSaving(true);
    try {
      const response = await fetch("/api/auth/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ avatar: avatarValue }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        showDashboardToast({
          type: "error",
          title: "ذخیره آواتار ناموفق بود",
          description: data.message || "نتوانستیم تصویر پروفایل را ذخیره کنیم.",
        });
        return false;
      }

      const savedAvatar = typeof data.user?.avatar === "string"
        ? data.user.avatar.trim()
        : avatarValue;
      const isUrl = savedAvatar.startsWith("/") || savedAvatar.startsWith("http") || savedAvatar.startsWith("data:");
      if (isUrl) {
        setUploadedAvatar(savedAvatar);
      } else {
        const savedReadyId = normalizeReadyAvatarId(savedAvatar);
        if (!savedReadyId) return false;
        setSelectedAvatarId(savedReadyId);
        setUploadedAvatar(null);
      }
      showDashboardToast({ type: "success", title: "آواتار ذخیره شد" });
      await refresh();
      return true;
    } catch {
      showDashboardToast({
        type: "error",
        title: "ذخیره آواتار ناموفق بود",
        description: "اتصال اینترنت را بررسی کن و دوباره تلاش کن.",
      });
      return false;
    } finally {
      setAvatarSaving(false);
    }
  };

  // عکس برش‌خورده فقط بارگذاری و برای پیش‌نمایش آماده می‌شود؛
  // اتصال آن به حساب بعد از زدن دکمه «ذخیره آواتار» انجام می‌شود.
  const uploadCroppedAvatar = async (blob: Blob) => {
    const formData = new FormData();
    formData.append("file", new File([blob], "avatar.jpg", { type: "image/jpeg" }));
    formData.append("kind", "image");
    formData.append("usage", "avatar");
    formData.append("entityType", "user");
    formData.append("entityId", "self");
    try {
      const response = await uploadManagedMedia(formData);
      const data = await response.json().catch(() => ({}));
      if (!response.ok || typeof data.url !== "string") {
        showDashboardToast({
          type: "error",
          title: "آپلود آواتار ناموفق بود",
          description: data.message || "نتوانستیم تصویر را بارگذاری کنیم.",
        });
        return null;
      }
      return data.url as string;
    } catch {
      showDashboardToast({
        type: "error",
        title: "آپلود آواتار ناموفق بود",
        description: "اتصال اینترنت را بررسی کن و دوباره تلاش کن.",
      });
      return null;
    }
  };

  const completion = user?.profileCompletion ?? 0;
  const creatorVerificationLabel = creatorVerification.state === "verified"
    ? "تأیید شده"
    : creatorVerification.state === "pending"
      ? "در حال بررسی"
      : creatorVerification.state === "rejected"
        ? "نیازمند اصلاح"
        : creatorVerification.state === "loading"
          ? "در حال دریافت"
          : "شروع نشده";
  const creatorVerificationDescription = creatorVerification.state === "verified"
    ? "امکان ثبت همراهی مالی برای این حساب فعال است."
    : creatorVerification.state === "pending"
      ? "درخواستت برای بررسی مدیر ارسال شده است."
      : creatorVerification.missing.length
        ? `باقی‌مانده: ${creatorVerification.missing.join("، ")}`
        : "برای ثبت همراهی مالی، درخواست احراز سازنده را ارسال کن.";
  const creatorVerificationTone: Tone = creatorVerification.state === "verified"
    ? "emerald"
    : creatorVerification.state === "rejected"
      ? "orange"
      : "violet";
  const creatorVerificationActionLabel = creatorVerification.state === "verified"
    ? "تأیید شده"
    : creatorVerification.state === "pending"
      ? "در حال بررسی"
      : creatorVerification.missing.includes("تأیید ایمیل")
        ? "تأیید ایمیل"
        : creatorVerification.missing.length
          ? "تکمیل اطلاعات"
          : creatorVerification.state === "rejected"
            ? "ارسال دوباره"
            : "ارسال درخواست";
  const passwordStatusLabel = passwordState.status === "loading"
    ? "در حال بررسی"
    : passwordState.status === "unavailable"
      ? "در دسترس نیست"
      : passwordState.hasPassword
        ? "فعال"
        : "تعیین‌نشده";
  const passwordRowDescription = passwordState.status === "unavailable"
    ? passwordState.note || "موقتاً در دسترس نیست."
    : passwordState.hasPassword
      ? formatPasswordChangedAt(passwordState.changedAt) || "ورود با رمز فعال است."
      : "برای ورود با رمز، یک رمز تعیین کن.";
  const trustItems = [
    {
      title: "تکمیل پروفایل",
      description: "نام، ایمیل، شهر، بیو و آواتار.",
      status: `${toFa(completion)}٪`,
      tone: (completion >= 80
        ? "emerald"
        : completion >= 40
          ? "violet"
          : "orange") as Tone,
      icon: User,
    },
    {
      // ورود با کد پیامکی خود شماره را تأیید می‌کند؛ حسابی که با ایمیل ساخته شده
      // شمارهٔ تأییدشده ندارد و نباید «تأیید شده» ببیند.
      title: "موبایل",
      description: user?.phoneVerifiedAt ? "ورود پیامکی فعال است." : "شماره موبایل را با کد تأیید کن.",
      status: user?.phoneVerifiedAt ? "تأیید شده" : "اقدام لازم",
      tone: (user?.phoneVerifiedAt ? "emerald" : "orange") as Tone,
      icon: CheckCircle2,
    },
    {
      title: "ایمیل",
      description: user?.emailVerifiedAt
        ? `ایمیل تأییدشده: ${user.email}`
        : "ایمیل را با کد تأیید کن.",
      status: user?.emailVerifiedAt ? "تأیید شده" : "اقدام لازم",
      tone: (user?.emailVerifiedAt ? "emerald" : "orange") as Tone,
      icon: Mail,
    },
    {
      title: "احراز سازنده",
      description: creatorVerificationDescription,
      status: creatorVerificationLabel,
      tone: creatorVerificationTone,
      icon: ShieldCheck,
    },
  ];

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString("fa-IR", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "—";
  const lastLogin = user?.lastLoginAt
    ? new Date(user.lastLoginAt).toLocaleString("fa-IR", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
  const accountStats = [
    {
      label: "شناسه حساب",
      value: user ? `RVJ-${user.id.slice(-6).toUpperCase()}` : "—",
    },
    { label: "عضویت", value: memberSince },
    { label: "آخرین ورود", value: lastLogin },
    { label: "مرورگر فعال", value: device },
  ];

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="تنظیمات و اعتماد"
        title="حساب من"
        subtitle="پروفایل، امنیت و فعالیت‌های حسابت را یک‌جا مدیریت کن."
        icon={Settings}
      />

      {returnToPublicProfile ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[22px] border border-violet-200 bg-violet-50 p-4">
          <p className="text-xs font-bold leading-6 text-violet-800">پس از ثبت نام کاربری می‌توانی انتشار پروفایل عمومی را ادامه بدهی.</p>
          <Link href={returnToPublicProfile} className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-xs font-black text-violet-700 no-underline">بازگشت به هویت عمومی</Link>
        </div>
      ) : null}
      <nav
        className="dashboard-card overflow-hidden p-2 sm:p-3"
        role="tablist"
        aria-label="بخش‌های تنظیمات حساب"
      >
        <div className="grid gap-2 sm:grid-cols-3">
          {ACCOUNT_SETTINGS_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeSettingsTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`account-settings-tab-${tab.id}`}
                aria-selected={active}
                aria-controls={`account-settings-panel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                ref={(node) => { settingsTabRefs.current[tab.id] = node; }}
                onClick={() => selectSettingsTab(tab.id)}
                onKeyDown={(event) => handleSettingsTabKeyDown(event, tab.id)}
                className={cn(
                  "flex min-h-[76px] cursor-pointer items-center gap-3 rounded-[22px] px-4 py-3 text-right transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none",
                  active
                    ? "bg-gradient-to-l from-violet-700 to-purple-500 text-white shadow-[0_14px_34px_rgba(109,40,217,0.22)]"
                    : "border border-violet-100 bg-white text-slate-700 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_10px_28px_rgba(76,29,149,0.08)] active:translate-y-0 motion-reduce:hover:translate-y-0",
                )}
              >
                <span className={cn(
                  "grid h-11 w-11 shrink-0 place-items-center rounded-2xl",
                  active ? "bg-white/15 text-white" : "bg-violet-50 text-violet-700",
                )}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-black">{tab.label}</span>
                  <span className={cn("mt-1 block truncate text-[11px] font-bold", active ? "text-white/75" : "text-slate-400")}>
                    {tab.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {activeSettingsTab === "profile" ? (
        <section
          id="account-settings-panel-profile"
          role="tabpanel"
          aria-labelledby="account-settings-tab-profile"
          tabIndex={0}
          className="grid items-start gap-5 outline-none xl:grid-cols-[minmax(0,1fr)_390px]"
        >
          <div className="space-y-5">
          <div ref={profileSectionRef}>
            <SectionShell
              title="اطلاعات پروفایل"
            subtitle="این اطلاعات در حساب سازنده و بخش‌های عمومی نمایش داده می‌شود."
            icon={User}
          >
            <div className="space-y-5">
              <div className="flex flex-col items-center gap-4 rounded-[1.75rem] border border-violet-100 bg-white p-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-right">
                <div className="flex flex-col items-center gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setAvatarModalOpen(true)}
                    className="group relative grid h-20 w-20 shrink-0 place-items-center overflow-visible rounded-[28px] text-lg shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition hover:-translate-y-1"
                    aria-label="انتخاب تصویر پروفایل"
                  >
                    <IdentityAvatar
                      avatar={uploadedAvatar ?? selectedAvatarId}
                      name={avatarName}
                      plusBadge={user?.plusBadge === true}
                      className="absolute inset-0 h-full w-full"
                      avatarClassName="rounded-[28px] text-lg"
                      imgClassName={
                        uploadedAvatar
                          ? "h-full w-full object-cover"
                          : "h-full w-full object-contain p-2.5"
                      }
                    />
                    <span className="absolute bottom-1.5 left-1.5 z-10 grid h-7 w-7 place-items-center rounded-full bg-white/95 text-violet-700 shadow-lg transition group-hover:scale-110">
                      <Pencil className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <div>
                    <h3 className="text-lg font-black text-slate-950">
                      {userName}
                    </h3>
                    <p
                      className="mt-1 text-xs font-bold text-slate-500"
                      dir="ltr"
                    >
                      {user?.maskedPhone ?? "—"}
                    </p>
                    <div className="mt-3 inline-flex items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      حساب فعال و تأیید شده
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(true)}
                  className="rounded-2xl bg-violet-50 px-4 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-100"
                >
                  تغییر تصویر
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <EditableField
                  label="نام نمایشی"
                  icon={User}
                  value={form.name}
                  onChange={(v) => setForm((f) => ({ ...f, name: v }))}
                  placeholder="نام و نام خانوادگی"
                />
                <EditableField
                  label="نام کاربری"
                  icon={AtSign}
                  value={form.username}
                  onChange={(v) => setForm((f) => ({ ...f, username: v }))}
                  placeholder="username"
                  dir="ltr"
                />
                <EmailAccountField
                  email={user?.email}
                  verified={Boolean(user?.emailVerifiedAt && user.email)}
                  onClick={() => {
                    setEmailFeedback(null);
                    if (emailStep === "idle") setEmailDraft(user?.email ?? "");
                    setEmailModalOpen(true);
                  }}
                />
                <AccountPhoneField
                  key={user?.id ?? "account"}
                  phone={user?.maskedPhone}
                  verified={Boolean(user?.phoneVerifiedAt)}
                  onVerified={refresh}
                />
                <BeautifulLocationSelect
                  label="استان"
                  icon={MapPin}
                  value={form.province}
                  options={IRAN_PROVINCES}
                  placeholder="استان را انتخاب کن"
                  onChange={(province) =>
                    setForm((current) => ({ ...current, province, city: "" }))
                  }
                />
                <BeautifulLocationSelect
                  label="شهر"
                  icon={Globe2}
                  value={form.city}
                  options={citiesForProvince(form.province)}
                  placeholder={form.province ? "شهر را انتخاب کن" : "ابتدا استان را انتخاب کن"}
                  disabled={!form.province}
                  onChange={(city) => setForm((current) => ({ ...current, city }))}
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <EditableField
                  id="account-creator-website"
                  label="وب‌سایت یا سامانه سازنده"
                  icon={Globe2}
                  value={form.websiteUrl}
                  onChange={(value) => setForm((current) => ({ ...current, websiteUrl: value }))}
                  placeholder="https://example.com"
                  dir="ltr"
                  type="url"
                  maxLength={500}
                  disabled={creatorLinksLoading || creatorLinksError}
                />
                <EditableField
                  id="account-creator-linkedin"
                  label="لینکدین سازنده"
                  icon={ExternalLink}
                  value={form.linkedinUrl}
                  onChange={(value) => setForm((current) => ({ ...current, linkedinUrl: value }))}
                  placeholder="https://www.linkedin.com/in/username"
                  dir="ltr"
                  type="url"
                  maxLength={500}
                  disabled={creatorLinksLoading || creatorLinksError}
                />
              </div>
              {creatorLinksLoading ? (
                <p className="text-xs font-bold text-slate-500">در حال دریافت لینک‌های سازنده…</p>
              ) : creatorLinksError ? (
                <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-rose-700">
                  <span>دریافت لینک‌های سازنده ناموفق بود.</span>
                  <button type="button" className="cursor-pointer rounded-xl bg-rose-50 px-3 py-2 hover:bg-rose-100" onClick={() => setCreatorLinksReload((n) => n + 1)}>تلاش دوباره</button>
                </div>
              ) : (
                <p className="text-xs font-semibold leading-6 text-slate-500">این لینک‌ها در صفحه عمومی سازنده نمایش داده می‌شوند. نمایش لینکدین تابع وضعیت انتشار پروفایل عمومی است.</p>
              )}

              <div className="grid gap-4">
                <label className="block text-right">
                  <span className="mb-2 block text-sm font-black text-slate-700">نشانی</span>
                  <textarea
                    id="account-shipping-address"
                    aria-invalid={Boolean(form.address.trim() && form.address.trim().length < 10)}
                    aria-describedby={form.address.trim() && form.address.trim().length < 10 ? "account-shipping-address-error" : undefined}
                    dir="rtl"
                    value={form.address}
                    onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                    maxLength={800}
                    rows={3}
                    placeholder="خیابان، کوچه، پلاک، واحد و توضیحات تکمیلی"
                    className="min-h-[112px] w-full resize-none rounded-[24px] border border-violet-100 bg-white p-4 text-sm font-semibold leading-8 text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                  />
                  {form.address.trim() && form.address.trim().length < 10 ? <span id="account-shipping-address-error" className="mt-1 block text-xs font-bold text-rose-700">نشانی را کامل‌تر وارد کن (حداقل ۱۰ نویسه).</span> : null}
                </label>
                <label className="block w-full text-right">
                  <span className="mb-2 block text-sm font-black text-slate-700">کد پستی</span>
                  <input
                    id="account-postal-code"
                    aria-invalid={Boolean(form.postalCode && !/^\d{10}$/.test(form.postalCode))}
                    aria-describedby={form.postalCode && !/^\d{10}$/.test(form.postalCode) ? "account-postal-code-error" : undefined}
                    dir="ltr"
                    inputMode="numeric"
                    value={form.postalCode}
                    onChange={(event) => setForm((current) => ({ ...current, postalCode: toEnglishDigits(event.target.value).replace(/\D/g, "").slice(0, 10) }))}
                    maxLength={10}
                    placeholder="کد پستی ۱۰ رقمی"
                    className="h-[58px] w-full rounded-[20px] border border-violet-100 bg-white px-4 text-left text-sm font-black text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                  />
                  {form.postalCode && !/^\d{10}$/.test(form.postalCode) ? <span id="account-postal-code-error" className="mt-1 block text-xs font-bold text-rose-700">کد پستی باید ۱۰ رقم باشد.</span> : null}
                </label>
              </div>

              <label className="block text-right">
                <span className="mb-2 block text-sm font-black text-slate-700">
                  معرفی کوتاه
                </span>
                <textarea
                  dir="rtl"
                  value={form.bio}
                  onChange={(event) =>
                    setForm((f) => ({ ...f, bio: event.target.value }))
                  }
                  maxLength={400}
                  placeholder="چند جمله درباره خودت بنویس..."
                  className="min-h-[126px] w-full resize-none rounded-[24px] border border-violet-100 bg-white p-4 text-sm font-semibold leading-8 text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                />
              </label>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => saveProfile()}
                  disabled={saving || !isProfileDirty}
                  className="group relative min-h-[52px] flex-1 overflow-hidden rounded-[20px] bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition hover:-translate-y-0.5 disabled:opacity-60"
                >
                  <span className="relative">
                    {saving ? "در حال ذخیره..." : "ذخیره تغییرات"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setForm(savedForm)}
                  disabled={!isProfileDirty || saving}
                  className="min-h-[52px] flex-1 rounded-[20px] border border-violet-100 bg-white text-sm font-black text-slate-600 transition hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:bg-white disabled:hover:text-slate-600"
                >
                  لغو تغییرات
                </button>
              </div>
            </div>
            </SectionShell>
          </div>
          </div>
          <div className="space-y-5">
          <SectionShell
            title="خلاصه حساب"
            subtitle="اطلاعات کاربردی برای اعتماد و امنیت."
            icon={ShieldCheck}
          >
            <div className="space-y-3">
              {accountStats.map((item) => (
                <div
                  key={item.label}
                  className="rounded-3xl border border-violet-100 bg-white p-4"
                >
                  <p className="text-xs font-bold text-slate-500">
                    {item.label}
                  </p>
                  <p className="mt-2 text-sm font-black leading-6 text-slate-950">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
          </SectionShell>
          </div>
        </section>
      ) : null}

      {activeSettingsTab === "security" ? (
        <section
          id="account-settings-panel-security"
          role="tabpanel"
          aria-labelledby="account-settings-tab-security"
          tabIndex={0}
          className="grid items-start gap-5 outline-none xl:grid-cols-[minmax(0,1fr)_390px]"
        >
          <div className="space-y-5">
          <SectionShell
            title="امنیت و احراز"
            subtitle="رمز عبور، احراز سازنده و دستگاه‌های فعال."
            icon={LockKeyhole}
          >
            <div className="space-y-3">
              <div id="account-password-card" className="space-y-2">
                <SettingsActionRow
                  title="رمز عبور"
                  desc={passwordRowDescription}
                  status={passwordStatusLabel}
                  actionLabel={passwordState.hasPassword ? "تغییر رمز" : "تعیین رمز"}
                  onAction={openPasswordEditor}
                  busy={passwordState.status === "loading"}
                  disabled={passwordState.status === "unavailable"}
                  icon={KeyRound}
                />
                {/* حساب بدون رمز چیزی برای بازیابی ندارد. */}
                {passwordState.status === "ready" && passwordState.hasPassword ? (
                  <p className="px-1 text-[11px] font-bold leading-6 text-slate-400">
                    <Link href="/auth/password/forgot" className="font-black text-violet-700 underline-offset-4 hover:underline">
                      بازیابی رمز عبور با کد پیامکی یا ایمیل
                    </Link>
                  </p>
                ) : null}
              </div>
              <SettingsActionRow
                title="احراز سازنده"
                desc={creatorVerificationDescription}
                status={creatorVerificationLabel}
                actionLabel={creatorVerificationActionLabel}
                onAction={handleCreatorVerificationAction}
                busy={creatorVerificationBusy || creatorVerification.state === "loading"}
                disabled={creatorVerification.state === "verified" || creatorVerification.state === "pending"}
                icon={ShieldCheck}
              />
              <div className="rounded-[24px] border border-violet-100 bg-white p-4 shadow-[0_10px_28px_rgba(76,29,149,0.035)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-black text-slate-900">حساب تسویه</p>
                    <p className="mt-1 text-xs font-bold leading-6 text-slate-500">شبا برای تسویهٔ همه همراهی‌ها استفاده می‌شود.</p>
                  </div>
                  <span className={cn("rounded-xl px-2.5 py-1 text-[11px] font-black", settlementAccount.status === "verified" ? "bg-emerald-50 text-emerald-700" : settlementAccount.status === "rejected" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700")}>
                    {settlementAccount.status === "verified" ? "تأیید شده" : settlementAccount.status === "pending" ? "در حال بررسی" : settlementAccount.status === "rejected" ? "نیازمند اصلاح" : settlementAccount.status === "loading" ? "در حال دریافت" : "ثبت نشده"}
                  </span>
                </div>
                <div className="mt-3">
                  <label className="mb-1.5 block text-xs font-black text-slate-600">نام صاحب حساب</label>
                  <input
                    value={settlementAccountHolderDraft}
                    onChange={(event) => setSettlementAccountHolderDraft(event.target.value.slice(0, 120))}
                    maxLength={120}
                    placeholder="نام و نام خانوادگی مطابق حساب بانکی"
                    className="h-12 w-full rounded-2xl border border-violet-100 bg-white px-4 text-sm font-black text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                  />
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    dir="ltr"
                    value={settlementIbanDraft}
                    onChange={(event) => setSettlementIbanDraft(normalizeIranIban(event.target.value))}
                    maxLength={26}
                    placeholder="IR000000000000000000000000"
                    className="h-12 min-w-0 flex-1 rounded-2xl border border-violet-100 bg-white px-4 text-left text-sm font-black text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                  />
                  <button type="button" onClick={() => void saveSettlementAccount()} disabled={settlementBusy || settlementAccount.status === "loading" || (normalizeIranIban(settlementIbanDraft) === settlementAccount.iban && settlementAccountHolderDraft.trim() === settlementAccount.accountHolderName)} className="h-12 rounded-2xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400">
                    {settlementBusy ? "در حال ذخیره…" : settlementAccount.iban ? "ثبت تغییر شبا" : "ثبت شبا"}
                  </button>
                </div>
                {settlementAccount.maskedIban ? <p className="mt-2 text-xs font-bold text-slate-400">شماره ثبت‌شده: <span dir="ltr" className="font-black text-slate-600">{settlementAccount.maskedIban}</span></p> : null}
              </div>
              <SettingsActionRow
                title="دستگاه‌های فعال"
                desc="نشست‌ها را ببین و دسترسی هر دستگاه را جداگانه قطع کن."
                actionLabel="مدیریت نشست‌ها"
                onAction={openSessionManager}
                busy={sessionsLoading}
                icon={LogOut}
              />
            </div>
          </SectionShell>
          </div>
          <div className="space-y-5">
          <SectionShell
            title="وضعیت اعتماد"
            subtitle="مواردی که روی امکان ساخت کمپین، پرداخت و تعامل اثر دارند."
            icon={ShieldCheck}
          >
            <StatusList items={trustItems} />
          </SectionShell>
          </div>
        </section>
      ) : null}

      {activeSettingsTab === "activity" ? (
        <div
          id="account-settings-panel-activity"
          role="tabpanel"
          aria-labelledby="account-settings-tab-activity"
          tabIndex={0}
          className="outline-none"
        >
          <RecentAccountActivityPanel />
        </div>
      ) : null}

      <AccountPasswordModal
        open={passwordModalOpen}
        hasPassword={passwordState.hasPassword}
        currentPassword={passwordForm.current}
        newPassword={passwordForm.next}
        confirmPassword={passwordForm.confirm}
        visible={passwordVisible}
        busy={passwordBusy}
        feedback={passwordFeedback}
        onCurrentPasswordChange={(value) => {
          setPasswordForm((current) => ({ ...current, current: value }));
          setPasswordFeedback(null);
        }}
        onNewPasswordChange={(value) => {
          setPasswordForm((current) => ({ ...current, next: value }));
          setPasswordFeedback(null);
        }}
        onConfirmPasswordChange={(value) => {
          setPasswordForm((current) => ({ ...current, confirm: value }));
          setPasswordFeedback(null);
        }}
        onToggleVisible={() => setPasswordVisible((value) => !value)}
        onClose={closePasswordEditor}
        onSubmit={() => void submitPasswordChange()}
      />

      <ActiveSessionsModal
        open={sessionModalOpen}
        sessions={activeSessions}
        selectedIds={selectedSessionIds}
        loading={sessionsLoading}
        busy={sessionActionBusy}
        onClose={() => {
          if (sessionActionBusy) return;
          setSessionModalOpen(false);
          setSelectedSessionIds([]);
        }}
        onReload={() => void loadActiveSessions()}
        onToggle={toggleSessionSelection}
        onRevoke={() => void revokeSelectedSessions()}
      />

      <EmailVerificationModal
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        emailDraft={emailDraft}
        onEmailDraftChange={(value) => {
          setEmailDraft(value);
          setEmailFeedback(null);
        }}
        emailCode={emailCode}
        onEmailCodeChange={(value) => {
          setEmailCode(value);
          setEmailFeedback(null);
        }}
        step={emailStep}
        busy={emailBusy}
        expiresSeconds={emailSecondsLeft}
        resendSeconds={emailResendSecondsLeft}
        expired={emailCodeExpired}
        canResend={canResendEmailCode}
        feedback={emailFeedback}
        onRequest={() => void requestEmailVerification()}
        onVerify={() => void verifyAndLinkEmail()}
        onEditEmail={editPendingEmail}
      />

      {avatarModalOpen ? (
        <AccountAvatarModal
          selectedAvatarId={selectedAvatarId}
          uploadedAvatar={uploadedAvatar}
          name={avatarName}
          onSaveAvatar={saveSelectedAvatar}
          onUploadCropped={uploadCroppedAvatar}
          onClose={() => setAvatarModalOpen(false)}
          saveBusy={avatarSaving}
        />
      ) : null}
    </div>
  );
}
