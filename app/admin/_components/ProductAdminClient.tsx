"use client";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import Link from "next/link";
import { AdminUserIdTooltip } from "./AdminUserIdTooltip";
import { ResilientImage } from "@/components/media/ResilientImage";
import { AdminAvatarUploadField } from "./AdminAvatarUploadField";
import { AdminProductAudience } from "./AdminProductAudience";
import { ProductViewsPanel } from "./ProductViewsPanel";
import { useRouter } from "next/navigation";
import { Children, isValidElement, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Ban,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock,
  ClipboardList,
  ExternalLink,
  Eye,
  Globe2,
  Heart,
  HelpCircle,
  ImagePlus,
  Images,
  Info,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  Maximize2,
  Minimize2,
  MessageCircle,
  PackagePlus,
  Pause,
  PauseCircle,
  PencilLine,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Trash2,
  Upload,
  UserRound,
  Users,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { Badge, Button, Card, FilterSelect, PageHeader, StatusBadge, cn } from "./AdminPrimitives";
import { AdminPagination } from "./AdminPagination";
import { ProductStatusShortcuts } from "../products/_components/ProductStatusShortcuts";
import { useDebouncedValue } from "../_hooks/useDebouncedValue";
import {
  adminLocalDateTimeToIso as localToIso,
  appendAdminGalleryUrls as appendGalleryUrls,
  parseAdminMediaUrls as parseMediaUrls,
  toAdminLocalDateTime as toLocalInput,
  type AdminGalleryItem as GalleryItem,
} from "../_lib/admin-form-utils";
import { AdminInlineComments } from "./AdminInlineComments";
import { ProductRejectionDialog } from "./ProductRejectionDialog";
import { SquareImageCropper } from "@/components/forms/SquareImageCropper";
import { MEDIA_UPLOAD_RULES, UploadRulesDialog, isProbablyUploadedMediaUrl, mediaFileNameFromUrl, validateUploadFile, type UploadRule } from "@/components/media/UploadRulesDialog";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type ProductBadgeItem = { title: string; description?: string; imageUrl?: string; link?: string; type?: string };
type ProductUpdateItem = { id?: string; title: string; type: string; date: string; description: string };
type ProductFaqItem = { question: string; answer: string };
type UploadKind = "image" | "video" | "document";
type UploadSlot = "icon" | "cover" | "gallery" | "video" | "document" | "badge";
type UploadUsage = "icon" | "cover" | "gallery" | "video" | "document" | "badge";
type ProductCorrectionMode = "keep_published" | "pause_publication";

type Owner = {
  id: string;
  label: string;
  name?: string | null;
  username?: string | null;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
  avatar?: string | null;
  provisionedByAdmin?: boolean;
  claimStatus?: string;
};

type RelatedProductOption = {
  id: string;
  slug: string;
  title: string;
  tagline?: string;
  category?: string;
  coverImage?: string;
  iconImage?: string;
};

type AdminProduct = {
  id: string;
  title: string;
  slug: string;
  tagline: string;
  shortDescription: string;
  description: string;
  category: string;
  kind: string;
  stage: string;
  status: string;
  statusLabel: string;
  draftConsentState?: "pending" | "allowed" | "declined";
  draftConsentEmail?: { status: string; skipReason: string | null } | null;
  rejectionReason?: string;
  riskLevel: string;
  priceType: string;
  priceLabel: string;
  priceAmount: string | number;
  priceNote: string;
  website: string;
  demoUrl: string;
  videoUrl: string;
  iconImage: string;
  coverImage: string;
  gallery: GalleryItem[];
  tags: string[];
  badges: ProductBadgeItem[];
  relatedProducts: string[];
  updates: ProductUpdateItem[];
  faq: ProductFaqItem[];
  problem: string;
  solution: string;
  competitiveAdvantage: string;
  businessModel: string;
  targetMarkets: string;
  relatedLinks: string;
  notes: string;
  allowVotes: boolean;
  allowDiscussions: boolean;
  allowSupport: boolean;
  features: string[];
  suitableFor: string[];
  email: string;
  telegram: string;
  socialNetwork: string;
  socialUrl: string;
  phone: string;
  purchaseUrl: string;
  contactMethods: string[];
  creatorId: string;
  creatorName: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail?: string;
  ownerUsername?: string;
  ownerCity?: string;
  ownerAvatar?: string;
  platform: string;
  language: string;
  accessModel: string;
  launchAt: string;
  requestedLaunchAt: string;
  launchDecision: string;
  scheduledApprovalAt: string;
  publishedAt: string;
  updatedAtFa: string;
  createdAtFa: string;
  publishedAtFa: string;
  createdAt?: string;
  updatedAt?: string;
  documents?: Array<Record<string, unknown>>;
  mediaCount: number;
  viewCount: number;
  reactionCount: number;
  saveCount: number;
  followCount: number;
  discussionCount: number;
  metadata?: Record<string, unknown>;
};

type Draft = {
  id?: string;
  title: string;
  slug: string;
  tagline: string;
  shortDescription: string;
  description: string;
  category: string;
  kind: string;
  stage: string;
  status: string;
  riskLevel: string;
  priceType: string;
  priceLabel: string;
  priceAmount: string;
  priceNote: string;
  website: string;
  demoUrl: string;
  videoUrl: string;
  iconImage: string;
  coverImage: string;
  gallery: GalleryItem[];
  tags: string;
  badges: ProductBadgeItem[];
  relatedProducts: string[];
  updates: ProductUpdateItem[];
  faq: ProductFaqItem[];
  problem: string;
  solution: string;
  competitiveAdvantage: string;
  businessModel: string;
  targetMarkets: string;
  relatedLinks: string;
  notes: string;
  allowVotes: boolean;
  allowDiscussions: boolean;
  allowSupport: boolean;
  features: string;
  suitableFor: string;
  email: string;
  telegram: string;
  socialNetwork: string;
  socialUrl: string;
  phone: string;
  purchaseUrl: string;
  contactMethods: string[];
  creatorId: string;
  creatorName: string;
  ownerMode: "existing" | "new";
  newOwnerName: string;
  newOwnerPhone: string;
  newOwnerEmail: string;
  newOwnerAvatar: string;
  newOwnerCity: string;
  platform: string;
  language: string;
  accessModel: string;
  launchAt: string;
  scheduledApprovalAt: string;
  publishedAt: string;
  reason: string;
};

const EMPTY_DRAFT: Draft = {
  title: "",
  slug: "",
  tagline: "",
  shortDescription: "",
  description: "",
  category: "",
  kind: "website",
  stage: "ایده اولیه",
  status: "pending_review",
  riskLevel: "low",
  priceType: "",
  priceLabel: "",
  priceAmount: "",
  priceNote: "",
  website: "",
  demoUrl: "",
  videoUrl: "",
  iconImage: "",
  coverImage: "",
  gallery: [],
  tags: "",
  badges: [],
  relatedProducts: [],
  updates: [],
  faq: [],
  problem: "",
  solution: "",
  competitiveAdvantage: "",
  businessModel: "",
  targetMarkets: "",
  relatedLinks: "",
  notes: "",
  allowVotes: true,
  allowDiscussions: true,
  allowSupport: true,
  features: "",
  suitableFor: "",
  email: "",
  telegram: "",
  socialNetwork: "",
  socialUrl: "",
  phone: "",
  purchaseUrl: "",
  contactMethods: [],
  creatorId: "",
  creatorName: "",
  ownerMode: "existing",
  newOwnerName: "",
  newOwnerPhone: "",
  newOwnerEmail: "",
  newOwnerAvatar: "",
  newOwnerCity: "",
  platform: "",
  language: "فارسی",
  accessModel: "",
  launchAt: "",
  scheduledApprovalAt: "",
  publishedAt: "",
  reason: "",
};

const REVIEW_STATUS_OPTIONS = [
  ["draft", "پیش‌نویس"],
  ["pending_review", "در انتظار بررسی"],
  ["needs_edit", "نیازمند اصلاح"],
  ["approved", "تأیید شده"],
  ["published", "منتشر شده"],
  ["paused", "متوقف"],
  ["rejected", "رد شده"],
  ["removed", "حذف شده"],
];

const RISK_OPTIONS = [
  ["low", "کم"],
  ["medium", "متوسط"],
  ["high", "بالا"],
  ["critical", "بحرانی"],
];

const CATEGORIES = ["اپلیکیشن موبایل", "وب‌سایت و SaaS", "ابزار دیجیتال", "محصول فیزیکی", "خدمات", "سخت‌افزار"];
const KIND_OPTIONS = [
  ["website", "Website"],
  ["app", "App"],
  ["saas", "SaaS"],
  ["digital", "Digital"],
  ["physical", "Physical"],
  ["service", "Service"],
  ["hardware", "Hardware"],
  ["content", "Content"],
  ["ai", "AI"],
  ["plugin", "Plugin"],
  ["api", "API"],
];

const KIND_BY_CATEGORY: Record<string, string> = {
  "اپلیکیشن موبایل": "app",
  "وب‌سایت و SaaS": "saas",
  "ابزار دیجیتال": "digital",
  "محصول فیزیکی": "physical",
  "خدمات": "service",
  "سخت‌افزار": "hardware",
};
const STAGE_OPTIONS = ["ایده اولیه", "در حال ساخت", "نسخه آزمایشی", "آماده عرضه", "عرضه شده"];
const PRODUCT_EDIT_PLATFORMS = ["وب", "SaaS", "Android", "iOS", "Android و iOS", "PWA", "دسکتاپ", "موبایل", "افزونه مرورگر", "بات تلگرام", "API", "ویدیو", "متن", "صوت", "دوره آنلاین"];
const PRODUCT_EDIT_LANGUAGES = ["فارسی", "انگلیسی", "فارسی و انگلیسی", "چندزبانه", "وابسته به بازار هدف"];
const PRODUCT_EDIT_ACCESS_MODELS = ["رایگان", "پرداخت یک‌باره", "اشتراک ماهانه", "فریمیوم", "دعوت‌نامه‌ای", "سفارشی"];
const PRODUCT_EDIT_BUSINESS_MODELS = ["فروش مستقیم", "اشتراک", "فریمیوم", "کمیسیون", "تبلیغات", "درآمد هنوز مشخص نیست"];
const PRODUCT_EDIT_TARGET_MARKETS = ["ایران", "فارسی‌زبانان", "خاورمیانه", "بازار جهانی", "بازار محلی"];
const PRODUCT_TAGLINE_MAX_LENGTH = 60;
const PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH = 180;
const PRODUCT_DESCRIPTION_MAX_LENGTH = 2000;
const CONTACT_METHOD_OPTIONS = [
  { value: "email", label: "ایمیل", field: "email", placeholder: "hello@example.com", hint: "وقتی این گزینه فعال باشد، فیلد ایمیل ساخته می‌شود و در خروجی تماس محصول ذخیره می‌شود." },
  { value: "social", label: "شبکه اجتماعی", field: "socialUrl", placeholder: "لینک یا آیدی شبکه اجتماعی", hint: "نوع شبکه را انتخاب کن و آیدی یا لینک رسمی را وارد کن." },
  { value: "phone", label: "تلفن", field: "phone", placeholder: "09xxxxxxxxx", hint: "شماره تماس مستقیم برای محصول یا مالک." },
  { value: "website", label: "وب‌سایت", field: "website", placeholder: "https://example.com", hint: "وب‌سایت رسمی محصول؛ با خاموش کردن این روش، فیلدش حذف می‌شود." },
] as const;

const SOCIAL_NETWORK_OPTIONS = ["تلگرام", "واتساپ", "اینستاگرام", "ایتا", "بله", "روبیکا"] as const;
const LANDING_BADGE_TAGS = ["ترند", "منتخب امروز"] as const;
const PRODUCT_CORRECTION_REASONS = [
  "تصویر اصلی مناسب نیست",
  "توضیحات محصول نیاز به تکمیل دارد",
  "لینک محصول نیاز به اصلاح دارد",
  "اطلاعات تماس ناقص است",
  "دسته‌بندی یا مشخصات محصول نیاز به اصلاح دارد",
] as const;

type ProductUpdateTypeTone = "slate" | "violet" | "sky" | "rose" | "amber" | "indigo" | "blue" | "fuchsia";

const PRODUCT_UPDATE_TYPE_OPTIONS: Array<{ label: string; icon: LucideIcon; tone: ProductUpdateTypeTone }> = [
  { label: "گزارش پیشرفت", icon: List, tone: "slate" },
  { label: "ویژگی جدید", icon: PackagePlus, tone: "violet" },
  { label: "بهبود عملکرد", icon: RefreshCw, tone: "sky" },
  { label: "رفع باگ", icon: ShieldCheck, tone: "rose" },
  { label: "انتشار نسخه", icon: Play, tone: "indigo" },
  { label: "خبر مهم", icon: Info, tone: "amber" },
  { label: "رشد کاربران", icon: Users, tone: "blue" },
  { label: "رویداد/لانچ", icon: CalendarClock, tone: "fuchsia" },
];

const PRODUCT_UPDATE_TYPE_TONE_CLASSES: Record<ProductUpdateTypeTone, { icon: string; option: string; selected: string; check: string }> = {
  slate: { icon: "bg-slate-100 text-slate-600", option: "hover:border-slate-200 hover:bg-slate-50", selected: "border-slate-300 bg-slate-100 text-slate-900 shadow-slate-100", check: "bg-slate-700 text-white" },
  violet: { icon: "bg-violet-50 text-violet-600", option: "hover:border-violet-200 hover:bg-violet-50", selected: "border-violet-300 bg-violet-50 text-violet-800 shadow-violet-100", check: "bg-violet-600 text-white" },
  sky: { icon: "bg-sky-50 text-sky-600", option: "hover:border-sky-200 hover:bg-sky-50", selected: "border-sky-300 bg-sky-50 text-sky-800 shadow-sky-100", check: "bg-sky-600 text-white" },
  rose: { icon: "bg-rose-50 text-rose-600", option: "hover:border-rose-200 hover:bg-rose-50", selected: "border-rose-300 bg-rose-50 text-rose-800 shadow-rose-100", check: "bg-rose-600 text-white" },
  amber: { icon: "bg-amber-50 text-amber-600", option: "hover:border-amber-200 hover:bg-amber-50", selected: "border-amber-300 bg-amber-50 text-amber-800 shadow-amber-100", check: "bg-amber-500 text-white" },
  indigo: { icon: "bg-indigo-50 text-indigo-600", option: "hover:border-indigo-200 hover:bg-indigo-50", selected: "border-indigo-300 bg-indigo-50 text-indigo-800 shadow-indigo-100", check: "bg-indigo-600 text-white" },
  blue: { icon: "bg-blue-50 text-blue-600", option: "hover:border-blue-200 hover:bg-blue-50", selected: "border-blue-300 bg-blue-50 text-blue-800 shadow-blue-100", check: "bg-blue-600 text-white" },
  fuchsia: { icon: "bg-fuchsia-50 text-fuchsia-600", option: "hover:border-fuchsia-200 hover:bg-fuchsia-50", selected: "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-800 shadow-fuchsia-100", check: "bg-fuchsia-600 text-white" },
};

const PRODUCT_UPDATE_BADGE_CLASSES: Record<string, string> = {
  "گزارش پیشرفت": "bg-emerald-50 text-emerald-700 ring-emerald-100",
  "ویژگی جدید": "bg-violet-50 text-violet-700 ring-violet-100",
  "بهبود عملکرد": "bg-sky-50 text-sky-700 ring-sky-100",
  "رفع باگ": "bg-rose-50 text-rose-700 ring-rose-100",
  "انتشار نسخه": "bg-indigo-50 text-indigo-700 ring-indigo-100",
  "خبر مهم": "bg-amber-50 text-amber-700 ring-amber-100",
  "رشد کاربران": "bg-blue-50 text-blue-700 ring-blue-100",
  "رویداد/لانچ": "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-100",
};

const PRODUCT_BADGE_TYPE_OPTIONS: Array<{ label: string; hint: string; icon: LucideIcon; active: string; inactive: string; iconClass: string }> = [
  { label: "مجوز", hint: "تأیید رسمی یا قانونی", icon: ShieldCheck, active: "border-emerald-300 bg-emerald-50 text-emerald-800 ring-emerald-100 shadow-emerald-100", inactive: "border-slate-100 bg-white text-slate-500 hover:border-emerald-200 hover:bg-emerald-50/70 hover:text-emerald-700", iconClass: "bg-emerald-100 text-emerald-700" },
  { label: "گواهی", hint: "گواهی فنی، آموزشی یا تخصصی", icon: ClipboardList, active: "border-sky-300 bg-sky-50 text-sky-800 ring-sky-100 shadow-sky-100", inactive: "border-slate-100 bg-white text-slate-500 hover:border-sky-200 hover:bg-sky-50/70 hover:text-sky-700", iconClass: "bg-sky-100 text-sky-700" },
  { label: "افتخار", hint: "دستاورد، جایزه یا انتخاب ویژه", icon: Award, active: "border-violet-300 bg-violet-50 text-violet-800 ring-violet-100 shadow-violet-100", inactive: "border-slate-100 bg-white text-slate-500 hover:border-violet-200 hover:bg-violet-50/70 hover:text-violet-700", iconClass: "bg-violet-100 text-violet-700" },
];

function getProductUpdateBadgeClass(value: string) {
  return PRODUCT_UPDATE_BADGE_CLASSES[value.trim()] ?? "bg-slate-100 text-slate-600 ring-slate-200";
}

function BadgeTypeButtonGroup({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const selectedValue = value.trim();
  return (
    <div className="rounded-2xl border border-violet-100 bg-white/70 p-2 md:col-span-2">
      <p className="mb-2 text-[10px] font-black text-slate-500">نوع نشان را انتخاب کن</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {PRODUCT_BADGE_TYPE_OPTIONS.map((option) => {
          const selected = selectedValue === option.label;
          const Icon = option.icon;
          return (
            <button
              key={option.label}
              type="button"
              onClick={() => onChange(option.label)}
              className={cn(
                "group flex items-center gap-2 rounded-2xl border px-2.5 py-2 text-right text-xs shadow-sm ring-1 ring-transparent transition-colors duration-150 hover:shadow-md",
                selected ? option.active : option.inactive,
              )}
            >
              <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl transition duration-300 group-hover:rotate-6 group-hover:scale-105", selected ? option.iconClass : "bg-slate-50 text-slate-300 group-hover:bg-white")}>
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block font-black">{option.label}</span>
                <span className="mt-0.5 block truncate text-[9px] font-bold opacity-70">{option.hint}</span>
              </span>
              {selected ? <CheckCircle2 className="mr-auto h-4 w-4 shrink-0" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function getProductUpdateTypeMeta(value: string) {
  return PRODUCT_UPDATE_TYPE_OPTIONS.find((option) => option.label === value.trim()) ?? { label: value.trim() || "انتخاب نوع آپدیت", icon: Sparkles, tone: "slate" as ProductUpdateTypeTone };
}

function persianTodayDate() {
  return new Date().toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
}

function UpdateTypeTagPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const selectedValue = value.trim();
  const selectedMeta = getProductUpdateTypeMeta(selectedValue);
  const TriggerIcon = ClipboardList;

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!pickerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  return (
    <div ref={pickerRef} className="relative rounded-2xl border border-slate-100 bg-slate-50/70 p-2">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "group inline-flex h-11 w-full items-center justify-between gap-2 rounded-xl bg-white px-3 text-right text-xs font-black shadow-sm ring-1 ring-slate-100 transition-colors duration-150 hover:shadow-lg",
          selectedValue ? "text-slate-900" : "text-slate-400",
        )}
      >
        <span className="inline-flex items-center gap-2">
          <span className={cn("grid h-7 w-7 place-items-center rounded-lg transition duration-300 group-hover:rotate-6 group-hover:scale-110", PRODUCT_UPDATE_TYPE_TONE_CLASSES[selectedMeta.tone].icon)}>
            <TriggerIcon className="h-3.5 w-3.5" />
          </span>
          {selectedValue || "انتخاب نوع آپدیت"}
        </span>
        <ChevronDown className={cn("h-4 w-4 text-slate-400 transition duration-300", open && "rotate-180")} />
      </button>
      {open ? (
        <div className="absolute inset-x-0 top-[calc(100%+8px)] z-40 overflow-hidden rounded-2xl border border-white bg-white p-2 shadow-[0_24px_70px_rgba(15,23,42,0.18)] ring-1 ring-slate-100">
          <div className="grid gap-1.5 sm:grid-cols-2">
            {PRODUCT_UPDATE_TYPE_OPTIONS.map((option) => {
              const selected = selectedValue === option.label;
              const toneClass = PRODUCT_UPDATE_TYPE_TONE_CLASSES[option.tone];
              return (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => { onChange(option.label); setOpen(false); }}
                  className={cn(
                    "group inline-flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-white px-3 py-2.5 text-[11px] font-black text-slate-700 shadow-sm ring-1 ring-transparent transition-colors duration-150 hover:shadow-md",
                    selected ? toneClass.selected : toneClass.option,
                  )}
                >
                  <span className="min-w-0 truncate">{option.label}</span>
                  <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full transition duration-300", selected ? toneClass.check : "bg-slate-50 text-slate-300 group-hover:bg-white")}>
                    <CheckCircle2 className={cn("h-3.5 w-3.5 transition duration-300", selected ? "scale-110 opacity-100" : "opacity-0 group-hover:opacity-60")} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

type ContactMethodValue = (typeof CONTACT_METHOD_OPTIONS)[number]["value"];
type ContactFieldKey = (typeof CONTACT_METHOD_OPTIONS)[number]["field"];

function asList(value: string) {
  return value
    .split(/[،,\n]/g)
    .map((x) => x.trim())
    .filter(Boolean);
}

function faDate(iso?: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" });
}

function statusTone(status: string): "emerald" | "amber" | "rose" | "violet" | "slate" | "blue" {
  if (["approved", "published"].includes(status)) return "emerald";
  if (["pending_review", "needs_edit", "draft"].includes(status)) return "amber";
  if (["rejected", "removed"].includes(status)) return "rose";
  if (status === "paused") return "violet";
  return "slate";
}

function riskLabel(risk: string) {
  return RISK_OPTIONS.find(([value]) => value === risk)?.[1] ?? risk;
}

function hasExplicitAdminBadgeFields(record: Record<string, unknown>): boolean {
  return ["description", "desc", "imageUrl", "image", "src", "url", "link", "href", "type"].some((key) => Object.prototype.hasOwnProperty.call(record, key));
}

function normalizeAdminBadges(value: unknown): ProductBadgeItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): ProductBadgeItem | null => {
      // تگ‌های محصول در دیتای قدیمی به شکل string یا آبجکت فقط-title بوده‌اند؛ این‌ها نشان واقعی نیستند.
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const record = item as Record<string, unknown>;
      const title = typeof record.title === "string" ? record.title.trim() : typeof record.name === "string" ? record.name.trim() : "";
      if (!title || !hasExplicitAdminBadgeFields(record)) return null;
      return {
        title,
        description: typeof record.description === "string" ? record.description.trim() : undefined,
        imageUrl: typeof record.imageUrl === "string" ? record.imageUrl.trim() : undefined,
        link: typeof record.link === "string" ? record.link.trim() : undefined,
        type: typeof record.type === "string" && record.type.trim() ? record.type.trim() : "نشان",
      };
    })
    .filter((item): item is ProductBadgeItem => item !== null);
}

function normalizeAdminUpdates(value: unknown): ProductUpdateItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): ProductUpdateItem | null => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const title = typeof record.title === "string" ? record.title.trim() : "";
      const description = typeof record.description === "string" ? record.description.trim() : typeof record.body === "string" ? record.body.trim() : "";
      if (!title || !description) return null;
      return {
        id: typeof record.id === "string" ? record.id : undefined,
        title,
        type: typeof record.type === "string" && record.type.trim() ? record.type.trim() : "آپدیت",
        date: typeof record.date === "string" && record.date.trim() ? record.date.trim() : new Date().toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }),
        description,
      };
    })
    .filter((item): item is ProductUpdateItem => item !== null);
}

function draftFromProduct(p: AdminProduct): Draft {
  return {
    id: p.id,
    title: p.title ?? "",
    slug: p.slug ?? "",
    tagline: p.tagline ?? "",
    shortDescription: p.shortDescription ?? "",
    description: p.description ?? "",
    category: p.category ?? "",
    kind: p.kind ?? "website",
    stage: p.stage ?? "ایده اولیه",
    status: p.status ?? "pending_review",
    riskLevel: p.riskLevel ?? "low",
    priceType: p.priceType ?? "",
    priceLabel: p.priceLabel ?? "",
    priceAmount: String(p.priceAmount ?? ""),
    priceNote: p.priceNote ?? "",
    website: p.website ?? "",
    demoUrl: p.demoUrl ?? "",
    videoUrl: p.videoUrl ?? "",
    iconImage: p.iconImage ?? "",
    coverImage: p.coverImage ?? "",
    gallery: p.gallery ?? [],
    tags: (p.tags ?? []).join("، "),
    badges: normalizeAdminBadges(p.badges),
    relatedProducts: p.relatedProducts ?? [],
    updates: normalizeAdminUpdates(p.updates),
    faq: p.faq ?? [],
    problem: p.problem ?? "",
    solution: p.solution ?? "",
    competitiveAdvantage: p.competitiveAdvantage ?? "",
    businessModel: p.businessModel ?? "",
    targetMarkets: p.targetMarkets ?? "",
    relatedLinks: p.relatedLinks ?? "",
    notes: p.notes ?? "",
    allowVotes: p.allowVotes ?? true,
    allowDiscussions: p.allowDiscussions ?? true,
    allowSupport: p.allowSupport ?? true,
    features: (p.features ?? []).join("\n"),
    suitableFor: (p.suitableFor ?? []).join("\n"),
    email: p.email ?? "",
    telegram: p.telegram ?? p.socialUrl ?? "",
    socialNetwork: p.socialNetwork ?? "",
    socialUrl: p.socialUrl ?? p.telegram ?? "",
    phone: p.phone ?? "",
    purchaseUrl: p.purchaseUrl ?? "",
    contactMethods: p.contactMethods ?? [],
    creatorId: p.creatorId ?? "",
    creatorName: p.creatorName ?? p.ownerName ?? "",
    ownerMode: "existing",
    newOwnerName: "",
    newOwnerPhone: "",
    newOwnerEmail: "",
    newOwnerAvatar: "",
    newOwnerCity: "",
    platform: p.platform ?? "",
    language: p.language ?? "",
    accessModel: p.accessModel ?? "",
    launchAt: toLocalInput(p.launchAt),
    scheduledApprovalAt: toLocalInput(p.scheduledApprovalAt),
    publishedAt: toLocalInput(p.publishedAt),
    reason: "",
  };
}

function payloadFromDraft(draft: Draft) {
  const activeMethods = new Set(draft.contactMethods);
  const website = activeMethods.has("website") ? draft.website : "";
  const email = activeMethods.has("email") ? draft.email : "";
  const socialUrl = activeMethods.has("social") ? (draft.socialUrl || draft.telegram) : "";
  const socialNetwork = activeMethods.has("social") ? draft.socialNetwork : "";
  const telegram = socialUrl;
  const phone = activeMethods.has("phone") ? draft.phone : "";

  return {
    ...draft,
    newOwner: draft.ownerMode === "new" ? { name: draft.newOwnerName.trim(), phone: draft.newOwnerPhone.trim() || null, email: draft.newOwnerEmail.trim() || null, avatarUrl: draft.newOwnerAvatar.trim() || null, city: draft.newOwnerCity.trim() || null } : undefined,
    purchaseUrl: draft.purchaseUrl,
    priceType: "",
    priceLabel: "",
    priceAmount: "",
    priceNote: "",
    website,
    email,
    telegram,
    socialNetwork,
    socialUrl,
    phone,
    tags: asList(draft.tags),
    badges: draft.badges,
    relatedProducts: draft.relatedProducts,
    updates: draft.updates,
    faq: draft.faq.map((item) => ({ question: item.question.trim(), answer: item.answer.trim() })).filter((item) => item.question && item.answer).slice(0, 8),
    features: asList(draft.features),
    suitableFor: asList(draft.suitableFor),
    launchAt: localToIso(draft.launchAt),
    scheduledApprovalAt: localToIso(draft.scheduledApprovalAt),
    publishedAt: localToIso(draft.publishedAt),
    contact: {
      methods: draft.contactMethods,
      email,
      telegram,
      socialNetwork,
      socialUrl,
      phone,
      purchaseUrl: draft.purchaseUrl,
    },
  };
}

function Field({ label, children, hint, error }: { label: string; children: ReactNode; hint?: string; error?: string }) {
  return (
    <label className="block" data-admin-field-error={error ? "true" : undefined}>
      <span className="mb-1.5 block text-xs font-black text-slate-600">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1.5 block text-xs font-black leading-5 text-rose-600">{error}</span> : hint ? <span className="mt-1.5 block text-xs font-bold leading-5 text-slate-400">{hint}</span> : null}
    </label>
  );
}

function TextInput({ value, onChange, placeholder, type = "text", maxLength, invalid = false }: { value: string; onChange: (value: string) => void; placeholder?: string; type?: string; maxLength?: number; invalid?: boolean }) {
  return <input type={type} value={value} maxLength={maxLength} aria-invalid={invalid || undefined} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cn("admin-input", invalid && "admin-input-error")} />;
}

function TextArea({ value, onChange, placeholder, rows = 4, maxLength, invalid = false, disabled = false }: { value: string; onChange: (value: string) => void; placeholder?: string; rows?: number; maxLength?: number; invalid?: boolean; disabled?: boolean }) {
  return (
    <div className="relative">
      <textarea value={value} maxLength={maxLength} aria-invalid={invalid || undefined} disabled={disabled} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={rows} className={cn("admin-textarea", invalid && "admin-input-error")} />
      {maxLength ? <span className="pointer-events-none absolute bottom-2 left-3 rounded-full bg-white/90 px-2 py-0.5 text-xs font-black text-slate-400">{value.length}/{maxLength}</span> : null}
    </div>
  );
}

async function readAdminOptionResponse<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof payload?.error === "string"
        ? payload.error
        : typeof payload?.message === "string"
          ? payload.message
          : "دریافت گزینه‌های مدیریتی ناموفق بود.",
    );
  }
  return payload as T;
}

function nodeText(value: ReactNode): string {
  return Children.toArray(value).map((child) => typeof child === "string" || typeof child === "number" ? String(child) : "").join("").trim();
}

function Select({ value, onChange, children, invalid = false }: { value: string; onChange: (value: string) => void; children: ReactNode; invalid?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const options = useMemo(() => Children.toArray(children).flatMap((child) => {
    if (!isValidElement(child)) return [];
    const props = child.props as { value?: unknown; children?: ReactNode };
    return [{ value: String(props.value ?? ""), label: nodeText(props.children) || String(props.value ?? "") }];
  }), [children]);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const selected = options[selectedIndex] ?? options[0];

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  function moveSelection(delta: number) {
    if (!options.length) return;
    const nextIndex = (selectedIndex + delta + options.length) % options.length;
    onChange(options[nextIndex].value);
    setOpen(true);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            moveSelection(1);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            moveSelection(-1);
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
        className={cn("admin-select flex items-center justify-between gap-2 text-right", invalid && "admin-input-error")}
      >
        <span className={cn("truncate", value ? "text-slate-800" : "text-slate-400")}>{selected?.label || "انتخاب کنید"}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-violet-500 transition", open && "rotate-180")} />
      </button>
      {open ? (
        <div role="listbox" className="absolute inset-x-0 top-[calc(100%+8px)] z-50 max-h-64 overflow-auto rounded-2xl border border-violet-100 bg-white p-2 shadow-[0_24px_70px_rgba(76,29,149,0.18)] admin-scrollbar">
          {options.map((option) => {
            const selectedOption = option.value === value;
            return (
              <button
                key={`${option.value}-${option.label}`}
                type="button"
                role="option"
                aria-selected={selectedOption}
                onClick={() => { onChange(option.value); setOpen(false); }}
                className={cn("flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-right text-xs font-black transition", selectedOption ? "bg-violet-600 text-white shadow-lg shadow-violet-100" : "text-slate-600 hover:bg-violet-50 hover:text-violet-700")}
              >
                <span className="truncate">{option.label}</span>
                {selectedOption ? <CheckCircle2 className="h-4 w-4" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function toJalaliDateObject(value: string) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : new DateObject({ date: parsed, calendar: persian, locale: persian_fa });
}

function localDateTimeFromJalali(date: DateObject | null, currentValue: string) {
  if (!date) return "";
  const base = currentValue && !Number.isNaN(new Date(currentValue).getTime()) ? new Date(currentValue) : new Date();
  const next = date.toDate();
  next.setHours(base.getHours(), base.getMinutes(), 0, 0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T${pad(next.getHours())}:${pad(next.getMinutes())}`;
}

function JalaliDateTimeInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const parsed = value && !Number.isNaN(new Date(value).getTime()) ? new Date(value) : null;
  const timeValue = parsed ? `${String(parsed.getHours()).padStart(2, "0")}:${String(parsed.getMinutes()).padStart(2, "0")}` : "";
  return (
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_112px]">
      <DatePicker
        value={toJalaliDateObject(value)}
        onChange={(next) => { const selected = (Array.isArray(next) ? next[0] ?? null : next) as DateObject | null; onChange(localDateTimeFromJalali(selected, value)); }}
        calendar={persian}
        locale={persian_fa}
        format="YYYY/MM/DD"
        editable={false}
        calendarPosition="bottom-right"
        inputClass="admin-input cursor-pointer caret-transparent"
        containerClassName="w-full"
        portal
      />
      <input
        value={timeValue}
        onChange={(event) => {
          const digits = event.target.value.replace(/[^0-9۰-۹٠-٩]/g, "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).slice(0, 4);
          const hour = digits.slice(0, 2).padEnd(2, "0");
          const minute = digits.slice(2, 4).padEnd(2, "0");
          const base = value && !Number.isNaN(new Date(value).getTime()) ? new Date(value) : new Date();
          base.setHours(Math.min(23, Number(hour || 0)), Math.min(59, Number(minute || 0)), 0, 0);
          const pad = (n: number) => String(n).padStart(2, "0");
          onChange(`${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}T${pad(base.getHours())}:${pad(base.getMinutes())}`);
        }}
        placeholder="09:00"
        className="admin-input text-center font-mono"
        dir="ltr"
        inputMode="numeric"
      />
    </div>
  );
}

const PRODUCT_ADMIN_PAGE_SIZE = 12;

export function ProductAdminClient({ initialId, mode = "list", analyticsEnabled = false, canApproveDraft = false, canSeeEngagement = false }: { initialId?: string; mode?: "list" | "detail" | "edit" | "new"; analyticsEnabled?: boolean; canApproveDraft?: boolean; canSeeEngagement?: boolean }) {
  const router = useRouter();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const debouncedQuery = useDebouncedValue(query.trim(), 300);
  const [viewMode, setViewMode] = useState<"single" | "double">("double");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ownerAvatarUploading, setOwnerAvatarUploading] = useState(false);
  const saveInFlight = useRef(false);
  const requestKeyRef = useRef("");
  const [uploading, setUploading] = useState<UploadSlot | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "warning" | "error"; text: string } | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<AdminProduct | null>(null);
  const [correctionCandidate, setCorrectionCandidate] = useState<AdminProduct | null>(null);
  const [correctionReason, setCorrectionReason] = useState("");
  const [correctionMode, setCorrectionMode] = useState<ProductCorrectionMode>("keep_published");
  const [correctionRequestKey, setCorrectionRequestKey] = useState("");
  const [correctionSubmitting, setCorrectionSubmitting] = useState(false);
  const [rejectionCandidate, setRejectionCandidate] = useState<AdminProduct | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectionSubmitting, setRejectionSubmitting] = useState(false);
  const [launchDecisionBusyId, setLaunchDecisionBusyId] = useState("");

  const filtered = products;

  const [metricsSnapshotAt] = useState(() => Date.now());
  const metrics = useMemo(() => {
    const scheduled = products.filter((p) => p.scheduledApprovalAt && new Date(p.scheduledApprovalAt).getTime() > metricsSnapshotAt).length;
    return {
      total: mode === "list" ? total : products.length,
      pending: products.filter((p) => ["pending_review", "needs_edit", "draft"].includes(p.status) && p.launchDecision !== "scheduled").length,
      live: products.filter((p) => ["approved", "published"].includes(p.status)).length,
      scheduled,
    };
  }, [metricsSnapshotAt, mode, products, total]);

  const selectedProduct = useMemo(() => {
    if (mode === "new") return undefined;
    const id = draft.id || initialId;
    return products.find((p) => p.id === id || p.slug === id) ?? undefined;
  }, [draft.id, initialId, mode, products]);

  async function readJson(res: Response) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || data.message || "عملیات ناموفق بود.");
    return data;
  }

  async function load(signal?: AbortSignal) {
    setLoading(true);
    try {
      let rows: AdminProduct[] = [];
      let item: AdminProduct | undefined;
      const ownerRows: Owner[] = [];
      let nextTotal = 0;

      if (mode === "list") {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(PRODUCT_ADMIN_PAGE_SIZE),
        });
        if (debouncedQuery) params.set("q", debouncedQuery);
        if (status !== "all") params.set("status", status);
        const productsJson = await readJson(await fetch(`/api/admin/products?${params.toString()}`, { cache: "no-store", signal }));
        rows = (productsJson.data ?? []) as AdminProduct[];
        nextTotal = Number(productsJson.total ?? rows.length);
      } else if (mode === "detail") {
        if (initialId) {
          const singleJson = await readJson(await fetch(`/api/admin/products/${encodeURIComponent(initialId)}`, { cache: "no-store", signal }));
          item = singleJson.data as AdminProduct;
          rows = item ? [item] : [];
          nextTotal = rows.length;
        }
      } else {
        // The editor no longer preloads the first 100 products/users. Owner and
        // related-product pickers search their dedicated paginated endpoints,
        // while edit mode fetches only the product being edited.
        if (initialId && mode === "edit") {
          const singleJson = await readJson(
            await fetch(`/api/admin/products/${encodeURIComponent(initialId)}`, {
              cache: "no-store",
              signal,
            }),
          );
          item = singleJson.data as AdminProduct;
          rows = item ? [item] : [];
          nextTotal = rows.length;
        }
      }

      if (signal?.aborted) return;
      setProducts(rows);
      setTotal(nextTotal);
      if (mode === "list") {
        const nextPageCount = Math.max(1, Math.ceil(nextTotal / PRODUCT_ADMIN_PAGE_SIZE));
        if (page > nextPageCount) setPage(nextPageCount);
      }
      if (mode === "edit" || mode === "new") setOwners(ownerRows);
      if (mode === "new") setDraft(EMPTY_DRAFT);
      else if (item) setDraft(draftFromProduct(item));
      else if (mode !== "list" && initialId) setMessage({ type: "error", text: "محصول پیدا نشد." });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setMessage({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت داده‌ها" });
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  const loadKeyRef = useRef("");
  const loadKey = `${initialId ?? ""}:${mode}:${page}:${status}:${debouncedQuery}`;
  useEffect(() => {
    if (loadKeyRef.current === loadKey) return;
    loadKeyRef.current = loadKey;
    const controller = new AbortController();
    const cancelScheduled = scheduleEffectTask(() => load(controller.signal));
    return () => {
      controller.abort();
      cancelScheduled();
    };
  }, [loadKey]);

  const productPageCount = Math.max(1, Math.ceil(total / PRODUCT_ADMIN_PAGE_SIZE));
  const safePage = Math.min(page, productPageCount);

  useEffect(() => scheduleEffectTask(() => {
    const stored = window.localStorage.getItem("ravaj-admin-products-view");
    if (stored === "single" || stored === "double") setViewMode(stored);
  }), []);

  function changeViewMode(next: "single" | "double") {
    setViewMode(next);
    window.localStorage.setItem("ravaj-admin-products-view", next);
  }

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function saveDraft() {
    if (saveInFlight.current || ownerAvatarUploading) return;
    saveInFlight.current = true;
    if (!requestKeyRef.current) requestKeyRef.current = crypto.randomUUID();
    setSaving(true);
    setMessage(null);
    try {
      const isEdit = Boolean(draft.id);
      const res = await fetch(isEdit ? `/api/admin/products/${encodeURIComponent(draft.id!)}` : "/api/admin/products", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payloadFromDraft(draft), requestKey: requestKeyRef.current }),
      });
      const data = await readJson(res);
      const pendingApproval = Boolean(data?.data?.pendingApproval);
      setMessage({
        type: pendingApproval ? "warning" : "ok",
        text: data.message || (pendingApproval ? "تغییر حساس برای تأیید ادمین دوم ثبت شد." : "ذخیره شد."),
      });
      if (!pendingApproval) {
        const saved = data.data as AdminProduct | undefined;
        if (saved) {
          requestKeyRef.current = "";
          setDraft(draftFromProduct(saved));
          router.push(`/admin/products/${encodeURIComponent(saved.id)}`);
        } else {
          await load();
        }
      }
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "ذخیره ناموفق بود." });
    } finally {
      setSaving(false);
      saveInFlight.current = false;
    }
  }

  async function quickStatus(product: AdminProduct, nextStatus: string, auditReason?: string, requestKey?: string, correctionMode?: ProductCorrectionMode): Promise<boolean> {
    setMessage(null);
    try {
      const isCorrectionRequest = nextStatus === "needs_edit" || correctionMode !== undefined;
      const isRejection = nextStatus === "rejected";
      const publicReason = auditReason?.trim().replace(/^درخواست اصلاح:\s*/i, "").trim();
      const reason = auditReason?.trim() || `تغییر سریع وضعیت به ${nextStatus}`;
      const body = isRejection
        ? { status: "rejected", reason: "رد محصول: " + (auditReason?.trim() || ""), publicReason: auditReason?.trim() || "" }
        : isCorrectionRequest
        ? {
            status: correctionMode === "keep_published" ? product.status : "needs_edit",
            correctionMode: correctionMode ?? "pause_publication",
            reason,
            publicReason: publicReason || "درخواست اصلاح محصول",
            resendCorrection: true,
            requestKey,
            coverImage: product.coverImage,
            iconImage: product.iconImage,
            gallery: product.gallery,
            videoUrl: product.videoUrl,
          }
        : {
            ...payloadFromDraft(draftFromProduct(product)),
            status: nextStatus,
            reason,
          };
      const res = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await readJson(res);
      const pendingApproval = Boolean(data?.data?.pendingApproval);
      setMessage({
        type: pendingApproval ? "warning" : "ok",
        text: data.message || (pendingApproval ? "تغییر وضعیت برای تأیید ادمین دوم ثبت شد." : "وضعیت تغییر کرد."),
      });
      if (!pendingApproval) await load();
      return true;
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "تغییر وضعیت ناموفق بود." });
      return false;
    }
  }

  async function decideLaunch(product: AdminProduct, decision: "scheduled" | "immediate"): Promise<void> {
    if (launchDecisionBusyId) return;
    setMessage(null);
    setLaunchDecisionBusyId(product.id);
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "approved", launchDecision: decision, expectedDraftVersion: product.status === "draft" ? product.updatedAt : undefined }),
      });
      const data = await readJson(res);
      const pendingApproval = Boolean(data?.data?.pendingApproval);
      setMessage({
        type: pendingApproval ? "warning" : "ok",
        text: data.message || (pendingApproval ? "تصمیم برای تأیید دوم ثبت شد." : "تصمیم انتشار محصول ثبت شد."),
      });
      if (!pendingApproval) await load();
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "ثبت تصمیم انتشار انجام نشد." });
    } finally {
      setLaunchDecisionBusyId("");
    }
  }

  async function approveDraft(product: AdminProduct) {
    if (launchDecisionBusyId) return;
    setLaunchDecisionBusyId(product.id);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/products/" + encodeURIComponent(product.id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approveDraft: true, expectedDraftVersion: product.updatedAt }),
      });
      const data = await readJson(res);
      setMessage({ type: "ok", text: data.message });
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "تأیید پیش‌نویس انجام نشد." });
    } finally {
      setLaunchDecisionBusyId("");
    }
  }

  function requestCorrection(product: AdminProduct) {
    setCorrectionReason("");
    setCorrectionMode(["approved", "published"].includes(product.status) ? "keep_published" : "pause_publication");
    setCorrectionRequestKey(crypto.randomUUID());
    setCorrectionCandidate(product);
  }

  function updateCorrectionReason(value: string) {
    if (value !== correctionReason) setCorrectionRequestKey(crypto.randomUUID());
    setCorrectionReason(value);
  }

  function updateCorrectionMode(value: ProductCorrectionMode) {
    if (value !== correctionMode) setCorrectionRequestKey(crypto.randomUUID());
    setCorrectionMode(value);
  }

  async function submitCorrection() {
    const product = correctionCandidate;
    const reason = correctionReason.trim();
    if (!product || !reason || correctionSubmitting) return;
    const requestKey = correctionRequestKey || crypto.randomUUID();
    if (!correctionRequestKey) setCorrectionRequestKey(requestKey);
    setCorrectionSubmitting(true);
    try {
      const nextStatus = correctionMode === "keep_published" ? product.status : "needs_edit";
      const submitted = await quickStatus(product, nextStatus, `درخواست اصلاح: ${reason}`, requestKey, correctionMode);
      if (submitted) {
        setCorrectionCandidate(null);
        setCorrectionReason("");
        setCorrectionRequestKey("");
      }
    } finally {
      setCorrectionSubmitting(false);
    }
  }

  function requestRejection(product: AdminProduct) {
    setRejectionCandidate(product);
    setRejectionReason("");
  }

  async function submitRejection() {
    const product = rejectionCandidate;
    const reason = rejectionReason.trim();
    if (!product || reason.length < 12 || reason.length > 1000 || rejectionSubmitting) return;
    setRejectionSubmitting(true);
    try {
      const success = await quickStatus(product, "rejected", reason);
      if (success) {
        setRejectionCandidate(null);
        setRejectionReason("");
      }
    } finally {
      setRejectionSubmitting(false);
    }
  }

  function requestDeleteProduct(product: AdminProduct) {
    setDeleteCandidate(product);
  }

  async function confirmDeleteProduct() {
    const product = deleteCandidate;
    if (!product) return;
    setDeleteCandidate(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}`, { method: "DELETE" });
      const data = await readJson(res);
      const pendingApproval = Boolean(data?.data?.pendingApproval);
      setMessage({ type: pendingApproval ? "warning" : "ok", text: data.message || (pendingApproval ? "درخواست حذف برای تأیید دوم ثبت شد." : "به بایگانی منتقل شد.") });
      if (!pendingApproval && (mode === "detail" || mode === "edit")) router.push("/admin/products");
      else await load();
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "حذف ناموفق بود." });
    }
  }

  async function upload(file: File, kind: UploadKind, usage: UploadUsage, slot: UploadSlot) {
    const rule = MEDIA_UPLOAD_RULES[usage];
    const fileError = validateUploadFile(file, rule);
    if (fileError) {
      setMessage({ type: "error", text: fileError });
      return null;
    }
    setUploading(slot);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      fd.append("usage", usage);
      fd.append("title", draft.title || file.name);
      fd.append("altText", draft.title || file.name);
      fd.append("entityType", "admin");
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await readJson(res);
      return data as { id?: string; url: string; name: string; kind?: string; usage?: string };
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "آپلود ناموفق بود." });
      return null;
    } finally {
      setUploading(null);
    }
  }

  async function uploadCover(file?: File): Promise<boolean> {
    if (!file) return false;
    const data = await upload(file, "image", "cover", "cover");
    if (!data) return false;
    setDraft((prev) => ({
      ...prev,
      coverImage: data.url,
      gallery: prev.gallery.filter((item) => item.src !== prev.coverImage),
    }));
    return true;
  }

  async function uploadIcon(file?: File): Promise<boolean> {
    if (!file) return false;
    const data = await upload(file, "image", "icon", "icon");
    if (!data) return false;
    set("iconImage", data.url);
    return true;
  }

  async function uploadGalleryFile(file: File): Promise<string> {
    const data = await upload(file, "image", "gallery", "gallery");
    return data?.url ?? "";
  }

  async function uploadGallery(files?: FileList | null) {
    if (!files?.length) return;
    const currentGallery = draft.gallery;
    const added: GalleryItem[] = [];
    for (const file of Array.from(files)) {
       
      const data = await upload(file, "image", "gallery", "gallery");
      if (data) added.push({ src: data.url, title: data.name, alt: draft.title || data.name, type: "image" });
    }
    if (added.length) {
      const seen = new Set<string>();
      set("gallery", [...currentGallery, ...added].filter((item) => {
        if (seen.has(item.src)) return false;
        seen.add(item.src);
        return true;
      }));
    }
  }

  async function uploadVideo(file?: File) {
    if (!file) return;
    const data = await upload(file, "video", "video", "video");
    if (data) set("videoUrl", data.url);
  }

  async function uploadBadgeImage(file?: File) {
    if (!file) return "";
    const data = await upload(file, "image", "badge", "badge");
    return data?.url ?? "";
  }


  const currentProductId = draft.id || initialId || selectedProduct?.id || "";
  const currentProductDetailHref = currentProductId ? `/admin/products/${encodeURIComponent(currentProductId)}` : "/admin/products";
  const backHref = mode === "edit" && currentProductId ? currentProductDetailHref : mode === "list" ? "/admin" : "/admin/products";
  const backLabel = mode === "edit" && currentProductId ? "بازگشت به جزئیات محصول" : mode === "list" ? "بازگشت به پنل ادمین" : "بازگشت به لیست محصولات";
  const pristineProductDraft = selectedProduct ? draftFromProduct(selectedProduct) : null;
  const productHasDraftChanges = !draft.id || !pristineProductDraft || JSON.stringify(draft) !== JSON.stringify(pristineProductDraft);

  const common = (
    <>
      <PageHeader
        title={mode === "detail" ? "جزئیات محصول" : mode === "edit" ? "ویرایش محصول" : mode === "new" ? "ثبت محصول جدید" : "محصولات"}
        description={
          mode === "list"
            ? undefined
            : mode === "edit" || mode === "new"
              ? "فقط حوزه‌ای را که نیاز به اصلاح دارد ویرایش کن؛ محتوا، رسانه، ارتباطات و Governance از هم جدا هستند."
              : "نمای کامل محصول، مالک، رسانه‌ها، ارتباطات، وضعیت بررسی و آمار عملکرد."
        }
        parent={mode === "detail" ? { href: backHref, label: backLabel } : undefined}
        back={mode === "detail" ? { href: backHref, label: backLabel } : undefined}
        action={
          <div className="flex flex-wrap gap-2">
            {mode === "list" ? <Button variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4" /> به‌روزرسانی</Button> : null}
            {mode === "list" ? <Link href="/admin/deletion-archive" className="admin-soft-link min-h-10 bg-white text-slate-700 ring-slate-200">بایگانی</Link> : null}
            {mode === "list" ? <Button onClick={() => router.push("/admin/products/new")}><PackagePlus className="h-4 w-4" /> افزودن محصول</Button> : null}
          </div>
        }
      />
      {message ? <ToastNotice message={message} onClose={() => setMessage(null)} /> : null}
      <ProductDeleteDialog
        product={deleteCandidate}
        onClose={() => setDeleteCandidate(null)}
        onConfirm={() => void confirmDeleteProduct()}
      />
      <ProductRejectionDialog
        product={rejectionCandidate}
        reason={rejectionReason}
        submitting={rejectionSubmitting}
        onReasonChange={setRejectionReason}
        onClose={() => { if (!rejectionSubmitting) { setRejectionCandidate(null); setRejectionReason(""); } }}
        onSubmit={() => void submitRejection()}
      />
      <ProductCorrectionDialog
        product={correctionCandidate}
        reason={correctionReason}
        mode={correctionMode}
        submitting={correctionSubmitting}
        onReasonChange={updateCorrectionReason}
        onModeChange={updateCorrectionMode}
        onClose={() => { if (!correctionSubmitting) { setCorrectionCandidate(null); setCorrectionReason(""); setCorrectionRequestKey(""); } }}
        onSubmit={() => void submitCorrection()}
      />
    </>
  );

  if (mode === "detail") {
    return (
      <div className="admin-product-layout mx-auto w-full min-w-0 max-w-[1280px] space-y-4">
        {common}
        {loading ? <LoadingState text="در حال دریافت جزئیات محصول…" /> : selectedProduct ? (
          <ProductDetail product={selectedProduct} analyticsEnabled={analyticsEnabled} canSeeEngagement={canSeeEngagement} onApproveDraft={canApproveDraft ? approveDraft : undefined} onDelete={requestDeleteProduct} onQuickStatus={quickStatus} onDecideLaunch={decideLaunch} launchDecisionBusy={Boolean(launchDecisionBusyId)} onRequestCorrection={requestCorrection} onRequestRejection={requestRejection} />
        ) : <EmptyProductState />}
      </div>
    );
  }

  if (mode === "edit" || mode === "new") {
    return (
      <div className="admin-product-layout mx-auto w-full min-w-0 max-w-[1280px] space-y-4">
        {common}
        {loading && mode === "edit" ? <LoadingState text="در حال آماده‌سازی فرم ویرایش…" /> : (
          <ProductEditor
            draft={draft}
            setDraft={setDraft}
            set={set}
            owners={owners}
            productOptions={products}
            selectedProduct={selectedProduct}
            saving={saving || ownerAvatarUploading}
            uploading={uploading}
            onAvatarBusyChange={setOwnerAvatarUploading}
            onSave={saveDraft}
            onCancel={() => router.push(draft.id ? `/admin/products/${encodeURIComponent(draft.id)}` : "/admin/products")}
            onUploadCover={uploadCover}
            onUploadIcon={uploadIcon}
            onUploadGallery={uploadGallery}
            onUploadGalleryFile={uploadGalleryFile}
            onUploadVideo={uploadVideo}
            onUploadBadgeImage={uploadBadgeImage}
            hasChanges={productHasDraftChanges}
          />
        )}
      </div>
    );
  }

  return (
    <div className="admin-product-layout mx-auto w-full min-w-0 max-w-[1280px] space-y-4">
      {common}
      <Card className="overflow-visible">
        <div className="space-y-3 border-b border-slate-100 p-3 sm:p-4">
          <ProductStatusShortcuts
            value={status === "all" ? "" : status}
            onChange={(value) => { setStatus(value || "all"); setPage(1); }}
          />
          <div className="grid min-w-0 gap-2 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-end">
              <div className="relative min-w-0">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input type="search" aria-label="جست‌وجوی محصول" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} className="admin-search-input" placeholder="نام محصول، مالک یا شناسه" />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-end">
                <ProductStatusFilter value={status} onChange={(value) => { setStatus(value); setPage(1); }} />
                <div className="admin-view-switch inline-flex w-full rounded-2xl bg-slate-100 p-1 ring-1 ring-slate-200 sm:w-fit">
                  <button
                    type="button"
                    aria-pressed={viewMode === "single"}
                    onClick={() => changeViewMode("single")}
                    className={cn("inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-black transition-colors duration-150 sm:flex-none", viewMode === "single" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 hover:text-slate-800")}
                    title="هر محصول یک ردیف کامل"
                  >
                    <List className="h-3.5 w-3.5" /> یک‌خطی
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === "double"}
                    onClick={() => changeViewMode("double")}
                    className={cn("inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-black transition-colors duration-150 sm:flex-none", viewMode === "double" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 hover:text-slate-800")}
                    title="دو محصول در هر ردیف"
                  >
                    <LayoutGrid className="h-3.5 w-3.5" /> دو‌تایی
                  </button>
                </div>
              </div>
          </div>
          <p role="status" className="text-xs font-bold text-slate-600">{loading ? "در حال دریافت محصولات…" : `${total.toLocaleString("fa-IR")} محصول`}</p>
        </div>
        <div className="min-w-0 max-w-full p-2.5 sm:p-3">
          {loading ? <LoadingState text="در حال دریافت محصولات…" /> : null}
          {!loading && filtered.length === 0 ? <div className="rounded-2xl bg-slate-50 p-8 text-center text-sm font-black text-slate-400">محصولی با این فیلترها پیدا نشد.</div> : null}
          <div className={cn("grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-3 transition-all duration-300", viewMode === "double" && "xl:grid-cols-2")}>
            {filtered.map((p) => (
              <ProductListCard key={p.id} product={p} onQuickStatus={quickStatus} onDecideLaunch={decideLaunch} launchDecisionBusy={Boolean(launchDecisionBusyId)} onDelete={requestDeleteProduct} onRequestCorrection={requestCorrection} onRequestRejection={requestRejection} />
            ))}
          </div>
        </div>
      </Card>
      <AdminPagination
        page={safePage}
        pageSize={PRODUCT_ADMIN_PAGE_SIZE}
        total={total}
        disabled={loading}
        onPageChange={setPage}
      />
      <details className="group admin-card">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-black marker:content-none [&::-webkit-details-marker]:hidden">
          خلاصه وضعیت محصولات
          <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 group-open:rotate-180" />
        </summary>
        <div className="border-t border-slate-100 p-3 sm:p-4">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
            <Metric title="محصولات منطبق" value={metrics.total} hint="همه نتایج فیلتر" />
            <Metric title="در صف بررسی" value={metrics.pending} hint="در همین صفحه" tone="amber" />
            <Metric title="قابل نمایش" value={metrics.live} hint="در همین صفحه" tone="emerald" />
            <Metric title="زمان‌بندی‌شده" value={metrics.scheduled} hint="در همین صفحه" tone="violet" />
          </div>
        </div>
      </details>
    </div>
  );
}

function ProductDeleteDialog({
  product,
  onClose,
  onConfirm,
}: {
  product: AdminProduct | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!product) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" role="presentation" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-delete-title"
        onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}
        className="w-full max-w-md overflow-hidden rounded-[2rem] border border-rose-100 bg-white text-right shadow-[0_30px_90px_rgba(15,23,42,0.22)]"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="border-b border-rose-100 bg-rose-50/70 p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-rose-600 ring-1 ring-rose-100"><Trash2 className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <h2 id="product-delete-title" className="text-base font-black text-slate-950">انتقال محصول به حذف‌شده</h2>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">این محصول ابتدا به بایگانی حذف‌شده‌ها منتقل می‌شود و در صورت نیاز قابل بازیابی است.</p>
            </div>
          </div>
        </div>
        <div className="p-5">
          <p className="text-sm font-bold leading-7 text-slate-600">محصول «{product.title}» به بایگانی حذف‌شده‌ها منتقل شود؟</p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="secondary" onClick={onClose} autoFocus className="sm:flex-1">انصراف</Button>
            <Button variant="danger" onClick={onConfirm} className="sm:flex-1"><Trash2 className="h-4 w-4" /> تأیید حذف</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProductCorrectionDialog({
  product,
  reason,
  mode,
  submitting,
  onReasonChange,
  onModeChange,
  onClose,
  onSubmit,
}: {
  product: AdminProduct | null;
  reason: string;
  mode: ProductCorrectionMode;
  submitting: boolean;
  onReasonChange: (value: string) => void;
  onModeChange: (value: ProductCorrectionMode) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  if (!product) return null;
  return (
    <div className="fixed inset-0 z-[96] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" role="presentation" onMouseDown={() => { if (!submitting) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="product-correction-title" className="w-full max-w-lg rounded-[2rem] border border-amber-100 bg-white p-5 text-right shadow-[0_30px_90px_rgba(15,23,42,0.22)]" onMouseDown={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === "Escape" && !submitting) onClose(); }}>
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-100"><AlertTriangle className="h-5 w-5" /></span>
          <div>
            <h2 id="product-correction-title" className="text-base font-black text-slate-950">{product.status === "needs_edit" ? "ارسال درخواست اصلاح مجدد" : "ثبت درخواست اصلاح"}</h2>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{product.status === "needs_edit" ? "اگر پس از دریافت اصلاحات هنوز ایرادی باقی مانده، دلیل جدید را ثبت کن تا دوباره برای سازنده ارسال شود." : ["approved", "published"].includes(product.status) ? "دلیل اصلاح را مشخص کن و تعیین کن محصول در زمان اصلاح روی سایت بماند یا موقتاً از انتشار خارج شود." : "دلیل اصلاح را مشخص کن. این محصول در حال حاضر منتشر نیست و تا تأیید مجدد عمومی نخواهد شد."}</p>
          </div>
        </div>
        {["approved", "published"].includes(product.status) ? (
          <div className="mt-4 space-y-2">
            <p className="text-xs font-black text-slate-600">رفتار انتشار محصول</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={mode === "keep_published"}
                disabled={submitting}
                onClick={() => onModeChange("keep_published")}
                className={cn("rounded-2xl border p-3 text-right transition", mode === "keep_published" ? "border-emerald-300 bg-emerald-50 ring-2 ring-emerald-100" : "border-slate-200 bg-white hover:border-emerald-200")}
              >
                <span className="flex items-center gap-2 text-xs font-black text-slate-900"><Globe2 className="h-4 w-4 text-emerald-700" /> محصول روی سایت بماند</span>
                <span className="mt-2 block text-[11px] font-bold leading-5 text-slate-500">گزینه پیشنهادی؛ محصول تا زمان اصلاح و بررسی مجدد قابل مشاهده است.</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === "pause_publication"}
                disabled={submitting}
                onClick={() => onModeChange("pause_publication")}
                className={cn("rounded-2xl border p-3 text-right transition", mode === "pause_publication" ? "border-amber-300 bg-amber-50 ring-2 ring-amber-100" : "border-slate-200 bg-white hover:border-amber-200")}
              >
                <span className="flex items-center gap-2 text-xs font-black text-slate-900"><PauseCircle className="h-4 w-4 text-amber-700" /> توقف انتشار تا اصلاح</span>
                <span className="mt-2 block text-[11px] font-bold leading-5 text-slate-500">محصول تا اصلاح و تأیید مجدد از سایت برداشته می‌شود.</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-600 ring-1 ring-slate-100">
            {product.status === "needs_edit" ? "این محصول در حال حاضر از انتشار خارج است؛ درخواست جدید نیز با همین وضعیت برای سازنده ارسال می‌شود." : "این محصول هنوز منتشر نشده است؛ درخواست اصلاح، انتشار آن را تا تأیید مجدد متوقف نگه می‌دارد."}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {PRODUCT_CORRECTION_REASONS.map((item) => (
            <button key={item} type="button" disabled={submitting} onClick={() => onReasonChange(item)} className={cn("rounded-full px-3 py-2 text-xs font-black ring-1 transition", reason === item ? "bg-amber-400 text-slate-950 ring-amber-300" : "bg-amber-50 text-amber-800 ring-amber-100 hover:bg-amber-100")}>{item}</button>
          ))}
        </div>
        <div className="mt-4"><Field label="توضیح اصلاح"><TextArea value={reason} onChange={onReasonChange} rows={3} disabled={submitting} placeholder="مشکل را کوتاه و قابل اقدام توضیح بده…" /></Field></div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="secondary" onClick={onClose} disabled={submitting} className="sm:flex-1">انصراف</Button>
          <Button onClick={onSubmit} disabled={!reason.trim() || submitting} className="sm:flex-1"><AlertTriangle className="h-4 w-4" /> {submitting ? "در حال ارسال..." : product.status === "needs_edit" ? "ارسال اصلاحیه مجدد" : "ثبت درخواست اصلاح"}</Button>
        </div>
      </div>
    </div>
  );
}

function ToastNotice({ message, onClose }: { message: { type: "ok" | "warning" | "error"; text: string }; onClose: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, 4200);
    return () => window.clearTimeout(timer);
  }, [message.text, onClose]);
  const ok = message.type === "ok";
  const warning = message.type === "warning";
  return (
    <div className="admin-toast fixed bottom-6 left-6 z-[80] max-w-[calc(100vw-3rem)] sm:max-w-md" role="status" aria-live="polite">
      <div className={cn("flex items-start gap-3 rounded-[1.25rem] border bg-white/95 p-4 text-sm font-black shadow-[0_24px_70px_rgba(15,23,42,0.18)] backdrop-blur-xl", ok ? "border-emerald-100 text-emerald-800" : warning ? "border-amber-100 text-amber-800" : "border-rose-100 text-rose-800")}>
        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-2xl", ok ? "bg-emerald-50 text-emerald-600" : warning ? "bg-amber-50 text-amber-600" : "bg-rose-50 text-rose-600")}>
          {ok ? <CheckCircle2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-400">{ok ? "عملیات موفق" : warning ? "در انتظار تأیید" : "خطا در عملیات"}</p>
          <p className="mt-1 leading-6 text-slate-800">{message.text}</p>
        </div>
        <button type="button" onClick={onClose} className="group grid h-11 w-11 cursor-pointer place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X className="h-4 w-4 transition-transform duration-300 group-hover:rotate-90" /></button>
      </div>
    </div>
  );
}

function ProductStatusFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const options = [
    { value: "all", label: "همه وضعیت‌ها" },
    ...REVIEW_STATUS_OPTIONS.map(([statusValue, label]) => ({ value: statusValue, label })),
  ];
  return <FilterSelect label="فیلتر وضعیت" value={value} onChange={onChange} options={options} className="w-full sm:w-[260px]" />;
}

function LoadingState({ text }: { text: string }) {
  return <div className="rounded-2xl bg-white p-10 text-center text-sm font-black text-slate-400 ring-1 ring-slate-100"><Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />{text}</div>;
}

function EmptyProductState() {
  return <div className="rounded-2xl bg-white p-10 text-center text-sm font-black text-slate-400 ring-1 ring-slate-100">محصولی برای نمایش پیدا نشد.</div>;
}

function Metric({ title, value, hint, tone = "slate" }: { title: string; value: number; hint: string; tone?: "slate" | "amber" | "emerald" | "violet" }) {
  const tones = {
    slate: "bg-white text-slate-950 ring-slate-100",
    amber: "bg-amber-50 text-amber-900 ring-amber-100",
    emerald: "bg-emerald-50 text-emerald-900 ring-emerald-100",
    violet: "bg-violet-50 text-violet-900 ring-violet-100",
  };
  return (
    <div className={cn("group rounded-2xl p-4 ring-1 transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)]", tones[tone])}>
      <p className="text-xs font-black opacity-60">{title}</p>
      <p className="mt-2 text-2xl font-black">{value.toLocaleString("fa-IR")}</p>
      <p className="mt-1 text-[11px] font-bold opacity-60">{hint}</p>
    </div>
  );
}

function ProductListCard({ product, onQuickStatus, onDecideLaunch, launchDecisionBusy, onDelete, onRequestCorrection, onRequestRejection }: { product: AdminProduct; onQuickStatus: (product: AdminProduct, nextStatus: string, reason?: string) => Promise<boolean>; onDecideLaunch: (product: AdminProduct, decision: "scheduled" | "immediate") => Promise<void>; launchDecisionBusy: boolean; onDelete: (product: AdminProduct) => void; onRequestCorrection: (product: AdminProduct) => void; onRequestRejection: (product: AdminProduct) => void }) {
  return (
    <article className="group relative min-w-0 max-w-full overflow-hidden rounded-[1.4rem] border border-slate-100 bg-white p-3 transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_18px_50px_rgba(76,29,149,0.10)] sm:p-4">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-violet-600 opacity-0 transition duration-300 group-hover:opacity-100" />
      <div className="flex min-w-0 flex-col gap-3 min-[440px]:flex-row">
        <Link href={`/admin/products/${encodeURIComponent(product.id)}`} className="block h-36 w-full shrink-0 cursor-pointer overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-100 transition duration-300 group-hover:scale-[1.03] min-[440px]:h-20 min-[440px]:w-20">
          {product.coverImage ? <ResilientImage src={product.coverImage} alt={product.title} className="h-full w-full object-cover" fallback={<div className="grid h-full place-items-center text-xs font-black text-rose-500">کاور قابل دریافت نیست</div>} /> : <div className="grid h-full place-items-center text-xs font-black text-slate-400">بدون کاور</div>}
        </Link>
        <div className="min-w-0 max-w-full flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <Link href={`/admin/products/${encodeURIComponent(product.id)}`} className="block cursor-pointer truncate text-sm font-black text-slate-950 transition hover:text-violet-700">
                {product.title}
              </Link>
              <p className="mt-1 line-clamp-2 text-xs font-bold leading-5 text-slate-500">{product.tagline || "بدون تگ‌لاین"}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge tone={statusTone(product.status)}>{product.statusLabel}</Badge>
              {product.launchDecision === "scheduled" && product.scheduledApprovalAt ? <Badge tone="violet"><CalendarClock className="h-3 w-3" /> تأییدشده برای لانچ</Badge> : null}
            </div>
          </div>

          <div className="mt-3 grid gap-2 text-[11px] font-bold text-slate-500 md:grid-cols-2">
            <Link href={product.creatorId ? `/admin/users/${encodeURIComponent(product.creatorId)}` : "#"} className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-xl text-slate-600 transition hover:text-violet-700">
              <UserRound className="h-3.5 w-3.5" /> مالک: <span className="truncate">{product.ownerName || "—"}</span>
            </Link>
            <span dir="ltr" className="truncate text-right">/{product.slug}</span>
            <span>مدیا: {product.mediaCount.toLocaleString("fa-IR")} · گفت‌وگو: {product.discussionCount.toLocaleString("fa-IR")}</span>
            {product.requestedLaunchAt ? <span className="font-black text-violet-700">تاریخ درخواستی سازنده: {faDate(product.requestedLaunchAt)}</span> : null}
            <span>آپدیت: {product.updatedAtFa}</span>
          </div>

          <div className="mt-4 flex min-w-0 flex-wrap gap-2">
            <Link href={`/admin/products/${encodeURIComponent(product.id)}`} className="admin-soft-link bg-violet-50 text-violet-700 ring-violet-100 hover:bg-violet-100">
              <Eye className="h-3.5 w-3.5" /> جزئیات محصول
            </Link>
            <SmartReviewActions product={product} onQuickStatus={onQuickStatus} onDecideLaunch={onDecideLaunch} launchDecisionBusy={launchDecisionBusy} onRequestCorrection={() => onRequestCorrection(product)} onRequestRejection={() => onRequestRejection(product)} />
            <Link href={`/products/${encodeURIComponent(product.slug)}`} target="_blank" className="admin-soft-link bg-blue-50 text-blue-700 ring-blue-100 hover:bg-blue-100">
              <ExternalLink className="h-3.5 w-3.5" /> نمای عمومی
            </Link>
            <button type="button" onClick={() => onDelete(product)} className="group admin-soft-link bg-rose-50 text-rose-700 ring-rose-100 hover:bg-rose-100">
              <Trash2 className="h-3.5 w-3.5" /> حذف
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function SmartReviewActions({ product, onQuickStatus, onDecideLaunch, launchDecisionBusy, onRequestCorrection, onRequestRejection }: {
  product: AdminProduct;
  onQuickStatus: (product: AdminProduct, nextStatus: string, reason?: string) => Promise<boolean>;
  onDecideLaunch: (product: AdminProduct, decision: "scheduled" | "immediate") => Promise<void>;
  launchDecisionBusy: boolean;
  onRequestCorrection?: () => void;
  onRequestRejection?: () => void;
}) {
  const isLive = product.status === "approved" || product.status === "published";
  const isRemoved = product.status === "removed";
  const scheduled = product.launchDecision === "scheduled" && Boolean(product.scheduledApprovalAt);
  const requested = product.requestedLaunchAt || product.launchAt;
  const launchTime = requested ? Date.parse(requested) : NaN;
  const [futureDate, setFutureDate] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cancel = scheduleEffectTask(() => {
      const update = () => {
        const remaining = launchTime - Date.now();
        setFutureDate(remaining > 0);
        if (remaining > 0) timer = setTimeout(update, Math.min(remaining, 2_147_483_647));
      };
      update();
    });
    return () => { cancel(); clearTimeout(timer); };
  }, [launchTime]);

  if (isRemoved) {
    return <button type="button" onClick={() => void onQuickStatus(product, "pending_review")} className="admin-soft-link bg-amber-50 text-amber-700 ring-amber-100 hover:bg-amber-100"><RefreshCw className="h-3.5 w-3.5" /> بازگشت به بررسی</button>;
  }
  if (product.status === "rejected") {
    return <span className="admin-soft-link cursor-default bg-rose-50 text-rose-800 ring-rose-200"><Ban className="h-3.5 w-3.5" /> ردشده؛ ویرایش مالک قفل است</span>;
  }
  if (isLive) {
    return (
      <>
        <button type="button" onClick={() => void onQuickStatus(product, "paused")} className="admin-soft-link bg-violet-50 text-violet-700 ring-violet-100 hover:bg-violet-100"><PauseCircle className="h-3.5 w-3.5" /> توقف</button>
        {onRequestCorrection ? <button type="button" onClick={onRequestCorrection} className="admin-soft-link bg-amber-50 text-amber-700 ring-amber-100 hover:bg-amber-100"><AlertTriangle className="h-3.5 w-3.5" /> درخواست اصلاح</button> : null}
        {onRequestRejection ? <button type="button" onClick={onRequestRejection} className="admin-soft-link bg-rose-50 text-rose-700 ring-rose-100 hover:bg-rose-100"><Ban className="h-3.5 w-3.5" /> رد محصول</button> : null}
      </>
    );
  }
  if (product.status === "pending_review") {
    return (
      <>
        {scheduled ? (
          <span className="admin-soft-link cursor-default bg-violet-50 text-violet-800 ring-violet-100">
            <CalendarClock className="h-3.5 w-3.5" /> تأیید شد؛ انتشار {faDate(product.scheduledApprovalAt)}
          </span>
        ) : futureDate ? (
          <button type="button" disabled={launchDecisionBusy} onClick={() => void onDecideLaunch(product, "scheduled")} className="admin-soft-link bg-violet-50 text-violet-700 ring-violet-100 hover:bg-violet-100 disabled:opacity-50">
            <CalendarClock className="h-3.5 w-3.5" /> تأیید برای تاریخ درخواستی
          </button>
        ) : null}
        <button type="button" disabled={launchDecisionBusy} onClick={() => void onDecideLaunch(product, "immediate")} className="admin-soft-link bg-emerald-50 text-emerald-700 ring-emerald-100 hover:bg-emerald-100 disabled:opacity-50">
          <ShieldCheck className="h-3.5 w-3.5" /> تأیید و انتشار فوری
        </button>
        {!scheduled && onRequestCorrection ? <button type="button" onClick={onRequestCorrection} className="admin-soft-link bg-amber-50 text-amber-700 ring-amber-100 hover:bg-amber-100"><AlertTriangle className="h-3.5 w-3.5" /> درخواست اصلاح</button> : null}
        {onRequestRejection ? <button type="button" onClick={onRequestRejection} className="admin-soft-link bg-rose-50 text-rose-700 ring-rose-100 hover:bg-rose-100"><Ban className="h-3.5 w-3.5" /> رد محصول</button> : null}
      </>
    );
  }
  return (
    <>
      {onRequestCorrection ? (
        <button type="button" onClick={onRequestCorrection} className="admin-soft-link bg-amber-50 text-amber-700 ring-amber-100 hover:bg-amber-100">
          <AlertTriangle className="h-3.5 w-3.5" /> {product.status === "needs_edit" ? "ارسال اصلاحیه مجدد" : "درخواست اصلاح"}
        </button>
      ) : null}
      {onRequestRejection ? <button type="button" onClick={onRequestRejection} className="admin-soft-link bg-rose-50 text-rose-700 ring-rose-100 hover:bg-rose-100"><Ban className="h-3.5 w-3.5" /> رد محصول</button> : null}
    </>
  );
}

function DraftPublicationActions({ product, busy, onApprove, onPublish }: {
  product: AdminProduct;
  busy: boolean;
  onApprove: (product: AdminProduct) => Promise<void>;
  onPublish: () => Promise<void>;
}) {
  if (product.draftConsentState === "allowed") return (
    <div className="mb-3 space-y-2">
      <p className="text-xs font-bold text-emerald-800">مالک اجازهٔ انتشار این نسخه را داده است.</p>
      <button type="button" disabled={busy} onClick={() => void onPublish()} className="admin-soft-link bg-emerald-50 text-emerald-700 ring-emerald-100 disabled:opacity-50">انتشار فوری پیش‌نویس</button>
    </div>
  );
  if (product.draftConsentState === "declined") {
    return <p className="mb-3 text-xs font-bold text-rose-800">مالک به انتشار این نسخه اجازه نداده است.</p>;
  }
  if (product.draftConsentState === "pending") {
    const email = product.draftConsentEmail;
    const emailMessage = email?.status === "accepted" || email?.status === "delivered"
      ? "ایمیل درخواست به سرویس ایمیل تحویل داده شد."
      : email?.skipReason === "no_verified_email"
        ? "مالک ایمیل تأییدشده ندارد. درخواست در اعلان‌های حسابش ثبت شده است."
        : email?.status === "skipped" || email?.status === "failed" || email?.status === "bounced" || email?.status === "complained"
          ? "ایمیل به مقصد نرسید. مالک می‌تواند از اعلان‌های حسابش پاسخ دهد."
          : "ایمیل درخواست در صف ارسال است.";
    return (
      <div className="mb-3 space-y-1 text-xs">
        <p className="font-bold text-amber-800">پیش‌نویس تأیید شد. منتظر پاسخ مالک هستیم.</p>
        <p className="text-slate-600">{emailMessage}</p>
      </div>
    );
  }
  return (
    <button type="button" disabled={busy} onClick={() => void onApprove(product)} className="admin-soft-link mb-3 bg-violet-50 text-violet-700 ring-violet-100 disabled:opacity-50">
      <ShieldCheck className="h-3.5 w-3.5" /> تأیید پیش‌نویس و درخواست اجازه
    </button>
  );
}

function ProductDetail({ product, analyticsEnabled, canSeeEngagement, onApproveDraft, onDelete, onQuickStatus, onDecideLaunch, launchDecisionBusy, onRequestCorrection, onRequestRejection }: { product: AdminProduct; analyticsEnabled: boolean; canSeeEngagement: boolean; onApproveDraft?: (product: AdminProduct) => Promise<void>; onDelete: (product: AdminProduct) => void; onQuickStatus: (product: AdminProduct, nextStatus: string, reason?: string) => Promise<boolean>; onDecideLaunch: (product: AdminProduct, decision: "scheduled" | "immediate") => Promise<void>; launchDecisionBusy: boolean; onRequestCorrection: (product: AdminProduct) => void; onRequestRejection: (product: AdminProduct) => void }) {
  const [inlineDiscussionCount, setInlineDiscussionCount] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "content" | "media" | "engagement" | "technical">("overview");
  const [audienceType, setAudienceType] = useState("all");

  useEffect(() => scheduleEffectTask(() => {
    setInlineDiscussionCount(null);
    setActiveTab("overview");
    setAudienceType("all");
  }), [product.id, product.discussionCount]);

  const visibleDiscussionCount = inlineDiscussionCount ?? product.discussionCount;
  const checklist = [
    { ok: Boolean(product.coverImage), title: "تصویر اصلی", desc: product.coverImage ? "کاور محصول ثبت شده." : "کاور هنوز خالی است." },
    { ok: product.tagline.trim().length >= 8, title: "تگ‌لاین", desc: product.tagline || "جمله معرفی کوتاه ندارد." },
    { ok: product.description.trim().length >= 60, title: "توضیح کامل", desc: product.description.trim().length >= 60 ? "توضیح به‌اندازه کافی کامل است." : "توضیح محصول کوتاه است." },
    { ok: Boolean(product.category), title: "دسته‌بندی", desc: product.category || "دسته‌بندی انتخاب نشده." },
    { ok: Boolean(product.demoUrl || product.website), title: "لینک مشاهده محصول", desc: product.demoUrl || product.website || "هیچ لینک اصلی ثبت نشده." },
    { ok: product.gallery.length > 0 || Boolean(product.videoUrl), title: "مدیا", desc: `${product.gallery.length.toLocaleString("fa-IR")} تصویر · ${product.videoUrl ? "ویدیو دارد" : "ویدیو ندارد"}` },
  ];
  const completeness = Math.round((checklist.filter((item) => item.ok).length / checklist.length) * 100);
  const ownerHref = product.creatorId ? `/admin/users/${encodeURIComponent(product.creatorId)}` : "#";
  const isLive = ["approved", "published"].includes(product.status);
  const tabs = [
    { id: "overview" as const, label: "نمای کلی", icon: LayoutGrid },
    { id: "content" as const, label: "محتوا", icon: ClipboardList },
    { id: "media" as const, label: "رسانه و لینک‌ها", icon: Images },
    { id: "engagement" as const, label: "تعامل", icon: MessageCircle },
    { id: "technical" as const, label: "فنی و Audit", icon: ShieldCheck },
  ];

  return (
    <div className="min-w-0 max-w-full space-y-4">
      <Card className="overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-violet-700 via-violet-600 to-amber-400" />
        <div className="grid w-full min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-5 p-4 xl:grid-cols-[minmax(0,1fr)_300px] xl:p-5">
          <div className="flex min-w-0 flex-col gap-4 md:flex-row">
            <div className="h-32 w-full shrink-0 overflow-hidden rounded-[1.75rem] bg-slate-100 ring-1 ring-slate-100 md:w-40">
              {product.coverImage ? <ResilientImage src={product.coverImage} alt={product.title} className="h-full w-full object-cover" fallback={<div className="grid h-full place-items-center text-xs font-black text-rose-500">کاور قابل دریافت نیست</div>} /> : <div className="grid h-full place-items-center text-xs font-black text-slate-400">بدون کاور</div>}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge tone={statusTone(product.status)}>{product.statusLabel}</Badge>
                <Badge tone={product.riskLevel === "high" || product.riskLevel === "critical" ? "rose" : product.riskLevel === "medium" ? "amber" : "emerald"}>{riskLabel(product.riskLevel)}</Badge>
                {product.category ? <Badge tone="violet">{product.category}</Badge> : null}
                {product.launchDecision === "scheduled" && product.scheduledApprovalAt ? <Badge tone="amber"><CalendarClock className="h-3 w-3" /> تأیید برای لانچ: {faDate(product.scheduledApprovalAt)}</Badge> : null}
              </div>
              <h1 className="break-words text-2xl font-black leading-tight text-slate-950">{product.title}</h1>
              <p className="mt-2 max-w-4xl text-sm font-bold leading-7 text-slate-500">{product.tagline || product.description || "توضیح کوتاهی ثبت نشده است."}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/admin/products/${encodeURIComponent(product.id)}/edit`} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-black text-white shadow-lg shadow-violet-100 transition-colors hover:bg-violet-800">
                  <PencilLine className="h-4 w-4" /> ویرایش محصول
                </Link>
                {canSeeEngagement ? (
                  <Link href={`/admin/products/${encodeURIComponent(product.id)}/engagement`} className="admin-soft-link">
                    <MessageCircle className="h-4 w-4" /> مدیریت تعاملات
                  </Link>
                ) : null}
                {isLive ? <Link href={`/products/${encodeURIComponent(product.slug)}`} target="_blank" className="admin-soft-link bg-blue-50 text-blue-700 ring-blue-100 hover:bg-blue-100"><Globe2 className="h-4 w-4" /> مشاهده عمومی</Link> : <span className="admin-soft-link cursor-default bg-slate-100 text-slate-400 ring-slate-200"><Clock className="h-4 w-4" /> هنوز عمومی نیست</span>}
              </div>
            </div>
          </div>

          <div className="rounded-[1.5rem] border border-violet-100 bg-violet-50/50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-black text-violet-700">آمادگی صفحه محصول</p>
                <p className="mt-1 text-3xl font-black tabular-nums text-slate-950">{completeness.toLocaleString("fa-IR")}٪</p>
              </div>
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-violet-700 ring-1 ring-violet-100"><CheckCircle2 className="h-5 w-5" /></span>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white ring-1 ring-violet-100">
              <div className="h-full rounded-full bg-violet-700 transition-all duration-500" style={{ width: `${completeness}%` }} />
            </div>
            <p className="mt-3 text-xs font-bold leading-6 text-slate-500">{checklist.filter((item) => !item.ok).length ? `${checklist.filter((item) => !item.ok).length.toLocaleString("fa-IR")} مورد برای تکمیل بهتر صفحه باقی مانده است.` : "اطلاعات اصلی صفحه محصول کامل است."}</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat icon={Eye} label="بازدید تجمعی" value={product.viewCount} />
        <button type="button" className="min-w-0 cursor-pointer rounded-2xl text-right focus-visible:outline-2 focus-visible:outline-violet-600" onClick={() => { setAudienceType("save"); setActiveTab("engagement"); }} aria-label="مشاهده کاربران ذخیره‌کننده"><Stat icon={Bookmark} label="ذخیره" value={product.saveCount} tone="blue" /></button>
        <button type="button" className="min-w-0 cursor-pointer rounded-2xl text-right focus-visible:outline-2 focus-visible:outline-violet-600" onClick={() => { setAudienceType("follow"); setActiveTab("engagement"); }} aria-label="مشاهده کاربران دنبال‌کننده"><Stat icon={Heart} label="دنبال‌کننده" value={product.followCount} tone="rose" /></button>
        <button type="button" className="min-w-0 cursor-pointer rounded-2xl text-right focus-visible:outline-2 focus-visible:outline-violet-600" onClick={() => { setAudienceType("reaction"); setActiveTab("engagement"); }} aria-label="مشاهده کاربران ثبت‌کننده واکنش سریع"><Stat icon={ThumbsUp} label="واکنش" value={product.reactionCount} tone="violet" /></button>
        <Stat icon={MessageCircle} label="گفت‌وگو" value={visibleDiscussionCount} tone="emerald" />
      </div>

      <ProductViewsPanel key={product.id} productId={product.id} lifetimeViews={product.viewCount} analyticsEnabled={analyticsEnabled} />

      <Card className="p-2">
        <div className="admin-product-tabs" role="tablist" aria-label="بخش‌های جزئیات محصول">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={cn("admin-product-tab", selected && "admin-product-tab-active")}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {activeTab === "overview" ? (
        <div className="grid w-full min-w-0 max-w-full grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <Section title="اطلاعات اصلی" icon={Info}>
            <div className="grid gap-2 md:grid-cols-2">
              <InfoRow label="عنوان" value={product.title} />
              <InfoRow label="Slug" value={`/${product.slug}`} dir="ltr" />
              <InfoRow label="دسته‌بندی" value={product.category} />
              <InfoRow label="نوع فنی" value={product.kind} />
              <InfoRow label="مرحله" value={product.stage} />
              <InfoRow label="وضعیت" value={product.launchDecision === "scheduled" && product.scheduledApprovalAt ? "تأیید شده، در انتظار لانچ" : product.statusLabel} />
              {product.requestedLaunchAt ? <InfoRow label="تاریخ انتشار درخواستی سازنده" value={faDate(product.requestedLaunchAt)} /> : null}
              {product.launchDecision === "scheduled" && product.scheduledApprovalAt ? <InfoRow label="زمان انتشار تأییدشده" value={faDate(product.scheduledApprovalAt)} /> : null}
              <InfoRow label="مدل دسترسی" value={product.accessModel} />
              <InfoRow label="پلتفرم" value={product.platform} />
              <InfoRow label="زبان" value={product.language} />
              <InfoRow label="مدل کسب‌وکار" value={product.businessModel} />
              <InfoRow label="بازار هدف" value={product.targetMarkets} />
              <InfoRow label="آخرین بروزرسانی" value={product.updatedAtFa} />
            </div>
          </Section>

          <Section title="موارد نیازمند توجه" subtitle="این موارد قبل از تصمیم انتشار ارزش بررسی دارند." icon={AlertTriangle}>
            {checklist.some((item) => !item.ok) ? (
              <div className="space-y-2">
                {checklist.filter((item) => !item.ok).map((item) => (
                  <div key={item.title} className="flex items-start gap-3 rounded-2xl border border-amber-100 bg-amber-50/55 p-3">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-amber-700 ring-1 ring-amber-100"><AlertTriangle className="h-4 w-4" /></span>
                    <div>
                      <p className="text-xs font-black text-slate-900">{item.title}</p>
                      <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/55 p-3 text-xs font-black text-emerald-800">
                <CheckCircle2 className="h-5 w-5" /> اطلاعات اصلی محصول برای Review کامل است.
              </div>
            )}
          </Section>

          <div className="space-y-4">
            <Section title="صاحب محصول" icon={UserRound}>
              <p className="text-base font-black text-slate-950">{product.ownerName || product.creatorName || "—"}</p>
              <div className="mt-3 space-y-2 text-xs font-bold leading-6 text-slate-500">
                <p>موبایل: <span dir="ltr" className="text-slate-700">{product.ownerPhone || "—"}</span></p>
                <p>ایمیل: <span dir="ltr" className="text-slate-700">{product.ownerEmail || "—"}</span></p>
                <p>نام کاربری: <span dir="ltr" className="text-slate-700">{product.ownerUsername || "—"}</span></p>
                <p>شهر: <span className="text-slate-700">{product.ownerCity || "—"}</span></p>
              </div>
              <Link href={ownerHref} className={cn("mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-black ring-1 transition", product.creatorId ? "bg-violet-50 text-violet-700 ring-violet-100 hover:bg-violet-100" : "pointer-events-none bg-slate-100 text-slate-400 ring-slate-200")}>
                <Link2 className="h-4 w-4" /> مشاهده پرونده کاربر
              </Link>
            </Section>

            <Section title="اقدامات مدیریتی" subtitle="فقط برای تغییر وضعیت یا حذف محصول استفاده کن." icon={ShieldCheck}>
              {product.status === "draft" && onApproveDraft ? (
                <DraftPublicationActions
                  product={product}
                  busy={launchDecisionBusy}
                  onApprove={onApproveDraft}
                  onPublish={() => onDecideLaunch(product, "immediate")}
                />
              ) : null}
              <div className="flex flex-wrap gap-2">
                <SmartReviewActions product={product} onQuickStatus={onQuickStatus} onDecideLaunch={onDecideLaunch} launchDecisionBusy={launchDecisionBusy} onRequestCorrection={() => onRequestCorrection(product)} onRequestRejection={() => onRequestRejection(product)} />
              </div>
              {product.status === "rejected" && product.rejectionReason ? (
                <p className="mt-3 whitespace-pre-wrap rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs font-bold leading-7 text-rose-800">دلیل رد ثبت‌شده: {product.rejectionReason}</p>
              ) : null}
              <div className="mt-4 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => onDelete(product)} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-rose-50 px-4 text-xs font-black text-rose-700 ring-1 ring-rose-100 transition hover:bg-rose-100">
                  <Trash2 className="h-4 w-4" /> انتقال به حذف‌شده
                </button>
              </div>
            </Section>
          </div>
        </div>
      ) : null}

      {activeTab === "content" ? (
        <div className="space-y-4">
          <Section title="معرفی و ارزش پیشنهادی" icon={Sparkles}>
            <div>
              <p className="mb-2 text-xs font-black text-slate-500">توضیح کامل</p>
              <p className="rounded-2xl bg-slate-50 p-4 text-sm font-bold leading-8 text-slate-600 ring-1 ring-slate-100">{product.description || "—"}</p>
            </div>
            <div className="mt-4"><DetailTextBlocks product={product} /></div>
          </Section>
          <Section title="ساختار محتوایی محصول" icon={ClipboardList}>
            <div className="space-y-4">
              <ProductFaqList items={product.faq} />
              <PillList title="تگ‌ها" items={product.tags} />
              <ProductBadgeList items={product.badges} />
              <PillList title="محصولات مرتبط" items={product.relatedProducts} tone="blue" />
              <ProductUpdatesList items={product.updates} />
              <PillList title="ویژگی‌ها" items={product.features} tone="emerald" />
              <PillList title="مناسب برای" items={product.suitableFor} tone="blue" />
            </div>
          </Section>
        </div>
      ) : null}

      {activeTab === "media" ? (
        <div className="grid w-full min-w-0 max-w-full grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <Section title="رسانه‌های محصول" icon={Images}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {product.gallery.length ? product.gallery.map((item) => (
                <a key={item.src} href={item.src} target="_blank" className="group block cursor-pointer overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-100 transition duration-300 hover:-translate-y-1 hover:shadow-lg">
                  <RuntimeImage src={item.src} alt={item.alt || product.title} className="h-36 w-full object-cover transition duration-500 group-hover:scale-105" />
                  <p className="truncate bg-white px-3 py-2 text-xs font-black text-slate-600">{item.title || item.alt || "تصویر محصول"}</p>
                </a>
              )) : <p className="rounded-2xl bg-slate-50 p-6 text-center text-sm font-black text-slate-400 ring-1 ring-slate-100">گالری خالی است.</p>}
            </div>
            <div className="mt-4"><ProductVideoPlayer src={product.videoUrl} title={`ویدیوی ${product.title}`} /></div>
          </Section>
          <Section title="لینک‌ها و ارتباط" icon={Link2}>
            <ProductContactOverview product={product} />
          </Section>
        </div>
      ) : null}

      {activeTab === "engagement" ? (
        <div className="min-w-0 max-w-full space-y-4">
          <AdminProductAudience productId={product.id} initialType={audienceType} />
          <div className="grid w-full min-w-0 max-w-full grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
            <Section title="گفت‌وگوها و کامنت‌های محصول" icon={MessageCircle}>
              <AdminInlineComments entityType="product" entityId={product.id} entityTitle={product.title} onRowsChange={({ count }) => setInlineDiscussionCount(count)} />
            </Section>
            <Section title="تنظیمات تعامل" icon={Users}>
              <div className="space-y-2">
                <InfoRow label="رأی‌ها" value={product.allowVotes ? "فعال" : "غیرفعال"} />
                <InfoRow label="گفت‌وگو" value={product.allowDiscussions ? "فعال" : "غیرفعال"} />
                <InfoRow label="حمایت" value={product.allowSupport ? "فعال" : "غیرفعال"} />
                <InfoRow label="تعداد گفت‌وگو" value={visibleDiscussionCount.toLocaleString("fa-IR")} />
            </div>
            </Section>
          </div>
        </div>
      ) : null}

      {activeTab === "technical" ? (
        <div className="grid w-full min-w-0 max-w-full grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Section title="زمان‌بندی و داده‌های سیستمی" icon={CalendarClock}>
            <div className="grid gap-2 md:grid-cols-2">
              <InfoRow label="ثبت" value={product.createdAtFa} />
              <InfoRow label="آخرین آپدیت" value={product.updatedAtFa} />
              <InfoRow label="انتشار/تأیید" value={product.publishedAtFa} />
              <InfoRow label="لانچ" value={faDate(product.launchAt)} />
              <InfoRow label="زمان‌بندی تأیید" value={faDate(product.scheduledApprovalAt)} />
              <InfoRow label="سطح ریسک" value={riskLabel(product.riskLevel)} />
              <InfoRow label="شناسه محصول" value={product.id} dir="ltr" />
              <InfoRow label="شناسه مالک" value={product.creatorId} dir="ltr" />
            </div>
          </Section>

          <Section title="کنترل کیفیت محتوا" icon={CheckCircle2}>
            <div className="space-y-2">
              {checklist.map((item) => (
                <div key={item.title} className={cn("rounded-2xl p-3 ring-1", item.ok ? "bg-emerald-50 text-emerald-800 ring-emerald-100" : "bg-amber-50 text-amber-800 ring-amber-100")}>
                  <p className="text-xs font-black">{item.ok ? "✓" : "!"} {item.title}</p>
                  <p className="mt-1 text-xs font-bold leading-5 opacity-75">{item.desc}</p>
                </div>
              ))}
            </div>
          </Section>

          <div className="xl:col-span-2">
            <details className="admin-editor-disclosure">
              <summary>
                <span className="flex items-center gap-2"><Info className="h-4 w-4 text-violet-600" /> داده خام متادیتا</span>
                <span className="text-xs font-bold text-slate-400">فقط برای بررسی فنی</span>
              </summary>
              <div className="p-4 pt-0">
                <pre dir="ltr" className="max-h-[420px] overflow-auto rounded-2xl bg-slate-950 p-4 text-left text-xs leading-5 text-slate-100 admin-scrollbar">
                  {JSON.stringify(product.metadata ?? {}, null, 2)}
                </pre>
              </div>
            </details>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone = "slate" }: { icon: LucideIcon; label: string; value: number; tone?: "slate" | "violet" | "emerald" | "amber" | "rose" | "blue" }) {
  const tones = {
    slate: "bg-slate-50 text-slate-700 ring-slate-100",
    violet: "bg-violet-50 text-violet-700 ring-violet-100",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    rose: "bg-rose-50 text-rose-700 ring-rose-100",
    blue: "bg-blue-50 text-blue-700 ring-blue-100",
  };
  return (
    <Card className="group p-4 transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)]">
      <span className={cn("mb-3 grid h-10 w-10 place-items-center rounded-2xl ring-1", tones[tone])}><Icon className="h-5 w-5" /></span>
      <p className="text-2xl font-black text-slate-950">{value.toLocaleString("fa-IR")}</p>
      <p className="mt-1 text-xs font-bold text-slate-500">{label}</p>
    </Card>
  );
}

function InfoRow({ label, value, dir }: { label: string; value?: string | number; dir?: "ltr" | "rtl" }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
      <p className="text-[11px] font-black text-slate-400">{label}</p>
      <p dir={dir} className={cn("mt-1 break-words text-sm font-black text-slate-800", dir === "ltr" && "text-left")}>{label === "شناسه مالک" && typeof value === "string" && value ? <AdminUserIdTooltip userId={value} /> : value || "—"}</p>
    </div>
  );
}

function formatVideoTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "۰:۰۰";
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes.toLocaleString("fa-IR")}:${String(rest).padStart(2, "0")}`;
}

function ProductVideoPlayer({ src, title, compact = false }: { src?: string; title: string; compact?: boolean }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    function syncFullscreen() {
      setFullscreen(document.fullscreenElement === frameRef.current);
    }
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  if (!src) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm font-black text-slate-400">
        هنوز ویدیویی برای این محصول ثبت نشده است.
      </div>
    );
  }

  async function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) await video.play().catch(() => setFailed(true));
    else video.pause();
  }

  async function toggleFullscreen() {
    const target = frameRef.current;
    if (!target) return;
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
    else if (target.requestFullscreen) await target.requestFullscreen().catch(() => undefined);
  }

  function seek(value: string) {
    const video = videoRef.current;
    const next = Number(value);
    if (!video || !Number.isFinite(next)) return;
    video.currentTime = next;
    setCurrentTime(next);
  }

  return (
    <div ref={frameRef} className="admin-video-shell group overflow-hidden rounded-[1.4rem] bg-slate-950 ring-1 ring-slate-900/10 shadow-[0_18px_50px_rgba(15,23,42,0.18)]">
      <div className={cn("admin-video-stage relative bg-black", fullscreen ? "h-screen" : compact ? "h-52" : "h-72")}>
        <video
          ref={videoRef}
          src={src}
          className="h-full w-full object-contain"
          playsInline
          preload="metadata"
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onError={() => setFailed(true)}
        />
        <button type="button" onClick={togglePlay} className="absolute inset-0 cursor-pointer" aria-label={playing ? "توقف ویدیو" : "پخش ویدیو"} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/85 via-black/45 to-transparent opacity-90" />
        <div className="absolute inset-x-3 bottom-3 space-y-3">
          <div className="flex items-center gap-2 text-[11px] font-black text-white/85">
            <span>{formatVideoTime(currentTime)}</span>
            <input
              type="range"
              min="0"
              max={duration || 0}
              step="0.1"
              value={Math.min(currentTime, duration || currentTime)}
              onChange={(e) => seek(e.target.value)}
              className="admin-video-range"
              aria-label="جابه‌جایی در تایم‌لاین ویدیو"
            />
            <span>{formatVideoTime(duration)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="max-w-[58%] truncate text-xs font-black text-white">{title}</p>
            <div className="flex gap-2">
              <button type="button" onClick={togglePlay} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-2xl bg-white/95 px-3 text-xs font-black text-slate-950 shadow-lg transition-colors duration-150 hover:bg-white">
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? "توقف" : "پخش"}
              </button>
              <button type="button" onClick={toggleFullscreen} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-2xl bg-violet-600 px-3 text-xs font-black text-white shadow-lg transition-colors duration-150 hover:bg-violet-700">
                {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {fullscreen ? "بازگشت" : "تمام‌صفحه"}
              </button>
            </div>
          </div>
        </div>
      </div>
      {failed ? <div className="bg-amber-50 px-4 py-3 text-xs font-bold leading-6 text-amber-800">ویدیو در مرورگر قابل پخش نشد. برای پخش مستقیم، فایل باید MP4 یا WEBM معتبر باشد.</div> : null}
    </div>
  );
}

function normalizeExternalHref(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("@")) return trimmed;
  return `https://${trimmed}`;
}

function compactExternalValue(value: string) {
  const trimmed = value.trim();
  try {
    const normalized = normalizeExternalHref(trimmed);
    if (!/^https?:/i.test(normalized)) return trimmed;
    const url = new URL(normalized);
    const path = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
    return `${url.host}${path}`;
  } catch {
    return trimmed;
  }
}

function UrlRow({ label, value }: { label: string; value?: string }) {
  const normalizedValue = value?.trim() ?? "";
  if (!normalizedValue) return null;
  const href = normalizeExternalHref(normalizedValue);
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={normalizedValue}
      className="group block min-w-0 overflow-hidden rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2.5 transition-colors duration-150 hover:border-blue-200 hover:bg-blue-50"
    >
      <span className="flex min-w-0 items-center justify-between gap-3">
        <span className="text-xs font-black text-slate-600">{label}</span>
        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-blue-500" />
      </span>
      <span dir="ltr" className="mt-1.5 block min-w-0 truncate text-left text-xs font-black text-blue-700 group-hover:underline">{compactExternalValue(normalizedValue)}</span>
    </a>
  );
}

function ProductContactOverview({ product }: { product: AdminProduct }) {
  const links = [
    { label: "وب‌سایت", value: product.website },
    { label: "مشاهده محصول", value: product.demoUrl },
    { label: "خرید", value: product.purchaseUrl },
  ].filter((item) => item.value?.trim());

  const contacts = [
    { label: "تلفن", value: product.phone, dir: "ltr" as const },
    { label: "ایمیل", value: product.email, dir: "ltr" as const },
    { label: product.socialNetwork ? `شبکه اجتماعی · ${product.socialNetwork}` : "شبکه اجتماعی", value: product.socialUrl || product.telegram, dir: "ltr" as const },
  ].filter((item) => item.value?.trim());

  const methodLabels = product.contactMethods
    .map((method) => CONTACT_METHOD_OPTIONS.find((option) => option.value === method)?.label ?? method)
    .filter(Boolean);

  if (!links.length && !contacts.length && !methodLabels.length) {
    return <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs font-bold text-slate-400">لینک یا راه ارتباطی ثبت نشده است.</p>;
  }

  return (
    <div className="space-y-4">
      {links.length ? (
        <div className="grid gap-2">
          {links.map((item) => <UrlRow key={item.label} label={item.label} value={item.value} />)}
        </div>
      ) : null}

      {contacts.length ? (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-white px-3">
          {contacts.map((item) => (
            <div key={item.label} className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
              <p className="min-w-0 text-xs font-black text-slate-500">{item.label}</p>
              <p dir={item.dir} className="max-w-[15rem] truncate text-left text-sm font-black text-slate-900" title={item.value}>{item.value}</p>
            </div>
          ))}
        </div>
      ) : null}

      {methodLabels.length ? (
        <div>
          <p className="mb-2 text-xs font-black text-slate-500">راه‌های فعال</p>
          <div className="flex flex-wrap gap-1.5">
            {methodLabels.map((label) => <span key={label} className="rounded-lg bg-violet-50 px-2.5 py-1.5 text-xs font-black text-violet-700 ring-1 ring-violet-100">{label}</span>)}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PillList({ title, items, tone = "violet" }: { title: string; items: string[]; tone?: "violet" | "emerald" | "blue" }) {
  const toneMap = {
    violet: "bg-violet-50 text-violet-700 ring-violet-100",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    blue: "bg-blue-50 text-blue-700 ring-blue-100",
  };
  return (
    <div>
      <p className="mb-2 text-xs font-black text-slate-500">{title}</p>
      <div className="flex flex-wrap gap-2">
        {items.length ? items.map((item) => <span key={item} className={cn("rounded-full px-3 py-1 text-[11px] font-black ring-1", toneMap[tone])}>{item}</span>) : <span className="text-xs font-bold text-slate-400">—</span>}
      </div>
    </div>
  );
}

function ProductBadgeList({ items }: { items: ProductBadgeItem[] }) {
  return (
    <div>
      <p className="mb-2 text-xs font-black text-slate-500">نشان‌ها، رتبه‌ها و مجوزها</p>
      {items.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((badge) => (
            <div key={`${badge.title}-${badge.link || badge.imageUrl || "badge"}`} className="overflow-hidden rounded-2xl bg-slate-50 p-3 ring-1 ring-violet-100">
              <div className="flex gap-3">
                <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-violet-100">
                  {badge.imageUrl ? <RuntimeImage src={badge.imageUrl} alt={badge.title} className="h-full w-full object-cover" /> : <ShieldCheck className="h-6 w-6 text-violet-600" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-black text-slate-900">{badge.title}</p>
                    {badge.type ? <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-black text-amber-700 ring-1 ring-amber-100">{badge.type}</span> : null}
                  </div>
                  {badge.description ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{badge.description}</p> : null}
                  {badge.link ? <a href={badge.link} target="_blank" className="mt-2 inline-flex items-center gap-1 rounded-full bg-violet-600 px-3 py-1.5 text-[11px] font-black text-white transition hover:bg-violet-700"><ExternalLink className="h-3 w-3" /> مشاهده مدرک</a> : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : <span className="text-xs font-bold text-slate-400">—</span>}
    </div>
  );
}

function ProductUpdatesList({ items }: { items: ProductUpdateItem[] }) {
  return (
    <div>
      <p className="mb-2 text-xs font-black text-slate-500">آپدیت‌های محصول</p>
      {items.length ? (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id || `${item.title}-${item.date}`} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-black ring-1", getProductUpdateBadgeClass(item.type))}>{item.type}</span>
                <span className="text-[11px] font-black text-slate-400">{item.date}</span>
              </div>
              <p className="mt-2 text-sm font-black text-slate-900">{item.title}</p>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{item.description}</p>
            </div>
          ))}
        </div>
      ) : <span className="text-xs font-bold text-slate-400">—</span>}
    </div>
  );
}

type ProductEditorWorkspace = "content" | "media" | "specs" | "contact" | "supplemental" | "governance" | "advanced";

const PRODUCT_EDITOR_WORKSPACES: Array<{ id: ProductEditorWorkspace; label: string; hint: string; icon: LucideIcon }> = [
  { id: "content", label: "محتوا", hint: "عنوان، دسته‌بندی و معرفی", icon: PackagePlus },
  { id: "media", label: "رسانه", hint: "آیکون، کاور، گالری و ویدیو", icon: Images },
  { id: "specs", label: "مشخصات", hint: "مسئله، راه‌حل، ویژگی‌ها و مخاطب", icon: ClipboardList },
  { id: "contact", label: "ارتباط و لینک‌ها", hint: "دمو، خرید و راه‌های تماس", icon: Link2 },
  { id: "supplemental", label: "محتوای تکمیلی", hint: "FAQ، نشان، مرتبط و آپدیت", icon: Sparkles },
  { id: "governance", label: "بررسی و انتشار", hint: "مالک، وضعیت، ریسک و زمان‌بندی", icon: ShieldCheck },
  { id: "advanced", label: "پیشرفته", hint: "Slug و داده‌های فنی", icon: Info },
];

function ProductEditor({
  draft,
  setDraft,
  set,
  owners,
  productOptions,
  selectedProduct,
  saving,
  uploading,
  onSave,
  onCancel,
  onUploadCover,
  onUploadIcon,
  onUploadGallery,
  onUploadGalleryFile,
  onUploadVideo,
  onUploadBadgeImage,
  onAvatarBusyChange,
  hasChanges = true,
  showCancel = true,
}: {
  draft: Draft;
  setDraft: (next: Draft | ((prev: Draft) => Draft)) => void;
  set: <K extends keyof Draft>(key: K, value: Draft[K]) => void;
  owners: Owner[];
  productOptions: AdminProduct[];
  selectedProduct?: AdminProduct;
  saving: boolean;
  uploading: UploadSlot | null;
  onSave: () => void;
  onCancel: () => void;
  onUploadCover: (file?: File) => Promise<boolean>;
  onUploadIcon: (file?: File) => Promise<boolean>;
  onUploadGallery: (files?: FileList | null) => void;
  onUploadGalleryFile: (file: File) => Promise<string>;
  onUploadVideo: (file?: File) => void;
  onUploadBadgeImage: (file?: File) => Promise<string>;
  onAvatarBusyChange: (busy: boolean) => void;
  hasChanges?: boolean;
  showCancel?: boolean;
}) {
  const [manualIconOpen, setManualIconOpen] = useState(false);
  const [iconCropFile, setIconCropFile] = useState<File | null>(null);
  const [coverCropFile, setCoverCropFile] = useState<File | null>(null);
  const [coverCropError, setCoverCropError] = useState("");
  const [iconCropError, setIconCropError] = useState("");
  const [galleryCropFile, setGalleryCropFile] = useState<File | null>(null);
  const [galleryCropSource, setGalleryCropSource] = useState("");
  const [galleryCropError, setGalleryCropError] = useState("");
  const [loadingSavedMedia, setLoadingSavedMedia] = useState<"icon" | "cover" | "gallery" | null>(null);
  const iconUploadInputRef = useRef<HTMLInputElement>(null);
  const coverUploadInputRef = useRef<HTMLInputElement>(null);
  const galleryUploadInputRef = useRef<HTMLInputElement>(null);
  const videoUploadInputRef = useRef<HTMLInputElement>(null);
  const badgeUploadInputRef = useRef<HTMLInputElement>(null);
  const [uploadRule, setUploadRule] = useState<{ rule: UploadRule; onContinue: () => void } | null>(null);
  const [manualCoverOpen, setManualCoverOpen] = useState(false);
  const [manualGalleryOpen, setManualGalleryOpen] = useState(false);
  const [manualGalleryUrls, setManualGalleryUrls] = useState("");
  const [manualVideoOpen, setManualVideoOpen] = useState(false);
  const [badgeDraft, setBadgeDraft] = useState<ProductBadgeItem>({ title: "", type: "", imageUrl: "", link: "", description: "" });
  const [badgeImageSource, setBadgeImageSource] = useState<"upload" | "url">("upload");
  const [badgeImageName, setBadgeImageName] = useState("");
  const [editingBadgeIndex, setEditingBadgeIndex] = useState<number | null>(null);
  const [badgeDeleteCandidate, setBadgeDeleteCandidate] = useState<{ badge: ProductBadgeItem; index: number } | null>(null);
  const [updateDraft, setUpdateDraft] = useState<ProductUpdateItem>({ title: "", type: "", date: persianTodayDate(), description: "" });
  const [editingUpdateIndex, setEditingUpdateIndex] = useState<number | null>(null);
  const [updateDeleteCandidate, setUpdateDeleteCandidate] = useState<{ update: ProductUpdateItem; index: number } | null>(null);
  const [relatedProductSearch, setRelatedProductSearch] = useState("");
  const [ownerSearch, setOwnerSearch] = useState("");
  const [ownerOptions, setOwnerOptions] = useState<Owner[]>(() => owners);
  const [ownerPage, setOwnerPage] = useState(1);
  const [ownerHasMore, setOwnerHasMore] = useState(false);
  const [remoteProductOptions, setRemoteProductOptions] = useState<RelatedProductOption[]>(() =>
    productOptions.map((item) => ({
      id: item.id,
      slug: item.slug,
      title: item.title,
      tagline: item.tagline,
      category: item.category,
      coverImage: item.coverImage,
      iconImage: item.iconImage,
    })),
  );
  const [relatedPage, setRelatedPage] = useState(1);
  const [relatedHasMore, setRelatedHasMore] = useState(false);
  const debouncedOwnerSearch = useDebouncedValue(ownerSearch.trim(), 300);
  const debouncedRelatedProductSearch = useDebouncedValue(relatedProductSearch.trim(), 300);
  const [faqDraft, setFaqDraft] = useState<ProductFaqItem>({ question: "", answer: "" });
  const [editingFaqIndex, setEditingFaqIndex] = useState<number | null>(null);
  const [showValidation, setShowValidation] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState<ProductEditorWorkspace>("content");
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [mediaDeleteCandidate, setMediaDeleteCandidate] = useState<{ kind: "icon" | "cover" | "gallery" | "video"; src: string } | null>(null);

  const validationErrors = {
    creatorId: draft.ownerMode === "new" ? draft.newOwnerName.trim() ? "" : "نام صاحب محصول جدید را وارد کن." : draft.creatorId.trim() ? "" : "مالک محصول را انتخاب کن.",
    title: draft.title.trim() ? "" : "عنوان محصول الزامی است.",
    category: draft.category.trim() ? "" : "دسته‌بندی محصول الزامی است.",
    tagline: draft.tagline.trim() ? "" : "توضیح زیر عنوان الزامی است.",
    shortDescription: draft.shortDescription.trim() ? "" : "توضیح کوتاه الزامی است.",
    description: draft.description.trim() ? "" : "معرفی کامل محصول الزامی است.",
  };
  const validationErrorCount = Object.values(validationErrors).filter(Boolean).length;
  const baselineDraft = selectedProduct ? draftFromProduct(selectedProduct) : null;
  const changeLabels: Partial<Record<keyof Draft, string>> = {
    title: "عنوان", slug: "Slug", tagline: "تگ‌لاین", shortDescription: "توضیح کوتاه", description: "معرفی کامل",
    category: "دسته‌بندی", kind: "نوع فنی", stage: "مرحله", iconImage: "آیکون", coverImage: "کاور", gallery: "گالری",
    videoUrl: "ویدیو", tags: "تگ‌ها", badges: "نشان‌ها", relatedProducts: "محصولات مرتبط", updates: "آپدیت‌ها", faq: "FAQ",
    problem: "مسئله", solution: "راه‌حل", competitiveAdvantage: "مزیت رقابتی", businessModel: "مدل کسب‌وکار", targetMarkets: "بازار هدف",
    features: "ویژگی‌ها", suitableFor: "مخاطبان", demoUrl: "لینک مشاهده", website: "وب‌سایت", purchaseUrl: "لینک خرید",
    email: "ایمیل", phone: "تلفن", socialUrl: "شبکه اجتماعی", creatorId: "مالک", creatorName: "نام سازنده", status: "وضعیت",
    riskLevel: "ریسک", scheduledApprovalAt: "زمان‌بندی تأیید", publishedAt: "تاریخ انتشار", platform: "پلتفرم", language: "زبان",
    accessModel: "مدل دسترسی", launchAt: "تاریخ لانچ", notes: "یادداشت تکمیلی", allowVotes: "رأی", allowDiscussions: "گفت‌وگو", allowSupport: "حمایت",
  };
  const changedFields = baselineDraft
    ? (Object.keys(draft) as Array<keyof Draft>).filter((key) => key !== "reason" && JSON.stringify(draft[key]) !== JSON.stringify(baselineDraft[key]))
    : (Object.keys(draft) as Array<keyof Draft>).filter((key) => key !== "reason" && Boolean(draft[key]));
  const changedFieldLabels = changedFields.map((key) => changeLabels[key] ?? String(key));
  const editorChecklist = [
    Boolean(draft.title.trim()), Boolean(draft.category.trim()), Boolean(draft.tagline.trim()), Boolean(draft.shortDescription.trim()),
    Boolean(draft.description.trim()), Boolean(draft.ownerMode === "new" ? draft.newOwnerName.trim() : draft.creatorId.trim()), Boolean(draft.coverImage), Boolean(draft.demoUrl || draft.website),
  ];
  const editorCompleteness = Math.round((editorChecklist.filter(Boolean).length / editorChecklist.length) * 100);
  const workspaceErrorCounts: Partial<Record<ProductEditorWorkspace, number>> = {
    content: [validationErrors.title, validationErrors.category, validationErrors.tagline, validationErrors.shortDescription, validationErrors.description].filter(Boolean).length,
    governance: validationErrors.creatorId ? 1 : 0,
  };

  useEffect(() => {
    if (!hasChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasChanges]);

  function handleEditorSave() {
    if (coverCropFile || iconCropFile || galleryCropFile || loadingSavedMedia || uploading !== null) return;
    if (validationErrorCount) {
      setShowValidation(true);
      setActiveWorkspace(workspaceErrorCounts.content ? "content" : "governance");
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>("[data-admin-field-error='true']")?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return;
    }
    setShowValidation(false);
    onSave();
  }

  function handleEditorCancel() {
    if (hasChanges) {
      setLeaveConfirmOpen(true);
      return;
    }
    onCancel();
  }

  function openUploadRule(rule: UploadRule, onContinue: () => void) {
    setUploadRule({
      rule,
      onContinue: () => {
        setUploadRule(null);
        window.setTimeout(onContinue, 0);
      },
    });
  }

  function localUploadFileError(file: File | undefined, rule: UploadRule) {
    if (!file) return "";
    const error = validateUploadFile(file, rule);
    if (error) window.alert(error);
    return error;
  }

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      page: "1",
      pageSize: "12",
      q: debouncedOwnerSearch,
    });
    if (draft.creatorId) params.set("selectedId", draft.creatorId);
    fetch(`/api/admin/products/owners?${params.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
      credentials: "include",
    })
      .then((response) => readAdminOptionResponse<{ data?: Owner[]; hasMore?: boolean }>(response))
      .then((payload) => {
        setOwnerOptions(Array.isArray(payload.data) ? payload.data : []);
        setOwnerPage(1);
        setOwnerHasMore(Boolean(payload.hasMore));
      })
      .catch((error) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setOwnerOptions((current) => current.length ? current : owners);
        }
      });
    return () => controller.abort();
  }, [debouncedOwnerSearch, draft.creatorId, owners]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      page: "1",
      pageSize: "12",
      q: debouncedRelatedProductSearch,
    });
    if (draft.id) params.set("excludeId", draft.id);
    if (draft.relatedProducts.length) params.set("selected", draft.relatedProducts.map(encodeURIComponent).join(","));
    fetch(`/api/admin/products/options?${params.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
      credentials: "include",
    })
      .then((response) => readAdminOptionResponse<{ data?: RelatedProductOption[]; hasMore?: boolean }>(response))
      .then((payload) => {
        setRemoteProductOptions(Array.isArray(payload.data) ? payload.data : []);
        setRelatedPage(1);
        setRelatedHasMore(Boolean(payload.hasMore));
      })
      .catch((error) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setRemoteProductOptions((current) => current.length ? current : productOptions);
        }
      });
    return () => controller.abort();
  }, [debouncedRelatedProductSearch, draft.id, draft.relatedProducts, productOptions]);

  const visibleProductOptions = useMemo(
    () => remoteProductOptions.filter(
      (item) => item.id !== draft.id && item.slug !== draft.slug && item.id !== selectedProduct?.id,
    ),
    [draft.id, draft.slug, remoteProductOptions, selectedProduct?.id],
  );

  async function loadMoreOwners() {
    const nextPage = ownerPage + 1;
    const params = new URLSearchParams({
      page: String(nextPage),
      pageSize: "12",
      q: debouncedOwnerSearch,
    });
    if (draft.creatorId) params.set("selectedId", draft.creatorId);
    const payload = await readAdminOptionResponse<{ data?: Owner[]; hasMore?: boolean }>(
      await fetch(`/api/admin/products/owners?${params.toString()}`, { cache: "no-store", credentials: "include" }),
    );
    const nextRows = Array.isArray(payload.data) ? payload.data : [];
    setOwnerOptions((current) => [...current, ...nextRows].filter((item, index, all) => all.findIndex((candidate) => candidate.id === item.id) === index));
    setOwnerPage(nextPage);
    setOwnerHasMore(Boolean(payload.hasMore));
  }

  async function loadMoreRelatedProducts() {
    const nextPage = relatedPage + 1;
    const params = new URLSearchParams({
      page: String(nextPage),
      pageSize: "12",
      q: debouncedRelatedProductSearch,
    });
    if (draft.id) params.set("excludeId", draft.id);
    if (draft.relatedProducts.length) params.set("selected", draft.relatedProducts.map(encodeURIComponent).join(","));
    const payload = await readAdminOptionResponse<{ data?: RelatedProductOption[]; hasMore?: boolean }>(
      await fetch(`/api/admin/products/options?${params.toString()}`, { cache: "no-store", credentials: "include" }),
    );
    const nextRows = Array.isArray(payload.data) ? payload.data : [];
    setRemoteProductOptions((current) => [...current, ...nextRows].filter((item, index, all) => all.findIndex((candidate) => candidate.id === item.id) === index));
    setRelatedPage(nextPage);
    setRelatedHasMore(Boolean(payload.hasMore));
  }

  function resetAdminBadgeEditor() {
    setBadgeDraft({ title: "", type: "", imageUrl: "", link: "", description: "" });
    setBadgeImageSource("upload");
    setBadgeImageName("");
    setEditingBadgeIndex(null);
  }

  function editAdminBadge(index: number) {
    const badge = draft.badges[index];
    if (!badge) return;
    const imageUrl = badge.imageUrl ?? "";
    const uploaded = isProbablyUploadedMediaUrl(imageUrl);
    setBadgeDraft({
      title: badge.title ?? "",
      type: badge.type ?? "",
      imageUrl,
      link: badge.link ?? "",
      description: badge.description ?? "",
    });
    setBadgeImageSource(uploaded || !imageUrl ? "upload" : "url");
    setBadgeImageName(uploaded ? mediaFileNameFromUrl(imageUrl) : "");
    setEditingBadgeIndex(index);
  }

  function saveAdminBadge() {
    const title = badgeDraft.title.trim();
    if (!title) return;
    const duplicate = draft.badges.some((badge, index) => badge.title === title && index !== editingBadgeIndex);
    if (duplicate) return;
    const normalizedBadge: ProductBadgeItem = {
      title,
      type: badgeDraft.type?.trim() || "",
      imageUrl: badgeDraft.imageUrl?.trim() || "",
      link: badgeDraft.link?.trim() || "",
      description: badgeDraft.description?.trim() || "",
    };
    set("badges", editingBadgeIndex === null ? [...draft.badges, normalizedBadge] : draft.badges.map((badge, index) => (index === editingBadgeIndex ? normalizedBadge : badge)));
    resetAdminBadgeEditor();
  }

  async function uploadAdminBadgeImage(file?: File) {
    if (!file) return;
    const error = localUploadFileError(file, MEDIA_UPLOAD_RULES.badge);
    if (error) return;
    const url = await onUploadBadgeImage(file);
    if (url) {
      setBadgeImageSource("upload");
      setBadgeDraft((prev) => ({ ...prev, imageUrl: url }));
      setBadgeImageName(file.name || mediaFileNameFromUrl(url));
    }
  }


  function requestRemoveAdminBadge(badge: ProductBadgeItem, index: number) {
    setBadgeDeleteCandidate({ badge, index });
  }

  function confirmRemoveAdminBadge() {
    if (!badgeDeleteCandidate) return;
    set("badges", draft.badges.filter((_, i) => i !== badgeDeleteCandidate.index));
    if (editingBadgeIndex === badgeDeleteCandidate.index) resetAdminBadgeEditor();
    setBadgeDeleteCandidate(null);
  }

  function isRelatedProductSelected(option: RelatedProductOption) {
    return draft.relatedProducts.includes(option.slug) || draft.relatedProducts.includes(option.id);
  }

  function toggleRelatedProduct(option: RelatedProductOption) {
    const slug = option.slug.trim();
    if (!slug) return;
    const selected = isRelatedProductSelected(option);
    const cleaned = draft.relatedProducts.filter((item) => item !== option.slug && item !== option.id);
    set("relatedProducts", selected ? cleaned : [...cleaned, slug]);
  }

  function resetAdminUpdateEditor() {
    setUpdateDraft({ title: "", type: "", date: persianTodayDate(), description: "" });
    setEditingUpdateIndex(null);
  }

  function editAdminUpdate(index: number) {
    const update = draft.updates[index];
    if (!update) return;
    setUpdateDraft({
      id: update.id,
      title: update.title ?? "",
      type: update.type || "",
      date: update.date || persianTodayDate(),
      description: update.description ?? "",
    });
    setEditingUpdateIndex(index);
  }

  function saveAdminUpdate() {
    const title = updateDraft.title.trim();
    const description = updateDraft.description.trim();
    if (!title || !description || !updateDraft.type.trim()) return;
    const normalized: ProductUpdateItem = {
      id: editingUpdateIndex === null ? `admin-upd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}` : draft.updates[editingUpdateIndex]?.id ?? updateDraft.id,
      title,
      type: updateDraft.type.trim(),
      date: updateDraft.date.trim() || persianTodayDate(),
      description,
    };
    set("updates", editingUpdateIndex === null ? [...draft.updates, normalized] : draft.updates.map((item, index) => (index === editingUpdateIndex ? normalized : item)));
    resetAdminUpdateEditor();
  }

  function requestRemoveAdminUpdate(update: ProductUpdateItem, index: number) {
    setUpdateDeleteCandidate({ update, index });
  }

  function confirmRemoveAdminUpdate() {
    if (!updateDeleteCandidate) return;
    const targetIndex = updateDeleteCandidate.index;
    set("updates", draft.updates.filter((_, i) => i !== targetIndex));
    if (editingUpdateIndex === targetIndex) resetAdminUpdateEditor();
    setUpdateDeleteCandidate(null);
  }

  function resetAdminFaqEditor() {
    setFaqDraft({ question: "", answer: "" });
    setEditingFaqIndex(null);
  }

  function editAdminFaq(index: number) {
    const item = draft.faq[index];
    if (!item) return;
    setFaqDraft({ question: item.question ?? "", answer: item.answer ?? "" });
    setEditingFaqIndex(index);
  }

  function saveAdminFaq() {
    const question = faqDraft.question.trim();
    const answer = faqDraft.answer.trim();
    if (!question || !answer) return;
    if (editingFaqIndex === null && draft.faq.length >= 8) return;
    const normalized = { question, answer };
    set("faq", editingFaqIndex === null ? [...draft.faq, normalized] : draft.faq.map((item, index) => (index === editingFaqIndex ? normalized : item)));
    resetAdminFaqEditor();
  }

  function removeAdminFaq(index: number) {
    set("faq", draft.faq.filter((_, itemIndex) => itemIndex !== index));
    if (editingFaqIndex === index) resetAdminFaqEditor();
  }

  function addManualGalleryUrls() {
    const urls = parseMediaUrls(manualGalleryUrls);
    if (!urls.length) return;
    set("gallery", appendGalleryUrls(draft.gallery, urls, draft.title || "تصویر گالری"));
    setManualGalleryUrls("");
    setManualGalleryOpen(false);
  }

  async function saveCroppedIcon(blob: Blob): Promise<boolean> {
    const file = new File([blob], "product-icon.jpg", { type: "image/jpeg" });
    if (validateUploadFile(file, MEDIA_UPLOAD_RULES.icon)) return false;
    const uploaded = await onUploadIcon(file);
    if (uploaded) setIconCropFile(null);
    return uploaded;
  }


  async function editSavedImage(kind: "icon" | "cover" | "gallery", url: string) {
    if (!url || loadingSavedMedia || uploading !== null || saving) return;
    setLoadingSavedMedia(kind);
    if (kind === "icon") setIconCropError("");
    if (kind === "cover") setCoverCropError("");
    if (kind === "gallery") setGalleryCropError("");
    try {
      const absoluteUrl = new URL(url, window.location.origin);
      if (!["http:", "https:"].includes(absoluteUrl.protocol)) throw new Error("آدرس این تصویر برای ویرایش مستقیم معتبر نیست.");
      const response = await fetch(absoluteUrl.toString(), {
        credentials: absoluteUrl.origin === window.location.origin ? "same-origin" : "omit",
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw new Error("دریافت تصویر ذخیره‌شده ناموفق بود.");
      const maxBytes = 12 * 1024 * 1024;
      const reportedSize = Number(response.headers.get("content-length") || "0");
      if (reportedSize > maxBytes) throw new Error("حجم تصویر برای ویرایش مستقیم بیش از حد مجاز است؛ فایل را دوباره آپلود کن.");
      const blob = await response.blob();
      if (!blob.size || blob.size > maxBytes) throw new Error("تصویر برای ویرایش مستقیم قابل پردازش نیست؛ فایل را دوباره آپلود کن.");
      const mime = blob.type.split(";")[0].trim().toLowerCase();
      const extension = absoluteUrl.pathname.toLowerCase().split(".").pop() ?? "";
      const supportedMime = ["image/jpeg", "image/png", "image/webp"];
      const fallbackMime = extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : ["jpg", "jpeg"].includes(extension) ? "image/jpeg" : "";
      const imageType = supportedMime.includes(mime) ? mime : mime === "application/octet-stream" || !mime ? fallbackMime : "";
      if (!imageType) throw new Error("فرمت تصویر ذخیره‌شده قابل ویرایش مستقیم نیست؛ یک فایل PNG، JPG یا WebP انتخاب کن.");
      const imageFile = new File([blob], `rawag-saved-${kind}.${imageType === "image/png" ? "png" : imageType === "image/webp" ? "webp" : "jpg"}`, { type: imageType });
      if (kind === "icon") setIconCropFile(imageFile);
      else if (kind === "cover") setCoverCropFile(imageFile);
      else {
        setGalleryCropSource(url);
        setGalleryCropFile(imageFile);
      }
    } catch (error) {
      const message = error instanceof TypeError
        ? "مرورگر اجازه دسترسی به فایل اصلی را نمی‌دهد. برای ویرایش این تصویر آن را دانلود و دوباره آپلود کن."
        : error instanceof Error ? error.message : "باز کردن تصویر برای ویرایش ناموفق بود.";
      if (kind === "icon") setIconCropError(message);
      else if (kind === "cover") setCoverCropError(message);
      else setGalleryCropError(message);
    } finally {
      setLoadingSavedMedia(null);
    }
  }

  async function saveCroppedGallery(blob: Blob): Promise<boolean> {
    if (!galleryCropSource) return false;
    const file = new File([blob], "product-gallery-edited.jpg", { type: "image/jpeg" });
    const error = validateUploadFile(file, MEDIA_UPLOAD_RULES.gallery);
    if (error) {
      setGalleryCropError(error);
      return false;
    }
    const newUrl = await onUploadGalleryFile(file);
    if (!newUrl) return false;
    const oldUrl = galleryCropSource;
    setDraft((prev) => ({
      ...prev,
      gallery: prev.gallery.map((item) => item.src === oldUrl ? { ...item, src: newUrl } : item),
    }));
    setGalleryCropSource("");
    setGalleryCropFile(null);
    setGalleryCropError("");
    return true;
  }

  function selectCoverForCrop(file?: File) {
    if (!file || uploading !== null || saving) return;
    const error = validateUploadFile(file, MEDIA_UPLOAD_RULES.cover);
    if (error) {
      setCoverCropError(error);
      return;
    }
    setCoverCropError("");
    setCoverCropFile(file);
  }

  async function saveCroppedCover(blob: Blob): Promise<boolean> {
    const file = new File([blob], "product-cover.jpg", { type: "image/jpeg" });
    const error = validateUploadFile(file, MEDIA_UPLOAD_RULES.cover);
    if (error) {
      setCoverCropError(error);
      return false;
    }
    const completed = await onUploadCover(file);
    if (completed) {
      setCoverCropFile(null);
      setCoverCropError("");
    }
    return completed;
  }

  function removeIcon() {
    if (!draft.iconImage) return;
    setMediaDeleteCandidate({ kind: "icon", src: draft.iconImage });
  }

  function removeCover() {
    if (!draft.coverImage) return;
    setMediaDeleteCandidate({ kind: "cover", src: draft.coverImage });
  }

  function removeGallery(src: string) {
    setMediaDeleteCandidate({ kind: draft.coverImage === src ? "cover" : "gallery", src });
  }

  function removeVideo() {
    if (!draft.videoUrl) return;
    setMediaDeleteCandidate({ kind: "video", src: draft.videoUrl });
  }

  function confirmMediaRemoval() {
    const candidate = mediaDeleteCandidate;
    if (!candidate) return;
    setDraft((prev) => {
      if (candidate.kind === "gallery") {
        return { ...prev, gallery: prev.gallery.filter((item) => item.src !== candidate.src) };
      }
      if (candidate.kind === "icon") return { ...prev, iconImage: "" };
      if (candidate.kind === "cover") {
        return {
          ...prev,
          coverImage: "",
          gallery: prev.gallery.filter((item) => item.src !== candidate.src),
        };
      }
      return { ...prev, videoUrl: "" };
    });
    setMediaDeleteCandidate(null);
  }

  function toggleContactMethod(value: ContactMethodValue) {
    const option = CONTACT_METHOD_OPTIONS.find((item) => item.value === value);
    const exists = draft.contactMethods.includes(value);
    setDraft((prev) => {
      const nextMethods = exists ? prev.contactMethods.filter((x) => x !== value) : [...prev.contactMethods, value];
      if (!exists || !option) return { ...prev, contactMethods: nextMethods };
      return { ...prev, contactMethods: nextMethods, [option.field]: "" } as Draft;
    });
  }

  return (
    <Card className="admin-product-editor-shell overflow-hidden">
      <UploadRulesDialog rule={uploadRule?.rule ?? null} onClose={() => setUploadRule(null)} onContinue={() => uploadRule?.onContinue()} />
      {leaveConfirmOpen ? (
        <div className="fixed inset-0 z-[95] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" role="presentation" onMouseDown={() => setLeaveConfirmOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="product-leave-title" onKeyDown={(event) => { if (event.key === "Escape") setLeaveConfirmOpen(false); }} className="w-full max-w-md rounded-[2rem] border border-amber-100 bg-white p-5 text-right shadow-[0_30px_90px_rgba(15,23,42,0.22)]" onMouseDown={(event) => event.stopPropagation()}>
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-100"><AlertTriangle className="h-5 w-5" /></span>
              <div>
                <h2 id="product-leave-title" className="text-base font-black text-slate-950">تغییرات ذخیره نشده‌اند</h2>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">اگر از فرم خارج شوی، تغییرات فعلی از دست می‌روند.</p>
              </div>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="secondary" onClick={() => setLeaveConfirmOpen(false)} autoFocus className="sm:flex-1">ادامه ویرایش</Button>
              <Button variant="danger" onClick={() => { setLeaveConfirmOpen(false); onCancel(); }} className="sm:flex-1">خروج بدون ذخیره</Button>
            </div>
          </div>
        </div>
      ) : null}
      {mediaDeleteCandidate ? (
        <div className="fixed inset-0 z-[94] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" role="presentation" onMouseDown={() => setMediaDeleteCandidate(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="product-media-delete-title" onKeyDown={(event) => { if (event.key === "Escape") setMediaDeleteCandidate(null); }} className="w-full max-w-md rounded-[2rem] border border-rose-100 bg-white p-5 text-right shadow-[0_30px_90px_rgba(15,23,42,0.22)]" onMouseDown={(event) => event.stopPropagation()}>
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-100"><Trash2 className="h-5 w-5" /></span>
              <div>
                <h2 id="product-media-delete-title" className="text-base font-black text-slate-950">حذف رسانه محصول</h2>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                  {mediaDeleteCandidate.kind === "cover"
                    ? "این تصویر کاور محصول است و ممکن است در گالری هم باشد. با ذخیره تغییرات، از کاور و گالری محصول جدا می‌شود؛ فایل اصلی حذف دائمی نمی‌شود."
                    : "این رسانه با ذخیره تغییرات از محصول جدا می‌شود. فایل اصلی و رسانه‌های استفاده‌شده در جاهای دیگر حذف دائمی نمی‌شوند."}
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="secondary" onClick={() => setMediaDeleteCandidate(null)} autoFocus className="sm:flex-1">انصراف</Button>
              <Button variant="danger" onClick={confirmMediaRemoval} className="sm:flex-1"><Trash2 className="h-4 w-4" /> تأیید حذف</Button>
            </div>
          </div>
        </div>
      ) : null}
      <div className="border-b border-slate-100 bg-slate-50 p-4">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
          <div>
            <p className="text-xs font-black text-violet-700">{draft.id ? "ویرایش" : "ثبت محصول جدید"}</p>
            <h2 className="mt-1 text-xl font-black text-slate-950">{draft.title || "محصول به نام کاربر"}</h2>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">فقط حوزه‌ای را که نیاز به اصلاح دارد انتخاب کن؛ هر Workspace مستقل است و تصمیم انتشار از ویرایش محتوا جدا نگه داشته می‌شود.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {draft.id ? <StatusBadge status={draft.status} /> : <Badge tone="violet">New</Badge>}
            {draft.id ? <button type="button" onClick={handleEditorCancel} className="ravaj-back-link"><ArrowRight className="h-4 w-4" aria-hidden="true" /> بازگشت به جزئیات</button> : null}
          </div>
        </div>
      </div>

      <div className="grid items-start gap-4 p-4 xl:grid-cols-[220px_minmax(0,1fr)_320px]">
        <nav className="admin-product-editor-nav xl:sticky xl:top-4" aria-label="بخش‌های ویرایش محصول">
          <div className="admin-product-editor-nav-track">
            {PRODUCT_EDITOR_WORKSPACES.map((workspace) => {
              const Icon = workspace.icon;
              const selected = activeWorkspace === workspace.id;
              const errorCount = workspaceErrorCounts[workspace.id] ?? 0;
              return (
                <button
                  key={workspace.id}
                  type="button"
                  onClick={() => setActiveWorkspace(workspace.id)}
                  aria-current={selected ? "page" : undefined}
                  className={cn("admin-product-editor-nav-item", selected && "admin-product-editor-nav-item-active")}
                >
                  <span className="admin-product-editor-nav-icon"><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-black">{workspace.label}</span>
                    <span className="mt-0.5 hidden text-xs font-bold leading-5 text-slate-400 xl:block">{workspace.hint}</span>
                  </span>
                  {errorCount ? <span className="grid h-6 min-w-6 place-items-center rounded-full bg-rose-50 px-1.5 text-xs font-black text-rose-600 ring-1 ring-rose-100">{errorCount.toLocaleString("fa-IR")}</span> : null}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="admin-product-editor-workspace min-w-0 space-y-5">
          <div className="admin-product-editor-workspace-intro">
            <p className="text-xs font-black text-violet-700">{PRODUCT_EDITOR_WORKSPACES.find((item) => item.id === activeWorkspace)?.label}</p>
            <p className="mt-1 text-sm font-bold leading-7 text-slate-500">{PRODUCT_EDITOR_WORKSPACES.find((item) => item.id === activeWorkspace)?.hint}</p>
          </div>
          {activeWorkspace === "governance" ? (
          <Section title="مالک و وضعیت" subtitle="مالک، ریسک و زمان‌بندی را مدیریت کن؛ تصمیم وضعیت از صفحه Review جداست." icon={UserRound}>
            <div className="mb-3 rounded-2xl bg-amber-50/70 p-3 text-xs font-bold leading-6 text-amber-800 ring-1 ring-amber-100">
              تغییر مالک، ریسک یا زمان‌بندی انتشار از عملیات مدیریتی حساس است و در Audit ثبت می‌شود. وضعیت محصول فقط از صفحه Review تغییر می‌کند.
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="md:col-span-2 space-y-3">
                <p className="text-xs font-black text-slate-700">صاحب محصول</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[{ value: "existing" as const, label: "انتخاب از کاربران و پروفایل‌های موجود" }, { value: "new" as const, label: "ثبت صاحب محصول جدید" }].map((option) => (
                    <button key={option.value} type="button" onClick={() => setDraft((prev) => ({ ...prev, ownerMode: option.value }))} className={cn("min-h-12 cursor-pointer rounded-2xl border px-3 py-2 text-right text-xs font-black transition-all duration-200", draft.ownerMode === option.value ? "border-violet-400 bg-violet-50 text-violet-800 shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50/30")}>
                      {option.label}
                    </button>
                  ))}
                </div>
                {draft.ownerMode === "new" ? (
                  <div className="grid gap-3 rounded-2xl border border-violet-100 bg-violet-50/40 p-3 sm:grid-cols-2">
                    <Field label="نام صاحب محصول *" error={showValidation ? validationErrors.creatorId : ""}>
                      <TextInput value={draft.newOwnerName} onChange={(value) => set("newOwnerName", value)} placeholder="نام یا نام نمایشی" />
                    </Field>
                    <Field label="شهر (اختیاری)"><TextInput value={draft.newOwnerCity} onChange={(value) => set("newOwnerCity", value)} /></Field>
                    <Field label="شماره (اختیاری)"><TextInput value={draft.newOwnerPhone} onChange={(value) => set("newOwnerPhone", value)} /></Field>
                    <Field label="ایمیل (اختیاری)"><TextInput value={draft.newOwnerEmail} onChange={(value) => set("newOwnerEmail", value)} /></Field>
                    <div className="sm:col-span-2"><AdminAvatarUploadField label="تصویر صاحب محصول" value={draft.newOwnerAvatar} onChange={(value) => set("newOwnerAvatar", value)} onBusyChange={onAvatarBusyChange} /></div>
                    <p className="self-center text-xs font-bold leading-6 text-violet-700">این پروفایل ابتدا تحویل‌داده‌نشده است و امکان ورود ندارد. با ذخیره نهایی، مالک و محصول هم‌زمان ثبت می‌شوند.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-500" />
                      <input value={ownerSearch} onChange={(event) => setOwnerSearch(event.target.value)} placeholder="جست‌وجوی نام، شناسه، شماره یا ایمیل…" className={cn("admin-input pr-9", showValidation && validationErrors.creatorId && "admin-input-error")} />
                    </div>
                    <div className="max-h-56 space-y-1 overflow-auto rounded-2xl border border-slate-100 bg-white p-2 admin-scrollbar">
                      {ownerOptions.map((owner) => {
                        const active = draft.creatorId === owner.id;
                        return (
                          <button key={owner.id} type="button" onClick={() => setDraft((prev) => ({ ...prev, creatorId: owner.id, creatorName: owner.name || owner.label || prev.creatorName }))} className={cn("flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-right text-xs font-black transition-colors duration-200", active ? "bg-violet-600 text-white" : "text-slate-600 hover:bg-violet-50 hover:text-violet-700")}>
                            {owner.avatar ? <ResilientImage src={owner.avatar} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" fallback={<span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-100 text-violet-700">{(owner.label || "?").slice(0, 1)}</span>} /> : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-100 text-violet-700">{(owner.label || "?").slice(0, 1)}</span>}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate">{owner.label}</span>
                              <span dir="ltr" className={cn("block truncate text-[10px]", active ? "text-violet-100" : "text-slate-400")}>{owner.id}</span>
                            </span>
                            {owner.provisionedByAdmin ? <span className={cn("rounded-full px-2 py-1 text-[10px]", active ? "bg-white/15 text-white" : "bg-amber-50 text-amber-700")}>{owner.claimStatus === "handed_over" ? "تحویل‌شده" : "ثبت ادمین"}</span> : null}
                          </button>
                        );
                      })}
                      {!ownerOptions.length ? <p className="p-3 text-center text-xs font-bold text-slate-400">پروفایلی پیدا نشد.</p> : null}
                      {ownerHasMore ? <button type="button" onClick={() => void loadMoreOwners()} className="w-full cursor-pointer rounded-xl bg-slate-50 px-3 py-2 text-xs font-black text-violet-700">نمایش بیشتر</button> : null}
                    </div>
                    {showValidation && validationErrors.creatorId ? <p className="text-xs text-rose-600">{validationErrors.creatorId}</p> : null}
                  </div>
                )}
              </div>
              <Field label="نام نمایشی سازنده" hint="به‌صورت پیش‌فرض نام صاحب محصول استفاده می‌شود.">
                <TextInput value={draft.ownerMode === "new" ? draft.newOwnerName : draft.creatorName} onChange={(v) => draft.ownerMode === "new" ? set("newOwnerName", v) : set("creatorName", v)} placeholder="نام صاحب محصول" />
              </Field>
              <div className="rounded-2xl border border-violet-100 bg-violet-50/45 p-3">
                <p className="text-xs font-black text-slate-600">وضعیت بررسی/انتشار</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <Badge tone={statusTone(draft.status)}>{REVIEW_STATUS_OPTIONS.find(([value]) => value === draft.status)?.[1] ?? draft.status}</Badge>
                  {draft.id ? <Link href={`/admin/products/${encodeURIComponent(draft.id)}`} className="text-xs font-black text-violet-700 hover:text-violet-900">تغییر از صفحه بررسی</Link> : null}
                </div>
                <p className="mt-2 text-xs font-bold leading-6 text-slate-500">ذخیره فرم، وضعیت محصول را تغییر نمی‌دهد؛ تصمیم تأیید/رد از صفحه Review انجام می‌شود.</p>
              </div>
              <Field label="سطح ریسک">
                <Select value={draft.riskLevel} onChange={(v) => set("riskLevel", v)}>
                  {RISK_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </Select>
              </Field>
              <Field label="زمان‌بندی تأیید" hint="اگر برای آینده بگذاری و وضعیت approved/published باشد، تا زمان سررسید در pending_review می‌ماند.">
                <JalaliDateTimeInput value={draft.scheduledApprovalAt} onChange={(v) => set("scheduledApprovalAt", v)} />
              </Field>
              <Field label="تاریخ انتشار/تأیید">
                <JalaliDateTimeInput value={draft.publishedAt} onChange={(v) => set("publishedAt", v)} />
              </Field>
            </div>
          </Section>
          ) : null}

          {activeWorkspace === "content" ? (
          <Section title="مشخصات اصلی محصول" subtitle="مشخصات اصلی محصول را ویرایش کن؛ این اطلاعات پایه نمایش محصول در سایت هستند." icon={PackagePlus}>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="عنوان محصول" error={showValidation ? validationErrors.title : ""}><TextInput value={draft.title} invalid={showValidation && Boolean(validationErrors.title)} onChange={(v) => set("title", v)} placeholder="نام محصول" /></Field>
              <Field label="دسته‌بندی" error={showValidation ? validationErrors.category : ""}>
                <Select value={draft.category} invalid={showValidation && Boolean(validationErrors.category)} onChange={(v) => { set("category", v); set("kind", KIND_BY_CATEGORY[v] ?? draft.kind); }}>
                  <option value="">انتخاب دسته…</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label="نوع فنی">
                <Select value={draft.kind} onChange={(v) => set("kind", v)}>{KIND_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
              </Field>
              <Field label="مرحله محصول">
                <Select value={draft.stage} onChange={(v) => set("stage", v)}>{STAGE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}</Select>
              </Field>
            </div>
            <div className="mt-3 space-y-3">
              <Field label="توضیح زیر عنوان" hint={`${draft.tagline.length}/${PRODUCT_TAGLINE_MAX_LENGTH} کاراکتر؛ برای خط کوتاه زیر نام محصول.`} error={showValidation ? validationErrors.tagline : ""}>
                <TextInput value={draft.tagline} invalid={showValidation && Boolean(validationErrors.tagline)} onChange={(v) => set("tagline", v)} placeholder="وب‌سایت رزرو آنلاین میز برای کافه‌ها و رستوران‌ها" maxLength={PRODUCT_TAGLINE_MAX_LENGTH} />
              </Field>
              <Field label="توضیح کوتاه" hint="یک توضیح کوتاه که زیر نام و آیکون صفحه محصول نمایش داده می‌شود." error={showValidation ? validationErrors.shortDescription : ""}>
                <TextArea value={draft.shortDescription} invalid={showValidation && Boolean(validationErrors.shortDescription)} onChange={(v) => set("shortDescription", v)} rows={3} maxLength={PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH} placeholder="رزرویار به رستوران‌ها و کافه‌ها کمک می‌کند رزرو میزها را آنلاین، ساده و منظم مدیریت کنند..." />
              </Field>
              <Field label="معرفی کامل محصول" error={showValidation ? validationErrors.description : ""}><TextArea value={draft.description} invalid={showValidation && Boolean(validationErrors.description)} onChange={(v) => set("description", v)} rows={6} maxLength={PRODUCT_DESCRIPTION_MAX_LENGTH} /></Field>
              <Field label="تگ‌ها" hint="برای جست‌وجو و دسته‌بندی؛ با کاما، ویرگول فارسی یا خط جدید جدا کن."><TextInput value={draft.tags} onChange={(v) => set("tags", v)} placeholder="AI، SaaS، ابزار تیمی" /></Field>
              <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-3">
                <p className="mb-2 text-xs font-black text-slate-700">نمایش ویژه در لندینگ</p>
                <div className="flex flex-wrap gap-2">
                  {LANDING_BADGE_TAGS.map((tag) => {
                    const tags = asList(draft.tags);
                    const active = tags.includes(tag);
                    return (
                      <button key={tag} type="button" onClick={() => set("tags", active ? tags.filter((item) => item !== tag).join("، ") : [...tags, tag].join("، "))} className={cn("rounded-2xl px-3 py-2 text-[11px] font-black ring-1 transition", active ? "bg-amber-400 text-slate-950 ring-amber-300 shadow-lg shadow-amber-100" : "bg-white text-slate-500 ring-amber-100 hover:bg-amber-50 hover:text-amber-700")}>
                        {active ? "✓ " : "+ "}{tag}
                      </button>
                    );
                  })}
                </div>
              </div>

            </div>
          </Section>
          ) : null}

          {activeWorkspace === "media" ? (
          <Section title="رسانه‌ها: آیکون، تصویر و ویدیو" icon={Images}>
            <div className="mb-4 rounded-2xl bg-violet-50/70 p-3 ring-1 ring-violet-100">
              <div className="grid gap-3 md:grid-cols-[132px_1fr]">
                <div className="relative mx-auto h-28 w-28 overflow-hidden rounded-[32px] bg-white shadow-lg shadow-violet-100 ring-1 ring-violet-100 md:mx-0">
                  {draft.iconImage ? <RuntimeImage src={draft.iconImage} alt="product icon" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs font-black text-violet-300">آیکون</div>}
                </div>
                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-black text-slate-700">آیکون محصول</p>
                    <p className="mt-1 text-[11px] font-bold leading-5 text-slate-500">این آیکون در لندینگ و کنار نام محصول در صفحه جزئیات نمایش داده می‌شود و مستقل از کاور است.</p>
                  </div>
                  {iconCropFile ? (
                    <SquareImageCropper
                      file={iconCropFile}
                      busy={uploading === "icon"}
                      viewport={220}
                      output={320}
                      title="تنظیم آیکون محصول"
                      hint="تصویر را جابه‌جا کن یا از ۲۵ تا ۴۰۰ درصد بزرگ و کوچک کن؛ خروجی مربعی ذخیره می‌شود."
                      confirmLabel="ذخیره آیکون"
                      onCancel={() => setIconCropFile(null)}
                      onConfirm={saveCroppedIcon}
                    />
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={uploading === "icon"} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.icon, () => iconUploadInputRef.current?.click())} className={cn("inline-flex h-10 cursor-pointer items-center gap-2 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition-colors duration-150 hover:bg-violet-800 hover:shadow-lg hover:shadow-violet-100", uploading === "icon" && "opacity-75")}>
                          {uploading === "icon" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                          {draft.iconImage ? "تغییر آیکون" : "آپلود آیکون"}
                        </button>
                        {draft.iconImage ? <button type="button" disabled={uploading !== null || saving || loadingSavedMedia !== null} onClick={() => void editSavedImage("icon", draft.iconImage)} className="admin-soft-link cursor-pointer bg-violet-100 text-violet-800 ring-violet-200 hover:bg-violet-200"><PencilLine className="h-3.5 w-3.5" />{loadingSavedMedia === "icon" ? "در حال باز کردن…" : "ویرایش قاب آیکون فعلی"}</button> : null}
                        <input ref={iconUploadInputRef} type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading === "icon"} className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file && !localUploadFileError(file, MEDIA_UPLOAD_RULES.icon)) setIconCropFile(file); e.currentTarget.value = ""; }} />
                        <button type="button" onClick={() => setManualIconOpen((prev) => !prev)} className="admin-soft-link bg-white text-slate-700 ring-slate-100 hover:bg-slate-100">
                          <Link2 className="h-3.5 w-3.5" /> {manualIconOpen ? "بستن URL آیکون" : "تنظیم URL آیکون"}
                        </button>
                        {draft.iconImage ? (
                          <button type="button" onClick={() => { void removeIcon(); }} className="group admin-soft-link bg-rose-50 text-rose-700 ring-rose-100 hover:bg-rose-100">
                            <X className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-90" /> حذف/خالی آیکون
                          </button>
                        ) : null}
                      </div>
                      {iconCropError ? <p role="alert" className="text-xs font-bold leading-6 text-rose-600">{iconCropError}</p> : null}
                      {manualIconOpen ? (
                        <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-100">
                          <Field label="URL آیکون برای ویرایش دستی" hint="بهتر است تصویر مربعی باشد؛ اگر نیاز به کراپ داری از آپلود آیکون استفاده کن.">
                            <TextInput value={draft.iconImage} onChange={(v) => set("iconImage", v)} placeholder="https://example.com/icon.webp" />
                          </Field>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-[160px_1fr]">
              <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-100">
                {draft.coverImage ? <ResilientImage src={draft.coverImage} alt="پیش‌نمایش کاور محصول" className="h-full w-full object-cover" fallback={<div className="grid h-full place-items-center text-xs font-black text-rose-500">کاور قابل دریافت نیست</div>} /> : <div className="grid h-full place-items-center text-xs font-black text-slate-400">کاور</div>}
                {draft.coverImage ? <span className="absolute bottom-2 right-2 rounded-full bg-white/90 px-2 py-1 text-[10px] font-black text-violet-700 shadow">کاور فعلی</span> : null}
              </div>
              <div className="min-w-0 space-y-3">
                <div>
                  <p className="text-xs font-black text-slate-700">کاور محصول</p>
                  <p className="mt-1 text-[11px] font-bold leading-6 text-slate-500">کاور در قالب افقی ۱۶:۹ برش می‌خورد. می‌توانی قبل از آپلود تصویر را زوم و جابه‌جا کنی.</p>
                </div>
                {coverCropFile ? (
                  <SquareImageCropper
                    file={coverCropFile}
                    busy={uploading === "cover"}
                    viewport={272}
                    viewportHeight={153}
                    output={1280}
                    outputHeight={720}
                    outputMimeType="image/jpeg"
                    title="تنظیم قاب کاور محصول"
                    hint="قسمت دلخواه را در کادر ۱۶:۹ قرار بده؛ زوم ۲۵ تا ۴۰۰ درصد و جابه‌جایی با لمس یا ماوس پشتیبانی می‌شود."
                    confirmLabel="تأیید قاب و آپلود کاور"
                    onCancel={() => { setCoverCropFile(null); setCoverCropError(""); }}
                    onConfirm={saveCroppedCover}
                  />
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={uploading !== null || saving} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.cover, () => coverUploadInputRef.current?.click())} className={cn("inline-flex h-10 cursor-pointer items-center gap-2 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition-colors duration-200 hover:bg-violet-800 hover:shadow-lg hover:shadow-violet-100", uploading !== null && "opacity-75")}>
                      {uploading === "cover" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      {draft.coverImage ? "تغییر و تنظیم قاب کاور" : "آپلود و تنظیم قاب کاور"}
                    </button>
                    {draft.coverImage ? <button type="button" disabled={uploading !== null || saving || loadingSavedMedia !== null} onClick={() => void editSavedImage("cover", draft.coverImage)} className="admin-soft-link cursor-pointer bg-violet-100 text-violet-800 ring-violet-200 hover:bg-violet-200"><PencilLine className="h-3.5 w-3.5" />{loadingSavedMedia === "cover" ? "در حال باز کردن…" : "ویرایش قاب کاور فعلی"}</button> : null}
                    <input ref={coverUploadInputRef} type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading !== null || saving} className="hidden" onChange={(e) => { selectCoverForCrop(e.target.files?.[0]); e.currentTarget.value = ""; }} />
                    <button type="button" disabled={uploading !== null || saving} onClick={() => setManualCoverOpen((prev) => !prev)} className="admin-soft-link cursor-pointer bg-white text-slate-700 ring-slate-100 hover:bg-slate-100">
                      <Link2 className="h-3.5 w-3.5" /> {manualCoverOpen ? "بستن URL کاور" : "تنظیم URL کاور"}
                    </button>
                    {draft.coverImage ? (
                      <button type="button" disabled={uploading !== null || saving} onClick={() => { void removeCover(); }} className="group admin-soft-link cursor-pointer bg-rose-50 text-rose-700 ring-rose-100 hover:bg-rose-100">
                        <X className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-90" /> حذف کاور
                      </button>
                    ) : null}
                  </div>
                )}
                {coverCropError ? <p role="alert" className="text-xs font-black leading-5 text-rose-600">{coverCropError}</p> : null}
                <p className="text-[11px] font-bold leading-5 text-slate-400">آدرس خام کاور در حالت عادی نمایش داده نمی‌شود. برای وارد کردن تصویر از سایت دیگر، «تنظیم URL کاور» را باز کن.</p>
                {manualCoverOpen ? (
                  <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
                    <Field label="URL کاور برای ویرایش دستی" hint="می‌تواند Blob، CDN یا لینک مستقیم تصویر از سرویس دیگر باشد.">
                      <TextInput value={draft.coverImage} onChange={(v) => set("coverImage", v)} placeholder="https://example.com/image.webp" />
                    </Field>
                  </div>
                ) : null}
              </div>
            </div>
            <div className="mt-4 space-y-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-black text-slate-600">گالری تصاویر ({draft.gallery.length.toLocaleString("fa-IR")})</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setManualGalleryOpen((prev) => !prev)} className="admin-soft-link bg-white text-slate-700 ring-slate-100 hover:bg-slate-100"><ImagePlus className="h-3.5 w-3.5" /> {manualGalleryOpen ? "بستن URL گالری" : "افزودن URL تصاویر"}</button>
                  <button type="button" disabled={uploading === "gallery"} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.gallery, () => galleryUploadInputRef.current?.click())} className={cn("admin-soft-link cursor-pointer bg-white text-slate-700 ring-slate-100 hover:bg-slate-100", uploading === "gallery" && "opacity-75")}>
                    {uploading === "gallery" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} آپلود چند تصویر
                  </button>
                  <input ref={galleryUploadInputRef} type="file" multiple accept="image/png,image/jpeg,image/webp" disabled={uploading === "gallery"} className="hidden" onChange={(e) => { void onUploadGallery(e.target.files); e.currentTarget.value = ""; }} />
                </div>
              </div>
              {manualGalleryOpen ? (
                <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-100">
                  <Field label="URL تصاویر گالری" hint="برای چند تصویر، URLها را با کاما یا خط جدید جدا کن. لینک خارجی، CDN یا Blob قابل قبول است.">
                    <TextArea
                      value={manualGalleryUrls}
                      onChange={setManualGalleryUrls}
                      rows={3}
                      placeholder={"https://example.com/one.webp, https://example.com/two.jpg"}
                    />
                  </Field>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={addManualGalleryUrls} className="admin-soft-link bg-violet-700 text-white ring-violet-100 hover:bg-violet-800">
                      <ImagePlus className="h-3.5 w-3.5" /> افزودن به گالری
                    </button>
                    <button type="button" onClick={() => { setManualGalleryUrls(""); setManualGalleryOpen(false); }} className="admin-soft-link bg-slate-100 text-slate-700 ring-slate-100 hover:bg-slate-200">
                      انصراف
                    </button>
                  </div>
                </div>
              ) : null}
              {galleryCropFile ? (
                <SquareImageCropper
                  file={galleryCropFile}
                  busy={uploading === "gallery"}
                  viewport={272}
                  viewportHeight={153}
                  output={1280}
                  outputHeight={720}
                  outputMimeType="image/jpeg"
                  title="تنظیم قاب تصویر گالری"
                  hint="تصویر فعلی را از ۲۵ تا ۴۰۰ درصد کوچک یا بزرگ کن و جای آن را تنظیم کن."
                  confirmLabel="تأیید و جایگزینی تصویر گالری"
                  onCancel={() => { setGalleryCropFile(null); setGalleryCropSource(""); setGalleryCropError(""); }}
                  onConfirm={saveCroppedGallery}
                />
              ) : null}
              {galleryCropError ? <p role="alert" className="text-xs font-bold leading-6 text-rose-600">{galleryCropError}</p> : null}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {draft.gallery.map((item) => (
                  <div key={item.src} className="group relative overflow-hidden rounded-2xl bg-white ring-1 ring-slate-100">
                    <RuntimeImage src={item.src} alt={item.alt || "gallery"} className="h-28 w-full object-cover transition duration-500 group-hover:scale-105" />
                    <span className="absolute bottom-2 left-2 rounded-full bg-white/90 px-2 py-1 text-[10px] font-black text-slate-700 shadow">گالری</span>
                    <div className="absolute left-2 top-2 flex gap-1.5">
                      <button type="button" disabled={uploading !== null || saving || loadingSavedMedia !== null || galleryCropFile !== null} onClick={() => void editSavedImage(item.src === draft.coverImage ? "cover" : "gallery", item.src)} aria-label={`ویرایش قاب ${item.title || "تصویر گالری"}`} title="ویرایش قاب تصویر فعلی" className="grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-white/95 text-violet-700 shadow transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50"><PencilLine className="h-4 w-4" /></button>
                      <button type="button" onClick={() => removeGallery(item.src)} aria-label={`حذف ${item.title || "تصویر گالری"}`} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-white/95 text-rose-600 shadow transition hover:bg-rose-50"><X className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 space-y-3 rounded-2xl bg-slate-950/95 p-3 ring-1 ring-slate-900/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-black text-white">ویدیوی معرفی</p>
                  <p className="mt-1 text-[11px] font-bold text-slate-400">لینک خام نمایش داده نمی‌شود؛ ویدیو را همین‌جا پخش، توقف یا تمام‌صفحه کن.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setManualVideoOpen((prev) => !prev)} className="admin-soft-link bg-white/10 text-white ring-white/10 hover:bg-white/20">
                    <Link2 className="h-3.5 w-3.5" /> {manualVideoOpen ? "بستن لینک دستی" : "تنظیم لینک دستی"}
                  </button>
                  {draft.videoUrl ? (
                    <button type="button" onClick={() => { void removeVideo(); }} className="group admin-soft-link bg-rose-500/15 text-rose-100 ring-rose-400/20 hover:bg-rose-500/25">
                      <X className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-90" /> حذف ویدیو
                    </button>
                  ) : null}
                  <button type="button" disabled={uploading === "video"} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.video, () => videoUploadInputRef.current?.click())} className={cn("admin-soft-link cursor-pointer bg-white text-slate-950 ring-white hover:bg-slate-100", uploading === "video" && "opacity-75")}>
                    {uploading === "video" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Video className="h-3.5 w-3.5" />}
                    آپلود ویدیو
                  </button>
                  <input ref={videoUploadInputRef} type="file" accept="video/mp4,video/webm" disabled={uploading === "video"} className="hidden" onChange={(e) => { void onUploadVideo(e.target.files?.[0]); e.currentTarget.value = ""; }} />
                </div>
              </div>
              <ProductVideoPlayer src={draft.videoUrl} title={draft.title || "ویدیوی محصول"} compact />
              {manualVideoOpen ? (
                <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-100">
                  <Field label="آدرس ویدیو برای ویرایش دستی" hint="برای نمایش بهتر، فایل مستقیم MP4 یا WEBM وارد کن.">
                    <TextInput value={draft.videoUrl} onChange={(v) => set("videoUrl", v)} placeholder="https://example.com/video.mp4" />
                  </Field>
                </div>
              ) : null}
            </div>
          </Section>
          ) : null}

          {activeWorkspace === "contact" ? (
          <Section title="لینک اصلی محصول" subtitle="آدرسی که کاربر از صفحه محصول برای مشاهده یا ورود به محصول استفاده می‌کند." icon={Link2}>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="لینک مشاهده محصول" hint="این لینک دکمه اصلی «مشاهده محصول» در صفحه جزئیات محصول می‌شود."><TextInput value={draft.demoUrl} onChange={(v) => set("demoUrl", v)} placeholder="https://example.com/product" /></Field>
            </div>
          </Section>
          ) : null}

          {activeWorkspace === "specs" ? (
          <Section title="جزئیات صفحه محصول و تنظیمات تعامل" icon={ClipboardList}>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="مسئله‌ای که حل می‌کند"><TextArea value={draft.problem} onChange={(v) => set("problem", v)} rows={3} placeholder="کاربر با چه مسئله‌ای روبه‌روست؟" /></Field>
              <Field label="راه‌حل و ارزش پیشنهادی"><TextArea value={draft.solution} onChange={(v) => set("solution", v)} rows={3} placeholder="محصول چطور مسئله را حل می‌کند؟" /></Field>
              <Field label="مزیت رقابتی"><TextArea value={draft.competitiveAdvantage} onChange={(v) => set("competitiveAdvantage", v)} rows={3} placeholder="تفاوت اصلی با گزینه‌های دیگر" /></Field>
              <Field label="مدل کسب‌وکار">
                <Select value={draft.businessModel} onChange={(v) => set("businessModel", v)}>
                  <option value="">انتخاب مدل کسب‌وکار…</option>
                  {PRODUCT_EDIT_BUSINESS_MODELS.map((item) => <option key={item} value={item}>{item}</option>)}
                </Select>
              </Field>
              <Field label="بازار هدف">
                <Select value={draft.targetMarkets} onChange={(v) => set("targetMarkets", v)}>
                  <option value="">انتخاب بازار هدف…</option>
                  {PRODUCT_EDIT_TARGET_MARKETS.map((item) => <option key={item} value={item}>{item}</option>)}
                </Select>
              </Field>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <InteractionToggle title="رأی‌ها" active={draft.allowVotes} onClick={() => set("allowVotes", !draft.allowVotes)} />
              <InteractionToggle title="گفت‌وگوها" active={draft.allowDiscussions} onClick={() => set("allowDiscussions", !draft.allowDiscussions)} />
              <InteractionToggle title="حمایت" active={draft.allowSupport} onClick={() => set("allowSupport", !draft.allowSupport)} />
            </div>
          </Section>
          ) : null}

          {activeWorkspace === "supplemental" ? (
          <Section title="نشان‌ها، محصولات مرتبط و آپدیت‌ها" subtitle="محتوای تکمیلی را فقط وقتی لازم است تغییر بده؛ این بخش جزو جریان اصلی ویرایش نیست." icon={Sparkles}>
              <div className="space-y-3">

                <div className="space-y-3 p-4 pt-0">
                <div className="rounded-[1.6rem] bg-slate-50 p-4 ring-1 ring-violet-100">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-black text-slate-900">{editingBadgeIndex === null ? "ثبت نشان جدید" : `ویرایش نشان «${draft.badges[editingBadgeIndex]?.title || badgeDraft.title || "انتخاب‌شده"}»`}</p>
                      <p className="mt-1 text-[11px] font-bold text-slate-500">برای هر نشان می‌توانی تصویر، لینک مدرک و توضیح جدا ثبت کنی؛ برای ویرایش روی کارت نشان کلیک کن.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {editingBadgeIndex !== null ? <button type="button" onClick={resetAdminBadgeEditor} className="rounded-2xl bg-white px-3 py-1.5 text-[10px] font-black text-slate-500 ring-1 ring-violet-100 transition hover:bg-violet-50 hover:text-violet-700">انصراف</button> : null}
                      <ShieldCheck className="h-5 w-5 text-violet-600" />
                    </div>
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    <TextInput value={badgeDraft.title} onChange={(v) => setBadgeDraft((prev) => ({ ...prev, title: v }))} placeholder="عنوان نشان؛ مثل نماد اعتماد" />
                    <BadgeTypeButtonGroup value={badgeDraft.type ?? ""} onChange={(value) => setBadgeDraft((prev) => ({ ...prev, type: value }))} />
                    <div className="space-y-2 rounded-2xl bg-white/70 p-2 ring-1 ring-violet-100 md:col-span-2">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <button type="button" onClick={() => { setBadgeImageSource("upload"); setBadgeDraft((prev) => ({ ...prev, imageUrl: "" })); setBadgeImageName(""); }} className={cn("rounded-2xl px-3 py-2 text-[11px] font-black ring-1 transition", badgeImageSource === "upload" ? "bg-violet-700 text-white ring-violet-700 shadow-lg shadow-violet-100" : "bg-white text-slate-500 ring-violet-100 hover:bg-violet-50 hover:text-violet-700")}>آپلود تصویر</button>
                        <button type="button" onClick={() => { setBadgeImageSource("url"); setBadgeDraft((prev) => ({ ...prev, imageUrl: "" })); setBadgeImageName(""); }} className={cn("rounded-2xl px-3 py-2 text-[11px] font-black ring-1 transition", badgeImageSource === "url" ? "bg-violet-700 text-white ring-violet-700 shadow-lg shadow-violet-100" : "bg-white text-slate-500 ring-violet-100 hover:bg-violet-50 hover:text-violet-700")}>لینک مستقیم تصویر</button>
                      </div>
                      {badgeImageSource === "url" ? (
                        <TextInput value={badgeDraft.imageUrl ?? ""} onChange={(v) => { setBadgeImageName(""); setBadgeDraft((prev) => ({ ...prev, imageUrl: v })); }} placeholder="https://example.com/badge.png" />
                      ) : (
                        <>
                          <button type="button" disabled={uploading !== null} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.badge, () => badgeUploadInputRef.current?.click())} className={["inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-violet-100 bg-white px-3 text-[11px] font-black text-violet-700 transition hover:bg-violet-50", uploading === "badge" ? "opacity-60" : ""].join(" ")}>
                            {uploading === "badge" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
                            {badgeDraft.imageUrl ? "تغییر عکس" : "آپلود عکس"}
                          </button>
                          <input ref={badgeUploadInputRef} type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading !== null} className="hidden" onChange={(e) => { void uploadAdminBadgeImage(e.target.files?.[0]); e.currentTarget.value = ""; }} />
                        </>
                      )}
                    </div>
                    <TextInput value={badgeDraft.link ?? ""} onChange={(v) => setBadgeDraft((prev) => ({ ...prev, link: v }))} placeholder="لینک مدرک یا صفحه مرجع" />
                    <div className="md:col-span-2">
                      <TextArea value={badgeDraft.description ?? ""} onChange={(v) => setBadgeDraft((prev) => ({ ...prev, description: v }))} rows={2} placeholder="توضیح کوتاه درباره اعتبار، رتبه یا مجوز" />
                    </div>
                  </div>
                  {badgeDraft.imageUrl ? (
                    <div className="mt-3 flex items-center gap-2 rounded-2xl bg-white p-2 ring-1 ring-violet-100">
                      <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-violet-50 ring-1 ring-violet-100">
                        <RuntimeImage src={badgeDraft.imageUrl} alt={badgeDraft.title || "تصویر نشان"} className="h-full w-full object-cover" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-right text-[11px] font-black text-slate-500">{badgeImageSource === "upload" ? (badgeImageName || mediaFileNameFromUrl(badgeDraft.imageUrl)) : "لینک تصویر ثبت شده"}</span>
                      <button type="button" onClick={() => { setBadgeDraft((prev) => ({ ...prev, imageUrl: "" })); setBadgeImageName(""); }} className="group rounded-full p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"><X className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-90" /></button>
                    </div>
                  ) : null}
                  <button type="button" onClick={saveAdminBadge} disabled={!badgeDraft.title.trim() || !badgeDraft.type?.trim()} className="mt-3 inline-flex h-10 items-center gap-2 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:translate-y-0 disabled:opacity-50">
                    {editingBadgeIndex === null ? <Bookmark className="h-4 w-4" /> : <PencilLine className="h-4 w-4" />} {editingBadgeIndex === null ? "افزودن نشان" : "ذخیره ویرایش نشان"}
                  </button>
                  {draft.badges.length ? (
                    <div className="mt-4 grid gap-2 md:grid-cols-2">
                      {draft.badges.map((badge, index) => (
                        <div
                          key={`${badge.title}-${index}`}
                          role="button"
                          tabIndex={0}
                          onClick={() => editAdminBadge(index)}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") editAdminBadge(index); }}
                          className={cn("cursor-pointer rounded-2xl bg-white p-3 transition hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(124,58,237,0.10)]", editingBadgeIndex === index ? "ring-2 ring-violet-300" : "ring-1 ring-violet-100")}
                        >
                          <div className="flex gap-3">
                            <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-violet-50 ring-1 ring-violet-100">
                              {badge.imageUrl ? <RuntimeImage src={badge.imageUrl} alt={badge.title} className="h-full w-full object-cover" /> : <ShieldCheck className="h-5 w-5 text-violet-600" />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-black text-slate-900">{badge.title}</p>
                                  <p className="mt-0.5 text-[10px] font-bold text-violet-500">برای ویرایش انتخاب کن</p>
                                  {badge.type ? <p className="mt-0.5 text-[10px] font-black text-amber-600">{badge.type}</p> : null}
                                </div>
                                <button type="button" onClick={(e) => { e.stopPropagation(); requestRemoveAdminBadge(badge, index); }} className="rounded-full p-1 text-rose-500 transition hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /></button>
                              </div>
                              {badge.description ? <p className="mt-1 line-clamp-2 text-[11px] font-bold leading-5 text-slate-500">{badge.description}</p> : null}
                              {badge.link ? <a href={badge.link} target="_blank" onClick={(e) => e.stopPropagation()} className="mt-2 inline-flex items-center gap-1 text-[10px] font-black text-violet-700"><ExternalLink className="h-3 w-3" /> مشاهده لینک</a> : null}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {badgeDeleteCandidate ? (
                    <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" dir="rtl" onClick={() => setBadgeDeleteCandidate(null)}>
                      <div className="w-full max-w-md overflow-hidden rounded-[2rem] border border-rose-100 bg-white text-right shadow-[0_30px_90px_rgba(15,23,42,0.22)]" onClick={(e) => e.stopPropagation()}>
                        <div className="relative bg-slate-50 p-5">
                          <button type="button" onClick={() => setBadgeDeleteCandidate(null)} className="group absolute left-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/80 text-slate-400 ring-1 ring-slate-100 transition hover:bg-white hover:text-slate-700"><X className="h-4 w-4 transition-transform duration-300 group-hover:rotate-90" /></button>
                          <div className="flex items-center gap-3">
                            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-100 text-rose-600 shadow-sm"><Trash2 className="h-5 w-5" /></span>
                            <div>
                              <h3 className="text-base font-black text-slate-900">حذف نشان محصول</h3>
                              <p className="mt-1 text-[11px] font-bold text-rose-500">این عملیات بدون تایید انجام نمی‌شود.</p>
                            </div>
                          </div>
                        </div>
                        <div className="p-5 pt-4">
                          <p className="text-sm font-bold leading-7 text-slate-500">نشان «{badgeDeleteCandidate.badge.title}» از محصول حذف شود؟</p>
                          <div className="mt-5 flex gap-2">
                            <button type="button" onClick={confirmRemoveAdminBadge} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 text-sm font-black text-white shadow-lg shadow-rose-100 transition hover:-translate-y-0.5 hover:bg-rose-700"><Trash2 className="h-4 w-4" /> بله، حذف شود</button>
                            <button type="button" onClick={() => setBadgeDeleteCandidate(null)} className="inline-flex h-11 items-center justify-center rounded-2xl bg-slate-100 px-5 text-sm font-black text-slate-600 transition hover:bg-slate-200">انصراف</button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="rounded-[1.6rem] bg-slate-50 p-4 ring-1 ring-slate-100">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-black text-slate-900">محصولات مرتبط</p>
                      <p className="mt-1 text-[11px] font-bold text-slate-500">محصولاتی را انتخاب کن که به این محصول نزدیک‌اند یا می‌توانند برای کاربرانش مفید باشند.</p>
                    </div>
                    <Link2 className="h-5 w-5 text-blue-600" />
                  </div>
                  <label className="mb-3 flex h-11 items-center gap-2 rounded-2xl bg-white px-3 text-right ring-1 ring-blue-100 transition focus-within:ring-4 focus-within:ring-blue-100">
                    <Search className="h-4 w-4 shrink-0 text-blue-500" />
                    <input
                      value={relatedProductSearch}
                      onChange={(e) => setRelatedProductSearch(e.target.value)}
                      placeholder="جست‌وجوی محصول برای انتخاب…"
                      className="h-full min-w-0 flex-1 bg-transparent text-xs font-bold text-slate-700 outline-none placeholder:text-slate-400"
                    />
                    {relatedProductSearch ? (
                      <button type="button" onClick={() => setRelatedProductSearch("")} className="group grid h-7 w-7 place-items-center rounded-full text-slate-300 transition hover:bg-slate-100 hover:text-slate-600">
                        <X className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-90" />
                      </button>
                    ) : null}
                  </label>
                  <div className="max-h-80 space-y-2 overflow-auto rounded-2xl bg-white p-2 ring-1 ring-slate-100 admin-scrollbar">
                    {visibleProductOptions.length ? visibleProductOptions.map((option) => {
                      const checked = isRelatedProductSelected(option);
                      const thumb = option.iconImage || option.coverImage;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => toggleRelatedProduct(option)}
                          className={cn("group flex w-full cursor-pointer items-center gap-3 rounded-2xl p-2.5 text-right ring-1 transition-colors duration-150 hover:shadow-[0_18px_42px_rgba(37,99,235,0.13)]", checked ? "bg-blue-50 ring-blue-200" : "bg-white ring-slate-100 hover:bg-blue-50/60 hover:ring-blue-100")}
                        >
                          <span className={cn("grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl text-[11px] font-black transition duration-300 group-hover:scale-105", checked ? "bg-blue-600 text-white shadow-lg shadow-blue-100" : "bg-slate-100 text-slate-500")}>
                            {thumb ? <RuntimeImage src={thumb} alt={option.title} className="h-full w-full object-cover" /> : option.title.slice(0, 2)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-black text-slate-800">{option.title}</span>
                            <span className="mt-0.5 block truncate text-[10px] font-bold text-slate-400">{option.tagline || option.category || option.slug}</span>
                          </span>
                          <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-xl transition duration-300 group-hover:rotate-6", checked ? "bg-blue-600 text-white" : "bg-slate-50 text-slate-300 group-hover:bg-white group-hover:text-blue-500")}>
                            <CheckCircle2 className="h-4 w-4" />
                          </span>
                        </button>
                      );
                    }) : <p className="p-4 text-center text-xs font-black text-slate-400">محصولی مطابق جست‌وجو پیدا نشد.</p>}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[11px] font-bold text-blue-700">{draft.relatedProducts.length ? `${draft.relatedProducts.length.toLocaleString("fa-IR")} محصول مرتبط انتخاب شده است.` : "هنوز محصولی انتخاب نشده است."}</p>
                      {relatedHasMore ? <button type="button" onClick={() => void loadMoreRelatedProducts()} className="rounded-xl bg-blue-50 px-3 py-1.5 text-[10px] font-black text-blue-700 ring-1 ring-blue-100">نمایش محصولات بیشتر</button> : null}
                    </div>
                    <p className="text-[10px] font-bold text-slate-400">جست‌وجو و صفحه‌بندی از سرور انجام می‌شود؛ انتخاب‌های فعلی همیشه در نتایج نگه داشته می‌شوند.</p>
                  </div>
                </div>
              </div>

              <div className="rounded-[1.6rem] bg-slate-50 p-4 ring-1 ring-slate-100">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-black text-slate-900">آپدیت‌های محصول</p>
                    <p className="mt-1 text-[11px] font-bold text-slate-500">رویدادها، نسخه‌های جدید و گزارش‌های پیشرفت محصول را در این بخش منتشر کن.</p>
                  </div>
                  <CalendarClock className="h-5 w-5 text-violet-600" />
                </div>
                <div className="rounded-2xl bg-white/80 p-3 ring-1 ring-slate-100">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-black text-slate-900">{editingUpdateIndex === null ? "ثبت آپدیت جدید" : `ویرایش آپدیت «${draft.updates[editingUpdateIndex]?.title || updateDraft.title || "انتخاب‌شده"}»`}</p>
                      <p className="mt-1 text-[10px] font-bold text-slate-500">برای ویرایش روی کارت آپدیت کلیک کن.</p>
                    </div>
                    {editingUpdateIndex !== null ? (
                      <button type="button" onClick={resetAdminUpdateEditor} className="group inline-flex h-8 items-center gap-1.5 rounded-xl bg-slate-50 px-3 text-[10px] font-black text-slate-500 ring-1 ring-slate-100 transition-colors duration-150 hover:bg-violet-50 hover:text-violet-700">
                        <X className="h-3.5 w-3.5 transition group-hover:rotate-90" /> انصراف
                      </button>
                    ) : null}
                  </div>
                  <div className="grid gap-2 md:grid-cols-[1fr_180px]">
                    <TextInput value={updateDraft.title} onChange={(v) => setUpdateDraft((prev) => ({ ...prev, title: v }))} placeholder="عنوان آپدیت" />
                    <TextInput value={updateDraft.date} onChange={(v) => setUpdateDraft((prev) => ({ ...prev, date: v }))} placeholder="۱۲ خرداد ۱۴۰۳" />
                    <div className="md:col-span-2">
                      <UpdateTypeTagPicker value={updateDraft.type} onChange={(v) => setUpdateDraft((prev) => ({ ...prev, type: v }))} />
                    </div>
                    <div className="md:col-span-2">
                      <TextArea value={updateDraft.description} onChange={(v) => setUpdateDraft((prev) => ({ ...prev, description: v }))} rows={3} placeholder="شرح آپدیت، تغییرات نسخه یا خبر جدید محصول" />
                    </div>
                  </div>
                  <button type="button" onClick={saveAdminUpdate} disabled={!updateDraft.title.trim() || !updateDraft.type.trim() || !updateDraft.description.trim()} className="group mt-3 inline-flex h-10 items-center gap-2 rounded-2xl bg-violet-600 px-4 text-xs font-black text-white shadow-lg shadow-violet-100 transition-colors duration-150 hover:bg-violet-700 hover:shadow-xl disabled:translate-y-0 disabled:opacity-50">
                    {editingUpdateIndex === null ? <CalendarClock className="h-4 w-4 transition duration-300 group-hover:rotate-6" /> : <PencilLine className="h-4 w-4 transition duration-300 group-hover:rotate-6" />} {editingUpdateIndex === null ? "افزودن آپدیت" : "ذخیره ویرایش آپدیت"}
                  </button>
                </div>
                <div className="mt-4 space-y-2">
                  {draft.updates.length ? draft.updates.map((item, index) => (
                    <article
                      key={item.id || `${item.title}-${index}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => editAdminUpdate(index)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") editAdminUpdate(index); }}
                      className={cn("group cursor-pointer rounded-2xl bg-white p-3 ring-1 transition-colors duration-150 hover:shadow-[0_18px_42px_rgba(124,58,237,0.12)]", editingUpdateIndex === index ? "ring-2 ring-violet-300" : "ring-slate-100")}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-black ring-1", getProductUpdateBadgeClass(item.type))}>{item.type}</span>
                            <span className="text-[11px] font-black text-slate-400">{item.date}</span>
                          </div>
                          <p className="mt-2 text-sm font-black text-slate-900">{item.title}</p>
                          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{item.description}</p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button type="button" onClick={(e) => { e.stopPropagation(); editAdminUpdate(index); }} className="rounded-full p-1.5 text-slate-300 transition-colors duration-150 hover:bg-violet-50 hover:text-violet-600"><PencilLine className="h-4 w-4" /></button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); requestRemoveAdminUpdate(item, index); }} className="rounded-full p-1.5 text-rose-500 transition-colors duration-150 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </div>
                    </article>
                  )) : null}
                </div>
                {updateDeleteCandidate ? (
                  <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" dir="rtl" onClick={() => setUpdateDeleteCandidate(null)}>
                    <div className="w-full max-w-md overflow-hidden rounded-[2rem] border border-rose-100 bg-white text-right shadow-[0_30px_90px_rgba(15,23,42,0.22)]" onClick={(e) => e.stopPropagation()}>
                      <div className="relative bg-slate-50 p-5">
                        <button type="button" onClick={() => setUpdateDeleteCandidate(null)} className="group absolute left-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/80 text-slate-400 ring-1 ring-slate-100 transition hover:bg-white hover:text-slate-700"><X className="h-4 w-4 transition-transform duration-300 group-hover:rotate-90" /></button>
                        <div className="flex items-center gap-3">
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-100 text-rose-600 shadow-sm"><Trash2 className="h-5 w-5" /></span>
                          <div>
                            <h3 className="text-base font-black text-slate-900">حذف آپدیت محصول</h3>
                            <p className="mt-1 text-[11px] font-bold text-rose-500">این عملیات بدون تایید انجام نمی‌شود.</p>
                          </div>
                        </div>
                      </div>
                      <div className="p-5 pt-4">
                        <p className="text-sm font-bold leading-7 text-slate-500">آپدیت «{updateDeleteCandidate.update.title}» از محصول حذف شود؟</p>
                        <div className="mt-5 flex gap-2">
                          <button type="button" onClick={confirmRemoveAdminUpdate} className="group inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 text-sm font-black text-white shadow-lg shadow-rose-100 transition-colors duration-150 hover:bg-rose-700"><Trash2 className="h-4 w-4 transition group-hover:rotate-6" /> بله، حذف شود</button>
                          <button type="button" onClick={() => setUpdateDeleteCandidate(null)} className="inline-flex h-11 items-center justify-center rounded-2xl bg-slate-100 px-5 text-sm font-black text-slate-600 transition hover:bg-slate-200">انصراف</button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}
                </div>
              </div>
          </Section>
          ) : null}

          {activeWorkspace === "supplemental" ? (
          <Section title="پرسش‌های متداول محصول" icon={HelpCircle}>
            <div className="space-y-3">
              <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
                <div className="grid gap-3 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                  <Field label="سؤال"><TextInput value={faqDraft.question} onChange={(v) => setFaqDraft((prev) => ({ ...prev, question: v }))} placeholder="مثلاً آیا نسخه رایگان دارد؟" /></Field>
                  <Field label="پاسخ"><TextArea value={faqDraft.answer} onChange={(v) => setFaqDraft((prev) => ({ ...prev, answer: v }))} rows={2} placeholder="پاسخ کوتاه و شفاف" /></Field>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={saveAdminFaq} disabled={!faqDraft.question.trim() || !faqDraft.answer.trim() || (editingFaqIndex === null && draft.faq.length >= 8)} className="inline-flex h-10 items-center gap-2 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:translate-y-0 disabled:opacity-50">
                    {editingFaqIndex === null ? <Plus className="h-4 w-4" /> : <PencilLine className="h-4 w-4" />}
                    {editingFaqIndex === null ? "افزودن پرسش" : "ذخیره ویرایش پرسش"}
                  </button>
                  {editingFaqIndex !== null ? <button type="button" onClick={resetAdminFaqEditor} className="admin-soft-link bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"><X className="h-3.5 w-3.5" /> انصراف</button> : null}
                  <span className="rounded-full bg-violet-50 px-3 py-1 text-[10px] font-black text-violet-700 ring-1 ring-violet-100">{draft.faq.length.toLocaleString("fa-IR")} / ۸</span>
                </div>
              </div>
              {draft.faq.length ? (
                <div className="space-y-2">
                  {draft.faq.map((item, index) => (
                    <article key={`${item.question}-${index}`} className={cn("rounded-2xl border bg-white p-3 transition hover:border-violet-100 hover:shadow-[0_14px_34px_rgba(76,29,149,0.07)]", editingFaqIndex === index ? "border-violet-200 ring-4 ring-violet-50" : "border-slate-100")}>
                      <div className="flex items-start justify-between gap-3">
                        <button type="button" onClick={() => editAdminFaq(index)} className="min-w-0 flex-1 text-right">
                          <p className="text-xs font-black leading-6 text-slate-900">{item.question}</p>
                          <p className="mt-2 whitespace-pre-line border-t border-slate-100 pt-2 text-xs font-bold leading-7 text-slate-500">{item.answer}</p>
                        </button>
                        <div className="flex shrink-0 gap-1">
                          <button type="button" onClick={() => editAdminFaq(index)} className="grid h-11 w-11 place-items-center rounded-xl text-slate-400 transition hover:bg-violet-50 hover:text-violet-600" aria-label="ویرایش پرسش"><PencilLine className="h-3.5 w-3.5" /></button>
                          <button type="button" onClick={() => removeAdminFaq(index)} className="grid h-11 w-11 place-items-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-500" aria-label="حذف پرسش"><Trash2 className="h-3.5 w-3.5" /></button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs font-black text-slate-400">هنوز پرسش متداولی ثبت نشده است.</p>}
            </div>
          </Section>
          ) : null}

          {activeWorkspace === "specs" ? (
          <Section title="ویژگی‌ها و مخاطبان" subtitle="این بخش توضیح می‌دهد محصول چه قابلیت‌هایی دارد و برای چه کسانی مناسب است." icon={Users}>
            <div className="space-y-3">
              <Field label="ویژگی‌ها" hint="هر خط یک ویژگی."><TextArea value={draft.features} onChange={(v) => set("features", v)} rows={4} /></Field>
              <Field label="مناسب برای" hint="هر خط یک مخاطب."><TextArea value={draft.suitableFor} onChange={(v) => set("suitableFor", v)} rows={4} /></Field>
            </div>
          </Section>
          ) : null}

          {activeWorkspace === "contact" ? (
          <Section title="روش‌های ارتباط" subtitle="فقط کانال‌هایی را فعال کن که واقعاً باید در صفحه محصول نمایش داده شوند." icon={Link2}>
            <div className="space-y-3">
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-black text-slate-500">روش‌های ارتباط فعال</p>
                  <p className="text-[11px] font-bold text-slate-400">با کلیک روی هر گزینه، فیلد همان روش ساخته یا حذف می‌شود.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {CONTACT_METHOD_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => toggleContactMethod(option.value)}
                      className={cn(
                        "rounded-2xl px-3 py-2 text-xs font-black ring-1 transition-colors duration-150 active:translate-y-0",
                        draft.contactMethods.includes(option.value)
                          ? "bg-violet-700 text-white ring-violet-700 shadow-lg shadow-violet-100"
                          : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50 hover:text-violet-700",
                      )}
                    >
                      {draft.contactMethods.includes(option.value) ? "✓ " : "+ "}{option.label}
                    </button>
                  ))}
                </div>
              </div>
              <DynamicContactFields draft={draft} set={set} />
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <Field label="لینک خرید"><TextInput value={draft.purchaseUrl} onChange={(v) => set("purchaseUrl", v)} placeholder="https://example.com/buy" /></Field>
              <Field label="لینک‌های مرتبط / مستندات"><TextInput value={draft.relatedLinks} onChange={(v) => set("relatedLinks", v)} placeholder="لینک مستندات یا صفحه مرتبط" /></Field>
            </div>
          </Section>
          ) : null}
          {activeWorkspace === "advanced" ? (
          <Section title="تنظیمات پیشرفته" subtitle="این فیلدها برای مسیر، سازگاری و داده‌های فنی محصول هستند؛ در ویرایش روزمره معمولاً نیازی به آن‌ها نیست." icon={Info}>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Slug"><TextInput value={draft.slug} onChange={(v) => set("slug", v)} placeholder="اگر خالی باشد خودکار ساخته می‌شود" /></Field>
              <Field label="تاریخ رونمایی/لانچ"><JalaliDateTimeInput value={draft.launchAt} onChange={(v) => set("launchAt", v)} /></Field>
              <Field label="پلتفرم">
                <Select value={draft.platform} onChange={(v) => set("platform", v)}>
                  <option value="">انتخاب پلتفرم…</option>
                  {PRODUCT_EDIT_PLATFORMS.map((item) => <option key={item} value={item}>{item}</option>)}
                </Select>
              </Field>
              <Field label="زبان">
                <Select value={draft.language} onChange={(v) => set("language", v)}>
                  <option value="">انتخاب زبان…</option>
                  {PRODUCT_EDIT_LANGUAGES.map((item) => <option key={item} value={item}>{item}</option>)}
                </Select>
              </Field>
              <Field label="مدل دسترسی">
                <Select value={draft.accessModel} onChange={(v) => set("accessModel", v)}>
                  <option value="">انتخاب مدل دسترسی…</option>
                  {PRODUCT_EDIT_ACCESS_MODELS.map((item) => <option key={item} value={item}>{item}</option>)}
                </Select>
              </Field>
              <div className="md:col-span-2"><Field label="یادداشت تکمیلی"><TextArea value={draft.notes} onChange={(v) => set("notes", v)} rows={3} /></Field></div>
            </div>
            {selectedProduct ? (
              <div className="mt-4 grid gap-2 md:grid-cols-2">
                <InfoRow label="شناسه محصول" value={selectedProduct.id} dir="ltr" />
                <InfoRow label="آخرین بروزرسانی" value={selectedProduct.updatedAtFa} />
                <InfoRow label="انتشار" value={selectedProduct.publishedAtFa} />
                <InfoRow label="بازدید" value={selectedProduct.viewCount.toLocaleString("fa-IR")} />
              </div>
            ) : null}
          </Section>
          ) : null}
        </div>

        <div className="admin-product-editor-summary space-y-4 xl:sticky xl:top-4">
          <Section title="وضعیت و ثبت تغییرات" icon={ShieldCheck}>
            <div className="rounded-2xl bg-violet-50/60 p-3 ring-1 ring-violet-100">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-black text-slate-950">{draft.title || "محصول جدید"}</p>
                  <p className="mt-1 text-xs font-bold text-slate-500">{REVIEW_STATUS_OPTIONS.find(([value]) => value === draft.status)?.[1] ?? draft.status}</p>
                </div>
                <span className="text-2xl font-black text-violet-700">{editorCompleteness.toLocaleString("fa-IR")}٪</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white ring-1 ring-violet-100"><div className="h-full rounded-full bg-violet-700" style={{ width: `${editorCompleteness}%` }} /></div>
            </div>
            <div className="mt-3 rounded-2xl border border-slate-100 bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black text-slate-700">تغییرات این نوبت</p>
                <Badge tone={changedFields.length ? "violet" : "slate"}>{changedFields.length.toLocaleString("fa-IR")} تغییر</Badge>
              </div>
              {changedFieldLabels.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {changedFieldLabels.slice(0, 6).map((label) => <span key={label} className="rounded-full bg-slate-50 px-2.5 py-1 text-xs font-black text-slate-600 ring-1 ring-slate-100">{label}</span>)}
                  {changedFieldLabels.length > 6 ? <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-black text-violet-700 ring-1 ring-violet-100">+{(changedFieldLabels.length - 6).toLocaleString("fa-IR")}</span> : null}
                </div>
              ) : <p className="mt-2 text-xs font-bold leading-6 text-slate-400">هنوز تغییری نسبت به نسخه ذخیره‌شده ثبت نشده است.</p>}
            </div>
            <div className="mt-3">
              <Field label="دلیل تغییر / یادداشت Audit"><TextArea value={draft.reason} onChange={(v) => set("reason", v)} rows={3} placeholder="مثلاً: اصلاح کاور و توضیح کوتاه پس از بررسی" /></Field>
            </div>
            {selectedProduct ? <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-500 ring-1 ring-slate-100">آخرین آپدیت: {selectedProduct.updatedAtFa} · انتشار: {selectedProduct.publishedAtFa}</div> : null}
            {showValidation && validationErrorCount ? (
              <div role="alert" className="mt-3 rounded-2xl bg-rose-50 p-3 text-xs font-black leading-6 text-rose-700 ring-1 ring-rose-100">
                {validationErrorCount.toLocaleString("fa-IR")} فیلد الزامی نیاز به تکمیل دارد. خطاها کنار همان فیلدها مشخص شده‌اند.
              </div>
            ) : null}
            <div className="mt-4 flex flex-col gap-2">
              <Button onClick={handleEditorSave} disabled={saving || uploading !== null || loadingSavedMedia !== null || Boolean(galleryCropFile) || Boolean(coverCropFile) || Boolean(iconCropFile) || !hasChanges} className="w-full">
                {saving || uploading !== null ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {uploading !== null ? "در حال آپلود فایل…" : hasChanges ? (draft.id ? "ثبت تغییرات محصول" : "ثبت محصول") : "تغییری برای ذخیره نیست"}
              </Button>
              {showCancel ? <button type="button" onClick={handleEditorCancel} disabled={saving || uploading !== null} className="ravaj-back-link ravaj-back-link--outlined ravaj-back-link--wide w-full"><ArrowRight className="h-4 w-4" aria-hidden="true" />انصراف و بازگشت</button> : null}
            </div>
          </Section>

          <div className="rounded-2xl border border-amber-100 bg-amber-50/55 p-3 text-xs font-bold leading-6 text-amber-900">
            ویرایش محتوا و تصمیم انتشار دو کار جدا هستند. برای تغییر وضعیت، مالک یا ریسک از بخش «بررسی و انتشار» استفاده کن.
          </div>
        </div>
      </div>

      <div className="admin-editor-mobile-actions xl:hidden">
        {showCancel ? <Button variant="secondary" onClick={handleEditorCancel} disabled={saving || uploading !== null}>انصراف</Button> : null}
        <Button onClick={handleEditorSave} disabled={saving || uploading !== null || loadingSavedMedia !== null || Boolean(galleryCropFile) || Boolean(coverCropFile) || Boolean(iconCropFile) || !hasChanges}>
          {saving || uploading !== null ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {hasChanges ? "ذخیره تغییرات" : "بدون تغییر"}
        </Button>
      </div>
    </Card>
  );
}


function InteractionToggle({ title, active, onClick }: { title: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 text-right text-xs font-black transition-colors duration-150",
        active ? "border-emerald-100 bg-emerald-50 text-emerald-800 shadow-sm shadow-emerald-100" : "border-slate-100 bg-white text-slate-500 hover:bg-slate-50",
      )}
    >
      <span>{title}</span>
      <span className={cn("grid h-7 w-7 place-items-center rounded-xl transition", active ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-300")}>✓</span>
    </button>
  );
}

function DetailTextBlocks({ product }: { product: AdminProduct }) {
  const items = [
    ["مسئله‌ای که حل می‌کند", product.problem],
    ["راه‌حل و ارزش پیشنهادی", product.solution],
    ["مزیت رقابتی", product.competitiveAdvantage],
    ["یادداشت تکمیلی", product.notes],
  ].filter(([, value]) => String(value ?? "").trim());
  if (!items.length) return null;
  return (
    <div className="grid gap-2 md:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
          <p className="text-[11px] font-black text-slate-500">{label}</p>
          <p className="mt-2 whitespace-pre-line text-xs font-bold leading-7 text-slate-700">{value}</p>
        </div>
      ))}
    </div>
  );
}

function ProductFaqList({ items }: { items: ProductFaqItem[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="mb-2 text-xs font-black text-slate-500">پرسش‌های متداول</p>
      <div className="space-y-2">
        {items.map((item, index) => (
          <article key={`${item.question}-${index}`} className="rounded-2xl bg-violet-50/45 p-3 ring-1 ring-violet-100">
            <p className="text-xs font-black leading-6 text-slate-900">{item.question}</p>
            <p className="mt-2 whitespace-pre-line border-t border-violet-100 pt-2 text-xs font-bold leading-7 text-slate-600">{item.answer}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

function DynamicContactFields({ draft, set }: { draft: Draft; set: <K extends keyof Draft>(key: K, value: Draft[K]) => void }) {
  const active = CONTACT_METHOD_OPTIONS.filter((option) => draft.contactMethods.includes(option.value));

  function setContactField(field: ContactFieldKey, value: string) {
    if (field === "email") set("email", value);
    else if (field === "socialUrl") { set("socialUrl", value); set("telegram", value); }
    else if (field === "phone") set("phone", value);
    else if (field === "website") set("website", value);
  }
  if (!active.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs font-black leading-6 text-slate-400">
        هنوز روش ارتباطی فعال نشده؛ روی یکی از تگ‌های بالا کلیک کن تا فیلد همان روش اینجا ساخته شود.
      </div>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {active.map((option) => {
        const value = draft[option.field] as string;
        return (
          <div key={option.value} className="rounded-2xl bg-violet-50/55 p-3 ring-1 ring-violet-100 transition-colors duration-150 hover:shadow-[0_12px_30px_rgba(109,40,217,0.08)]">
            {option.value === "social" ? (
              <div className="grid gap-3">
                <Field label="نوع شبکه اجتماعی" hint="کاربر مشخص می‌کند این لینک برای کدام شبکه است.">
                  <Select value={draft.socialNetwork} onChange={(v) => set("socialNetwork", v)}>
                    <option value="">انتخاب شبکه…</option>
                    {SOCIAL_NETWORK_OPTIONS.map((network) => <option key={network} value={network}>{network}</option>)}
                  </Select>
                </Field>
                <Field label="لینک یا آیدی شبکه اجتماعی" hint={option.hint}>
                  <TextInput value={value} onChange={(v) => setContactField(option.field, v)} placeholder={option.placeholder} />
                </Field>
              </div>
            ) : (
              <Field label={option.label} hint={option.hint}>
                <TextInput value={value} onChange={(v) => setContactField(option.field, v)} placeholder={option.placeholder} />
              </Field>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Section({
  title,
  subtitle,
  children,
  icon: Icon,
  collapsible = false,
  defaultOpen = true,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  icon?: LucideIcon;
  collapsible?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const header = (
    <>
      {Icon ? <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Icon className="h-4 w-4" /></span> : null}
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-black text-slate-900">{title}</h3>
        {subtitle ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{subtitle}</p> : null}
      </div>
    </>
  );

  return (
    <section className="rounded-[1.25rem] border border-slate-100 bg-white p-4">
      {collapsible ? (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className={cn("flex min-h-11 w-full items-start gap-2 text-right", open && "mb-3")}
        >
          {header}
          <ChevronDown className={cn("mt-2 h-4 w-4 shrink-0 text-slate-400 transition-transform", open && "rotate-180 text-violet-600")} />
        </button>
      ) : (
        <div className="mb-3 flex items-start gap-2">{header}</div>
      )}
      {collapsible && !open ? null : children}
    </section>
  );
}
