"use client";

import MoneyInput from "@/components/forms/MoneyInput";
import { formatMoneyInput } from "@/lib/format/money-input";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Database,
  Eye,
  Flame,
  HeartHandshake,
  ExternalLink,
  GitBranch,
  Link2,
  Package,
  Pencil,
  Rocket,
  ImagePlus,
  Images,
  Loader2,
  Maximize2,
  Megaphone,
  MessageCircle,
  Minimize2,
  RefreshCw,
  Pause,
  Play,
  Plus,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Lightbulb,
  Star,
  Trash2,
  Upload,
  UserRound,
  Users,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  FilterSelect,
  PageHeader,
  PermissionNotice,
  StatusBadge,
  cn,
} from "./AdminPrimitives";
import { AdminPagination } from "./AdminPagination";
import { useDebouncedValue } from "../_hooks/useDebouncedValue";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import {
  adminLocalDateTimeToIso as localToIso,
  appendAdminGalleryUrls as appendGalleryUrls,
  parseAdminMediaUrls as parseMediaUrls,
  toAdminLocalDateTime as toLocalInput,
  type AdminGalleryItem as GalleryItem,
} from "../_lib/admin-form-utils";
import { AdminInlineComments } from "./AdminInlineComments";
import { UserAvatar } from "@/components/UserAvatar";
import { CONTENT_CATEGORIES, NEED_URGENCY_OPTIONS } from "@/lib/content-taxonomy";
import {
  CAMPAIGN_CATEGORIES,
  CAMPAIGN_FUNDING_OPTIONS,
  CAMPAIGN_STAGE_OPTIONS,
  CAMPAIGN_TYPE_OPTIONS,
  normalizeDigits,
} from "@/lib/campaign-taxonomy";
import { DEFAULT_CAMPAIGN_FEE_PERCENT } from "@/lib/campaign-platform-constants";

type Entity = "needs" | "ideas" | "campaigns";
type ContentSortKey =
  | "newest"
  | "updated"
  | "most_viewed"
  | "popular"
  | "most_discussed"
  | "most_supported"
  | "most_ready"
  | "most_funded";
const CONTENT_PAGE_SIZE = 12;
type UploadKind = "image" | "video" | "document";
type UploadSlot = "cover" | "gallery" | "video" | "document";
type UploadUsage = "cover" | "gallery" | "video" | "document";

type Owner = {
  id: string;
  label: string;
  name?: string | null;
  username?: string | null;
  phone?: string;
  email?: string | null;
  city?: string | null;
  avatar?: string | null;
};

type AdminContent = {
  entity: Entity;
  id: string;
  title: string;
  slug: string;
  summary?: string;
  subtitle?: string;
  description: string;
  category: string;
  status: string;
  statusLabel?: string;
  riskLevel: string;
  ownerId: string;
  creatorId?: string;
  ownerName: string;
  creatorName?: string;
  ownerPhone?: string;
  ownerAvatar?: string | null;
  rank?: string;
  rankingScore?: number;
  coverImage?: string;
  image?: string;
  gallery?: GalleryItem[];
  videoUrl?: string;
  tags?: string[];
  badges?: string[];
  scheduledApprovalAt?: string;
  publishedAt?: string;
  createdAtFa?: string;
  updatedAtFa?: string;
  publishedAtFa?: string;
  mediaCount?: number;
  discussionCount?: number;
  paymentCount?: number;
  updateCount?: number;
  viewCount?: number;
  reactionCount?: number;
  saveCount?: number;
  followCount?: number;
  popularity?: number;
  popularityScore?: number;
  growthScore?: number;

  // need
  audience?: string;
  currentSolution?: string;
  currentSolutions?: unknown;
  solutionStatus?: string;
  publicNeedBadge?: string;
  expectedPrice?: string | number;
  urgency?: string;
  referenceUrl?: string;
  relatedProducts?: unknown;
  relatedProductSlugs?: string[];
  similarNeeds?: unknown;
  similarNeedSlugs?: string[];
  timelineSteps?: unknown;
  builderUpdateText?: string;
  builderUpdateAt?: string;
  allowPublic?: boolean;
  showTimeline?: boolean;
  stage?: string;
  problem?: string;
  solution?: string;
  demoUrl?: string;
  readinessScore?: string | number;
  wantsCount?: number;
  testersCount?: number;
  willingToPayCount?: number;
  followerCount?: number;
  commentCount?: number;
  collectedAmount?: number;
  contentKind?: string;
  metadata?: Record<string, unknown>;

  // campaign
  type?: string;
  campaignType?: string;
  fundingModel?: string;
  gift?: string;
  makerRole?: string;
  productId?: string;
  needId?: string;
  targetAmount?: string | number;
  currentAmount?: string | number;
  supporterCount?: string | number;
  feePercent?: string | number;
  paymentEnabled?: boolean;
  enablePaymentsOnPublish?: boolean;
  refundPolicy?: string;
  deliveryDate?: string;
  durationDays?: string | number;
  allowOpenSupport?: boolean;
  openSupportMinAmount?: string | number;
  rewards?: unknown;
  milestones?: unknown;
  roadmap?: unknown;
  faq?: unknown;
};

type Draft = {
  id?: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  category: string;
  status: string;
  riskLevel: string;
  ownerId: string;
  ownerName: string;
  coverImage: string;
  gallery: GalleryItem[];
  videoUrl: string;
  tags: string;
  badges: string;
  scheduledApprovalAt: string;
  publishedAt: string;
  reason: string;

  audience: string;
  currentSolution: string;
  currentSolutions: string;
  solutionStatus: string;
  publicNeedBadge: string;
  expectedPrice: string;
  urgency: string;
  referenceUrl: string;
  relatedProducts: string;
  relatedProductSlugs: string;
  similarNeeds: string;
  similarNeedSlugs: string;
  timelineSteps: string;
  builderUpdateText: string;
  builderUpdateAt: string;
  allowPublic: string;
  showTimeline: string;
  stage: string;
  problem: string;
  solution: string;
  demoUrl: string;
  readinessScore: string;
  wantsCount: string;
  testersCount: string;
  willingToPayCount: string;
  followerCount: string;
  commentCount: string;
  collectedAmount: string;

  type: string;
  campaignType: string;
  fundingModel: string;
  gift: string;
  makerRole: string;
  productId: string;
  needId: string;
  targetAmount: string;
  currentAmount: string;
  supporterCount: string;
  feePercent: string;
  paymentEnabled: string;
  enablePaymentsOnPublish: string;
  refundPolicy: string;
  deliveryDate: string;
  durationDays: string;
  allowOpenSupport: string;
  openSupportMinAmount: string;
  rewards: string;
  milestones: string;
  roadmap: string;
  faq: string;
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

const NEED_CATEGORIES = [...CONTENT_CATEGORIES];
const IDEA_CATEGORIES = [
  "ایده محصول",
  "اعتبارسنجی",
  "نمونه اولیه",
  "ابزار دیجیتال",
  "محصول فیزیکی",
  "خدمات",
  "آموزش",
  "سلامت",
  "خانه و سبک زندگی",
];
const IDEA_STAGE_OPTIONS = [
  "",
  "ایده خام",
  "اعتبارسنجی",
  "در حال ساخت",
  "راه‌حل پیشنهادی دارد",
  "محصول مرتبط دارد",
];



const EMPTY_DRAFT: Draft = {
  title: "",
  slug: "",
  summary: "",
  description: "",
  category: "",
  status: "pending_review",
  riskLevel: "low",
  ownerId: "",
  ownerName: "",
  coverImage: "",
  gallery: [],
  videoUrl: "",
  tags: "",
  badges: "",
  scheduledApprovalAt: "",
  publishedAt: "",
  reason: "",
  audience: "",
  currentSolution: "",
  currentSolutions: "[]",
  solutionStatus: "بدون راه‌حل",
  publicNeedBadge: "",
  expectedPrice: "",
  urgency: "",
  referenceUrl: "",
  relatedProducts: "[]",
  relatedProductSlugs: "",
  similarNeeds: "[]",
  similarNeedSlugs: "",
  timelineSteps: "[]",
  builderUpdateText: "",
  builderUpdateAt: "",
  allowPublic: "true",
  showTimeline: "true",
  stage: "",
  problem: "",
  solution: "",
  demoUrl: "",
  readinessScore: "",
  wantsCount: "0",
  testersCount: "0",
  willingToPayCount: "0",
  followerCount: "0",
  commentCount: "0",
  collectedAmount: "0",
  type: "hamrahi",
  campaignType: "pre-access",
  fundingModel: "all-or-nothing",
  gift: "",
  makerRole: "سازنده همراهی",
  productId: "",
  needId: "",
  targetAmount: "",
  currentAmount: "0",
  supporterCount: "0",
  feePercent: String(DEFAULT_CAMPAIGN_FEE_PERCENT),
  paymentEnabled: "false",
  enablePaymentsOnPublish: "true",
  refundPolicy: "",
  deliveryDate: "",
  durationDays: "30",
  allowOpenSupport: "false",
  openSupportMinAmount: "",
  rewards: "[]",
  milestones: "[]",
  roadmap: "[]",
  faq: "[]",
};

const ENTITY_COPY = {
  needs: {
    title: "مدیریت نیازها",
    singular: "نیاز",
    newLabel: "نیاز جدید به نام کاربر",
    badge: "مدیریت نیاز",
    description:
      "مرور، ساخت، ویرایش، تغییر مالک، زمان‌بندی تأیید، رسانه و حذف نیازها.",
    icon: Megaphone,
    createVerb: "ثبت نیاز",
    endpoint: "/api/admin/needs",
    emptyTitle: "نیاز به نام کاربر",
  },
  ideas: {
    title: "مسیر قدیمی ایده‌ها",
    singular: "نیاز",
    newLabel: "نیاز جدید به نام کاربر",
    badge: "مسیر قدیمی",
    description:
      "در این نسخه ادمین مفهوم مستقلی به نام ایده ندارد و مسیرهای قدیمی به جریان نیازها برمی‌گردند.",
    icon: Megaphone,
    createVerb: "ثبت نیاز",
    endpoint: "/api/admin/needs",
    emptyTitle: "نیاز به نام کاربر",
  },
  campaigns: {
    title: "مدیریت همراهی‌ها",
    singular: "همراهی",
    newLabel: "همراهی جدید به نام کاربر",
    badge: "مدیریت همراهی",
    description:
      "مرور، ساخت، ویرایش، تغییر مالک، زمان‌بندی تأیید، رسانه، هدف مالی و حذف همراهی‌ها.",
    icon: HeartHandshake,
    createVerb: "ثبت همراهی",
    endpoint: "/api/admin/campaigns",
    emptyTitle: "همراهی به نام کاربر",
  },
} as const;

function asList(value: string) {
  return value
    .split(/[،,\n]/g)
    .map((x) => x.trim())
    .filter(Boolean);
}

function JalaliAdminDateTime({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const parsed = value ? new Date(value) : null;
  const dateValue = parsed && !Number.isNaN(parsed.getTime()) ? parsed : undefined;
  const time = value.includes("T") ? value.split("T")[1]?.slice(0, 5) || "09:00" : "09:00";
  const pad = (number: number) => String(number).padStart(2, "0");
  const withDate = (next: DateObject | null) => {
    if (!next) return onChange("");
    const date = next.toDate();
    onChange(`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${time}`);
  };
  const withTime = (nextTime: string) => {
    if (!dateValue) return;
    onChange(`${dateValue.getFullYear()}-${pad(dateValue.getMonth() + 1)}-${pad(dateValue.getDate())}T${nextTime}`);
  };
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_120px]">
      <DatePicker value={dateValue} onChange={(next) => withDate(Array.isArray(next) ? next[0] ?? null : next)} calendar={persian} locale={persian_fa} format="YYYY/MM/DD" calendarPosition="bottom-right" editable={false} portal placeholder="انتخاب تاریخ شمسی" inputClass="h-11 w-full cursor-pointer rounded-2xl border border-slate-200 bg-white px-3 text-right text-sm font-bold outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" containerClassName="w-full" />
      <input type="time" value={time} onChange={(event) => withTime(event.target.value)} className="h-11 rounded-2xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-violet-300" />
    </div>
  );
}

function jsonText(value: unknown) {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value ?? [], null, 2);
  } catch {
    return "[]";
  }
}

type DraftJsonRow = Record<string, string | boolean | number | undefined>;

const DEFAULT_NEED_TIMELINE_DRAFT_ROWS: DraftJsonRow[] = [
  { title: "ثبت نیاز", date: "شروع مسیر", done: true },
  { title: "اعتبارسنجی با کاربران", date: "در انتظار مشارکت", done: false },
  { title: "جمع‌آوری حمایت و تستر", date: "در حال پیگیری", done: false },
  { title: "دعوت سازنده یا همراهی", date: "پس از رسیدن به شواهد کافی", done: false },
  { title: "ساخت نسخه اولیه محصول", date: "پس از شروع همراهی", done: false },
];

function defaultNeedTimelineDraftText() {
  return stringifyDraftRows(DEFAULT_NEED_TIMELINE_DRAFT_ROWS);
}

function parseDraftJsonRows(value: string): DraftJsonRow[] {
  const text = value.trim();
  if (!text || text === "[]") return [];
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      return parsed
        .map((row): DraftJsonRow | null => {
          if (typeof row === "string") return { title: row, description: row };
          if (typeof row !== "object" || row === null || Array.isArray(row)) return null;
          const next: DraftJsonRow = {};
          for (const [key, val] of Object.entries(row)) {
            if (typeof val === "boolean" || typeof val === "number") next[key] = val;
            else if (val != null) next[key] = String(val);
          }
          return next;
        })
        .filter((row): row is DraftJsonRow => row !== null);
    }
  } catch {}
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ title: line, description: line }));
}

function stringifyDraftRows(rows: DraftJsonRow[]) {
  const clean = rows
    .map((row) => {
      const next: DraftJsonRow = {};
      for (const [key, value] of Object.entries(row)) {
        if (typeof value === "boolean") next[key] = value;
        else if (typeof value === "number" && Number.isFinite(value)) next[key] = value;
        else if (typeof value === "string" && value.trim()) next[key] = value.trim();
      }
      return next;
    })
    .filter((row) => Object.keys(row).length > 0);
  return clean.length ? JSON.stringify(clean, null, 2) : "[]";
}

function relationDraftText(value: unknown, slugs?: string[], kind: "product" | "need" = "product") {
  const rows = parseDraftJsonRows(jsonText(value)).map((row) => {
    const slug = String(row.slug ?? "").trim();
    if (slug) return row;
    const raw = String(row.title ?? row.description ?? "").trim();
    if (!raw) return row;
    const [lineSlug, title, third] = raw.split("|").map((part) => part.trim());
    if (!lineSlug) return row;
    return kind === "need"
      ? { slug: lineSlug, title, support: third }
      : { slug: lineSlug, title, subtitle: third };
  });
  const seen = new Set(rows.map((row) => String(row.slug ?? "").trim()).filter(Boolean));
  for (const slug of slugs ?? []) {
    const cleanSlug = slug.trim();
    if (!cleanSlug || seen.has(cleanSlug)) continue;
    seen.add(cleanSlug);
    rows.push({ slug: cleanSlug });
  }
  return stringifyDraftRows(rows);
}

function commentsEntityType(entity: Entity) {
  if (entity === "campaigns") return "campaign";
  if (entity === "ideas") return "idea";
  return "need";
}

function contentAdminPath(entity: Entity) {
  return `/admin/${entity}`;
}

function contentPublicPath(entity: Entity, item: Pick<AdminContent, "id" | "slug">) {
  const slug = encodeURIComponent(item.slug || item.id);
  if (entity === "campaigns") return `/hamrahi/${slug}`;
  // Ideas currently share the public needs engine, so use /needs instead of a missing /ideas route.
  return `/needs/${slug}`;
}

function statusTone(
  status: string,
): "emerald" | "amber" | "rose" | "violet" | "slate" {
  if (["approved", "published"].includes(status)) return "emerald";
  if (["pending_review", "needs_edit", "draft"].includes(status))
    return "amber";
  if (["rejected", "removed"].includes(status)) return "rose";
  if (status === "paused") return "violet";
  return "slate";
}

function draftFromItem(item: AdminContent, entity: Entity): Draft {
  return {
    ...EMPTY_DRAFT,
    id: item.id,
    title: item.title ?? "",
    slug: item.slug ?? "",
    summary: item.summary ?? item.subtitle ?? "",
    description: item.description ?? "",
    category: item.category ?? "",
    status: item.status ?? "pending_review",
    riskLevel: item.riskLevel ?? "low",
    ownerId: item.ownerId ?? item.creatorId ?? "",
    ownerName: item.ownerName ?? item.creatorName ?? "",
    coverImage: item.coverImage ?? item.image ?? "",
    gallery: item.gallery ?? [],
    videoUrl: item.videoUrl ?? "",
    tags: (item.tags ?? []).join("، "),
    badges: (item.badges ?? []).join("، "),
    scheduledApprovalAt: toLocalInput(item.scheduledApprovalAt),
    publishedAt: toLocalInput(item.publishedAt),
    audience: item.audience ?? "",
    currentSolution: item.currentSolution ?? "",
    currentSolutions: jsonText(item.currentSolutions),
    solutionStatus: item.solutionStatus ?? "بدون راه‌حل",
    publicNeedBadge: item.publicNeedBadge ?? "",
    expectedPrice: String(item.expectedPrice ?? ""),
    urgency: item.urgency ?? "",
    referenceUrl: item.referenceUrl ?? "",
    relatedProducts: relationDraftText(item.relatedProducts, item.relatedProductSlugs, "product"),
    relatedProductSlugs: "",
    similarNeeds: relationDraftText(item.similarNeeds, item.similarNeedSlugs, "need"),
    similarNeedSlugs: "",
    timelineSteps: parseDraftJsonRows(jsonText(item.timelineSteps)).length ? jsonText(item.timelineSteps) : defaultNeedTimelineDraftText(),
    builderUpdateText: item.builderUpdateText ?? "",
    builderUpdateAt: toLocalInput(item.builderUpdateAt),
    allowPublic: String(item.allowPublic ?? true),
    showTimeline: String(item.showTimeline ?? true),
    stage: item.stage ?? (entity === "campaigns" ? "نمونه اولیه" : ""),
    problem: item.problem ?? "",
    solution: item.solution ?? "",
    demoUrl: item.demoUrl ?? "",
    readinessScore: String(item.readinessScore ?? ""),
    wantsCount: String(item.wantsCount ?? 0),
    testersCount: String(item.testersCount ?? 0),
    willingToPayCount: String(item.willingToPayCount ?? 0),
    followerCount: String(item.followerCount ?? 0),
    commentCount: String(item.commentCount ?? 0),
    collectedAmount: String(item.collectedAmount ?? 0),
    type: item.type ?? "hamrahi",
    campaignType: item.campaignType ?? "pre-access",
    fundingModel: item.fundingModel ?? "all-or-nothing",
    gift: item.gift ?? "",
    makerRole: item.makerRole ?? "سازنده همراهی",
    productId: item.productId ?? "",
    needId: item.needId ?? "",
    targetAmount: String(item.targetAmount ?? ""),
    currentAmount: String(item.currentAmount ?? 0),
    supporterCount: String(item.supporterCount ?? 0),
    feePercent: String(item.feePercent ?? DEFAULT_CAMPAIGN_FEE_PERCENT),
    paymentEnabled: String(item.paymentEnabled ?? false),
    enablePaymentsOnPublish: String(item.enablePaymentsOnPublish ?? true),
    refundPolicy: item.refundPolicy ?? "",
    deliveryDate: toLocalInput(item.deliveryDate),
    durationDays: String(item.durationDays ?? 30),
    allowOpenSupport: String(item.allowOpenSupport ?? false),
    openSupportMinAmount: String(item.openSupportMinAmount ?? ""),
    rewards: jsonText(item.rewards),
    milestones: jsonText(item.milestones),
    roadmap: jsonText(item.roadmap),
    faq: jsonText(item.faq),
  };
}

function payloadFromDraft(draft: Draft, entity: Entity) {
  const common = {
    ...draft,
    ownerId: draft.ownerId,
    creatorId: draft.ownerId,
    authorUserId: draft.ownerId,
    tags: asList(draft.tags),
    badges: asList(draft.badges),
    scheduledApprovalAt: localToIso(draft.scheduledApprovalAt),
    publishedAt: localToIso(draft.publishedAt),
    deliveryDate: localToIso(draft.deliveryDate),
    paymentEnabled: draft.paymentEnabled === "true",
    enablePaymentsOnPublish: draft.enablePaymentsOnPublish === "true",
  };
  if (entity === "ideas") {
    return {
      ...common,
      targetAudience: draft.audience,
      problemContext: draft.currentSolution,
      currentSolutions: draft.currentSolutions,
      relatedProducts: draft.relatedProducts,
      relatedProductSlugs: [],
      similarNeeds: draft.similarNeeds,
      similarNeedSlugs: [],
      timelineSteps: draft.timelineSteps,
      builderUpdateText: draft.builderUpdateText,
      builderUpdateAt: localToIso(draft.builderUpdateAt),
      allowPublic: draft.allowPublic === "true",
      contentKind: "idea",
    };
  }
  if (entity === "needs") {
    return {
      ...common,
      targetAudience: draft.audience,
      currentSolutions: draft.currentSolutions,
      relatedProducts: draft.relatedProducts,
      relatedProductSlugs: [],
      similarNeeds: draft.similarNeeds,
      similarNeedSlugs: [],
      timelineSteps: draft.timelineSteps,
      builderUpdateText: draft.builderUpdateText,
      allowPublic: draft.allowPublic === "true",
      showTimeline: draft.showTimeline === "true",
      contentKind: "need",
      publicNeedBadge: draft.publicNeedBadge.trim(),
    };
  }
  return common;
}

function Field({
  label,
  children,
  hint,
  error,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  error?: string;
}) {
  return (
    <label className="block" data-admin-field-error={error ? "true" : undefined}>
      <span className="mb-1.5 block text-xs font-black text-slate-500">
        {label}
      </span>
      {children}
      {error ? (
        <span className="mt-1.5 flex items-center gap-1 text-xs font-black leading-5 text-rose-600" role="alert">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {error}
        </span>
      ) : hint ? (
        <span className="mt-1 block text-xs font-bold leading-5 text-slate-400">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  type = "text",
  invalid = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  invalid?: boolean;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-invalid={invalid || undefined}
      className={cn("admin-input", invalid && "border-rose-300 ring-4 ring-rose-50")}
    />
  );
}

function TextArea({
  value,
  onChange,
  placeholder,
  rows = 4,
  invalid = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  invalid?: boolean;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn("admin-textarea", invalid && "border-rose-300 ring-4 ring-rose-50")}
    />
  );
}

function Select({
  value,
  onChange,
  children,
  invalid = false,
}: {
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  invalid?: boolean;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-invalid={invalid || undefined}
      className={cn("admin-select", invalid && "border-rose-300 ring-4 ring-rose-50")}
    >
      {children}
    </select>
  );
}

function numberFromUnknown(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number(value.replace(/[,،\s]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function itemNumber(item: AdminContent, ...keys: string[]) {
  for (const key of keys) {
    const direct = numberFromUnknown(
      (item as unknown as Record<string, unknown>)[key],
    );
    if (direct) return direct;
    const meta =
      item.metadata && typeof item.metadata === "object"
        ? (item.metadata as Record<string, unknown>)
        : null;
    const fromMeta = numberFromUnknown(meta?.[key]);
    if (fromMeta) return fromMeta;
    const stats =
      meta?.stats && typeof meta.stats === "object"
        ? (meta.stats as Record<string, unknown>)
        : null;
    const fromStats = numberFromUnknown(stats?.[key]);
    if (fromStats) return fromStats;
  }
  return 0;
}

function metricViews(item: AdminContent, entity: Entity) {
  const direct = itemNumber(
    item,
    "viewCount",
    "views",
    "view",
    "visitCount",
    "impressionCount",
    "impressions",
  );
  if (direct) return direct;
  if (entity === "campaigns")
    return (
      itemNumber(item, "supporterCount") +
      itemNumber(item, "discussionCount") * 3 +
      itemNumber(item, "updateCount") * 2
    );
  return (
    itemNumber(item, "wantsCount") +
    itemNumber(item, "followerCount") +
    itemNumber(item, "testersCount") +
    itemNumber(item, "discussionCount") * 2
  );
}

function metricPopularity(item: AdminContent, entity: Entity) {
  const direct = itemNumber(
    item,
    "popularityScore",
    "popularity",
    "reactionCount",
    "saveCount",
    "likes",
    "likeCount",
  );
  if (direct) return direct;
  if (entity === "campaigns")
    return (
      itemNumber(item, "supporterCount") * 4 +
      itemNumber(item, "currentAmount") / 100000 +
      itemNumber(item, "discussionCount") * 2
    );
  return (
    itemNumber(item, "wantsCount") * 4 +
    itemNumber(item, "followerCount") * 2 +
    itemNumber(item, "testersCount") * 2 +
    itemNumber(item, "willingToPayCount") * 3 +
    itemNumber(item, "discussionCount")
  );
}

function metricSupport(item: AdminContent, entity: Entity) {
  if (entity === "campaigns")
    return (
      itemNumber(item, "supporterCount") +
      itemNumber(item, "currentAmount") / 100000
    );
  return (
    itemNumber(item, "wantsCount") +
    itemNumber(item, "testersCount") +
    itemNumber(item, "willingToPayCount") +
    itemNumber(item, "followerCount")
  );
}

function metricDiscussion(item: AdminContent) {
  return itemNumber(item, "discussionCount", "commentCount", "comments");
}

function metricReady(item: AdminContent) {
  return itemNumber(item, "readinessScore", "growthScore", "score");
}

function sortOptionsFor(
  entity: Entity,
): { value: ContentSortKey; label: string; hint: string }[] {
  const common: { value: ContentSortKey; label: string; hint: string }[] = [
    { value: "newest", label: "جدیدترین", hint: "براساس زمان ثبت" },
    { value: "updated", label: "آخرین ویرایش", hint: "براساس آخرین تغییر" },
    {
      value: "most_viewed",
      label: "پربازدیدترین",
      hint: "براساس بازدید یا تخمین تعامل",
    },
    {
      value: "popular",
      label: "محبوب‌ترین",
      hint: "ترکیب دنبال‌کردن، خواستن، حمایت و گفتگو",
    },
    {
      value: "most_discussed",
      label: "پرگفت‌وگوترین",
      hint: "براساس تعداد گفتگو/کامنت",
    },
  ];
  if (entity === "campaigns") {
    return [
      ...common,
      {
        value: "most_supported",
        label: "بیشترین همراه",
        hint: "براساس تعداد همراهان",
      },
      {
        value: "most_funded",
        label: "بیشترین جذب مالی",
        hint: "براساس مبلغ جمع‌شده",
      },
    ];
  }
  if (entity === "ideas") {
    return [
      ...common,
      {
        value: "most_supported",
        label: "بیشترین علاقه‌مند",
        hint: "براساس خواهان/تستر/دنبال‌کننده",
      },
      {
        value: "most_ready",
        label: "آماده‌ترین ایده‌ها",
        hint: "براساس امتیاز آمادگی",
      },
    ];
  }
  return [
    ...common,
    {
      value: "most_supported",
      label: "بیشترین تقاضا",
      hint: "براساس خواهان/تستر/پرداخت‌پذیری",
    },
  ];
}

export function ContentAdminClient({
  entity,
  initialId,
  mode,
}: {
  entity: Entity;
  initialId?: string;
  mode?: "list" | "detail" | "edit";
}) {
  const copy = ENTITY_COPY[entity];
  const Icon = copy.icon;
  const router = useRouter();
  const viewMode = mode ?? (initialId ? "detail" : "list");
  const isListMode = viewMode === "list";
  const isDetailMode = viewMode === "detail";
  const adminBasePath = contentAdminPath(entity);
  const newFormHref = entity === "needs" || entity === "campaigns" ? `${adminBasePath}/new` : "";
  const [items, setItems] = useState<AdminContent[]>([]);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [draft, setDraft] = useState<Draft>(() => ({ ...EMPTY_DRAFT }));
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState<ContentSortKey>("updated");
  const [metricsSnapshotAt] = useState(() => Date.now());
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const debouncedQuery = useDebouncedValue(query.trim(), 300);
  const [selectedId, setSelectedId] = useState<string | undefined>(initialId);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<UploadSlot | null>(null);
  const [message, setMessage] = useState<{
    type: "ok" | "warning" | "error";
    text: string;
  } | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<AdminContent | null>(null);

  const filtered = items;
  const pageCount = Math.max(1, Math.ceil(total / CONTENT_PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagedItems = items;

  const metrics = useMemo(() => {
    const scheduled = items.filter(
      (item) =>
        item.scheduledApprovalAt &&
        new Date(item.scheduledApprovalAt).getTime() > metricsSnapshotAt,
    ).length;
    return {
      total: isListMode ? total : items.length,
      pending: items.filter((item) =>
        ["pending_review", "needs_edit", "draft"].includes(item.status),
      ).length,
      live: items.filter((item) =>
        ["approved", "published"].includes(item.status),
      ).length,
      scheduled,
    };
  }, [isListMode, items, metricsSnapshotAt, total]);

  async function readJson(res: Response) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok)
      throw new Error(data.error || data.message || "عملیات ناموفق بود.");
    return data;
  }

  async function load(signal?: AbortSignal) {
    setLoading(true);
    try {
      const detailId = selectedId || initialId;

      if (isListMode) {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("pageSize", String(CONTENT_PAGE_SIZE));
        params.set("sort", sort);
        if (debouncedQuery) params.set("q", debouncedQuery);
        if (status !== "all") params.set("status", status);
        if (entity === "ideas") params.set("contentKind", "idea");
        if (entity === "needs") params.set("contentKind", "need");

        const itemsRes = await fetch(`${copy.endpoint}?${params.toString()}`, { cache: "no-store", signal });
        const itemsJson = await readJson(itemsRes);
        if (signal?.aborted) return;
        const rows = (itemsJson.data ?? []) as AdminContent[];
        const nextTotal = Number(itemsJson.total ?? rows.length);
        setItems(rows);
        setTotal(nextTotal);
        const nextPageCount = Math.max(1, Math.ceil(nextTotal / CONTENT_PAGE_SIZE));
        if (page > nextPageCount) setPage(nextPageCount);
        setDraft({ ...EMPTY_DRAFT });
        return;
      }

      if (!detailId) {
        setItems([]);
        setTotal(0);
        return;
      }

      const requests: Promise<Response>[] = [
        fetch(`${copy.endpoint}/${encodeURIComponent(detailId)}`, { cache: "no-store", signal }),
      ];
      if (viewMode === "edit") {
        requests.push(fetch("/api/admin/content-users", { cache: "no-store", signal }));
      }
      const [detailRes, ownersRes] = await Promise.all(requests);
      const detailJson = await readJson(detailRes);
      const detailItem = (detailJson?.data ?? null) as AdminContent | null;
      const expectedKind = entity === "ideas" ? "idea" : entity === "needs" ? "need" : null;
      const kindMatches = !expectedKind || !detailItem || (detailItem.contentKind ?? "need") === expectedKind;
      const wanted = kindMatches ? detailItem : null;
      const ownersJson = ownersRes ? await readJson(ownersRes) : { data: [] };
      if (signal?.aborted) return;

      setItems(wanted ? [wanted] : []);
      setTotal(wanted ? 1 : 0);
      if (ownersRes) setOwners(ownersJson.data ?? []);
      if (wanted) {
        setDraft(draftFromItem(wanted, entity));
        setSelectedId(wanted.id);
      } else {
        setDraft({ ...EMPTY_DRAFT });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "خطا در دریافت داده‌ها",
      });
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  const loadKeyRef = useRef("");
  const loadKey = `${entity}:${initialId ?? ""}:${isListMode ? `${page}:${status}:${sort}:${debouncedQuery}` : viewMode}`;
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


  function startCreate() {
    setSelectedId(undefined);
    setDraft({
      ...EMPTY_DRAFT,
      stage:
        entity === "campaigns"
          ? "نمونه اولیه"
          : entity === "ideas"
            ? "ایده خام"
            : "",
    });
    setMessage(null);
  }

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function saveDraft() {
    setSaving(true);
    setMessage(null);
    try {
      const isEdit = Boolean(draft.id);
      const payload = payloadFromDraft(draft, entity) as Record<string, unknown>;
      if (isEdit && (entity === "needs" || entity === "ideas")) {
        delete payload.status;
        for (const key of ["wantsCount", "testersCount", "willingToPayCount", "followerCount", "commentCount", "collectedAmount"]) delete payload[key];
      }
      const res = await fetch(
        isEdit
          ? `${copy.endpoint}/${encodeURIComponent(draft.id!)}`
          : copy.endpoint,
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await readJson(res);
      const pendingApproval = Boolean(data?.data?.pendingApproval);
      setMessage({
        type: pendingApproval ? "warning" : "ok",
        text: data.message || (pendingApproval ? "تغییر حساس برای تأیید ادمین دوم ثبت شد." : "ذخیره شد."),
      });
      if (!pendingApproval) {
        const saved = data.data as AdminContent | undefined;
        if (saved) {
          setSelectedId(saved.id);
          setDraft(draftFromItem(saved, entity));
        }
        await load();
      }
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "ذخیره ناموفق بود.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function quickStatus(item: AdminContent, nextStatus: string, reason?: string) {
    setMessage(null);
    try {
      const res = await fetch(
        `${copy.endpoint}/${encodeURIComponent(item.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: nextStatus,
            reason: reason?.trim() || `تغییر سریع وضعیت به ${nextStatus}`,
          }),
        },
      );
      const data = await readJson(res);
      const pendingApproval = Boolean(data?.data?.pendingApproval);
      setMessage({
        type: pendingApproval ? "warning" : "ok",
        text: data.message || (pendingApproval ? "تغییر وضعیت برای تأیید ادمین دوم ثبت شد." : "وضعیت تغییر کرد."),
      });
      if (!pendingApproval) await load();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "تغییر وضعیت ناموفق بود.",
      });
    }
  }

  function requestDeleteItem(item: AdminContent) {
    setDeleteCandidate(item);
  }

  async function confirmDeleteItem() {
    const item = deleteCandidate;
    if (!item) return;
    setDeleteCandidate(null);
    setMessage(null);
    try {
      const res = await fetch(
        `${copy.endpoint}/${encodeURIComponent(item.id)}`,
        { method: "DELETE" },
      );
      const data = await readJson(res);
      const pendingApproval = Boolean(data?.data?.pendingApproval);
      setMessage({ type: pendingApproval ? "warning" : "ok", text: data.message || (pendingApproval ? "درخواست حذف برای تأیید دوم ثبت شد." : "حذف شد.") });
      if (!pendingApproval && draft.id === item.id) {
        setDraft({ ...EMPTY_DRAFT });
        router.push(adminBasePath);
        return;
      }
      await load();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "حذف ناموفق بود.",
      });
    }
  }


  async function upload(file: File, kind: UploadKind, usage: UploadUsage, slot: UploadSlot) {
    setUploading(slot);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      fd.append("usage", usage);
      fd.append("title", draft.title || file.name);
      fd.append("altText", draft.title || file.name);
      if (draft.id) {
        fd.append("entityType", commentsEntityType(entity));
        fd.append("entityId", draft.id);
      }
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = await readJson(res);
      return data as { id?: string; url: string; name: string; kind?: string; usage?: string };
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "آپلود ناموفق بود.",
      });
      return null;
    } finally {
      setUploading(null);
    }
  }

  async function uploadCover(file?: File) {
    if (!file) return;
    const data = await upload(file, "image", "cover", "cover");
    if (!data) return;
    set("coverImage", data.url);
  }

  async function uploadGallery(files?: FileList | null) {
    if (!files?.length) return;
    const currentGallery = draft.gallery;
    const added: GalleryItem[] = [];
    for (const file of Array.from(files)) {
       
      const data = await upload(file, "image", "gallery", "gallery");
      if (data)
        added.push({
          src: data.url,
          title: data.name,
          alt: draft.title || data.name,
          type: "image",
        });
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


  async function deleteMediaByUrl(url: string, label = "رسانه") {
    const cleanUrl = url.trim();
    if (!cleanUrl) return true;
    setMessage(null);
    try {
      const res = await fetch("/api/admin/media", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: cleanUrl, mode: "hard", reason: `حذف ${label} از فرم ${copy.singular}` }),
      });
      const data = await readJson(res);
      if (data?.message) setMessage({ type: "ok", text: `${data.message} برای ثبت حذف از رکورد، ذخیره تغییرات را بزن.` });
      return true;
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "حذف رسانه ناموفق بود.",
      });
      return false;
    }
  }

  const selectedItem =
    items.find((item) => item.id === selectedId || item.slug === selectedId) ??
    items.find((item) => item.id === draft.id);

  if (isListMode) {
    return (
      <div className="space-y-4">
        <AdminConfirmDialog
          open={Boolean(deleteCandidate)}
          title={`حذف ${copy.singular}`}
          description={deleteCandidate ? `${copy.singular} «${deleteCandidate.title}» به بایگانی منتقل شود؟ حذف دائمی فقط از بایگانی و با مجوز مدیر کل انجام می‌شود.` : ""}
          confirmLabel={`حذف ${copy.singular}`}
          onCancel={() => setDeleteCandidate(null)}
          onConfirm={confirmDeleteItem}
        />
        <PageHeader
          title={copy.title}
          description={`این صفحه فقط لیست ${copy.singular}ها را نشان می‌دهد. برای مشاهده کامل یا ویرایش، وارد صفحه جزئیات همان مورد شو.`}
          badge={copy.badge}
          action={
            <div className="flex flex-wrap gap-2">
              {newFormHref ? (
                <Link href={newFormHref} className="admin-soft-link bg-violet-700 text-white ring-violet-700 hover:bg-violet-800">
                  <Plus className="h-4 w-4" /> {copy.createVerb}
                </Link>
              ) : null}
              <Button variant="secondary" onClick={() => void load()} disabled={loading}>
                <RefreshCw className="h-4 w-4" /> به‌روزرسانی
              </Button>
            </div>
          }
        />
        {entity === "campaigns" ? <PermissionNotice critical /> : null}
        {message ? (
          <ToastNotice message={message} onClose={() => setMessage(null)} />
        ) : null}

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-4">
          <MetricCard title={`کل ${copy.singular}ها`} value={metrics.total} icon={<Icon className="h-5 w-5" />} />
          <MetricCard title="در صف بررسی" value={metrics.pending} tone="amber" icon={<AlertTriangle className="h-5 w-5" />} />
          <MetricCard title="تأیید/منتشر شده" value={metrics.live} tone="emerald" icon={<CheckCircle2 className="h-5 w-5" />} />
          <MetricCard title="زمان‌بندی‌شده" value={metrics.scheduled} tone="violet" icon={<CalendarClock className="h-5 w-5" />} />
        </div>

        <Card className="overflow-visible">
          <div className="border-b border-slate-100 bg-white p-4">
            <label className="relative block min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                placeholder={`جستجو در ${copy.singular}، مالک، دسته یا slug…`}
                className="admin-search-input"
              />
            </label>
          </div>
          <div className="flex flex-col gap-3 bg-slate-50/70 p-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="grid w-full gap-3 sm:grid-cols-2 xl:max-w-[620px]">
              <ContentStatusFilter value={status} onChange={(value) => { setStatus(value); setPage(1); }} />
              <ContentSortFilter entity={entity} value={sort} onChange={(value) => { setSort(value); setPage(1); }} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="slate">صفحه {safePage.toLocaleString("fa-IR")} از {pageCount.toLocaleString("fa-IR")}</Badge>
              <Button
                variant="secondary"
                type="button"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                  setSort("updated");
                  setPage(1);
                }}
              >
                پاک‌کردن فیلترها
              </Button>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
            <div>
              <p className="text-sm font-black text-slate-950">لیست {copy.singular}ها</p>
              <p className="mt-1 text-xs font-bold text-slate-400">برای مشاهده کامل، ویرایش محتوا و مدیریت گفت‌وگو وارد صفحه جزئیات شو.</p>
            </div>
            <Badge tone="violet">{total.toLocaleString("fa-IR")} نتیجه</Badge>
          </div>
          <div className={cn(entity === "needs" || entity === "campaigns" ? "bg-slate-50/45 p-4" : "divide-y divide-slate-100")}>
            {loading ? (
              <LoadingRows />
            ) : filtered.length === 0 ? (
              <EmptyList singular={copy.singular} />
            ) : entity === "needs" || entity === "campaigns" ? (
              <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                {pagedItems.map((item) => (
                  <ContentGridCard
                    key={item.id}
                    item={item}
                    entity={entity}
                    onStatus={quickStatus}
                    onDelete={requestDeleteItem}
                  />
                ))}
              </div>
            ) : (
              pagedItems.map((item) => (
                <ContentRow
                  key={item.id}
                  item={item}
                  entity={entity}
                  onStatus={quickStatus}
                  onDelete={requestDeleteItem}
                />
              ))
            )}
          </div>
          {!loading ? (
            <AdminPagination
              page={safePage}
              total={total}
              pageSize={CONTENT_PAGE_SIZE}
              disabled={loading}
              onPageChange={setPage}
            />
          ) : null}
        </Card>
      </div>
    );
  }

  if (loading && !selectedItem) {
    return (
      <div className="space-y-4">
        <PageHeader title={`جزئیات ${copy.singular}`} description="در حال دریافت اطلاعات…" badge={copy.badge} />
        <Card><LoadingRows /></Card>
      </div>
    );
  }

  if (!selectedItem && !draft.id) {
    return (
      <div className="space-y-4">
        <PageHeader
          title={`${copy.singular} پیدا نشد`}
          description="شناسه واردشده در لیست این موجودیت پیدا نشد."
          badge={copy.badge}
          back={{ href: adminBasePath, label: "بازگشت به لیست" }}
        />
        {message ? <ToastNotice message={message} onClose={() => setMessage(null)} /> : null}
      </div>
    );
  }

  const current = selectedItem ?? ({ ...draft, entity } as unknown as AdminContent);
  const publicPath = contentPublicPath(entity, current);
  const pristineDraft = selectedItem ? draftFromItem(selectedItem, entity) : null;
  const hasDraftChanges = !draft.id || !pristineDraft || JSON.stringify(draft) !== JSON.stringify(pristineDraft);

  if (isDetailMode) {
    return (
      <div className="space-y-4">
        <AdminConfirmDialog
          open={Boolean(deleteCandidate)}
          title={`حذف ${copy.singular}`}
          description={deleteCandidate ? `${copy.singular} «${deleteCandidate.title}» به بایگانی منتقل شود؟ حذف دائمی فقط از بایگانی و با مجوز مدیر کل انجام می‌شود.` : ""}
          confirmLabel={`حذف ${copy.singular}`}
          onCancel={() => setDeleteCandidate(null)}
          onConfirm={confirmDeleteItem}
        />
        <PageHeader
          title={`بررسی ${copy.singular}`}
          description={entity === "ideas" ? "اول مسئله، راه‌حل، شواهد اعتبارسنجی و مرحله بلوغ را بررسی کن؛ ویرایش محتوا در Workspace مستقل انجام می‌شود." : entity === "needs" ? "اول واقعی‌بودن مسئله، مخاطب، راه‌حل‌های فعلی و سیگنال‌های تقاضا را بررسی کن؛ ویرایش محتوا در Workspace مستقل انجام می‌شود." : entity === "campaigns" ? "اول هدف مالی، سطح‌های همراهی، وضعیت پرداخت و اعتماد سازنده را بررسی کن؛ ویرایش محتوا و ساختار همراهی در صفحه جدا انجام می‌شود." : "نمای خواندنی محتوا برای بررسی سریع؛ ویرایش در صفحه مستقل انجام می‌شود."}
          badge={copy.badge}
          back={{ href: adminBasePath, label: "بازگشت به لیست" }}
          action={
            <div className="flex flex-wrap gap-2">
              <Link href={`${adminBasePath}/${encodeURIComponent(current.id)}/edit`} className="admin-soft-link bg-violet-700 text-white ring-violet-700 hover:bg-violet-800 hover:text-white"><Pencil className="h-4 w-4" /> ویرایش</Link>
              {["approved", "published"].includes(current.status) ? <Link href={publicPath} target="_blank" className="admin-soft-link">مشاهده عمومی</Link> : null}
              <Button variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4" /> به‌روزرسانی</Button>
            </div>
          }
        />
        {message ? <ToastNotice message={message} onClose={() => setMessage(null)} /> : null}
        {entity === "needs" || entity === "ideas" ? (
          <NeedIdeaReviewDetail item={current} entity={entity} onStatus={quickStatus} onDelete={requestDeleteItem} />
        ) : (
          <>
            <ContentDetailPreview item={current} entity={entity} />
            <Card className="p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div><p className="text-sm font-black text-slate-950">اقدام‌های مدیریتی</p><p className="mt-1 text-xs font-bold text-slate-500">تغییر وضعیت و حذف از این بخش انجام می‌شود؛ برای تغییر محتوا از دکمه ویرایش استفاده کن.</p></div>
                <div className="flex flex-wrap justify-end gap-2"><SmartContentActions item={current} onStatus={quickStatus} /><Button size="sm" variant="danger" onClick={() => requestDeleteItem(current)}><Trash2 className="h-4 w-4" /> حذف</Button></div>
              </div>
            </Card>
          </>
        )}
        <AdminInlineComments
          entityType={commentsEntityType(entity)}
          entityId={current.id}
          entityTitle={current.title}
          onRowsChange={({ count }) => {
            setItems((prev) => prev.map((item) => item.id === current.id ? { ...item, discussionCount: count, commentCount: count } : item));
            set("commentCount", String(count));
          }}
        />
      </div>
    );
  }


  return (
    <div className="space-y-4">
      <PageHeader
        title={`ویرایش ${copy.singular}`}
        description={entity === "campaigns" ? "این صفحه فقط برای ویرایش محتوای همراهی است؛ تصمیم‌های انتشار و مالی را از صفحه بررسی انجام بده." : "این صفحه فقط برای ویرایش محتواست؛ لیست و جزئیات هرکدام صفحه جدا دارند."}
        badge={copy.badge}
        back={{ href: `${adminBasePath}/${encodeURIComponent(current.id)}`, label: "بازگشت به جزئیات" }}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={adminBasePath} className="admin-soft-link">لیست {copy.singular}ها</Link>
            <Button variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4" /> به‌روزرسانی</Button>
          </div>
        }
      />
      {entity === "campaigns" ? <PermissionNotice critical /> : null}
      {message ? <ToastNotice message={message} onClose={() => setMessage(null)} /> : null}
      {entity === "needs" || entity === "ideas" ? (
        <NeedIdeaEditor
          entity={entity}
          draft={draft}
          setDraft={setDraft}
          set={set}
          owners={owners}
          selectedItem={selectedItem}
          saving={saving}
          uploading={uploading}
          onSave={saveDraft}
          onCancel={() => router.push(`${adminBasePath}/${encodeURIComponent(current.id)}`)}
          onUploadCover={uploadCover}
          onUploadGallery={uploadGallery}
          onUploadVideo={uploadVideo}
          onDeleteMediaUrl={deleteMediaByUrl}
          hasChanges={hasDraftChanges}
        />
      ) : (
        <Editor
          entity={entity}
          draft={draft}
          setDraft={setDraft}
          set={set}
          owners={owners}
          selectedItem={selectedItem}
          saving={saving}
          uploading={uploading}
          onSave={saveDraft}
          onCreate={startCreate}
          onUploadCover={uploadCover}
          onUploadGallery={uploadGallery}
          onUploadVideo={uploadVideo}
          onDeleteMediaUrl={deleteMediaByUrl}
          showCreateAction={false}
          showComments={false}
          hasChanges={hasDraftChanges}
        />
      )}
    </div>
  );
}


type AdminNeedConnection = {
  kind: "product" | "campaign";
  slug: string;
  title: string;
  subtitle: string;
  status: string;
  statusLabel: string;
  isPublic: boolean;
  ownerName?: string | null;
  canManage?: boolean;
};

type AdminNeedConnectionsResponse = {
  products?: AdminNeedConnection[];
  campaigns?: AdminNeedConnection[];
  connectedProducts?: AdminNeedConnection[];
  connectedCampaigns?: AdminNeedConnection[];
};

function AdminNeedConnections({ needSlug, entity = "needs" }: { needSlug: string; entity?: "needs" | "ideas" }) {
  const entityLabel = entity === "ideas" ? "ایده" : "نیاز";
  const [data, setData] = useState<AdminNeedConnectionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [disconnectCandidate, setDisconnectCandidate] = useState<AdminNeedConnection | null>(null);

  async function loadConnections() {
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/needs/${encodeURIComponent(needSlug)}/connections`, { cache: "no-store", credentials: "include" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.message || "دریافت ارتباط‌های نیاز ناموفق بود.");
      setData(body);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "دریافت ارتباط‌های نیاز ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => scheduleEffectTask(loadConnections), [needSlug]);

  async function updateConnection(item: AdminNeedConnection, method: "POST" | "DELETE") {
    if (busyKey) return;
    const key = `${method}-${item.kind}-${item.slug}`;
    setBusyKey(key);
    setMessage(null);
    try {
      const response = await fetch(`/api/needs/${encodeURIComponent(needSlug)}/connections`, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: item.kind, entitySlug: item.slug }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.message || "عملیات ناموفق بود.");
      setMessage(body?.message || (method === "POST" ? "مورد به نیاز اضافه شد." : "مورد از نیاز جدا شد."));
      await loadConnections();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "عملیات ناموفق بود.");
    } finally {
      setBusyKey("");
    }
  }

  const connected = [...(data?.connectedCampaigns ?? []), ...(data?.connectedProducts ?? [])];
  const normalizedQuery = query.trim().toLocaleLowerCase("fa-IR");
  const available = [...(data?.campaigns ?? []), ...(data?.products ?? [])]
    .filter((item) => !normalizedQuery || [item.title, item.subtitle, item.slug, item.ownerName].filter(Boolean).some((value) => String(value).toLocaleLowerCase("fa-IR").includes(normalizedQuery)))
    .slice(0, 24);

  function editHref(item: AdminNeedConnection) {
    return item.kind === "product"
      ? `/admin/products/${encodeURIComponent(item.slug)}/edit`
      : `/admin/campaigns/${encodeURIComponent(item.slug)}/edit`;
  }

  function publicHref(item: AdminNeedConnection) {
    return item.kind === "product"
      ? `/products/${encodeURIComponent(item.slug)}`
      : `/hamrahi/${encodeURIComponent(item.slug)}`;
  }

  function renderItem(item: AdminNeedConnection, connectedMode: boolean) {
    const isBusy = busyKey.endsWith(`-${item.kind}-${item.slug}`);
    return (
      <article key={`${connectedMode ? "connected" : "available"}-${item.kind}-${item.slug}`} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
            {item.kind === "product" ? <Package className="h-4.5 w-4.5" /> : <Rocket className="h-4.5 w-4.5" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-sm font-black text-slate-950">{item.title}</p>
              <Badge tone={item.isPublic ? "emerald" : "amber"}>{item.statusLabel}</Badge>
            </div>
            <p className="mt-1 line-clamp-2 text-[11px] font-bold leading-5 text-slate-500">{item.subtitle}</p>
            <p className="mt-1 text-[10px] font-bold text-slate-400">{item.ownerName ? `مالک: ${item.ownerName} · ` : ""}{item.slug}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {connectedMode ? (
            <>
              <Link href={editHref(item)} className="admin-soft-link"><Pencil className="h-3.5 w-3.5" /> ویرایش</Link>
              {item.isPublic ? <Link href={publicHref(item)} target="_blank" className="admin-soft-link"><ExternalLink className="h-3.5 w-3.5" /> مشاهده</Link> : null}
              <Button size="sm" variant="danger" disabled={Boolean(busyKey)} onClick={() => setDisconnectCandidate(item)}>{isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />} جدا کردن</Button>
            </>
          ) : (
            <Button size="sm" disabled={Boolean(busyKey)} onClick={() => void updateConnection(item, "POST")}>{isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} افزودن به نیاز</Button>
          )}
        </div>
      </article>
    );
  }

  return (
    <Card className="space-y-5 p-5">
      <AdminConfirmDialog
        open={Boolean(disconnectCandidate)}
        title={`جدا کردن ارتباط ${entityLabel}`}
        description={disconnectCandidate ? `«${disconnectCandidate.title}» از ${entityLabel} جدا شود؟ خود محصول یا همراهی حذف نخواهد شد.` : ""}
        confirmLabel="جدا کردن"
        onCancel={() => setDisconnectCandidate(null)}
        onConfirm={async () => { const item = disconnectCandidate; if (!item) return; setDisconnectCandidate(null); await updateConnection(item, "DELETE"); }}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2"><Link2 className="h-5 w-5 text-violet-700" /><h2 className="text-base font-black text-slate-950">محصول‌ها و همراهی‌های {entityLabel}</h2></div>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">این روابط برای فهم مسیر تبدیل {entityLabel} به اقدام واقعی‌اند؛ ادمین می‌تواند مورد موجود را اضافه یا ارتباط را جدا کند.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/campaigns/new" className="admin-soft-link"><Rocket className="h-4 w-4" /> همراهی جدید</Link>
          <Link href="/admin/products/new" className="admin-soft-link"><Package className="h-4 w-4" /> محصول جدید</Link>
          <Button variant="secondary" size="sm" onClick={() => void loadConnections()} disabled={loading}><RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> به‌روزرسانی</Button>
        </div>
      </div>

      {message ? <div className="rounded-2xl border border-violet-100 bg-violet-50 px-4 py-3 text-xs font-black leading-6 text-violet-700">{message}</div> : null}

      {loading ? <div className="grid min-h-32 place-items-center rounded-2xl border border-dashed border-violet-200 bg-violet-50/30"><Loader2 className="h-6 w-6 animate-spin text-violet-700" /></div> : (
        <>
          <div>
            <p className="mb-3 text-xs font-black text-slate-700">موارد متصل</p>
            {connected.length ? <div className="grid gap-3 xl:grid-cols-2">{connected.map((item) => renderItem(item, true))}</div> : <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs font-bold text-slate-500">هنوز محصول یا همراهی‌ای به این {entityLabel} اضافه نشده است.</p>}
          </div>

          <div className="border-t border-slate-100 pt-5">
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-black text-slate-700">افزودن مورد موجود</p>
              <div className="relative w-full sm:max-w-sm"><Search className="absolute right-3 top-3 h-4 w-4 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجوی محصول، همراهی یا مالک…" className="h-10 w-full rounded-2xl border border-slate-200 bg-white pr-9 pl-3 text-xs font-bold outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" /></div>
            </div>
            {available.length ? <div className="grid gap-3 xl:grid-cols-2">{available.map((item) => renderItem(item, false))}</div> : <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs font-bold text-slate-500">مورد قابل افزودنی پیدا نشد.</p>}
          </div>
        </>
      )}
    </Card>
  );
}


function ContentDetailPreview({
  item,
  entity,
}: {
  item: AdminContent;
  entity: Entity;
}) {
  const copy = ENTITY_COPY[entity];
  const fallbackIcon =
    entity === "campaigns"
      ? HeartHandshake
      : entity === "ideas"
        ? Lightbulb
        : Megaphone;
  const cover = item.coverImage || item.image;
  const gallery = Array.isArray(item.gallery) ? item.gallery : [];
  const targetAmount = itemNumber(item, "targetAmount");
  const currentAmount = itemNumber(item, "currentAmount", "collectedAmount");
  const percent = targetAmount ? Math.min(100, Math.round((currentAmount / targetAmount) * 100)) : 0;
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="overflow-hidden">
        <div className="relative min-h-[260px] bg-slate-950">
          {cover ? (
            <RuntimeImage src={cover} alt={item.title} className="h-[320px] w-full object-cover opacity-95" />
          ) : (
            <div className="h-[320px]">
              <EntityFallbackIcon entity={entity} icon={fallbackIcon} />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
          <div className="absolute bottom-0 right-0 left-0 p-5 text-white">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <StatusBadge status={item.status} />
              <Badge tone={statusTone(item.status)}>{item.riskLevel || "ریسک ثبت نشده"}</Badge>
              {item.category ? <Badge tone="violet">{item.category}</Badge> : null}
            </div>
            <h1 className="text-2xl font-black leading-10 md:text-3xl">{item.title}</h1>
            <p className="mt-3 max-w-3xl text-sm font-bold leading-7 text-white/80">
              {item.summary || item.subtitle || copy.emptyTitle}
            </p>
          </div>
        </div>
        <div className="space-y-5 p-5">
          <ContentStatPills item={item} entity={entity} />
          <div className="grid gap-3 md:grid-cols-3">
            <OwnerInfoTile item={item} />
            <InfoTile title="مرحله" value={item.stage || item.statusLabel || item.status || "—"} />
            <InfoTile title="آخرین تغییر" value={item.updatedAtFa || item.publishedAtFa || item.createdAtFa || "—"} />
          </div>
          <div className="rounded-[1.5rem] bg-slate-50 p-4 ring-1 ring-slate-100">
            <p className="text-xs font-black text-slate-400">توضیحات کامل</p>
            <p className="mt-2 whitespace-pre-wrap text-sm font-bold leading-8 text-slate-700">
              {item.description || "توضیحی ثبت نشده است."}
            </p>
          </div>
          {entity !== "campaigns" ? (
            <div className="space-y-3">
              <div className="grid gap-3 md:grid-cols-2">
                <InfoTile title="مخاطب / مسئله" value={item.audience || item.problem || "—"} multiline />
                <InfoTile title="راه‌حل / وضعیت فعلی" value={item.solution || item.currentSolution || item.solutionStatus || "—"} multiline />
                <InfoTile title="قیمت/بودجه مورد انتظار" value={item.expectedPrice == null || item.expectedPrice === "" ? "—" : formatMoneyInput(item.expectedPrice)} />
                <InfoTile title="لینک مرجع/دمو" value={item.demoUrl || item.referenceUrl || "—"} />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <InfoTile title="راه‌حل‌های فعلی کاربران" value={jsonText(item.currentSolutions)} multiline />
                <InfoTile title="مسیر اختصاصی نیاز" value={jsonText(item.timelineSteps)} multiline />
                <InfoTile title="محصولات مرتبط" value={(item.relatedProductSlugs ?? []).join("، ") || jsonText(item.relatedProducts)} multiline />
                <InfoTile title="نیازهای مشابه" value={(item.similarNeedSlugs ?? []).join("، ") || jsonText(item.similarNeeds)} multiline />
              </div>
              {item.builderUpdateText ? (
                <InfoTile title="آخرین آپدیت سازنده" value={`${item.builderUpdateText}${item.builderUpdateAt ? `\n${item.builderUpdateAt}` : ""}`} multiline />
              ) : null}
            </div>
          ) : (
            <div className="space-y-3 rounded-[1.5rem] bg-emerald-50/70 p-4 ring-1 ring-emerald-100">
              <div className="grid gap-3 md:grid-cols-3">
                <InfoTile title="هدف مالی" value={targetAmount ? `${targetAmount.toLocaleString("fa-IR")} تومان` : "—"} />
                <InfoTile title="جذب‌شده" value={currentAmount ? `${currentAmount.toLocaleString("fa-IR")} تومان` : "—"} />
                <InfoTile title="همراهان" value={String(item.supporterCount || "—")} />
              </div>
              {targetAmount ? (
                <div>
                  <div className="h-3 overflow-hidden rounded-full bg-white ring-1 ring-emerald-100">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${percent}%` }} />
                  </div>
                  <p className="mt-2 text-xs font-black text-emerald-700">{percent.toLocaleString("fa-IR")}٪ از هدف همراهی</p>
                </div>
              ) : null}
            </div>
          )}
          {item.videoUrl ? (
            <div className="rounded-[1.5rem] bg-slate-950 p-3">
              <ContentVideoPlayer src={item.videoUrl} title={item.title} />
            </div>
          ) : null}
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="p-4">
          <p className="text-sm font-black text-slate-950">نمای صاحب محتوا</p>
          <p className="mt-2 text-xs font-bold leading-6 text-slate-500">
            این خلاصه برای ادمین همان دیدی را می‌دهد که صاحب نیاز، ایده یا همراهی در صفحه خودش نیاز دارد ببیند.
          </p>
          <div className="mt-4 grid gap-2">
            <InfoTile title="شناسه" value={item.id} />
            <InfoTile title="Slug" value={item.slug || "—"} />
            {entity !== "campaigns" ? <InfoTile title="رتبه واقعی نیاز" value={item.rank || "—"} /> : null}
            <InfoTile title="انتشار" value={item.publishedAtFa || item.createdAtFa || "—"} />
            <InfoTile title="گفت‌وگو" value={`${metricDiscussion(item).toLocaleString("fa-IR")} پیام`} />
          </div>
        </Card>
        {gallery.length ? (
          <Card className="p-4">
            <p className="text-sm font-black text-slate-950">گالری رسانه‌ها</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {gallery.slice(0, 6).map((media) => (
                <div key={media.src} className="overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-100">
                  <RuntimeImage src={media.src} alt={media.alt || item.title} className="h-24 w-full object-cover" />
                </div>
              ))}
            </div>
          </Card>
        ) : null}
        {item.tags?.length ? (
          <Card className="p-4">
            <p className="text-sm font-black text-slate-950">تگ‌ها</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {item.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

function OwnerInfoTile({ item }: { item: AdminContent }) {
  const name = item.ownerName || item.creatorName || "—";
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-100">
      <p className="text-[11px] font-black text-slate-400">مالک</p>
      <div className="mt-2 flex min-w-0 items-center gap-2">
        <UserAvatar
          avatar={item.ownerAvatar}
          name={name}
          className="h-9 w-9 shrink-0 rounded-full text-xs ring-2 ring-violet-100"
          imgClassName="h-full w-full object-cover"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-black text-slate-800">{name}</p>
          {item.ownerPhone ? <p className="truncate text-[11px] font-bold text-slate-400">{item.ownerPhone}</p> : null}
        </div>
      </div>
    </div>
  );
}

function InfoTile({
  title,
  value,
  multiline = false,
}: {
  title: string;
  value: ReactNode;
  multiline?: boolean;
}) {
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-100">
      <p className="text-[11px] font-black text-slate-400">{title}</p>
      <p className={cn("mt-1 text-sm font-black text-slate-800", multiline ? "whitespace-pre-wrap leading-7" : "truncate")}>
        {value}
      </p>
    </div>
  );
}

function MetricCard({
  title,
  value,
  tone = "slate",
  icon,
}: {
  title: string;
  value: ReactNode;
  tone?: "violet" | "emerald" | "amber" | "rose" | "slate";
  icon?: ReactNode;
}) {
  const tones = {
    violet: "bg-violet-50 text-violet-700 ring-violet-100",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    rose: "bg-rose-50 text-rose-700 ring-rose-100",
    slate: "bg-slate-50 text-slate-700 ring-slate-100",
  };
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black text-slate-500">{title}</p>
          <div className="mt-2 text-2xl font-black text-slate-950">{value}</div>
        </div>
        <div
          className={[
            "grid h-10 w-10 place-items-center rounded-2xl ring-1",
            tones[tone],
          ].join(" ")}
        >
          {icon}
        </div>
      </div>
    </Card>
  );
}

function ContentRow({
  item,
  entity,
  onStatus,
  onDelete,
}: {
  item: AdminContent;
  entity: Entity;
  onStatus: (item: AdminContent, nextStatus: string, reason?: string) => void | Promise<void>;
  onDelete: (item: AdminContent) => void | Promise<void>;
}) {
  const primaryMetric =
    entity === "campaigns"
      ? itemNumber(item, "supporterCount")
      : metricSupport(item, entity);
  const fallbackIcon =
    entity === "campaigns"
      ? HeartHandshake
      : entity === "ideas"
        ? Lightbulb
        : Megaphone;
  const publicPath = contentPublicPath(entity, item);
  const detailPath = `${contentAdminPath(entity)}/${encodeURIComponent(item.id)}`;
  const isLive = item.status === "approved" || item.status === "published";
  const toneIcon =
    entity === "campaigns"
      ? "from-emerald-500 to-teal-500"
      : entity === "ideas"
        ? "from-fuchsia-500 to-violet-600"
        : "from-violet-600 to-indigo-600";
  return (
    <article className="group relative overflow-hidden bg-white transition hover:bg-violet-50/25">
      <div className="absolute inset-y-5 right-0 w-1 rounded-l-full bg-violet-600 opacity-0 transition group-hover:opacity-100" />
      <div className="grid min-w-0 gap-3 p-3 sm:grid-cols-[112px_minmax(0,1fr)] sm:gap-4 sm:p-4 lg:grid-cols-[116px_minmax(0,1fr)] lg:p-5">
        <Link
          href={detailPath}
          className="group/media relative block h-36 min-w-0 overflow-hidden rounded-[1.4rem] bg-slate-100 text-right ring-1 ring-slate-100 transition hover:ring-violet-200 sm:h-auto sm:min-h-[116px] sm:rounded-[1.75rem]"
        >
          {item.coverImage || item.image ? (
            <RuntimeImage
              src={item.coverImage || item.image}
              alt={item.title}
              className="h-full min-h-[116px] w-full object-cover transition duration-300 group-hover/media:scale-105"
            />
          ) : (
            <EntityFallbackIcon entity={entity} icon={fallbackIcon} />
          )}
          <span
            className={cn(
              "absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg shadow-violet-200 ring-1 ring-white/50",
              toneIcon,
            )}
          >
            {entity === "campaigns" ? (
              <HeartHandshake className="h-5 w-5" />
            ) : entity === "ideas" ? (
              <Lightbulb className="h-5 w-5" />
            ) : (
              <Megaphone className="h-5 w-5" />
            )}
          </span>
        </Link>

        <div className="min-w-0 max-w-full rounded-[1.4rem] border border-slate-100 bg-white/80 p-3 shadow-[0_14px_40px_rgba(15,23,42,0.04)] transition group-hover:border-violet-100 group-hover:shadow-[0_20px_60px_rgba(124,58,237,0.10)] sm:rounded-[1.75rem] sm:p-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <StatusBadge status={item.status} />
                <Badge tone={statusTone(item.status)}>{item.riskLevel || "ریسک ثبت نشده"}</Badge>
                {item.scheduledApprovalAt ? (
                  <Badge tone="violet">
                    <CalendarClock className="h-3.5 w-3.5" /> زمان‌بندی
                  </Badge>
                ) : null}
                {isLive ? <Badge tone="emerald">قابل مشاهده</Badge> : null}
              </div>
              <Link
                href={detailPath}
                className="block max-w-full break-words text-right text-base font-black leading-7 text-slate-950 transition hover:text-violet-700 sm:text-lg sm:leading-8"
              >
                {item.title}
              </Link>
              <p className="mt-1 line-clamp-2 max-w-4xl text-sm font-bold leading-7 text-slate-500">
                {item.summary || item.subtitle || item.description || "خلاصه‌ای ثبت نشده است."}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 xl:justify-end">
              <Link href={detailPath} className="admin-soft-link min-h-10 justify-center px-3 text-xs">
                <Eye className="h-4 w-4" /> جزئیات
              </Link>
            </div>
          </div>

          <ContentStatPills item={item} entity={entity} />

          <div className="mt-4 flex min-w-0 flex-col gap-3 border-t border-slate-100 pt-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="grid min-w-0 gap-2 text-[11px] font-black text-slate-400 sm:grid-cols-2 xl:grid-cols-4">
              <span className="rounded-2xl bg-slate-50 px-3 py-2">مالک: {item.ownerName || item.creatorName || "—"}</span>
              <span className="rounded-2xl bg-slate-50 px-3 py-2">دسته: {item.category || "بدون دسته"}</span>
              <span className="rounded-2xl bg-slate-50 px-3 py-2">آپدیت: {item.updatedAtFa || item.publishedAtFa || "—"}</span>
              <span className="rounded-2xl bg-slate-50 px-3 py-2">
                {primaryMetric ? primaryMetric.toLocaleString("fa-IR") : "۰"} {entity === "campaigns" ? "همراه" : "تعامل"}
              </span>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2 xl:justify-end">
              <SmartContentActions item={item} onStatus={onStatus} />
              <Button size="sm" variant="danger" onClick={() => onDelete(item)}>
                <Trash2 className="h-4 w-4" /> حذف
              </Button>
              <Link
                href={publicPath}
                target="_blank"
                className="inline-flex min-h-9 items-center justify-center rounded-2xl bg-white px-3 text-xs font-black text-violet-700 ring-1 ring-violet-100 transition hover:bg-violet-50 hover:text-violet-900"
              >
                مشاهده عمومی
              </Link>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function ContentGridCard({
  item,
  entity,
  onStatus,
  onDelete,
}: {
  item: AdminContent;
  entity: Entity;
  onStatus: (item: AdminContent, nextStatus: string, reason?: string) => void | Promise<void>;
  onDelete: (item: AdminContent) => void | Promise<void>;
}) {
  const fallbackIcon = entity === "campaigns" ? HeartHandshake : Megaphone;
  const detailPath = `${contentAdminPath(entity)}/${encodeURIComponent(item.id)}`;
  const publicPath = contentPublicPath(entity, item);
  const cover = item.coverImage || item.image;
  const live = item.status === "approved" || item.status === "published";
  const meta = [
    { label: "مالک", value: item.ownerName || item.creatorName || "—" },
    { label: "دسته", value: item.category || "بدون دسته" },
    { label: entity === "campaigns" ? "هدف" : "به‌روزرسانی", value: entity === "campaigns" ? `${Number(item.targetAmount || 0).toLocaleString("fa-IR")} تومان` : item.updatedAtFa || item.publishedAtFa || "—" },
    { label: entity === "campaigns" ? "همراه" : "تعامل", value: `${(entity === "campaigns" ? itemNumber(item, "supporterCount") : metricSupport(item, entity)).toLocaleString("fa-IR")}` },
  ];
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[2rem] border border-slate-100 bg-white shadow-[0_18px_50px_rgba(15,23,42,0.06)] transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_22px_60px_rgba(124,58,237,0.10)]">
      <Link href={detailPath} className="relative block overflow-hidden bg-slate-100">
        {cover ? (
          <RuntimeImage src={cover} alt={item.title} className="h-44 w-full object-cover transition duration-300 group-hover:scale-[1.02]" />
        ) : (
          <div className="h-44">
            <EntityFallbackIcon entity={entity} icon={fallbackIcon} />
          </div>
        )}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-4">
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={item.status} />
            {item.scheduledApprovalAt ? <Badge tone="violet"><CalendarClock className="h-3.5 w-3.5" /> زمان‌بندی</Badge> : null}
          </div>
          {live ? <Badge tone="emerald">قابل مشاهده</Badge> : null}
        </div>
      </Link>

      <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
        <div className="min-w-0">
          <Link href={detailPath} className="line-clamp-2 block text-lg font-black leading-8 text-slate-950 transition hover:text-violet-700">{item.title}</Link>
          <p className="mt-2 line-clamp-3 text-sm font-bold leading-7 text-slate-500">{item.summary || item.subtitle || item.description || (entity === "campaigns" ? "معرفی کوتاهی برای همراهی ثبت نشده است." : "خلاصه‌ای ثبت نشده است.")}</p>
        </div>

        <ContentStatPills item={item} entity={entity} />

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {meta.map((entry) => (
            <div key={entry.label} className="rounded-2xl bg-slate-50 px-3 py-2.5 ring-1 ring-slate-100">
              <p className="text-[11px] font-black text-slate-400">{entry.label}</p>
              <p className="mt-1 break-words text-xs font-black text-slate-700 [overflow-wrap:anywhere]">{entry.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={detailPath} className="admin-soft-link bg-violet-700 text-white ring-violet-700 hover:bg-violet-800 hover:text-white"><Eye className="h-4 w-4" /> بررسی</Link>
          {live ? <Link href={publicPath} target="_blank" className="admin-soft-link"><ExternalLink className="h-4 w-4" /> مشاهده عمومی</Link> : null}
        </div>

        <div className="mt-4 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap gap-2">
            <SmartContentActions item={item} onStatus={onStatus} />
            <Button size="sm" variant="danger" onClick={() => onDelete(item)}>
              <Trash2 className="h-4 w-4" /> حذف
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}

function EntityFallbackIcon({
  entity,
  icon: Icon,
}: {
  entity: Entity;
  icon: typeof Megaphone;
}) {
  const tone =
    entity === "campaigns"
      ? "from-emerald-500 via-teal-500 to-cyan-500"
      : entity === "ideas"
        ? "from-amber-400 via-orange-500 to-rose-500"
        : "from-violet-600 via-fuchsia-600 to-indigo-600";
  return (
    <div
      className={`grid h-24 place-items-center bg-gradient-to-br ${tone} text-white`}
    >
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/18 shadow-[0_20px_50px_rgba(15,23,42,0.25)] ring-1 ring-white/25 backdrop-blur">
        <Icon className="h-7 w-7" />
      </div>
    </div>
  );
}

function ContentStatPills({
  item,
  entity,
}: {
  item: AdminContent;
  entity: Entity;
}) {
  const views = metricViews(item, entity);
  const popularity = metricPopularity(item, entity);
  const discussions = metricDiscussion(item);
  const support = metricSupport(item, entity);
  const funded =
    entity === "campaigns"
      ? itemNumber(item, "currentAmount", "collectedAmount")
      : 0;
  const ready = entity === "ideas" ? metricReady(item) : 0;
  const pills = [
    {
      key: "rank",
      label: "رتبه",
      value: item.rank || "—",
      icon: BarChart3,
      show: entity !== "campaigns" && Boolean(item.rank && item.rank !== "—"),
    },
    {
      key: "views",
      label: "بازدید",
      value: views,
      icon: Eye,
      show: Boolean(views),
    },
    {
      key: "popular",
      label: "محبوبیت",
      value: popularity,
      icon: Flame,
      show: Boolean(popularity),
    },
    {
      key: "discussion",
      label: "گفت‌وگو",
      value: discussions,
      icon: MessageCircle,
      show: Boolean(discussions),
    },
    {
      key: "support",
      label: entity === "campaigns" ? "همراه" : "تقاضا",
      value: support,
      icon: Users,
      show: Boolean(support),
    },
    {
      key: "funded",
      label: "جذب",
      value: funded,
      icon: BarChart3,
      show: Boolean(funded),
    },
    {
      key: "ready",
      label: "آمادگی",
      value: ready,
      icon: Star,
      show: Boolean(ready),
    },
  ]
    .filter((x) => x.show)
    .slice(0, 4);
  if (!pills.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {pills.map((pill) => {
        const Icon = pill.icon;
        return (
          <span
            key={pill.key}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-50 px-2.5 py-1 text-[11px] font-black text-slate-500 ring-1 ring-slate-100"
          >
            <Icon className="h-3.5 w-3.5 text-violet-500" />
            {typeof pill.value === "number" ? pill.value.toLocaleString("fa-IR") : pill.value} {pill.label}
          </span>
        );
      })}
    </div>
  );
}

function ToastNotice({
  message,
  onClose,
}: {
  message: { type: "ok" | "warning" | "error"; text: string };
  onClose: () => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, 4200);
    return () => window.clearTimeout(timer);
  }, [message.text, onClose]);
  const ok = message.type === "ok";
  const warning = message.type === "warning";
  return (
    <div
      className="admin-toast fixed bottom-6 left-6 z-[80] max-w-[calc(100vw-3rem)] sm:max-w-md"
      role="status"
      aria-live="polite"
    >
      <div
        className={cn(
          "flex items-start gap-3 rounded-[1.25rem] border bg-white/95 p-4 text-sm font-black shadow-[0_24px_70px_rgba(15,23,42,0.18)] backdrop-blur-xl",
          ok
            ? "border-emerald-100 text-emerald-800"
            : warning
              ? "border-amber-100 text-amber-800"
              : "border-rose-100 text-rose-800",
        )}
      >
        <span
          className={cn(
            "grid h-9 w-9 shrink-0 place-items-center rounded-2xl",
            ok
              ? "bg-emerald-50 text-emerald-600"
              : warning
                ? "bg-amber-50 text-amber-600"
                : "bg-rose-50 text-rose-600",
          )}
        >
          {ok ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : (
            <AlertTriangle className="h-5 w-5" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-400">
            {ok ? "عملیات موفق" : warning ? "در انتظار تأیید" : "خطا در عملیات"}
          </p>
          <p className="mt-1 leading-6 text-slate-800">{message.text}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function ContentStatusFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const options = [
    { value: "all", label: "همه وضعیت‌ها" },
    ...REVIEW_STATUS_OPTIONS.map(([statusValue, label]) => ({
      value: statusValue,
      label,
    })),
  ];
  return (
    <FilterSelect
      label="فیلتر وضعیت"
      value={value}
      onChange={onChange}
      options={options}
      className="w-full sm:w-[260px]"
    />
  );
}

function ContentSortFilter({
  entity,
  value,
  onChange,
}: {
  entity: Entity;
  value: ContentSortKey;
  onChange: (value: ContentSortKey) => void;
}) {
  const options = sortOptionsFor(entity).map((option) => ({
    value: option.value,
    label: option.label,
  }));
  const selected = sortOptionsFor(entity).find(
    (option) => option.value === value,
  );
  return (
    <div>
      <FilterSelect
        label="مرتب‌سازی موجودیت"
        value={value}
        onChange={(next) => onChange(next as ContentSortKey)}
        options={options}
        className="w-full"
      />
      {selected?.hint ? (
        <p className="mt-1 text-[11px] font-bold leading-5 text-slate-400">
          {selected.hint}
        </p>
      ) : null}
    </div>
  );
}

function SmartContentActions({
  item,
  onStatus,
  onRequestCorrection,
}: {
  item: AdminContent;
  onStatus: (item: AdminContent, nextStatus: string, reason?: string) => void | Promise<void>;
  onRequestCorrection?: () => void;
}) {
  const isLive = item.status === "approved" || item.status === "published";
  const isRemoved = item.status === "removed";
  if (isRemoved)
    return (
      <Button
        size="sm"
        variant="warning"
        onClick={() => onStatus(item, "pending_review")}
      >
        بازگشت به بررسی
      </Button>
    );
  if (isLive) {
    return (
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          size="sm"
          variant="info"
          onClick={() => onStatus(item, "paused")}
        >
          توقف
        </Button>
        <Button
          size="sm"
          variant="danger"
          onClick={() => onStatus(item, "rejected")}
        >
          رد
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button
        size="sm"
        variant="success"
        onClick={() => onStatus(item, "approved")}
      >
        تأیید
      </Button>
      {item.status !== "needs_edit" ? (
        <Button
          size="sm"
          variant="warning"
          onClick={() => onRequestCorrection ? onRequestCorrection() : onStatus(item, "needs_edit")}
        >
          نیازمند اصلاح
        </Button>
      ) : null}
      {item.status !== "paused" ? (
        <Button
          size="sm"
          variant="info"
          onClick={() => onStatus(item, "paused")}
        >
          توقف
        </Button>
      ) : null}
    </div>
  );
}

function LoadingRows() {
  return (
    <div className="grid place-items-center p-12 text-center text-sm font-black text-slate-500">
      <Loader2 className="mb-3 h-6 w-6 animate-spin text-violet-700" />
      در حال دریافت داده‌های واقعی…
    </div>
  );
}

function EmptyList({ singular }: { singular: string }) {
  return (
    <div className="grid place-items-center p-12 text-center">
      <p className="text-base font-black text-slate-950">
        فعلاً {singular}ی پیدا نشد
      </p>
      <p className="mt-2 text-sm font-bold text-slate-500">
        فیلترها را پاک کن یا مرتب‌سازی را تغییر بده.
      </p>
    </div>
  );
}

type NeedIdeaEditorWorkspace = "core" | "evidence" | "media" | "relations" | "governance" | "advanced";
type NeedIdeaReviewTab = "overview" | "evidence" | "relations" | "media" | "technical";

function needIdeaEditorWorkspaces(entity: "needs" | "ideas"): Array<{ id: NeedIdeaEditorWorkspace; label: string; hint: string; icon: LucideIcon }> {
  if (entity === "ideas") {
    return [
      { id: "core", label: "هویت و مسئله", hint: "عنوان، دسته، مخاطب و مسئله‌ای که ایده حل می‌کند", icon: Lightbulb },
      { id: "evidence", label: "راه‌حل و اعتبارسنجی", hint: "راه‌حل پیشنهادی، مرحله ساخت و شواهد اعتبارسنجی", icon: ClipboardList },
      { id: "media", label: "رسانه و دمو", hint: "کاور، گالری، ویدیو و لینک دمو", icon: Images },
      { id: "relations", label: "روابط و مسیر", hint: "نیازهای مشابه، محصولات/همراهی‌ها و مسیر تبدیل", icon: GitBranch },
      { id: "governance", label: "بررسی و انتشار", hint: "مالک، ریسک، زمان‌بندی و دسترسی عمومی", icon: ShieldCheck },
      { id: "advanced", label: "پیشرفته", hint: "Slug، تگ‌ها، نشان‌ها و اطلاعات کم‌کاربرد", icon: SlidersHorizontal },
    ];
  }
  return [
    { id: "core", label: "مسئله و مخاطب", hint: "عنوان، دسته، زمینه مسئله و مخاطب واقعی نیاز", icon: Megaphone },
    { id: "evidence", label: "شواهد و راه‌حل‌های فعلی", hint: "راه‌حل‌های فعلی، فوریت و انتظار از راه‌حل خوب", icon: ClipboardList },
    { id: "media", label: "رسانه و مرجع", hint: "کاور، گالری، ویدیو و لینک مرجع", icon: Images },
    { id: "relations", label: "روابط و مسیر", hint: "نیازهای مشابه، محصولات/همراهی‌ها و مسیر تبدیل", icon: GitBranch },
    { id: "governance", label: "بررسی و انتشار", hint: "مالک، ریسک، زمان‌بندی و دسترسی عمومی", icon: ShieldCheck },
    { id: "advanced", label: "پیشرفته", hint: "Slug، تگ‌ها، نشان‌ها و تنظیمات کم‌کاربرد", icon: SlidersHorizontal },
  ];
}

function AdminConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/35 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <div className="w-full max-w-md rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-[0_30px_100px_rgba(15,23,42,.24)]" role="dialog" aria-modal="true" aria-labelledby="admin-confirm-title">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-100"><AlertTriangle className="h-5 w-5" /></span>
          <div>
            <h2 id="admin-confirm-title" className="text-base font-black text-slate-950">{title}</h2>
            <p className="mt-2 text-sm font-bold leading-7 text-slate-500">{description}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="secondary" onClick={onCancel} autoFocus className="sm:flex-1">انصراف</Button>
          <Button variant="danger" onClick={() => void onConfirm()} className="sm:flex-1"><Trash2 className="h-4 w-4" /> {confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}

function WorkspaceSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="admin-content-workspace-section">
      <div className="mb-4 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-black text-slate-950">{title}</h3>
        {description ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function NeedIdeaEditor({
  entity,
  draft,
  setDraft,
  set,
  owners,
  selectedItem,
  saving,
  uploading,
  onSave,
  onCancel,
  onUploadCover,
  onUploadGallery,
  onUploadVideo,
  onDeleteMediaUrl,
  hasChanges,
}: {
  entity: "needs" | "ideas";
  draft: Draft;
  setDraft: (next: Draft | ((prev: Draft) => Draft)) => void;
  set: <K extends keyof Draft>(key: K, value: Draft[K]) => void;
  owners: Owner[];
  selectedItem?: AdminContent;
  saving: boolean;
  uploading: UploadSlot | null;
  onSave: () => void;
  onCancel: () => void;
  onUploadCover: (file?: File) => void;
  onUploadGallery: (files?: FileList | null) => void;
  onUploadVideo: (file?: File) => void;
  onDeleteMediaUrl: (url: string, label?: string) => Promise<boolean>;
  hasChanges: boolean;
}) {
  const copy = ENTITY_COPY[entity];
  const workspaces = needIdeaEditorWorkspaces(entity);
  const [activeWorkspace, setActiveWorkspace] = useState<NeedIdeaEditorWorkspace>("core");
  const [showValidation, setShowValidation] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [manualCoverOpen, setManualCoverOpen] = useState(false);
  const [manualGalleryOpen, setManualGalleryOpen] = useState(false);
  const [manualGalleryUrls, setManualGalleryUrls] = useState("");
  const [manualVideoOpen, setManualVideoOpen] = useState(false);
  const [mediaDeleteCandidate, setMediaDeleteCandidate] = useState<{ kind: "cover" | "gallery" | "gallery-cover" | "video"; src: string } | null>(null);

  const selectedOwner = owners.find((owner) => owner.id === draft.ownerId);
  const displayedOwnerAvatar = selectedOwner?.avatar ?? selectedItem?.ownerAvatar ?? null;
  const validationErrors = {
    ownerId: draft.id || draft.ownerId.trim() ? "" : `مالک ${copy.singular} را انتخاب کن.`,
    title: draft.title.trim() ? "" : `عنوان ${copy.singular} الزامی است.`,
    category: draft.category.trim() ? "" : "دسته‌بندی الزامی است.",
    description: draft.description.trim() ? "" : entity === "ideas" ? "توضیح ایده الزامی است." : "زمینه و تجربه مسئله الزامی است.",
    problem: draft.problem.trim() ? "" : entity === "ideas" ? "مسئله‌ای که ایده حل می‌کند الزامی است." : "صورت مسئله نیاز الزامی است.",
    solution: entity === "ideas" && !draft.solution.trim() ? "راه‌حل پیشنهادی ایده الزامی است." : "",
  };
  const validationErrorCount = Object.values(validationErrors).filter(Boolean).length;
  const workspaceErrorCounts: Partial<Record<NeedIdeaEditorWorkspace, number>> = {
    core: [validationErrors.title, validationErrors.category, validationErrors.description, validationErrors.problem].filter(Boolean).length,
    evidence: validationErrors.solution ? 1 : 0,
    governance: validationErrors.ownerId ? 1 : 0,
  };
  const baselineDraft = selectedItem ? draftFromItem(selectedItem, entity) : null;
  const changeLabels: Partial<Record<keyof Draft, string>> = {
    title: "عنوان", slug: "Slug", summary: "خلاصه", description: "توضیحات", category: "دسته‌بندی", ownerId: "مالک", ownerName: "نام مالک",
    riskLevel: "ریسک", scheduledApprovalAt: "زمان‌بندی تأیید", publishedAt: "تاریخ انتشار", audience: "مخاطب", problem: "صورت مسئله",
    solution: "راه‌حل/انتظار", currentSolution: "زمینه راه‌حل فعلی", currentSolutions: "راه‌حل‌های فعلی", solutionStatus: "وضعیت راه‌حل", publicNeedBadge: "برچسب نمایشی نیاز",
    expectedPrice: "قیمت مورد انتظار", urgency: "فوریت", referenceUrl: "لینک مرجع", demoUrl: "دمو", readinessScore: "آمادگی", stage: "مرحله",
    coverImage: "کاور", gallery: "گالری", videoUrl: "ویدیو", similarNeeds: "نیازهای مشابه", timelineSteps: "مسیر", builderUpdateText: "آپدیت سازنده",
    allowPublic: "نمایش عمومی", showTimeline: "نمایش مسیر", tags: "تگ‌ها", badges: "نشان‌ها", reason: "یادداشت Audit",
  };
  const changedFields = baselineDraft
    ? (Object.keys(draft) as Array<keyof Draft>).filter((key) => key !== "reason" && JSON.stringify(draft[key]) !== JSON.stringify(baselineDraft[key]))
    : [];
  const changedFieldLabels = changedFields.map((key) => changeLabels[key] ?? String(key));
  const qualityChecks = entity === "ideas"
    ? [draft.title.trim(), draft.category.trim(), draft.description.trim(), draft.problem.trim(), draft.solution.trim(), draft.ownerId.trim(), draft.stage.trim(), draft.coverImage || draft.demoUrl]
    : [draft.title.trim(), draft.category.trim(), draft.description.trim(), draft.problem.trim(), draft.ownerId.trim(), draft.audience.trim(), parseDraftJsonRows(draft.currentSolutions).length > 0, draft.coverImage || draft.referenceUrl];
  const completeness = Math.round((qualityChecks.filter(Boolean).length / qualityChecks.length) * 100);

  useEffect(() => {
    if (!hasChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasChanges]);

  function handleSave() {
    if (validationErrorCount) {
      setShowValidation(true);
      if (workspaceErrorCounts.core) setActiveWorkspace("core");
      else if (workspaceErrorCounts.evidence) setActiveWorkspace("evidence");
      else setActiveWorkspace("governance");
      window.requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-admin-field-error='true']")?.scrollIntoView({ behavior: "smooth", block: "center" }));
      return;
    }
    setShowValidation(false);
    onSave();
  }

  function handleCancel() {
    if (hasChanges) setLeaveConfirmOpen(true);
    else onCancel();
  }

  function addManualGalleryUrls() {
    const urls = parseMediaUrls(manualGalleryUrls);
    if (!urls.length) return;
    set("gallery", appendGalleryUrls(draft.gallery, urls, draft.title || "تصویر گالری"));
    setManualGalleryUrls("");
    setManualGalleryOpen(false);
  }

  async function confirmMediaRemoval() {
    const candidate = mediaDeleteCandidate;
    if (!candidate) return;
    setMediaDeleteCandidate(null);
    if (candidate.kind === "gallery-cover") {
      set("gallery", draft.gallery.filter((item) => item.src !== candidate.src));
      return;
    }
    const deleted = await onDeleteMediaUrl(candidate.src, candidate.kind === "cover" ? "کاور" : candidate.kind === "video" ? "ویدیو" : "تصویر گالری");
    if (!deleted) return;
    if (candidate.kind === "cover") {
      setDraft((prev) => ({ ...prev, coverImage: "", gallery: prev.gallery.filter((item) => item.src !== candidate.src) }));
    } else if (candidate.kind === "video") set("videoUrl", "");
    else set("gallery", draft.gallery.filter((item) => item.src !== candidate.src));
  }

  const systemSignals = selectedItem ? [
    { label: "خواهان", value: itemNumber(selectedItem, "wantsCount") },
    { label: "تستر", value: itemNumber(selectedItem, "testersCount") },
    { label: "پرداخت‌پذیر", value: itemNumber(selectedItem, "willingToPayCount") },
    { label: "دنبال‌کننده", value: itemNumber(selectedItem, "followerCount") },
  ] : [];

  return (
    <Card className="admin-content-editor-shell overflow-visible">
      <AdminConfirmDialog
        open={leaveConfirmOpen}
        title="تغییرات ذخیره نشده‌اند"
        description={`اگر از ویرایش ${copy.singular} خارج شوی، تغییرات این نوبت از دست می‌روند.`}
        confirmLabel="خروج بدون ذخیره"
        onCancel={() => setLeaveConfirmOpen(false)}
        onConfirm={() => { setLeaveConfirmOpen(false); onCancel(); }}
      />
      <AdminConfirmDialog
        open={Boolean(mediaDeleteCandidate)}
        title="حذف رسانه"
        description={mediaDeleteCandidate?.kind === "gallery-cover" ? "این تصویر هم‌اکنون کاور است؛ فقط از گالری جدا می‌شود و کاور حفظ خواهد شد." : "این رسانه حذف شود؟ اگر فایل در Blob رواج باشد، حذف فایل نیز انجام می‌شود."}
        confirmLabel="حذف رسانه"
        onCancel={() => setMediaDeleteCandidate(null)}
        onConfirm={confirmMediaRemoval}
      />

      <div className="border-b border-slate-100 bg-slate-50/80 p-4">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
          <div>
            <p className="text-xs font-black text-violet-700">ویرایش {copy.singular}</p>
            <h2 className="mt-1 text-xl font-black text-slate-950">{draft.title || copy.emptyTitle}</h2>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">برای یک اصلاح مشخص، مستقیم وارد همان Workspace شو؛ ویرایش محتوا و تصمیم انتشار دو کار جدا هستند.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={draft.status} />
            <button type="button" onClick={handleCancel} className="ravaj-back-link"><ArrowRight className="h-4 w-4" aria-hidden="true" /> بازگشت به بررسی</button>
          </div>
        </div>
      </div>

      <div className="grid items-start gap-4 p-4 xl:grid-cols-[220px_minmax(0,1fr)_310px]">
        <nav className="admin-content-editor-nav xl:sticky xl:top-4" aria-label={`بخش‌های ویرایش ${copy.singular}`}>
          <div className="admin-content-editor-nav-track">
            {workspaces.map((workspace) => {
              const Icon = workspace.icon;
              const selected = activeWorkspace === workspace.id;
              const errorCount = workspaceErrorCounts[workspace.id] ?? 0;
              return (
                <button key={workspace.id} type="button" onClick={() => setActiveWorkspace(workspace.id)} aria-current={selected ? "page" : undefined} className={cn("admin-content-editor-nav-item", selected && "admin-content-editor-nav-item-active")}>
                  <span className="admin-content-editor-nav-icon"><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-black">{workspace.label}</span><span className="mt-0.5 hidden text-xs font-bold leading-5 text-slate-400 xl:block">{workspace.hint}</span></span>
                  {errorCount ? <span className="grid h-6 min-w-6 place-items-center rounded-full bg-rose-50 px-1.5 text-xs font-black text-rose-600 ring-1 ring-rose-100">{errorCount.toLocaleString("fa-IR")}</span> : null}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="admin-content-editor-workspace min-w-0">
          <div className="admin-content-editor-workspace-intro">
            <p className="text-xs font-black text-violet-700">{workspaces.find((item) => item.id === activeWorkspace)?.label}</p>
            <p className="mt-1 text-sm font-bold leading-7 text-slate-500">{workspaces.find((item) => item.id === activeWorkspace)?.hint}</p>
          </div>

          {activeWorkspace === "core" ? (
            <WorkspaceSection title={entity === "ideas" ? "هویت و مسئله ایده" : "تعریف مسئله و مخاطب"} description={entity === "ideas" ? "ایده را با مسئله‌ای که حل می‌کند تعریف کن؛ نه با جزئیات اجرایی پراکنده." : "نیاز باید قبل از هر راه‌حل، مسئله واقعی و زمینه تجربه کاربر را روشن کند."}>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label={`عنوان ${copy.singular}`} error={showValidation ? validationErrors.title : ""}><TextInput value={draft.title} invalid={showValidation && Boolean(validationErrors.title)} onChange={(v) => set("title", v)} /></Field>
                <Field label="دسته‌بندی" error={showValidation ? validationErrors.category : ""}><Select value={draft.category} invalid={showValidation && Boolean(validationErrors.category)} onChange={(v) => set("category", v)}><option value="">انتخاب دسته…</option>{(entity === "ideas" ? IDEA_CATEGORIES : NEED_CATEGORIES).map((category) => <option key={category} value={category}>{category}</option>)}</Select></Field>
                <Field label="مخاطب هدف"><TextInput value={draft.audience} onChange={(v) => set("audience", v)} placeholder="چه کسی و در چه موقعیتی با این مسئله روبه‌روست؟" /></Field>
                {entity === "needs" ? (
                  <div className="md:col-span-2 space-y-3 rounded-2xl border border-violet-200 bg-violet-50/45 p-4">
                    <Field label="برچسب نمایشی نیاز (اختیاری)" hint="این برچسب فقط توسط ادمین تعیین می‌شود؛ اگر خالی باشد روی صفحه نیاز نمایش داده نمی‌شود.">
                      <TextInput value={draft.publicNeedBadge} onChange={(value) => set("publicNeedBadge", value.slice(0, 48))} placeholder="مثلاً در انتظار سازنده" />
                    </Field>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {draft.publicNeedBadge.trim() ? (
                        <span className="inline-flex items-center rounded-full border border-orange-100 bg-orange-50 px-3 py-1.5 text-xs font-black text-orange-600">{draft.publicNeedBadge.trim()}</span>
                      ) : <span className="text-xs font-bold text-slate-500">بدون برچسب عمومی</span>}
                      <button type="button" disabled={!draft.publicNeedBadge} onClick={() => set("publicNeedBadge", "")} className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-black text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40">حذف برچسب</button>
                    </div>
                  </div>
                ) : null}
                {entity === "ideas" ? <Field label="مرحله ساخت"><Select value={draft.stage} onChange={(v) => set("stage", v)}>{IDEA_STAGE_OPTIONS.map((stage) => <option key={stage} value={stage}>{stage || "بدون مرحله"}</option>)}</Select></Field> : null}
              </div>
              <div className="mt-3 space-y-3">
                <Field label="خلاصه / زیرعنوان"><TextInput value={draft.summary} onChange={(v) => set("summary", v)} placeholder="یک جمله کوتاه برای فهم سریع موضوع" /></Field>
                <Field label={entity === "ideas" ? "توضیح ایده" : "زمینه و تجربه مسئله"} error={showValidation ? validationErrors.description : ""}><TextArea value={draft.description} invalid={showValidation && Boolean(validationErrors.description)} onChange={(v) => set("description", v)} rows={6} /></Field>
                <Field label={entity === "ideas" ? "مسئله‌ای که ایده حل می‌کند" : "صورت مسئله کوتاه و دقیق"} error={showValidation ? validationErrors.problem : ""} hint={entity === "needs" ? "مسئله را بدون پیشنهاد محصول یا راه‌حل نهایی تعریف کن." : undefined}><TextArea value={draft.problem} invalid={showValidation && Boolean(validationErrors.problem)} onChange={(v) => set("problem", v)} rows={4} /></Field>
              </div>
            </WorkspaceSection>
          ) : null}

          {activeWorkspace === "evidence" ? (
            <WorkspaceSection title={entity === "ideas" ? "راه‌حل و اعتبارسنجی" : "شواهد و راه‌حل‌های فعلی"} description={entity === "ideas" ? "اینجا ادمین می‌سنجد ایده فقط یک ادعاست یا مسئله، راه‌حل و نشانه‌های اعتبارسنجی با هم سازگارند." : "هدف این بخش فهم رفتار فعلی کاربران و شدت نیاز است؛ نه طراحی محصول به جای سازنده."}>
              {entity === "ideas" ? (
                <div className="space-y-3">
                  <Field label="راه‌حل پیشنهادی" error={showValidation ? validationErrors.solution : ""}><TextArea value={draft.solution} invalid={showValidation && Boolean(validationErrors.solution)} onChange={(v) => set("solution", v)} rows={4} /></Field>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label="وضعیت راه‌حل"><Select value={draft.solutionStatus} onChange={(v) => set("solutionStatus", v)}>{["بدون راه‌حل", "راه‌حل دستی دارد", "در حال ساخت", "محصول مرتبط دارد"].map((value) => <option key={value} value={value}>{value}</option>)}</Select></Field>
                    <Field label="امتیاز آمادگی" hint="۰ تا ۱۰۰؛ این عدد تصمیم ادمین را جایگزین نمی‌کند."><TextInput value={draft.readinessScore} onChange={(v) => set("readinessScore", v.replace(/[^0-9]/g, "").slice(0, 3))} placeholder="0 تا 100" /></Field>
                    <Field label="قیمت مورد انتظار"><MoneyInput value={draft.expectedPrice} onValueChange={(v) => set("expectedPrice", v)} className="admin-input" /></Field>
                    <Field label="فوریت"><TextInput value={draft.urgency} onChange={(v) => set("urgency", v)} placeholder="بالا، متوسط، پایین" /></Field>
                  </div>
                  <Field label="زمینه / راه‌حل فعلی"><TextArea value={draft.currentSolution} onChange={(v) => set("currentSolution", v)} rows={3} /></Field>
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="فوریت"><Select value={draft.urgency || "medium"} onChange={(v) => set("urgency", v)}>{NEED_URGENCY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</Select></Field>
                  <Field label="مبلغ مورد انتظار مالک نیاز"><MoneyInput value={draft.expectedPrice} onValueChange={(v) => set("expectedPrice", v)} className="admin-input" /></Field>
                  <div className="md:col-span-2"><Field label="انتظار از یک راه‌حل خوب" hint="نتیجه یا ویژگی مورد انتظار را بنویس، نه طراحی محصول نهایی."><TextArea value={draft.solution} onChange={(v) => set("solution", v)} rows={3} /></Field></div>
                </div>
              )}
              <div className="mt-4">
                <StructuredRowsEditor
                  title="راه‌حل‌های فعلی کاربران"
                  hint="اختیاری؛ صفر تا حداکثر ۸ مورد. بنویس کاربران امروز چگونه مسئله را حل می‌کنند."
                  maxRows={8}
                  value={draft.currentSolutions}
                  onChange={(value) => set("currentSolutions", value)}
                  emptyRow={{ title: "", description: "", badge: "" }}
                  addLabel="افزودن راه‌حل فعلی"
                  renderRow={({ row, update }) => <div className="grid gap-3 md:grid-cols-[1fr_160px]"><Field label="عنوان"><TextInput value={String(row.title ?? "")} onChange={(v) => update({ title: v })} /></Field><Field label="برچسب"><TextInput value={String(row.badge ?? "")} onChange={(v) => update({ badge: v })} /></Field><div className="md:col-span-2"><Field label="توضیح"><TextArea value={String(row.description ?? "")} onChange={(v) => update({ description: v })} rows={2} /></Field></div></div>}
                />
              </div>
            </WorkspaceSection>
          ) : null}

          {activeWorkspace === "media" ? (
            <WorkspaceSection title={entity === "ideas" ? "رسانه و دمو" : "رسانه و مرجع"} description="فقط رسانه‌هایی را نگه دار که به فهم موضوع یا اعتبار آن کمک می‌کنند؛ URL خام در حالت عادی پنهان است.">
              <div className="grid gap-4 md:grid-cols-[160px_minmax(0,1fr)]">
                <div className="overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-100">{draft.coverImage ? <RuntimeImage src={draft.coverImage} alt={draft.title || "cover"} className="h-36 w-full object-cover" /> : <div className="grid h-36 place-items-center text-xs font-black text-slate-400">بدون کاور</div>}</div>
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <label className={cn("admin-soft-link cursor-pointer bg-violet-700 text-white ring-violet-700 hover:bg-violet-800 hover:text-white", uploading === "cover" && "pointer-events-none opacity-70")}><Upload className="h-4 w-4" /> آپلود کاور<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploading === "cover"} onChange={(event) => { void onUploadCover(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
                    <button type="button" onClick={() => setManualCoverOpen((value) => !value)} className="admin-soft-link"><Link2 className="h-4 w-4" /> URL دستی</button>
                    {draft.coverImage ? <Button variant="danger" size="sm" onClick={() => setMediaDeleteCandidate({ kind: "cover", src: draft.coverImage })}><Trash2 className="h-4 w-4" /> حذف کاور</Button> : null}
                  </div>
                  {manualCoverOpen ? <Field label="URL کاور"><TextInput value={draft.coverImage} onChange={(v) => set("coverImage", v)} placeholder="https://…" /></Field> : null}
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label={entity === "ideas" ? "لینک دمو" : "لینک نمونه / دمو"}><TextInput value={draft.demoUrl} onChange={(v) => set("demoUrl", v)} placeholder="https://…" /></Field>
                    <Field label="لینک مرجع"><TextInput value={draft.referenceUrl} onChange={(v) => set("referenceUrl", v)} placeholder="https://…" /></Field>
                  </div>
                </div>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-black text-slate-900">گالری</p><p className="mt-1 text-xs font-bold text-slate-500">{draft.gallery.length.toLocaleString("fa-IR")} تصویر</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setManualGalleryOpen((value) => !value)} className="admin-soft-link"><Link2 className="h-4 w-4" /> URL تصاویر</button><label className={cn("admin-soft-link cursor-pointer", uploading === "gallery" && "pointer-events-none opacity-70")}><Upload className="h-4 w-4" /> آپلود تصاویر<input type="file" multiple accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploading === "gallery"} onChange={(event) => { void onUploadGallery(event.target.files); event.currentTarget.value = ""; }} /></label></div></div>
                {manualGalleryOpen ? <div className="mt-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100"><Field label="URL تصاویر" hint="با کاما یا خط جدید جدا کن."><TextArea value={manualGalleryUrls} onChange={setManualGalleryUrls} rows={3} /></Field><div className="mt-3 flex gap-2"><Button size="sm" onClick={addManualGalleryUrls}>افزودن</Button><Button size="sm" variant="secondary" onClick={() => { setManualGalleryUrls(""); setManualGalleryOpen(false); }}>انصراف</Button></div></div> : null}
                {draft.gallery.length ? <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{draft.gallery.map((item) => <div key={item.src} className="group relative overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-100"><RuntimeImage src={item.src} alt={item.alt || draft.title} className="h-28 w-full object-cover" /><button type="button" aria-label="حذف تصویر" onClick={() => setMediaDeleteCandidate({ kind: draft.coverImage === item.src ? "gallery-cover" : "gallery", src: item.src })} className="absolute left-2 top-2 grid h-10 w-10 place-items-center rounded-xl bg-white/95 text-rose-600 shadow-sm opacity-100 sm:opacity-0 sm:group-hover:opacity-100"><X className="h-4 w-4" /></button></div>)}</div> : <p className="mt-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs font-bold text-slate-500">گالری خالی است.</p>}
              </div>

              <div className="mt-5 border-t border-slate-100 pt-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-black text-slate-900">ویدیوی معرفی</p><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setManualVideoOpen((value) => !value)} className="admin-soft-link"><Link2 className="h-4 w-4" /> URL ویدیو</button><label className={cn("admin-soft-link cursor-pointer", uploading === "video" && "pointer-events-none opacity-70")}><Video className="h-4 w-4" /> آپلود ویدیو<input type="file" accept="video/mp4,video/webm" className="hidden" disabled={uploading === "video"} onChange={(event) => { void onUploadVideo(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>{draft.videoUrl ? <Button size="sm" variant="danger" onClick={() => setMediaDeleteCandidate({ kind: "video", src: draft.videoUrl })}>حذف ویدیو</Button> : null}</div></div>
                {manualVideoOpen ? <div className="mb-3"><Field label="URL ویدیو"><TextInput value={draft.videoUrl} onChange={(v) => set("videoUrl", v)} placeholder="https://…mp4" /></Field></div> : null}
                <div className="rounded-[1.5rem] bg-slate-950 p-3"><ContentVideoPlayer src={draft.videoUrl} title={draft.title || copy.emptyTitle} /></div>
              </div>
            </WorkspaceSection>
          ) : null}

          {activeWorkspace === "relations" ? (
            <div className="space-y-4">
              <WorkspaceSection title="نیازهای مشابه و مسیر" description="روابط را برای جلوگیری از تکرار و فهم مسیر تبدیل محتوا مدیریت کن.">
                <StructuredRowsEditor title="نیازهای مشابه" hint="فقط Slug نیاز موجود را وارد کن؛ عنوان و شمارنده‌ها از دیتابیس خوانده می‌شوند." value={draft.similarNeeds} onChange={(value) => set("similarNeeds", value)} emptyRow={{ slug: "" }} addLabel="افزودن نیاز مشابه" renderRow={({ row, update }) => <Field label="Slug نیاز"><TextInput value={String(row.slug ?? "")} onChange={(v) => update({ slug: v.trim() })} placeholder="need-slug" /></Field>} />
                <div className="mt-4">
                  <Field label="نمایش مسیر در صفحه عمومی" hint="خاموش‌کردن، اطلاعات مسیر را حذف نمی‌کند."><Select value={draft.showTimeline} onChange={(v) => set("showTimeline", v)}><option value="true">نمایش داده شود</option><option value="false">پنهان باشد</option></Select></Field>
                </div>
                <div className="mt-4">
                  <StructuredRowsEditor title="مسیر تبدیل" hint="مرحله‌ها را بر اساس واقعیت پروژه ثبت کن؛ مسیر نباید صرفاً تزئینی باشد." value={draft.timelineSteps} onChange={(value) => set("timelineSteps", value)} emptyRow={{ title: "", date: "", status: "planned" }} addLabel="افزودن مرحله" renderRow={({ row, update }) => <div className="grid gap-3 md:grid-cols-[1fr_210px_170px]"><Field label="عنوان مرحله"><TextInput value={String(row.title ?? "")} onChange={(v) => update({ title: v })} /></Field><Field label="تاریخ شمسی"><DatePicker value={String(row.date ?? "") || undefined} onChange={(date: DateObject | null) => update({ date: date ? date.format("YYYY/MM/DD") : "" })} calendar={persian} locale={persian_fa} format="YYYY/MM/DD" calendarPosition="bottom-right" inputClass="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-violet-300" /></Field><Field label="وضعیت"><Select value={String(row.status ?? (row.done === true ? "done" : "planned"))} onChange={(v) => update({ status: v, done: undefined })}><option value="done">انجام‌شده</option><option value="current">مرحله فعلی</option><option value="planned">برنامه‌ریزی‌شده</option></Select></Field></div>} />
                </div>
                <div className="mt-4"><Field label="آخرین آپدیت سازنده" hint="تاریخ هنگام تغییر متن در Backend ثبت می‌شود."><TextArea value={draft.builderUpdateText} onChange={(v) => set("builderUpdateText", v)} rows={3} /></Field></div>
              </WorkspaceSection>
              {draft.slug ? <AdminNeedConnections needSlug={draft.slug} entity={entity} /> : null}
            </div>
          ) : null}

          {activeWorkspace === "governance" ? (
            <WorkspaceSection title="بررسی و انتشار" description="مالک، ریسک و زمان‌بندی را مدیریت کن؛ تأیید/رد فقط از صفحه Review انجام می‌شود.">
              <div className="mb-4 rounded-2xl border border-amber-100 bg-amber-50/65 p-3 text-xs font-bold leading-6 text-amber-800">ذخیره فرم، وضعیت {copy.singular} را تغییر نمی‌دهد. تصمیم انتشار باید جدا و آگاهانه از صفحه Review ثبت شود.</div>
              <div className="mb-4 flex items-center gap-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100"><UserAvatar avatar={displayedOwnerAvatar} name={draft.ownerName || selectedOwner?.label} className="h-12 w-12 shrink-0 rounded-2xl text-sm ring-2 ring-white" imgClassName="h-full w-full object-cover" /><div className="min-w-0"><p className="text-xs font-black text-slate-400">مالک فعلی</p><p className="truncate text-sm font-black text-slate-900">{draft.ownerName || selectedOwner?.label || "کاربر انتخاب نشده"}</p></div></div>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="انتساب به کاربر" error={showValidation ? validationErrors.ownerId : ""}><Select value={draft.ownerId} invalid={showValidation && Boolean(validationErrors.ownerId)} onChange={(v) => { const owner = owners.find((item) => item.id === v); setDraft((prev) => ({ ...prev, ownerId: v, ownerName: owner?.label ?? prev.ownerName })); }}><option value="">انتخاب کاربر…</option>{owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.label}{owner.phone ? ` · ${owner.phone}` : ""}</option>)}</Select></Field>
                <Field label="نام نمایشی مالک"><TextInput value={draft.ownerName} onChange={(v) => set("ownerName", v)} /></Field>
                <div className="rounded-2xl border border-violet-100 bg-violet-50/45 p-3"><p className="text-xs font-black text-slate-600">وضعیت بررسی/انتشار</p><div className="mt-2 flex items-center justify-between gap-2"><StatusBadge status={draft.status} /><Link href={`${contentAdminPath(entity)}/${encodeURIComponent(draft.id || draft.slug)}`} className="text-xs font-black text-violet-700 hover:text-violet-900">تغییر از صفحه بررسی</Link></div></div>
                <Field label="سطح ریسک"><Select value={draft.riskLevel} onChange={(v) => set("riskLevel", v)}>{RISK_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>
                <Field label="زمان‌بندی تأیید"><JalaliAdminDateTime value={draft.scheduledApprovalAt} onChange={(v) => set("scheduledApprovalAt", v)} /></Field>
                <Field label="تاریخ انتشار"><JalaliAdminDateTime value={draft.publishedAt} onChange={(v) => set("publishedAt", v)} /></Field>
                <Field label="نمایش عمومی"><Select value={draft.allowPublic} onChange={(v) => set("allowPublic", v)}><option value="true">عمومی باشد</option><option value="false">مخفی بماند</option></Select></Field>
              </div>
            </WorkspaceSection>
          ) : null}

          {activeWorkspace === "advanced" ? (
            <WorkspaceSection title="تنظیمات پیشرفته" description="این موارد برای عملیات روزمره ادمین لازم نیستند؛ فقط در صورت نیاز فنی تغییر بده.">
              <div className="grid gap-3 md:grid-cols-2"><Field label="Slug"><TextInput value={draft.slug} onChange={(v) => set("slug", v)} placeholder="اگر خالی باشد خودکار ساخته می‌شود" /></Field><Field label="برچسب‌های کارت"><TextInput value={draft.badges} onChange={(v) => set("badges", v)} /></Field><div className="md:col-span-2"><Field label="تگ‌ها" hint="با کاما یا خط جدید جدا کن."><TextInput value={draft.tags} onChange={(v) => set("tags", v)} /></Field></div></div>
              {selectedItem?.metadata ? <details className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3"><summary className="cursor-pointer text-xs font-black text-slate-600">مشاهده متادیتای خام (فقط عیب‌یابی)</summary><pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-slate-950 p-3 text-left text-[11px] leading-6 text-slate-200" dir="ltr">{JSON.stringify(selectedItem.metadata, null, 2)}</pre></details> : null}
            </WorkspaceSection>
          ) : null}
        </div>

        <aside className="admin-content-editor-summary space-y-3 xl:sticky xl:top-4">
          <div className="rounded-[1.4rem] border border-violet-100 bg-violet-50/45 p-4">
            <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-black text-violet-700">آمادگی برای Review</p><p className="mt-1 text-3xl font-black text-slate-950">{completeness.toLocaleString("fa-IR")}٪</p></div><span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-violet-700 ring-1 ring-violet-100"><CheckCircle2 className="h-5 w-5" /></span></div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white ring-1 ring-violet-100"><div className="h-full rounded-full bg-violet-700" style={{ width: `${completeness}%` }} /></div>
          </div>
          {systemSignals.length ? <div className="rounded-[1.4rem] border border-slate-100 bg-white p-4"><p className="text-xs font-black text-slate-700">سیگنال‌های سیستمی</p><p className="mt-1 text-xs font-bold leading-5 text-slate-400">این اعداد از تعامل کاربران می‌آیند و از فرم ادمین قابل بازنویسی نیستند.</p><div className="mt-3 grid grid-cols-2 gap-2">{systemSignals.map((signal) => <div key={signal.label} className="rounded-xl bg-slate-50 p-2.5"><p className="text-[11px] font-black text-slate-400">{signal.label}</p><p className="mt-1 text-base font-black text-slate-900">{signal.value.toLocaleString("fa-IR")}</p></div>)}</div></div> : null}
          <div className="rounded-[1.4rem] border border-slate-100 bg-white p-4"><div className="flex items-center justify-between gap-2"><p className="text-xs font-black text-slate-700">تغییرات این نوبت</p><Badge tone={hasChanges ? "amber" : "slate"}>{changedFieldLabels.length.toLocaleString("fa-IR")} مورد</Badge></div>{changedFieldLabels.length ? <div className="mt-3 flex max-h-36 flex-wrap gap-1.5 overflow-auto">{changedFieldLabels.slice(0, 18).map((label) => <span key={label} className="rounded-full bg-amber-50 px-2 py-1 text-[11px] font-black text-amber-700 ring-1 ring-amber-100">{label}</span>)}</div> : <p className="mt-3 text-xs font-bold text-slate-400">هنوز تغییری ثبت نشده است.</p>}</div>
          <div className="rounded-[1.4rem] border border-slate-100 bg-white p-4"><Field label="دلیل / یادداشت Audit" hint="برای تغییرات مدیریتی مهم، دلیل کوتاه و قابل پیگیری ثبت کن."><TextArea value={draft.reason} onChange={(v) => set("reason", v)} rows={3} /></Field><div className="mt-4 grid gap-2"><Button onClick={handleSave} disabled={saving || uploading !== null || !hasChanges}><Save className="h-4 w-4" /> {saving ? "در حال ذخیره…" : hasChanges ? `ذخیره تغییرات ${copy.singular}` : "بدون تغییر"}</Button><Button variant="secondary" onClick={handleCancel}>انصراف</Button></div></div>
        </aside>
      </div>
      <div className="admin-editor-mobile-actions sticky bottom-0 z-30 flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2 xl:hidden"><div className="min-w-0"><p className="truncate text-xs font-black text-slate-800">{draft.title || copy.emptyTitle}</p><p className="text-[11px] font-bold text-slate-400">{changedFieldLabels.length.toLocaleString("fa-IR")} تغییر ذخیره‌نشده</p></div><div className="flex gap-2"><Button variant="secondary" size="sm" onClick={handleCancel}>انصراف</Button><Button size="sm" onClick={handleSave} disabled={saving || uploading !== null || !hasChanges}><Save className="h-4 w-4" /> ذخیره</Button></div></div>
    </Card>
  );
}

function NeedIdeaReviewDetail({
  item,
  entity,
  onStatus,
  onDelete,
}: {
  item: AdminContent;
  entity: "needs" | "ideas";
  onStatus: (item: AdminContent, nextStatus: string, reason?: string) => void | Promise<void>;
  onDelete: (item: AdminContent) => void;
}) {
  const copy = ENTITY_COPY[entity];
  const [activeTab, setActiveTab] = useState<NeedIdeaReviewTab>("overview");
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState("");
  const cover = item.coverImage || item.image;
  const currentSolutions = parseDraftJsonRows(jsonText(item.currentSolutions));
  const similarNeeds = parseDraftJsonRows(jsonText(item.similarNeeds));
  const timeline = parseDraftJsonRows(jsonText(item.timelineSteps));
  const checklist = entity === "ideas" ? [
    { title: "عنوان و دسته‌بندی", ok: Boolean(item.title?.trim() && item.category?.trim()), desc: "هویت پایه ایده باید روشن باشد." },
    { title: "توضیح و مسئله", ok: Boolean(item.description?.trim() && item.problem?.trim()), desc: "بدون مسئله روشن، ایده قابل Review نیست." },
    { title: "راه‌حل پیشنهادی", ok: Boolean(item.solution?.trim()), desc: "برای ایده، راه‌حل پیشنهادی باید مشخص باشد." },
    { title: "مرحله ساخت", ok: Boolean(item.stage?.trim()), desc: "مرحله بلوغ ایده را مشخص کن." },
    { title: "مالک", ok: Boolean(item.ownerId), desc: "ایده باید مالک مشخص داشته باشد." },
    { title: "رسانه یا دمو", ok: Boolean(cover || item.demoUrl), desc: "برای Review بهتر، یک کاور یا دمو مفید است." },
  ] : [
    { title: "عنوان و دسته‌بندی", ok: Boolean(item.title?.trim() && item.category?.trim()), desc: "هویت پایه نیاز باید روشن باشد." },
    { title: "زمینه و صورت مسئله", ok: Boolean(item.description?.trim() && item.problem?.trim()), desc: "نیاز باید مسئله را مستقل از راه‌حل توضیح دهد." },
    { title: "مخاطب", ok: Boolean(item.audience?.trim()), desc: "مشخص کن چه کسی با این مسئله روبه‌روست." },
    { title: "راه‌حل‌های فعلی", ok: currentSolutions.length > 0, desc: "دانستن workaroundهای فعلی به اعتبارسنجی نیاز کمک می‌کند." },
    { title: "مالک", ok: Boolean(item.ownerId), desc: "نیاز باید مالک مشخص داشته باشد." },
    { title: "مرجع یا رسانه", ok: Boolean(cover || item.referenceUrl), desc: "اختیاری اما برای Review بهتر مفید است." },
  ];
  const completeness = Math.round((checklist.filter((row) => row.ok).length / checklist.length) * 100);
  const tabs: Array<{ id: NeedIdeaReviewTab; label: string; icon: LucideIcon }> = [
    { id: "overview", label: "نمای کلی", icon: Eye },
    { id: "evidence", label: entity === "ideas" ? "راه‌حل و اعتبارسنجی" : "شواهد", icon: ClipboardList },
    { id: "relations", label: "روابط و مسیر", icon: GitBranch },
    { id: "media", label: "رسانه", icon: Images },
    { id: "technical", label: "فنی و Audit", icon: Database },
  ];
  return (
    <div className="space-y-4">
      {correctionOpen ? (
        <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/35 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCorrectionOpen(false); }}>
          <div className="w-full max-w-lg rounded-[1.75rem] border border-amber-100 bg-white p-5 shadow-[0_30px_100px_rgba(15,23,42,.24)]" role="dialog" aria-modal="true" aria-labelledby="content-correction-title">
            <h2 id="content-correction-title" className="text-base font-black text-slate-950">درخواست اصلاح {copy.singular}</h2>
            <p className="mt-2 text-xs font-bold leading-6 text-slate-500">دلیل را طوری بنویس که صاحب محتوا دقیقاً بداند چه چیزی باید اصلاح شود.</p>
            <div className="mt-4"><TextArea value={correctionReason} onChange={setCorrectionReason} rows={4} placeholder={entity === "ideas" ? "مثلاً مسئله روشن است اما راه‌حل پیشنهادی و شواهد اعتبارسنجی نیاز به تکمیل دارد." : "مثلاً صورت مسئله واضح نیست و راه‌حل‌های فعلی کاربران باید اضافه شود."} /></div>
            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row"><Button variant="secondary" onClick={() => setCorrectionOpen(false)} className="sm:flex-1">انصراف</Button><Button variant="warning" disabled={!correctionReason.trim()} onClick={() => { const reason = correctionReason.trim(); if (!reason) return; setCorrectionOpen(false); void onStatus(item, "needs_edit", `درخواست اصلاح: ${reason}`); }} className="sm:flex-1"><AlertTriangle className="h-4 w-4" /> ثبت درخواست اصلاح</Button></div>
          </div>
        </div>
      ) : null}

      <Card className="overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-violet-700 via-violet-600 to-amber-400" />
        <div className="grid gap-5 p-4 xl:grid-cols-[minmax(0,1fr)_300px] xl:p-5">
          <div className="flex min-w-0 flex-col gap-4 md:flex-row">
            <div className="h-32 w-full shrink-0 overflow-hidden rounded-[1.75rem] bg-slate-100 ring-1 ring-slate-100 md:w-40">{cover ? <RuntimeImage src={cover} alt={item.title} className="h-full w-full object-cover" /> : <EntityFallbackIcon entity={entity} icon={entity === "ideas" ? Lightbulb : Megaphone} />}</div>
            <div className="min-w-0 flex-1"><div className="mb-2 flex flex-wrap items-center gap-2"><StatusBadge status={item.status} /><Badge tone={statusTone(item.status)}>{item.riskLevel || "ریسک ثبت نشده"}</Badge>{item.category ? <Badge tone="violet">{item.category}</Badge> : null}</div><h1 className="break-words text-2xl font-black leading-tight text-slate-950">{item.title}</h1><p className="mt-2 max-w-4xl text-sm font-bold leading-7 text-slate-500">{item.summary || item.description || "خلاصه‌ای ثبت نشده است."}</p><div className="mt-4 flex flex-wrap gap-2"><Link href={`${contentAdminPath(entity)}/${encodeURIComponent(item.id)}/edit`} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-black text-white shadow-lg shadow-violet-100 transition hover:bg-violet-800"><Pencil className="h-4 w-4" /> ویرایش {copy.singular}</Link>{["approved", "published"].includes(item.status) ? <Link href={contentPublicPath(entity, item)} target="_blank" className="admin-soft-link"><ExternalLink className="h-4 w-4" /> مشاهده عمومی</Link> : null}</div></div>
          </div>
          <div className="rounded-[1.5rem] border border-violet-100 bg-violet-50/50 p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-black text-violet-700">آمادگی برای Review</p><p className="mt-1 text-3xl font-black text-slate-950">{completeness.toLocaleString("fa-IR")}٪</p></div><CheckCircle2 className="h-6 w-6 text-violet-700" /></div><div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white ring-1 ring-violet-100"><div className="h-full rounded-full bg-violet-700" style={{ width: `${completeness}%` }} /></div><p className="mt-3 text-xs font-bold leading-6 text-slate-500">{checklist.filter((row) => !row.ok).length ? `${checklist.filter((row) => !row.ok).length.toLocaleString("fa-IR")} مورد برای بررسی یا تکمیل باقی مانده است.` : "اطلاعات اصلی برای تصمیم مدیریتی آماده است."}</p></div>
        </div>
      </Card>

      <ContentStatPills item={item} entity={entity} />

      <Card className="p-2"><div className="admin-product-tabs" role="tablist" aria-label={`بخش‌های بررسی ${copy.singular}`}>{tabs.map((tab) => { const Icon = tab.icon; const selected = activeTab === tab.id; return <button key={tab.id} type="button" role="tab" aria-selected={selected} onClick={() => setActiveTab(tab.id)} className={cn("admin-product-tab", selected && "admin-product-tab-active")}><Icon className="h-4 w-4" /><span>{tab.label}</span></button>; })}</div></Card>

      {activeTab === "overview" ? <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]"><div className="space-y-4"><WorkspaceSection title={entity === "ideas" ? "مسئله و معرفی ایده" : "تعریف نیاز"}><div className="grid gap-3 md:grid-cols-2"><InfoTile title="دسته‌بندی" value={item.category || "—"} /><InfoTile title="مخاطب" value={item.audience || "—"} /><div className="md:col-span-2"><InfoTile title="صورت مسئله" value={item.problem || "—"} multiline /></div><div className="md:col-span-2"><InfoTile title={entity === "ideas" ? "راه‌حل پیشنهادی" : "انتظار از راه‌حل"} value={item.solution || "—"} multiline /></div><div className="md:col-span-2"><InfoTile title="توضیحات" value={item.description || "—"} multiline /></div></div></WorkspaceSection><WorkspaceSection title="موارد نیازمند توجه"><div className="space-y-2">{checklist.filter((row) => !row.ok).length ? checklist.filter((row) => !row.ok).map((row) => <div key={row.title} className="flex items-start gap-3 rounded-2xl border border-amber-100 bg-amber-50/55 p-3"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" /><div><p className="text-xs font-black text-slate-900">{row.title}</p><p className="mt-1 text-xs font-bold leading-6 text-slate-500">{row.desc}</p></div></div>) : <div className="flex items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 p-3 text-xs font-black text-emerald-800"><CheckCircle2 className="h-4 w-4" /> مورد مهمی برای تکمیل دیده نشد.</div>}</div></WorkspaceSection></div><div className="space-y-4"><WorkspaceSection title="مالک محتوا"><OwnerInfoTile item={item} /></WorkspaceSection><WorkspaceSection title="اقدام‌های مدیریتی"><div className="flex flex-wrap gap-2"><SmartContentActions item={item} onStatus={onStatus} onRequestCorrection={() => { setCorrectionReason(""); setCorrectionOpen(true); }} /></div><div className="mt-4 border-t border-slate-100 pt-4"><Button variant="danger" onClick={() => onDelete(item)} className="w-full"><Trash2 className="h-4 w-4" /> انتقال به حذف‌شده</Button></div></WorkspaceSection></div></div> : null}

      {activeTab === "evidence" ? <div className="space-y-4"><WorkspaceSection title={entity === "ideas" ? "اعتبارسنجی ایده" : "شواهد نیاز"}><div className="grid gap-3 md:grid-cols-2">{entity === "ideas" ? <><InfoTile title="مرحله ساخت" value={item.stage || "—"} /><InfoTile title="وضعیت راه‌حل" value={item.solutionStatus || "—"} /><InfoTile title="امتیاز آمادگی" value={String(item.readinessScore || "—")} /><InfoTile title="قیمت مورد انتظار" value={String(item.expectedPrice || "—")} /></> : <><InfoTile title="فوریت" value={item.urgency || "—"} /><InfoTile title="مبلغ مورد انتظار" value={String(item.expectedPrice || "—")} /></>}<div className="md:col-span-2"><InfoTile title="زمینه / راه‌حل فعلی" value={item.currentSolution || "—"} multiline /></div></div></WorkspaceSection><WorkspaceSection title="راه‌حل‌های فعلی کاربران">{currentSolutions.length ? <div className="grid gap-2 md:grid-cols-2">{currentSolutions.map((row, index) => <div key={`${String(row.title ?? "solution")}-${index}`} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100"><div className="flex items-center justify-between gap-2"><p className="text-sm font-black text-slate-900">{String(row.title ?? `راه‌حل ${index + 1}`)}</p>{row.badge ? <Badge>{String(row.badge)}</Badge> : null}</div>{row.description ? <p className="mt-2 text-xs font-bold leading-6 text-slate-500">{String(row.description)}</p> : null}</div>)}</div> : <p className="text-xs font-bold text-slate-500">راه‌حل فعلی ثبت نشده است.</p>}</WorkspaceSection></div> : null}

      {activeTab === "relations" ? <div className="space-y-4"><WorkspaceSection title="نیازهای مشابه">{similarNeeds.length ? <div className="flex flex-wrap gap-2">{similarNeeds.map((row, index) => <Badge key={`${String(row.slug ?? "need")}-${index}`} tone="slate">{String(row.slug || row.title || "—")}</Badge>)}</div> : <p className="text-xs font-bold text-slate-500">نیاز مشابهی ثبت نشده است.</p>}</WorkspaceSection><WorkspaceSection title="مسیر تبدیل">{timeline.length ? <div className="space-y-2">{timeline.map((row, index) => <div key={`${String(row.title ?? "step")}-${index}`} className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100"><span className="grid h-7 min-w-7 place-items-center rounded-full bg-white text-xs font-black text-violet-700 ring-1 ring-violet-100">{(index + 1).toLocaleString("fa-IR")}</span><div><p className="text-xs font-black text-slate-900">{String(row.title ?? "مرحله")}</p><p className="mt-1 text-[11px] font-bold text-slate-500">{String(row.date ?? "")} {row.status ? `· ${String(row.status)}` : ""}</p></div></div>)}</div> : <p className="text-xs font-bold text-slate-500">مسیر اختصاصی ثبت نشده است.</p>}</WorkspaceSection><AdminNeedConnections needSlug={item.slug} entity={entity} /></div> : null}

      {activeTab === "media" ? <div className="space-y-4"><WorkspaceSection title="رسانه و لینک‌ها"><div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]"><div className="overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-100">{cover ? <RuntimeImage src={cover} alt={item.title} className="h-44 w-full object-cover" /> : <div className="grid h-44 place-items-center text-xs font-black text-slate-400">بدون کاور</div>}</div><div className="grid gap-3"><InfoTile title="لینک مرجع" value={item.referenceUrl || "—"} /><InfoTile title="لینک دمو" value={item.demoUrl || "—"} /><InfoTile title="تعداد رسانه" value={String(item.mediaCount ?? item.gallery?.length ?? 0)} /></div></div>{item.gallery?.length ? <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{item.gallery.map((media) => <div key={media.src} className="overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-100"><RuntimeImage src={media.src} alt={media.alt || item.title} className="h-28 w-full object-cover" /></div>)}</div> : null}{item.videoUrl ? <div className="mt-4 rounded-[1.5rem] bg-slate-950 p-3"><ContentVideoPlayer src={item.videoUrl} title={item.title} /></div> : null}</WorkspaceSection></div> : null}

      {activeTab === "technical" ? <div className="space-y-4"><WorkspaceSection title="اطلاعات فنی و Audit"><div className="grid gap-3 md:grid-cols-2"><InfoTile title="شناسه" value={item.id} /><InfoTile title="Slug" value={item.slug} /><InfoTile title="نوع محتوا" value={item.contentKind || (entity === "ideas" ? "idea" : "need")} /><InfoTile title="آخرین تغییر" value={item.updatedAtFa || "—"} /><InfoTile title="تاریخ انتشار" value={item.publishedAtFa || "—"} /><InfoTile title="زمان‌بندی تأیید" value={item.scheduledApprovalAt || "—"} /></div>{item.metadata ? <details className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3"><summary className="cursor-pointer text-xs font-black text-slate-600">متادیتای خام برای عیب‌یابی</summary><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-slate-950 p-3 text-left text-[11px] leading-6 text-slate-200" dir="ltr">{JSON.stringify(item.metadata, null, 2)}</pre></details> : null}</WorkspaceSection></div> : null}
    </div>
  );
}


function Editor({
  entity,
  draft,
  setDraft,
  set,
  owners,
  selectedItem,
  saving,
  uploading,
  onSave,
  onCreate,
  onUploadCover,
  onUploadGallery,
  onUploadVideo,
  onDeleteMediaUrl,
  showCreateAction = true,
  showComments = true,
  hasChanges = true,
  fullPage = false,
}: {
  entity: Entity;
  draft: Draft;
  setDraft: (next: Draft | ((prev: Draft) => Draft)) => void;
  set: <K extends keyof Draft>(key: K, value: Draft[K]) => void;
  owners: Owner[];
  selectedItem?: AdminContent;
  saving: boolean;
  uploading: UploadSlot | null;
  onSave: () => void;
  onCreate: () => void;
  onUploadCover: (file?: File) => void;
  onUploadGallery: (files?: FileList | null) => void;
  onUploadVideo: (file?: File) => void;
  onDeleteMediaUrl: (url: string, label?: string) => Promise<boolean>;
  showCreateAction?: boolean;
  showComments?: boolean;
  hasChanges?: boolean;
  fullPage?: boolean;
}) {
  const copy = ENTITY_COPY[entity];
  const categories =
    entity === "campaigns"
      ? CAMPAIGN_CATEGORIES
      : entity === "ideas"
        ? IDEA_CATEGORIES
        : NEED_CATEGORIES;

  const [manualCoverOpen, setManualCoverOpen] = useState(false);
  const [manualGalleryOpen, setManualGalleryOpen] = useState(false);
  const [manualGalleryUrls, setManualGalleryUrls] = useState("");
  const [manualVideoOpen, setManualVideoOpen] = useState(false);
  const selectedOwner = owners.find((owner) => owner.id === draft.ownerId);
  const displayedOwnerAvatar = selectedOwner?.avatar ?? selectedItem?.ownerAvatar ?? null;

  function addManualGalleryUrls() {
    const urls = parseMediaUrls(manualGalleryUrls);
    if (!urls.length) return;
    set("gallery", appendGalleryUrls(draft.gallery, urls, draft.title || "تصویر گالری"));
    setManualGalleryUrls("");
    setManualGalleryOpen(false);
  }

  async function removeCover() {
    if (!draft.coverImage) return;
    const ok = window.confirm("کاور حذف شود؟ اگر این فایل در Blob پروژه ذخیره شده باشد، از Blob هم حذف می‌شود.");
    if (!ok) return;
    const cover = draft.coverImage;
    const deleted = await onDeleteMediaUrl(cover, "کاور");
    if (deleted) {
      setDraft((prev) => ({
        ...prev,
        coverImage: "",
        gallery: prev.gallery.filter((item) => item.src !== cover),
      }));
    }
  }

  async function removeGallery(src: string) {
    if (draft.coverImage === src) {
      const ok = window.confirm("این URL هم‌اکنون به‌عنوان کاور هم ثبت شده است. برای خراب نشدن کاور، فقط از گالری حذف می‌شود و فایل از Blob پاک نمی‌شود. ادامه می‌دهی؟");
      if (!ok) return;
      set("gallery", draft.gallery.filter((item) => item.src !== src));
      return;
    }

    const ok = window.confirm("این تصویر از گالری حذف شود؟ اگر این فایل در Blob پروژه ذخیره شده باشد، از Blob هم حذف می‌شود.");
    if (!ok) return;
    const deleted = await onDeleteMediaUrl(src, "تصویر گالری");
    if (!deleted) return;
    set("gallery", draft.gallery.filter((item) => item.src !== src));
  }

  async function removeVideo() {
    if (!draft.videoUrl) return;
    const ok = window.confirm("ویدیو حذف شود؟ اگر این فایل در Blob پروژه ذخیره شده باشد، از Blob هم حذف می‌شود.");
    if (!ok) return;
    const deleted = await onDeleteMediaUrl(draft.videoUrl, "ویدیو");
    if (deleted) set("videoUrl", "");
  }

  return (
    <Card className={cn(fullPage ? "overflow-visible" : "admin-right-rail overflow-hidden")}>
      <div className="border-b border-slate-100 bg-slate-50 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-black text-violet-700">
              {draft.id ? `ویرایش ${copy.singular}` : copy.createVerb}
            </p>
            <h2 className="mt-1 text-lg font-black text-slate-950">
              {draft.title || copy.emptyTitle}
            </h2>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
              مالک، وضعیت، رسانه‌ها و جزئیات اصلی را از همین فرم مدیریت کن.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {draft.id ? (
              <StatusBadge status={draft.status} />
            ) : (
              <Badge tone="violet">New</Badge>
            )}
            {hasChanges ? (
              <Button size="sm" onClick={onSave} disabled={saving}>
                <Save className="h-4 w-4" /> {saving ? "در حال ذخیره…" : draft.id ? "ثبت تغییرات" : "ثبت محتوا"}
              </Button>
            ) : null}
            {draft.id ? (
              <Link
                href={contentPublicPath(entity, { id: draft.id || "", slug: draft.slug })}
                target="_blank"
                className="admin-soft-link bg-white text-violet-700 ring-violet-100 hover:bg-violet-50"
              >
                نمای عمومی
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <div className={cn("space-y-5 p-4", fullPage ? "" : "max-h-[calc(100dvh-190px)] overflow-y-auto admin-scrollbar")}>
        <Section title="مالک و وضعیت">
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
            <UserAvatar
              avatar={displayedOwnerAvatar}
              name={draft.ownerName || selectedOwner?.label}
              className="h-12 w-12 shrink-0 rounded-2xl text-sm ring-2 ring-white shadow-sm"
              imgClassName="h-full w-full object-cover"
            />
            <div className="min-w-0">
              <p className="text-xs font-black text-slate-400">مالک فعلی محتوا</p>
              <p className="truncate text-sm font-black text-slate-900">{draft.ownerName || selectedOwner?.label || "کاربر انتخاب نشده"}</p>
              {selectedOwner?.phone || selectedOwner?.email ? (
                <p className="truncate text-[11px] font-bold text-slate-400">{selectedOwner?.phone || selectedOwner?.email}</p>
              ) : null}
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Field
              label="ثبت/انتساب به نام کاربر"
              hint="برای ساخت مورد جدید اجباری است؛ برای ویرایش هم مالک را تغییر می‌دهد."
            >
              <Select
                value={draft.ownerId}
                onChange={(v) => {
                  const owner = owners.find((o) => o.id === v);
                  setDraft((prev) => ({
                    ...prev,
                    ownerId: v,
                    ownerName: owner?.label ?? prev.ownerName,
                  }));
                }}
              >
                <option value="">انتخاب کاربر…</option>
                {owners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label} {o.phone ? `· ${o.phone}` : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="نام نمایشی مالک/سازنده">
              <TextInput
                value={draft.ownerName}
                onChange={(v) => set("ownerName", v)}
                placeholder="مثلاً تیم رواج"
              />
            </Field>
            <Field label="وضعیت بررسی/انتشار">
              <Select value={draft.status} onChange={(v) => set("status", v)}>
                {REVIEW_STATUS_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="سطح ریسک">
              <Select
                value={draft.riskLevel}
                onChange={(v) => set("riskLevel", v)}
              >
                {RISK_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="زمان‌بندی تأیید"
              hint="اگر برای آینده باشد و وضعیت را approved/published بزنی، تا سررسید در صف بررسی می‌ماند."
            >
              <JalaliAdminDateTime value={draft.scheduledApprovalAt} onChange={(v) => set("scheduledApprovalAt", v)} />
            </Field>
            <Field label="تاریخ انتشار/تأیید">
              <JalaliAdminDateTime value={draft.publishedAt} onChange={(v) => set("publishedAt", v)} />
            </Field>
          </div>
        </Section>

        <Section title={`مشخصات اصلی ${copy.singular}`}>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={`عنوان ${copy.singular}`}>
              <TextInput
                value={draft.title}
                onChange={(v) => set("title", v)}
              />
            </Field>
            <Field label="Slug">
              <TextInput
                value={draft.slug}
                onChange={(v) => set("slug", v)}
                placeholder="اگر خالی باشد خودکار ساخته می‌شود"
              />
            </Field>
            <Field label="دسته‌بندی">
              <Select
                value={draft.category}
                onChange={(v) => set("category", v)}
              >
                <option value="">انتخاب دسته…</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="برچسب‌های کارت">
              <TextInput
                value={draft.badges}
                onChange={(v) => set("badges", v)}
                placeholder="دعوت فعال، تازه، منتخب"
              />
            </Field>
          </div>
          <div className="mt-3 space-y-3">
            <Field label="خلاصه / زیرعنوان">
              <TextInput
                value={draft.summary}
                onChange={(v) => set("summary", v)}
              />
            </Field>
            <Field label="توضیحات کامل">
              <TextArea
                value={draft.description}
                onChange={(v) => set("description", v)}
                rows={6}
              />
            </Field>
            <Field
              label="تگ‌ها"
              hint="با کاما، ویرگول فارسی یا خط جدید جدا کن."
            >
              <TextInput value={draft.tags} onChange={(v) => set("tags", v)} />
            </Field>
          </div>
        </Section>

        <Section title="رسانه‌ها: تصویر و ویدیو">
          <div className="grid gap-3 md:grid-cols-[120px_1fr]">
            <div className="relative overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-100">
              {draft.coverImage ? (
                <RuntimeImage
                  src={draft.coverImage}
                  alt="cover"
                  className="h-28 w-full object-cover"
                />
              ) : (
                <div className="grid h-28 place-items-center text-xs font-black text-slate-400">
                  کاور
                </div>
              )}
              {draft.coverImage ? <span className="absolute bottom-2 right-2 rounded-full bg-white/90 px-2 py-1 text-[10px] font-black text-violet-700 shadow">کاور فعلی</span> : null}
            </div>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <label className={cn("inline-flex h-9 cursor-pointer items-center gap-2 rounded-2xl bg-violet-700 px-3 text-xs font-black text-white hover:bg-violet-800", uploading === "cover" && "pointer-events-none opacity-75")}>
                  {uploading === "cover" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  آپلود کاور
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploading === "cover"}
                    className="hidden"
                    onChange={(e) => { void onUploadCover(e.target.files?.[0]); e.currentTarget.value = ""; }}
                  />
                </label>
                <button type="button" onClick={() => setManualCoverOpen((prev) => !prev)} className="admin-soft-link bg-white text-slate-700 ring-slate-100 hover:bg-slate-100">
                  <ImagePlus className="h-3.5 w-3.5" /> {manualCoverOpen ? "بستن URL کاور" : "تنظیم URL کاور"}
                </button>
                {draft.coverImage ? (
                  <button type="button" onClick={() => { void removeCover(); }} className="admin-soft-link bg-rose-50 text-rose-700 ring-rose-100 hover:bg-rose-100">
                    <X className="h-3.5 w-3.5" /> حذف کاور
                  </button>
                ) : null}
              </div>
              <p className="text-[11px] font-bold leading-5 text-slate-400">آدرس خام کاور در حالت عادی نمایش داده نمی‌شود. برای تصویر خارجی، «تنظیم URL کاور» را باز کن.</p>
              {manualCoverOpen ? (
                <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
                  <Field label="URL کاور برای ویرایش دستی" hint="می‌تواند Blob، CDN یا لینک مستقیم تصویر از سرویس دیگر باشد.">
                    <TextInput
                      value={draft.coverImage}
                      onChange={(v) => set("coverImage", v)}
                      placeholder="https://example.com/image.webp"
                    />
                  </Field>
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-4 space-y-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-black text-slate-600">
                گالری تصاویر ({draft.gallery.length})
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setManualGalleryOpen((prev) => !prev)}
                  className="inline-flex h-8 items-center gap-1 rounded-xl bg-white px-3 text-xs font-black text-slate-700 ring-1 ring-slate-100 hover:bg-slate-100"
                >
                  <ImagePlus className="h-3.5 w-3.5" /> {manualGalleryOpen ? "بستن URL گالری" : "افزودن URL تصاویر"}
                </button>
                <label className={cn("inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-white px-3 text-xs font-black text-slate-700 ring-1 ring-slate-100 hover:bg-slate-100", uploading === "gallery" && "pointer-events-none opacity-75")}>
                  {uploading === "gallery" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} آپلود چند تصویر
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploading === "gallery"}
                    className="hidden"
                    onChange={(e) => { void onUploadGallery(e.target.files); e.currentTarget.value = ""; }}
                  />
                </label>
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
                  <button type="button" onClick={addManualGalleryUrls} className="inline-flex h-8 items-center gap-1 rounded-xl bg-violet-700 px-3 text-xs font-black text-white ring-1 ring-violet-100 hover:bg-violet-800">
                    <ImagePlus className="h-3.5 w-3.5" /> افزودن به گالری
                  </button>
                  <button type="button" onClick={() => { setManualGalleryUrls(""); setManualGalleryOpen(false); }} className="inline-flex h-8 items-center gap-1 rounded-xl bg-slate-100 px-3 text-xs font-black text-slate-700 ring-1 ring-slate-100 hover:bg-slate-200">
                    انصراف
                  </button>
                </div>
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {draft.gallery.map((item) => (
                <div
                  key={item.src}
                  className="group relative overflow-hidden rounded-2xl bg-white ring-1 ring-slate-100"
                >
                  <RuntimeImage
                    src={item.src}
                    alt={item.alt || "gallery"}
                    className="h-24 w-full object-cover"
                  />
                  <span className="absolute bottom-2 left-2 rounded-full bg-white/90 px-2 py-1 text-[10px] font-black text-slate-700 shadow">گالری</span>
                  <button
                    type="button"
                    onClick={() => { void removeGallery(item.src); }}
                    className="absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-rose-600 opacity-0 shadow group-hover:opacity-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3 rounded-2xl bg-slate-950/95 p-3 ring-1 ring-slate-900/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-black text-white">ویدیوی معرفی</p>
                <p className="mt-1 text-[11px] font-bold text-slate-400">
                  پیش‌نمایش ویدیو همراه با پخش، توقف، تایم‌لاین و تمام‌صفحه.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setManualVideoOpen((prev) => !prev)} className="admin-soft-link bg-white/10 text-white ring-white/10 hover:bg-white/20">
                  <ImagePlus className="h-3.5 w-3.5" /> {manualVideoOpen ? "بستن لینک دستی" : "تنظیم لینک دستی"}
                </button>
                {draft.videoUrl ? (
                  <button type="button" onClick={() => { void removeVideo(); }} className="admin-soft-link bg-rose-500/15 text-rose-100 ring-rose-400/20 hover:bg-rose-500/25">
                    <X className="h-3.5 w-3.5" /> حذف ویدیو
                  </button>
                ) : null}
                <label className={cn("admin-soft-link cursor-pointer bg-white text-slate-950 ring-white hover:bg-slate-100", uploading === "video" && "pointer-events-none opacity-75")}>
                  {uploading === "video" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Video className="h-3.5 w-3.5" />
                  )}
                  آپلود ویدیو
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    disabled={uploading === "video"}
                    className="hidden"
                    onChange={(e) => { void onUploadVideo(e.target.files?.[0]); e.currentTarget.value = ""; }}
                  />
                </label>
              </div>
            </div>
            <ContentVideoPlayer
              src={draft.videoUrl}
              title={draft.title || copy.emptyTitle}
            />
            {manualVideoOpen ? (
              <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-100">
                <Field
                  label="آدرس ویدیو برای ویرایش دستی"
                  hint="برای پخش مستقیم، فایل MP4 یا WEBM وارد کن."
                >
                  <TextInput
                    value={draft.videoUrl}
                    onChange={(v) => set("videoUrl", v)}
                    placeholder="https://example.com/video.mp4"
                  />
                </Field>
              </div>
            ) : null}
          </div>
        </Section>

        {entity === "campaigns" ? (
          <CampaignFields draft={draft} set={set} />
        ) : entity === "ideas" ? (
          <IdeaFields draft={draft} set={set} title="فیلدهای تخصصی ایده" />
        ) : (
          <NeedFields draft={draft} set={set} title="فیلدهای تخصصی نیاز" />
        )}

        {showComments && draft.id ? (
          <AdminInlineComments
            entityType={commentsEntityType(entity)}
            entityId={draft.id}
            entityTitle={draft.title}
            onRowsChange={({ count }) => set("commentCount", String(count))}
          />
        ) : null}

        <Section title="یادداشت ادمین و ثبت">
          <Field label="دلیل/یادداشت Audit">
            <TextArea
              value={draft.reason}
              onChange={(v) => set("reason", v)}
              rows={3}
              placeholder="مثلاً: تأیید محتوا پس از اصلاح تصاویر"
            />
          </Field>
          <div className="mt-4 flex flex-wrap gap-2">
            {hasChanges ? (
              <Button onClick={onSave} disabled={saving}>
                <Save className="h-4 w-4" />{" "}
                {saving ? "در حال ذخیره…" : draft.id ? "ثبت تغییرات" : "ثبت محتوا"}
              </Button>
            ) : null}
            {showCreateAction ? (
              <Button variant="secondary" onClick={onCreate}>
                فرم جدید
              </Button>
            ) : null}
            {selectedItem ? (
              <Badge tone="emerald">
                آخرین آپدیت: {selectedItem.updatedAtFa || "—"}
              </Badge>
            ) : null}
          </div>
        </Section>
      </div>
    </Card>
  );
}

function formatVideoTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "۰:۰۰";
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes.toLocaleString("fa-IR")}:${String(rest).padStart(2, "0")}`;
}

function ContentVideoPlayer({ src, title }: { src?: string; title: string }) {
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
    return () =>
      document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  if (!src)
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-white/5 p-5 text-center text-xs font-black leading-6 text-slate-400">
        هنوز ویدیویی ثبت نشده است.
      </div>
    );

  async function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) await video.play().catch(() => setFailed(true));
    else video.pause();
  }
  async function toggleFullscreen() {
    const target = frameRef.current;
    if (!target) return;
    if (document.fullscreenElement)
      await document.exitFullscreen().catch(() => undefined);
    else if (target.requestFullscreen)
      await target.requestFullscreen().catch(() => undefined);
  }
  function seek(value: string) {
    const video = videoRef.current;
    const next = Number(value);
    if (!video || !Number.isFinite(next)) return;
    video.currentTime = next;
    setCurrentTime(next);
  }

  return (
    <div
      ref={frameRef}
      className="admin-video-shell overflow-hidden rounded-[1.2rem] bg-black ring-1 ring-white/10"
    >
      <div
        className={cn(
          "admin-video-stage relative bg-black",
          fullscreen ? "h-screen" : "h-56",
        )}
      >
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
        <button
          type="button"
          onClick={togglePlay}
          className="absolute inset-0 cursor-pointer"
          aria-label="کنترل پخش ویدیو"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 to-transparent" />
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
              aria-label="تایم‌لاین ویدیو"
            />
            <span>{formatVideoTime(duration)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="max-w-[55%] truncate text-xs font-black text-white">
              {title}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-2xl bg-white px-3 text-xs font-black text-slate-950 transition hover:-translate-y-0.5"
              >
                {playing ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {playing ? "توقف" : "پخش"}
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-2xl bg-violet-600 px-3 text-xs font-black text-white transition hover:-translate-y-0.5 hover:bg-violet-700"
              >
                {fullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                {fullscreen ? "بازگشت" : "تمام‌صفحه"}
              </button>
            </div>
          </div>
        </div>
      </div>
      {failed ? (
        <div className="bg-amber-50 px-4 py-3 text-xs font-bold text-amber-800">
          ویدیو قابل پخش نشد. فایل مستقیم MP4 یا WEBM وارد کن.
        </div>
      ) : null}
    </div>
  );
}

function StructuredRowsEditor({
  title,
  hint,
  value,
  onChange,
  emptyRow,
  renderRow,
  addLabel = "افزودن مورد",
  maxRows,
}: {
  title: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  emptyRow: DraftJsonRow;
  renderRow: (args: {
    row: DraftJsonRow;
    index: number;
    update: (patch: DraftJsonRow) => void;
  }) => ReactNode;
  addLabel?: string;
  maxRows?: number;
}) {
  const rows = parseDraftJsonRows(value);
  const visibleRows = rows.length ? rows : [emptyRow];
  const commit = (nextRows: DraftJsonRow[]) => onChange(stringifyDraftRows(nextRows));
  const moveRow = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    const nextRows = [...rows];
    const [item] = nextRows.splice(index, 1);
    nextRows.splice(target, 0, item);
    commit(nextRows);
  };

  return (
    <div className="rounded-[1.35rem] bg-slate-50 p-3 ring-1 ring-slate-100">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-black text-slate-700">{title}</p>
          {hint ? <p className="mt-1 text-[11px] font-bold leading-5 text-slate-400">{hint}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => { if (!maxRows || rows.length < maxRows) commit([...rows, emptyRow]); }}
          disabled={Boolean(maxRows && rows.length >= maxRows)}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-violet-700 px-3 text-[11px] font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" /> {addLabel}
        </button>
      </div>
      <div className="space-y-3">
        {visibleRows.map((row, index) => (
          <div key={index} className="rounded-2xl bg-white p-3 ring-1 ring-slate-100">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-black text-slate-400">مورد {(index + 1).toLocaleString("fa-IR")}</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => moveRow(index, -1)} disabled={index === 0 || !rows.length} className="inline-flex h-7 cursor-pointer items-center rounded-xl bg-white px-2 text-[11px] font-black text-slate-500 ring-1 ring-slate-100 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">بالا</button>
                <button type="button" onClick={() => moveRow(index, 1)} disabled={index === rows.length - 1 || !rows.length} className="inline-flex h-7 cursor-pointer items-center rounded-xl bg-white px-2 text-[11px] font-black text-slate-500 ring-1 ring-slate-100 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">پایین</button>
                <button
                  type="button"
                  onClick={() => commit(rows.filter((_, i) => i !== index))}
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-xl bg-rose-50 px-2 text-[11px] font-black text-rose-600 ring-1 ring-rose-100 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" /> حذف
                </button>
              </div>
            </div>
            {renderRow({
              row,
              index,
              update: (patch) => {
                const base = rows.length ? rows : [emptyRow];
                const next = base.map((item, i) => (i === index ? { ...item, ...patch } : item));
                commit(next);
              },
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function IdeaFields({
  draft,
  set,
  title = "فیلدهای تخصصی نیاز",
}: {
  draft: Draft;
  set: <K extends keyof Draft>(key: K, value: Draft[K]) => void;
  title?: string;
}) {
  return (
    <Section title={title}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="مخاطب هدف">
          <TextInput
            value={draft.audience}
            onChange={(v) => set("audience", v)}
          />
        </Field>
        <Field label="وضعیت راه‌حل">
          <Select
            value={draft.solutionStatus}
            onChange={(v) => set("solutionStatus", v)}
          >
            {[
              "بدون راه‌حل",
              "راه‌حل دستی دارد",
              "در حال ساخت",
              "محصول مرتبط دارد",
            ].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="مرحله ایده/نیاز">
          <Select value={draft.stage} onChange={(v) => set("stage", v)}>
            {IDEA_STAGE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s || "بدون مرحله"}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="قیمت مورد انتظار">
          <MoneyInput
            value={draft.expectedPrice}
            onValueChange={(v) => set("expectedPrice", v)}
            placeholder="مثلاً 150,000"
            className="admin-input"
          />
        </Field>
        <Field label="فوریت">
          <TextInput
            value={draft.urgency}
            onChange={(v) => set("urgency", v)}
            placeholder="بالا، متوسط، پایین"
          />
        </Field>
        <Field label="لینک مرجع">
          <TextInput
            value={draft.referenceUrl}
            onChange={(v) => set("referenceUrl", v)}
          />
        </Field>
        <Field label="Demo URL">
          <TextInput
            value={draft.demoUrl}
            onChange={(v) => set("demoUrl", v)}
          />
        </Field>
        <Field label="امتیاز آمادگی">
          <TextInput
            value={draft.readinessScore}
            onChange={(v) => set("readinessScore", v)}
            placeholder="0 تا 100"
          />
        </Field>
      </div>

      <div className="mt-3 space-y-3">
        <Field label="راه‌حل فعلی / Context" hint="متن کلی زمینه مشکل؛ اگر راه‌حل‌های کاربران را پایین‌تر وارد کنی، کارت‌های صفحه جزئیات از همان لیست ساخته می‌شوند.">
          <TextArea
            value={draft.currentSolution}
            onChange={(v) => set("currentSolution", v)}
            rows={3}
          />
        </Field>

        <StructuredRowsEditor
          title="راه‌حل‌های فعلی کاربران"
          hint="هر مورد اینجا در بخش «راه‌حل‌های فعلی کاربران» صفحه جزئیات نمایش داده می‌شود."
          value={draft.currentSolutions}
          onChange={(value) => set("currentSolutions", value)}
          emptyRow={{ title: "", description: "", badge: "" }}
          addLabel="افزودن راه‌حل"
          renderRow={({ row, update }) => (
            <div className="grid gap-3 md:grid-cols-[1fr_160px]">
              <Field label="عنوان راه‌حل">
                <TextInput value={String(row.title ?? "")} onChange={(v) => update({ title: v })} placeholder="مثلاً اکسل و پیامک دستی" />
              </Field>
              <Field label="برچسب">
                <TextInput value={String(row.badge ?? "")} onChange={(v) => update({ badge: v })} placeholder="فعلی، دستی…" />
              </Field>
              <div className="md:col-span-2">
                <Field label="توضیح کوتاه">
                  <TextArea value={String(row.description ?? "")} onChange={(v) => update({ description: v })} rows={2} placeholder="کاربرها الان چطور این نیاز را دور می‌زنند؟" />
                </Field>
              </div>
            </div>
          )}
        />

        <Field label="صورت مسئله">
          <TextArea
            value={draft.problem}
            onChange={(v) => set("problem", v)}
            rows={3}
          />
        </Field>
        <Field label="راه‌حل پیشنهادی">
          <TextArea
            value={draft.solution}
            onChange={(v) => set("solution", v)}
            rows={3}
          />
        </Field>

        <StructuredRowsEditor
          title="محصولات مرتبط"
          hint="slug محصول را وارد کن؛ اگر محصول هنوز در دیتابیس نیست، عنوان و زیرعنوان هم بنویس تا در صفحه نیاز نمایش داده شود."
          value={draft.relatedProducts}
          onChange={(value) => set("relatedProducts", value)}
          emptyRow={{ title: "", slug: "", subtitle: "" }}
          addLabel="افزودن محصول مرتبط"
          renderRow={({ row, update }) => (
            <div className="grid gap-3 md:grid-cols-3">
              <Field label="عنوان نمایشی">
                <TextInput value={String(row.title ?? "")} onChange={(v) => update({ title: v })} placeholder="نام محصول" />
              </Field>
              <Field label="Slug محصول">
                <TextInput value={String(row.slug ?? "")} onChange={(v) => update({ slug: v })} placeholder="product-slug" />
              </Field>
              <Field label="زیرعنوان">
                <TextInput value={String(row.subtitle ?? "")} onChange={(v) => update({ subtitle: v })} placeholder="توضیح کوتاه" />
              </Field>
            </div>
          )}
        />

        <StructuredRowsEditor
          title="نیازهای مشابه"
          hint="slug نیاز مشابه را وارد کن؛ عنوان و مقدار حمایت فقط برای نمایش دستی استفاده می‌شود."
          value={draft.similarNeeds}
          onChange={(value) => set("similarNeeds", value)}
          emptyRow={{ title: "", slug: "", support: "" }}
          addLabel="افزودن نیاز مشابه"
          renderRow={({ row, update }) => (
            <div className="grid gap-3 md:grid-cols-[1fr_1fr_120px]">
              <Field label="عنوان نمایشی">
                <TextInput value={String(row.title ?? "")} onChange={(v) => update({ title: v })} placeholder="عنوان نیاز" />
              </Field>
              <Field label="Slug نیاز">
                <TextInput value={String(row.slug ?? "")} onChange={(v) => update({ slug: v })} placeholder="need-slug" />
              </Field>
              <Field label="حمایت">
                <MoneyInput value={String(row.support ?? "")} onValueChange={(value) => update({ support: value })} placeholder="0" className="admin-input" />
              </Field>
            </div>
          )}
        />

        <StructuredRowsEditor
          title="مسیر یک نیاز تا محصول"
          hint="مسیر با مرحله‌های پیش‌فرض رواج شروع می‌شود؛ ادمین می‌تواند مرحله‌ها را کم، زیاد، ویرایش یا جابه‌جا کند."
          value={draft.timelineSteps}
          onChange={(value) => set("timelineSteps", value)}
          emptyRow={{ title: "", date: "", done: false }}
          addLabel="افزودن مرحله مسیر"
          renderRow={({ row, update }) => (
            <div className="grid gap-3 md:grid-cols-[1fr_180px_150px]">
              <Field label="عنوان مرحله">
                <TextInput value={String(row.title ?? "")} onChange={(v) => update({ title: v })} placeholder="مثلاً طراحی MVP" />
              </Field>
              <Field label="زمان/وضعیت نمایشی">
                <TextInput value={String(row.date ?? "")} onChange={(v) => update({ date: v })} placeholder="مثلاً هفته آینده" />
              </Field>
              <Field label="انجام شده؟">
                <Select value={row.done === true ? "true" : "false"} onChange={(v) => update({ done: v === "true" })}>
                  <option value="false">در انتظار</option>
                  <option value="true">انجام شده</option>
                </Select>
              </Field>
            </div>
          )}
        />

        <div className="grid gap-3 md:grid-cols-[1fr_220px]">
          <Field label="آخرین آپدیت سازنده" hint="اگر خالی باشد، در صفحه جزئیات هیچ باکس آخرین آپدیت نمایش داده نمی‌شود.">
            <TextArea
              value={draft.builderUpdateText}
              onChange={(v) => set("builderUpdateText", v)}
              rows={3}
            />
          </Field>
          <Field label="تاریخ آپدیت سازنده">
            <TextInput
              type="datetime-local"
              value={draft.builderUpdateAt}
              onChange={(v) => set("builderUpdateAt", v)}
            />
          </Field>
        </div>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <Field label="خواهان‌ها">
          <TextInput
            value={draft.wantsCount}
            onChange={(v) => set("wantsCount", v)}
          />
        </Field>
        <Field label="تسترها">
          <TextInput
            value={draft.testersCount}
            onChange={(v) => set("testersCount", v)}
          />
        </Field>
        <Field label="حاضر به پرداخت">
          <TextInput
            value={draft.willingToPayCount}
            onChange={(v) => set("willingToPayCount", v)}
          />
        </Field>
        <Field label="دنبال‌کننده">
          <TextInput
            value={draft.followerCount}
            onChange={(v) => set("followerCount", v)}
          />
        </Field>
        <Field label="کامنت">
          <TextInput
            value={draft.commentCount}
            onChange={(v) => set("commentCount", v)}
          />
        </Field>
        <Field label="مبلغ جمع‌شده">
          <MoneyInput
            value={draft.collectedAmount}
            onValueChange={(v) => set("collectedAmount", v)}
            className="admin-input"
          />
        </Field>
      </div>
      <div className="mt-3">
        <Field label="نمایش عمومی">
          <Select
            value={draft.allowPublic}
            onChange={(v) => set("allowPublic", v)}
          >
            <option value="true">بله، عمومی باشد</option>
            <option value="false">خیر، مخفی بماند</option>
          </Select>
        </Field>
      </div>
    </Section>
  );
}


function NeedFields({
  draft,
  set,
  title = "فیلدهای تخصصی نیاز",
}: {
  draft: Draft;
  set: <K extends keyof Draft>(key: K, value: Draft[K]) => void;
  title?: string;
}) {
  return (
    <Section title={title}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="مخاطب هدف"><TextInput value={draft.audience} onChange={(v) => set("audience", v)} /></Field>
        <Field label="مبلغ مورد انتظار مالک نیاز"><MoneyInput value={draft.expectedPrice} onValueChange={(v) => set("expectedPrice", v)} placeholder="مثلاً 150,000" className="admin-input" /></Field>
        <Field label="فوریت">
          <Select value={draft.urgency || "medium"} onChange={(v) => set("urgency", v)}>
            {NEED_URGENCY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </Field>
        <Field label="لینک مرجع / نمونه مشابه"><TextInput value={draft.referenceUrl} onChange={(v) => set("referenceUrl", v)} /></Field>
        <Field label="لینک دمو / نمونه"><TextInput value={draft.demoUrl} onChange={(v) => set("demoUrl", v)} /></Field>
      </div>

      <div className="mt-3 space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="صورت مسئله کوتاه و دقیق" hint="برای نیاز اجباری است؛ مشکل را بدون پیشنهاد راه‌حل تعریف کن."><TextArea value={draft.problem} onChange={(v) => set("problem", v)} rows={3} /></Field>
          <Field label="انتظار از یک راه‌حل خوب" hint="اختیاری؛ نتیجه یا ویژگی مورد انتظار را ثبت کن، نه طراحی محصول."><TextArea value={draft.solution} onChange={(v) => set("solution", v)} rows={3} /></Field>
        </div>

        <StructuredRowsEditor
          title="راه‌حل‌های فعلی کاربران"
          hint="فیلد تکی راه‌حل فعلی حذف شده است؛ همه راه‌حل‌ها با عنوان، توضیح و برچسب از این فهرست مدیریت می‌شوند."
          value={draft.currentSolutions}
          onChange={(value) => set("currentSolutions", value)}
          emptyRow={{ title: "", description: "", badge: "" }}
          addLabel="افزودن راه‌حل"
          renderRow={({ row, update }) => (
            <div className="grid gap-3 md:grid-cols-[1fr_160px]">
              <Field label="عنوان راه‌حل"><TextInput value={String(row.title ?? "")} onChange={(v) => update({ title: v })} placeholder="مثلاً اکسل و پیامک دستی" /></Field>
              <Field label="برچسب"><TextInput value={String(row.badge ?? "")} onChange={(v) => update({ badge: v })} placeholder="دستی، گران…" /></Field>
              <div className="md:col-span-2"><Field label="توضیح کوتاه"><TextArea value={String(row.description ?? "")} onChange={(v) => update({ description: v })} rows={2} /></Field></div>
            </div>
          )}
        />

        <StructuredRowsEditor
          title="نیازهای مشابه"
          hint="فقط slug نیاز عمومی را وارد کن؛ تعداد حمایت همیشه از دیتابیس خوانده می‌شود و قابل ویرایش دستی نیست."
          value={draft.similarNeeds}
          onChange={(value) => set("similarNeeds", value)}
          emptyRow={{ slug: "" }}
          addLabel="افزودن نیاز مشابه"
          renderRow={({ row, update }) => <Field label="Slug نیاز"><TextInput value={String(row.slug ?? "")} onChange={(v) => update({ slug: v })} placeholder="need-slug" /></Field>}
        />

        <Field label="نمایش مسیر در صفحه عمومی" hint="مسیر ثابت می‌ماند؛ با این گزینه می‌توان نمایش آن را بدون حذف اطلاعات خاموش کرد.">
          <Select value={draft.showTimeline} onChange={(v) => set("showTimeline", v)}><option value="true">نمایش داده شود</option><option value="false">پنهان باشد</option></Select>
        </Field>

        <StructuredRowsEditor
          title="مسیر یک نیاز تا محصول"
          hint="برای هر مرحله تاریخ شمسی و یکی از سه وضعیت انجام‌شده، مرحله فعلی یا برنامه‌ریزی‌شده را تعیین کن."
          value={draft.timelineSteps}
          onChange={(value) => set("timelineSteps", value)}
          emptyRow={{ title: "", date: "", status: "planned" }}
          addLabel="افزودن مرحله مسیر"
          renderRow={({ row, update }) => (
            <div className="grid gap-3 md:grid-cols-[1fr_220px_180px]">
              <Field label="عنوان مرحله"><TextInput value={String(row.title ?? "")} onChange={(v) => update({ title: v })} placeholder="مثلاً طراحی MVP" /></Field>
              <Field label="تاریخ شمسی">
                <DatePicker value={String(row.date ?? "") || undefined} onChange={(date: DateObject | null) => update({ date: date ? date.format("YYYY/MM/DD") : "" })} calendar={persian} locale={persian_fa} format="YYYY/MM/DD" calendarPosition="bottom-right" inputClass="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-violet-300" />
              </Field>
              <Field label="وضعیت"><Select value={String(row.status ?? (row.done === true ? "done" : "planned"))} onChange={(v) => update({ status: v, done: undefined })}><option value="done">انجام‌شده</option><option value="current">مرحله فعلی</option><option value="planned">برنامه‌ریزی‌شده</option></Select></Field>
            </div>
          )}
        />

        <Field label="آخرین آپدیت سازنده" hint="تاریخ این بخش به‌صورت خودکار و فقط هنگام تغییر متن ثبت می‌شود."><TextArea value={draft.builderUpdateText} onChange={(v) => set("builderUpdateText", v)} rows={3} /></Field>

        <Field label="نمایش عمومی" hint="در حالت مخفی، نیاز حتی با لینک مستقیم برای کاربر عمومی باز نمی‌شود.">
          <Select value={draft.allowPublic} onChange={(v) => set("allowPublic", v)}><option value="true">بله، عمومی باشد</option><option value="false">خیر، مخفی بماند</option></Select>
        </Field>
      </div>
    </Section>
  );
}

function CampaignFields({
  draft,
  set,
}: {
  draft: Draft;
  set: <K extends keyof Draft>(key: K, value: Draft[K]) => void;
}) {
  const digitsOnly = (value: string) => normalizeDigits(value).replace(/[^0-9]/g, "");
  const moneyLabel = (value: string) => {
    const amount = Number(digitsOnly(value));
    return Number.isFinite(amount) && amount > 0 ? `${amount.toLocaleString("fa-IR")} تومان` : "۰ تومان";
  };

  return (
    <div className="space-y-4">
      <Section title="ساختار و نوع همراهی">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="مرحله ساخت">
            <Select value={draft.stage || "idea"} onChange={(v) => set("stage", v)}>
              {CAMPAIGN_STAGE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
          </Field>
          <Field label="نوع همراهی">
            <Select value={draft.campaignType || "pre-access"} onChange={(v) => set("campaignType", v)}>
              {CAMPAIGN_TYPE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
          </Field>
          <Field label="مدل تأمین مالی">
            <Select value={draft.fundingModel || "all-or-nothing"} onChange={(v) => set("fundingModel", v)}>
              {CAMPAIGN_FUNDING_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
          </Field>
          <Field label="عنوان هدیه یا دسترسی" hint="فقط وقتی همراهی پاداش، پیش‌خرید یا دسترسی مشخص دارد پر شود.">
            <TextInput value={draft.gift} onChange={(v) => set("gift", v)} placeholder="مثلاً دسترسی سه‌ماهه نسخه حرفه‌ای" />
          </Field>
          <Field label="نقش سازنده">
            <TextInput value={draft.makerRole} onChange={(v) => set("makerRole", v)} placeholder="مثلاً بنیان‌گذار و مدیر محصول" />
          </Field>
          <Field label="Slug نیاز مبنا" hint="اختیاری؛ نیاز باید در سیستم وجود داشته باشد.">
            <TextInput value={draft.needId} onChange={(v) => set("needId", v.trim())} placeholder="need-slug" />
          </Field>
          <Field label="Slug محصول مرتبط" hint="اختیاری؛ محصول باید در سیستم وجود داشته باشد.">
            <TextInput value={draft.productId} onChange={(v) => set("productId", v.trim())} placeholder="product-slug" />
          </Field>
        </div>
      </Section>

      <Section title="هدف مالی و پرداخت">
        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-violet-50 px-4 py-3 ring-1 ring-violet-100">
            <p className="text-[11px] font-black text-violet-500">مبلغ جمع‌شده از پرداخت موفق</p>
            <p className="mt-1 text-lg font-black text-violet-900">{moneyLabel(draft.currentAmount)}</p>
          </div>
          <div className="rounded-2xl bg-violet-50 px-4 py-3 ring-1 ring-violet-100">
            <p className="text-[11px] font-black text-violet-500">همراهان واقعی</p>
            <p className="mt-1 text-lg font-black text-violet-900">{Number(digitsOnly(draft.supporterCount) || 0).toLocaleString("fa-IR")} نفر</p>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="هدف مالی">
            <MoneyInput value={draft.targetAmount} onValueChange={(v) => set("targetAmount", v)} placeholder="مثلاً 50,000,000" className="admin-input" />
          </Field>
          <Field label="اجازه حمایت آزاد" hint="حامی بدون انتخاب سطح هدیه می‌تواند مبلغ دلخواه بپردازد.">
            <Select value={draft.allowOpenSupport} onChange={(v) => set("allowOpenSupport", v)}>
              <option value="false">غیرفعال</option>
              <option value="true">فعال</option>
            </Select>
          </Field>
          {draft.allowOpenSupport === "true" ? <Field label="حداقل مبلغ حمایت آزاد">
            <MoneyInput value={draft.openSupportMinAmount} onValueChange={(v) => set("openSupportMinAmount", v)} placeholder="مثلاً 100,000" className="admin-input" />
          </Field> : null}
          <Field label="مدت کمپین (روز)">
            <TextInput value={draft.durationDays} onChange={(v) => set("durationDays", digitsOnly(v))} placeholder="30" />
          </Field>
          <Field label="کارمزد رواج (%)">
            <TextInput value={draft.feePercent} onChange={(v) => set("feePercent", normalizeDigits(v).replace(/[^0-9.]/g, ""))} placeholder={String(DEFAULT_CAMPAIGN_FEE_PERCENT)} />
          </Field>
          <Field label="امکان پرداخت فعلی">
            <Select value={draft.paymentEnabled} onChange={(v) => set("paymentEnabled", v)}>
              <option value="false">غیرفعال</option>
              <option value="true">فعال</option>
            </Select>
          </Field>
          <Field label="فعال‌سازی پرداخت هنگام انتشار" hint="اگر خاموش باشد، انتشار زمان‌بندی‌شده پرداخت را خودکار فعال نمی‌کند.">
            <Select value={draft.enablePaymentsOnPublish} onChange={(v) => set("enablePaymentsOnPublish", v)}>
              <option value="true">فعال شود</option>
              <option value="false">غیرفعال بماند</option>
            </Select>
          </Field>
          <Field label="تاریخ تحویل احتمالی" hint="باید بعد از پایان همراهی باشد.">
            <JalaliAdminDateTime value={draft.deliveryDate} onChange={(v) => set("deliveryDate", v)} />
          </Field>
          <div className="md:col-span-3 rounded-2xl border border-violet-100 bg-violet-50 p-4 text-xs font-bold leading-6 text-violet-700">
            حساب تسویه از پروفایل سازنده خوانده می‌شود و فقط از مسیر اختصاصی «تأیید حساب تسویه» قابل بررسی است؛ شبا در فرم همراهی ویرایش نمی‌شود.
          </div>
        </div>
        <div className="mt-3">
          <Field label="سیاست بازگشت وجه">
            <TextArea value={draft.refundPolicy} onChange={(v) => set("refundPolicy", v)} rows={3} placeholder="شرایط بازگشت وجه را شفاف و کوتاه بنویس." />
          </Field>
        </div>
      </Section>

      <Section title="پاداش‌ها و برنامه اجرا">
        <div className="space-y-3">
          <StructuredRowsEditor
            title="سطح‌های همراهی"
            hint="هر سطح باید عنوان، مبلغ ثابت، نوع مزیت و شرایط تحویل مشخص داشته باشد."
            value={draft.rewards}
            onChange={(value) => set("rewards", value)}
            emptyRow={{ title: "", minAmount: "", description: "", delivery: "", kind: "physical", requiresShipping: true }}
            addLabel="افزودن سطح"
            renderRow={({ row, update }) => (
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="عنوان"><TextInput value={String(row.title ?? "")} onChange={(v) => update({ title: v })} placeholder="مثلاً همراه آغازین" /></Field>
                <Field label="حداقل مبلغ"><MoneyInput value={String(row.minAmount ?? row.amount ?? "")} onValueChange={(v) => update({ minAmount: v, amount: undefined })} placeholder="100,000" className="admin-input" /></Field>
                <Field label="شرح"><TextArea value={String(row.description ?? "")} onChange={(v) => update({ description: v })} rows={2} /></Field>
                <Field label="زمان یا شیوه تحویل"><TextArea value={String(row.delivery ?? "")} onChange={(v) => update({ delivery: v })} rows={2} /></Field>
                <Field label="نوع هدیه">
                  <Select value={String(row.kind ?? "physical")} onChange={(v) => update({ kind: v, requiresShipping: v === "physical" })}>
                    <option value="physical">فیزیکی</option><option value="digital">دیجیتال</option><option value="service">خدمت</option><option value="access">دسترسی</option><option value="donation">بدون هدیه</option>
                  </Select>
                </Field>
                <Field label="ارسال پستی">
                  <Select value={String(Boolean(row.requiresShipping))} onChange={(v) => update({ requiresShipping: v === "true" })}>
                    <option value="true">نیازمند آدرس</option><option value="false">بدون آدرس</option>
                  </Select>
                </Field>
              </div>
            )}
          />

          <StructuredRowsEditor
            title="نقاط عطف مالی"
            hint="مشخص کن با رسیدن به هر مبلغ، چه خروجی‌ای تحویل می‌شود."
            value={draft.milestones}
            onChange={(value) => set("milestones", value)}
            emptyRow={{ title: "", targetAmount: "", description: "" }}
            addLabel="افزودن نقطه عطف"
            renderRow={({ row, update }) => (
              <div className="grid gap-3 md:grid-cols-[1fr_180px]">
                <Field label="عنوان"><TextInput value={String(row.title ?? "")} onChange={(v) => update({ title: v })} /></Field>
                <Field label="مبلغ هدف"><MoneyInput value={String(row.targetAmount ?? "")} onValueChange={(v) => update({ targetAmount: v })} className="admin-input" /></Field>
                <div className="md:col-span-2"><Field label="خروجی"><TextArea value={String(row.description ?? "")} onChange={(v) => update({ description: v })} rows={2} /></Field></div>
              </div>
            )}
          />

          <StructuredRowsEditor
            title="نقشه راه"
            value={draft.roadmap}
            onChange={(value) => set("roadmap", value)}
            emptyRow={{ title: "", description: "", date: "", status: "planned" }}
            addLabel="افزودن مرحله"
            renderRow={({ row, update }) => (
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="عنوان"><TextInput value={String(row.title ?? "")} onChange={(v) => update({ title: v })} /></Field>
                <Field label="وضعیت"><Select value={String(row.status ?? "planned")} onChange={(v) => update({ status: v })}><option value="done">انجام‌شده</option><option value="active">در حال انجام</option><option value="planned">برنامه‌ریزی‌شده</option></Select></Field>
                <Field label="زمان"><TextInput value={String(row.date ?? "")} onChange={(v) => update({ date: v })} placeholder="مثلاً شهریور ۱۴۰۵" /></Field>
                <Field label="توضیح"><TextArea value={String(row.description ?? "")} onChange={(v) => update({ description: v })} rows={2} /></Field>
              </div>
            )}
          />

          <StructuredRowsEditor
            title="پرسش‌های پرتکرار"
            value={draft.faq}
            onChange={(value) => set("faq", value)}
            emptyRow={{ question: "", answer: "" }}
            addLabel="افزودن پرسش"
            renderRow={({ row, update }) => (
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="پرسش"><TextArea value={String(row.question ?? row.title ?? "")} onChange={(v) => update({ question: v, title: undefined })} rows={2} /></Field>
                <Field label="پاسخ"><TextArea value={String(row.answer ?? row.description ?? "")} onChange={(v) => update({ answer: v, description: undefined })} rows={2} /></Field>
              </div>
            )}
          />
        </div>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-[1.35rem] border border-slate-100 bg-white p-4 shadow-sm shadow-slate-100/50">
      <h3 className="mb-3 text-sm font-black text-slate-900">{title}</h3>
      {children}
    </section>
  );
}
