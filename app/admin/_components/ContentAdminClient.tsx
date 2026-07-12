"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Eye,
  Flame,
  HeartHandshake,
  ExternalLink,
  Link2,
  Package,
  Pencil,
  Rocket,
  ImagePlus,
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
  Lightbulb,
  Star,
  Trash2,
  Upload,
  Users,
  Video,
  X,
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
const CONTENT_PAGE_SIZE = 8;
type GalleryItem = { src: string; alt?: string; title?: string; type?: string };
type UploadKind = "image" | "video" | "document";
type UploadSlot = "cover" | "gallery" | "video" | "document";
type UploadUsage = "cover" | "gallery" | "video" | "document";

function parseMediaUrls(input: string) {
  return input
    .split(/[\n,]+/)
    .map((item) => item.trim().replace(/^['"]|['"]$/g, ""))
    .filter(Boolean);
}

function appendGalleryUrls(current: GalleryItem[], urls: string[], fallbackTitle: string) {
  const seen = new Set<string>();
  const next: GalleryItem[] = [];

  for (const item of current) {
    const src = item.src.trim();
    if (!src || seen.has(src)) continue;
    seen.add(src);
    next.push({ ...item, src });
  }

  for (const src of urls) {
    if (seen.has(src)) continue;
    seen.add(src);
    next.push({ src, title: fallbackTitle, alt: fallbackTitle, type: "image" });
  }

  return next;
}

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
  refundPolicy?: string;
  deliveryDate?: string;
  durationDays?: string | number;
  minPledge?: string | number;
  rewards?: unknown;
  milestones?: unknown;
  roadmap?: unknown;
  faq?: unknown;
  bankAccountIban?: string;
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
  refundPolicy: string;
  deliveryDate: string;
  durationDays: string;
  minPledge: string;
  rewards: string;
  milestones: string;
  roadmap: string;
  faq: string;
  bankAccountIban: string;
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
  makerRole: "سازنده دعوت به همراهی",
  productId: "",
  needId: "",
  targetAmount: "",
  currentAmount: "0",
  supporterCount: "0",
  feePercent: "0",
  paymentEnabled: "false",
  refundPolicy: "",
  deliveryDate: "",
  durationDays: "30",
  minPledge: "",
  rewards: "[]",
  milestones: "[]",
  roadmap: "[]",
  faq: "[]",
  bankAccountIban: "",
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
    title: "مدیریت ایده‌ها",
    singular: "ایده",
    newLabel: "ایده جدید به نام کاربر",
    badge: "مدیریت ایده",
    description:
      "مرور، ساخت، ویرایش، تغییر مالک، رسانه، مرحله ساخت و مدیریت کامنت‌های ایده‌ها در همان صفحه.",
    icon: ImagePlus,
    createVerb: "ثبت ایده",
    endpoint: "/api/admin/needs",
    emptyTitle: "ایده به نام کاربر",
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

function toLocalInput(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localToIso(value: string) {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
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
    makerRole: item.makerRole ?? "سازنده دعوت به همراهی",
    productId: item.productId ?? "",
    needId: item.needId ?? "",
    targetAmount: String(item.targetAmount ?? ""),
    currentAmount: String(item.currentAmount ?? 0),
    supporterCount: String(item.supporterCount ?? 0),
    feePercent: String(item.feePercent ?? 0),
    paymentEnabled: String(item.paymentEnabled ?? false),
    refundPolicy: item.refundPolicy ?? "",
    deliveryDate: toLocalInput(item.deliveryDate),
    durationDays: String(item.durationDays ?? 30),
    minPledge: String(item.minPledge ?? ""),
    rewards: jsonText(item.rewards),
    milestones: jsonText(item.milestones),
    roadmap: jsonText(item.roadmap),
    faq: jsonText(item.faq),
    bankAccountIban: item.bankAccountIban ?? "",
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
    };
  }
  return common;
}

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-black text-slate-500">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-[11px] font-bold leading-5 text-slate-400">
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
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="admin-input"
    />
  );
}

function TextArea({
  value,
  onChange,
  placeholder,
  rows = 4,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="admin-textarea"
    />
  );
}

function Select({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="admin-select"
    >
      {children}
    </select>
  );
}

function isIdeaRecord(item: AdminContent) {
  const kind = String(
    item.contentKind ??
      item.metadata?.contentKind ??
      item.metadata?.sourceKind ??
      "",
  ).toLowerCase();
  return kind === "idea" || String(item.stage ?? "").includes("ایده");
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

function itemDateValue(
  item: AdminContent,
  key: "createdAt" | "updatedAt" | "publishedAt",
) {
  const raw = (item as unknown as Record<string, unknown>)[key];
  const time = typeof raw === "string" ? new Date(raw).getTime() : 0;
  return Number.isFinite(time) ? time : 0;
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

function sortValue(item: AdminContent, entity: Entity, sort: ContentSortKey) {
  switch (sort) {
    case "updated":
      return itemDateValue(item, "updatedAt");
    case "most_viewed":
      return metricViews(item, entity);
    case "popular":
      return metricPopularity(item, entity);
    case "most_discussed":
      return metricDiscussion(item);
    case "most_supported":
      return metricSupport(item, entity);
    case "most_ready":
      return metricReady(item);
    case "most_funded":
      return itemNumber(item, "currentAmount", "collectedAmount");
    case "newest":
    default:
      return (
        itemDateValue(item, "createdAt") || itemDateValue(item, "updatedAt")
      );
  }
}

function sortContentRows(
  rows: AdminContent[],
  entity: Entity,
  sort: ContentSortKey,
) {
  return [...rows].sort(
    (a, b) => sortValue(b, entity, sort) - sortValue(a, entity, sort),
  );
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
  const viewMode = mode ?? (initialId ? "detail" : "list");
  const isListMode = viewMode === "list";
  const isDetailMode = viewMode === "detail";
  const isEditMode = viewMode === "edit";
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
  const [selectedId, setSelectedId] = useState<string | undefined>(initialId);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<UploadSlot | null>(null);
  const [message, setMessage] = useState<{
    type: "ok" | "warning" | "error";
    text: string;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = items.filter((item) => {
      const okQ = !q || JSON.stringify(item).toLowerCase().includes(q);
      const okS = status === "all" || item.status === status;
      return okQ && okS;
    });
    return sortContentRows(rows, entity, sort);
  }, [items, query, status, sort, entity]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / CONTENT_PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagedItems = useMemo(
    () =>
      filtered.slice(
        (safePage - 1) * CONTENT_PAGE_SIZE,
        safePage * CONTENT_PAGE_SIZE,
      ),
    [filtered, safePage],
  );

  useEffect(() => {
    setPage(1);
  }, [query, status, sort, entity]);

  const metrics = useMemo(() => {
    const scheduled = items.filter(
      (item) =>
        item.scheduledApprovalAt &&
        new Date(item.scheduledApprovalAt).getTime() > metricsSnapshotAt,
    ).length;
    return {
      total: items.length,
      pending: items.filter((item) =>
        ["pending_review", "needs_edit", "draft"].includes(item.status),
      ).length,
      live: items.filter((item) =>
        ["approved", "published"].includes(item.status),
      ).length,
      scheduled,
    };
  }, [items, metricsSnapshotAt]);

  async function readJson(res: Response) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok)
      throw new Error(data.error || data.message || "عملیات ناموفق بود.");
    return data;
  }

  async function load() {
    setLoading(true);
    try {
      const detailId = selectedId || initialId;
      const detailPromise = detailId
        ? fetch(`${copy.endpoint}/${encodeURIComponent(detailId)}`, { cache: "no-store" })
            .then((res) => (res.ok ? res.json() : null))
            .then((json) => (json?.data ?? null) as AdminContent | null)
            .catch(() => null)
        : Promise.resolve(null);

      const [itemsRes, ownersRes, detailItem] = await Promise.all([
        fetch(copy.endpoint, { cache: "no-store" }),
        fetch("/api/admin/content-users", { cache: "no-store" }),
        detailPromise,
      ]);
      const itemsJson = await readJson(itemsRes);
      const ownersJson = await readJson(ownersRes);
      const rawRows = (itemsJson.data ?? []) as AdminContent[];
      let rows =
        entity === "ideas"
          ? rawRows.filter(isIdeaRecord)
          : entity === "needs"
            ? rawRows.filter((item) => !isIdeaRecord(item))
            : rawRows;

      if (detailItem) {
        const withoutCurrent = rows.filter((item) => item.id !== detailItem.id && item.slug !== detailItem.slug);
        rows = [detailItem, ...withoutCurrent];
      }

      if (
        entity === "ideas" &&
        detailId &&
        !rows.some((item) => item.id === detailId || item.slug === detailId)
      ) {
        const direct = rawRows.find(
          (item) => item.id === detailId || item.slug === detailId,
        );
        if (direct) rows = [direct, ...rows];
      }
      setItems(rows);
      setOwners(ownersJson.data ?? []);
      const wanted = detailItem ?? (detailId
        ? rows.find(
            (item) => item.id === detailId || item.slug === detailId,
          )
        : null);
      if (wanted) {
        setDraft(draftFromItem(wanted, entity));
        setSelectedId(wanted.id);
      } else if (isListMode) {
        setDraft({ ...EMPTY_DRAFT });
      }
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "خطا در دریافت داده‌ها",
      });
    } finally {
      setLoading(false);
    }
  }

  const loadKeyRef = useRef("");
  const loadKey = `${entity}:${initialId ?? ""}`;
  useEffect(() => {
    if (loadKeyRef.current === loadKey) return;
    loadKeyRef.current = loadKey;
    void load();
    // This effect intentionally has no dependency array. It prevents React from
    // comparing dependency arrays across hot reloads while still loading only
    // when the entity/id key changes.
  });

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
      const res = await fetch(
        isEdit
          ? `${copy.endpoint}/${encodeURIComponent(draft.id!)}`
          : copy.endpoint,
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payloadFromDraft(draft, entity)),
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

  async function quickStatus(item: AdminContent, nextStatus: string) {
    setMessage(null);
    try {
      const res = await fetch(
        `${copy.endpoint}/${encodeURIComponent(item.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...item,
            ownerId: item.ownerId || item.creatorId,
            status: nextStatus,
            reason: `تغییر سریع وضعیت به ${nextStatus}`,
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

  async function deleteItem(item: AdminContent) {
    const ok = window.confirm(
      `${copy.singular} «${item.title}» حذف شود؟ اگر وابستگی داشته باشد نرم‌حذف می‌شود.`,
    );
    if (!ok) return;
    setMessage(null);
    try {
      const res = await fetch(
        `${copy.endpoint}/${encodeURIComponent(item.id)}`,
        { method: "DELETE" },
      );
      const data = await readJson(res);
      const pendingApproval = Boolean(data?.data?.pendingApproval);
      setMessage({ type: pendingApproval ? "warning" : "ok", text: data.message || (pendingApproval ? "درخواست حذف برای تأیید دوم ثبت شد." : "حذف شد.") });
      if (!pendingApproval && draft.id === item.id) startCreate();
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
      // eslint-disable-next-line no-await-in-loop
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
              <Button variant="secondary" onClick={load} disabled={loading}>
                <RefreshCw className="h-4 w-4" /> به‌روزرسانی
              </Button>
            </div>
          }
        />
        <PermissionNotice critical />
        {message ? (
          <ToastNotice message={message} onClose={() => setMessage(null)} />
        ) : null}

        <div className="grid gap-3 md:grid-cols-4">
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
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`جستجو در ${copy.singular}، مالک، دسته یا slug…`}
                className="admin-search-input"
              />
            </label>
          </div>
          <div className="flex flex-col gap-3 bg-slate-50/70 p-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="grid w-full gap-3 sm:grid-cols-2 xl:max-w-[620px]">
              <ContentStatusFilter value={status} onChange={setStatus} />
              <ContentSortFilter entity={entity} value={sort} onChange={setSort} />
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
            <Badge tone="violet">{filtered.length.toLocaleString("fa-IR")} نتیجه</Badge>
          </div>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <LoadingRows />
            ) : filtered.length === 0 ? (
              <EmptyList singular={copy.singular} />
            ) : (
              pagedItems.map((item) => (
                <ContentRow
                  key={item.id}
                  item={item}
                  entity={entity}
                  onStatus={quickStatus}
                  onDelete={deleteItem}
                />
              ))
            )}
          </div>
          {!loading && filtered.length > CONTENT_PAGE_SIZE ? (
            <ContentPagination
              page={safePage}
              pageCount={pageCount}
              total={filtered.length}
              pageSize={CONTENT_PAGE_SIZE}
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
          action={<Link href={adminBasePath} className="admin-soft-link">بازگشت به لیست</Link>}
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
        <PageHeader
          title={`جزئیات ${copy.singular}`}
          description="نمای کامل محتوا و فرم مدیریت در همین صفحه قرار دارد؛ دکمه ذخیره فقط وقتی تغییری انجام شده باشد نمایش داده می‌شود."
          badge={copy.badge}
          action={
            <div className="flex flex-wrap gap-2">
              <Link href={adminBasePath} className="admin-soft-link">بازگشت به لیست</Link>
              <Link href={publicPath} target="_blank" className="admin-soft-link">مشاهده عمومی</Link>
              <Button variant="secondary" onClick={load} disabled={loading}><RefreshCw className="h-4 w-4" /> به‌روزرسانی</Button>
            </div>
          }
        />
        <PermissionNotice critical />
        {message ? <ToastNotice message={message} onClose={() => setMessage(null)} /> : null}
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
          fullPage
        />
        <ContentDetailPreview item={current} entity={entity} />
        {entity === "needs" ? <AdminNeedConnections needSlug={current.slug} /> : null}
        <Card className="p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-black text-slate-950">اقدام‌های مدیریتی</p>
              <p className="mt-1 text-xs font-bold text-slate-500">تغییر وضعیت، حذف، رسانه و محتوای نیاز از همین صفحه انجام می‌شود.</p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <SmartContentActions item={current} onStatus={quickStatus} />
              <Button size="sm" variant="danger" onClick={() => deleteItem(current)}><Trash2 className="h-4 w-4" /> حذف</Button>
            </div>
          </div>
        </Card>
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
        description="این صفحه فقط برای ویرایش محتواست؛ لیست و جزئیات هرکدام صفحه جدا دارند."
        badge={copy.badge}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={`${adminBasePath}/${encodeURIComponent(current.id)}`} className="admin-soft-link">بازگشت به جزئیات</Link>
            <Link href={adminBasePath} className="admin-soft-link">لیست {copy.singular}ها</Link>
            <Button variant="secondary" onClick={load} disabled={loading}><RefreshCw className="h-4 w-4" /> به‌روزرسانی</Button>
          </div>
        }
      />
      <PermissionNotice critical />
      {message ? <ToastNotice message={message} onClose={() => setMessage(null)} /> : null}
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
      {entity === "needs" ? <AdminNeedConnections needSlug={current.slug} /> : null}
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

function AdminNeedConnections({ needSlug }: { needSlug: string }) {
  const [data, setData] = useState<AdminNeedConnectionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);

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

  useEffect(() => {
    void loadConnections();
  }, [needSlug]);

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
              <Button size="sm" variant="danger" disabled={Boolean(busyKey)} onClick={() => { if (window.confirm(`«${item.title}» از این نیاز جدا شود؟`)) void updateConnection(item, "DELETE"); }}>{isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />} جدا کردن</Button>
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
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2"><Link2 className="h-5 w-5 text-violet-700" /><h2 className="text-base font-black text-slate-950">محصول‌ها و همراهی‌های نیاز</h2></div>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">ادمین می‌تواند مورد موجود را اضافه کند، ارتباط را جدا کند یا مستقیماً وارد صفحه ویرایش شود.</p>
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
            {connected.length ? <div className="grid gap-3 xl:grid-cols-2">{connected.map((item) => renderItem(item, true))}</div> : <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs font-bold text-slate-500">هنوز محصول یا همراهی‌ای به این نیاز اضافه نشده است.</p>}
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
            <img src={cover} alt={item.title} className="h-[320px] w-full object-cover opacity-95" />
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
                <InfoTile title="قیمت/بودجه مورد انتظار" value={String(item.expectedPrice || "—")} />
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
                  <img src={media.src} alt={media.alt || item.title} className="h-24 w-full object-cover" />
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
  onStatus: (item: AdminContent, nextStatus: string) => void | Promise<void>;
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
      <div className="grid gap-4 p-4 lg:grid-cols-[116px_minmax(0,1fr)] lg:p-5">
        <Link
          href={detailPath}
          className="group/media relative min-h-[116px] overflow-hidden rounded-[1.75rem] bg-slate-100 text-right ring-1 ring-slate-100 transition hover:ring-violet-200"
        >
          {item.coverImage || item.image ? (
            <img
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

        <div className="min-w-0 rounded-[1.75rem] border border-slate-100 bg-white/80 p-4 shadow-[0_14px_40px_rgba(15,23,42,0.04)] transition group-hover:border-violet-100 group-hover:shadow-[0_20px_60px_rgba(124,58,237,0.10)]">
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
                className="block max-w-full text-right text-lg font-black leading-8 text-slate-950 transition hover:text-violet-700"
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

          <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="grid gap-2 text-[11px] font-black text-slate-400 sm:grid-cols-2 lg:grid-cols-4">
              <span className="rounded-2xl bg-slate-50 px-3 py-2">مالک: {item.ownerName || item.creatorName || "—"}</span>
              <span className="rounded-2xl bg-slate-50 px-3 py-2">دسته: {item.category || "بدون دسته"}</span>
              <span className="rounded-2xl bg-slate-50 px-3 py-2">آپدیت: {item.updatedAtFa || item.publishedAtFa || "—"}</span>
              <span className="rounded-2xl bg-slate-50 px-3 py-2">
                {primaryMetric ? primaryMetric.toLocaleString("fa-IR") : "۰"} {entity === "campaigns" ? "همراه" : "تعامل"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 xl:justify-end">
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
      <div className="grid h-14 w-14 place-items-center rounded-3xl bg-white/18 shadow-[0_20px_50px_rgba(15,23,42,0.25)] ring-1 ring-white/25 backdrop-blur">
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

function ContentPagination({
  page,
  pageCount,
  total,
  pageSize,
  onPageChange,
}: {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}) {
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const pages = Array.from(
    { length: pageCount },
    (_, index) => index + 1,
  ).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);
  const compactPages = pages.reduce<number[]>((acc, p) => {
    const last = acc[acc.length - 1];
    if (last && p - last > 1) acc.push(-p);
    acc.push(p);
    return acc;
  }, []);
  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs font-black text-slate-500">
        نمایش {from.toLocaleString("fa-IR")} تا {to.toLocaleString("fa-IR")} از{" "}
        {total.toLocaleString("fa-IR")} مورد
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          قبلی
        </Button>
        <div className="flex flex-wrap gap-1.5">
          {compactPages.map((p) =>
            p < 0 ? (
              <span
                key={p}
                className="grid h-8 w-8 place-items-center rounded-xl text-xs font-black text-slate-400"
              >
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                className={cn(
                  "grid h-8 min-w-8 cursor-pointer place-items-center rounded-xl px-2 text-xs font-black transition",
                  p === page
                    ? "bg-violet-700 text-white shadow-lg shadow-violet-200"
                    : "bg-white text-slate-500 ring-1 ring-slate-100 hover:bg-violet-50 hover:text-violet-700",
                )}
              >
                {p.toLocaleString("fa-IR")}
              </button>
            ),
          )}
        </div>
        <Button
          size="sm"
          variant="secondary"
          disabled={page >= pageCount}
          onClick={() => onPageChange(Math.min(pageCount, page + 1))}
        >
          بعدی
        </Button>
      </div>
    </div>
  );
}

function SmartContentActions({
  item,
  onStatus,
}: {
  item: AdminContent;
  onStatus: (item: AdminContent, nextStatus: string) => void | Promise<void>;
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
          onClick={() => onStatus(item, "needs_edit")}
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
      <div className="border-b border-slate-100 bg-gradient-to-l from-violet-50 via-white to-white p-4">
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
          <div className="mb-3 flex items-center gap-3 rounded-3xl bg-slate-50 p-3 ring-1 ring-slate-100">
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
            <div className="relative overflow-hidden rounded-3xl bg-slate-100 ring-1 ring-slate-100">
              {draft.coverImage ? (
                <img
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
                <div className="rounded-3xl bg-slate-50 p-3 ring-1 ring-slate-100">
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

          <div className="mt-4 space-y-3 rounded-3xl bg-slate-50 p-3 ring-1 ring-slate-100">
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
              <div className="rounded-3xl bg-white p-3 ring-1 ring-slate-100">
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
                  <img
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

          <div className="mt-4 space-y-3 rounded-3xl bg-slate-950/95 p-3 ring-1 ring-slate-900/10">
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
              <div className="rounded-3xl bg-white p-3 ring-1 ring-slate-100">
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
      <div className="rounded-3xl border border-dashed border-white/15 bg-white/5 p-5 text-center text-xs font-black leading-6 text-slate-400">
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
          onClick={() => commit([...rows, emptyRow])}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-violet-700 px-3 text-[11px] font-black text-white transition hover:bg-violet-800"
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
          <TextInput
            value={draft.expectedPrice}
            onChange={(v) => set("expectedPrice", v)}
            placeholder="مثلاً 150000"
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
                <TextInput value={String(row.support ?? "")} onChange={(v) => update({ support: v.replace(/[^0-9]/g, "") })} placeholder="0" />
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
          <TextInput
            value={draft.collectedAmount}
            onChange={(v) => set("collectedAmount", v)}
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
        <Field label="مبلغ مورد انتظار مالک نیاز"><TextInput value={draft.expectedPrice} onChange={(v) => set("expectedPrice", v.replace(/[^0-9]/g, ""))} placeholder="مثلاً 150000" /></Field>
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
          <Field label="صورت مسئله کوتاه و دقیق"><TextArea value={draft.problem} onChange={(v) => set("problem", v)} rows={3} /></Field>
          <Field label="راه‌حل پیشنهادی"><TextArea value={draft.solution} onChange={(v) => set("solution", v)} rows={3} /></Field>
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
            <TextInput value={draft.targetAmount} onChange={(v) => set("targetAmount", digitsOnly(v))} placeholder="مثلاً 50000000" />
          </Field>
          <Field label="حداقل مبلغ همراهی">
            <TextInput value={draft.minPledge} onChange={(v) => set("minPledge", digitsOnly(v))} placeholder="مثلاً 100000" />
          </Field>
          <Field label="مدت کمپین (روز)">
            <TextInput value={draft.durationDays} onChange={(v) => set("durationDays", digitsOnly(v))} placeholder="30" />
          </Field>
          <Field label="کارمزد رواج (%)">
            <TextInput value={draft.feePercent} onChange={(v) => set("feePercent", normalizeDigits(v).replace(/[^0-9.]/g, ""))} placeholder="0" />
          </Field>
          <Field label="امکان پرداخت">
            <Select value={draft.paymentEnabled} onChange={(v) => set("paymentEnabled", v)}>
              <option value="false">غیرفعال</option>
              <option value="true">فعال</option>
            </Select>
          </Field>
          <Field label="تاریخ تحویل احتمالی" hint="باید بعد از پایان همراهی باشد.">
            <JalaliAdminDateTime value={draft.deliveryDate} onChange={(v) => set("deliveryDate", v)} />
          </Field>
          <div className="md:col-span-3">
            <Field label="شماره شبای تسویه" hint="فقط در پنل مدیریت و برای تسویه نگهداری می‌شود؛ در صفحه عمومی نمایش داده نخواهد شد.">
              <TextInput value={draft.bankAccountIban} onChange={(v) => set("bankAccountIban", normalizeDigits(v).toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="IR000000000000000000000000" />
            </Field>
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
            hint="هر سطح باید عنوان و حداقل مبلغ مشخص داشته باشد."
            value={draft.rewards}
            onChange={(value) => set("rewards", value)}
            emptyRow={{ title: "", minAmount: "", description: "", delivery: "", kind: "physical", requiresShipping: true }}
            addLabel="افزودن سطح"
            renderRow={({ row, update }) => (
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="عنوان"><TextInput value={String(row.title ?? "")} onChange={(v) => update({ title: v })} placeholder="مثلاً همراه آغازین" /></Field>
                <Field label="حداقل مبلغ"><TextInput value={String(row.minAmount ?? row.amount ?? "")} onChange={(v) => update({ minAmount: digitsOnly(v), amount: undefined })} placeholder="100000" /></Field>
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
                <Field label="مبلغ هدف"><TextInput value={String(row.targetAmount ?? "")} onChange={(v) => update({ targetAmount: digitsOnly(v) })} /></Field>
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
