"use client";

import { ArrowRight, Award, ExternalLink, Bell, Bookmark, Box, Gauge, Rocket, Play, Pause, ThumbsUp, Upload, Video, CalendarRange, CheckCircle2, ChevronDown, ClipboardList, Clock, Loader2, Maximize2, Minimize2, Heart, HelpCircle, ImagePlus, LayoutGrid, Link2, Globe2, Pencil, MessageCircle, Plus, Search, Save, Send, ShieldCheck, Star, Tag, TrendingUp, Users, Trash2, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { MEDIA_UPLOAD_RULES, UploadRulesDialog, isProbablyUploadedMediaUrl, mediaFileNameFromUrl, validateUploadFile, type UploadRule } from "@/components/media/UploadRulesDialog";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { uploadManagedMedia } from "@/lib/media/client-upload";
import { dashboardFetch as fetch, fetchDashboardJson } from "@/lib/dashboard/client-request";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import Link from "next/link";
import { DashboardSectionShell as SectionShell } from "./DashboardSectionShell";
import { SquareImageCropper } from "@/components/forms/SquareImageCropper";
import { ResilientImage } from "@/components/media/ResilientImage";
import { type ProductFaqItem, type ProductBadgeItem, cn, type ProductDashboardItem, dashboardStringList, normalizeProductFaqForDashboard, normalizeProductBadgesForDashboard, type ProductGalleryItem, type ProductUpdateItem, normalizeProductGallery, normalizeProductUpdatesForDashboard, toneClasses, toFa, type Tone, DashboardEditInput, DashboardEditSelect, DashboardEditTextArea, PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH, PRODUCT_DESCRIPTION_MAX_LENGTH, ConfirmDeleteModal } from "./DashboardShared";

type ProductManageDiscussion = {
  id: string;
  user: string;
  role: string;
  question: string;
  likes: number;
  time: string;
  replies: Array<{ user: string; role: string; text: string }>;
};

type ProductEditValues = {
  name: string;
  tagline: string;
  shortDescription: string;
  description: string;
  category: string;
  stage: string;
  platform: string;
  language: string;
  accessModel: string;
  website: string;
  demoUrl: string;
  purchaseUrl: string;
  launchAt: string;
  scheduledAt: string;
  price: string;
  priceNote: string;
  problem: string;
  solution: string;
  competitiveAdvantage: string;
  businessModel: string;
  targetMarkets: string;
  tags: string[];
  contactMethods: string[];
  email: string;
  telegram: string;
  socialNetwork: string;
  socialUrl: string;
  phone: string;
  allowVotes: boolean;
  allowDiscussions: boolean;
  allowSupport: boolean;
  features: string[];
  suitableFor: string[];
  faq: ProductFaqItem[];
  badges: ProductBadgeItem[];
  relatedProducts: string[];
  relatedLinks: string;
  notes: string;
};

type ProductOptionItem = { slug: string; name: string; tagline?: string; cover?: string; icon?: string; category?: string };

const PRODUCT_EDIT_CATEGORIES = ["کسب‌وکار و بهره‌وری", "بازاریابی و فروش", "برنامه‌نویسی و فناوری", "طراحی و تولید محتوا", "آموزش و یادگیری", "مالی و حسابداری", "سلامت و سبک زندگی", "بازی و سرگرمی", "ارتباطات و شبکه‌های اجتماعی", "ابزارها و خدمات آنلاین"];

const PRODUCT_EDIT_STAGES = ["ایده اولیه", "در حال ساخت", "نسخه آزمایشی", "آماده عرضه"];

const PRODUCT_EDIT_LANGUAGES = ["فارسی", "انگلیسی", "فارسی و انگلیسی", "چندزبانه", "وابسته به بازار هدف"];

const PRODUCT_EDIT_ACCESS_MODELS = ["رایگان", "پرداخت یک‌باره", "اشتراک ماهانه", "فریمیوم", "دعوت‌نامه‌ای", "سفارشی"];

const PRODUCT_EDIT_BUSINESS_MODELS = ["فروش مستقیم", "اشتراک", "فریمیوم", "کمیسیون", "تبلیغات", "درآمد هنوز مشخص نیست"];

const PRODUCT_EDIT_TARGET_MARKETS = ["ایران", "فارسی‌زبانان", "خاورمیانه", "بازار جهانی", "بازار محلی"];

const PRODUCT_EDIT_SOCIAL_NETWORKS = ["تلگرام", "واتساپ", "اینستاگرام", "ایتا", "بله", "روبیکا"];

const PRODUCT_EDIT_PLATFORMS = ["وب", "SaaS", "Android", "iOS", "Android و iOS", "PWA", "دسکتاپ", "موبایل", "افزونه مرورگر", "بات تلگرام", "API", "ویدیو", "متن", "صوت", "دوره آنلاین"];

const PRODUCT_EDIT_DEFAULT_TAGS = ["نوآوری", "کسب‌وکار", "کاربردی"];

const PRODUCT_EDIT_TAG_SUGGESTIONS: Record<string, string[]> = {
  "اپلیکیشن موبایل": ["اپلیکیشن", "موبایل", "اندروید"],
  "وب‌سایت و SaaS": ["SaaS", "اتوماسیون", "ابزار کسب‌وکار"],
  "ابزار دیجیتال": ["ابزار دیجیتال", "بهره‌وری", "تحلیل داده"],
  "محصول فیزیکی": ["محصول فیزیکی", "طراحی صنعتی", "روزمره"],
  "خدمات": ["خدمات", "مشاوره", "پشتیبانی"],
  "سخت‌افزار": ["سخت‌افزار", "IoT", "نمونه اولیه"],
};

type ProductUpdateTypeTone = "slate" | "violet" | "sky" | "rose" | "amber" | "indigo" | "blue" | "fuchsia";

const PRODUCT_UPDATE_TYPE_OPTIONS: Array<{ label: string; icon: LucideIcon; tone: ProductUpdateTypeTone }> = [
  { label: "گزارش پیشرفت", icon: ClipboardList, tone: "slate" },
  { label: "ویژگی جدید", icon: Plus, tone: "violet" },
  { label: "بهبود عملکرد", icon: Gauge, tone: "sky" },
  { label: "رفع باگ", icon: ShieldCheck, tone: "rose" },
  { label: "انتشار نسخه", icon: Rocket, tone: "indigo" },
  { label: "خبر مهم", icon: Bell, tone: "amber" },
  { label: "رشد کاربران", icon: TrendingUp, tone: "blue" },
  { label: "رویداد/لانچ", icon: CalendarRange, tone: "fuchsia" },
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
  "گزارش پیشرفت": "bg-emerald-50 text-emerald-700 ring-emerald-100 group-hover:bg-emerald-600 group-hover:text-white",
  "ویژگی جدید": "bg-violet-50 text-violet-700 ring-violet-100 group-hover:bg-violet-600 group-hover:text-white",
  "بهبود عملکرد": "bg-sky-50 text-sky-700 ring-sky-100 group-hover:bg-sky-600 group-hover:text-white",
  "رفع باگ": "bg-rose-50 text-rose-700 ring-rose-100 group-hover:bg-rose-600 group-hover:text-white",
  "انتشار نسخه": "bg-indigo-50 text-indigo-700 ring-indigo-100 group-hover:bg-indigo-600 group-hover:text-white",
  "خبر مهم": "bg-amber-50 text-amber-700 ring-amber-100 group-hover:bg-amber-500 group-hover:text-white",
  "رشد کاربران": "bg-blue-50 text-blue-700 ring-blue-100 group-hover:bg-blue-600 group-hover:text-white",
  "رویداد/لانچ": "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-100 group-hover:bg-fuchsia-600 group-hover:text-white",
};

const PRODUCT_BADGE_TYPE_OPTIONS: Array<{ label: string; hint: string; icon: LucideIcon; active: string; inactive: string; iconClass: string }> = [
  { label: "مجوز", hint: "تأیید رسمی یا قانونی", icon: ShieldCheck, active: "border-emerald-300 bg-emerald-50 text-emerald-800 ring-emerald-100 shadow-emerald-100", inactive: "border-slate-100 bg-white text-slate-500 hover:border-emerald-200 hover:bg-emerald-50/70 hover:text-emerald-700", iconClass: "bg-emerald-100 text-emerald-700" },
  { label: "گواهی", hint: "گواهی فنی، آموزشی یا تخصصی", icon: ClipboardList, active: "border-sky-300 bg-sky-50 text-sky-800 ring-sky-100 shadow-sky-100", inactive: "border-slate-100 bg-white text-slate-500 hover:border-sky-200 hover:bg-sky-50/70 hover:text-sky-700", iconClass: "bg-sky-100 text-sky-700" },
  { label: "افتخار", hint: "دستاورد، جایزه یا انتخاب ویژه", icon: Award, active: "border-violet-300 bg-violet-50 text-violet-800 ring-violet-100 shadow-violet-100", inactive: "border-slate-100 bg-white text-slate-500 hover:border-violet-200 hover:bg-violet-50/70 hover:text-violet-700", iconClass: "bg-violet-100 text-violet-700" },
];

function getProductUpdateBadgeClass(value: string) {
  return PRODUCT_UPDATE_BADGE_CLASSES[value.trim()] ?? "bg-slate-100 text-slate-600 ring-slate-200 group-hover:bg-slate-700 group-hover:text-white";
}

function BadgeTypeButtonGroup({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const selectedValue = value.trim();
  return (
    <div className="rounded-2xl border border-violet-100 bg-white/70 p-2">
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
                "group flex items-center gap-2 rounded-2xl border px-2.5 py-2 text-right shadow-sm ring-1 ring-transparent transition duration-300 hover:-translate-y-0.5 hover:shadow-md",
                selected ? option.active : option.inactive,
              )}
            >
              <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl transition duration-300 group-hover:rotate-6 group-hover:scale-105", selected ? option.iconClass : "bg-slate-50 text-slate-300 group-hover:bg-white")}>
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-black">{option.label}</span>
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
  return PRODUCT_UPDATE_TYPE_OPTIONS.find((option) => option.label === value.trim()) ?? { label: value.trim() || "انتخاب نوع آپدیت", icon: Star, tone: "slate" as ProductUpdateTypeTone };
}

function persianTodayDate() {
  return new Date().toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
}

function normalizeProductOptionsForDashboard(value: unknown, currentSlug: string): ProductOptionItem[] {
  const list = Array.isArray(value) ? value : [];
  return list
    .map((item): ProductOptionItem | null => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const slug = typeof record.slug === "string" ? record.slug.trim() : "";
      const name = typeof record.name === "string" ? record.name.trim() : typeof record.title === "string" ? record.title.trim() : "";
      if (!slug || !name || slug === currentSlug) return null;
      return {
        slug,
        name,
        tagline: typeof record.tagline === "string" ? record.tagline.trim() : undefined,
        cover: typeof record.cover === "string" ? record.cover.trim() : typeof record.coverImage === "string" ? record.coverImage.trim() : undefined,
        icon: typeof record.icon === "string" ? record.icon.trim() : typeof record.iconImage === "string" ? record.iconImage.trim() : undefined,
        category: typeof record.category === "string" ? record.category.trim() : undefined,
      };
    })
    .filter((item): item is ProductOptionItem => item !== null);
}

function ProductUpdateTypePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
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
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "group inline-flex w-full items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-right text-[12px] font-black shadow-sm ring-1 ring-slate-100 transition duration-300 hover:-translate-y-0.5 hover:shadow-lg",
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
        <div className="absolute inset-x-0 top-[calc(100%+8px)] z-30 overflow-hidden rounded-3xl border border-white/80 bg-white p-2 shadow-[0_24px_70px_rgba(15,23,42,0.18)] ring-1 ring-slate-100">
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
                    "group inline-flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-white px-3 py-2.5 text-[11px] font-black text-slate-700 shadow-sm ring-1 ring-transparent transition duration-300 hover:-translate-y-0.5 hover:shadow-md",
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

function dashboardBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function dashboardTextValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function uniqueStringList(values: string[]) {
  return Array.from(new Set(values.map((item) => item.trim()).filter(Boolean)));
}

function normalizeProductEditValues(values: ProductEditValues): ProductEditValues {
  return {
    ...values,
    name: values.name.trim(),
    tagline: values.tagline.trim(),
    shortDescription: values.shortDescription.trim(),
    description: values.description.trim(),
    category: values.category.trim(),
    stage: values.stage.trim(),
    platform: values.platform.trim(),
    language: values.language.trim(),
    accessModel: values.accessModel.trim(),
    website: values.website.trim(),
    demoUrl: values.demoUrl.trim(),
    purchaseUrl: "",
    launchAt: values.launchAt.trim(),
    scheduledAt: values.scheduledAt.trim(),
    price: "",
    priceNote: "",
    problem: values.problem.trim(),
    solution: values.solution.trim(),
    competitiveAdvantage: values.competitiveAdvantage.trim(),
    businessModel: values.businessModel.trim(),
    targetMarkets: values.targetMarkets.trim(),
    tags: uniqueStringList(values.tags),
    contactMethods: uniqueStringList(values.contactMethods),
    socialNetwork: values.socialNetwork.trim(),
    socialUrl: values.socialUrl.trim(),
    features: uniqueStringList(values.features),
    suitableFor: uniqueStringList(values.suitableFor),
    relatedProducts: uniqueStringList(values.relatedProducts),
    faq: values.faq.map((item) => ({ question: item.question.trim(), answer: item.answer.trim() })).filter((item) => item.question && item.answer).slice(0, 8),
    badges: values.badges.map((item) => ({
      title: item.title.trim(),
      type: item.type?.trim() || "",
      description: item.description?.trim() || "",
      imageUrl: item.imageUrl?.trim() || "",
      link: item.link?.trim() || "",
    })).filter((item) => item.title).slice(0, 8),
    notes: values.notes.trim(),
  };
}

function productEditValuesFromItem(item: ProductDashboardItem): ProductEditValues {
  return {
    name: item.name ?? "",
    tagline: item.tagline ?? "",
    shortDescription: item.shortDescription ?? "",
    description: item.description ?? "",
    category: item.category ?? "",
    stage: item.stage ?? "",
    platform: item.platform ?? "",
    language: item.language ?? "",
    accessModel: item.accessModel ?? "",
    website: item.website ?? "",
    demoUrl: item.demoUrl ?? "",
    purchaseUrl: item.purchaseUrl ?? "",
    launchAt: item.launchAt ?? "",
    scheduledAt: item.scheduledAt ?? "",
    price: item.price ?? "",
    priceNote: item.priceNote ?? "",
    problem: item.problem ?? "",
    solution: item.solution ?? "",
    competitiveAdvantage: item.competitiveAdvantage ?? "",
    businessModel: item.businessModel ?? "",
    targetMarkets: item.targetMarkets ?? "",
    tags: item.tags ?? [],
    contactMethods: item.contactMethods ?? [],
    email: item.email ?? "",
    telegram: item.telegram ?? item.socialUrl ?? "",
    socialNetwork: item.socialNetwork ?? "",
    socialUrl: item.socialUrl ?? item.telegram ?? "",
    phone: item.phone ?? "",
    allowVotes: item.allowVotes ?? true,
    allowDiscussions: item.allowDiscussions ?? true,
    allowSupport: item.allowSupport ?? false,
    features: item.features ?? [],
    suitableFor: item.suitableFor ?? [],
    faq: item.faq ?? [],
    badges: item.badges ?? [],
    relatedProducts: item.relatedProducts ?? [],
    relatedLinks: "",
    notes: item.notes ?? "",
  };
}

function productEditValuesFromRecord(record: Record<string, unknown>, fallback: ProductDashboardItem): ProductEditValues {
  const contact = (record.contact && typeof record.contact === "object" && !Array.isArray(record.contact) ? record.contact : {}) as Record<string, unknown>;
  const engagement = (record.engagement && typeof record.engagement === "object" && !Array.isArray(record.engagement) ? record.engagement : {}) as Record<string, unknown>;
  return normalizeProductEditValues({
    ...productEditValuesFromItem(fallback),
    name: dashboardTextValue(record.name) || fallback.name,
    tagline: dashboardTextValue(record.tagline) || fallback.tagline,
    shortDescription: dashboardTextValue(record.shortDescription ?? record.heroDescription ?? record.summary) || fallback.shortDescription,
    description: dashboardTextValue(record.description) || fallback.description,
    category: dashboardTextValue(record.category) || fallback.category,
    stage: dashboardTextValue(record.stage) || fallback.stage,
    platform: dashboardTextValue(record.platform) || fallback.platform,
    language: dashboardTextValue(record.language) || fallback.language,
    accessModel: dashboardTextValue(record.accessModel) || fallback.accessModel,
    website: dashboardTextValue(record.officialUrl ?? record.website) || fallback.website,
    demoUrl: dashboardTextValue(record.demoUrl) || fallback.demoUrl,
    purchaseUrl: dashboardTextValue(contact.purchaseUrl ?? record.purchaseUrl) || fallback.purchaseUrl,
    launchAt: dashboardTextValue(record.launchAt) || fallback.launchAt,
    scheduledAt: dashboardTextValue(record.scheduledAt) || fallback.scheduledAt,
    price: dashboardTextValue(record.price ?? record.priceLabel) || fallback.price,
    priceNote: dashboardTextValue(record.priceNote) || fallback.priceNote,
    problem: dashboardTextValue(record.problem) || fallback.problem,
    solution: dashboardTextValue(record.solution) || fallback.solution,
    competitiveAdvantage: dashboardTextValue(record.competitiveAdvantage) || fallback.competitiveAdvantage,
    businessModel: dashboardTextValue(record.businessModel) || fallback.businessModel,
    targetMarkets: dashboardTextValue(record.targetMarkets) || fallback.targetMarkets,
    tags: dashboardStringList(record.tags).length ? dashboardStringList(record.tags) : fallback.tags,
    contactMethods: dashboardStringList(contact.methods ?? record.contactMethods).length ? dashboardStringList(contact.methods ?? record.contactMethods) : fallback.contactMethods,
    email: dashboardTextValue(contact.email ?? record.email) || fallback.email,
    telegram: dashboardTextValue(contact.telegram ?? contact.socialUrl ?? record.telegram ?? record.socialUrl) || fallback.telegram,
    socialNetwork: dashboardTextValue(contact.socialNetwork ?? record.socialNetwork) || fallback.socialNetwork,
    socialUrl: dashboardTextValue(contact.socialUrl ?? contact.telegram ?? record.socialUrl ?? record.telegram) || fallback.socialUrl,
    phone: dashboardTextValue(contact.phone ?? record.phone) || fallback.phone,
    allowVotes: dashboardBoolean(engagement.allowVotes ?? record.allowVotes, fallback.allowVotes),
    allowDiscussions: dashboardBoolean(engagement.allowDiscussions ?? record.allowDiscussions, fallback.allowDiscussions),
    allowSupport: dashboardBoolean(engagement.allowSupport ?? record.allowSupport, fallback.allowSupport),
    features: dashboardStringList(record.features).length ? dashboardStringList(record.features) : fallback.features,
    suitableFor: dashboardStringList(record.suitableFor).length ? dashboardStringList(record.suitableFor) : fallback.suitableFor,
    faq: normalizeProductFaqForDashboard(record.faq).length ? normalizeProductFaqForDashboard(record.faq) : fallback.faq,
    badges: normalizeProductBadgesForDashboard(record.badges).length ? normalizeProductBadgesForDashboard(record.badges) : fallback.badges,
    relatedProducts: dashboardStringList(record.relatedProducts).length ? dashboardStringList(record.relatedProducts) : fallback.relatedProducts,
    relatedLinks: "",
    notes: dashboardTextValue(record.notes) || fallback.notes,
  });
}

function productListFromText(value: string): string[] {
  return value
    .split(/[،,\n]/g)
    .map((item) => item.trim())
    .filter(Boolean);
}

function appendProductGallery(current: ProductGalleryItem[], incoming: ProductGalleryItem[]): ProductGalleryItem[] {
  const seen = new Set<string>();
  const next: ProductGalleryItem[] = [];
  [...current, ...incoming].forEach((item) => {
    const src = item.src.trim();
    if (!src || seen.has(src)) return;
    seen.add(src);
    next.push({ ...item, src });
  });
  return next;
}

function formatDashboardVideoTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "۰:۰۰";
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes.toLocaleString("fa-IR")}:${secs.toString().padStart(2, "0").replace(/\d/g, (d) => Number(d).toLocaleString("fa-IR"))}`;
}

function DashboardProductVideoPlayer({ src, title, compact = false }: { src?: string; title: string; compact?: boolean }) {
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
      <div className="rounded-3xl border border-dashed border-white/10 bg-white/5 p-6 text-center text-sm font-black text-slate-400">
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
    <div ref={frameRef} className="group overflow-hidden rounded-[1.4rem] bg-slate-950 ring-1 ring-slate-900/10 shadow-[0_18px_50px_rgba(15,23,42,0.18)]">
      <div className={cn("relative bg-black", fullscreen ? "h-screen" : compact ? "h-52" : "h-72")}>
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
            <span>{formatDashboardVideoTime(currentTime)}</span>
            <input
              type="range"
              min="0"
              max={duration || 0}
              step="0.1"
              value={Math.min(currentTime, duration || currentTime)}
              onChange={(e) => seek(e.target.value)}
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-white/25 accent-violet-500"
              aria-label="جابه‌جایی در تایم‌لاین ویدیو"
            />
            <span>{formatDashboardVideoTime(duration)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="max-w-[58%] truncate text-xs font-black text-white">{title}</p>
            <div className="flex gap-2">
              <button type="button" onClick={togglePlay} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-2xl bg-white/95 px-3 text-xs font-black text-slate-950 shadow-lg transition duration-300 hover:-translate-y-0.5 hover:bg-white">
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? "توقف" : "پخش"}
              </button>
              <button type="button" onClick={toggleFullscreen} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-2xl bg-violet-600 px-3 text-xs font-black text-white shadow-lg transition duration-300 hover:-translate-y-0.5 hover:bg-violet-700">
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

function EditableProductManageDetail({
  item,
  onBack,
  onDelete,
  onMediaSaved,
}: {
  item: ProductDashboardItem;
  onBack: () => void;
  onDelete: () => void;
  onMediaSaved?: (changes: Partial<ProductDashboardItem>) => void;
}) {
  const { user } = useCurrentUser();
  const [discussions, setDiscussions] = useState<ProductManageDiscussion[]>([]);
  const [loadingDisc, setLoadingDisc] = useState(true);
  const [cover, setCover] = useState(item.cover);
  const [iconImage, setIconImage] = useState(item.iconImage ?? "");
  const [iconCropFile, setIconCropFile] = useState<File | null>(null);
  const iconUploadInputRef = useRef<HTMLInputElement>(null);
  const coverUploadInputRef = useRef<HTMLInputElement>(null);
  const galleryUploadInputRef = useRef<HTMLInputElement>(null);
  const videoUploadInputRef = useRef<HTMLInputElement>(null);
  const badgeUploadInputRef = useRef<HTMLInputElement>(null);
  const [uploadRule, setUploadRule] = useState<{ rule: UploadRule; onContinue: () => void } | null>(null);
  const [videoUrl, setVideoUrl] = useState(item.videoUrl ?? "");
  const [gallery, setGallery] = useState<ProductGalleryItem[]>(item.gallery ?? []);
  const [badges, setBadges] = useState<ProductBadgeItem[]>(item.badges ?? []);
  const [badgeDraft, setBadgeDraft] = useState<ProductBadgeItem>({ title: "", description: "", imageUrl: "", link: "", type: "" });
  const [badgeImageSource, setBadgeImageSource] = useState<"upload" | "url">("upload");
  const [badgeImageName, setBadgeImageName] = useState("");
  const [editingBadgeIndex, setEditingBadgeIndex] = useState<number | null>(null);
  const [badgeDeleteCandidate, setBadgeDeleteCandidate] = useState<{ badge: ProductBadgeItem; index: number } | null>(null);
  const [, setRelatedProducts] = useState<string[]>(item.relatedProducts ?? []);
  const [relatedProductsDraft, setRelatedProductsDraft] = useState<string[]>(item.relatedProducts ?? []);
  const [relatedProductSearch, setRelatedProductSearch] = useState("");
  const [relatedProductOptions, setRelatedProductOptions] = useState<ProductOptionItem[]>([]);
  const [relatedProductsLoading, setRelatedProductsLoading] = useState(true);
  const [updates, setUpdates] = useState<ProductUpdateItem[]>(item.updates ?? []);
  const [updateTitle, setUpdateTitle] = useState("");
  const [updateType, setUpdateType] = useState("");
  const [updateBody, setUpdateBody] = useState("");
  const [editingUpdateIndex, setEditingUpdateIndex] = useState<number | null>(null);
  const [updateDeleteCandidate, setUpdateDeleteCandidate] = useState<{ update: ProductUpdateItem; index: number } | null>(null);
  const [postingProductUpdate, setPostingProductUpdate] = useState(false);
  const [manualGalleryUrls, setManualGalleryUrls] = useState("");
  const [savingMedia, setSavingMedia] = useState<null | "icon" | "image" | "gallery" | "video" | "badge">(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [replyOpen, setReplyOpen] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [confirmDelMsg, setConfirmDelMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [savedEditValues, setSavedEditValues] = useState<ProductEditValues>(() => normalizeProductEditValues(productEditValuesFromItem(item)));
  const [editValues, setEditValues] = useState<ProductEditValues>(() => normalizeProductEditValues(productEditValuesFromItem(item)));
  const [savingProductChanges, setSavingProductChanges] = useState(false);
  const [productEditError, setProductEditError] = useState<string | null>(null);
  const [faqQuestionDraft, setFaqQuestionDraft] = useState("");
  const [faqAnswerDraft, setFaqAnswerDraft] = useState("");
  const [editingFaqIndex, setEditingFaqIndex] = useState<number | null>(null);
  const [productTagDraft, setProductTagDraft] = useState("");

  useEffect(() => {
    if (!mediaError) return;
    showDashboardToast({ type: "error", title: "عملیات ناموفق بود", description: mediaError });
  }, [mediaError]);

  function openUploadRule(rule: UploadRule, onContinue: () => void) {
    setUploadRule({
      rule,
      onContinue: () => {
        setUploadRule(null);
        window.setTimeout(onContinue, 0);
      },
    });
  }

  function validateProductUploadFile(file: File | undefined, rule: UploadRule) {
    if (!file) return false;
    const error = validateUploadFile(file, rule);
    if (error) {
      setMediaError(error);
      return false;
    }
    return true;
  }

  function setBadgeImageFromUpload(url: string, name?: string) {
    setBadgeImageSource("upload");
    setBadgeDraft((b) => ({ ...b, imageUrl: url }));
    setBadgeImageName(name || mediaFileNameFromUrl(url));
  }

  useEffect(() => {
    let active = true;
    fetch(`/api/products/${encodeURIComponent(item.slug)}/discussions`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { if (active) setDiscussions(d.discussions ?? []); })
      .catch(() => {})
      .finally(() => { if (active) setLoadingDisc(false); });
    // وضعیتِ مدیا (ویدیو + تصویر) را از جزئیاتِ محصول می‌خوانیم
    fetch(`/api/products/${encodeURIComponent(item.slug)}`, {
      credentials: "include",
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("PRODUCT_DETAIL_UNAVAILABLE");
        const data = await response.json();
        if (!data?.product || typeof data.product !== "object" || Array.isArray(data.product)) {
          throw new Error("PRODUCT_DETAIL_INVALID");
        }
        return data as { product: Record<string, unknown> };
      })
      .then((d) => {
        if (!active) return;
        const p = d.product;
        // Never replace an existing list gallery with an empty array merely
        // because a detail projection omitted the gallery property.
        const gallery = Array.isArray(p.gallery)
          ? normalizeProductGallery(p.gallery, item.name)
          : (item.gallery ?? []);
        const firstImage = gallery[0];
        const v = (p.videoUrl as string) || ((p.video as { src?: string; url?: string })?.src ?? (p.video as { src?: string; url?: string })?.url) || "";
        const c = (p.cover as string) || firstImage?.src || item.cover || "";
        const i = (p.icon as string) || item.iconImage || "";
        setVideoUrl(typeof v === "string" ? v : "");
        setCover(typeof c === "string" ? c : "");
        setIconImage(typeof i === "string" ? i : "");
        setGallery(gallery);
        setBadges(normalizeProductBadgesForDashboard(p.badges));
        setBadgeDraft({ title: "", description: "", imageUrl: "", link: "", type: "" });
        setBadgeImageSource("upload");
        setBadgeImageName("");
        setEditingBadgeIndex(null);
        setBadgeDeleteCandidate(null);
        const normalizedRelatedProducts = Array.isArray(p.relatedProducts) ? p.relatedProducts.filter((x): x is string => typeof x === "string" && x.trim().length > 0) : item.relatedProducts ?? [];
        setRelatedProducts(normalizedRelatedProducts);
        setRelatedProductsDraft(normalizedRelatedProducts);
        const nextEditValues = productEditValuesFromRecord(p, item);
        setEditValues(nextEditValues);
        setSavedEditValues(nextEditValues);
        setFaqQuestionDraft("");
        setFaqAnswerDraft("");
        setEditingFaqIndex(null);
        setUpdates(normalizeProductUpdatesForDashboard(p.updates));
        resetProductUpdateEditor();
      })
      .catch(() => {
        if (!active) return;
        // Keep gallery initialized from /api/me/products, which is already
        // authorized and includes drafts. A failing detail request must not
        // be mistaken for an empty gallery or delete saved images.
        showDashboardToast({
          type: "warning",
          title: "دریافت جزئیات محصول ناموفق بود",
          description: "تصاویر موجود حفظ شدند. برای دریافت آخرین اطلاعات، صفحه را دوباره بارگذاری کن.",
        });
      });

    const cancelRelatedLoading = scheduleEffectTask(() => setRelatedProductsLoading(true));
    fetch("/api/products", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setRelatedProductOptions(normalizeProductOptionsForDashboard((d as { products?: unknown }).products, item.slug));
      })
      .catch(() => {
        if (active) setRelatedProductOptions([]);
      })
      .finally(() => {
        if (active) setRelatedProductsLoading(false);
      });
    return () => {
      active = false;
      cancelRelatedLoading();
    };
  }, [item.slug]);

  function setEditField<K extends keyof ProductEditValues>(key: K, value: ProductEditValues[K]) {
    setEditValues((current) => ({ ...current, [key]: value }));
  }

  function setProductSummaryField(value: string) {
    setEditValues((current) => ({ ...current, shortDescription: value, tagline: value }));
  }

  function addProductTag(value = productTagDraft) {
    const tag = value.trim();
    if (!tag || editValues.tags.includes(tag) || editValues.tags.length >= 8) return;
    setEditField("tags", [...editValues.tags, tag]);
    setProductTagDraft("");
  }

  function removeProductTag(tag: string) {
    setEditField("tags", editValues.tags.filter((item) => item !== tag));
  }

  function resetFaqDraft() {
    setFaqQuestionDraft("");
    setFaqAnswerDraft("");
    setEditingFaqIndex(null);
  }

  async function submitFaqDraft() {
    const question = faqQuestionDraft.trim();
    const answer = faqAnswerDraft.trim();
    if (!question || !answer || savingProductChanges) return;
    if (editingFaqIndex === null && editValues.faq.length >= 8) return;
    const nextFaq = editingFaqIndex === null
      ? [...editValues.faq, { question, answer }]
      : editValues.faq.map((faq, itemIndex) => (itemIndex === editingFaqIndex ? { question, answer } : faq));
    setEditField("faq", nextFaq);
    resetFaqDraft();
  }

  function startEditFaqDraft(index: number) {
    if (savingProductChanges) return;
    const faq = editValues.faq[index];
    if (!faq) return;
    setFaqQuestionDraft(faq.question);
    setFaqAnswerDraft(faq.answer);
    setEditingFaqIndex(index);
  }

  async function removeFaqDraft(index: number) {
    if (savingProductChanges) return;
    const nextFaq = editValues.faq.filter((_, itemIndex) => itemIndex !== index);
    setEditField("faq", nextFaq);
    if (editingFaqIndex === index) resetFaqDraft();
    else if (editingFaqIndex !== null && editingFaqIndex > index) setEditingFaqIndex(editingFaqIndex - 1);
  }

  function resetProductInfoFields() {
    setEditValues((current) => normalizeProductEditValues({
      ...current,
      name: savedEditValues.name,
      tagline: savedEditValues.tagline,
      shortDescription: savedEditValues.shortDescription,
      description: savedEditValues.description,
      category: savedEditValues.category,
      platform: savedEditValues.platform,
      language: savedEditValues.language,
      accessModel: savedEditValues.accessModel,
      website: savedEditValues.website,
      stage: savedEditValues.stage,
      price: savedEditValues.price,
      priceNote: savedEditValues.priceNote,
      problem: savedEditValues.problem,
      solution: savedEditValues.solution,
      competitiveAdvantage: savedEditValues.competitiveAdvantage,
      businessModel: savedEditValues.businessModel,
      targetMarkets: savedEditValues.targetMarkets,
      tags: savedEditValues.tags,
      demoUrl: savedEditValues.demoUrl,
      purchaseUrl: savedEditValues.purchaseUrl,
      launchAt: savedEditValues.launchAt,
      scheduledAt: savedEditValues.scheduledAt,
      contactMethods: savedEditValues.contactMethods,
      email: savedEditValues.email,
      telegram: savedEditValues.telegram,
      socialNetwork: savedEditValues.socialNetwork,
      socialUrl: savedEditValues.socialUrl,
      phone: savedEditValues.phone,
      allowVotes: savedEditValues.allowVotes,
      allowDiscussions: savedEditValues.allowDiscussions,
      allowSupport: savedEditValues.allowSupport,
      features: savedEditValues.features,
      suitableFor: savedEditValues.suitableFor,
      faq: savedEditValues.faq,
      badges: savedEditValues.badges,
      relatedProducts: savedEditValues.relatedProducts,
      relatedLinks: savedEditValues.relatedLinks,
      notes: savedEditValues.notes,
    }));
    setProductTagDraft("");
    setProductEditError(null);
  }

  async function saveProductInfoChanges() {
    if (savingProductChanges) return;
    const normalized = normalizeProductEditValues(editValues);
    const summary = normalized.shortDescription || normalized.tagline;
    if (!normalized.name) {
      setProductEditError("نام محصول را وارد کن.");
      showDashboardToast({ type: "warning", title: "نام محصول را وارد کن" });
      return;
    }
    const previousValues = savedEditValues;
    setSavingProductChanges(true);
    setProductEditError(null);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(item.slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: normalized.name,
          tagline: summary,
          shortDescription: summary,
          description: normalized.description,
          category: normalized.category,
          platform: normalized.platform,
          language: normalized.language,
          accessModel: normalized.accessModel,
          website: normalized.website,
          price: normalized.price,
          priceNote: normalized.priceNote,
          problem: normalized.problem,
          solution: normalized.solution,
          competitiveAdvantage: normalized.competitiveAdvantage,
          businessModel: normalized.businessModel,
          targetMarkets: normalized.targetMarkets,
          tags: normalized.tags,
          demoUrl: normalized.demoUrl,
          purchaseUrl: normalized.purchaseUrl,
          launchAt: normalized.launchAt,
          scheduledAt: normalized.scheduledAt,
          contactMethods: normalized.contactMethods,
          email: normalized.email,
          telegram: normalized.socialUrl || normalized.telegram,
          socialNetwork: normalized.socialNetwork,
          socialUrl: normalized.socialUrl || normalized.telegram,
          phone: normalized.phone,
          allowVotes: normalized.allowVotes,
          allowDiscussions: normalized.allowDiscussions,
          allowSupport: normalized.allowSupport,
          features: normalized.features,
          suitableFor: normalized.suitableFor,
          faq: normalized.faq,
          badges: normalized.badges,
          relatedProducts: normalized.relatedProducts,
          relatedLinks: normalized.relatedLinks,
          notes: normalized.notes,
        }),
      });
      const responseBody = await res.json().catch(() => null) as { error?: string } | null;
      if (!res.ok) throw new Error(responseBody?.error || "ذخیره تغییرات نیاز ناموفق بود.");
      const nextSavedValues = normalizeProductEditValues({
        ...previousValues,
        name: normalized.name,
        tagline: summary,
        shortDescription: summary,
        description: normalized.description,
        category: normalized.category,
        platform: normalized.platform,
        language: normalized.language,
        accessModel: normalized.accessModel,
        website: normalized.website,
        price: normalized.price,
        priceNote: normalized.priceNote,
        problem: normalized.problem,
        solution: normalized.solution,
        competitiveAdvantage: normalized.competitiveAdvantage,
        businessModel: normalized.businessModel,
        targetMarkets: normalized.targetMarkets,
        tags: normalized.tags,
        demoUrl: normalized.demoUrl,
        purchaseUrl: normalized.purchaseUrl,
        launchAt: normalized.launchAt,
        scheduledAt: normalized.scheduledAt,
        contactMethods: normalized.contactMethods,
        email: normalized.email,
        telegram: normalized.socialUrl || normalized.telegram,
        socialNetwork: normalized.socialNetwork,
        socialUrl: normalized.socialUrl || normalized.telegram,
        phone: normalized.phone,
        allowVotes: normalized.allowVotes,
        allowDiscussions: normalized.allowDiscussions,
        allowSupport: normalized.allowSupport,
        features: normalized.features,
        suitableFor: normalized.suitableFor,
        faq: normalized.faq,
        badges: normalized.badges,
        relatedProducts: normalized.relatedProducts,
        relatedLinks: normalized.relatedLinks,
        notes: normalized.notes,
      });
      setSavedEditValues(nextSavedValues);
      setEditValues((current) => normalizeProductEditValues({
        ...current,
        name: nextSavedValues.name,
        tagline: nextSavedValues.tagline,
        shortDescription: nextSavedValues.shortDescription,
        description: nextSavedValues.description,
        category: nextSavedValues.category,
        stage: nextSavedValues.stage,
        platform: nextSavedValues.platform,
        language: nextSavedValues.language,
        accessModel: nextSavedValues.accessModel,
        website: nextSavedValues.website,
        price: nextSavedValues.price,
        priceNote: nextSavedValues.priceNote,
        problem: nextSavedValues.problem,
        solution: nextSavedValues.solution,
        competitiveAdvantage: nextSavedValues.competitiveAdvantage,
        businessModel: nextSavedValues.businessModel,
        targetMarkets: nextSavedValues.targetMarkets,
        tags: nextSavedValues.tags,
        demoUrl: nextSavedValues.demoUrl,
        purchaseUrl: nextSavedValues.purchaseUrl,
        launchAt: nextSavedValues.launchAt,
        scheduledAt: nextSavedValues.scheduledAt,
        contactMethods: nextSavedValues.contactMethods,
        email: nextSavedValues.email,
        telegram: nextSavedValues.telegram,
        socialNetwork: nextSavedValues.socialNetwork,
        socialUrl: nextSavedValues.socialUrl,
        phone: nextSavedValues.phone,
        allowVotes: nextSavedValues.allowVotes,
        allowDiscussions: nextSavedValues.allowDiscussions,
        allowSupport: nextSavedValues.allowSupport,
        features: nextSavedValues.features,
        suitableFor: nextSavedValues.suitableFor,
        faq: nextSavedValues.faq,
        badges: nextSavedValues.badges,
        relatedProducts: nextSavedValues.relatedProducts,
        relatedLinks: nextSavedValues.relatedLinks,
        notes: nextSavedValues.notes,
      }));
      setProductTagDraft("");
      setRelatedProducts(nextSavedValues.relatedProducts);
      setRelatedProductsDraft(nextSavedValues.relatedProducts);
      onMediaSaved?.({
        title: nextSavedValues.name,
        name: nextSavedValues.name,
        subtitle: nextSavedValues.shortDescription || nextSavedValues.category || "محصول رواج",
        tagline: nextSavedValues.tagline,
        shortDescription: nextSavedValues.shortDescription,
        description: nextSavedValues.description,
        category: nextSavedValues.category,
        stage: nextSavedValues.stage,
        platform: nextSavedValues.platform,
        language: nextSavedValues.language,
        accessModel: nextSavedValues.accessModel,
        website: nextSavedValues.website,
        price: nextSavedValues.price,
        priceNote: nextSavedValues.priceNote,
        problem: nextSavedValues.problem,
        solution: nextSavedValues.solution,
        competitiveAdvantage: nextSavedValues.competitiveAdvantage,
        businessModel: nextSavedValues.businessModel,
        targetMarkets: nextSavedValues.targetMarkets,
        tags: nextSavedValues.tags,
        demoUrl: nextSavedValues.demoUrl,
        purchaseUrl: nextSavedValues.purchaseUrl,
        launchAt: nextSavedValues.launchAt,
        scheduledAt: nextSavedValues.scheduledAt,
        contactMethods: nextSavedValues.contactMethods,
        email: nextSavedValues.email,
        telegram: nextSavedValues.telegram,
        socialNetwork: nextSavedValues.socialNetwork,
        socialUrl: nextSavedValues.socialUrl,
        phone: nextSavedValues.phone,
        allowVotes: nextSavedValues.allowVotes,
        allowDiscussions: nextSavedValues.allowDiscussions,
        allowSupport: nextSavedValues.allowSupport,
        features: nextSavedValues.features,
        suitableFor: nextSavedValues.suitableFor,
        faq: nextSavedValues.faq,
        badges: nextSavedValues.badges,
        relatedProducts: nextSavedValues.relatedProducts,
        relatedLinks: nextSavedValues.relatedLinks,
        notes: nextSavedValues.notes,
      });
      showDashboardToast({ type: "success", title: "تغییرات محصول ذخیره شد" });
    } catch {
      setProductEditError("ذخیره تغییرات محصول ناموفق بود. دوباره تلاش کن.");
      showDashboardToast({ type: "error", title: "ذخیره محصول ناموفق بود" });
    } finally {
      setSavingProductChanges(false);
    }
  }

  async function uploadMedia(file: File | undefined, kind: "image" | "video") {
    if (!file) return;
    if (!validateProductUploadFile(file, kind === "image" ? MEDIA_UPLOAD_RULES.cover : MEDIA_UPLOAD_RULES.video)) return;
    setMediaError(null);
    setSavingMedia(kind);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      const up = await uploadManagedMedia(fd);
      const upData = await up.json();
      if (!up.ok) { setMediaError(upData.message ?? "خطا در آپلود."); return; }
      const url = upData.url as string;
      const res = await fetch(`/api/products/${encodeURIComponent(item.slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(kind === "image" ? { coverUrl: url } : { videoUrl: url }),
      });
      if (!res.ok) { setMediaError("ذخیرهٔ مدیا ناموفق بود."); return; }
      if (kind === "image") {
        const nextGallery = appendProductGallery(gallery, [{ src: url, alt: item.name, title: "کاور", type: "image" }]);
        setCover(url);
        setGallery(nextGallery);
        onMediaSaved?.({ cover: url, gallery: nextGallery });
        showDashboardToast({ type: "success", title: "کاور محصول ذخیره شد" });
      } else {
        setVideoUrl(url);
        onMediaSaved?.({ videoUrl: url });
        showDashboardToast({ type: "success", title: "ویدیوی محصول ذخیره شد" });
      }
    } catch {
      setMediaError("خطا در ارتباط با سرور.");
    } finally {
      setSavingMedia(null);
    }
  }

  async function uploadCroppedIcon(blob: Blob) {
    const fileSizeError = blob.size > MEDIA_UPLOAD_RULES.icon.maxBytes ? `حجم آیکون بیشتر از حد مجاز ${MEDIA_UPLOAD_RULES.icon.maxSizeLabel} است.` : "";
    if (fileSizeError) { setMediaError(fileSizeError); return; }
    setMediaError(null);
    setSavingMedia("icon");
    try {
      const fd = new FormData();
      fd.append("file", new File([blob], "product-icon.jpg", { type: "image/jpeg" }));
      fd.append("kind", "image");
      fd.append("usage", "icon");
      const up = await uploadManagedMedia(fd);
      const upData = await up.json();
      if (!up.ok) { setMediaError(upData.message ?? "خطا در آپلود آیکون."); return; }
      const url = upData.url as string;
      const res = await fetch(`/api/products/${encodeURIComponent(item.slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ iconUrl: url }),
      });
      if (!res.ok) { setMediaError("ذخیرهٔ آیکون ناموفق بود."); return; }
      setIconImage(url);
      setIconCropFile(null);
      onMediaSaved?.({ iconImage: url });
      showDashboardToast({ type: "success", title: "آیکون محصول ذخیره شد" });
    } catch {
      setMediaError("خطا در ارتباط با سرور.");
    } finally {
      setSavingMedia(null);
    }
  }

  async function clearMedia(kind: "icon" | "image" | "video") {
    setMediaError(null);
    setSavingMedia(kind);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(item.slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(kind === "icon" ? { iconUrl: "" } : kind === "image" ? { coverUrl: "" } : { videoUrl: "" }),
      });
      if (!res.ok) { setMediaError("خالی کردن مدیا ناموفق بود."); return; }
      if (kind === "icon") { setIconImage(""); onMediaSaved?.({ iconImage: "" }); showDashboardToast({ type: "success", title: "آیکون محصول حذف شد" }); }
      else if (kind === "image") {
        const nextGallery = gallery.filter((g) => g.src !== cover);
        setCover("");
        setGallery(nextGallery);
        onMediaSaved?.({ cover: "", gallery: nextGallery });
        showDashboardToast({ type: "success", title: "کاور محصول حذف شد" });
      } else { setVideoUrl(""); onMediaSaved?.({ videoUrl: "" }); showDashboardToast({ type: "success", title: "ویدیوی محصول حذف شد" }); }
    } catch {
      setMediaError("خطا در ارتباط با سرور.");
    } finally {
      setSavingMedia(null);
    }
  }

  async function saveGallery(nextGallery: ProductGalleryItem[]) {
    setMediaError(null);
    setSavingMedia("gallery");
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(item.slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gallery: nextGallery }),
      });
      if (!res.ok) { setMediaError("ذخیرهٔ گالری ناموفق بود."); return; }
      setGallery(nextGallery);
      onMediaSaved?.({ gallery: nextGallery });
      showDashboardToast({ type: "success", title: "تصاویر گالری ذخیره شدند" });
    } catch {
      setMediaError("خطا در ارتباط با سرور.");
    } finally {
      setSavingMedia(null);
    }
  }

  async function uploadGallery(files?: FileList | null) {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    const invalid = list.map((file) => validateUploadFile(file, MEDIA_UPLOAD_RULES.gallery)).find(Boolean);
    if (invalid) { setMediaError(invalid); return; }
    setMediaError(null);
    setSavingMedia("gallery");
    try {
      const uploaded: ProductGalleryItem[] = [];
      for (const file of list) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("kind", "image");
        fd.append("usage", "gallery");
        const up = await uploadManagedMedia(fd);
        const upData = await up.json();
        if (!up.ok) { setMediaError(upData.message ?? "خطا در آپلود تصویر گالری."); return; }
        uploaded.push({ src: upData.url as string, alt: item.name, title: file.name || item.name, type: "image" });
      }
      const nextGallery = appendProductGallery(gallery, uploaded);
      const res = await fetch(`/api/products/${encodeURIComponent(item.slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gallery: nextGallery }),
      });
      if (!res.ok) { setMediaError("ذخیرهٔ گالری ناموفق بود."); return; }
      setGallery(nextGallery);
      onMediaSaved?.({ gallery: nextGallery });
    } catch {
      setMediaError("خطا در ارتباط با سرور.");
    } finally {
      setSavingMedia(null);
    }
  }

  function addManualGalleryUrls() {
    const incoming = productListFromText(manualGalleryUrls).map((src, index) => ({ src, alt: item.name, title: `تصویر دستی ${index + 1}`, type: "image" }));
    if (!incoming.length) return;
    const nextGallery = appendProductGallery(gallery, incoming);
    setManualGalleryUrls("");
    void saveGallery(nextGallery);
  }

  function removeGalleryImage(src: string) {
    const nextGallery = gallery.filter((g) => g.src !== src);
    void saveGallery(nextGallery);
  }

  async function uploadBadgeImage(file?: File) {
    if (!file) return;
    if (!validateProductUploadFile(file, MEDIA_UPLOAD_RULES.badge)) return;
    setMediaError(null);
    setSavingMedia("badge");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "image");
      fd.append("usage", "badge");
      fd.append("entityType", "product");
      fd.append("entityId", item.slug);
      fd.append("title", badgeDraft.title || file.name || "نشان محصول");
      fd.append("altText", badgeDraft.title || item.name || "نشان محصول");
      const up = await uploadManagedMedia(fd);
      const upData = await up.json();
      if (!up.ok) { setMediaError(upData.message ?? "خطا در آپلود تصویر نشان."); return; }
      setBadgeImageFromUpload(upData.url as string, (upData.name as string | undefined) || file.name);
      showDashboardToast({ type: "success", title: "تصویر نشان آپلود شد" });
    } catch {
      setMediaError("خطا در ارتباط با سرور.");
    } finally {
      setSavingMedia(null);
    }
  }

  function resetBadgeEditor() {
    setBadgeDraft({ title: "", description: "", imageUrl: "", link: "", type: "" });
    setBadgeImageSource("upload");
    setBadgeImageName("");
    setEditingBadgeIndex(null);
  }

  function editProductBadge(index: number) {
    const badge = editValues.badges[index];
    if (!badge) return;
    const imageUrl = badge.imageUrl ?? "";
    const uploaded = isProbablyUploadedMediaUrl(imageUrl);
    setBadgeDraft({
      title: badge.title ?? "",
      description: badge.description ?? "",
      imageUrl,
      link: badge.link ?? "",
      type: badge.type ?? "",
    });
    setBadgeImageSource(uploaded || !imageUrl ? "upload" : "url");
    setBadgeImageName(uploaded ? mediaFileNameFromUrl(imageUrl) : "");
    setEditingBadgeIndex(index);
  }

  function saveProductBadge() {
    const title = badgeDraft.title.trim();
    if (!title) return;
    const duplicate = editValues.badges.some((badge, index) => badge.title === title && index !== editingBadgeIndex);
    if (duplicate) {
      setMediaError("نشانی با همین عنوان قبلاً ثبت شده است.");
      return;
    }
    if (editingBadgeIndex === null && editValues.badges.length >= 8) return;
    const normalizedBadge: ProductBadgeItem = {
      title,
      description: badgeDraft.description?.trim() || "",
      imageUrl: badgeDraft.imageUrl?.trim() || "",
      link: badgeDraft.link?.trim() || "",
      type: badgeDraft.type?.trim() || "",
    };
    const next = editingBadgeIndex === null
      ? [...editValues.badges, normalizedBadge]
      : editValues.badges.map((badge, index) => (index === editingBadgeIndex ? normalizedBadge : badge));
    setEditField("badges", next);
    setBadges(next);
    resetBadgeEditor();
  }

  function requestRemoveProductBadge(badge: ProductBadgeItem, index: number) {
    setBadgeDeleteCandidate({ badge, index });
  }

  function confirmRemoveProductBadge() {
    if (!badgeDeleteCandidate) return;
    const targetIndex = badgeDeleteCandidate.index;
    const next = editValues.badges.filter((_, index) => index !== targetIndex);
    if (editingBadgeIndex === targetIndex) resetBadgeEditor();
    setBadgeDeleteCandidate(null);
    setEditField("badges", next);
    setBadges(next);
  }

  function toggleRelatedProduct(slug: string) {
    const clean = slug.trim();
    if (!clean) return;
    setRelatedProductsDraft((current) => {
      const exists = current.includes(clean);
      const next = exists ? current.filter((item) => item !== clean) : [...current, clean];
      setEditField("relatedProducts", next);
      return next;
    });
  }

  function resetProductUpdateEditor() {
    setUpdateTitle("");
    setUpdateBody("");
    setUpdateType("");
    setEditingUpdateIndex(null);
  }

  async function saveProductUpdates(nextUpdates: ProductUpdateItem[]) {
    setUpdates(nextUpdates);
    onMediaSaved?.({ updates: nextUpdates });
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(item.slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates: nextUpdates }),
      });
      if (!res.ok) {
        setMediaError("ذخیره آپدیت‌ها ناموفق بود.");
        return false;
      }
      showDashboardToast({ type: "success", title: "آپدیت‌های محصول ذخیره شدند" });
      return true;
    } catch {
      setMediaError("خطا در ذخیره آپدیت‌ها.");
      return false;
    }
  }

  function editProductUpdate(index: number) {
    const update = updates[index];
    if (!update) return;
    setUpdateTitle(update.title ?? "");
    setUpdateType(update.type || "");
    setUpdateBody(update.description ?? "");
    setEditingUpdateIndex(index);
  }

  async function postProductUpdate() {
    const title = updateTitle.trim();
    const description = updateBody.trim();
    if (!title || !description || !updateType.trim() || postingProductUpdate) return;
    setPostingProductUpdate(true);
    const normalized: ProductUpdateItem = {
      id: editingUpdateIndex === null ? `upd-${Date.now().toString(36)}` : updates[editingUpdateIndex]?.id ?? `upd-${Date.now().toString(36)}`,
      title,
      type: updateType.trim(),
      date: editingUpdateIndex === null ? persianTodayDate() : updates[editingUpdateIndex]?.date || persianTodayDate(),
      description,
    };
    const next = editingUpdateIndex === null
      ? [normalized, ...updates]
      : updates.map((update, index) => (index === editingUpdateIndex ? normalized : update));
    const ok = await saveProductUpdates(next);
    if (ok) resetProductUpdateEditor();
    setPostingProductUpdate(false);
  }

  function requestRemoveProductUpdate(update: ProductUpdateItem, index: number) {
    setUpdateDeleteCandidate({ update, index });
  }

  function confirmRemoveProductUpdate() {
    if (!updateDeleteCandidate) return;
    const targetIndex = updateDeleteCandidate.index;
    const next = updates.filter((_, index) => index !== targetIndex);
    if (editingUpdateIndex === targetIndex) resetProductUpdateEditor();
    setUpdateDeleteCandidate(null);
    void saveProductUpdates(next);
  }

  async function sendReply(discussionId: string) {
    const text = replyText.trim();
    if (!text || sendingReply) return;
    setSendingReply(true);
    try {
      await fetchDashboardJson(`/api/products/${encodeURIComponent(item.slug)}/discussions/${discussionId}/replies`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, user: user?.name ?? "سازنده", role: "سازنده" }),
      }, { requireOk: true });
      setDiscussions((items) => items.map((discussion) => discussion.id === discussionId
        ? { ...discussion, replies: [...discussion.replies, { user: user?.name ?? "سازنده", role: "سازنده", text }] }
        : discussion));
      setReplyText("");
      setReplyOpen(null);
      showDashboardToast({ type: "success", title: "پاسخ ارسال شد" });
    } catch (error) {
      showDashboardToast({ type: "error", title: "ارسال پاسخ ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
    } finally {
      setSendingReply(false);
    }
  }

  async function deleteMessage(discussionId: string) {
    if (deletingId) return;
    setDeletingId(discussionId);
    try {
      await fetchDashboardJson(`/api/products/${encodeURIComponent(item.slug)}/discussions/${discussionId}`, { method: "DELETE" }, { requireOk: true });
      setDiscussions((items) => items.filter((discussion) => discussion.id !== discussionId));
      setConfirmDelMsg(null);
      showDashboardToast({ type: "success", title: "گفت‌وگو حذف شد" });
    } catch (error) {
      showDashboardToast({ type: "error", title: "حذف گفت‌وگو ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
    } finally {
      setDeletingId(null);
    }
  }

  const tone = toneClasses[item.tone];
  const isLive = item.rawStatus === "published" || item.rawStatus === "approved";

  const checklist = [
    { ok: Boolean(iconImage), title: "آیکون محصول", desc: iconImage ? "آیکون محصول ثبت شده است." : "برای لندینگ و هدر محصول، آیکون مستقل اضافه کن." },
    { ok: Boolean(cover), title: "تصویر اصلی محصول", desc: cover ? "تصویر بارگذاری شده است." : "هنوز تصویری بارگذاری نشده." },
    { ok: item.tagline.trim().length >= 8, title: "جملهٔ معرفی (Tagline)", desc: item.tagline.trim() ? "ثبت شده است." : "یک جملهٔ کوتاهِ جذاب اضافه کن." },
    { ok: item.description.trim().length >= 60, title: "توضیح کامل", desc: item.description.trim().length >= 60 ? "به‌اندازهٔ کافی کامل است." : "توضیحِ کامل‌تری بنویس." },
    { ok: Boolean(item.category), title: "دسته‌بندی", desc: item.category || "یک دسته‌بندی انتخاب کن." },
  ];
  const completeness = Math.round((checklist.filter((c) => c.ok).length / checklist.length) * 100);

  const stats = [
    { label: "رأی", value: toFa(item.votes), icon: ThumbsUp, tone: "violet" as Tone },
    { label: "ذخیره", value: toFa(item.saves), icon: Bookmark, tone: "sky" as Tone },
    { label: "حمایت", value: toFa(item.supports), icon: Heart, tone: "rose" as Tone },
    { label: "گفت‌وگو", value: toFa(item.discussions), icon: MessageCircle, tone: "emerald" as Tone },
    { label: "دنبال‌کننده", value: toFa(item.followers), icon: Users, tone: "orange" as Tone },
    { label: "واکنش", value: toFa(item.reactions), icon: ThumbsUp, tone: "violet" as Tone },
  ];

  const createdFa = item.createdAtISO ? new Date(item.createdAtISO).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }) : "—";
  const filteredRelatedProductOptions = (() => {
    const query = relatedProductSearch.trim().toLowerCase();
    const filtered = relatedProductOptions.filter((option) => {
      if (!query) return true;
      return [option.name, option.tagline, option.category, option.slug].filter(Boolean).join(" ").toLowerCase().includes(query);
    });
    return query ? filtered : filtered.slice(0, 4);
  })();
  const productInfoSignature = (values: ProductEditValues) => JSON.stringify({
    name: values.name.trim(),
    summary: (values.shortDescription || values.tagline).trim(),
    description: values.description.trim(),
    category: values.category.trim(),
    platform: values.platform.trim(),
    language: values.language.trim(),
    accessModel: values.accessModel.trim(),
    website: values.website.trim(),
    price: values.price.trim(),
    priceNote: values.priceNote.trim(),
    problem: values.problem.trim(),
    solution: values.solution.trim(),
    competitiveAdvantage: values.competitiveAdvantage.trim(),
    businessModel: values.businessModel.trim(),
    targetMarkets: values.targetMarkets.trim(),
    tags: uniqueStringList(values.tags).sort(),
    demoUrl: values.demoUrl.trim(),
    purchaseUrl: values.purchaseUrl.trim(),
    launchAt: values.launchAt.trim(),
    scheduledAt: values.scheduledAt.trim(),
    contactMethods: [...values.contactMethods].sort(),
    email: values.email.trim(),
    telegram: values.telegram.trim(),
    socialNetwork: values.socialNetwork.trim(),
    socialUrl: values.socialUrl.trim(),
    phone: values.phone.trim(),
    allowVotes: values.allowVotes,
    allowDiscussions: values.allowDiscussions,
    allowSupport: values.allowSupport,
    features: uniqueStringList(values.features).sort(),
    suitableFor: uniqueStringList(values.suitableFor).sort(),
    faq: values.faq,
    badges: values.badges,
    relatedProducts: uniqueStringList(values.relatedProducts).sort(),
    notes: values.notes.trim(),
  });
  const productInfoChanged = productInfoSignature(editValues) !== productInfoSignature(savedEditValues);
  const productTagSuggestions = (PRODUCT_EDIT_TAG_SUGGESTIONS[editValues.category] ?? PRODUCT_EDIT_DEFAULT_TAGS).filter((tag) => !editValues.tags.includes(tag));

  return (
    <div data-product-dashboard className="dashboard-product-layout dashboard-panel-enter mx-auto w-full min-w-0 max-w-[calc(100vw-24px)] space-y-4 sm:max-w-[1280px] sm:space-y-5">
      <UploadRulesDialog rule={uploadRule?.rule ?? null} onClose={() => setUploadRule(null)} onContinue={() => uploadRule?.onContinue()} />
      <section className="dashboard-card overflow-hidden p-4 sm:p-5 lg:p-6">
        <button type="button" onClick={onBack} className="ravaj-back-link mb-4">
          <ArrowRight className="h-4 w-4" /> بازگشت به لیست
        </button>
        <div className="flex min-w-0 flex-col justify-between gap-4 xl:flex-row xl:items-center">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-[26px] bg-violet-50 text-violet-700">
              {iconImage ? (
                <RuntimeImage src={iconImage} alt={`آیکون ${item.name}`} className="h-full w-full object-cover" />
              ) : (
                <span className="grid h-full w-full place-items-center bg-gradient-to-br from-violet-700 via-fuchsia-600 to-indigo-500 text-lg font-black text-white">{item.name.trim().slice(0, 2) || "ر"}</span>
              )}
            </span>
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className={cn("inline-flex rounded-full px-3 py-1 text-[11px] font-black", tone.soft, tone.text)}>{item.status}</span>
                <span className="text-[11px] font-bold text-slate-400">{item.category || "محصول"}</span>
              </div>
              <h1 className="break-words text-xl font-black leading-tight text-slate-950 sm:text-2xl">{item.name}</h1>
              <p className="mt-1 line-clamp-2 max-w-3xl text-sm font-bold leading-7 text-slate-500">{item.tagline || item.description}</p>
            </div>
          </div>
          <div className="grid w-full gap-2.5 sm:w-auto sm:grid-cols-2 xl:flex">
            {isLive ? (
              <Link href={`/products/${encodeURIComponent(item.slug)}`} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 transition hover:bg-violet-50">
                <Globe2 className="h-4 w-4" /> مشاهده صفحهٔ عمومی
              </Link>
            ) : (
              <span className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-slate-100 bg-slate-50 px-4 text-xs font-black text-slate-400">
                <Clock className="h-4 w-4" /> در انتظار تأیید
              </span>
            )}
            <button type="button" onClick={onDelete} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-rose-100 bg-white px-4 text-xs font-black text-rose-500 transition hover:bg-rose-50">
              <Trash2 className="h-4 w-4" /> حذف
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-6">
        {stats.map((st) => {
          const t = toneClasses[st.tone];
          const StIcon = st.icon;
          return (
            <article key={st.label} className="dashboard-card min-w-0 p-3 text-right sm:p-4">
              <span className={cn("mb-3 grid h-10 w-10 place-items-center rounded-2xl", t.soft, t.text)}><StIcon className="h-5 w-5" /></span>
              <p className="break-words text-xl font-black text-slate-950 sm:text-2xl [overflow-wrap:anywhere]">{st.value}</p>
              <p className="mt-1 text-xs font-bold text-slate-500">{st.label}</p>
            </article>
          );
        })}
      </section>

      <section className="grid w-full min-w-0 max-w-full grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-5">
        <div className="min-w-0 max-w-full space-y-5">
          <SectionShell title="ویرایش اطلاعات محصول" icon={ClipboardList}>
            <div className="space-y-4">
              {productEditError ? <p className="rounded-2xl bg-rose-50 px-3 py-2.5 text-[11px] font-black text-rose-600 ring-1 ring-rose-100">{productEditError}</p> : null}

              <div className="grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
                  <DashboardEditInput label="نام محصول" value={editValues.name} onChange={(v) => setEditField("name", v)} />
                  <DashboardEditSelect label="دسته‌بندی" value={editValues.category} onChange={(v) => setEditField("category", v)} options={editValues.category && !PRODUCT_EDIT_CATEGORIES.includes(editValues.category) ? [editValues.category, ...PRODUCT_EDIT_CATEGORIES] : PRODUCT_EDIT_CATEGORIES} placeholder="انتخاب حوزه کاربرد" />

                  <div className="md:col-span-2">
                    <DashboardEditTextArea label="توضیح زیر عنوان" value={editValues.shortDescription || editValues.tagline} onChange={setProductSummaryField} maxLength={PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH} rows={2} />
                  </div>
                  <div className="md:col-span-2">
                    <DashboardEditTextArea label="معرفی کامل محصول" value={editValues.description} onChange={(v) => setEditField("description", v)} maxLength={PRODUCT_DESCRIPTION_MAX_LENGTH} rows={5} />
                  </div>

                  <DashboardEditTextArea label="مسئله‌ای که حل می‌کند" value={editValues.problem} onChange={(v) => setEditField("problem", v)} rows={3} />
                  <DashboardEditTextArea label="راه‌حل و ارزش پیشنهادی" value={editValues.solution} onChange={(v) => setEditField("solution", v)} rows={3} />
                  <DashboardEditSelect label="مدل کسب‌وکار" value={editValues.businessModel} onChange={(v) => setEditField("businessModel", v)} options={PRODUCT_EDIT_BUSINESS_MODELS} placeholder="انتخاب مدل کسب‌وکار" />
                  <DashboardEditSelect label="بازار هدف" value={editValues.targetMarkets} onChange={(v) => setEditField("targetMarkets", v)} options={PRODUCT_EDIT_TARGET_MARKETS} placeholder="انتخاب بازار هدف" />
                  <div className="md:col-span-2">
                    <DashboardEditInput label="مزیت رقابتی" value={editValues.competitiveAdvantage} onChange={(v) => setEditField("competitiveAdvantage", v)} />
                  </div>
              </div>

<p className="border-t border-slate-100 pt-3 text-[10px] font-bold text-slate-400">تغییرات این بخش با دکمه اصلی بالای ستون کناری ثبت می‌شود.</p>
            </div>
          </SectionShell>

          <SectionShell title="مدیریت مدیا" icon={Video}>
            <div className="grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
              <div className="rounded-3xl border border-violet-100 bg-violet-50/60 p-3 text-right ring-1 ring-violet-100/60">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-black text-slate-800">آیکون محصول</p>
                  </div>
                  <span className="rounded-full bg-white px-2 py-1 text-[10px] font-black text-violet-700 ring-1 ring-violet-100">Icon</span>
                </div>
                {iconCropFile ? (
                  <SquareImageCropper
                    file={iconCropFile}
                    busy={savingMedia === "icon"}
                    viewport={210}
                    output={320}
                    title="تنظیم آیکون محصول"
                    hint="تصویر را داخل کادر جابه‌جا کن؛ همین خروجی در لندینگ و کنار نام محصول دیده می‌شود."
                    confirmLabel="ذخیره آیکون"
                    onCancel={() => setIconCropFile(null)}
                    onConfirm={(blob) => { void uploadCroppedIcon(blob); }}
                  />
                ) : (
                  <>
                    <div className="grid h-40 place-items-center overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-inner shadow-violet-50">
                      {iconImage ? (
                        <RuntimeImage src={iconImage} alt={`آیکون ${item.name}`} className="h-24 w-24 rounded-[28px] object-cover shadow-lg shadow-violet-100" />
                      ) : (
                        <div className="grid h-24 w-24 place-items-center rounded-[28px] bg-gradient-to-br from-violet-700 via-fuchsia-600 to-indigo-500 text-2xl font-black text-white shadow-lg shadow-violet-100">{item.name.trim().slice(0, 2) || "ر"}</div>
                      )}
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <button type="button" disabled={savingMedia !== null} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.icon, () => iconUploadInputRef.current?.click())} className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-100 bg-white px-3 py-2 text-[11px] font-black text-violet-700 transition hover:bg-violet-100 disabled:opacity-60">
                        <Upload className={cn("h-3.5 w-3.5", savingMedia === "icon" && "animate-pulse")} />
                        {savingMedia === "icon" ? "در حال ذخیره…" : iconImage ? "تغییر آیکون" : "بارگذاری آیکون"}
                      </button>
                      <input ref={iconUploadInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={savingMedia !== null} onChange={(e) => { const file = e.target.files?.[0]; if (file && validateProductUploadFile(file, MEDIA_UPLOAD_RULES.icon)) setIconCropFile(file); e.currentTarget.value = ""; }} />
                      {iconImage ? (
                        <button type="button" disabled={savingMedia !== null} onClick={() => { void clearMedia("icon"); }} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-[11px] font-black text-rose-600 transition hover:bg-rose-100 disabled:opacity-60">
                          <Trash2 className="h-3.5 w-3.5" /> حذف/خالی
                        </button>
                      ) : null}
                    </div>
                  </>
                )}
              </div>

              <div className="rounded-3xl border border-slate-100 bg-white p-3 text-right ring-1 ring-slate-100/70">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-black text-slate-800">کاور محصول</p>
                    <p className="mt-1 text-[11px] font-bold leading-5 text-slate-500">تصویر اصلی برای کارت‌ها و گالری محصول.</p>
                  </div>
                  <span className="rounded-full bg-violet-50 px-2 py-1 text-[10px] font-black text-violet-700 ring-1 ring-violet-100">Cover</span>
                </div>
                <div className="overflow-hidden rounded-2xl border border-slate-100 bg-slate-50">
                  {cover ? (

                    <ResilientImage src={cover} alt={item.name} className="h-40 w-full object-cover" fallback={<div className="grid h-40 w-full place-items-center bg-violet-50 text-xs font-black text-violet-400">تصویر در دسترس نیست</div>} />
                  ) : (
                    <div className="grid h-40 w-full place-items-center text-slate-300"><Box className="h-10 w-10" /></div>
                  )}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <button type="button" disabled={savingMedia !== null} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.cover, () => coverUploadInputRef.current?.click())} className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-100 bg-violet-50 px-3 py-2 text-[11px] font-black text-violet-700 transition hover:bg-violet-100 disabled:opacity-60">
                    <Upload className={cn("h-3.5 w-3.5", savingMedia === "image" && "animate-pulse")} />
                    {savingMedia === "image" ? "در حال آپلود…" : cover ? "تغییر کاور" : "بارگذاری کاور"}
                  </button>
                  <input ref={coverUploadInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={savingMedia !== null} onChange={(e) => { void uploadMedia(e.target.files?.[0], "image"); e.currentTarget.value = ""; }} />
                  {cover ? (
                    <button type="button" disabled={savingMedia !== null} onClick={() => { void clearMedia("image"); }} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-[11px] font-black text-rose-600 transition hover:bg-rose-100 disabled:opacity-60">
                      <Trash2 className="h-3.5 w-3.5" /> حذف/خالی
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-3xl border border-slate-100 bg-slate-50/80 p-3 text-right ring-1 ring-slate-100/70">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-black text-slate-800">مدیریت گالری محصول</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={savingMedia !== null} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.gallery, () => galleryUploadInputRef.current?.click())} className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-100 bg-white px-3 py-2 text-[11px] font-black text-violet-700 transition hover:bg-violet-50 disabled:opacity-60">
                    <ImagePlus className={cn("h-3.5 w-3.5", savingMedia === "gallery" && "animate-pulse")} />
                    {savingMedia === "gallery" ? "در حال ذخیره…" : "آپلود تصویر"}
                  </button>
                  <input ref={galleryUploadInputRef} type="file" multiple accept="image/png,image/jpeg,image/webp" className="hidden" disabled={savingMedia !== null} onChange={(e) => { void uploadGallery(e.target.files); e.currentTarget.value = ""; }} />
                  {gallery.length ? (
                    <button type="button" disabled={savingMedia !== null} onClick={() => { void saveGallery([]); }} className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-100 bg-white px-3 py-2 text-[11px] font-black text-rose-600 transition hover:bg-rose-50 disabled:opacity-60">
                      <Trash2 className="h-3.5 w-3.5" /> خالی کردن گالری
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                <input dir="ltr" value={manualGalleryUrls} onChange={(e) => setManualGalleryUrls(e.target.value)} placeholder="https://example.com/one.webp, https://example.com/two.jpg" className="h-11 rounded-2xl border border-slate-200 bg-white px-3 text-left text-xs font-bold text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
                <button type="button" disabled={savingMedia !== null || !manualGalleryUrls.trim()} onClick={addManualGalleryUrls} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-50">
                  <Plus className="h-4 w-4" /> افزودن URL
                </button>
              </div>
              <div className="mt-3 grid min-w-0 max-w-full grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {gallery.length ? gallery.map((g) => (
                  <div key={g.src} className="group relative overflow-hidden rounded-2xl bg-white ring-1 ring-slate-100">
                    <RuntimeImage src={g.src} alt={g.alt || item.name} className="h-28 w-full object-cover transition duration-500 group-hover:scale-105" />
                    <button type="button" disabled={savingMedia !== null} onClick={() => removeGalleryImage(g.src)} className="group absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-rose-600 opacity-0 shadow transition group-hover:opacity-100 disabled:opacity-50"><X className="h-4 w-4 transition-transform duration-300 group-hover:rotate-90" /></button>
                  </div>
                )) : <p className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-xs font-black text-slate-400">هنوز تصویری در گالری ثبت نشده است.</p>}
              </div>
            </div>

            <div className="mt-4 rounded-3xl bg-slate-950/95 p-3 text-right ring-1 ring-slate-900/10">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-black text-white">ویدیوی محصول</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={savingMedia !== null} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.video, () => videoUploadInputRef.current?.click())} className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-[11px] font-black text-slate-950 transition hover:bg-slate-100 disabled:opacity-60">
                    <Upload className={cn("h-3.5 w-3.5", savingMedia === "video" && "animate-pulse")} />
                    {savingMedia === "video" ? "در حال آپلود…" : videoUrl ? "تغییر ویدیو" : "بارگذاری ویدیو"}
                  </button>
                  <input ref={videoUploadInputRef} type="file" accept="video/mp4,video/webm" className="hidden" disabled={savingMedia !== null} onChange={(e) => { void uploadMedia(e.target.files?.[0], "video"); e.currentTarget.value = ""; }} />
                  {videoUrl ? (
                    <button type="button" disabled={savingMedia !== null} onClick={() => { void clearMedia("video"); }} className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/20 bg-rose-500/15 px-3 py-2 text-[11px] font-black text-rose-100 transition hover:bg-rose-500/25 disabled:opacity-60">
                      <Trash2 className="h-3.5 w-3.5" /> حذف ویدیو
                    </button>
                  ) : null}
                </div>
              </div>
              <DashboardProductVideoPlayer src={videoUrl} title={item.name || "ویدیوی محصول"} compact />
            </div>
            {mediaError ? <p className="mt-2 text-xs font-black text-rose-600">{mediaError}</p> : null}
          </SectionShell>

          <SectionShell title="گفت‌وگوها و پیام‌های کاربران" icon={MessageCircle}>
            {loadingDisc ? (
              <p className="text-center text-sm font-bold text-slate-400">در حال بارگذاری…</p>
            ) : discussions.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">هنوز گفت‌وگویی روی این محصول ثبت نشده است.</p>
            ) : (
              <div className="space-y-3">
                {discussions.map((d) => (
                  <div key={d.id} className="rounded-2xl border border-slate-100 bg-white p-3.5 text-right">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-black text-slate-800">{d.user}</p>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400"><Heart className="h-3.5 w-3.5" /> {toFa(d.likes)}</span>
                        {confirmDelMsg === d.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => deleteMessage(d.id)} disabled={deletingId === d.id} className="rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-black text-white transition hover:bg-rose-700 disabled:opacity-60">{deletingId === d.id ? "…" : "حذف"}</button>
                            <button type="button" onClick={() => setConfirmDelMsg(null)} className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-black text-slate-500 transition hover:bg-slate-200">لغو</button>
                          </span>
                        ) : (
                          <button type="button" onClick={() => setConfirmDelMsg(d.id)} aria-label="حذف پیام" className="grid h-7 w-7 place-items-center rounded-lg text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                        )}
                      </div>
                    </div>
                    <p className="text-sm font-semibold leading-7 text-slate-600">{d.question}</p>
                    {d.replies.length > 0 ? (
                      <div className="mt-2 space-y-2 border-r-2 border-violet-100 pr-3">
                        {d.replies.map((r, ri) => (
                          <div key={ri}>
                            <p className="text-[11px] font-black text-violet-700">{r.user}</p>
                            <p className="text-xs font-semibold leading-6 text-slate-500">{r.text}</p>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {replyOpen === d.id ? (
                      <div className="mt-2.5 flex min-w-0 max-w-full flex-wrap items-end gap-2 sm:flex-nowrap">
                        <textarea value={replyText} onChange={(e) => setReplyText(e.target.value)} rows={2} placeholder="پاسخت را بنویس…" className="min-h-[44px] min-w-0 flex-[1_1_180px] resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold leading-6 text-slate-700 outline-none transition focus:border-violet-300 focus:bg-white focus:ring-4 focus:ring-violet-100" />
                        <button type="button" onClick={() => sendReply(d.id)} disabled={sendingReply || !replyText.trim()} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-violet-700 px-3 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-50">
                          <Send className={cn("h-3.5 w-3.5", sendingReply && "animate-pulse")} /> ارسال
                        </button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => { setReplyOpen(d.id); setReplyText(""); }} className="mt-2 inline-flex items-center gap-1 text-[11px] font-black text-violet-600 transition hover:text-violet-800"><Send className="h-3.5 w-3.5" /> پاسخ بده</button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </SectionShell>

          <SectionShell title="نشان‌ها، رتبه‌ها و مجوزها" icon={Award}>
            <div className="space-y-3">
              <div className="rounded-2xl border border-violet-100 bg-violet-50/50 p-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[12px] font-black text-slate-900">{editingBadgeIndex === null ? "ثبت نشان جدید" : `ویرایش نشان «${badges[editingBadgeIndex]?.title || badgeDraft.title || "انتخاب‌شده"}»`}</p>

                  </div>
                  {editingBadgeIndex !== null ? (
                    <button type="button" onClick={resetBadgeEditor} className="rounded-xl bg-white px-3 py-1.5 text-[10px] font-black text-slate-500 ring-1 ring-violet-100 transition hover:bg-violet-50 hover:text-violet-700">انصراف از ویرایش</button>
                  ) : null}
                </div>
                <div className="grid gap-2">
                  <input value={badgeDraft.title} onChange={(e) => setBadgeDraft((b) => ({ ...b, title: e.target.value }))} placeholder="عنوان نشان؛ مثل مجوز دانش‌بنیان" className="w-full rounded-xl border border-violet-100 bg-white px-3 py-2 text-[12px] font-black text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
                  <BadgeTypeButtonGroup value={badgeDraft.type ?? ""} onChange={(value) => setBadgeDraft((b) => ({ ...b, type: value }))} />
                  <div className="space-y-2 rounded-2xl border border-violet-100 bg-white/70 p-2">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <button type="button" onClick={() => { setBadgeImageSource("upload"); setBadgeDraft((b) => ({ ...b, imageUrl: "" })); setBadgeImageName(""); }} className={cn("rounded-xl px-3 py-2 text-[11px] font-black ring-1 transition", badgeImageSource === "upload" ? "bg-violet-700 text-white ring-violet-700 shadow-lg shadow-violet-100" : "bg-white text-slate-500 ring-violet-100 hover:bg-violet-50 hover:text-violet-700")}>
                        آپلود تصویر
                      </button>
                      <button type="button" onClick={() => { setBadgeImageSource("url"); setBadgeDraft((b) => ({ ...b, imageUrl: "" })); setBadgeImageName(""); }} className={cn("rounded-xl px-3 py-2 text-[11px] font-black ring-1 transition", badgeImageSource === "url" ? "bg-violet-700 text-white ring-violet-700 shadow-lg shadow-violet-100" : "bg-white text-slate-500 ring-violet-100 hover:bg-violet-50 hover:text-violet-700")}>
                        لینک مستقیم تصویر
                      </button>
                    </div>
                    {badgeImageSource === "url" ? (
                      <input value={badgeDraft.imageUrl ?? ""} onChange={(e) => { setBadgeImageName(""); setBadgeDraft((b) => ({ ...b, imageUrl: e.target.value })); }} placeholder="https://example.com/badge.png" dir="ltr" className="w-full rounded-xl border border-violet-100 bg-white px-3 py-2 text-[12px] font-bold text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
                    ) : (
                      <>
                        <button type="button" disabled={savingMedia !== null} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.badge, () => badgeUploadInputRef.current?.click())} className={cn("inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-violet-100 bg-white px-3 py-2 text-[11px] font-black text-violet-700 transition hover:bg-violet-50", savingMedia !== null && "opacity-60")}>
                          {savingMedia === "badge" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
                          {savingMedia === "badge" ? "آپلود…" : badgeDraft.imageUrl ? "تغییر عکس" : "آپلود عکس"}
                        </button>
                        <input ref={badgeUploadInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={savingMedia !== null} onChange={(e) => { void uploadBadgeImage(e.target.files?.[0]); e.currentTarget.value = ""; }} />
                      </>
                    )}
                  </div>
                  {badgeDraft.imageUrl ? (
                    <div className="flex items-center gap-2 rounded-xl border border-violet-100 bg-white p-2">
                      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-violet-50 ring-1 ring-violet-100">
                        <RuntimeImage src={badgeDraft.imageUrl} alt={badgeDraft.title || "تصویر نشان"} className="h-full w-full object-cover" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-right text-[11px] font-black text-slate-500">{badgeImageSource === "upload" ? (badgeImageName || mediaFileNameFromUrl(badgeDraft.imageUrl)) : "لینک تصویر ثبت شده"}</span>
                      <button type="button" onClick={() => { setBadgeDraft((b) => ({ ...b, imageUrl: "" })); setBadgeImageName(""); }} className="group grid h-7 w-7 place-items-center rounded-lg text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"><X className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-90" /></button>
                    </div>
                  ) : null}
                  <input value={badgeDraft.link ?? ""} onChange={(e) => setBadgeDraft((b) => ({ ...b, link: e.target.value }))} placeholder="لینک مدرک یا صفحه مرجع" dir="ltr" className="w-full rounded-xl border border-violet-100 bg-white px-3 py-2 text-[12px] font-bold text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
                  <textarea value={badgeDraft.description ?? ""} onChange={(e) => setBadgeDraft((b) => ({ ...b, description: e.target.value }))} rows={2} placeholder="توضیح کوتاه زیر نشان…" className="w-full resize-none rounded-xl border border-violet-100 bg-white px-3 py-2 text-[12px] font-bold leading-6 text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
                </div>
                <button type="button" onClick={saveProductBadge} disabled={!badgeDraft.title.trim() || !badgeDraft.type?.trim()} className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-4 py-2 text-[11px] font-black text-white transition hover:bg-violet-800 disabled:opacity-50">
                  {editingBadgeIndex === null ? <Plus className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                  {editingBadgeIndex === null ? "افزودن نشان" : "ذخیره ویرایش نشان"}
                </button>
              </div>

              {badges.length ? (
                <div className="grid gap-2">
                  {badges.map((badge, index) => (
                    <article
                      key={`${badge.title}-${index}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => editProductBadge(index)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") editProductBadge(index); }}
                      className={cn("cursor-pointer rounded-2xl border bg-gradient-to-l p-3 transition hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(124,58,237,0.10)]", editingBadgeIndex === index ? "border-violet-300 from-violet-50 to-white ring-2 ring-violet-100" : "border-amber-100 from-amber-50 to-white")}
                    >
                      <div className="flex items-start gap-3">
                        <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white text-lg ring-1 ring-amber-100">
                          {badge.imageUrl ? <RuntimeImage src={badge.imageUrl} alt={badge.title} className="h-full w-full object-cover" /> : "🏆"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[12px] font-black text-slate-900">{badge.title}</p>
                              <p className="mt-0.5 text-[10px] font-bold text-violet-500">برای ویرایش انتخاب کن</p>
                            </div>
                            <button type="button" onClick={(e) => { e.stopPropagation(); requestRemoveProductBadge(badge, index); }} className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                          </div>
                          {badge.type ? <span className="mt-1 inline-block rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-black text-violet-700">{badge.type}</span> : null}
                          {badge.description ? <p className="mt-1 text-[11px] font-semibold leading-6 text-slate-500">{badge.description}</p> : null}
                          {badge.link ? <a href={badge.link} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="mt-2 inline-flex items-center gap-1 text-[10px] font-black text-violet-600"><ExternalLink className="h-3.5 w-3.5" /> مشاهده مرجع</a> : null}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : null}
            </div>
          </SectionShell>

          <SectionShell title="محصولات مرتبط" icon={Link2}>
            <div className="rounded-3xl border border-blue-100 bg-gradient-to-br from-blue-50 via-white to-slate-50 p-3 ring-1 ring-blue-100/70">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[12px] font-black text-slate-900">انتخاب محصولات مرتبط</p>
                </div>
                {relatedProductsDraft.length ? <span className="rounded-full bg-blue-600 px-3 py-1 text-[10px] font-black text-white shadow-lg shadow-blue-100">{relatedProductsDraft.length.toLocaleString("fa-IR")} انتخاب</span> : null}
              </div>
              <label className="mb-3 flex h-11 items-center gap-2 rounded-2xl bg-white px-3 text-right ring-1 ring-blue-100 transition focus-within:ring-4 focus-within:ring-blue-100">
                <Search className="h-4 w-4 shrink-0 text-blue-500" />
                <input
                  value={relatedProductSearch}
                  onChange={(e) => setRelatedProductSearch(e.target.value)}
                  placeholder="جست‌وجوی محصول برای انتخاب…"
                  className="h-full min-w-0 flex-1 bg-transparent text-[12px] font-bold text-slate-700 outline-none placeholder:text-slate-400"
                />
                {relatedProductSearch ? (
                  <button type="button" onClick={() => setRelatedProductSearch("")} className="group grid h-7 w-7 place-items-center rounded-full text-slate-300 transition hover:bg-slate-100 hover:text-slate-600">
                    <X className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-90" />
                  </button>
                ) : null}
              </label>
              <div className="max-h-80 space-y-2 overflow-auto rounded-2xl bg-white/80 p-2 ring-1 ring-blue-100 ravaj-scroll">
                {relatedProductsLoading ? (
                  <div className="flex items-center justify-center gap-2 rounded-2xl bg-white p-5 text-xs font-black text-blue-500"><Loader2 className="h-4 w-4 animate-spin" /> در حال دریافت محصولات…</div>
                ) : filteredRelatedProductOptions.length ? filteredRelatedProductOptions.map((option) => {
                  const checked = relatedProductsDraft.includes(option.slug);
                  const thumb = option.icon || option.cover;
                  return (
                    <button
                      key={option.slug}
                      type="button"
                      onClick={() => toggleRelatedProduct(option.slug)}
                      className={cn("group flex w-full items-center gap-3 rounded-2xl p-2.5 text-right ring-1 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_42px_rgba(37,99,235,0.13)]", checked ? "bg-blue-50 ring-blue-200" : "bg-white ring-slate-100 hover:bg-blue-50/60 hover:ring-blue-100")}
                    >
                      <span className={cn("grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl text-[11px] font-black transition duration-300 group-hover:scale-105", checked ? "bg-blue-600 text-white shadow-lg shadow-blue-100" : "bg-slate-100 text-slate-500")}>
                        {thumb ? <RuntimeImage src={thumb} alt={option.name} className="h-full w-full object-cover" /> : option.name.slice(0, 2)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-black text-slate-900">{option.name}</span>
                        <span className="mt-0.5 block truncate text-[10px] font-bold text-slate-400">{option.tagline || option.category || option.slug}</span>
                      </span>
                      <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-xl transition duration-300 group-hover:rotate-6", checked ? "bg-blue-600 text-white" : "bg-slate-50 text-slate-300 group-hover:bg-white group-hover:text-blue-500")}>
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                    </button>
                  );
                }) : <p className="rounded-2xl border border-dashed border-blue-100 bg-white p-5 text-center text-xs font-black text-slate-400">محصولی مطابق جست‌وجو پیدا نشد.</p>}
              </div>
            </div>
          </SectionShell>
          <section className="scroll-mt-24 rounded-[1.7rem] border border-violet-100 bg-white p-4 shadow-[0_14px_38px_rgba(88,28,135,0.05)]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-right">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                  <HelpCircle className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-black text-slate-950">پرسش‌های متداول محصول</h2>
                </div>
              </div>
              <span className="rounded-full bg-violet-50 px-3 py-1 text-[10px] font-black text-violet-700 ring-1 ring-violet-100">{editValues.faq.length.toLocaleString("fa-IR")} / ۸</span>
            </div>

            <div className="space-y-3">
              {productEditError ? <p className="rounded-2xl bg-rose-50 px-3 py-2.5 text-[11px] font-black text-rose-600 ring-1 ring-rose-100">{productEditError}</p> : null}

              <div className="rounded-2xl bg-slate-50/70 p-3 ring-1 ring-slate-100">
                <div className="grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-2.5 md:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
                  <DashboardEditInput label="سؤال" value={faqQuestionDraft} onChange={setFaqQuestionDraft} />
                  <DashboardEditTextArea label="پاسخ" value={faqAnswerDraft} onChange={setFaqAnswerDraft} rows={1} />
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={submitFaqDraft} disabled={!faqQuestionDraft.trim() || !faqAnswerDraft.trim() || (editingFaqIndex === null && editValues.faq.length >= 8) || savingProductChanges} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-violet-700 px-3 text-[11px] font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50">
                    {savingProductChanges ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : editingFaqIndex === null ? <Plus className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                    {editingFaqIndex === null ? "افزودن پرسش" : "ذخیره ویرایش پرسش"}
                  </button>
                  {editingFaqIndex !== null ? (
                    <button type="button" onClick={resetFaqDraft} disabled={savingProductChanges} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3 text-[11px] font-black text-slate-500 ring-1 ring-slate-200 transition hover:bg-slate-50 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50">
                      <X className="h-3.5 w-3.5" /> انصراف از ویرایش
                    </button>
                  ) : null}
                  {editValues.faq.length >= 8 && editingFaqIndex === null ? <span className="text-[10px] font-black text-amber-600">حداکثر ۸ پرسش قابل ثبت است.</span> : null}
                </div>
              </div>

              {editValues.faq.length ? (
                <div className="space-y-2">
                  {editValues.faq.map((faq, index) => (
                    <article key={`${faq.question}-${faq.answer}-${index}`} className={cn("group rounded-2xl border bg-white p-3 transition hover:border-violet-100 hover:shadow-[0_12px_28px_rgba(76,29,149,0.07)]", editingFaqIndex === index ? "border-violet-200 ring-4 ring-violet-50" : "border-slate-100")}>
                      <div className="flex items-start justify-between gap-3">
                        <button type="button" onClick={() => startEditFaqDraft(index)} disabled={savingProductChanges} className="min-w-0 flex-1 text-right disabled:cursor-not-allowed disabled:opacity-70" aria-label="ویرایش پرسش متداول">
                          <p className="text-[11px] font-black leading-6 text-slate-900">{faq.question}</p>
                          <p className="mt-1.5 whitespace-pre-line border-t border-slate-100 pt-1.5 text-[11px] font-bold leading-6 text-slate-500">{faq.answer}</p>
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          <button type="button" onClick={() => startEditFaqDraft(index)} disabled={savingProductChanges} className="grid h-7 w-7 place-items-center rounded-lg text-slate-300 transition hover:bg-violet-50 hover:text-violet-600 disabled:cursor-not-allowed disabled:opacity-50" aria-label="ویرایش پرسش">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => removeFaqDraft(index)} disabled={savingProductChanges} className="grid h-7 w-7 place-items-center rounded-lg text-slate-300 transition hover:bg-rose-50 hover:text-rose-500 disabled:cursor-not-allowed disabled:opacity-50" aria-label="حذف پرسش">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-[11px] font-black text-slate-400">هنوز پرسش متداولی برای این محصول ثبت نشده است.</p>
              )}
            </div>
          </section>
        </div>

        <div className="min-w-0 max-w-full space-y-5">
          <SectionShell title="ثبت تغییرات محصول" icon={Save}>
            <div className="space-y-3">
              <p className="text-xs font-bold leading-6 text-slate-500">تمام تغییرات اطلاعات، نشان‌ها، محصولات مرتبط و پرسش‌های متداول فقط با همین دکمه ذخیره می‌شود.</p>
              {(item.rawStatus === "needs_edit" || item.status === "نیازمند اصلاح") ? (
                <div className="rounded-2xl border border-amber-100 bg-amber-50 px-3 py-2.5 text-[11px] font-bold leading-6 text-amber-700">
                  {item.needsEditNote ? `درخواست اصلاح: ${item.needsEditNote}` : "این محصول نیازمند اصلاح است. بخش‌هایی که تغییر می‌دهی با دکمه «ارسال برای بررسی مجدد» دوباره برای ادمین ارسال می‌شود."}
                </div>
              ) : null}
              {productEditError ? <p className="rounded-2xl bg-rose-50 px-3 py-2.5 text-[11px] font-black text-rose-600 ring-1 ring-rose-100">{productEditError}</p> : null}
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                <button type="button" onClick={() => { void saveProductInfoChanges(); }} disabled={savingProductChanges || !productInfoChanged} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-xs font-black text-white shadow-[0_14px_30px_rgba(109,40,217,0.18)] transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50">
                  {savingProductChanges ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {savingProductChanges ? "در حال ثبت…" : (item.rawStatus === "needs_edit" || item.status === "نیازمند اصلاح" ? "ارسال برای بررسی مجدد" : "ثبت تغییرات محصول")}
                </button>
                <button type="button" onClick={resetProductInfoFields} disabled={savingProductChanges || !productInfoChanged} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-white px-5 text-xs font-black text-slate-500 ring-1 ring-slate-200 transition hover:bg-slate-50 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50">
                  <X className="h-4 w-4" /> انصراف
                </button>
              </div>
            </div>
          </SectionShell>

          <SectionShell title="کاملیِ صفحهٔ محصول" icon={Gauge}>
            <div className="mb-3 rounded-2xl bg-violet-50/70 p-3 text-center">
              <p className="text-2xl font-black text-violet-700">{toFa(completeness)}٪</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
                <div className="h-full rounded-full bg-violet-700 transition-all" style={{ width: `${completeness}%` }} />
              </div>
            </div>
            <div className="space-y-2">
              {checklist.map((c) => (
                <div key={c.title} className="flex items-start gap-2.5 rounded-2xl border border-slate-100 bg-white p-3 text-right">
                  <span className={cn("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full", c.ok ? "bg-emerald-50 text-emerald-600" : "bg-orange-50 text-orange-500")}>
                    {c.ok ? <CheckCircle2 className="h-4 w-4" /> : <Clock className="h-3.5 w-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-slate-800">{c.title}</p>
                    <p className="mt-0.5 text-[11px] font-bold text-slate-400">{c.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </SectionShell>

          <SectionShell title="آپدیت‌های محصول" icon={Bell}>
            <div className="space-y-3 rounded-3xl border border-slate-100 bg-gradient-to-br from-slate-50 via-white to-violet-50/50 p-3.5 ring-1 ring-slate-100/80">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[12px] font-black text-slate-900">{editingUpdateIndex === null ? "ثبت آپدیت جدید" : `ویرایش آپدیت «${updates[editingUpdateIndex]?.title || updateTitle || "انتخاب‌شده"}»`}</p>
                  <p className="mt-0.5 text-[10px] font-bold text-slate-500">برای ویرایش، روی کارت آپدیت کلیک کن؛ نوع آپدیت را از تگ‌های آماده انتخاب کن.</p>
                </div>
                {editingUpdateIndex !== null ? (
                  <button type="button" onClick={resetProductUpdateEditor} className="group inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-[10px] font-black text-slate-500 ring-1 ring-slate-100 transition duration-300 hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700">
                    <X className="h-3.5 w-3.5 transition group-hover:rotate-90" /> انصراف از ویرایش
                  </button>
                ) : null}
              </div>
              <input value={updateTitle} onChange={(e) => setUpdateTitle(e.target.value)} placeholder="عنوان آپدیت" className="w-full rounded-xl border border-slate-100 bg-white px-3 py-2.5 text-[12px] font-black text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
              <ProductUpdateTypePicker value={updateType} onChange={setUpdateType} />
              <textarea value={updateBody} onChange={(e) => setUpdateBody(e.target.value)} rows={3} placeholder="متن آپدیت…" className="w-full resize-none rounded-xl border border-slate-100 bg-white px-3 py-2.5 text-[12px] font-bold leading-7 text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
              <button type="button" onClick={postProductUpdate} disabled={postingProductUpdate || !updateTitle.trim() || !updateType.trim() || !updateBody.trim()} className="group inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2.5 text-[12px] font-black text-white shadow-lg shadow-violet-100 transition duration-300 hover:-translate-y-0.5 hover:bg-violet-700 hover:shadow-xl disabled:translate-y-0 disabled:opacity-50">
                {postingProductUpdate ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 transition duration-300 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />} {postingProductUpdate ? "در حال ذخیره…" : editingUpdateIndex === null ? "ثبت آپدیت" : "ذخیره ویرایش آپدیت"}
              </button>
            </div>
            {updates.length ? (
              <div className="mt-3 space-y-2.5">
                {updates.map((u, index) => (
                  <article
                    key={u.id ?? `${u.title}-${index}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => editProductUpdate(index)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") editProductUpdate(index); }}
                    className={cn("group cursor-pointer rounded-2xl border bg-white p-3 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_42px_rgba(124,58,237,0.12)]", editingUpdateIndex === index ? "border-violet-300 ring-2 ring-violet-100" : "border-slate-100")}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-black ring-1 transition", getProductUpdateBadgeClass(u.type))}>{u.type}</span>
                          <span className="shrink-0 text-[10px] font-bold text-slate-400">{u.date}</span>
                        </div>
                        <p className="mt-2 text-[12px] font-black text-slate-900">{u.title}</p>
                        <p className="mt-1 whitespace-pre-wrap text-[11px] font-semibold leading-6 text-slate-500">{u.description}</p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button type="button" onClick={(e) => { e.stopPropagation(); editProductUpdate(index); }} className="grid h-8 w-8 place-items-center rounded-xl text-slate-300 transition duration-300 hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-600"><Pencil className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={(e) => { e.stopPropagation(); requestRemoveProductUpdate(u, index); }} className="grid h-8 w-8 place-items-center rounded-xl text-slate-300 transition duration-300 hover:-translate-y-0.5 hover:bg-rose-50 hover:text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </SectionShell>

          {badgeDeleteCandidate ? (
            <ConfirmDeleteModal
              title="حذف نشان محصول"
              message={`نشان «${badgeDeleteCandidate.badge.title}» از صفحه محصول حذف شود؟ این کار فقط بعد از تایید تو انجام می‌شود.`}
              confirmLabel="بله، حذف شود"
              onConfirm={confirmRemoveProductBadge}
              onCancel={() => setBadgeDeleteCandidate(null)}
            />
          ) : null}

          {updateDeleteCandidate ? (
            <ConfirmDeleteModal
              title="حذف آپدیت محصول"
              message={`آپدیت «${updateDeleteCandidate.update.title}» حذف شود؟ بعد از حذف، از صفحه محصول هم برداشته می‌شود.`}
              confirmLabel="بله، حذف آپدیت"
              onConfirm={confirmRemoveProductUpdate}
              onCancel={() => setUpdateDeleteCandidate(null)}
            />
          ) : null}

          <SectionShell title="اطلاعات محصول" icon={LayoutGrid}>
            <div className="space-y-2.5">
              {[
                { label: "دسته‌بندی", value: item.category || "—" },
                { label: "وضعیت", value: item.status },
                { label: "تاریخ ثبت", value: createdFa },
                { label: "نشانی صفحه", value: `/products/${item.slug}` },
              ].map((f) => (
                <div key={f.label} className="flex min-w-0 max-w-full items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white px-3.5 py-2.5">
                  <span className="shrink-0 text-xs font-bold text-slate-400">{f.label}</span>
                  <span className="min-w-0 max-w-full flex-1 truncate text-xs font-black text-slate-800" dir={f.label === "نشانی صفحه" ? "ltr" : "rtl"} title={f.value}>{f.value}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-2 text-right">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Gauge className="h-4 w-4" /></span>
                <h3 className="text-sm font-black text-slate-950">وضعیت و دسترسی</h3>
              </div>
              <DashboardEditSelect label="وضعیت توسعه" value={editValues.stage} onChange={(v) => setEditField("stage", v)} options={PRODUCT_EDIT_STAGES} placeholder="انتخاب وضعیت" />
              <DashboardEditSelect label="پلتفرم" value={editValues.platform} onChange={(v) => setEditField("platform", v)} options={PRODUCT_EDIT_PLATFORMS} placeholder="انتخاب پلتفرم" />
              <DashboardEditSelect label="زبان" value={editValues.language} onChange={(v) => setEditField("language", v)} options={PRODUCT_EDIT_LANGUAGES} placeholder="انتخاب زبان" />
              <DashboardEditSelect label="نوع دسترسی" value={editValues.accessModel} onChange={(v) => setEditField("accessModel", v)} options={PRODUCT_EDIT_ACCESS_MODELS} placeholder="انتخاب نوع دسترسی" />
              <DashboardEditInput label="لینک رسمی" value={editValues.website} onChange={(v) => setEditField("website", v)} dir="ltr" />
              <DashboardEditInput label="لینک مشاهده محصول" value={editValues.demoUrl} onChange={(v) => setEditField("demoUrl", v)} dir="ltr" />
                  <DashboardEditInput label="ایمیل تماس" value={editValues.email} onChange={(v) => setEditField("email", v)} dir="ltr" />
                  <DashboardEditInput label="تلفن تماس" value={editValues.phone} onChange={(v) => setEditField("phone", v)} dir="ltr" />
                  <DashboardEditSelect label="نوع شبکه اجتماعی" value={editValues.socialNetwork} onChange={(v) => setEditField("socialNetwork", v)} options={PRODUCT_EDIT_SOCIAL_NETWORKS} placeholder="انتخاب شبکه" />
                  <DashboardEditInput label="لینک یا آیدی شبکه اجتماعی" value={editValues.socialUrl || editValues.telegram} onChange={(v) => { setEditField("socialUrl", v); setEditField("telegram", v); }} dir="ltr" />
            </div>

            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-right">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-600"><Tag className="h-4 w-4" /></span>
                  <h3 className="text-sm font-black text-slate-950">برچسب‌ها</h3>
                </div>
                <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-black text-slate-500 ring-1 ring-slate-100">{editValues.tags.length.toLocaleString("fa-IR")} / ۸</span>
              </div>
              <div className="flex h-11 items-center gap-2 rounded-2xl bg-white px-3 ring-1 ring-slate-200 transition focus-within:ring-4 focus-within:ring-violet-100">
                <input
                  value={productTagDraft}
                  onChange={(e) => setProductTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addProductTag();
                    }
                  }}
                  placeholder="برچسب را بنویس و Enter بزن"
                  className="h-full min-w-0 flex-1 bg-transparent text-xs font-bold text-slate-700 outline-none placeholder:text-slate-400"
                />
                <button type="button" onClick={() => addProductTag()} disabled={!productTagDraft.trim() || editValues.tags.length >= 8} className="grid h-8 w-8 place-items-center rounded-xl bg-violet-700 text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-40"><Plus className="h-4 w-4" /></button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {editValues.tags.map((tag) => (
                  <span key={tag} className="group inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700 ring-1 ring-violet-100">
                    {tag}
                    <button type="button" onClick={() => removeProductTag(tag)} className="grid h-5 w-5 place-items-center rounded-full text-violet-300 transition group-hover:bg-white group-hover:text-rose-500"><X className="h-3.5 w-3.5" /></button>
                  </span>
                ))}
                {!editValues.tags.length ? <span className="rounded-full bg-slate-50 px-3 py-1.5 text-[11px] font-black text-slate-400 ring-1 ring-slate-100">برچسبی ثبت نشده</span> : null}
              </div>
              {productTagSuggestions.length ? (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  {productTagSuggestions.slice(0, 4).map((tag) => (
                    <button key={tag} type="button" onClick={() => addProductTag(tag)} disabled={editValues.tags.length >= 8} className="rounded-full bg-white px-3 py-1.5 text-[10px] font-black text-slate-500 ring-1 ring-slate-100 transition hover:bg-violet-50 hover:text-violet-700 disabled:opacity-40">+ {tag}</button>
                  ))}
                </div>
              ) : null}
            </div>
          </SectionShell>
        </div>
      </section>

    </div>
  );
}


/**
 * A refused product is read-only in the creator dashboard. The only product
 * mutation exposed to the owner is removal; the API independently enforces it.
 */
export default function ProductManageDetail(props: {
  item: ProductDashboardItem;
  onBack: () => void;
  onDelete: () => void;
  onMediaSaved?: (changes: Partial<ProductDashboardItem>) => void;
}) {
  if (props.item.rawStatus !== "rejected") {
    return <EditableProductManageDetail {...props} />;
  }

  const reason = props.item.rejectionReason?.trim() || props.item.needsEditNote?.trim();
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 px-2 py-5 text-right" dir="rtl">
      <button type="button" onClick={props.onBack}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-700 transition hover:bg-violet-50">
        <ArrowRight className="h-4 w-4" aria-hidden="true" /> بازگشت به محصولات من
      </button>
      <section className="overflow-hidden rounded-[1.75rem] border border-rose-100 bg-white shadow-[0_18px_55px_rgba(15,23,42,.06)]">
        <header className="border-b border-rose-100 bg-rose-50 px-5 py-6 sm:px-7">
          <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-black text-rose-700 ring-1 ring-rose-100">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" /> ردشده
          </span>
          <h1 className="text-xl font-black text-slate-950 sm:text-2xl">{props.item.name}</h1>
          <p className="mt-2 text-sm font-bold leading-7 text-slate-600">
            بررسی محصول پایان یافته است. امکان ویرایش، ارسال دوباره یا افزودن آپدیت به این محصول وجود ندارد.
          </p>
        </header>
        <div className="space-y-5 px-5 py-6 sm:px-7">
          <div className="rounded-2xl border border-rose-100 bg-rose-50/60 p-5">
            <h2 className="mb-3 text-sm font-black text-rose-800">دلیل رد محصول</h2>
            <p className="whitespace-pre-wrap text-sm font-bold leading-8 text-slate-700">
              {reason || "دلیل رد در اطلاعات ثبت‌شده برای این محصول موجود نیست."}
            </p>
          </div>
          <button type="button" onClick={props.onDelete}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-rose-700 px-4 text-sm font-black text-white transition hover:bg-rose-800">
            <Trash2 className="h-4 w-4" aria-hidden="true" /> حذف محصول
          </button>
        </div>
      </section>
    </div>
  );
}
