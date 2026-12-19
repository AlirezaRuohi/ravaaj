"use client";
import { FileDropPasteArea } from "@/components/media/FileDropPasteArea";

import { RuntimeImage } from "@/components/media/RuntimeImage";
import {
  canRetryManagedMediaUpload,
  cancelManagedMediaUpload,
  fetchOpenManagedUploads,
  resumeManagedMediaUpload,
  uploadManagedMedia,
  type ManagedUploadOptions,
  type OpenManagedUpload,
  type OpenManagedUploadState,
} from "@/lib/media/client-upload";
import { GalleryBatchUploadToast, type GalleryUploadBatch, type GalleryUploadItemStatus } from "@/components/creator/GalleryBatchUploadToast";
import Link from "next/link";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Box,
  ClipboardList,
  CalendarDays,
  Check,
  Clock3,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  ImagePlus,
  Info,
  Link2,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Send,
  ShieldCheck,
  Tag,
  Trophy,
  Upload,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  MEDIA_UPLOAD_RULES,
  UploadRulesDialog,
  mediaFileNameFromUrl,
  validateUploadFile,
  type UploadRule,
} from "@/components/media/UploadRulesDialog";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { PublisherIdentitySelector, PublisherReviewCard, type PublisherWorkspace } from "@/components/identity/PublisherIdentitySelector";
import { RelatedProductsEditor } from "@/components/creator/RelatedProductsEditor";
import {
  PRODUCT_FIELD_BASE_STYLE,
  PRODUCT_FIELD_DEFAULT_STYLE,
  PRODUCT_FIELD_ERROR_STYLE,
  PRODUCT_FIELD_INPUT_STYLE,
  PRODUCT_FIELD_SELECT_STYLE,
  PRODUCT_FIELD_TEXTAREA_STYLE,
} from "@/components/creator/product-form-field-styles";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { commitProductMutation, ProductMutationRequestError, type ProductMutationAttempt, type ProductMutationJournal } from "@/lib/products/mutation-client";
import { sendProductFormEvent, takeProductSubmissionEntry } from "@/lib/products/submission-funnel";
import {
  isSafeProductExternalUrl,
  normalizeProductViewingUrl,
  productSubmissionFieldErrors,
  validateProductSubmission,
  validateProductSubmissionStep,
  type ProductSubmissionValidationField,
  type ProductSubmissionValidationIssue,
} from "@/lib/products/submission-validation";
import {
  PRODUCT_MAX_TAGS,
  PRODUCT_PRIMARY_CATEGORIES,
  PRODUCT_PRIMARY_KIND_OPTIONS,
  isDigitalProductSubmissionKind,
  productSubmissionKindLabel,
  type ProductSubmissionCategoryTitle,
  type ProductSubmissionKind,
} from "@/lib/products/submission-policy";

type ProductMediaKind = "icon" | "cover" | "gallery" | "video" | "docs";
type ProductMediaBusy = Record<ProductMediaKind, boolean>;
const INITIAL_MEDIA_BUSY: ProductMediaBusy = {
  icon: false,
  cover: false,
  gallery: false,
  video: false,
  docs: false,
};

class OpenUploadLimitError extends Error {
  constructor(readonly openUploads?: OpenManagedUploadState) {
    super("سقف آپلود هم‌زمان پر شده");
  }
}

async function uploadToServer(
  file: File,
  kind: "image" | "video" | "document",
  usage?: string,
  options?: ManagedUploadOptions,
): Promise<{ url: string; name: string }> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("kind", kind);
  if (usage) fd.append("usage", usage);

  let res: Response;
  try {
    res = await uploadManagedMedia(fd, options);
  } catch {
    throw new Error("اتصال آپلود برقرار نشد. اتصال اینترنت را بررسی کن و دوباره تلاش کن.");
  }
  const data = (await res.json().catch(() => ({}))) as {
    url?: unknown;
    name?: unknown;
    code?: unknown;
    openUploads?: OpenManagedUploadState;
  };
  if (!res.ok) {
    if (data.code === "open_upload_limit") {
      throw new OpenUploadLimitError(data.openUploads);
    }
    const message = res.status === 401 || res.status === 403
      ? "برای آپلود، دوباره وارد حساب کاربری خود شو."
      : res.status === 413
        ? "حجم تصویر بیشتر از حد مجاز است."
        : res.status === 429
          ? "تعداد آپلودها زیاد است؛ کمی بعد دوباره تلاش کن."
          : res.status >= 500
            ? "سرویس آپلود تصویر در دسترس نیست. لطفاً کمی بعد دوباره تلاش کن."
            : "تصویر آپلود نشد. فرمت و حجم فایل را بررسی کن.";
    throw new Error(message);
  }
  if (typeof data.url !== "string" || !data.url.trim()) {
    throw new Error("فایل آپلود شد، اما نشانی تصویر دریافت نشد. دوباره تلاش کن.");
  }
  return { url: data.url, name: typeof data.name === "string" ? data.name : file.name };
}

export type ProductStage =
  | "ایده اولیه"
  | "در حال ساخت"
  | "نسخه آزمایشی"
  | "آماده عرضه"
  | "عرضه شده";

export type ProductCategory = "" | ProductSubmissionCategoryTitle;
export type ProductKind = "" | ProductSubmissionKind;

type PublishMode = "draft" | "review";

export type ProductFaqItem = {
  question: string;
  answer: string;
};

export type ProductBadgeItem = {
  title: string;
  type: string;
  description: string;
  link: string;
  imageUrl: string;
};

export interface ProductFormData {
  name: string;
  slug: string;
  kind: ProductKind;
  category: ProductCategory;
  stage: ProductStage;
  tagline: string;
  shortDescription: string;
  description: string;
  tags: string[];
  badges: ProductBadgeItem[];
  relatedProducts: string[];
  features: string[];
  suitableFor: string[];
  website: string;
  demoUrl: string;
  platform: string;
  language: string;
  accessModel: string;
  launchAt: string;
  iconImageName: string;
  iconImageUrl: string;
  coverImageName: string;
  coverImageUrl: string;
  galleryNames: string[];
  galleryUrls: string[];
  videoUrl: string;
  videoFileUrl: string;
  documents: { name: string; url: string }[];
  contactMethods: string[];
  email: string;
  telegram: string;
  socialNetwork: string;
  socialUrl: string;
  phone: string;
  purchaseUrl: string;
  price: string;
  priceNote: string;
  problem: string;
  solution: string;
  competitiveAdvantage: string;
  businessModel: string;
  targetMarkets: string;
  faq: ProductFaqItem[];
  relatedLinks: string;
  notes: string;
  allowVotes: boolean;
  allowDiscussions: boolean;
  allowSupport: boolean;
  scheduledAt: string;
  acceptedTerms: boolean;
}

export type ProductSubmitInitialData = Partial<ProductFormData>;

const INITIAL_FORM: ProductFormData = {
  name: "",
  slug: "",
  kind: "",
  category: "",
  stage: "ایده اولیه",
  tagline: "",
  shortDescription: "",
  description: "",
  tags: [],
  badges: [],
  relatedProducts: [],
  features: [],
  suitableFor: [],
  website: "",
  demoUrl: "",
  platform: "",
  language: "",
  accessModel: "",
  launchAt: "",
  iconImageName: "",
  iconImageUrl: "",
  coverImageName: "",
  coverImageUrl: "",
  galleryNames: [],
  galleryUrls: [],
  videoUrl: "",
  videoFileUrl: "",
  documents: [],
  contactMethods: [],
  email: "",
  telegram: "",
  socialNetwork: "",
  socialUrl: "",
  phone: "",
  purchaseUrl: "",
  price: "",
  priceNote: "",
  problem: "",
  solution: "",
  competitiveAdvantage: "",
  businessModel: "",
  targetMarkets: "",
  faq: [],
  relatedLinks: "",
  notes: "",
  allowVotes: true,
  allowDiscussions: true,
  allowSupport: false,
  scheduledAt: "",
  acceptedTerms: false,
};

const CATEGORIES: ProductCategory[] = [...PRODUCT_PRIMARY_CATEGORIES];
const KIND_OPTIONS = PRODUCT_PRIMARY_KIND_OPTIONS.map((item) => ({ value: item.value, label: item.label }));

const STAGES: ProductStage[] = [
  "ایده اولیه",
  "در حال ساخت",
  "نسخه آزمایشی",
  "آماده عرضه",
  "عرضه شده",
];

const ACCESS_MODELS = ["رایگان", "پرداخت یک‌باره", "اشتراک ماهانه", "فریمیوم", "دعوت‌نامه‌ای", "سفارشی"];
const SOCIAL_NETWORK_OPTIONS = ["تلگرام", "واتساپ", "اینستاگرام", "ایتا", "بله", "روبیکا"];
const PRODUCT_BADGE_TYPE_OPTIONS: Array<{ label: string; hint: string; icon: LucideIcon; active: string; inactive: string; iconClass: string }> = [
  { label: "مجوز", hint: "تأیید رسمی یا قانونی", icon: ShieldCheck, active: "border-emerald-300 bg-emerald-50 text-emerald-800 ring-emerald-100 shadow-emerald-100", inactive: "border-slate-100 bg-white text-slate-500 hover:border-emerald-200 hover:bg-emerald-50/70 hover:text-emerald-700", iconClass: "bg-emerald-100 text-emerald-700" },
  { label: "گواهی", hint: "گواهی فنی یا تخصصی", icon: ClipboardList, active: "border-sky-300 bg-sky-50 text-sky-800 ring-sky-100 shadow-sky-100", inactive: "border-slate-100 bg-white text-slate-500 hover:border-sky-200 hover:bg-sky-50/70 hover:text-sky-700", iconClass: "bg-sky-100 text-sky-700" },
  { label: "رتبه", hint: "رتبه یا جایگاه معتبر", icon: Trophy, active: "border-amber-300 bg-amber-50 text-amber-800 ring-amber-100 shadow-amber-100", inactive: "border-slate-100 bg-white text-slate-500 hover:border-amber-200 hover:bg-amber-50/70 hover:text-amber-700", iconClass: "bg-amber-100 text-amber-700" },
  { label: "افتخار", hint: "جایزه، انتخاب ویژه یا دستاورد", icon: Award, active: "border-violet-300 bg-violet-50 text-violet-800 ring-violet-100 shadow-violet-100", inactive: "border-slate-100 bg-white text-slate-500 hover:border-violet-200 hover:bg-violet-50/70 hover:text-violet-700", iconClass: "bg-violet-100 text-violet-700" },
];
const DEFAULT_BADGE_TYPE = PRODUCT_BADGE_TYPE_OPTIONS[0]?.label ?? "مجوز";
const LANGUAGE_OPTIONS = ["فارسی", "انگلیسی", "فارسی و انگلیسی", "چندزبانه", "وابسته به بازار هدف"];
const PLATFORM_OPTIONS_BY_KIND: Partial<Record<ProductSubmissionKind, string[]>> = {
  app: ["Android", "iOS", "Android و iOS", "وب‌اپلیکیشن", "PWA"],
  website: ["وب", "SaaS", "PWA", "API", "افزونه مرورگر"],
  digital: ["وب", "دسکتاپ", "موبایل", "افزونه مرورگر", "بات تلگرام", "API"],
  automation: ["وب", "دسکتاپ", "موبایل", "API"],
  agent: ["وب", "دسکتاپ", "موبایل", "API"],
  bot: ["تلگرام", "سروش پلاس", "دیسکورد", "وب", "API"],
};
const KIND_HAS_LANGUAGE: ProductSubmissionKind[] = ["app", "website", "digital", "automation", "agent", "bot"];
const KIND_HAS_ACCESS_MODEL: ProductSubmissionKind[] = ["app", "website", "digital", "automation", "agent", "bot", "service"];
const DEFAULT_SUGGESTED_TAGS = ["نوآوری", "کسب‌وکار", "کاربردی"];
const CATEGORY_TAG_SUGGESTIONS: Partial<Record<ProductSubmissionCategoryTitle, string[]>> = {
  "کسب‌وکار و بهره‌وری": ["بهره‌وری", "مدیریت تیم", "اتوماسیون"],
  "بهره‌وری و مدیریت کسب‌وکار": ["بهره‌وری", "مدیریت تیم", "اتوماسیون"],
  "برنامه‌نویسی و فناوری": ["برنامه‌نویسی", "زیرساخت", "امنیت"],
  "سلامت و سبک زندگی": ["سلامت", "ورزش", "سبک زندگی"],
  "بازی و سرگرمی": ["بازی", "سرگرمی", "تعاملی"],
  "ارتباطات و شبکه‌های اجتماعی": ["ارتباطات", "پیام‌رسان", "جامعه آنلاین"],
  "ابزارها و خدمات آنلاین": ["ابزار آنلاین", "خدمات دیجیتال", "کاربردی"],
  "بازاریابی و فروش": ["بازاریابی", "فروش", "رشد"],
  "برنامه‌نویسی و ساخت محصول": ["برنامه‌نویسی", "توسعه محصول", "ابزار توسعه"],
  "طراحی و تولید محتوا": ["طراحی", "تولید محتوا", "خلاقیت"],
  "مالی و حسابداری": ["مالی", "حسابداری", "پرداخت"],
  "آموزش و یادگیری": ["آموزش", "یادگیری", "مهارت"],
};
const KIND_TAG_SUGGESTIONS: Partial<Record<ProductSubmissionKind, string[]>> = {
  automation: ["اتوماسیون", "مدیریت فرآیند", "گردش کار"],
  agent: ["ایجنت", "دستیار هوشمند", "هوش مصنوعی"],
  bot: ["بات", "پیام‌رسان", "ربات هوشمند"],
  physical: ["محصول فیزیکی", "طراحی صنعتی", "روزمره"],
  hardware: ["سخت‌افزار", "IoT", "نمونه اولیه"],
  service: ["خدمات", "مشاوره", "پشتیبانی"],
};

const STEPS: { label: string; icon: LucideIcon }[] = [
  { label: "اطلاعات پایه", icon: Box },
  { label: "جزئیات", icon: ListChecks },
  { label: "رسانه", icon: ImageIcon },
  { label: "بازبینی و انتشار", icon: Send },
];

const PRODUCT_TAGLINE_MAX_LENGTH = 160;
const PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH = 220;
const PRODUCT_DESCRIPTION_MAX_LENGTH = 2600;

function classNames(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

type ProductDraftSummary = { slug: string; title: string; status: "draft"; createdAt: string; updatedAt: string };
type ProductDraftListStatus = "idle" | "loading" | "ready" | "error";

function formatProductDraftDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "زمان نامشخص";
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function normalizeText(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function buildDescription(form: ProductFormData) {
  return form.description.trim().slice(0, PRODUCT_DESCRIPTION_MAX_LENGTH);
}

function normalizeFaqItems(items: ProductFaqItem[]) {
  return items
    .map((item) => ({ question: normalizeText(item.question), answer: item.answer.trim() }))
    .filter((item) => item.question && item.answer);
}

function normalizeStringList(items: string[]) {
  return items.map(normalizeText).filter(Boolean);
}

function normalizeBadgeItems(items: ProductBadgeItem[]) {
  return items
    .map((item) => ({
      title: normalizeText(item.title),
      type: normalizeText(item.type),
      description: (item.description || "").trim(),
      link: (item.link || "").trim(),
      imageUrl: (item.imageUrl || "").trim(),
    }))
    .filter((item) => item.title)
    .map((item) => ({
      title: item.title,
      ...(item.type ? { type: item.type } : {}),
      ...(item.description ? { description: item.description } : {}),
      ...(item.link ? { link: item.link } : {}),
      ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
    }));
}

function getPlatformOptions(kind: ProductKind) {
  return kind ? PLATFORM_OPTIONS_BY_KIND[kind] ?? [] : [];
}
function hasPlatformField(kind: ProductKind) { return getPlatformOptions(kind).length > 0; }
function hasLanguageField(kind: ProductKind) { return Boolean(kind && KIND_HAS_LANGUAGE.includes(kind)); }
function hasAccessModelField(kind: ProductKind) { return Boolean(kind && KIND_HAS_ACCESS_MODEL.includes(kind)); }

function StepBar({
  step,
  isStepComplete,
  canNavigateTo,
  onStepClick,
}: {
  step: number;
  isStepComplete: (step: number) => boolean;
  canNavigateTo: (step: number) => boolean;
  onStepClick: (step: number) => void;
}) {
  const mobileViewportRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = mobileViewportRef.current;
    const previousStep = viewport?.querySelector<HTMLElement>(`[data-step-index="${Math.max(0, step - 1)}"]`);
    if (!viewport || !previousStep) return;
    const offset = previousStep.getBoundingClientRect().right - viewport.getBoundingClientRect().right;
    if (Math.abs(offset) > 1) viewport.scrollBy({ left: offset, behavior: "smooth" });
  }, [step]);
  return (
    <nav className="mx-auto w-full min-w-0 max-w-full" aria-label="مراحل ثبت محصول" dir="rtl">
      <div ref={mobileViewportRef} className="product-mobile-steps w-full min-w-0 snap-x snap-mandatory overflow-x-auto overscroll-x-contain sm:hidden" role="region" aria-label="مراحل ثبت محصول؛ برای دیدن همه مراحل به صورت افقی بکشید">
        <div className="relative w-max">
          <ol className="relative flex w-max items-start pb-2 pt-3" aria-label="همه مراحل قابل پیمایش در موبایل">
            {STEPS.map((item, index) => {
          const active = index === step;
          const done = isStepComplete(index) && !active;
          const accessible = canNavigateTo(index);
          const Icon = item.icon;
          const stateText = active ? "در حال تکمیل" : done ? "تکمیل شده" : accessible ? "آماده تکمیل" : "قفل شده";
          return (
            <li key={item.label} data-step-index={index} className="relative w-[120px] shrink-0 snap-start">
              {index < STEPS.length - 1 ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[calc(50%+31px)] top-[30px] z-0 w-[58px] border-t-2 border-dashed border-violet-200"
                />
              ) : null}
              <button
                type="button"
                disabled={!accessible}
                onClick={() => accessible && onStepClick(index)}
                aria-current={active ? "step" : undefined}
                aria-disabled={!accessible}
                aria-label={`${item.label}، مرحله ${index + 1} از ${STEPS.length}، ${stateText}`}
                className={classNames(
                  "group relative z-10 flex w-full min-w-0 flex-col items-center gap-1.5 rounded-2xl px-1 py-1 text-center transition duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600",
                  !accessible ? "cursor-not-allowed opacity-45" : active ? "opacity-100" : "cursor-pointer hover:-translate-y-0.5",
                )}
              >
                <span className={classNames(
                  "relative grid h-[52px] w-[52px] shrink-0 place-items-center overflow-hidden rounded-full border-2 transition duration-300",
                  active ? "border-violet-600 bg-violet-600 text-white shadow-[0_10px_26px_rgba(109,40,217,0.2)]" :
                  done ? "border-violet-200 bg-violet-50 text-violet-700" : "border-slate-200 bg-white text-slate-400",
                )}>
                  {done ? <Check className="h-5 w-5" strokeWidth={3} /> : <Icon className="h-5 w-5" strokeWidth={2.3} />}
                </span>
                <span className={classNames("max-w-full text-[11px] font-black leading-5 [overflow-wrap:anywhere]", active || done ? "text-violet-700" : "text-slate-500")}>{item.label}</span>
                <span className={classNames(
                  "max-w-full rounded-full px-2 py-0.5 text-[10px] font-bold leading-4",
                  active ? "bg-violet-100 text-violet-700" : done ? "bg-violet-50 text-violet-600" : "bg-slate-100 text-slate-400",
                )}>{stateText}</span>
              </button>
            </li>
          );
            })}
          </ol>
        </div>
      </div>
      <ol className="hidden gap-y-7 px-1 pt-4 sm:grid sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-0 lg:gap-y-0" aria-label="همه مراحل ثبت محصول">
        {STEPS.map((item, index) => {
          const active = index === step;
          const done = isStepComplete(index) && !active;
          const accessible = canNavigateTo(index);
          const clickable = accessible && !active;
          const Icon = item.icon;
          const stateText = active ? "در حال تکمیل" : done ? "تکمیل شده" : accessible ? "آماده تکمیل" : "قفل شده";
          const lineActive = active || done;

          return (
            <li key={item.label} className="relative min-w-0">
              {index < STEPS.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={classNames(
                    "pointer-events-none absolute top-[31px] z-0 hidden h-1 rounded-full transition-colors duration-300 lg:block",
                    "start-[calc(50%+42px)] w-[calc(100%-84px)]",
                    lineActive
                      ? "bg-gradient-to-l from-violet-500/45 to-violet-400/45"
                      : "bg-slate-200",
                  )}
                />
              ) : null}
              <button
                type="button"
                onClick={() => accessible && onStepClick(index)}
                disabled={!accessible}
                className={classNames(
                  "group relative z-10 flex w-full min-w-0 flex-col items-center gap-2.5 rounded-[1.4rem] border border-transparent bg-transparent px-2 py-1 text-center outline-none transition duration-300 ease-out focus-visible:border-violet-200 focus-visible:bg-white/80 focus-visible:ring-4 focus-visible:ring-violet-100",
                  clickable ? "cursor-pointer hover:opacity-100 hover:saturate-[1.06]" : "",
                  done ? "opacity-65 hover:opacity-100" : "",
                  !accessible ? "cursor-not-allowed opacity-40" : "",
                )}
                aria-current={active ? "step" : undefined}
                aria-disabled={!accessible}
              >
                <span
                  className={classNames(
                    "relative grid h-[62px] w-[62px] shrink-0 place-items-center overflow-hidden rounded-full border-2 bg-white shadow-[0_10px_24px_rgba(15,23,42,0.08)] transition duration-300 ease-out",
                    active
                      ? "animate-[productStepFloat_2.4s_ease-in-out_infinite] border-transparent bg-gradient-to-br from-violet-700 to-violet-500 text-white shadow-[0_20px_55px_rgba(109,40,217,0.22)]"
                      : done
                      ? "border-violet-200 text-violet-700 shadow-[0_10px_22px_rgba(109,40,217,0.07)] group-hover:-translate-y-1 group-hover:border-violet-300 group-hover:text-violet-700 group-hover:shadow-[0_16px_34px_rgba(109,40,217,0.14)]"
                      : accessible
                      ? "border-slate-200 text-slate-400 group-hover:-translate-y-1 group-hover:border-violet-300 group-hover:text-violet-700 group-hover:shadow-[0_16px_34px_rgba(109,40,217,0.14)]"
                      : "border-slate-200 text-slate-400 shadow-none",
                  )}
                >
                  {active ? (
                    <span className="pointer-events-none absolute inset-[-45%] animate-[productStepShine_2.8s_ease-in-out_infinite] bg-[linear-gradient(115deg,transparent_28%,rgba(255,255,255,0.34)_45%,transparent_63%)]" />
                  ) : null}
                  <span className="relative z-10">
                    {done ? <Check className="h-6 w-6" strokeWidth={3} /> : <Icon className="h-6 w-6" strokeWidth={active ? 2.8 : 2.35} />}
                  </span>
                </span>
                <span className="min-w-0 transition duration-300 ease-out group-hover:-translate-y-0.5">
                  <span
                    className={classNames(
                      "block truncate text-sm font-black transition-colors duration-300",
                      active ? "text-violet-700" : done ? "text-violet-700" : accessible ? "text-slate-500 group-hover:text-violet-700" : "text-slate-400",
                    )}
                  >
                    {item.label}
                  </span>
                  <span
                    className={classNames(
                      "mt-1 inline-flex min-h-6 items-center justify-center rounded-full px-3 py-0.5 text-[11px] font-black transition duration-300",
                      active
                        ? "animate-[productStepStatePulse_1.9s_ease-in-out_infinite] bg-violet-100 text-violet-700"
                        : done
                        ? "bg-violet-50 text-violet-500 group-hover:bg-violet-100 group-hover:text-violet-700"
                        : accessible
                        ? "bg-slate-100 text-slate-400 group-hover:bg-violet-50 group-hover:text-violet-600"
                        : "bg-slate-100 text-slate-300",
                    )}
                  >
                    {stateText}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <style>{`
        .product-mobile-steps { scrollbar-width: none; -ms-overflow-style: none; }
        .product-mobile-steps::-webkit-scrollbar { display: none; width: 0; height: 0; }
        @keyframes productStepFloat {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-5px) scale(1.035); }
        }
        @keyframes productStepShine {
          0%, 35% { transform: translateX(85%) rotate(10deg); }
          55%, 100% { transform: translateX(-85%) rotate(10deg); }
        }
        @keyframes productStepStatePulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(109, 40, 217, 0.12); }
          50% { box-shadow: 0 0 0 8px rgba(109, 40, 217, 0); }
        }
      `}</style>
    </nav>
  );
}

function FieldLabel({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="mb-2 block text-right text-xs font-black text-slate-900 sm:text-sm">
      {children}
      {required ? <span className="mr-1 text-rose-500">*</span> : null}
    </label>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  maxLength,
  type = "text",
  dir = "rtl",
  icon,
  fieldName,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  type?: string;
  dir?: "rtl" | "ltr";
  icon?: ReactNode;
  fieldName?: ProductSubmissionValidationField;
  error?: string;
}) {
  return (
    <div className="relative">
      {icon ? <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-violet-500">{icon}</span> : null}
      <input
        type={type}
        value={value}
        data-product-field={fieldName}
        aria-invalid={Boolean(error)}
        aria-describedby={error && fieldName ? `product-error-${fieldName}` : undefined}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        className={classNames(
          PRODUCT_FIELD_BASE_STYLE,
          error ? PRODUCT_FIELD_ERROR_STYLE : PRODUCT_FIELD_DEFAULT_STYLE,
          PRODUCT_FIELD_INPUT_STYLE,
          icon ? "pl-4 pr-11" : "px-4",
          dir === "rtl" ? "text-right" : "text-left",
        )}
        dir={dir}
      />
      {error && fieldName ? <p id={`product-error-${fieldName}`} className="mt-1.5 text-xs font-black text-rose-600">{error}</p> : null}
    </div>
  );
}

function TextArea({
  value,
  onChange,
  placeholder,
  rows = 4,
  maxLength,
  fieldName,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  fieldName?: ProductSubmissionValidationField;
  error?: string;
}) {
  return (
    <div className="relative">
      <textarea
        value={value}
        data-product-field={fieldName}
        aria-invalid={Boolean(error)}
        aria-describedby={error && fieldName ? `product-error-${fieldName}` : undefined}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        className={classNames(
          PRODUCT_FIELD_BASE_STYLE,
          error ? PRODUCT_FIELD_ERROR_STYLE : PRODUCT_FIELD_DEFAULT_STYLE,
          PRODUCT_FIELD_TEXTAREA_STYLE,
        )}
        dir="rtl"
      />
      {maxLength ? (
        <span className="absolute bottom-3 left-4 text-[11px] font-bold text-slate-400">
          {value.length}/{maxLength}
        </span>
      ) : null}
      {error && fieldName ? <p id={`product-error-${fieldName}`} className="mt-1.5 text-xs font-black text-rose-600">{error}</p> : null}
    </div>
  );
}

function SelectInput({
  value,
  onChange,
  options,
  placeholder,
  fieldName,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  options: Array<string | { value: string; label: string }>;
  placeholder: string;
  fieldName?: ProductSubmissionValidationField;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  return (
    <div ref={ref} className={classNames("relative", open ? "z-[120]" : "z-10")} dir="rtl">
      <button
        type="button"
        data-product-field={fieldName}
        aria-invalid={Boolean(error)}
        aria-describedby={error && fieldName ? `product-error-${fieldName}` : undefined}
        onClick={() => setOpen((current) => !current)}
        className={classNames(
          PRODUCT_FIELD_BASE_STYLE,
          PRODUCT_FIELD_SELECT_STYLE,
          error
            ? "border-rose-400 hover:border-rose-500 focus-visible:border-rose-500 focus-visible:ring-4 focus-visible:ring-rose-100"
            : open
              ? "border-violet-500 ring-4 ring-violet-100"
              : "border-violet-200 hover:border-violet-300 focus-visible:border-violet-500 focus-visible:ring-4 focus-visible:ring-violet-100",
          value ? "text-slate-900" : "text-slate-500",
        )}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="truncate">{(() => {
          const selectedOption = options.find((option) => typeof option === "string" ? option === value : option.value === value);
          return selectedOption ? (typeof selectedOption === "string" ? selectedOption : selectedOption.label) : placeholder;
        })()}</span>
        <ChevronDown className={classNames("h-4 w-4 shrink-0 text-slate-400 transition", open && "rotate-180 text-violet-600")} />
      </button>

      {error && fieldName ? <p id={`product-error-${fieldName}`} className="mt-1.5 text-xs font-black text-rose-600">{error}</p> : null}

      {open ? (
        <div className="absolute right-0 top-[calc(100%+8px)] z-[1000] w-full overflow-hidden rounded-2xl border border-violet-100 bg-white p-1.5 text-right shadow-[0_28px_70px_rgba(76,29,149,0.22)] ring-1 ring-violet-50">
          <div className="max-h-64 overflow-y-auto overscroll-contain py-1">
            <button
              type="button"
              onClick={() => { onChange(""); setOpen(false); }}
              className={classNames(
                "flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-black transition",
                !value ? "bg-violet-600 text-white" : "text-slate-500 hover:bg-violet-50 hover:text-violet-700",
              )}
              role="option"
              aria-selected={!value}
            >
              {placeholder}
            </button>
            {options.map((option) => {
              const optionValue = typeof option === "string" ? option : option.value;
              const optionLabel = typeof option === "string" ? option : option.label;
              const selected = optionValue === value;
              return (
                <button
                  key={optionValue}
                  type="button"
                  onClick={() => { onChange(optionValue); setOpen(false); }}
                  className={classNames(
                    "mt-1 flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-black transition",
                    selected ? "bg-violet-600 text-white" : "text-slate-700 hover:bg-violet-50 hover:text-violet-700",
                  )}
                  role="option"
                  aria-selected={selected}
                >
                  <span>{optionLabel}</span>
                  {selected ? <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/20"><Check className="h-3.5 w-3.5" /></span> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SectionCard({ title, description, icon, children }: { title: string; description?: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section
      className="relative min-w-0 rounded-[30px] border border-violet-200 bg-white shadow-[0_14px_44px_rgba(76,29,149,0.045)]"
      dir="rtl"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-t-[29px] bg-gradient-to-l from-violet-50/80 via-white to-violet-50/45 p-4 sm:px-6 sm:py-5">
        <div className="min-w-0 text-right">
          <h3 className="text-base font-black text-slate-950 sm:text-lg">{title}</h3>
          {description ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p> : null}
        </div>
        {icon ? <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-100/80 text-violet-700">{icon}</span> : null}
      </header>
      <div className="min-w-0 p-4 sm:p-6">{children}</div>
    </section>
  );
}

function Chip({ children, onRemove }: { children: ReactNode; onRemove?: () => void }) {
  if (!onRemove) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-600 ring-1 ring-slate-200">
        {children}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onRemove}
      className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-600 ring-1 ring-slate-200 transition hover:bg-rose-50 hover:text-rose-600 hover:line-through hover:decoration-2 hover:decoration-rose-500 hover:ring-rose-200"
      aria-label="حذف برچسب"
      title="برای حذف کلیک کنید"
    >
      {children}
    </button>
  );
}

function StageChoiceGroup({ value, onChange }: { value: ProductStage; onChange: (value: ProductStage) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5" dir="rtl">
      {STAGES.map((stage) => {
        const active = value === stage;
        return (
          <button
            key={stage}
            type="button"
            onClick={() => onChange(stage)}
            className={classNames(
              "flex min-h-16 items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-right transition hover:-translate-y-0.5",
              active
                ? "border-violet-300 bg-violet-50 text-violet-700 shadow-[0_14px_32px_rgba(124,58,237,0.12)] ring-2 ring-violet-100"
                : "border-violet-200 bg-white text-slate-700 hover:border-violet-300 hover:bg-violet-50/50",
            )}
          >
            <span className="text-sm font-black">{stage}</span>
            <span className={classNames("grid h-6 w-6 shrink-0 place-items-center rounded-full border", active ? "border-violet-600 bg-violet-600 text-white" : "border-violet-200 bg-white text-transparent")}>
              <Check className="h-3.5 w-3.5" />
            </span>
          </button>
        );
      })}
    </div>
  );
}

function getSuggestedTags(category: ProductCategory, kind: ProductKind, selected: string[]) {
  const suggestions = category ? CATEGORY_TAG_SUGGESTIONS[category] : kind ? KIND_TAG_SUGGESTIONS[kind] : undefined;
  return (suggestions ?? DEFAULT_SUGGESTED_TAGS)
    .filter((tag) => !selected.includes(tag))
    .slice(0, PRODUCT_MAX_TAGS);
}


function BadgeTypeButtonGroup({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const selectedValue = value.trim();
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" role="group" aria-label="نوع نشان">
      {PRODUCT_BADGE_TYPE_OPTIONS.map((option) => {
        const selected = selectedValue === option.label;
        const Icon = option.icon;
        return (
          <button
            key={option.label}
            type="button"
            onClick={() => onChange(option.label)}
            aria-pressed={selected}
            className={classNames(
              "group flex min-h-20 items-center gap-3 rounded-2xl border px-3 py-3 text-right shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100",
              selected ? "border-violet-400 bg-violet-50/80 text-violet-900 ring-1 ring-violet-200" : "border-violet-200 bg-white text-slate-700 hover:border-violet-300 hover:bg-violet-50/30",
            )}
          >
            <span className={classNames(
              "grid h-11 w-11 shrink-0 place-items-center rounded-xl",
              selected ? "bg-violet-100 text-violet-700" : "bg-slate-50 text-slate-400",
            )}>
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-black">{option.label}</span>
              <span className="mt-1 block text-[10px] font-semibold leading-5 text-slate-500">{option.hint}</span>
            </span>
            {selected ? <CheckCircle2 className="h-4 w-4 shrink-0 text-violet-600" /> : null}
          </button>
        );
      })}
    </div>
  );
}

function TagEditorCard({
  title,
  value,
  onChange,
  onAdd,
  placeholder,
  buttonLabel,
  items,
  onRemove,
  icon,
  tone = "violet",
}: {
  title: string;
  description?: string;
  value: string;
  onChange: (value: string) => void;
  onAdd: () => void;
  placeholder: string;
  buttonLabel: string;
  items: string[];
  onRemove: (item: string) => void;
  icon: ReactNode;
  tone?: "violet" | "blue" | "emerald";
}) {
  const toneClasses = {
    violet: {
      shell: "border-violet-200 bg-violet-50/20",
      icon: "bg-violet-50 text-violet-600 ring-violet-100",
      button: "bg-violet-700 text-white hover:bg-violet-800 disabled:bg-violet-300",
      chip: "border-violet-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600",
    },
    blue: {
      shell: "border-violet-200 bg-violet-50/20",
      icon: "bg-violet-50 text-violet-600 ring-violet-100",
      button: "bg-violet-700 text-white hover:bg-violet-800 disabled:bg-violet-300",
      chip: "border-violet-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600",
    },
    emerald: {
      shell: "border-violet-200 bg-violet-50/20",
      icon: "bg-violet-50 text-violet-600 ring-violet-100",
      button: "bg-violet-700 text-white hover:bg-violet-800 disabled:bg-violet-300",
      chip: "border-violet-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600",
    },
  }[tone];

  return (
    <div className={classNames("rounded-[1.45rem] border p-3", toneClasses.shell)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-right">
          <span className={classNames("grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-1", toneClasses.icon)}>{icon}</span>
          <p className="text-sm font-black text-slate-950">{title}</p>
        </div>
        {items.length ? <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-700 ring-1 ring-violet-100">{items.length.toLocaleString("fa-IR")}</span> : null}
      </div>

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <TextInput value={value} onChange={onChange} placeholder={placeholder} />
        <button
          type="button"
          onClick={onAdd}
          disabled={!normalizeText(value)}
          className={classNames("inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-xs font-black transition", toneClasses.button)}
        >
          <Plus className="h-4 w-4" />
          {buttonLabel}
        </button>
      </div>

      {items.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {items.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onRemove(item)}
              className={classNames("group inline-flex min-h-9 max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-black transition", toneClasses.chip)}
              title="برای حذف کلیک کنید"
            >
              <span className="min-w-0 truncate">{item}</span>
              <X className="h-3.5 w-3.5 shrink-0 opacity-40 transition group-hover:rotate-90 group-hover:opacity-100" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function WizardActions({
  step,
  missingFields,
  loading,
  onBack,
  onNext,
  onDraft,
  onSubmit,
  finalLabel = "ارسال برای بررسی",
  loadingLabel: pendingLabel,
  showDraft = true,
  draftLabel = "ذخیره پیش‌نویس",
}: {
  step: number;
  missingFields: string[];
  loading: boolean;
  onBack: () => void;
  onNext: () => void;
  onDraft: () => void;
  onSubmit: () => void;
  finalLabel?: string;
  loadingLabel: string;
  showDraft?: boolean;
  draftLabel?: string;
}) {
  const isFinal = step === STEPS.length - 1;

  return (
    <>
      {missingFields.length > 0 ? (
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-slate-800" dir="rtl">
          <p className="font-black">{isFinal ? "قبل از ارسال برای بررسی" : "برای رفتن به مرحله بعد"}</p>
          <ul className="mt-2 list-disc space-y-1 pr-5">
            {missingFields.map((message, index) => <li key={`${index}-${message}`}>{message}</li>)}
          </ul>
        </div>
      ) : null}
      <div className={classNames("mt-6 grid gap-3", showDraft ? "sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.45fr)]" : "sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.45fr)]")} dir="rtl">
        <button
          type="button"
          onClick={onBack}
          disabled={step === 0 || loading}
          className="ravaj-back-link ravaj-back-link--wide h-12 w-full justify-center disabled:cursor-not-allowed disabled:opacity-40 sm:h-14 sm:w-auto sm:justify-self-start"
        >
          <ArrowRight className="h-4 w-4" />
          بازگشت
        </button>
        {showDraft ? (
          <button
            type="button"
            onClick={onDraft}
            disabled={loading}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-5 text-sm font-black text-violet-700 transition hover:bg-violet-50 disabled:opacity-50 sm:h-14 sm:w-auto"
          >
            <Save className="h-5 w-5" />
            {draftLabel}
          </button>
        ) : null}
        <button
          type="button"
          onClick={isFinal ? onSubmit : onNext}
          disabled={loading}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 px-6 text-sm font-black text-white shadow-lg shadow-violet-200 transition hover:-translate-y-0.5 hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-45 sm:h-14 sm:w-auto"
        >
          {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : isFinal ? <Send className="h-5 w-5" /> : <ArrowLeft className="h-5 w-5" />}
          {loading ? pendingLabel : isFinal ? finalLabel : "ادامه"}
        </button>
      </div>
    </>
  );
}

function Step1({ form, setForm, errors }: { form: ProductFormData; setForm: Dispatch<SetStateAction<ProductFormData>>; errors: Partial<Record<ProductSubmissionValidationField, string>> }) {
  const [tagInput, setTagInput] = useState("");

  function addTag(value = tagInput) {
    const tag = normalizeText(value);
    if (!tag || form.tags.includes(tag) || form.tags.length >= PRODUCT_MAX_TAGS) return;
    setForm((current) => ({ ...current, tags: [...current.tags, tag] }));
    setTagInput("");
  }

  const suggestedTags = getSuggestedTags(form.category, form.kind, form.tags);

  return (
    <div className="space-y-5" dir="rtl">
      <SectionCard title="اطلاعات پایه" description="اطلاعاتی که کارت و صفحه محصول را معرفی می‌کند." icon={<Box className="h-5 w-5" />}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <FieldLabel required>نام محصول</FieldLabel>
            <TextInput
              value={form.name}
              onChange={(value) => setForm((current) => ({ ...current, name: value }))}
              placeholder="نام محصول خود را وارد کنید"
              maxLength={80}
              icon={<Tag className="h-4 w-4" />}
              fieldName="name"
              error={errors.name}
            />
          </div>
          <div>
            <FieldLabel required>دسته اصلی محصول</FieldLabel>
            <SelectInput
              value={form.kind}
              onChange={(value) => setForm((current) => ({
                ...current,
                kind: value as ProductKind,
                category: isDigitalProductSubmissionKind(value) ? current.category : "",
              }))}
              options={form.kind && !KIND_OPTIONS.some((option) => option.value === form.kind)
                ? [{ value: form.kind, label: productSubmissionKindLabel(form.kind) + " (دسته قبلی)" }, ...KIND_OPTIONS]
                : [...KIND_OPTIONS]}
              placeholder="انتخاب دسته اصلی محصول"
              fieldName="kind"
              error={errors.kind}
            />
          </div>
        </div>

        {isDigitalProductSubmissionKind(form.kind) ? (
          <div className="mt-4">
            <FieldLabel required>حوزه کاربرد محصول</FieldLabel>
            <SelectInput
              value={form.category}
              onChange={(value) => setForm((current) => ({ ...current, category: value as ProductCategory }))}
              options={form.category && !CATEGORIES.includes(form.category)
                ? [{ value: form.category, label: form.category + " (دسته‌بندی قبلی)" }, ...CATEGORIES]
                : CATEGORIES}
              placeholder="انتخاب حوزه کاربرد"
              fieldName="category"
              error={errors.category}
            />
          </div>
        ) : null}

        <div className="mt-4">
          <FieldLabel required>توضیح زیر عنوان</FieldLabel>
          <TextArea
            value={form.tagline}
            onChange={(value) => setForm((current) => ({ ...current, tagline: value, shortDescription: value }))}
            placeholder="متنی که زیر عنوان محصول نمایش داده می‌شود"
            rows={3}
            maxLength={PRODUCT_TAGLINE_MAX_LENGTH}
            fieldName="tagline"
            error={errors.tagline}
          />
        </div>

        <div className="mt-4">
          <FieldLabel required>معرفی محصول</FieldLabel>
          <TextArea
            value={form.description}
            onChange={(value) => setForm((current) => ({ ...current, description: value }))}
            placeholder="محصول را معرفی کنید؛ برای چه کسی ساخته شده و چه کمکی می‌کند؟"
            rows={5}
            maxLength={PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH * 6}
            fieldName="description"
            error={errors.description}
          />
        </div>

        <div className="mt-4">
          <FieldLabel>برچسب‌ها</FieldLabel>
          <div className="min-h-12 rounded-2xl border border-violet-200 bg-white p-3 transition hover:border-violet-300 focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-100 sm:min-h-14">
            <input
              value={tagInput}
              disabled={form.tags.length >= PRODUCT_MAX_TAGS}
              onChange={(event) => setTagInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addTag();
                }
              }}
              placeholder="برچسب را بنویسید و Enter بزنید"
              className="mb-3 w-full border-none bg-transparent text-sm font-bold text-slate-900 outline-none placeholder:text-slate-500"
              dir="rtl"
            />
            <div data-product-field="tags" tabIndex={-1} aria-invalid={Boolean(errors.tags)} className="flex flex-wrap gap-2">
              {form.tags.map((tag) => (
                <Chip key={tag} onRemove={() => setForm((current) => ({ ...current, tags: current.tags.filter((item) => item !== tag) }))}>
                  {tag}
                </Chip>
              ))}
              {suggestedTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => addTag(tag)}
                  className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-600 ring-1 ring-violet-100 transition hover:bg-violet-600 hover:text-white"
                >
                  + {tag}
                </button>
              ))}
            </div>
            <p className={classNames("mt-2 text-[11px] font-bold", form.tags.length > PRODUCT_MAX_TAGS || errors.tags ? "text-rose-600" : "text-slate-400")}>
              {errors.tags ?? (form.tags.length > PRODUCT_MAX_TAGS
                ? `این محصول قدیمی ${form.tags.length.toLocaleString("fa-IR")} برچسب دارد؛ برای ارسال دوباره حداکثر ${PRODUCT_MAX_TAGS.toLocaleString("fa-IR")} مورد را نگه دار.`
                : `${form.tags.length.toLocaleString("fa-IR")} از ${PRODUCT_MAX_TAGS.toLocaleString("fa-IR")} برچسب`)}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <FieldLabel required>وضعیت توسعه</FieldLabel>
          <div data-product-field="stage" tabIndex={-1} aria-invalid={Boolean(errors.stage)}>
            <StageChoiceGroup
              value={form.stage}
              onChange={(value) => setForm((current) => ({ ...current, stage: value }))}
            />
            {errors.stage ? <p className="mt-1.5 text-xs font-black text-rose-600">{errors.stage}</p> : null}
          </div>
        </div>
      </SectionCard>
    </div>
  );
}

function Step2({ form, setForm, errors }: { form: ProductFormData; setForm: Dispatch<SetStateAction<ProductFormData>>; errors: Partial<Record<ProductSubmissionValidationField, string>> }) {
  const [featureInput, setFeatureInput] = useState("");
  const [audienceInput, setAudienceInput] = useState("");
  const [badgeTitleInput, setBadgeTitleInput] = useState("");
  const [badgeTypeInput, setBadgeTypeInput] = useState(DEFAULT_BADGE_TYPE);
  const [badgeDescriptionInput, setBadgeDescriptionInput] = useState("");
  const [badgeLinkInput, setBadgeLinkInput] = useState("");
  const [badgeImageInput, setBadgeImageInput] = useState("");
  const [badgeImageName, setBadgeImageName] = useState("");
  const [badgeUploading, setBadgeUploading] = useState(false);
  const [editingBadgeIndex, setEditingBadgeIndex] = useState<number | null>(null);
  const [faqQuestionInput, setFaqQuestionInput] = useState("");
  const [faqAnswerInput, setFaqAnswerInput] = useState("");
  const [uploadRule, setUploadRule] = useState<{ rule: UploadRule; onContinue: () => void } | null>(null);
  const badgeUploadInputRef = useRef<HTMLInputElement>(null);
  const badgeEditorRef = useRef<HTMLDivElement>(null);
  const platformOptions = getPlatformOptions(form.kind);
  const showPlatform = hasPlatformField(form.kind);
  const showLanguage = hasLanguageField(form.kind);
  const showAccessModel = hasAccessModelField(form.kind);
  const activeBadgeImageUrl = badgeImageInput;
  const badgeSubmitDisabled = badgeUploading || !normalizeText(badgeTitleInput) || !activeBadgeImageUrl.trim() || !normalizeText(badgeTypeInput) || (form.badges.length >= 8 && editingBadgeIndex === null);

  useEffect(() => scheduleEffectTask(() => {
    setForm((current) => {
      const next = { ...current };
      if (!hasPlatformField(current.kind)) next.platform = "";
      if (!hasLanguageField(current.kind)) next.language = "";
      if (!hasAccessModelField(current.kind)) next.accessModel = "";
      return next.platform === current.platform && next.language === current.language && next.accessModel === current.accessModel ? current : next;
    });
  }), [form.kind, setForm]);

  function openUploadRule(rule: UploadRule, onContinue: () => void) {
    setUploadRule({
      rule,
      onContinue: () => {
        setUploadRule(null);
        window.setTimeout(onContinue, 0);
      },
    });
  }

  async function uploadBadgeImage(file?: File) {
    if (!file) return;
    const error = validateUploadFile(file, MEDIA_UPLOAD_RULES.badge);
    if (error) {
      showDashboardToast({ type: "error", title: "فایل مناسب نیست", description: error });
      return;
    }
    setBadgeUploading(true);
    try {
      const data = await uploadToServer(file, "image", "badge");
      setBadgeImageInput(data.url);
      setBadgeImageName(data.name || file.name);
    } catch (error) {
      showDashboardToast({ type: "error", title: "آپلود ناموفق بود", description: error instanceof Error ? error.message : "تصویر نشان آپلود نشد." });
    } finally {
      setBadgeUploading(false);
    }
  }

  function addFeature() {
    const feature = normalizeText(featureInput);
    if (!feature || form.features.includes(feature) || form.features.length >= 10) return;
    setForm((current) => ({ ...current, features: [...current.features, feature] }));
    setFeatureInput("");
  }

  function addAudience() {
    const audience = normalizeText(audienceInput);
    if (!audience || form.suitableFor.includes(audience) || form.suitableFor.length >= 8) return;
    setForm((current) => ({ ...current, suitableFor: [...current.suitableFor, audience] }));
    setAudienceInput("");
  }

  function resetBadgeEditor() {
    setEditingBadgeIndex(null);
    setBadgeTitleInput("");
    setBadgeTypeInput(DEFAULT_BADGE_TYPE);
    setBadgeDescriptionInput("");
    setBadgeLinkInput("");
    setBadgeImageInput("");
    setBadgeImageName("");
  }

  function editBadge(index: number) {
    const badge = form.badges[index];
    if (!badge) return;
    setEditingBadgeIndex(index);
    setBadgeTitleInput(badge.title || "");
    setBadgeTypeInput(badge.type || DEFAULT_BADGE_TYPE);
    setBadgeDescriptionInput(badge.description || "");
    setBadgeLinkInput(badge.link || "");
    setBadgeImageInput(badge.imageUrl || "");
    setBadgeImageName(badge.imageUrl ? mediaFileNameFromUrl(badge.imageUrl) : "");
    badgeEditorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function saveBadge() {
    const title = normalizeText(badgeTitleInput);
    const type = normalizeText(badgeTypeInput || DEFAULT_BADGE_TYPE);
    if (!title || !type || !activeBadgeImageUrl.trim()) {
      showDashboardToast({ type: "warning", title: "عنوان و تصویر نشان الزامی است", description: "ثبت نشان اختیاری است؛ اما برای افزودن هر نشان باید عنوان و تصویر آن را وارد کنی." });
      return;
    }
    const duplicate = form.badges.some((badge, index) => normalizeText(badge.title) === title && index !== editingBadgeIndex);
    if (duplicate) {
      showDashboardToast({ type: "warning", title: "این نشان قبلاً اضافه شده است" });
      return;
    }
    const link = badgeLinkInput.trim();
    if (link && !isSafeProductExternalUrl(link)) {
      showDashboardToast({ type: "error", title: "لینک نشان معتبر نیست", description: "لینک مرجع باید یک آدرس عمومی HTTPS بدون اطلاعات ورود باشد." });
      return;
    }
    const nextBadge: ProductBadgeItem = {
      title,
      type,
      description: badgeDescriptionInput.trim(),
      link,
      imageUrl: activeBadgeImageUrl,
    };
    setForm((current) => {
      if (editingBadgeIndex === null) return { ...current, badges: [...current.badges, nextBadge].slice(0, 8) };
      return { ...current, badges: current.badges.map((badge, index) => index === editingBadgeIndex ? nextBadge : badge) };
    });
    resetBadgeEditor();
  }

  function removeBadge(index: number) {
    setForm((current) => ({ ...current, badges: current.badges.filter((_, itemIndex) => itemIndex !== index) }));
    if (editingBadgeIndex === index) resetBadgeEditor();
    else if (editingBadgeIndex !== null && index < editingBadgeIndex) setEditingBadgeIndex(editingBadgeIndex - 1);
  }

  function addFaq() {
    const question = normalizeText(faqQuestionInput);
    const answer = faqAnswerInput.trim();
    if (!question || !answer || form.faq.length >= 8) return;
    setForm((current) => ({ ...current, faq: [...current.faq, { question, answer }] }));
    setFaqQuestionInput("");
    setFaqAnswerInput("");
  }

  return (
    <div className="space-y-5" dir="rtl">
      <UploadRulesDialog rule={uploadRule?.rule ?? null} onClose={() => setUploadRule(null)} onContinue={() => uploadRule?.onContinue()} onFiles={(files) => { void uploadBadgeImage(files[0]); }} />
      <input ref={badgeUploadInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={badgeUploading} onChange={(event) => { void uploadBadgeImage(event.target.files?.[0]); event.currentTarget.value = ""; }} />

      <SectionCard title="جزئیات محصول" icon={<ListChecks className="h-5 w-5" />}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <FieldLabel>مسئله‌ای که محصول حل می‌کند</FieldLabel>
            <TextArea
              value={form.problem}
              onChange={(value) => setForm((current) => ({ ...current, problem: value }))}
              placeholder="مشکل یا نیازی که محصول برای کاربران حل می‌کند را توضیح دهید"
              rows={4}
              maxLength={300}
            />
          </div>
          <div>
            <FieldLabel>راه‌حل / ارزش پیشنهادی</FieldLabel>
            <TextArea
              value={form.solution}
              onChange={(value) => setForm((current) => ({ ...current, solution: value }))}
              placeholder="محصول شما چطور این مسئله را حل می‌کند و چه ارزشی می‌سازد؟"
              rows={4}
              maxLength={300}
            />
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div className="text-right">
              <p className="text-sm font-black text-slate-950">مزیت رقابتی</p>
            </div>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100"><Trophy className="h-4 w-4" /></span>
          </div>
          <TextInput
            value={form.competitiveAdvantage}
            onChange={(value) => setForm((current) => ({ ...current, competitiveAdvantage: value }))}
            placeholder="مثلاً: راه‌اندازی سریع‌تر، تجربه ساده‌تر، پشتیبانی تخصصی‌تر"
          />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <TagEditorCard
            title="مناسب برای"
            value={audienceInput}
            onChange={setAudienceInput}
            onAdd={addAudience}
            placeholder="مثلاً: مدیران فروش، فریلنسرها، دانشجوها"
            buttonLabel="افزودن مورد"
            items={form.suitableFor}
            onRemove={(item) => setForm((current) => ({ ...current, suitableFor: current.suitableFor.filter((audience) => audience !== item) }))}
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="emerald"
          />
          <TagEditorCard
            title="ویژگی‌های کلیدی"
            value={featureInput}
            onChange={setFeatureInput}
            onAdd={addFeature}
            placeholder="مثلاً: گزارش‌گیری خودکار، پرداخت آنلاین، اتصال به تلگرام"
            buttonLabel="افزودن ویژگی"
            items={form.features}
            onRemove={(item) => setForm((current) => ({ ...current, features: current.features.filter((feature) => feature !== item) }))}
            icon={<ListChecks className="h-5 w-5" />}
            tone="violet"
          />
        </div>
      </SectionCard>

      <SectionCard title="پلتفرم و دسترسی" icon={<Link2 className="h-5 w-5" />}>
        <div className="grid gap-4 lg:grid-cols-2">
          {showPlatform ? (
            <div className="relative z-30">
              <FieldLabel>پلتفرم</FieldLabel>
              <SelectInput
                value={form.platform}
                onChange={(value) => setForm((current) => ({ ...current, platform: value }))}
                options={platformOptions}
                placeholder="انتخاب پلتفرم"
              />
            </div>
          ) : null}
          {showLanguage ? (
            <div className="relative z-20">
              <FieldLabel>زبان</FieldLabel>
              <SelectInput
                value={form.language}
                onChange={(value) => setForm((current) => ({ ...current, language: value }))}
                options={LANGUAGE_OPTIONS}
                placeholder="انتخاب زبان"
              />
            </div>
          ) : null}
          {showAccessModel ? (
            <div className="relative z-10">
              <FieldLabel>نوع دسترسی</FieldLabel>
              <SelectInput
                value={form.accessModel}
                onChange={(value) => setForm((current) => ({ ...current, accessModel: value }))}
                options={ACCESS_MODELS}
                placeholder="انتخاب نوع دسترسی"
              />
            </div>
          ) : null}
          <div className={classNames(!showPlatform && !showLanguage && !showAccessModel ? "lg:col-span-2" : "")}>
            <FieldLabel>لینک رسمی</FieldLabel>
            <TextInput
              value={form.website}
              onChange={(value) => setForm((current) => ({ ...current, website: value }))}
              placeholder="https://yourwebsite.com"
              dir="ltr"
              icon={<Link2 className="h-4 w-4" />}
              fieldName="website"
              error={errors.website}
            />
          </div>
          <div>
            <FieldLabel required>لینک مشاهده محصول</FieldLabel>
            <TextInput
              value={form.demoUrl}
              onChange={(value) => setForm((current) => ({ ...current, demoUrl: value }))}
              placeholder="test.com"
              dir="ltr"
              icon={<ExternalLink className="h-4 w-4" />}
              fieldName="demoUrl"
              error={errors.demoUrl}
            />
          </div>
          <div>
            <FieldLabel>ایمیل تماس</FieldLabel>
            <TextInput value={form.email} onChange={(value) => setForm((current) => ({ ...current, email: value }))} placeholder="hello@example.com" dir="ltr" fieldName="email" error={errors.email} />
          </div>
          <div>
            <FieldLabel>تلفن تماس</FieldLabel>
            <TextInput value={form.phone} onChange={(value) => setForm((current) => ({ ...current, phone: value }))} placeholder="09xxxxxxxxx" dir="ltr" fieldName="phone" error={errors.phone} />
          </div>
          <div className="relative z-10">
            <FieldLabel>نوع شبکه اجتماعی</FieldLabel>
            <SelectInput value={form.socialNetwork} onChange={(value) => setForm((current) => ({ ...current, socialNetwork: value }))} options={SOCIAL_NETWORK_OPTIONS} placeholder="انتخاب شبکه اجتماعی" />
          </div>
          <div>
            <FieldLabel>لینک یا آیدی شبکه اجتماعی</FieldLabel>
            <TextInput value={form.socialUrl} onChange={(value) => setForm((current) => ({ ...current, socialUrl: value, telegram: value }))} placeholder="لینک یا آیدی" dir="ltr" fieldName="socialUrl" error={errors.socialUrl} />
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="نشان‌ها و مجوزها"
        description="برای افزایش اعتماد، مجوزها، گواهی‌ها، رتبه‌ها و افتخارات محصول را اضافه کنید."
        icon={<ShieldCheck className="h-5 w-5" />}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h4 className="text-sm font-black text-slate-900">نوع نشان را انتخاب کنید</h4>
          <span className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-2 text-[11px] font-black text-violet-700 ring-1 ring-violet-100">
            <Award className="h-4 w-4" />
            {form.badges.length.toLocaleString("fa-IR")} / ۸ نشان
          </span>
        </div>
        <BadgeTypeButtonGroup value={badgeTypeInput} onChange={setBadgeTypeInput} />

        <div className={classNames("mt-5 grid items-start gap-4", form.badges.length > 0 && "xl:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]")}>
          <div ref={badgeEditorRef} className="min-w-0 scroll-mt-28 rounded-[24px] border border-violet-200 bg-white p-4 shadow-[0_10px_32px_rgba(76,29,149,0.045)] sm:p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
                {editingBadgeIndex === null ? <Plus className="h-5 w-5" /> : <Pencil className="h-4 w-4" />}
              </span>
              <h4 className="text-sm font-black text-slate-950 sm:text-base">
                {editingBadgeIndex === null ? "افزودن نشان جدید" : "ویرایش نشان"}
              </h4>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <FieldLabel>عنوان نشان</FieldLabel>
                <TextInput
                  value={badgeTitleInput}
                  onChange={setBadgeTitleInput}
                  placeholder="مثلاً: مجوز فعالیت یا گواهی کیفیت"
                  maxLength={120}
                />
              </div>
              <div className="min-w-0">
                <FieldLabel>لینک مرجع (اختیاری)</FieldLabel>
                <TextInput
                  value={badgeLinkInput}
                  onChange={setBadgeLinkInput}
                  placeholder="آدرس صفحه مرجع یا استعلام"
                  dir="ltr"
                  icon={<Link2 className="h-4 w-4" />}
                  fieldName="badges"
                  error={errors.badges}
                />
              </div>
            </div>

            <div className="mt-4">
              <FieldLabel>توضیح کوتاه</FieldLabel>
              <TextArea
                value={badgeDescriptionInput}
                onChange={setBadgeDescriptionInput}
                rows={2}
                maxLength={240}
                placeholder="توضیحی کوتاه درباره این نشان…"
              />
            </div>

            <div className="mt-4">
              <FieldLabel>تصویر نشان</FieldLabel>
              <FileDropPasteArea
                ariaLabel="آپلود تصویر نشان محصول"
                disabled={badgeUploading}
                onFiles={(files) => { void uploadBadgeImage(files[0]); }}
                className="rounded-2xl border border-dashed border-violet-200 bg-violet-50/40 p-3 transition-colors hover:border-violet-300 hover:bg-violet-50 sm:p-4"
              >
                <button
                  type="button"
                  disabled={badgeUploading}
                  onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.badge, () => badgeUploadInputRef.current?.click())}
                  className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border border-violet-100 bg-white/80 px-4 py-5 text-center text-violet-700 transition hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-wait disabled:opacity-60"
                >
                  {badgeUploading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
                  <span className="text-xs font-black sm:text-sm">
                    {badgeUploading ? "در حال آپلود تصویر…" : activeBadgeImageUrl ? "تغییر تصویر نشان" : "آپلود تصویر"}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    انتخاب فایل یا کشیدن و رها کردن تصویر
                  </span>
                </button>
              </FileDropPasteArea>
              <p className="mt-2 text-[11px] font-semibold text-slate-400">فرمت‌های PNG، JPG و WEBP تا ۲ مگابایت</p>

              {activeBadgeImageUrl ? (
                <div className="mt-3 flex items-center gap-3 rounded-2xl border border-violet-100 bg-violet-50/30 p-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-white ring-1 ring-violet-100">
                    <RuntimeImage src={activeBadgeImageUrl} alt={badgeTitleInput || "تصویر نشان"} className="h-full w-full object-contain" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-600">
                    {badgeImageName || mediaFileNameFromUrl(activeBadgeImageUrl)}
                  </span>
                  <button
                    type="button"
                    onClick={() => { setBadgeImageInput(""); setBadgeImageName(""); }}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    aria-label="حذف تصویر نشان"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={saveBadge}
                disabled={badgeSubmitDisabled}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-xs font-black text-white shadow-sm transition hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {editingBadgeIndex === null ? <Plus className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                {editingBadgeIndex === null ? "افزودن نشان" : "ذخیره ویرایش نشان"}
                <span aria-hidden="true" className="mr-0.5 text-rose-200">*</span>
              </button>
              <button
                type="button"
                onClick={resetBadgeEditor}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:border-violet-300 hover:text-violet-700"
              >
                {editingBadgeIndex === null ? "پاک‌سازی" : "انصراف"}
              </button>
            </div>
            <p className="mt-2 text-[11px] font-semibold leading-5 text-slate-500">ثبت نشان اختیاری است؛ برای افزودن نشان، عنوان و تصویر آن را تکمیل کن.</p>
          </div>

          {form.badges.length > 0 ? (
            <aside className="min-w-0 rounded-[24px] border border-violet-200 bg-violet-50/20 p-4 shadow-[0_10px_32px_rgba(76,29,149,0.045)] sm:p-5" aria-label="نشان‌های ثبت‌شده">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h4 className="text-sm font-black text-slate-950 sm:text-base">نشان‌های ثبت‌شده</h4>
                <span className="rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700">
                  {form.badges.length.toLocaleString("fa-IR")} نشان
                </span>
              </div>
              <div className="space-y-3">
                {form.badges.map((badge, index) => (
                  <article
                    key={badge.title + "-" + index}
                    className={classNames(
                      "rounded-2xl border bg-white p-3 shadow-sm transition-colors",
                      editingBadgeIndex === index ? "border-violet-400 ring-2 ring-violet-100" : "border-violet-200 hover:border-violet-300",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-violet-50 text-violet-600 ring-1 ring-violet-100">
                        {badge.imageUrl ? <RuntimeImage src={badge.imageUrl} alt={badge.title} className="h-full w-full object-contain" /> : <Award className="h-6 w-6" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-black text-slate-900">{badge.title}</p>
                        {badge.description ? <p className="mt-1 line-clamp-2 text-[11px] font-semibold leading-5 text-slate-500">{badge.description}</p> : null}
                        {badge.type ? <span className="mt-2 inline-flex rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-700">{badge.type}</span> : null}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-violet-100 pt-3">
                      <button
                        type="button"
                        onClick={() => editBadge(index)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-violet-50 px-3 text-[11px] font-black text-violet-700 transition hover:bg-violet-100"
                        aria-label={"ویرایش نشان " + badge.title}
                      >
                        <Pencil className="h-3.5 w-3.5" /> ویرایش
                      </button>
                      <button
                        type="button"
                        onClick={() => removeBadge(index)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[11px] font-bold text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                        aria-label={"حذف نشان " + badge.title}
                      >
                        <X className="h-3.5 w-3.5" /> حذف
                      </button>
                      {badge.link ? (
                        <a href={badge.link} target="_blank" rel="noopener noreferrer" className="mr-auto inline-flex min-h-9 items-center gap-1 text-[11px] font-black text-violet-700 hover:underline">
                          <ExternalLink className="h-3.5 w-3.5" /> مشاهده مرجع
                        </a>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            </aside>
          ) : null}
        </div>
      </SectionCard>

      <RelatedProductsEditor
        value={form.relatedProducts}
        onChange={(relatedProducts) => setForm((current) => ({ ...current, relatedProducts }))}
        currentProductName={form.name}
      />

      <SectionCard title="پرسش‌های متداول" icon={<FileText className="h-5 w-5" />}>
        <div className="space-y-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[12px] font-black text-slate-900">افزودن پرسش و پاسخ</p>
            </div>
            <span className="rounded-full bg-violet-50 px-3 py-2 text-[11px] font-black text-violet-700 ring-1 ring-violet-100">{form.faq.length.toLocaleString("fa-IR")} / ۸ پرسش</span>
          </div>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div>
              <FieldLabel>پرسش</FieldLabel>
              <TextInput value={faqQuestionInput} onChange={setFaqQuestionInput} placeholder="مثلاً: آیا نسخه رایگان هم دارد؟" />
            </div>
            <div>
              <FieldLabel>پاسخ</FieldLabel>
              <TextArea value={faqAnswerInput} onChange={setFaqAnswerInput} placeholder="پاسخ کوتاه و شفاف را وارد کنید" rows={3} maxLength={350} />
            </div>
          </div>
          <button
            type="button"
            onClick={addFaq}
            disabled={!normalizeText(faqQuestionInput) || !faqAnswerInput.trim() || form.faq.length >= 8}
            className="mt-3 inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            افزودن پرسش
          </button>

          {form.faq.length ? (
            <div className="mt-4 grid gap-3">
              {form.faq.map((item, index) => (
                <div key={`${item.question}-${index}`} className="group overflow-hidden rounded-2xl border border-violet-200 bg-violet-50/20 transition duration-300 hover:border-violet-300 hover:bg-white">
                  <div className="flex items-start gap-3 p-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-600 text-xs font-black text-white shadow-lg shadow-violet-100">{(index + 1).toLocaleString("fa-IR")}</span>
                    <div className="min-w-0 flex-1 text-right">
                      <p className="text-sm font-black leading-7 text-slate-900">{item.question}</p>
                      <p className="mt-1 whitespace-pre-line text-xs font-bold leading-6 text-slate-500">{item.answer}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setForm((current) => ({ ...current, faq: current.faq.filter((_, itemIndex) => itemIndex !== index) }))}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-50 text-slate-300 transition hover:bg-rose-50 hover:text-rose-600"
                      aria-label="حذف پرسش متداول"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </SectionCard>

      <SectionCard title="نکات تکمیلی" icon={<FileText className="h-5 w-5" />}>
        <div className="space-y-3">
          <details className="group rounded-2xl border border-violet-200 bg-violet-50/20 p-4 transition hover:border-violet-300 open:bg-white open:ring-2 open:ring-violet-100">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-black text-slate-900">
              یادداشت‌های اضافی
              <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" />
            </summary>
            <div className="mt-3">
              <TextArea value={form.notes} onChange={(value) => setForm((current) => ({ ...current, notes: value }))} placeholder="هر نکته‌ای که لازم است تیم بررسی بداند را اینجا بنویسید." rows={3} />
            </div>
          </details>
        </div>
      </SectionCard>
    </div>
  );
}

function UploadDropZone({
  title,
  description,
  busy,
  disabled = busy,
  onClick,
  onDrop,
  compact = false,
}: {
  title: string;
  description: string;
  busy: boolean;
  disabled?: boolean;
  onClick: () => void;
  onDrop: (files: File[]) => void;
  compact?: boolean;
}) {
  return (
    <FileDropPasteArea ariaLabel={title} disabled={disabled} onFiles={onDrop} className="rounded-3xl">
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={classNames(
        "group flex w-full flex-col items-center justify-center rounded-3xl border border-dashed border-violet-300 bg-violet-50/30 text-center transition hover:border-violet-500 hover:bg-violet-50 disabled:opacity-60",
        compact ? "min-h-32 p-5" : "min-h-44 p-7",
      )}
    >
      <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm ring-1 ring-violet-100">
        {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
      </span>
      <span className="text-sm font-black text-violet-700">{busy ? "در حال آپلود..." : title}</span>
      <span className="mt-2 max-w-md text-xs font-bold leading-6 text-slate-500">{description}</span>
    </button>
    </FileDropPasteArea>
  );
}

function Step3({ form, setForm, busy, setBusy, errors }: { form: ProductFormData; setForm: Dispatch<SetStateAction<ProductFormData>>; busy: ProductMediaBusy; setBusy: Dispatch<SetStateAction<ProductMediaBusy>>; errors: Partial<Record<ProductSubmissionValidationField, string>> }) {
  const iconInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const docsInputRef = useRef<HTMLInputElement>(null);
  const [uploadRule, setUploadRule] = useState<{ rule: UploadRule; onContinue: () => void } | null>(null);
  const [galleryBatch, setGalleryBatch] = useState<GalleryUploadBatch | null>(null);
  const [openUploads, setOpenUploads] = useState<OpenManagedUploadState | null>(null);
  const [managingUpload, setManagingUpload] = useState(false);
  const gallerySequenceRef = useRef(0);
  const activeUploadsRef = useRef(new Set<ProductMediaKind>());

  const completedGalleryBatchId = galleryBatch && !galleryBatch.active ? galleryBatch.id : null;
  useEffect(() => {
    if (completedGalleryBatchId === null) return;
    const timer = window.setTimeout(() => {
      setGalleryBatch((current) => current?.id === completedGalleryBatchId ? null : current);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [completedGalleryBatchId]);

  function beginUpload(kind: ProductMediaKind) {
    // Synchronous per-field lock prevents duplicate requests before React re-renders.
    if (activeUploadsRef.current.has(kind)) return false;
    activeUploadsRef.current.add(kind);
    setBusy((current) => ({ ...current, [kind]: true }));
    return true;
  }

  function endUpload(kind: ProductMediaKind) {
    activeUploadsRef.current.delete(kind);
    // Only clear the completed upload; never reset the other active fields.
    setBusy((current) => ({ ...current, [kind]: false }));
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

  async function showOpenUploads(error: unknown) {
    if (!(error instanceof OpenUploadLimitError)) return false;
    const open = error.openUploads ?? await fetchOpenManagedUploads().catch(() => null);
    setOpenUploads({ atCapacity: true, uploads: open?.uploads ?? [] });
    return true;
  }

  async function manageUpload(upload: OpenManagedUpload, action: "resume" | "cancel") {
    if (managingUpload) return;
    const field = action === "resume" && upload.temporaryOwner && Object.hasOwn(INITIAL_MEDIA_BUSY, upload.usage)
      ? upload.usage as ProductMediaKind
      : null;
    if (field && !beginUpload(field)) return;
    setManagingUpload(true);
    try {
      const response = await (action === "resume"
        ? resumeManagedMediaUpload(upload)
        : cancelManagedMediaUpload(upload.sessionId));
      const data = (await response.json().catch(() => ({}))) as {
        message?: unknown;
        url?: unknown;
        name?: unknown;
      };
      if (!response.ok) {
        throw new Error(typeof data.message === "string" ? data.message : "تغییر وضعیت آپلود انجام نشد.");
      }
      if (action === "resume" && response.status === 202) {
        showDashboardToast({
          type: "info",
          title: "پردازش آپلود هنوز ادامه دارد",
          description: typeof data.message === "string" ? data.message : "می‌توانی بعداً دوباره وضعیت فایل را بررسی کنی.",
        });
        return;
      }
      if (field) {
        if (typeof data.url !== "string") {
          throw new Error("نشانی فایل تکمیل‌شده دریافت نشد.");
        }
        const url = data.url;
        const name = typeof data.name === "string" ? data.name : upload.fileName;
        setForm((current) => {
          switch (field) {
            case "icon":
              return { ...current, iconImageUrl: url, iconImageName: name };
            case "cover":
              return { ...current, coverImageUrl: url, coverImageName: name };
            case "gallery":
              if (current.galleryUrls.includes(url) || current.galleryUrls.length >= 10) return current;
              return {
                ...current,
                galleryUrls: [...current.galleryUrls, url],
                galleryNames: [...current.galleryNames, name],
              };
            case "video":
              return { ...current, videoFileUrl: url };
            default:
              return current;
          }
        });
      }
      setOpenUploads((current) => current && {
        ...current,
        atCapacity: false,
        uploads: current.uploads.filter((item) => item.sessionId !== upload.sessionId),
      });
      const refreshed = await fetchOpenManagedUploads().catch(() => null);
      if (refreshed) setOpenUploads(refreshed);
    } catch (error) {
      showDashboardToast({
        type: "error",
        title: "تغییر وضعیت آپلود ناموفق بود",
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      if (field) endUpload(field);
      setManagingUpload(false);
    }
  }

  async function uploadIcon(file?: File) {
    if (!file) return;
    const error = validateUploadFile(file, MEDIA_UPLOAD_RULES.icon);
    if (error) {
      showDashboardToast({ type: "error", title: "فایل مناسب نیست", description: error });
      return;
    }
    if (!beginUpload("icon")) return;
    try {
      const data = await uploadToServer(file, "image", "icon");
      setForm((current) => ({ ...current, iconImageUrl: data.url, iconImageName: data.name || file.name }));
    } catch (error) {
      if (!await showOpenUploads(error)) {
        showDashboardToast({ type: "error", title: "آپلود ناموفق بود", description: error instanceof Error ? error.message : "آیکون محصول آپلود نشد." });
      }
    } finally {
      endUpload("icon");
    }
  }

  async function uploadCover(file?: File) {
    if (!file) return;
    const error = validateUploadFile(file, MEDIA_UPLOAD_RULES.cover);
    if (error) {
      showDashboardToast({ type: "error", title: "فایل مناسب نیست", description: error });
      return;
    }
    if (!beginUpload("cover")) return;
    try {
      const data = await uploadToServer(file, "image", "cover");
      setForm((current) => ({ ...current, coverImageUrl: data.url, coverImageName: data.name || file.name }));
    } catch (error) {
      if (!await showOpenUploads(error)) {
        showDashboardToast({ type: "error", title: "آپلود ناموفق بود", description: error instanceof Error ? error.message : "تصویر کاور آپلود نشد." });
      }
    } finally {
      endUpload("cover");
    }
  }

  async function uploadGallery(files: File[]) {
    if (busy.gallery) return;
    const room = Math.max(0, 10 - form.galleryUrls.length);
    const selected = files.slice(0, room);
    if (!selected.length) return;
    if (!beginUpload("gallery")) return;

    const batchId = ++gallerySequenceRef.current;
    const total = selected.length;
    setGalleryBatch({
      id: batchId,
      items: selected.map((file) => ({ name: file.name, status: "waiting" })),
      percentage: 0,
      active: true,
    });

    function updateItem(index: number, status: GalleryUploadItemStatus, progress = 0) {
      setGalleryBatch((current) => {
        if (!current || current.id !== batchId) return current;
        return {
          ...current,
          items: current.items.map((item, itemIndex) => itemIndex === index ? { ...item, status } : item),
          // The single progress bar represents the entire serial queue.
          // Keep upload transfer under 100% until the server confirms the file.
          percentage: Math.min(100, ((index + (status === "uploading" ? Math.min(progress, 95) / 100 : 1)) / total) * 100),
        };
      });
    }

    try {
      // One active request at a time, with all file statuses visible in one toast.
      // Successfully uploaded images survive failures of later files.
      for (const [index, file] of selected.entries()) {
        updateItem(index, "uploading", 0);
        const validationError = validateUploadFile(file, MEDIA_UPLOAD_RULES.gallery);
        if (validationError) {
          updateItem(index, "failed");
          continue;
        }
        try {
          const data = await uploadToServer(file, "image", "gallery", {
            suppressGlobalProgress: true,
            onProgress: (progress) => updateItem(index, "uploading", progress.percentage),
          });
          setForm((current) => ({
            ...current,
            galleryUrls: [...current.galleryUrls, data.url].slice(0, 10),
            galleryNames: [...current.galleryNames, data.name || file.name].slice(0, 10),
          }));
          updateItem(index, "success");
        } catch (error) {
          await showOpenUploads(error);
          updateItem(index, "failed");
        }
      }
    } finally {
      setGalleryBatch((current) => current?.id === batchId
        ? { ...current, percentage: 100, active: false }
        : current);
      endUpload("gallery");
    }
  }

  async function uploadVideo(file?: File) {
    if (!file) return;
    const error = validateUploadFile(file, MEDIA_UPLOAD_RULES.video);
    if (error) {
      showDashboardToast({ type: "error", title: "فایل مناسب نیست", description: error });
      return;
    }
    if (!beginUpload("video")) return;
    try {
      const data = await uploadToServer(file, "video", "video");
      setForm((current) => ({ ...current, videoFileUrl: data.url }));
    } catch (error) {
      if (!await showOpenUploads(error)) {
        showDashboardToast({ type: "error", title: "آپلود ناموفق بود", description: error instanceof Error ? error.message : "ویدیو آپلود نشد." });
      }
    } finally {
      endUpload("video");
    }
  }

  async function uploadDocs(files: File[]) {
    if (!files.length) return;
    const error = files.map((file) => validateUploadFile(file, MEDIA_UPLOAD_RULES.document)).find(Boolean);
    if (error) {
      showDashboardToast({ type: "error", title: "فایل مناسب نیست", description: error });
      return;
    }
    if (!beginUpload("docs")) return;
    try {
      const uploaded = await Promise.all(files.map((file) => uploadToServer(file, "document", "document")));
      setForm((current) => ({
        ...current,
        documents: [...current.documents, ...uploaded.map((item, index) => ({ name: item.name || files[index]?.name || mediaFileNameFromUrl(item.url), url: item.url }))],
      }));
    } catch (error) {
      if (!await showOpenUploads(error)) {
        showDashboardToast({ type: "error", title: "آپلود ناموفق بود", description: error instanceof Error ? error.message : "فایل‌ها آپلود نشد." });
      }
    } finally {
      endUpload("docs");
    }
  }

  return (
    <div className="space-y-5" dir="rtl">
      {openUploads && (
        <section className="rounded-[1.6rem] border border-violet-100 bg-violet-50/20 p-4 sm:p-5" aria-labelledby="product-open-uploads">
          <div className="flex items-start justify-between gap-3">
            <h4 id="product-open-uploads" className="text-sm font-black text-slate-950" role="status">
              {openUploads.atCapacity ? "سقف آپلود هم‌زمان پر شده" : "می‌توانی دوباره فایل انتخاب کنی"}
            </h4>
            <button type="button" aria-label="بستن فهرست آپلودهای باز" disabled={managingUpload} onClick={() => setOpenUploads(null)}
              className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-slate-500 hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50">
              <X className="h-4 w-4" />
            </button>
          </div>
          {openUploads.atCapacity && !openUploads.uploads.length && (
            <p className="mt-2 text-xs leading-6 text-slate-600">پس از پایان آپلودهای فعال دوباره تلاش کن.</p>
          )}
          {openUploads.uploads.length > 0 && (
            <ul className="mt-2 divide-y divide-violet-100">
              {openUploads.uploads.map((upload) => {
                const canResume = upload.canResume || canRetryManagedMediaUpload(upload.sessionId);
                return (
                  <li key={upload.sessionId} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <bdi className="min-w-0 flex-1 break-all text-xs font-bold text-slate-700">{upload.fileName}</bdi>
                    {canResume && (
                      <button type="button" disabled={managingUpload} onClick={() => void manageUpload(upload, "resume")}
                        className="min-h-9 cursor-pointer rounded-xl bg-violet-100 px-3 text-xs font-black text-violet-700 hover:bg-violet-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50">
                        ادامه
                      </button>
                    )}
                    <button type="button" disabled={managingUpload} onClick={() => void manageUpload(upload, "cancel")}
                      className="min-h-9 cursor-pointer rounded-xl border border-violet-100 bg-white px-3 text-xs font-black text-slate-700 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50">
                      لغو
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      <GalleryBatchUploadToast
        batch={galleryBatch}
        onDismiss={() => setGalleryBatch(null)}
      />
      <UploadRulesDialog
        rule={uploadRule?.rule ?? null}
        onClose={() => setUploadRule(null)}
        onContinue={() => uploadRule?.onContinue()}
        onFiles={(files) => {
          if (uploadRule?.rule.key === "icon") void uploadIcon(files[0]);
          else if (uploadRule?.rule.key === "cover") void uploadCover(files[0]);
          else if (uploadRule?.rule.key === "gallery") void uploadGallery(files);
          else if (uploadRule?.rule.key === "video") void uploadVideo(files[0]);
        }}
      />
      <input ref={iconInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => { void uploadIcon(event.target.files?.[0]); event.currentTarget.value = ""; }} />
      <input ref={coverInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => { void uploadCover(event.target.files?.[0]); event.currentTarget.value = ""; }} />
      <input ref={galleryInputRef} type="file" multiple accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => { void uploadGallery(Array.from(event.target.files ?? [])); event.currentTarget.value = ""; }} />
      <input ref={videoInputRef} type="file" accept="video/mp4,video/webm" className="hidden" onChange={(event) => { void uploadVideo(event.target.files?.[0]); event.currentTarget.value = ""; }} />
      <input ref={docsInputRef} type="file" multiple className="hidden" disabled aria-disabled="true" onChange={(event) => { void uploadDocs(Array.from(event.target.files ?? [])); event.currentTarget.value = ""; }} />

      <SectionCard title="تصاویر محصول" description="آیکون و تصویر کاور محصول را بارگذاری کنید." icon={<ImageIcon className="h-5 w-5" />}>
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <div className="min-w-0 rounded-[1.6rem] border border-violet-100 bg-violet-50/20 p-4 sm:p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0 text-right">
                <h4 className="text-sm font-black text-slate-950 sm:text-base">آیکون محصول</h4>
                <p className="mt-1 text-[11px] font-bold leading-6 text-slate-500">
                  لوگو یا آیکون مربعی محصول در کارت‌ها نمایش داده می‌شود.
                </p>
              </div>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-600">
                <Box className="h-5 w-5" />
              </span>
            </div>
            {form.iconImageUrl ? (
              <div className="min-w-0 overflow-hidden rounded-[1.5rem] border border-violet-200 bg-white">
                <div className="relative grid h-56 place-items-center overflow-hidden bg-violet-50/40 sm:h-64">
                  <RuntimeImage src={form.iconImageUrl} alt={form.iconImageName || form.name || "آیکون محصول"} className="h-full w-full object-contain" />
                  {busy.icon ? (
                    <span className="absolute inset-0 grid place-items-center bg-white/70 text-violet-600" aria-label="در حال تغییر آیکون">
                      <Loader2 className="h-7 w-7 animate-spin" />
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setForm((current) => ({ ...current, iconImageUrl: "", iconImageName: "" }))}
                      aria-label="حذف آیکون محصول"
                      className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-rose-500 shadow-sm ring-1 ring-slate-200 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy.icon}
                  onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.icon, () => iconInputRef.current?.click())}
                  className="flex min-h-12 w-full items-center justify-center gap-2 border-t border-violet-200 bg-violet-100/80 px-4 py-3 text-sm font-black text-violet-700 transition hover:bg-violet-200/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Pencil className="h-4 w-4" />
                  تغییر تصویر
                </button>
              </div>
            ) : (
              <UploadDropZone
                title="آپلود آیکون"
                description="JPG، PNG، WEBP — حداکثر ۲MB — پیشنهاد: ۵۱۲×۵۱۲"
                busy={busy.icon}
                disabled={busy.icon}
                onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.icon, () => iconInputRef.current?.click())}
                onDrop={(files) => void uploadIcon(files[0])}
              />
            )}
          </div>

          <div
            data-product-field="coverImageUrl"
            tabIndex={-1}
            aria-invalid={Boolean(errors.coverImageUrl)}
            aria-describedby={errors.coverImageUrl ? "product-error-coverImageUrl" : undefined}
            className="min-w-0 scroll-mt-24 rounded-[1.6rem] border border-violet-100 bg-violet-50/20 p-4 sm:p-5"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0 text-right">
                <h4 className="text-sm font-black text-slate-950 sm:text-base">کاور محصول <span className="text-rose-500">(الزامی)</span></h4>
                <p className="mt-1 text-[11px] font-bold leading-6 text-slate-500">
                  تصویر اصلی محصول در صفحه معرفی نمایش داده می‌شود.
                </p>
              </div>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-600">
                <ImageIcon className="h-5 w-5" />
              </span>
            </div>
            {errors.coverImageUrl ? (
              <p id="product-error-coverImageUrl" role="alert" className="mb-3 text-xs font-black leading-6 text-rose-600">{errors.coverImageUrl}</p>
            ) : null}
            {form.coverImageUrl ? (
              <div className="min-w-0 overflow-hidden rounded-[1.5rem] border border-violet-200 bg-white">
                <div className="relative grid h-56 place-items-center overflow-hidden bg-violet-50/40 sm:h-64">
                  <RuntimeImage src={form.coverImageUrl} alt={form.coverImageName || form.name || "تصویر کاور"} className="h-full w-full object-contain" />
                  {busy.cover ? (
                    <span className="absolute inset-0 grid place-items-center bg-white/70 text-violet-600" aria-label="در حال تغییر کاور">
                      <Loader2 className="h-7 w-7 animate-spin" />
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setForm((current) => ({ ...current, coverImageUrl: "", coverImageName: "" }))}
                      aria-label="حذف تصویر کاور"
                      className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-rose-500 shadow-sm ring-1 ring-slate-200 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy.cover}
                  onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.cover, () => coverInputRef.current?.click())}
                  className="flex min-h-12 w-full items-center justify-center gap-2 border-t border-violet-200 bg-violet-100/80 px-4 py-3 text-sm font-black text-violet-700 transition hover:bg-violet-200/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Pencil className="h-4 w-4" />
                  تغییر تصویر
                </button>
              </div>
            ) : (
              <UploadDropZone
                title="آپلود تصویر کاور"
                description="JPG، PNG، WEBP — حداکثر ۵MB — پیشنهاد: ۱۲۸۰×۷۲۰"
                busy={busy.cover}
                disabled={busy.cover}
                onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.cover, () => coverInputRef.current?.click())}
                onDrop={(files) => void uploadCover(files[0])}
              />
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard title="گالری تصاویر (الزامی)" description="حداقل یک تصویر جدا از کاور برای معرفی محصول بارگذاری کن." icon={<ImageIcon className="h-5 w-5" />}>
        {errors.galleryUrls ? <p id="product-error-galleryUrls" role="alert" className="mb-3 text-xs font-black text-rose-600">{errors.galleryUrls}</p> : null}
        <div data-product-field="galleryUrls" tabIndex={-1} aria-invalid={Boolean(errors.galleryUrls)} aria-describedby={errors.galleryUrls ? "product-error-galleryUrls" : undefined} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {form.galleryUrls.map((url, index) => (
            <div key={`${url}-${index}`} className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              <RuntimeImage src={url} alt={form.galleryNames[index] || `تصویر ${index + 1}`} className="aspect-square h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => setForm((current) => ({ ...current, galleryUrls: current.galleryUrls.filter((_, itemIndex) => itemIndex !== index), galleryNames: current.galleryNames.filter((_, itemIndex) => itemIndex !== index) }))}
                className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-white/90 text-slate-500 shadow transition hover:bg-rose-50 hover:text-rose-500"
                aria-label="حذف تصویر"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {form.galleryUrls.length < 10 ? (
            <FileDropPasteArea ariaLabel="گالری محصول" multiple disabled={busy.gallery} onFiles={(files) => { void uploadGallery(files); }} className="min-w-0 rounded-2xl">
            <button
              type="button"
              disabled={busy.gallery}
              onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.gallery, () => galleryInputRef.current?.click())}
              className="flex aspect-square h-full w-full min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-violet-300 bg-violet-50/30 px-2 py-3 text-center text-xs font-black leading-5 text-violet-700 transition hover:border-violet-500 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              {busy.gallery ? <Loader2 className="h-7 w-7 animate-spin" /> : <Upload className="h-7 w-7" />}
              <span className="whitespace-nowrap">افزودن تصویر</span>
            </button>
            </FileDropPasteArea>
          ) : null}
        </div>
        <p className="mt-3 text-xs font-bold text-slate-400">حداکثر ۱۰ تصویر — هر تصویر حداکثر ۵MB</p>
      </SectionCard>

      <SectionCard title="ویدیو معرفی (اختیاری)" description="یک ویدیوی کوتاه یا لینک معتبر کمک می‌کند کاربران سریع‌تر محصول را بفهمند." icon={<Video className="h-5 w-5" />}>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-3">
            <FieldLabel>لینک ویدیو</FieldLabel>
            <TextInput
              value={form.videoUrl}
              onChange={(value) => setForm((current) => ({ ...current, videoUrl: value }))}
              placeholder="https://www.aparat.com/v/xyz"
              dir="ltr"
              icon={<Link2 className="h-4 w-4" />}
              fieldName="videoUrl"
              error={errors.videoUrl}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <UploadDropZone
                title={form.videoFileUrl ? "تغییر فایل ویدیو" : "آپلود فایل ویدیو"}
                description="MP4 یا WEBM — حداکثر ۵۰MB"
                busy={busy.video}
                compact
                onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.video, () => videoInputRef.current?.click())}
                onDrop={(files) => void uploadVideo(files[0])}
              />
              <div className="rounded-3xl border border-violet-200 bg-violet-50/20 p-4 text-right">
                <h4 className="text-sm font-black text-slate-900">پیشنهاد برای ویدیو</h4>
                <ul className="mt-3 space-y-2 text-xs font-bold leading-6 text-slate-500">
                  <li>• کمتر از ۹۰ ثانیه باشد.</li>
                  <li>• مسئله، راه‌حل و خروجی محصول را نشان دهد.</li>
                  <li>• بدون واترمارک سنگین و متن‌های ریز باشد.</li>
                </ul>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.video, () => videoInputRef.current?.click())}
            className="group relative overflow-hidden rounded-3xl border border-violet-200 bg-slate-950 text-white shadow-sm"
          >
            {form.videoFileUrl ? (
              <video src={form.videoFileUrl} className="aspect-video h-full w-full object-cover" controls />
            ) : (
              <div className="grid aspect-video min-h-44 place-items-center bg-[radial-gradient(circle_at_top_right,rgba(124,58,237,0.45),transparent_35%),linear-gradient(135deg,#0f172a,#3b0764)]">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-white/15 text-white ring-1 ring-white/30 transition group-hover:scale-105 group-hover:bg-white/20">
                  <Video className="h-7 w-7" />
                </span>
                <span className="absolute bottom-4 right-4 rounded-full bg-white/12 px-3 py-1 text-[11px] font-black backdrop-blur">پیش‌نمایش ویدیو</span>
              </div>
            )}
          </button>
        </div>
      </SectionCard>

      <SectionCard title="فایل‌های ضمیمه / کاتالوگ / بروشور" description="آپلود PDF تا زمان اتصال اسکن ضدبدافزار و CDR غیرفعال است." icon={<FileText className="h-5 w-5" />}>
        <UploadDropZone
          title="آپلود PDF موقتاً غیرفعال است"
          description="برای جلوگیری از JavaScript، Attachment و فایل‌های Polyglot، PDF بدون اسکن وارد سامانه نمی‌شود."
          busy={false}
          onClick={() => showDashboardToast({ type: "info", title: "آپلود PDF غیرفعال است", description: "پس از اتصال اسکن ضدبدافزار/CDR دوباره فعال می‌شود." })}
          onDrop={() => showDashboardToast({ type: "info", title: "آپلود PDF غیرفعال است", description: "پس از اتصال اسکن ضدبدافزار/CDR دوباره فعال می‌شود." })}
          compact
        />
        {form.documents.length ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {form.documents.map((document, index) => (
              <div key={`${document.url}-${index}`} className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-white px-3 py-2">
                <a href={document.url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-xs font-black text-slate-700 hover:text-violet-700">
                  {document.name}
                </a>
                <button type="button" onClick={() => setForm((current) => ({ ...current, documents: current.documents.filter((_, itemIndex) => itemIndex !== index) }))} className="text-slate-400 hover:text-rose-500" aria-label="حذف فایل">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="فرمت‌های مجاز" icon={<Info className="h-5 w-5" />}>
          <div className="grid grid-cols-2 gap-3 text-center text-xs font-black text-slate-600 sm:grid-cols-5">
            {["JPG", "PNG", "WEBP", "MP4"].map((format) => (
              <span key={format} className="rounded-2xl bg-slate-50 px-3 py-3 ring-1 ring-slate-100">{format}</span>
            ))}
          </div>
        </SectionCard>
        <SectionCard title="نکات کیفیت تصویر" icon={<ImageIcon className="h-5 w-5" />}>
          <ul className="space-y-2 text-xs font-bold leading-6 text-slate-500">
            <li>• از تصاویر روشن، واضح و بدون واترمارک استفاده کنید.</li>
            <li>• ابعاد پیشنهادی کاور حداقل ۱۲۸۰×۷۲۰ پیکسل است.</li>
            <li>• محصول را از زاویه‌های مختلف نمایش دهید.</li>
          </ul>
        </SectionCard>
      </div>
    </div>
  );
}

function normalizeDigits(value: string) {
  const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
  const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const persianIndex = persianDigits.indexOf(digit);
    if (persianIndex >= 0) return String(persianIndex);
    const arabicIndex = arabicDigits.indexOf(digit);
    return arabicIndex >= 0 ? String(arabicIndex) : digit;
  });
}

function clampHour(value: string) {
  const digits = normalizeDigits(value).replace(/\D/g, "").slice(0, 2);
  if (!digits) return "09";
  const hour = Math.max(0, Math.min(23, Number(digits)));
  return String(hour).padStart(2, "0");
}

function clampMinute(value: string) {
  const digits = normalizeDigits(value).replace(/\D/g, "").slice(0, 2);
  if (!digits) return "00";
  const minute = Math.max(0, Math.min(59, Number(digits)));
  return String(minute).padStart(2, "0");
}

function splitTimeDigits(value: string) {
  const normalized = normalizeDigits(value).replace(/[^0-9:]/g, "");
  if (normalized.includes(":")) {
    const [rawHour = "", rawMinute = ""] = normalized.split(":");
    return { rawHour, rawMinute };
  }

  const digits = normalized.replace(/\D/g, "").slice(0, 4);
  if (digits.length === 3 && Number(digits.slice(0, 2)) > 23) {
    return { rawHour: digits.slice(0, 1), rawMinute: digits.slice(1, 3) };
  }

  return { rawHour: digits.slice(0, 2), rawMinute: digits.slice(2, 4) };
}

function parseTimeText(value: string) {
  const { rawHour, rawMinute } = splitTimeDigits(value);

  return {
    hour: clampHour(rawHour),
    minute: clampMinute(rawMinute),
  };
}

function normalizeTimeText(value: string, completed = false) {
  const digits = normalizeDigits(value).replace(/\D/g, "").slice(0, 4);
  if (!digits) return completed ? "09:00" : "";

  if (digits.length <= 2) {
    if (completed) return `${clampHour(digits)}:00`;
    if (Number(digits) > 23) return `${digits.slice(0, 1)}:${digits.slice(1, 2)}`;
    return digits;
  }

  const hasSingleDigitHour = digits.length === 3 && Number(digits.slice(0, 2)) > 23;
  const rawHour = hasSingleDigitHour ? digits.slice(0, 1) : digits.slice(0, 2);
  const rawMinute = hasSingleDigitHour ? digits.slice(1, 3) : digits.slice(2, 4);
  const hour = clampHour(rawHour);
  const minuteNumber = Math.max(0, Math.min(59, Number(rawMinute || "0")));
  const minute = completed || rawMinute.length === 2 ? String(minuteNumber).padStart(2, "0") : rawMinute;

  return `${hasSingleDigitHour || completed ? hour : rawHour}:${minute}`;
}

function sanitizeTimeText(value: string) {
  return normalizeTimeText(value);
}

function formatTimeText(value: string) {
  return normalizeTimeText(value, true);
}

function localIsoFromDateAndTime(date: DateObject | null, hour: string, minute: string) {
  if (!date) return "";
  const jsDate = date.toDate();
  jsDate.setHours(Number(clampHour(hour)), Number(clampMinute(minute)), 0, 0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${jsDate.getFullYear()}-${pad(jsDate.getMonth() + 1)}-${pad(jsDate.getDate())}T${pad(jsDate.getHours())}:${pad(jsDate.getMinutes())}`;
}

function PersianSchedulePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const parsedValue = value && !Number.isNaN(new Date(value).getTime()) ? new Date(value) : null;
  const [date, setDate] = useState<DateObject | null>(() => parsedValue ? new DateObject({ date: parsedValue, calendar: persian, locale: persian_fa }) : null);
  const [timeText, setTimeText] = useState(() => parsedValue ? `${String(parsedValue.getHours()).padStart(2, "0")}:${String(parsedValue.getMinutes()).padStart(2, "0")}` : "09:00");

  useEffect(() => {
    if (!date) {
      if (value) onChange("");
      return;
    }
    const { hour, minute } = parseTimeText(timeText);
    const next = localIsoFromDateAndTime(date, hour, minute);
    if (next !== value) onChange(next);
  }, [date, onChange, timeText, value]);

  return (
    <div className="grid gap-3" dir="rtl">
      <label className="block rounded-2xl border border-violet-200 bg-violet-50/20 p-3 transition focus-within:border-violet-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-violet-100/70">
        <span className="mb-2 block text-xs font-black text-slate-700">تاریخ انتشار</span>
        <div className="relative">
          <CalendarDays className="pointer-events-none absolute right-4 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-violet-500" />
          <DatePicker
            value={date}
            onChange={(next) => setDate(Array.isArray(next) ? next[0] ?? null : next)}
            calendar={persian}
            locale={persian_fa}
            calendarPosition="bottom-right"
            format="YYYY/MM/DD"
            placeholder="انتخاب تاریخ"
            editable={false}
            portal
            inputClass={[PRODUCT_FIELD_BASE_STYLE, PRODUCT_FIELD_DEFAULT_STYLE, PRODUCT_FIELD_INPUT_STYLE, "cursor-pointer select-none pl-4 pr-12 text-right font-black caret-transparent"].join(" ")}
            containerClassName="w-full"
          />
        </div>
      </label>

      <label className="block rounded-2xl border border-violet-200 bg-violet-50/20 p-3 transition focus-within:border-violet-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-violet-100/70" dir="rtl">
        <span className="mb-2 block text-xs font-black text-slate-700">ساعت انتشار</span>
        <div className="relative">
          <Clock3 className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-violet-500" />
          <input
            value={timeText}
            onChange={(event) => setTimeText(sanitizeTimeText(event.target.value))}
            onBlur={() => setTimeText((current) => formatTimeText(current))}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={5}
            placeholder="09:30"
            className={classNames(
              PRODUCT_FIELD_BASE_STYLE,
              PRODUCT_FIELD_DEFAULT_STYLE,
              PRODUCT_FIELD_INPUT_STYLE,
              "pl-4 pr-12 text-center font-mono font-black tabular-nums",
            )}
            dir="ltr"
            aria-label="ساعت انتشار"
          />
        </div>
      </label>
    </div>
  );
}

function formatLaunchDateLabel(value: string) {
  if (!value) return "تاریخی انتخاب نشده";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "تاریخی انتخاب نشده";
  const date = new DateObject({ date: parsed, calendar: persian, locale: persian_fa });
  const pad = (item: number) => String(item).padStart(2, "0");
  return `${date.format("YYYY/MM/DD")} · ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

function LaunchDateModal({
  initialValue,
  onClose,
  onConfirm,
}: {
  initialValue: string;
  onClose: () => void;
  onConfirm: (value: string) => void;
}) {
  const [draftValue, setDraftValue] = useState(initialValue);

  useEffect(() => scheduleEffectTask(() => setDraftValue(initialValue)), [initialValue]);

  const hasSelectedDate = Boolean(draftValue);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" dir="rtl" role="dialog" aria-modal="true" aria-label="انتخاب تاریخ انتشار">
      <div className="w-full max-w-md overflow-visible rounded-[1.6rem] border border-white/70 bg-white shadow-[0_26px_70px_rgba(15,23,42,0.24)] animate-in fade-in zoom-in-95 slide-in-from-bottom-4 duration-200">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-4 py-4 text-right sm:px-5">
          <div className="min-w-0">
            <h3 className="text-base font-black text-slate-950">تاریخ انتشار محصول</h3>
            <p className="mt-1 text-xs font-bold leading-5 text-slate-500">تاریخ و زمان لانچ محصول را مشخص کنید.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
            aria-label="بستن"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 py-4 sm:px-5">
          <PersianSchedulePicker value={draftValue} onChange={setDraftValue} />
        </div>

        <div className="grid gap-3 rounded-b-[1.6rem] border-t border-slate-100 bg-slate-50/70 px-4 py-4 sm:grid-cols-2 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-xs font-black text-slate-600 transition hover:bg-slate-100"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={() => hasSelectedDate && onConfirm(draftValue)}
            disabled={!hasSelectedDate}
            className="inline-flex h-11 items-center justify-center rounded-2xl bg-violet-600 px-6 text-xs font-black text-white shadow-lg shadow-violet-200 transition hover:-translate-y-0.5 hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
          >
            تأیید
          </button>
        </div>
      </div>
    </div>
  );
}

function ReviewRow({ title, summary, icon, onEdit }: { title: string; summary: string; icon: ReactNode; onEdit: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-violet-200 bg-white p-4 text-right transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-[0_16px_38px_rgba(124,58,237,0.10)] sm:flex-row sm:items-center sm:justify-between" dir="rtl">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-600 ring-1 ring-violet-100">{icon}</span>
        <div className="min-w-0 text-right">
          <p className="text-sm font-black text-slate-900">{title}</p>
          <p className="mt-1 truncate text-xs font-bold text-slate-500">{summary}</p>
        </div>
      </div>
      <button type="button" onClick={onEdit} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-violet-100 bg-violet-50 px-3 text-xs font-black text-violet-700 transition hover:bg-violet-100 sm:w-auto">
        <Pencil className="h-3.5 w-3.5" />
        ویرایش
      </button>
    </div>
  );
}

function Step4({ form, setForm, goToStep, errors }: { form: ProductFormData; setForm: Dispatch<SetStateAction<ProductFormData>>; goToStep: (step: number) => void; errors: Partial<Record<ProductSubmissionValidationField, string>> }) {
  const readyItems = [
    { label: "اطلاعات پایه تکمیل شده است", done: Boolean(form.name && form.kind && (!isDigitalProductSubmissionKind(form.kind) || form.category) && form.tagline) },
    { label: "جزئیات محصول بررسی شده است", done: true },
    { label: "رسانه‌ها بررسی شده است", done: true },
    { label: "قوانین و شرایط تأیید شده است", done: form.acceptedTerms },
  ];
  const [launchDateModalOpen, setLaunchDateModalOpen] = useState(false);
  const selectedLaunchAt = form.launchAt || form.scheduledAt;

  function openLaunchDateModal() {
    setLaunchDateModalOpen(true);
  }

  function applyLaunchDate(value: string) {
    setForm((current) => ({ ...current, launchAt: value, scheduledAt: value }));
    setLaunchDateModalOpen(false);
  }

  function clearLaunchDate() {
    setForm((current) => ({ ...current, launchAt: "", scheduledAt: "" }));
    setLaunchDateModalOpen(false);
  }

  return (
    <div className="space-y-5" dir="rtl">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.75fr)]">
        <SectionCard title="خلاصه اطلاعات ثبت‌شده" icon={<FileText className="h-5 w-5" />}>
          <div className="space-y-3" dir="rtl">
            <ReviewRow
              title="اطلاعات پایه"
              summary={`${form.name || "نام محصول"} • ${productSubmissionKindLabel(form.kind)}${form.category ? ` • ${form.category}` : ""} • ${form.stage}`}
              icon={<Box className="h-5 w-5" />}
              onEdit={() => goToStep(0)}
            />
            <ReviewRow
              title="جزئیات محصول"
              summary={`${form.features.length || 0} ویژگی • ${form.suitableFor.length || 0} مناسب برای • ${form.badges.length || 0} نشان • ${form.relatedProducts.length || 0} محصول مرتبط • ${form.faq.length || 0} پرسش`}
              icon={<ListChecks className="h-5 w-5" />}
              onEdit={() => goToStep(1)}
            />
            <ReviewRow
              title="رسانه"
              summary={`${form.iconImageUrl ? "۱ آیکون" : "بدون آیکون"} • ${form.coverImageUrl ? "۱ کاور" : "بدون کاور"} • ${form.galleryUrls.length} تصویر • ${form.videoFileUrl || form.videoUrl ? "۱ ویدیو" : "بدون ویدیو"}`}
              icon={<ImageIcon className="h-5 w-5" />}
              onEdit={() => goToStep(2)}
            />
          </div>
        </SectionCard>

        <div className="space-y-5">
          <SectionCard title="چک‌لیست آمادگی برای انتشار" icon={<CheckCircle2 className="h-5 w-5" />}>
            <ul className="space-y-3">
              {readyItems.map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-2 text-xs font-black text-slate-600 ring-1 ring-slate-100">
                  <span>{item.label}</span>
                  <span className={classNames("grid h-7 w-7 shrink-0 place-items-center rounded-full", item.done ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600")}>
                    {item.done ? <Check className="h-4 w-4" /> : <Info className="h-4 w-4" />}
                  </span>
                </li>
              ))}
            </ul>
          </SectionCard>

          <div className="rounded-[1.7rem] border border-amber-200 bg-amber-50 p-5 text-right shadow-sm" dir="rtl">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-amber-600 ring-1 ring-amber-200">
                <Info className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-black text-amber-900">پس از ارسال برای بررسی</h3>
                <p className="mt-2 text-xs font-bold leading-6 text-amber-700">محصول برای تیم بررسی ارسال می‌شود و نتیجه را از داشبورد پیگیری می‌کنید.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard title="تنظیمات انتشار" icon={<CalendarDays className="h-5 w-5" />}>
          <div className="space-y-4">
            <div className="rounded-[1.5rem] border border-violet-200 bg-white p-4 text-right transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-[0_16px_38px_rgba(124,58,237,0.10)]">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className={classNames("grid h-11 w-11 shrink-0 place-items-center rounded-2xl ring-1", selectedLaunchAt ? "bg-violet-600 text-white shadow-lg shadow-violet-200 ring-violet-200" : "bg-violet-50 text-violet-600 ring-violet-100")}>
                      <CalendarDays className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-black text-slate-950">تاریخ انتشار</p>
                      <p className="mt-1 text-xs font-bold leading-6 text-slate-500">اختیاری است؛ زمان لانچ محصول را مشخص می‌کند.</p>
                      <p className={classNames("mt-2 inline-flex rounded-full px-3 py-1 text-xs font-black", selectedLaunchAt ? "bg-violet-50 text-violet-700 ring-1 ring-violet-100" : "bg-slate-100 text-slate-400") } dir={selectedLaunchAt ? "ltr" : "rtl"}>
                        {selectedLaunchAt ? formatLaunchDateLabel(selectedLaunchAt) : "تاریخی انتخاب نشده"}
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:min-w-36">
                    <button
                      type="button"
                      onClick={openLaunchDateModal}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 text-xs font-black text-white shadow-lg shadow-violet-200 transition hover:-translate-y-0.5 hover:bg-violet-700"
                    >
                      <CalendarDays className="h-4 w-4" />
                      {selectedLaunchAt ? "ویرایش تاریخ" : "انتخاب تاریخ"}
                    </button>
                    {selectedLaunchAt ? (
                      <button
                        type="button"
                        onClick={clearLaunchDate}
                        className="inline-flex h-10 items-center justify-center rounded-2xl border border-violet-200 bg-white px-4 text-xs font-black text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                      >
                        حذف تاریخ
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
          </div>
        </SectionCard>

        <SectionCard title="قوانین و شرایط انتشار" icon={<FileText className="h-5 w-5" />}>
          <div className="space-y-3 rounded-[1.4rem] border border-violet-200 bg-gradient-to-l from-violet-50/30 to-white p-4 text-right">
            <p className="text-xs font-bold leading-7 text-slate-600">با ثبت محصول، اطلاعات واردشده برای بررسی در اختیار تیم رواج قرار می‌گیرد. محصول باید متعلق به شما یا تیم شما باشد و توضیحات، تصاویر، فایل‌ها و لینک‌ها نباید گمراه‌کننده یا ناقض حقوق دیگران باشند.</p>
            <ul className="grid gap-2 text-xs font-bold leading-6 text-slate-500">
              <li className="flex items-start gap-2"><Check className="mt-1 h-4 w-4 shrink-0 text-emerald-500" /> اطلاعات محصول دقیق، قابل بررسی و بدون ادعای نادرست باشد.</li>
              <li className="flex items-start gap-2"><Check className="mt-1 h-4 w-4 shrink-0 text-emerald-500" /> تصاویر، ویدیوها و فایل‌های ضمیمه مجاز و مرتبط با محصول باشند.</li>
              <li className="flex items-start gap-2"><Check className="mt-1 h-4 w-4 shrink-0 text-emerald-500" /> لینک رسمی و لینک مشاهده محصول باید سالم و مرتبط با همین محصول باشند.</li>
              <li className="flex items-start gap-2"><Check className="mt-1 h-4 w-4 shrink-0 text-emerald-500" /> تیم بررسی می‌تواند قبل از تأیید، محصول را برای اصلاح به شما برگرداند.</li>
            </ul>
          </div>
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-violet-200 bg-violet-50/20 p-4 text-right transition hover:border-violet-300 hover:bg-violet-50/40 focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-100">
            <input
              type="checkbox"
              data-product-field="acceptedTerms"
              aria-invalid={Boolean(errors.acceptedTerms)}
              checked={form.acceptedTerms}
              onChange={(event) => setForm((current) => ({ ...current, acceptedTerms: event.target.checked }))}
              className="mt-1 h-5 w-5 rounded border-violet-300 text-violet-600 focus:ring-violet-500"
            />
            <span className="text-xs font-bold leading-7 text-slate-600">اینجانب قوانین و شرایط انتشار را مطالعه کرده‌ام و تأیید می‌کنم که اطلاعات واردشده صحیح و متعلق به من است.</span>
          </label>
          {errors.acceptedTerms ? <p className="mt-2 text-xs font-black text-rose-600">{errors.acceptedTerms}</p> : null}
          <Link href="/terms" target="_blank" className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white text-xs font-black text-violet-700 transition hover:bg-violet-50">
            <ExternalLink className="h-4 w-4" />
            مشاهده قوانین و شرایط
          </Link>
        </SectionCard>
      </div>

      {launchDateModalOpen ? (
        <LaunchDateModal
          initialValue={selectedLaunchAt}
          onClose={() => setLaunchDateModalOpen(false)}
          onConfirm={applyLaunchDate}
        />
      ) : null}
    </div>
  );
}

type ProductSubmitFormMode = "create" | "edit";

type ProductSubmitFormProps = {
  embedded?: boolean;
  mode?: ProductSubmitFormMode;
  initialData?: ProductSubmitInitialData;
  productSlug?: string;
  editingDraft?: boolean;
  editingCorrection?: boolean;
  initialVersion?: string;
  correctionNote?: string;
  backHref?: string;
  needSlug?: string;
};

export default function ProductSubmitForm({ embedded = false, mode = "create", initialData, productSlug, editingDraft = false, editingCorrection = false, initialVersion, correctionNote, backHref = "/me?view=products", needSlug: needSlugProp }: ProductSubmitFormProps) {
  const isEditMode = mode === "edit";
  const canSaveExisting = editingDraft || editingCorrection;
  const [step, setStep] = useState(() => {
    if (!isEditMode || !canSaveExisting) return 0;
    const saved = { ...INITIAL_FORM, ...initialData };
    const issues = validateProductSubmission({
      ...saved,
      publishMode: "review",
      shortDescription: normalizeText(saved.shortDescription || saved.tagline),
      purchaseUrl: undefined,
      price: undefined,
      priceNote: undefined,
      businessModel: undefined,
      targetMarkets: undefined,
      relatedLinks: undefined,
    }, { requirePublicationFields: true });
    return issues.reduce((first, issue) => Math.min(first, issue.step), STEPS.length - 1);
  });
  const [completedSteps, setCompletedSteps] = useState<boolean[]>(() => STEPS.map((_, index) => isEditMode && index < 3));
  const [form, setForm] = useState<ProductFormData>(() => ({ ...INITIAL_FORM, ...(initialData ?? {}) }));
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [draftSaving, setDraftSaving] = useState(false);
  const [mediaBusy, setMediaBusy] = useState<ProductMediaBusy>(() => ({ ...INITIAL_MEDIA_BUSY }));
  const anyMediaBusy = Object.values(mediaBusy).some(Boolean);
  const [draftSlug, setDraftSlug] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<ProductSubmissionValidationField, string>>>({});
  const [ownerWorkspaceId, setOwnerWorkspaceId] = useState<string | null>(null);
  const [publisherIdentity, setPublisherIdentity] = useState<PublisherWorkspace | null>(null);
  const sourceNeedSlug = (needSlugProp ?? "").trim();
  const sourceNeedHref = sourceNeedSlug ? `/needs/${encodeURIComponent(sourceNeedSlug)}` : "";
  const pending = useRef<ProductMutationJournal["current"]>(null);
  const version = useRef(initialVersion);
  const submittingNow = useRef(false);
  const formTopRef = useRef<HTMLDivElement>(null);
  const [savedForm, setSavedForm] = useState(() => JSON.stringify(form));
  const [pendingIntent, setPendingIntent] = useState<"draft" | "review" | null>(null);
  const [previousReviewSlug, setPreviousReviewSlug] = useState("");
  const [hasSavedExisting, setHasSavedExisting] = useState(false);
  const [draftSummaries, setDraftSummaries] = useState<ProductDraftSummary[]>([]);
  const [draftListStatus, setDraftListStatus] = useState<ProductDraftListStatus>("idle");
  const [draftListError, setDraftListError] = useState("");
  const [draftFlowChoice, setDraftFlowChoice] = useState<"continue" | "new" | null>(null);
  const [draftListRetry, setDraftListRetry] = useState(0);
  const dirty = JSON.stringify(form) !== savedForm;
  const draftSelectionRequired = !isEditMode && !draftSlug && (
    !ownerWorkspaceId || draftListStatus !== "ready" ||
    (draftSummaries.length > 0 && draftFlowChoice !== "new")
  );
  const funnelSession = useRef<string | null>(null);
  const eventDedupe = useRef(new Set<string>());
  const funnelMode = editingCorrection ? "correction" : editingDraft ? "draft" : isEditMode ? "edit" : "create";

  useEffect(() => {
    if (isEditMode || !ownerWorkspaceId || submitted) {
      if (isEditMode || submitted) {
        setDraftSummaries([]);
        setDraftListStatus("idle");
        setDraftFlowChoice(null);
      }
      return;
    }
    const controller = new AbortController();
    setDraftListStatus("loading");
    setDraftListError("");
    setDraftSummaries([]);
    setDraftFlowChoice(null);
    const query = new URLSearchParams({ workspaceId: ownerWorkspaceId, draftsOnly: "true" });
    void fetch("/api/me/products?" + query, {
      credentials: "same-origin", cache: "no-store", signal: controller.signal,
    }).then(async (response) => {
      const payload = await response.json().catch(() => null) as {
        loggedIn?: unknown; message?: unknown; products?: unknown;
      } | null;
      if (!response.ok || payload?.loggedIn !== true) {
        throw new Error(typeof payload?.message === "string" ? payload.message : "دریافت پیش‌نویس‌ها ناموفق بود.");
      }
      const products: ProductDraftSummary[] = Array.isArray(payload.products)
        ? payload.products.flatMap((item) => {
            if (!item || typeof item !== "object") return [];
            const row = item as Record<string, unknown>;
            if (typeof row.slug !== "string" || typeof row.title !== "string" || row.status !== "draft" ||
              typeof row.createdAt !== "string" || typeof row.updatedAt !== "string") return [];
            return [{ slug: row.slug, title: row.title, status: "draft" as const, createdAt: row.createdAt, updatedAt: row.updatedAt }];
          }) : [];
      if (controller.signal.aborted) return;
      setDraftSummaries(products);
      setDraftFlowChoice(products.length === 0 ? "new" : null);
      setDraftListStatus("ready");
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      setDraftListError(cause instanceof Error ? cause.message : "دریافت پیش‌نویس‌ها ناموفق بود.");
      setDraftListStatus("error");
    });
    return () => controller.abort();
  }, [draftListRetry, isEditMode, ownerWorkspaceId, submitted]);

  useEffect(() => {
    if (!dirty || submitted) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, submitted]);

  useEffect(() => {
    if (submitted) return;
    if (funnelMode === "edit") return;
    const session = funnelSession.current ??= (funnelMode === "create" ? takeProductSubmissionEntry() : undefined) ?? crypto.randomUUID();
    if (!eventDedupe.current.has("start")) {
      eventDedupe.current.add("start");
      sendProductFormEvent(session, funnelMode === "create" ? "form_started" : "draft_resumed", funnelMode);
    }
    if (!eventDedupe.current.has("step:" + step)) {
      eventDedupe.current.add("step:" + step);
      sendProductFormEvent(session, "step_viewed", funnelMode, step);
    }
  }, [funnelMode, step, submitted]);

  function handleOwnerWorkspaceChange(nextWorkspaceId: string) {
    if (nextWorkspaceId === ownerWorkspaceId) return;
    setOwnerWorkspaceId(nextWorkspaceId);
    setDraftFlowChoice(null);
    setDraftSummaries([]);
    setDraftListStatus("idle");
    setDraftListError("");
    setForm(INITIAL_FORM);
    setSavedForm(JSON.stringify(INITIAL_FORM));
    setDraftSlug("");
    setFieldErrors({});
    setError("");
    pending.current = null;
    setPendingIntent(null);
    setPreviousReviewSlug("");
  }

  function track(event: "draft_saved" | "submit_attempted" | "validation_blocked" | "submitted", fields: string[] = [], eventStep = step) {
    if (funnelMode === "edit") return;
    const session = funnelSession.current ??= (funnelMode === "create" ? takeProductSubmissionEntry() : undefined) ?? crypto.randomUUID();
    sendProductFormEvent(session, event, funnelMode, eventStep, fields);
  }


  useEffect(() => {
    if (!error) return;
    showDashboardToast({ type: "error", title: "عملیات ناموفق بود", description: error });
  }, [error]);

  useEffect(() => {
    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const timeout = window.setTimeout(() => {
      formTopRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
    }, 40);

    return () => {
      window.clearTimeout(timeout);
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  function scrollToFormTop() {
    window.requestAnimationFrame(() => {
      formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function changeStep(nextStep: number) {
    setStep(Math.max(0, Math.min(nextStep, STEPS.length - 1)));
    setError("");
    scrollToFormTop();
  }

  const previousFormForErrors = useRef(form);
  useEffect(() => {
    const previous = previousFormForErrors.current;
    const changedFields = (Object.keys(fieldErrors) as ProductSubmissionValidationField[]).filter((field) => {
      const key = field as keyof ProductFormData;
      return JSON.stringify(previous[key]) !== JSON.stringify(form[key]);
    });
    previousFormForErrors.current = form;
    if (!changedFields.length) return;
    const clearedAll = Object.keys(fieldErrors).every((field) => changedFields.includes(field as ProductSubmissionValidationField));
    setFieldErrors((current) => {
      const next = { ...current };
      for (const field of changedFields) delete next[field];
      return next;
    });
    if (clearedAll) setError("");
  }, [fieldErrors, form]);

  function submissionPayloadForValidation() {
    return {
      ...form,
      publishMode: "review",
      shortDescription: normalizeText(form.shortDescription || form.tagline),
      purchaseUrl: undefined,
      price: undefined,
      priceNote: undefined,
      businessModel: undefined,
      targetMarkets: undefined,
      relatedLinks: undefined,
    } as unknown as Record<string, unknown>;
  }

  function canNextStep(currentStep = step) {
    return validateProductSubmissionStep(
      submissionPayloadForValidation(),
      currentStep,
      { requirePublicationFields: true },
    ).length === 0;
  }

  function presentValidationIssues(issues: ProductSubmissionValidationIssue[]) {
    if (!issues.length) return false;
    setFieldErrors(productSubmissionFieldErrors(issues));
    setError(issues[0].message);
    track("validation_blocked", issues.map(({ field }) => field), issues[0].step);
    const field = issues[0].field;
    if (issues[0].step !== step) setStep(issues[0].step);
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(`[data-product-field="${field}"]`);
      target?.focus();
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    }));
    return true;
  }

  function presentServerFieldErrors(mutationError: ProductMutationRequestError, intent: PublishMode) {
    if (!mutationError.fields.length) return;
    const nextErrors = Object.fromEntries(mutationError.fields.map((field) =>
      [field, mutationError.fieldErrors[field] || mutationError.message],
    )) as Partial<Record<ProductSubmissionValidationField, string>>;
    setFieldErrors((current) => ({ ...current, ...nextErrors }));
    const issues = validateProductSubmission(buildSubmissionPayload(intent), { requirePublicationFields: intent === "review" });
    const firstField = mutationError.fields[0];
    const firstIssue = issues.find((issue) => issue.field === firstField);
    if (firstIssue && firstIssue.step !== step) setStep(firstIssue.step);
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(`[data-product-field="${firstField}"]`);
      target?.focus();
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    }));
  }

  function validateStepForNavigation(currentStep = step) {
    const issues = validateProductSubmissionStep(
      submissionPayloadForValidation(),
      currentStep,
      { requirePublicationFields: true },
    );
    return !presentValidationIssues(issues);
  }

  function markStepComplete(stepIndex: number) {
    setCompletedSteps((current) => current.map((item, index) => index === stepIndex ? true : item));
  }

  function isStepComplete(stepIndex: number) {
    if (stepIndex >= 0 && stepIndex <= 2) return completedSteps[stepIndex] && canNextStep(stepIndex);
    return false;
  }

  function arePreviousStepsComplete(targetStep: number) {
    for (let index = 0; index < targetStep; index += 1) {
      if (!isStepComplete(index)) return false;
    }
    return true;
  }

  function canNavigateToStep(targetStep: number) {
    const safeTarget = Math.max(0, Math.min(targetStep, STEPS.length - 1));
    if (safeTarget === step) return true;
    if (safeTarget < step) return true;
    if (safeTarget === step + 1) return canNextStep(step);
    return arePreviousStepsComplete(safeTarget);
  }

  function handleStepClick(targetStep: number) {
    if (targetStep === step) return;
    if (targetStep < step) {
      changeStep(targetStep);
      return;
    }
    if (targetStep === step + 1) {
      if (!validateStepForNavigation(step)) return;
      markStepComplete(step);
      changeStep(targetStep);
      return;
    }
    if (arePreviousStepsComplete(targetStep)) {
      changeStep(targetStep);
      return;
    }
    setError("برای رفتن به این مرحله، اول مرحله‌های قبل را تکمیل کن.");
  }

  useEffect(() => {
    const stepZeroComplete = Boolean(
      normalizeText(form.name)
      && form.kind
      && (!isDigitalProductSubmissionKind(form.kind) || form.category)
      && normalizeText(form.tagline)
      && normalizeText(form.description)
      && form.stage,
    );
    if (stepZeroComplete) return;
    return scheduleEffectTask(() => {
      setCompletedSteps((current) => {
        if (!current.some(Boolean)) return current;
        return current.map((item, index) => index === 0 || index === 1 || index === 2 ? false : item);
      });
    });
  }, [form.name, form.kind, form.category, form.tagline, form.description, form.stage]);

  function buildSubmissionPayload(mode: PublishMode) {
    const description = buildDescription(form);
    return {
      ...form,
      draftSlug: draftSlug || undefined,
      draftStartConfirmed: !isEditMode && !draftSlug && draftFlowChoice === "new",
      ownerWorkspaceId: ownerWorkspaceId || undefined,
      publishMode: mode,
      name: normalizeText(form.name),
      tagline: normalizeText(form.tagline),
      shortDescription: normalizeText(form.shortDescription || form.tagline),
      description: description || normalizeText(form.description || form.tagline),
      tags: normalizeStringList(form.tags),
      badges: normalizeBadgeItems(form.badges),
      relatedProducts: normalizeStringList(form.relatedProducts),
      features: normalizeStringList(form.features),
      suitableFor: normalizeStringList(form.suitableFor),
      website: form.website.trim(),
      demoUrl: normalizeProductViewingUrl(form.demoUrl),
      purchaseUrl: undefined,
      price: undefined,
      priceNote: undefined,
      email: form.email.trim(),
      phone: form.phone.trim(),
      socialNetwork: form.socialNetwork.trim(),
      socialUrl: form.socialUrl.trim(),
      telegram: form.socialUrl.trim() || form.telegram.trim(),
      contactMethods: [form.email.trim() ? "email" : "", form.phone.trim() ? "phone" : "", form.socialUrl.trim() ? "social" : ""].filter(Boolean),
      videoUrl: form.videoUrl.trim(),
      faq: normalizeFaqItems(form.faq),
      businessModel: undefined,
      targetMarkets: undefined,
      launchAt: form.launchAt,
      scheduledAt: form.scheduledAt,
      relatedLinks: undefined,
      needSlug: sourceNeedSlug || undefined,
    };
  }

  function buildMutation(intent: "draft" | "review", savedSlug = draftSlug): ProductMutationAttempt {
    const payload: Record<string, unknown> = { ...buildSubmissionPayload(intent) };
    if (isEditMode) {
      delete payload.draftSlug;
      delete payload.ownerWorkspaceId;
      if (canSaveExisting && version.current) payload.expectedUpdatedAt = version.current;
    } else {
      payload.draftSlug = savedSlug || undefined;
    }
    return {
      intent,
      payload,
      formSnapshot: JSON.stringify(form),
      method: isEditMode ? "PATCH" : "POST",
      url: isEditMode ? "/api/products/" + encodeURIComponent(productSlug ?? "") : "/api/products",
      idempotent: !isEditMode || canSaveExisting,
    };
  }

  async function saveDraft() {
    if (submittingNow.current || anyMediaBusy || previousReviewSlug || (isEditMode && (!canSaveExisting || !productSlug))) return;
    if (pending.current?.intent === "review") {
      setError("نتیجهٔ ارسال قبلی نامشخص است. ابتدا همان ارسال را بررسی کن.");
      return;
    }
    if (!isEditMode && !ownerWorkspaceId) {
      setError("برای ذخیرهٔ پیش‌نویس، هویت منتشرکننده را انتخاب کن.");
      return;
    }
    submittingNow.current = true;
    setDraftSaving(true);
    setError("");
    try {
      const attempt = buildMutation("draft");
      const write = async (request: ProductMutationAttempt) => {
        const operation = await commitProductMutation(pending, request);
        if (operation.result.slug) {
          setDraftSlug(operation.result.slug);
          if (!isEditMode && ownerWorkspaceId) {
            // The database-backed draft list is the source of truth.
          }
        }
        if (operation.result.updatedAt) version.current = operation.result.updatedAt;
        setSavedForm(operation.sent.formSnapshot);
        if (isEditMode) setHasSavedExisting(true);
        return operation;
      };
      const saved = await write(attempt);
      if (saved.replayed && saved.sent.formSnapshot !== attempt.formSnapshot) {
        // Resolve the earlier result before writing new edits to the same item.
        await write(buildMutation("draft", saved.result.slug ?? draftSlug));
      }
      setPendingIntent(null);
      track("draft_saved");
      showDashboardToast({ type: "success", title: editingCorrection ? "اصلاحات ذخیره شد؛ هنوز ارسال نشده" : "پیش‌نویس ذخیره شد" });
    } catch (error) {
      setPendingIntent(pending.current?.intent ?? null);
      if (error instanceof ProductMutationRequestError && error.status === 400) presentServerFieldErrors(error, "draft");
      setError(error instanceof Error ? error.message : "پیش‌نویس ذخیره نشد.");
    } finally {
      submittingNow.current = false;
      setDraftSaving(false);
    }
  }

  function handleNext() {
    if (!validateStepForNavigation(step)) return;
    markStepComplete(step);
    changeStep(step + 1);
  }

  function handleBack() {
    changeStep(step - 1);
  }

  function getActionMissingFields() {
    const missing = validateProductSubmissionStep(
      submissionPayloadForValidation(),
      step,
      { requirePublicationFields: true },
    ).map((issue) => issue.message);
    if (step === STEPS.length - 1 && !isEditMode && !ownerWorkspaceId) {
      missing.push("هویت منتشرکننده را انتخاب کن.");
    }
    return missing;
  }

  async function handleSubmit(recoverPrevious = false) {
    if (submittingNow.current || previousReviewSlug) return;
    if (anyMediaBusy) {
      setError("تا پایان آپلود فایل‌ها صبر کن.");
      return;
    }
    if (pending.current?.intent === "draft") {
      setError("نتیجهٔ ذخیرهٔ قبلی مشخص نیست. ابتدا دوباره پیش‌نویس را ذخیره کن.");
      return;
    }
    if (!recoverPrevious) {
      track("submit_attempted");
      const publicationIssues = validateProductSubmission(submissionPayloadForValidation(), { requirePublicationFields: true });
      if (presentValidationIssues(publicationIssues)) return;
    }
    if ((isEditMode && !productSlug) || (!isEditMode && !ownerWorkspaceId)) {
      setError(isEditMode ? "شناسهٔ محصول پیدا نشد." : "برای ثبت محصول، هویت منتشرکننده را انتخاب کن.");
      return;
    }

    const attempt = buildMutation("review");
    if (pending.current?.intent === "review" && pending.current.formSnapshot !== attempt.formSnapshot && !recoverPrevious) {
      setError("فرم پس از تلاش قبلی تغییر کرده است. اگر می‌خواهی همان نسخهٔ قبلی را دوباره تلاش کنی، دکمهٔ مربوط به آن را بزن.");
      return;
    }
    submittingNow.current = true;
    setLoading(true);
    setError("");
    try {
      const saved = await commitProductMutation(pending, attempt);
      setPendingIntent(null);
      track("submitted");
      if (saved.replayed && saved.sent.formSnapshot !== attempt.formSnapshot) {
        setPreviousReviewSlug(saved.result.slug ?? productSlug ?? "");
        setSavedForm(saved.sent.formSnapshot);
        setError("نسخهٔ قبلی برای بررسی ثبت شد. تغییرهای تازه در این فرم باقی مانده‌اند، اما ارسال نشده‌اند.");
        return;
      }
      setSavedForm(attempt.formSnapshot);
      setSubmitted(true);
      showDashboardToast({
        type: "success",
        title: editingCorrection ? "اصلاحات دوباره برای بررسی ارسال شد" : editingDraft || !isEditMode ? "محصول برای بررسی ارسال شد" : saved.result.pendingReview ? "درخواست ویرایش ثبت شد" : "تغییرات محصول ذخیره شد",
        description: saved.result.message,
      });
    } catch (error) {
      setPendingIntent(pending.current?.intent ?? null);
      if (error instanceof ProductMutationRequestError && error.status === 400) {
        if (error.fields.length) track("validation_blocked", error.fields);
        presentServerFieldErrors(error, "review");
      }
      setError(error instanceof Error ? error.message : "ارسال محصول ناموفق بود.");
    } finally {
      submittingNow.current = false;
      setLoading(false);
    }
  }

  function confirmLeave(event: { preventDefault: () => void }) {
    if (dirty && !window.confirm("تغییرهای ذخیره‌نشده باقی مانده‌اند. از فرم خارج می‌شوی؟")) event.preventDefault();
  }

  if (submitted) {
    return (
      <div className={embedded ? "w-full pt-10 sm:pt-16" : "min-h-screen bg-slate-50 px-4 py-20 sm:py-24"}>
        <div className="mx-auto mt-4 max-w-md rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-[0_24px_80px_rgba(15,23,42,0.08)] sm:mt-8" dir="rtl">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-100 text-emerald-600">
            <Check className="h-10 w-10" />
          </span>
          <h1 className="mt-5 text-2xl font-black text-slate-950">{editingCorrection ? "اصلاحات دوباره برای بررسی ارسال شد" : editingDraft ? "محصول برای بررسی ارسال شد" : isEditMode ? "تغییرات محصول ذخیره شد" : "محصول با موفقیت ثبت شد"}</h1>
          <p className="mt-3 text-sm font-bold leading-7 text-slate-500">
            {isEditMode && !canSaveExisting
              ? "ویرایش‌های محصول ثبت شد و می‌توانی نتیجه را در داشبورد بررسی کنی."
              : sourceNeedSlug
                ? "اتصال محصول به نیاز هم ثبت شد. پس از تأیید و انتشار محصول، کارت آن به‌صورت خودکار در صفحه نیاز نمایش داده می‌شود."
                : "تیم رواج محصول شما را بررسی می‌کند. نتیجه را در داشبورد پیگیری کنید."}
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {sourceNeedSlug && !isEditMode ? (
              <>
                <Link href={sourceNeedHref} className="ravaj-back-link ravaj-back-link--outlined ravaj-back-link--wide w-full">
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  بازگشت به صفحه نیاز
                </Link>
                <Link href="/me?view=products" className="inline-flex h-12 items-center justify-center rounded-2xl border border-violet-200 bg-white text-sm font-black text-violet-700 transition hover:bg-violet-50">
                  محصولات من
                </Link>
              </>
            ) : isEditMode ? (
              <>
                <Link href="/me?view=products" className="inline-flex h-12 items-center justify-center rounded-2xl bg-violet-600 text-sm font-black text-white transition hover:bg-violet-700">
                  محصولات من
                </Link>
              <Link href={productSlug ? `/products/${encodeURIComponent(productSlug)}` : "/me?view=products"} className="inline-flex h-12 items-center justify-center rounded-2xl border border-violet-200 bg-white text-sm font-black text-violet-700 transition hover:bg-violet-50">
                مشاهده محصول
              </Link>
              </>
            ) : (
              <>
                <Link href="/me?view=products" className="inline-flex h-12 items-center justify-center rounded-2xl bg-violet-600 text-sm font-black text-white transition hover:bg-violet-700">
                  محصولات من
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setCompletedSteps(STEPS.map(() => false));
                    changeStep(0);
                    setDraftSlug("");
                    pending.current = null;
                    setPendingIntent(null);
                    setPreviousReviewSlug("");
                    setSavedForm(JSON.stringify(INITIAL_FORM));
                    eventDedupe.current.clear();
                    funnelSession.current = null;
                    setForm(INITIAL_FORM);
                  }}
                  className="inline-flex h-12 items-center justify-center rounded-2xl border border-violet-200 bg-white text-sm font-black text-violet-700 transition hover:bg-violet-50"
                >
                  ثبت محصول جدید
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? "w-full min-w-0 max-w-full pt-4 sm:pt-5" : "min-h-screen min-w-0 max-w-full bg-slate-50 px-3 pb-10 pt-14 sm:px-4 sm:pt-16"}>
      <div ref={formTopRef} className="mx-auto mt-3 w-full min-w-0 max-w-6xl scroll-mt-24 sm:mt-4" dir="rtl">
        <div className="mb-5 min-w-0 max-w-full rounded-[2rem] border border-slate-200 bg-white/90 px-3 py-5 text-center shadow-[0_24px_80px_rgba(15,23,42,0.06)] backdrop-blur sm:px-8 sm:py-8">
          {!embedded ? (
            <div className="mb-4 flex justify-start">
              <Link href={backHref} onClick={confirmLeave} className="ravaj-back-link">
                <ArrowRight className="h-4 w-4" />
                بازگشت به محصولات من
              </Link>
            </div>
          ) : null}
          <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">{isEditMode ? "ویرایش محصول" : "ثبت محصول جدید"}</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm font-bold leading-7 text-slate-500">{isEditMode ? "همه فیلدهای محصول را در یک صفحه مستقل و قابل لینک ویرایش کن." : "اطلاعات محصول خود را وارد کنید تا برای بررسی و انتشار آماده شود"}</p>
          {sourceNeedSlug && !isEditMode ? (
            <div className="mx-auto mt-4 max-w-xl rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-xs font-black leading-6 text-violet-700">
              این محصول برای نیاز انتخاب‌شده ثبت می‌شود و بعد از تأیید در صفحه همان نیاز نمایش داده خواهد شد.
              <Link href={sourceNeedHref} className="mr-1 underline decoration-violet-300 underline-offset-4">مشاهده نیاز</Link>
            </div>
          ) : null}
          {!isEditMode ? (
            <div className="mx-auto mt-5 max-w-xl text-right">
              <PublisherIdentitySelector
                value={ownerWorkspaceId}
                onChange={handleOwnerWorkspaceChange}
                onIdentityChange={setPublisherIdentity}
                disabled={loading || draftSaving || anyMediaBusy || dirty || Boolean(draftSlug || pendingIntent || previousReviewSlug)}
              />
              <p className="mt-2 text-[11px] font-bold leading-5 text-slate-400">
                نام و تصویر شما در صفحه عمومی این مورد به دیگران نمایش داده می‌شود.
              </p>
            </div>
          ) : null}
          {draftSelectionRequired ? (
            <section className="mx-auto mt-5 max-w-2xl rounded-3xl border border-violet-200 bg-violet-50/70 p-4 text-right sm:p-6" dir="rtl" aria-live="polite">
              {!ownerWorkspaceId || draftListStatus === "idle" || draftListStatus === "loading" ? (
                <div className="flex min-h-24 items-center justify-center gap-3 text-sm font-bold text-violet-800" role="status" aria-busy="true">
                  <Loader2 className="h-5 w-5 motion-safe:animate-spin" />
                  {!ownerWorkspaceId ? "در حال آماده‌سازی هویت منتشرکننده…" : "در حال بررسی پیش‌نویس‌های این هویت…"}
                </div>
              ) : draftListStatus === "error" ? (
                <div className="space-y-3"><h2 className="text-base font-black text-slate-950">پیش‌نویس‌ها دریافت نشدند</h2><p className="text-sm font-bold leading-7 text-rose-700">{draftListError}</p><button type="button" onClick={() => setDraftListRetry((value) => value + 1)} className="rounded-xl bg-violet-600 px-4 py-3 text-xs font-black text-white transition hover:bg-violet-700">تلاش دوباره</button></div>
              ) : draftFlowChoice === "continue" ? (
                <div className="space-y-4">
                  <div><h2 className="text-base font-black text-slate-950">کدام پیش‌نویس را ادامه می‌دهی؟</h2><p className="mt-1 text-xs font-bold leading-6 text-slate-500">همه پیش‌نویس‌های ذخیره‌شده برای این هویت در این فهرست آمده‌اند.</p></div>
                  <div className="space-y-2">
                    {draftSummaries.map((draft) => (
                      <Link key={draft.slug} href={`/creator/products/${encodeURIComponent(draft.slug)}/edit?workspaceId=${encodeURIComponent(ownerWorkspaceId)}`} className="flex min-h-16 items-center gap-3 rounded-2xl border border-violet-100 bg-white p-3 text-right transition hover:border-violet-300 hover:bg-violet-50/50">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700"><FileText className="h-5 w-5" /></span>
                        <span className="min-w-0 flex-1">
                          <strong className="block truncate text-sm font-black text-slate-900">{draft.title}</strong>
                          <span className="mt-1 block text-[11px] font-bold text-slate-500">آخرین ویرایش: {formatProductDraftDate(draft.updatedAt)}</span>
                          <span className="mt-1 block text-[11px] font-bold text-slate-500">تاریخ ایجاد: {formatProductDraftDate(draft.createdAt)}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-center gap-1">
                          <span className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-black text-slate-600">پیش‌نویس</span>
                          <span className="rounded-lg bg-violet-100 px-2.5 py-2 text-[10px] font-black text-violet-700">ادامه</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                  <button type="button" onClick={() => setDraftFlowChoice(null)} className="text-xs font-black text-violet-700 underline underline-offset-4">بازگشت به انتخاب مسیر</button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div><h2 className="text-base font-black text-slate-950">پیش‌نویس قبلی برای این هویت وجود دارد</h2><p className="mt-1 text-sm font-bold leading-7 text-slate-600">برای جلوگیری از ساخت ناخواسته محصول تکراری، ابتدا مشخص کن می‌خواهی پیش‌نویس قبلی را ادامه بدهی یا محصولی تازه بسازی.</p></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button type="button" onClick={() => setDraftFlowChoice("continue")} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-4 py-3 text-sm font-black text-violet-800 transition hover:bg-violet-100"><FileText className="h-4 w-4" />ادامه پیش‌نویس قبلی</button>
                    <button type="button" onClick={() => setDraftFlowChoice("new")} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 py-3 text-sm font-black text-white transition hover:bg-violet-700"><Plus className="h-4 w-4" />شروع محصول جدید</button>
                  </div>
                  <p className="text-[11px] font-bold text-slate-500">{draftSummaries.length.toLocaleString("fa-IR")} پیش‌نویس ذخیره‌شده</p>
                </div>
              )}
            </section>
          ) : null}
          {!draftSelectionRequired ? <div className="mt-5 min-w-0 max-w-full sm:mt-7"><StepBar step={step} isStepComplete={isStepComplete} canNavigateTo={canNavigateToStep} onStepClick={handleStepClick} /></div> : null}
        </div>

        {!draftSelectionRequired ? (
        <div className="min-w-0 max-w-full rounded-[2rem] border border-slate-200 bg-white/80 p-3 shadow-[0_24px_80px_rgba(15,23,42,0.06)] sm:p-5">
          {editingCorrection && correctionNote ? (
            <aside className="mb-4 whitespace-pre-wrap rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-950">
              <strong>درخواست اصلاح تیم رواج</strong>
              <p>{correctionNote}</p>
            </aside>
          ) : null}
          <fieldset disabled={loading || draftSaving} className="contents">
          {step === 0 ? <Step1 form={form} setForm={setForm} errors={fieldErrors} /> : null}
          {step === 1 ? <Step2 form={form} setForm={setForm} errors={fieldErrors} /> : null}
          {step === 2 ? <Step3 form={form} setForm={setForm} busy={mediaBusy} setBusy={setMediaBusy} errors={fieldErrors} /> : null}
          {step === 3 ? (
            <div className="space-y-4">
              {!isEditMode ? <PublisherReviewCard identity={publisherIdentity} contentLabel="محصول" /> : null}
              <Step4 form={form} setForm={setForm} goToStep={changeStep} errors={fieldErrors} />
            </div>
          ) : null}

          </fieldset>

          {dirty ? <p role="status" className="mt-4 text-sm font-bold text-amber-800">تغییرهای ذخیره‌نشده داری.</p> : null}
          {pendingIntent === "review" && !previousReviewSlug ? (
            <aside className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-950">
              نتیجهٔ ارسال قبلی نامشخص است. تلاش مجدد فقط نسخهٔ قبلی را می‌فرستد، نه تغییرهای جدید.
              <button type="button" disabled={loading || draftSaving} onClick={() => void handleSubmit(true)} className="mt-2 block underline">تلاش مجدد برای نسخهٔ قبلی</button>
            </aside>
          ) : null}
          {previousReviewSlug ? (
            <aside className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-950">
              <Link onClick={confirmLeave} href={`/creator/products/${encodeURIComponent(previousReviewSlug)}/edit${ownerWorkspaceId ? "?workspaceId=" + encodeURIComponent(ownerWorkspaceId) : ""}`} className="underline">باز کردن محصول ارسال‌شده</Link>
            </aside>
          ) : null}
          {editingCorrection ? (
            <p role="status" className="mt-4 text-sm font-bold text-violet-950">
              {hasSavedExisting ? "آخرین نسخهٔ ذخیره‌شده هنوز برای بررسی ارسال نشده است." : "ذخیرهٔ اصلاحات وضعیت «نیازمند اصلاح» را عوض نمی‌کند. برای اطلاع تیم بررسی، دوباره ارسال کن."}
            </p>
          ) : null}
          {(draftSlug || (isEditMode && editingDraft)) && !previousReviewSlug ? (
            <aside aria-label="وضعیت پیش‌نویس" className="mt-5 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-bold leading-7 text-violet-950">
              <p className="font-black">{draftSlug ? "پیش‌نویس ذخیره شد؛ هنوز ارسال نشده" : "این محصول هنوز پیش‌نویس است"}</p>
              <p>برای بررسی، مرحله‌های باقی‌مانده را تکمیل کن و «ارسال برای بررسی» را بزن. اگر بعداً برمی‌گردی، از «محصولات من» ادامه بده.</p>
              {draftSlug ? <Link onClick={confirmLeave} href={`/creator/products/${encodeURIComponent(draftSlug)}/edit${ownerWorkspaceId ? "?workspaceId=" + encodeURIComponent(ownerWorkspaceId) : ""}`} className="font-black underline underline-offset-4">باز کردن نسخهٔ ذخیره‌شده</Link> : null}
            </aside>
          ) : null}

          {error ? (
            <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-black text-rose-600">
              {error}
            </div>
          ) : null}

          {!previousReviewSlug ? <WizardActions
            key={step}
            step={step}
            missingFields={getActionMissingFields()}
            loading={loading || draftSaving || anyMediaBusy}
            onBack={handleBack}
            onNext={handleNext}
            onDraft={() => void saveDraft()}
            onSubmit={() => void handleSubmit()}
            showDraft={!isEditMode || canSaveExisting}
            draftLabel={editingCorrection ? "ذخیرهٔ اصلاحات" : "ذخیره پیش‌نویس"}
            finalLabel={editingCorrection ? "ارسال مجدد برای بررسی" : isEditMode && !editingDraft ? "ارسال تغییرات برای بررسی" : "ارسال برای بررسی"}
            loadingLabel={anyMediaBusy ? "در حال آپلود فایل…" : draftSaving ? "در حال ذخیرهٔ پیش‌نویس…" : "در حال ارسال…"}
          /> : null}
        </div>
        ) : null}
      </div>
    </div>
  );
}
