"use client";
import { discussionAnchorId, readDiscussionDeepLinkId, scrollToDiscussionDeepLink } from "@/lib/discussion-deep-link";
import { DiscussionPager } from "@/components/discussions/DiscussionPager";
import { StableActionLabel } from "@/components/ui/StableActionLabel";

import MoneyInput from "@/components/forms/MoneyInput";
// صفحه جزئیات نیاز
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useParams } from "next/navigation";
import { useEntityInteraction } from "@/lib/hooks/useEntityInteraction";
import { useHasMounted } from "@/lib/hooks/useHasMounted";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { ResilientImage } from "@/components/media/ResilientImage";
import { EntityBreadcrumb } from "@/components/shared/EntityBreadcrumb";
import { withRawagReferral } from "@/lib/links/public-external-link";
import {
  X,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  Bookmark,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  CreditCard,
  FileSpreadsheet,
  FileText,
  ExternalLink,
  Flame,
  FlaskConical,
  Heart,
  Home,
  MessageCircle,
  Monitor,
  Package,
  Pencil,
  Rocket,
  Share2,
  ShieldCheck,
  Lightbulb,
  Link2,
  Plus,
  RefreshCw,
  Loader2,
  Star,
  TrendingUp,
  User,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

type Tone =
  | "violet"
  | "emerald"
  | "orange"
  | "amber"
  | "green"
  | "indigo"
  | "rose"
  | "slate";

type IconName =
  | "arrow"
  | "bar"
  | "bell"
  | "bookmark"
  | "building"
  | "card"
  | "check"
  | "chevron"
  | "doc"
  | "flame"
  | "flask"
  | "heart"
  | "home"
  | "message"
  | "monitor"
  | "package"
  | "rocket"
  | "share"
  | "shield"
  | "sheet"
  | "sparkles"
  | "lightbulb"
  | "refresh"
  | "star"
  | "trend"
  | "user"
  | "users"
  | "wallet"
  | "zap";

type Stat = {
  label: string;
  value: number | string;
  suffix?: string;
  hint?: string;
  icon: IconName;
  tone: Tone;
};

type ConnectionKind = "product" | "campaign";

type ConnectionOption = {
  kind: ConnectionKind;
  slug: string;
  title: string;
  subtitle: string;
  status: string;
  statusLabel: string;
  isPublic: boolean;
  ownerName?: string | null;
  canManage?: boolean;
  canEdit?: boolean;
};

export type NeedDetail = {
  slug: string;
  category: string;
  tag: string;
  title: string;
  description: string;
  summary: string;
  author: string;
  authorAvatar?: string | null;
  authorSlug?: string | null;
  authorOrganizationType?: string | null;
  authorProfileHref?: string | null;
  authorPlusBadge?: boolean;
  cover?: string | null;
  rank: string;
  supportCount: number;
  testers: number;
  payers: number;
  followers: number;
  expectedPrice: number;
  weeklyGrowth: number;
  collectedAmount?: number; // مبلغ واقعیِ جمع‌آوری‌شده از پرداخت‌ها (نیازهای DB)
  paymentDistribution?: { label: string; percent: number }[];
  paymentCount?: number;
  relatedProducts?: { title: string; slug: string; subtitle: string; icon?: string | null }[];
  relatedCampaigns?: { title: string; slug: string; subtitle: string; stage?: string | null; supporterCount: number }[];
  relatedCampaign?: { title: string; slug: string; subtitle: string; stage?: string | null; supporterCount: number } | null;
  similarNeeds?: { title: string; slug: string; support: number }[];
  timelineSteps?: { title: string; date?: string; status: "done" | "current" | "planned" }[];
  showTimeline?: boolean;
  builderUpdate?: { text: string; date?: string } | null;
  currentSolutions?: { title: string; description: string; badge?: string }[];
  introducedAt?: string;
  lastUpdate?: string;
  audience?: string | null;
  problem?: string | null;
  solution?: string | null;
  demoUrl?: string | null;
  urgency?: string | null;
  tags?: string[];
  referenceUrl?: string | null;
  reviewStatus?: string;
  ownerPreview?: boolean;
};

type ButtonVariant = "primary" | "violet" | "orange" | "ghost";

type DiscussionSort = "newest" | "popular" | "answered";

type DiscussionTag = "تجربه مشابه" | "پیشنهاد" | "سوال" | "گزارش مشکل";

type DiscussionReply = {
  id: number | string;
  name: string;
  avatar: string;
  avatarUrl?: string | null;
  plusBadge?: boolean;
  time: string;
  text: string;
  likes: number;
  liked?: boolean;
};

type NeedDiscussionApiReply = {
  id: string;
  user: string;
  avatar?: string | null;
  plusBadge?: boolean;
  role?: string;
  text: string;
  time: string;
  isMine?: boolean;
};

type NeedDiscussionApiItem = {
  replyCount?: number;
  repliesNextCursor?: string | null;
  id: string;
  user: string;
  avatar?: string | null;
  plusBadge?: boolean;
  question: string;
  tags: string[];
  likes: number;
  likedByMe: boolean;
  isMine: boolean;
  replies?: NeedDiscussionApiReply[];
};

type Comment = {
  replyCount?: number;
  repliesNextCursor?: string | null;
  id: number;
  dbId?: string; // شناسه‌ی واقعی گفت‌وگو در DB (برای persist لایک/ویرایش/حذف)
  isMine?: boolean;
  name: string;
  badge: DiscussionTag;
  time: string;
  avatar: string;
  avatarUrl?: string | null;
  plusBadge?: boolean;
  text: string;
  likes: number;
  liked?: boolean;
  replies: DiscussionReply[];
};

function emptyNeedDetail(slug?: string): NeedDetail {
  return {
    slug: slug ?? "",
    category: "نیاز",
    tag: "در حال دریافت",
    title: "",
    description: "",
    summary: "",
    author: "",
    cover: null,
    rank: "—",
    supportCount: 0,
    testers: 0,
    payers: 0,
    followers: 0,
    expectedPrice: 0,
    weeklyGrowth: 0,
    collectedAmount: 0,
    paymentDistribution: [],
    paymentCount: 0,
    relatedProducts: [],
    relatedCampaigns: [],
    relatedCampaign: null,
    similarNeeds: [],
    timelineSteps: [],
    showTimeline: true,
    currentSolutions: [],
    builderUpdate: null,
    tags: [],
  };
}


function parseRankFromText(value?: string | null): number | null {
  const normalized = String(value ?? "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[^\d]/g, "");
  const rank = Number(normalized);
  return Number.isFinite(rank) && rank > 0 ? rank : null;
}

function normalizeSlugForCompare(value?: string | null) {
  const text = String(value ?? "").trim();
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

const NEED_DISCUSSION_TAGS: DiscussionTag[] = ["تجربه مشابه", "پیشنهاد", "سوال", "گزارش مشکل"];
function asDiscussionTag(t: string | undefined): DiscussionTag {
  return NEED_DISCUSSION_TAGS.includes(t as DiscussionTag) ? (t as DiscussionTag) : "تجربه مشابه";
}

const iconMap: Record<IconName, LucideIcon> = {
  arrow: ArrowLeft,
  bar: BarChart3,
  bell: Bell,
  bookmark: Bookmark,
  building: Building2,
  card: CreditCard,
  check: Check,
  chevron: ChevronLeft,
  doc: FileText,
  flame: Flame,
  flask: FlaskConical,
  heart: Heart,
  home: Home,
  message: MessageCircle,
  monitor: Monitor,
  package: Package,
  rocket: Rocket,
  share: Share2,
  shield: ShieldCheck,
  sheet: FileSpreadsheet,
  sparkles: Star,
  lightbulb: Lightbulb,
  refresh: RefreshCw,
  star: Star,
  trend: TrendingUp,
  user: User,
  users: Users,
  wallet: Wallet,
  zap: Zap,
};

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function toPersianDigits(value: number | string) {
  return String(value).replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function formatNumber(value: number) {
  return toPersianDigits(new Intl.NumberFormat("fa-IR").format(value));
}

function formatToman(value: number) {
  return `${formatNumber(value)} تومان`;
}

function numericInput(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/\D/g, "");
}

const discussionTags: DiscussionTag[] = ["تجربه مشابه", "پیشنهاد", "سوال", "گزارش مشکل"];

const discussionFilterOptions = [
  { value: "همه", label: "همه نوع‌ها", hint: "نمایش همه پیام‌ها" },
  { value: "تجربه مشابه", label: "تجربه مشابه", hint: "کاربرانی با همین درد" },
  { value: "پیشنهاد", label: "پیشنهاد", hint: "پیشنهاد برای بهتر شدن" },
  { value: "سوال", label: "سوال", hint: "ابهام‌های کاربران" },
  { value: "گزارش مشکل", label: "گزارش مشکل", hint: "مشکل‌های جدی‌تر" },
] as const satisfies ReadonlyArray<{
  value: DiscussionTag | "همه";
  label: string;
  hint: string;
}>;

const discussionSortOptions = [
  { value: "newest", label: "جدیدترین", hint: "آخرین پیام‌ها اول" },
  { value: "popular", label: "محبوب‌ترین", hint: "براساس بیشترین لایک" },
  { value: "answered", label: "پاسخ‌دار", hint: "گفت‌وگوهای دارای پاسخ" },
] as const satisfies ReadonlyArray<{
  value: DiscussionSort;
  label: string;
  hint: string;
}>;

function tagClasses(tag: DiscussionTag) {
  const classes: Record<DiscussionTag, string> = {
    "تجربه مشابه": "bg-emerald-50 text-emerald-600 ring-emerald-100",
    "پیشنهاد": "bg-violet-50 text-violet-700 ring-violet-100",
    "سوال": "bg-sky-50 text-sky-600 ring-sky-100",
    "گزارش مشکل": "bg-orange-50 text-orange-600 ring-orange-100",
  };

  return classes[tag];
}

function getTotalReplies(items: Comment[]) {
  return items.reduce((total, item) => total + (item.replyCount ?? item.replies.length), 0);
}

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) {
  const CurrentIcon = iconMap[name];

  return (
    <CurrentIcon aria-hidden="true" className={className} strokeWidth={1.9} />
  );
}

function toneClasses(tone: Tone) {
  const tones: Record<Tone, string> = {
    violet: "bg-violet-100 text-violet-700 ring-violet-200",
    emerald: "bg-emerald-100 text-emerald-600 ring-emerald-200",
    orange: "bg-orange-100 text-orange-600 ring-orange-200",
    amber: "bg-amber-100 text-amber-600 ring-amber-200",
    green: "bg-green-100 text-green-600 ring-green-200",
    indigo: "bg-indigo-100 text-indigo-600 ring-indigo-200",
    rose: "bg-rose-100 text-rose-600 ring-rose-200",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
  };

  return tones[tone];
}


function DiscussionDropdown<T extends string>({
  value,
  options,
  isOpen,
  onToggle,
  onSelect,
  className,
}: {
  value: T;
  options: ReadonlyArray<{ value: T; label: string; hint: string }>;
  isOpen: boolean;
  onToggle: () => void;
  onSelect: (value: T) => void;
  className?: string;
}) {
  const selectedOption = options.find((option) => option.value === value) ?? options[0];
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const mounted = useHasMounted();

  // پنل را با position: fixed به body پورتال می‌کنیم تا overflow-hidden یا max-height والدها
  // (مثل مودالِ «همه گفت‌وگوها») هیچ‌وقت بازشدنش را نبُرند یا از کادر بیرون نزند.
  useEffect(() => {
    if (!isOpen) return;
    const update = () => { if (triggerRef.current) setRect(triggerRef.current.getBoundingClientRect()); };
    const cancelInitialUpdate = scheduleEffectTask(update);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      cancelInitialUpdate();
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [isOpen]);

  const panel =
    isOpen && mounted && rect
      ? createPortal(
          <div
            onClick={(event) => event.stopPropagation()}
            style={{
              position: "fixed",
              top: rect.bottom + 8,
              right: Math.max(8, window.innerWidth - rect.right),
              width: Math.max(rect.width, 168),
              maxWidth: "calc(100vw - 16px)",
              zIndex: 1000,
            }}
            className="animate-in fade-in slide-in-from-top-1 max-h-[min(60vh,340px)] overflow-y-auto overscroll-contain rounded-2xl border border-violet-100 bg-white p-1 shadow-[0_22px_58px_rgba(15,23,42,0.16)]"
          >
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onSelect(option.value)}
                  className={cn(
                    "group/item flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-right text-sm font-black leading-6 transition-all duration-250",
                    isSelected
                      ? "bg-violet-600 text-white shadow-[0_10px_24px_rgba(109,40,217,0.18)]"
                      : "text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                  )}
                >
                  <span className="safe-line truncate">{option.label}</span>
                  <span
                    className={cn(
                      "h-2 w-2 shrink-0 rounded-full transition-all duration-300",
                      isSelected
                        ? "bg-white shadow-[0_0_0_4px_rgba(255,255,255,0.22)]"
                        : "bg-slate-200 opacity-0 group-hover/item:opacity-100 group-hover/item:bg-violet-300",
                    )}
                  />
                </button>
              );
            })}
          </div>,
          document.body,
        )
      : null;

  return (
    <div
      className={cn("relative min-w-[140px]", className)}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={onToggle}
        className={cn(
          "group inline-flex min-h-10 w-full items-center justify-between gap-2 rounded-2xl border bg-white px-3 py-2 text-right text-sm font-black leading-6 shadow-[0_8px_22px_rgba(15,23,42,0.035)] outline-none transition-all duration-300",
          isOpen
            ? "border-violet-300 text-violet-700 ring-4 ring-violet-100/60"
            : "border-slate-200 text-slate-600 hover:border-violet-200 hover:bg-violet-50/45 hover:text-violet-700 hover:shadow-[0_12px_28px_rgba(109,40,217,0.10)]",
        )}
      >
        <span className="safe-line truncate">{selectedOption.label}</span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 transition-transform duration-300", isOpen && "rotate-180")}
          strokeWidth={2.2}
        />
      </button>

      {panel}
    </div>
  );
}

function GlobalAnimations() {
  return (
    <style jsx global>{`
      @keyframes softFloat {
        0%,
        100% {
          transform: translate3d(0, 0, 0);
        }
        50% {
          transform: translate3d(0, -8px, 0);
        }
      }

      @keyframes cardFadeIn {
        from {
          opacity: 0;
          transform: translateY(18px) scale(0.985);
        }
        to {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }

      @keyframes buttonGlow {
        0%,
        100% {
          box-shadow: 0 18px 38px rgba(109, 40, 217, 0.26);
        }
        50% {
          box-shadow: 0 24px 54px rgba(109, 40, 217, 0.38);
        }
      }

      @keyframes pulseRing {
        0%,
        100% {
          transform: scale(1);
          opacity: 0.48;
        }
        50% {
          transform: scale(1.1);
          opacity: 0.22;
        }
      }

      @keyframes ravajHeartBeat {
        0%,
        100% {
          transform: scale(1);
        }
        18% {
          transform: scale(1.22);
        }
        32% {
          transform: scale(0.96);
        }
        48% {
          transform: scale(1.14);
        }
        64% {
          transform: scale(1);
        }
      }

      .need-card-animate {
        animation: cardFadeIn 0.42s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      .support-button-active {
        animation: buttonGlow 2.4s ease-in-out infinite;
      }

      .pulse-ring {
        animation: pulseRing 2.8s ease-in-out infinite;
      }

      button:not(:disabled),
      a[href],
      [role="button"] {
        cursor: pointer;
      }

      button:disabled {
        cursor: not-allowed;
      }

      .persian-ui :where(button, a, p, h1, h2, h3, span, li) {
        text-rendering: geometricPrecision;
        -webkit-font-smoothing: antialiased;
      }

      .persian-ui :where(.safe-line, .safe-text) {
        line-height: 2.08;
        padding-top: 0.16em;
        padding-bottom: 0.06em;
        overflow: visible;
      }

      .persian-ui .safe-number {
        line-height: 1.58;
        padding-top: 0.18em;
        padding-bottom: 0.08em;
        overflow: visible;
      }

      .persian-ui :where(button, a) :where(.safe-line, .safe-text, .safe-number) {
        position: relative;
        z-index: 2;
      }

      .stat-card {
        position: relative;
        isolation: isolate;
        overflow: hidden;
        transition:
          border-color 260ms ease,
          box-shadow 260ms ease,
          background-color 260ms ease;
      }

      .stat-card::before,
      .stat-card::after {
        content: "";
        position: absolute;
        pointer-events: none;
      }

      .stat-card::before {
        inset: 0;
        z-index: 0;
        opacity: 0;
        background: linear-gradient(135deg, rgba(var(--stat-rgb), 0.105), rgba(255, 255, 255, 0.92) 48%, rgba(var(--stat-rgb), 0.055));
        transition: opacity 260ms ease;
      }

      .stat-card::after {
        inset-inline: 18px;
        top: 0;
        height: 2px;
        z-index: 0;
        border-radius: 999px;
        opacity: 0;
        transform: scaleX(0.42);
        background: linear-gradient(90deg, transparent, rgba(var(--stat-rgb), 0.78), transparent);
        transition: opacity 260ms ease, transform 260ms ease;
      }

      .stat-card:hover {
        border-color: rgba(var(--stat-rgb), 0.30);
        background-color: rgba(255, 255, 255, 0.98);
        box-shadow: 0 18px 44px rgba(var(--stat-rgb), 0.14);
      }

      .stat-card:hover::before {
        opacity: 1;
      }

      .stat-card:hover::after {
        opacity: 1;
        transform: scaleX(1);
      }

      .stat-card:hover .stat-icon {
        transform: scale(1.055);
        box-shadow: 0 12px 26px rgba(var(--stat-rgb), 0.17);
      }

      .stat-card:hover .stat-value {
        color: rgb(var(--stat-rgb));
      }

      .stat-card-violet { --stat-rgb: 109, 40, 217; }
      .stat-card-emerald { --stat-rgb: 5, 150, 105; }
      .stat-card-orange { --stat-rgb: 234, 88, 12; }
      .stat-card-amber { --stat-rgb: 217, 119, 6; }
      .stat-card-green { --stat-rgb: 22, 163, 74; }
      .stat-card-indigo { --stat-rgb: 79, 70, 229; }
      .stat-card-rose { --stat-rgb: 225, 29, 72; }
      .stat-card-slate { --stat-rgb: 71, 85, 105; }

      .ravaj-btn {
        isolation: isolate;
        will-change: transform, box-shadow, border-color, background-color, color;
      }

      .ravaj-btn::before,
      .ravaj-btn::after {
        content: "";
        position: absolute;
        pointer-events: none;
      }

      .ravaj-btn-icon {
        box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12);
        will-change: transform, background-color, color;
      }

      .ravaj-btn-primary {
        border-color: rgba(139, 92, 246, 0.68);
        color: #ffffff;
        background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.18),
          0 14px 30px rgba(109, 40, 217, 0.20);
      }

      .ravaj-btn-primary::before {
        inset: 0;
        z-index: -1;
        border-radius: inherit;
        background: linear-gradient(135deg, #6d28d9 0%, #7c3aed 48%, #8b5cf6 100%);
        transform: scaleX(0);
        transform-origin: right;
        transition: transform 360ms cubic-bezier(0.2, 0.85, 0.25, 1);
      }

      .ravaj-btn-primary::after {
        inset: -2px;
        z-index: -2;
        border-radius: inherit;
        background: linear-gradient(
          135deg,
          rgba(124, 58, 237, 0.42),
          rgba(167, 139, 250, 0.18),
          rgba(109, 40, 217, 0.22)
        );
        opacity: 0;
        filter: blur(12px);
        transition: opacity 280ms ease;
      }

      .ravaj-btn-primary:hover {
        border-color: rgba(196, 181, 253, 0.88);
        color: #ffffff;
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.20),
          0 22px 56px rgba(109, 40, 217, 0.26);
        transform: translateY(-2px);
        filter: none;
      }

      .ravaj-btn-primary:hover::before {
        transform: scaleX(1);
      }

      .ravaj-btn-primary:hover::after {
        opacity: 1;
      }

      .ravaj-btn-primary .ravaj-btn-icon {
        background: rgba(255, 255, 255, 0.16);
        color: #ffffff;
        box-shadow:
          inset 0 0 0 1px rgba(255, 255, 255, 0.20),
          0 8px 18px rgba(46, 16, 101, 0.10);
      }

      .ravaj-btn-primary:hover .ravaj-btn-icon {
        transform: translateX(-3px) rotate(-5deg) scale(1.06);
        background: rgba(255, 255, 255, 0.20);
        box-shadow:
          inset 0 0 0 1px rgba(255, 255, 255, 0.26),
          0 10px 22px rgba(46, 16, 101, 0.14);
      }

      .ravaj-btn-primary:hover .ravaj-btn-heart svg {
        animation: ravajHeartBeat 0.92s ease-in-out infinite;
        transform-origin: center;
      }

      .ravaj-btn-primary:hover .ravaj-btn-heart svg path {
        fill: rgba(255, 255, 255, 0.18);
      }

      .ravaj-btn-primary:hover .safe-text {
        text-shadow: 0 1px 12px rgba(255, 255, 255, 0.14);
      }

      .ravaj-btn-violet {
        border-color: #ddd0ff;
        color: #6d28d9;
        background: rgba(255, 255, 255, 0.94);
        box-shadow: 0 12px 26px rgba(109, 40, 217, 0.08);
      }

      .ravaj-btn-violet::before {
        inset: 0;
        z-index: -1;
        border-radius: inherit;
        background: linear-gradient(135deg, #6d28d9, #8b5cf6);
        transform: scaleX(0);
        transform-origin: right;
        transition: transform 360ms cubic-bezier(0.2, 0.85, 0.25, 1);
      }

      .ravaj-btn-violet:hover {
        color: #ffffff;
        border-color: transparent;
        box-shadow: 0 24px 62px rgba(109, 40, 217, 0.28);
        transform: translateY(-2px);
      }

      .ravaj-btn-violet:hover::before {
        transform: scaleX(1);
      }

      .ravaj-btn-violet .ravaj-btn-icon {
        color: currentColor;
        background: #f2ecff;
      }

      .ravaj-btn-violet:hover .ravaj-btn-icon {
        transform: translateX(-3px) rotate(-5deg) scale(1.06);
        background: rgba(255, 255, 255, 0.18);
      }

      .ravaj-btn-orange {
        border-color: #fed7aa;
        color: #ea580c;
        background: rgba(255, 255, 255, 0.94);
        box-shadow: 0 12px 26px rgba(249, 115, 22, 0.08);
      }

      .ravaj-btn-orange::before {
        inset: 0;
        z-index: -1;
        border-radius: inherit;
        background: linear-gradient(135deg, #fff7ed, #ffffff 48%, #ffedd5);
        opacity: 0;
        transition: opacity 260ms ease;
      }

      .ravaj-btn-orange::after {
        inset: -2px;
        z-index: -2;
        border-radius: inherit;
        background: linear-gradient(135deg, rgba(249, 115, 22, 0.48), rgba(251, 146, 60, 0.16), rgba(109, 40, 217, 0.20));
        opacity: 0;
        filter: blur(12px);
        transition: opacity 280ms ease;
      }

      .ravaj-btn-orange:hover {
        border-color: #fb923c;
        color: #c2410c;
        box-shadow: 0 24px 62px rgba(249, 115, 22, 0.22);
        transform: translateY(-2px);
      }

      .ravaj-btn-orange:hover::before,
      .ravaj-btn-orange:hover::after {
        opacity: 1;
      }

      .ravaj-btn-orange .ravaj-btn-icon {
        color: currentColor;
        background: #fff3e3;
      }

      .ravaj-btn-orange:hover .ravaj-btn-icon {
        transform: rotate(5deg) scale(1.06);
        background: #ffedd5;
      }

      .ravaj-btn-ghost {
        border-color: rgba(226, 232, 240, 0.95);
        color: #334155;
        background: rgba(255, 255, 255, 0.9);
        box-shadow: 0 10px 24px rgba(15, 23, 42, 0.045);
      }

      .ravaj-btn-ghost::before {
        inset: 0;
        z-index: -1;
        border-radius: inherit;
        background: linear-gradient(135deg, rgba(109, 40, 217, 0.10), rgba(255, 255, 255, 0.88));
        opacity: 0;
        transition: opacity 240ms ease;
      }

      .ravaj-btn-ghost:hover {
        color: #6d28d9;
        border-color: #d7c7ff;
        background: #ffffff;
        box-shadow: 0 20px 48px rgba(76, 29, 149, 0.16);
        transform: translateY(-1px);
      }

      .ravaj-btn-ghost:hover::before {
        opacity: 1;
      }

      .ravaj-btn-ghost .ravaj-btn-icon {
        color: currentColor;
        background: #f4f1fb;
      }

      .ravaj-btn-ghost:hover .ravaj-btn-icon {
        transform: translateX(-2px) rotate(-4deg) scale(1.05);
        background: #efe7ff;
      }

      .ravaj-btn.is-active {
        box-shadow: 0 0 0 4px rgba(139, 92, 246, 0.12), 0 18px 42px rgba(109, 40, 217, 0.18);
      }

      /* وضعیت «حمایتت ثبت شد» — ظاهر تکمیل‌شدهٔ پریمیوم */
      .ravaj-btn-primary.is-active {
        background: linear-gradient(135deg, #5b21b6 0%, #7c3aed 55%, #9333ea 100%);
        border-color: rgba(255, 255, 255, 0.38);
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.30),
          0 0 0 3px rgba(124, 58, 237, 0.14),
          0 16px 34px rgba(109, 40, 217, 0.30);
      }
      .ravaj-btn-primary.is-active .ravaj-btn-icon {
        background: rgba(255, 255, 255, 0.32);
        box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.18);
      }
      .ravaj-btn-primary.is-active svg { fill: currentColor; }

      .ravaj-btn:active {
        transform: translateY(0) scale(0.988);
      }

      .comment-action:hover svg {
        transform: translateY(-1px) scale(1.08);
      }

      @media (prefers-reduced-motion: no-preference) {
        .soft-float {
          animation: softFloat 5.5s ease-in-out infinite;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .need-card-animate,
        .soft-float,
        .support-button-active,
        .pulse-ring {
          animation: none !important;
        }

        .ravaj-btn,
        .ravaj-btn::before,
        .ravaj-btn::after,
        .ravaj-btn-icon,
        .ravaj-btn-icon svg,
        .comment-action svg,
        .stat-card,
        .stat-card::before,
        .stat-card::after,
        .stat-icon {
          transition: none !important;
        }
      }
    `}</style>
  );
}

function SectionCard({
  title,
  icon,
  headerAction,
  children,
  className,
  delay = 0,
  hover = true,
}: {
  title?: string;
  icon?: IconName;
  headerAction?: ReactNode;
  children: ReactNode;
  className?: string;
  delay?: number;
  hover?: boolean;
}) {
  return (
    <section
      style={{ animationDelay: `${delay}ms` }}
      className={cn(
        "need-card-animate relative h-fit self-start overflow-hidden rounded-[1.2rem] border border-slate-200/75 bg-white/[0.92] p-3.5 shadow-[0_14px_42px_rgba(15,23,42,0.05)] backdrop-blur transition-colors duration-300 ease-out sm:rounded-[1.7rem] sm:p-5",
        hover && "focus-within:border-violet-200",
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-l from-transparent via-violet-300/70 to-transparent opacity-70" />
      {title ? (
        <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
          <h2 className="safe-line min-w-0 flex-1 text-base font-black tracking-[-0.02em] text-[#18133D] sm:text-lg">
            {title}
          </h2>
          {headerAction ? (
            headerAction
          ) : icon ? (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100 transition duration-300 sm:h-10 sm:w-10">
              <Icon name={icon} />
            </span>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

function AnimatedButton({
  children,
  icon,
  variant = "primary",
  active = false,
  onClick,
  disabled = false,
  busy = false,
  centerActionLabel = false,
  className,
}: {
  children: ReactNode;
  icon?: IconName;
  variant?: ButtonVariant;
  active?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  busy?: boolean;
  centerActionLabel?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-busy={busy}
      className={cn(
        "ravaj-btn group relative min-h-11 min-w-0 items-center justify-center gap-2 overflow-hidden rounded-2xl border px-3 py-2.5 text-xs font-black leading-[1.9] transition-[background-color,border-color,box-shadow,color,filter,transform] duration-300 ease-out active:shadow-none sm:min-h-[58px] sm:gap-2.5 sm:px-5 sm:py-3.5 sm:text-sm",
        "inline-flex",
        `ravaj-btn-${variant}`,
        active && "is-active",
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      {icon ? (
        <span
          className={cn(
            "ravaj-btn-icon relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full ring-1 ring-current/10 transition-[background-color,color,box-shadow,transform] duration-300 ease-out sm:h-8 sm:w-8",
            icon === "heart" && "ravaj-btn-heart",
          )}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin sm:h-[18px] sm:w-[18px]" /> : <Icon name={icon} className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />}
        </span>
      ) : null}
      <span className={cn("safe-text relative z-10 block min-w-0 max-w-full py-[1px] leading-[1.9] sm:py-[2px] sm:leading-[2.1]", centerActionLabel ? "overflow-visible" : "overflow-hidden")}>
        {children}
      </span>
    </button>
  );
}

function StatCard({ stat, index }: { stat: Stat; index: number }) {
  const displayValue =
    typeof stat.value === "number" ? formatNumber(stat.value) : stat.value;

  return (
    <article
      style={{ animationDelay: `${index * 55}ms` }}
      className={cn(
        "group stat-card need-card-animate rounded-[1.1rem] border border-slate-200/80 bg-white/[0.94] p-3 shadow-[0_10px_26px_rgba(15,23,42,0.032)] sm:rounded-[1.35rem] sm:p-4",
        `stat-card-${stat.tone}`,
      )}
    >
      <div className="relative z-10 flex items-center justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <p className="safe-line text-[11px] font-black text-slate-600 sm:text-xs">{stat.label}</p>
          {stat.hint ? (
            <p className="safe-line mt-0.5 hidden truncate text-[10px] font-bold text-slate-400 transition-colors duration-300 group-hover:text-slate-500 sm:block">
              {stat.hint}
            </p>
          ) : null}
          <div className="mt-1 flex items-end gap-1 sm:mt-2 sm:gap-1.5">
            <span className="stat-value safe-number text-lg font-black tracking-[-0.04em] text-[#18133D] transition-colors duration-300 sm:text-2xl">
              {displayValue}
            </span>
            {stat.suffix ? (
              <span className="safe-line pb-1 text-[11px] font-bold text-slate-500">
                {stat.suffix}
              </span>
            ) : null}
          </div>
        </div>
        <span
          className={cn(
            "stat-icon grid h-10 w-10 shrink-0 place-items-center rounded-[0.9rem] ring-1 transition-[background-color,box-shadow,transform] duration-300 sm:h-12 sm:w-12 sm:rounded-[1rem]",
            toneClasses(stat.tone),
          )}
        >
          <Icon name={stat.icon} className="h-5 w-5 sm:h-6 sm:w-6" />
        </span>
      </div>
    </article>
  );
}

function SmallInteractiveCard({
  title,
  subtitle,
  icon,
  imageUrl,
  badge,
  tone = "violet",
  href,
}: {
  title: string;
  subtitle: string;
  icon: IconName;
  imageUrl?: string | null;
  badge?: string;
  tone?: Tone;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group relative grid grid-cols-[44px_1fr_18px] items-center gap-3 overflow-hidden rounded-[1.15rem] border border-slate-200/75 bg-white p-3 transition-[background-color,border-color,box-shadow,color] duration-300 hover:border-violet-200 hover:bg-violet-50/[0.34] hover:shadow-[0_14px_34px_rgba(76,29,149,0.08)] sm:block sm:rounded-2xl sm:p-4"
    >
      <span
        className={cn(
          "grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-2xl ring-1 transition duration-300 group-hover:scale-105 sm:h-12 sm:w-12",
          toneClasses(tone),
        )}
      >
        {imageUrl ? (
          <ResilientImage
            src={imageUrl}
            alt=""
            className="h-full w-full object-cover"
            fallback={<Icon name={icon} className="h-5 w-5" />}
          />
        ) : (
          <Icon name={icon} className="h-5 w-5 transition-transform duration-300 group-hover:rotate-6" />
        )}
      </span>

      <div className="min-w-0 sm:mt-4">
        {badge ? (
          <span className="mb-1.5 inline-flex rounded-full bg-violet-50 px-2 py-1 text-[9px] font-black text-violet-700 ring-1 ring-violet-100">
            {badge}
          </span>
        ) : null}
        <h3 className="safe-line truncate text-sm font-black leading-6 text-[#18133D] transition-colors duration-300 group-hover:text-violet-700 sm:min-h-10 sm:whitespace-normal">
          {title}
        </h3>
        <p className="safe-line mt-0.5 truncate text-[11px] font-extrabold text-slate-500 sm:mt-2 sm:text-xs sm:whitespace-normal">
          {subtitle}
        </p>
      </div>

      <ChevronLeft
        className="h-4 w-4 text-slate-300 transition-transform duration-300 group-hover:-translate-x-1 group-hover:text-violet-700 sm:absolute sm:left-4 sm:top-4"
        strokeWidth={2.2}
      />
    </Link>
  );
}

function RelatedProductsSection({
  className,
  delay = 320,
  items,
}: {
  className?: string;
  delay?: number;
  items?: { title: string; slug: string; subtitle: string; icon?: string | null }[];
}) {
  // محصولات واقعیِ هم‌دسته؛ در نبودِ آن‌ها فال‌بک نمونه
  const list = items && items.length > 0 ? items.map((p) => ({ title: p.title, subtitle: p.subtitle, icon: "package" as const, imageUrl: p.icon, href: `/products/${p.slug}` })) : [];
  if (list.length === 0) return null;
  return (
    <SectionCard title="محصولات مرتبط" icon="package" delay={delay} className={className}>
      <div className="grid gap-2 sm:gap-3 sm:grid-cols-3">
        {list.map((product) => (
          <SmallInteractiveCard
            key={product.title}
            title={product.title}
            subtitle={product.subtitle}
            icon={product.icon}
            imageUrl={product.imageUrl}
            tone="violet"
            href={product.href}
          />
        ))}
      </div>
    </SectionCard>
  );
}

function RelatedCampaignsSection({
  className,
  delay = 300,
  items,
}: {
  className?: string;
  delay?: number;
  items?: { title: string; slug: string; subtitle: string; stage?: string | null; supporterCount: number }[];
}) {
  const list = items && items.length > 0 ? items : [];
  if (list.length === 0) return null;
  return (
    <SectionCard title="همراهی‌های متصل" icon="rocket" delay={delay} className={className}>
      <div className="grid gap-2 sm:gap-3 sm:grid-cols-3">
        {list.map((campaign) => (
          <SmallInteractiveCard
            key={campaign.slug}
            title={campaign.title}
            subtitle={`${campaign.subtitle}${campaign.supporterCount > 0 ? ` • ${formatNumber(campaign.supporterCount)} همراه` : ""}`}
            badge={campaign.stage || "همراهی متصل"}
            icon="rocket"
            tone="emerald"
            href={`/hamrahi/${campaign.slug}`}
          />
        ))}
      </div>
    </SectionCard>
  );
}

function SimilarNeedsSection({
  className,
  delay = 360,
  items,
}: {
  className?: string;
  delay?: number;
  items?: { title: string; slug: string; support: number }[];
}) {
  const list = items && items.length > 0 ? items.map((n) => ({ title: n.title, support: n.support, icon: "lightbulb" as const, href: `/needs/${n.slug}` })) : [];
  if (list.length === 0) return null;
  return (
    <SectionCard title="نیازهای مشابه" icon="lightbulb" delay={delay} className={className}>
      <div className="grid gap-2 sm:gap-3 sm:grid-cols-3">
        {list.map((item) => (
          <SmallInteractiveCard
            key={item.title}
            title={item.title}
            subtitle={`حمایت: ${formatNumber(item.support)} نفر`}
            icon={item.icon}
            tone="slate"
            href={item.href}
          />
        ))}
      </div>
    </SectionCard>
  );
}

function DiscussionCommentCard({
  comment,
  repliesOpen,
  replyOpen,
  replyText,
  compact = false,
  highlighted = false,
  disableAnchor = false,
  onReplyTextChange,
  onSubmitReply,
  onCancelReply,
  onToggleLike,
  onToggleReplying,
  onToggleReplies,
}: {
  comment: Comment;
  repliesOpen: boolean;
  replyOpen: boolean;
  replyText: string;
  compact?: boolean;
  highlighted?: boolean;
  /** در لیستِ نامرئیِ اندازه‌گیری true می‌شود تا idِ تکراری (discussion-…) تولید نشود. */
  disableAnchor?: boolean;
  onReplyTextChange: (value: string) => void;
  onSubmitReply: (commentId: number) => void;
  onCancelReply: () => void;
  onToggleLike: (commentId: number, replyId?: number | string) => void;
  onToggleReplying: (commentId: number) => void;
  onToggleReplies: (commentId: number) => void;
}) {
  const params = useParams<{ slug: string }>();
  const [olderReplies, setOlderReplies] = useState<DiscussionReply[]>([]);
  const visibleReplies = [...olderReplies, ...comment.replies];

  return (
    <article
      id={!disableAnchor && comment.dbId ? discussionAnchorId(comment.dbId) : undefined}
      tabIndex={highlighted ? -1 : undefined}
      className={cn(
        "group/comment scroll-mt-28 rounded-[20px] border bg-white p-3 transition-all duration-500 hover:border-violet-200 hover:bg-violet-50/[0.22] sm:rounded-[24px] sm:p-4",
        compact && "p-3",
        // های‌لایتِ گفت‌وگوی دیپ‌لینک‌شده: رینگِ inset تا داخلِ کادر بماند و با overflow-hidden والد بریده/بیرون‌زده نشود.
        highlighted ? "border-violet-400 bg-violet-50/70 ring-2 ring-inset ring-violet-300" : "border-slate-200/70",
      )}
    >
      <div className="flex items-start gap-3">
        <IdentityAvatar
          avatar={comment.avatarUrl}
          name={comment.name}
          plusBadge={comment.plusBadge === true}
          className="h-9 w-9 sm:h-10 sm:w-10"
          avatarClassName="rounded-full bg-gradient-to-br from-violet-600 to-purple-700 text-sm font-black text-white shadow-lg shadow-violet-200"
          imgClassName="h-full w-full object-cover"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="safe-line text-sm font-black text-[#18133D] transition-colors duration-300 group-hover/comment:text-violet-700">{comment.isMine ? "شما" : comment.name}</h3>
            <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-black ring-1", tagClasses(comment.badge))}>{comment.badge}</span>
            <span className="text-[11px] font-bold text-slate-400">{comment.time}</span>
          </div>
          <p className="safe-line mt-1.5 text-xs font-bold leading-6 text-slate-600 transition-colors duration-300 group-hover/comment:text-[#322064] sm:mt-2 sm:text-sm sm:leading-7">{comment.text}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs font-black text-slate-400 sm:mt-3">
            <button type="button" onClick={() => onToggleLike(comment.id)} className={cn("comment-action inline-flex items-center gap-1.5 transition-colors duration-300 hover:text-violet-700", comment.liked && "text-rose-500 hover:text-rose-600")}>
              <Heart className={cn("h-4 w-4 transition-transform duration-300 hover:scale-110", comment.liked && "fill-current")} strokeWidth={1.9} />
              {formatNumber(comment.likes)}
            </button>
            <button type="button" onClick={() => onToggleReplying(comment.id)} className="comment-action inline-flex items-center gap-1.5 transition-colors duration-300 hover:text-violet-700">
              <MessageCircle className="h-4 w-4" strokeWidth={1.9} />
              پاسخ
            </button>
            {visibleReplies.length > 0 && (
              <button type="button" onClick={() => onToggleReplies(comment.id)} className="comment-action inline-flex items-center gap-1.5 transition-colors duration-300 hover:text-violet-700">
                {repliesOpen ? "بستن پاسخ‌ها" : `مشاهده ${toPersianDigits(comment.replyCount ?? visibleReplies.length)} پاسخ`}
              </button>
            )}
          </div>
          {replyOpen && (
            <div className="mt-3 rounded-2xl border border-violet-100 bg-violet-50/[0.36] p-3">
              <textarea value={replyText} onChange={(event) => onReplyTextChange(event.target.value)} placeholder={`پاسخ به ${comment.name}...`} rows={2} className="w-full resize-none rounded-xl border border-violet-100 bg-white px-3 py-2 text-xs font-bold leading-6 text-slate-700 outline-none transition duration-300 placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100/70" />
              <div className="mt-2 flex justify-end gap-2">
                <button type="button" onClick={onCancelReply} className="rounded-xl px-3 py-2 text-xs font-black text-slate-400 transition duration-300 hover:text-slate-600">لغو</button>
                <button type="button" onClick={() => onSubmitReply(comment.id)} disabled={!replyText.trim()} className="rounded-xl bg-violet-600 px-3 py-2 text-xs font-black text-white transition duration-300 hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400">ارسال پاسخ</button>
              </div>
            </div>
          )}
          {repliesOpen && visibleReplies.length > 0 && (
            <div className="mt-3 space-y-2 border-r-2 border-violet-100 pr-3">
              {visibleReplies.map((reply) => (
                <div key={reply.id} className="rounded-2xl bg-slate-50/80 p-3">
                  <div className="flex items-center gap-2">
                    <IdentityAvatar
                      avatar={reply.avatarUrl}
                      name={reply.name}
                      plusBadge={reply.plusBadge === true}
                      className="h-7 w-7"
                      avatarClassName="rounded-full bg-white text-xs font-black text-violet-700 ring-1 ring-violet-100"
                      imgClassName="h-full w-full object-cover"
                    />
                    <span className="text-xs font-black text-[#18133D]">{reply.name}</span>
                    <span className="text-[10px] font-bold text-slate-400">{reply.time}</span>
                  </div>
                  <p className="safe-line mt-2 text-xs font-bold leading-6 text-slate-600">{reply.text}</p>
                  <button type="button" onClick={() => onToggleLike(comment.id, reply.id)} className={cn("mt-2 inline-flex items-center gap-1.5 text-[11px] font-black text-slate-400 transition-colors duration-300 hover:text-violet-700", reply.liked && "text-rose-500 hover:text-rose-600")}>
                    <Heart className={cn("h-3.5 w-3.5", reply.liked && "fill-current")} strokeWidth={1.9} />
                    {formatNumber(reply.likes)}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {repliesOpen && comment.dbId ? <DiscussionPager<NeedDiscussionApiReply>
        endpoint={`/api/needs/${encodeURIComponent(params.slug)}/discussions/${encodeURIComponent(comment.dbId)}/replies`}
        initialCursor={comment.repliesNextCursor} field="replies" label="پاسخ‌های بیشتر"
        onPage={(items) => setOlderReplies((current) => [...items.map((reply) => ({ id: reply.id, name: reply.user, avatar: reply.user.slice(0, 1), avatarUrl: reply.avatar, plusBadge: reply.plusBadge, time: reply.time, text: reply.text, likes: 0, liked: false })), ...current])}
      /> : null}
    </article>
  );
}

function discussionApiToComment(x: NeedDiscussionApiItem, id: number): Comment {
  return {
          id,
          replyCount: x.replyCount,
          repliesNextCursor: x.repliesNextCursor,
          dbId: x.id,
          isMine: x.isMine,
          name: x.user,
          badge: asDiscussionTag(x.tags?.[0]),
          time: "همین حالا",
          avatar: x.user.slice(0, 1),
          avatarUrl: x.avatar ?? null,
          plusBadge: x.plusBadge === true,
          text: x.question,
          likes: x.likes,
          liked: x.likedByMe,
          replies: (x.replies ?? []).map((reply) => ({
            id: reply.id,
            name: reply.user,
            avatar: reply.user.slice(0, 1),
            avatarUrl: reply.avatar ?? null,
            plusBadge: reply.plusBadge === true,
            time: reply.time,
            text: reply.text,
            likes: 0,
            liked: false,
          })),
        };
}

export default function NeedDetailsClient({ initialNeed, initialViewer }: { initialNeed: NeedDetail; initialViewer?: { isTester: boolean } }) {
  const params = useParams();
  const rawSlug = params?.slug;
  const routeSlug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;
  const slug = routeSlug || initialNeed.slug;
  const hasInitialNeed = initialNeed.slug === slug;
  const [need, setNeed] = useState<NeedDetail>(initialNeed);
  const [isNeedLoading, setIsNeedLoading] = useState(false);
  const [needNotFound, setNeedNotFound] = useState(false);
  const [needRank, setNeedRank] = useState<{ rank: number; total: number } | null>(null);
  const [isTester, setIsTester] = useState(initialViewer?.isTester ?? false);
  const [testerPending, setTesterPending] = useState(false);
  const [testerError, setTesterError] = useState("");
  const [testerCountOverride, setTesterCountOverride] = useState<number | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [slug]);

  // اطلاعات عمومی نیاز و وضعیت‌های وابسته به کاربر را یکجا دریافت می‌کنیم.
  useEffect(() => {
    if (!slug || hasInitialNeed) return;
    let active = true;
    const cancelInitialState = scheduleEffectTask(() => {
      if (!hasInitialNeed) setIsNeedLoading(true);
      setNeedNotFound(false);
    });
    fetch(`/api/needs/${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 410) {
          window.location.replace(`/removed/needs/${encodeURIComponent(slug)}`);
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then((d) => {
        if (!active) return;
        if (!d?.need) {
          if (!hasInitialNeed) {
            setNeedNotFound(true);
            setNeed(emptyNeedDetail(slug));
          }
          return;
        }
        setNeed(d.need);
        setIsTester(Boolean(d.viewer?.isTester));
      })
      .catch(() => {
        if (active && !hasInitialNeed) setNeedNotFound(true);
      })
      .finally(() => { if (active) setIsNeedLoading(false); });
    return () => {
      active = false;
      cancelInitialState();
    };
  }, [hasInitialNeed, slug]);

  // تعامل‌های ماندگار نیاز (حمایت/دنبال/ذخیره) از طریق API مشترک
  const interaction = useEntityInteraction("need", slug ?? "");
  const isSupported = interaction.state.support;
  const isFollowing = interaction.state.follow;
  const isSaved = interaction.state.save;
  const needAct = (type: "support" | "follow" | "save") => {
    if (need.ownerPreview) return;
    void interaction.toggle(type);
  };

  const [payOpen, setPayOpen] = useState(false);
  const [payStartPending, setPayStartPending] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payLoading, setPayLoading] = useState(false);
  const [payBusy, setPayBusy] = useState(false);
  const [payGatewayAvailable, setPayGatewayAvailable] = useState(false);
  const [payError, setPayError] = useState("");
  const [isCopied, setIsCopied] = useState(false);
  const [connectionKind, setConnectionKind] = useState<ConnectionKind | null>(null);
  const [connectionOptions, setConnectionOptions] = useState<ConnectionOption[]>([]);
  const [managedConnections, setManagedConnections] = useState<ConnectionOption[]>([]);
  const [connectionLoading, setConnectionLoading] = useState(false);
  const [connectionError, setConnectionError] = useState("");
  const [connectionNotice, setConnectionNotice] = useState("");
  const [connectionRequiresLogin, setConnectionRequiresLogin] = useState(false);
  const [connectingSlug, setConnectingSlug] = useState("");

  useEffect(() => {
    if (!connectionKind || !slug) return;
    let active = true;
    const cancelInitialState = scheduleEffectTask(() => {
      setConnectionLoading(true);
      setConnectionError("");
      setConnectionNotice("");
      setConnectionRequiresLogin(false);
    });
    fetch(`/api/needs/${encodeURIComponent(slug)}/connections?kind=${connectionKind}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const error = new Error(data?.message || "دریافت موارد قابل افزودن ناموفق بود.") as Error & { status?: number };
          error.status = response.status;
          throw error;
        }
        return data;
      })
      .then((data) => {
        if (!active) return;
        const options = connectionKind === "product" ? data?.products : data?.campaigns;
        const connected = connectionKind === "product" ? data?.connectedProducts : data?.connectedCampaigns;
        setConnectionOptions(Array.isArray(options) ? options : []);
        setManagedConnections(Array.isArray(connected) ? connected.filter((item: ConnectionOption) => item.canManage || item.canEdit) : []);
      })
      .catch((error: Error & { status?: number }) => {
        if (!active) return;
        setConnectionOptions([]);
        setManagedConnections([]);
        setConnectionRequiresLogin(error.status === 401);
        setConnectionError(error.message || "دریافت موارد قابل افزودن ناموفق بود.");
      })
      .finally(() => { if (active) setConnectionLoading(false); });
    return () => {
      active = false;
      cancelInitialState();
    };
  }, [connectionKind, slug]);

  useEffect(() => {
    if (!connectionKind) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !connectingSlug) setConnectionKind(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [connectionKind, connectingSlug]);

  const openConnectionModal = (kind: ConnectionKind) => {
    setConnectionOptions([]);
    setManagedConnections([]);
    setConnectionError("");
    setConnectionNotice("");
    setConnectionRequiresLogin(false);
    setConnectingSlug("");
    setConnectionKind(kind);
  };

  const refreshNeedConnections = async () => {
    if (!slug) return;
    const response = await fetch(`/api/needs/${encodeURIComponent(slug)}`, { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json().catch(() => null);
    if (data?.need) setNeed(data.need);
  };

  const connectExistingItem = async (option: ConnectionOption) => {
    if (!slug || connectingSlug) return;
    setConnectingSlug(option.slug);
    setConnectionError("");
    setConnectionNotice("");
    try {
      const response = await fetch(`/api/needs/${encodeURIComponent(slug)}/connections`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: option.kind, entitySlug: option.slug }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.message || "افزودن انجام نشد.");
      setConnectionOptions((current) => current.filter((item) => item.slug !== option.slug));
      setConnectionNotice(data?.message || "مورد با موفقیت به نیاز اضافه شد.");
      await refreshNeedConnections();
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : "افزودن انجام نشد.");
    } finally {
      setConnectingSlug("");
    }
  };

  const disconnectManagedItem = async (option: ConnectionOption) => {
    if (!slug || connectingSlug) return;
    setConnectingSlug(option.slug);
    setConnectionError("");
    setConnectionNotice("");
    try {
      const response = await fetch(`/api/needs/${encodeURIComponent(slug)}/connections`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: option.kind, entitySlug: option.slug }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.message || "جداکردن انجام نشد.");
      setManagedConnections((current) => current.filter((item) => item.slug !== option.slug));
      setConnectionNotice(data?.message || "مورد از نیاز جدا شد.");
      await refreshNeedConnections();
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : "جداکردن انجام نشد.");
    } finally {
      setConnectingSlug("");
    }
  };

  // رتبه‌ی این نیاز در میان «کاش یکی می‌ساخت»ها
  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetch("/api/needs/ranking")
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const list = (d.ranking ?? []) as { slug: string; rank: number }[];
        const currentSlug = normalizeSlugForCompare(slug);
        const found = list.find((x) => normalizeSlugForCompare(x.slug) === currentSlug);
        if (found) setNeedRank({ rank: found.rank, total: list.length });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [slug]);
  const [highlightDbId, setHighlightDbId] = useState<string | null>(null);
  const [discussionItems, setDiscussionItems] = useState<Comment[]>([]);
  const [discussionTotal, setDiscussionTotal] = useState<number | null>(null);
  const [replyTotal, setReplyTotal] = useState<number | null>(null);
  const [discussionCursor, setDiscussionCursor] = useState<string | null>(null);
  const hasHighlightedDiscussion = Boolean(highlightDbId && discussionItems.some((item) => item.dbId === highlightDbId));
  const nextServerDiscussionId = useRef(-1);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [isDiscussionDrawerOpen, setIsDiscussionDrawerOpen] = useState(false);
  const [newCommentText, setNewCommentText] = useState("");
  const [newCommentTag, setNewCommentTag] = useState<DiscussionTag>("تجربه مشابه");
  const [replyingToId, setReplyingToId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [openReplyIds, setOpenReplyIds] = useState<number[]>([]);
  const [discussionQuery, setDiscussionQuery] = useState("");
  const [discussionFilter, setDiscussionFilter] = useState<DiscussionTag | "همه">("همه");
  const [discussionSort, setDiscussionSort] = useState<DiscussionSort>("newest");
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const [visibleDiscussionCount, setVisibleDiscussionCount] = useState(2);
  const [selectedDiscussionId, setSelectedDiscussionId] = useState<number | null>(null);
  const [isDesktopDiscussionPreview, setIsDesktopDiscussionPreview] = useState(false);

  const discussionSectionRef = useRef<HTMLElement | null>(null);
  const discussionHeaderRef = useRef<HTMLDivElement | null>(null);
  const discussionComposerRef = useRef<HTMLDivElement | null>(null);
  const discussionFooterRef = useRef<HTMLButtonElement | null>(null);
  const discussionMeasureRef = useRef<HTMLDivElement | null>(null);

  const paidUsers = need.payers;
  const supportValue = interaction.countsReady ? interaction.counts.support : need.supportCount;
  const followerValue = interaction.countsReady ? interaction.counts.follow : need.followers;
  const testerValue = testerCountOverride ?? need.testers;
  const realCollected = need.collectedAmount ?? 0;
  const collectedAmount = realCollected;
  const serverRank = parseRankFromText(need.rank);
  const resolvedNeedRank = needRank?.rank ?? serverRank;
  const resolvedNeedRankTotal = needRank?.total;

  const dynamicStats = useMemo<Stat[]>(
    () => [
      {
        label: "حمایت ثبت‌شده",
        value: supportValue,
        hint: "کاربر علاقه‌مند",
        icon: "users",
        tone: "violet",
      },
      {
        label: "داوطلب تست",
        value: testerValue,
        hint: "آماده تجربه نسخه اولیه",
        icon: "flask",
        tone: "emerald",
      },
      {
        label: "حامی مالی",
        value: paidUsers,
        hint: "کاربران دارای پرداخت تأییدشده",
        icon: "card",
        tone: "orange",
      },
      {
        label: "حمایت مالی تأییدشده",
        value: collectedAmount,
        suffix: "تومان",
        hint: "فقط واریزهای بانکی تأییدشده",
        icon: "bar",
        tone: "amber",
      },
      {
        // به‌جای «رشد این هفته» رتبه در نیازها نمایش داده می‌شود، با همان رنگ سبز
        label: "رتبه در نیازها",
        value: resolvedNeedRank ? `#${toPersianDigits(resolvedNeedRank)}` : "—",
        hint: resolvedNeedRankTotal ? `از ${toPersianDigits(resolvedNeedRankTotal)} نیاز` : resolvedNeedRank ? "رتبه واقعی براساس سیگنال‌های نیاز" : "در حال محاسبه",
        icon: "trend",
        tone: "green",
      },
      {
        label: "دنبال‌کننده",
        value: followerValue,
        hint: "منتظر به‌روزرسانی‌ها",
        icon: "user",
        tone: "violet",
      },
    ],
    [collectedAmount, followerValue, paidUsers, resolvedNeedRank, resolvedNeedRankTotal, supportValue, testerValue],
  );

  const realNeedFacts = useMemo(() => {
    const managed = (need.currentSolutions ?? []).map((item, index) => ({
      label: item.title || `راه‌حل فعلی ${toPersianDigits(index + 1)}`,
      value: item.description,
      icon: (index % 3 === 0 ? "refresh" : index % 3 === 1 ? "message" : "monitor") as IconName,
      tone: (index % 3 === 0 ? "emerald" : index % 3 === 1 ? "violet" : "indigo") as Tone,
      badge: item.badge,
    })).filter((item) => item.value);
    return managed;
  }, [need.currentSolutions]);
  const payerCount = formatNumber(paidUsers);
  const discussionCount = Math.max(discussionTotal ?? 0, discussionItems.length);
  const replyCount = Math.max(replyTotal ?? 0, getTotalReplies(discussionItems));

  const filteredDiscussionItems = useMemo(() => {
    const normalizedQuery = discussionQuery.trim().toLowerCase();
    const filtered = discussionItems.filter((item) => {
      const matchesFilter = discussionFilter === "همه" || item.badge === discussionFilter;
      const searchableText = `${item.name} ${item.badge} ${item.text} ${item.replies.map((reply) => `${reply.name} ${reply.text}`).join(" ")}`.toLowerCase();
      return matchesFilter && (!normalizedQuery || searchableText.includes(normalizedQuery));
    });

    return [...filtered].sort((first, second) => {
      if (discussionSort === "popular") return second.likes - first.likes;
      if (discussionSort === "answered") return second.replies.length - first.replies.length;
      return second.id - first.id;
    });
  }, [discussionFilter, discussionItems, discussionQuery, discussionSort]);

  const drawerDiscussionItems = useMemo(() => {
    if (!selectedDiscussionId) return filteredDiscussionItems;

    const selectedItem = discussionItems.find((item) => item.id === selectedDiscussionId);
    const remainingItems = filteredDiscussionItems.filter((item) => item.id !== selectedDiscussionId);

    return selectedItem ? [selectedItem, ...remainingItems] : filteredDiscussionItems;
  }, [discussionItems, filteredDiscussionItems, selectedDiscussionId]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const updateDesktopPreviewState = () => {
      setIsDesktopDiscussionPreview(mediaQuery.matches);
    };

    const cancelInitialUpdate = scheduleEffectTask(updateDesktopPreviewState);
    mediaQuery.addEventListener("change", updateDesktopPreviewState);

    return () => {
      cancelInitialUpdate();
      mediaQuery.removeEventListener("change", updateDesktopPreviewState);
    };
  }, []);

  useEffect(() => {
    const section = discussionSectionRef.current;
    const header = discussionHeaderRef.current;
    const footer = discussionFooterRef.current;
    const measureRoot = discussionMeasureRef.current;

    if (!section || !header || !footer || !measureRoot) return;

    const measureVisibleComments = () => {
      if (!isDesktopDiscussionPreview) {
        setVisibleDiscussionCount(Math.min(2, discussionItems.length));
        return;
      }

      const composerHeight = isComposerOpen && discussionComposerRef.current
        ? discussionComposerRef.current.offsetHeight + 16
        : 0;

      const computedStyle = window.getComputedStyle(section);
      const paddingY =
        Number.parseFloat(computedStyle.paddingTop) +
        Number.parseFloat(computedStyle.paddingBottom);
      const maxHeight = Number.parseFloat(computedStyle.maxHeight);

      if (!Number.isFinite(maxHeight) || maxHeight <= 0) {
        setVisibleDiscussionCount(Math.min(2, discussionItems.length));
        return;
      }

      const verticalGaps = 28;
      const reservedHeight =
        paddingY + header.offsetHeight + composerHeight + footer.offsetHeight + verticalGaps;
      const availableHeight = Math.max(0, maxHeight - reservedHeight);
      const cardsWrapper =
        measureRoot.firstElementChild instanceof HTMLElement
          ? measureRoot.firstElementChild
          : measureRoot;
      const cards = Array.from(cardsWrapper.children) as HTMLElement[];

      let usedHeight = 0;
      let nextVisibleCount = 0;

      for (const card of cards) {
        const cardHeight = card.offsetHeight;
        const gap = nextVisibleCount > 0 ? 10 : 0;

        if (usedHeight + gap + cardHeight > availableHeight) break;

        usedHeight += gap + cardHeight;
        nextVisibleCount += 1;
      }

      const minimumDesktopCount = Math.min(2, discussionItems.length);
      const boundedVisibleCount = Math.min(
        discussionItems.length,
        Math.max(minimumDesktopCount, nextVisibleCount),
      );

      setVisibleDiscussionCount(boundedVisibleCount);
    };

    const cancelInitialMeasure = scheduleEffectTask(measureVisibleComments);

    const resizeObserver = new ResizeObserver(measureVisibleComments);
    resizeObserver.observe(section);
    resizeObserver.observe(header);
    resizeObserver.observe(footer);
    resizeObserver.observe(measureRoot);

    if (discussionComposerRef.current) {
      resizeObserver.observe(discussionComposerRef.current);
    }

    window.addEventListener("resize", measureVisibleComments);

    return () => {
      cancelInitialMeasure();
      resizeObserver.disconnect();
      window.removeEventListener("resize", measureVisibleComments);
    };
  }, [discussionItems, isComposerOpen, isDesktopDiscussionPreview]);

  const previewDiscussionItems = useMemo(() => {
    const highlightedDiscussion = discussionItems.find((item) => item.dbId === highlightDbId);
    if (highlightedDiscussion) return [
      highlightedDiscussion,
      ...discussionItems.filter((item) => item !== highlightedDiscussion),
    ].slice(0, visibleDiscussionCount);
    return discussionItems.slice(0, visibleDiscussionCount);
  }, [discussionItems, highlightDbId, visibleDiscussionCount]);
  const hasHiddenDiscussions = discussionItems.length > previewDiscussionItems.length || Boolean(discussionCursor);

  const toggleTester = async () => {
    if (need.ownerPreview || !slug || testerPending) return;
    setTesterPending(true);
    setTesterError("");
    try {
      const response = await fetch(`/api/needs/${encodeURIComponent(slug)}/tester`, {
        method: "POST",
        credentials: "include",
      });
      if (response.status === 401) {
        const next = window.location.pathname + window.location.search + window.location.hash;
        window.location.assign(`/auth2?next=${encodeURIComponent(next)}`);
        return;
      }
      if (!response.ok) throw new Error("ثبت درخواست تست ناموفق بود.");
      const data = await response.json();
      if (typeof data.active !== "boolean") throw new Error("پاسخ نامعتبر از سرور.");
      setIsTester(data.active);
      if (typeof data.count === "number") setTesterCountOverride(data.count);
    } catch {
      setTesterError("ثبت آمادگی تست ناموفق بود؛ دوباره تلاش کنید.");
    } finally {
      setTesterPending(false);
    }
  };

  const openNeedPayment = async () => {
    if (need.ownerPreview || !slug || payStartPending) return;
    setPayError("");
    setPayStartPending(true);
    try {
      // A click while the session is still loading is not evidence of logout.
      const authResponse = await fetch(`/api/interactions?entityType=need&slug=${encodeURIComponent(slug)}`, {
        credentials: "include", cache: "no-store",
      });
      if (!authResponse.ok) throw new Error("بررسی حساب در دسترس نیست؛ دوباره تلاش کنید.");
      const auth = await authResponse.json() as { loggedIn?: boolean };
      if (typeof auth.loggedIn !== "boolean") throw new Error("وضعیت حساب مشخص نیست؛ دوباره تلاش کنید.");
      if (!auth.loggedIn) {
        const next = window.location.pathname + window.location.search + window.location.hash;
        window.location.assign(`/auth2?next=${encodeURIComponent(next)}`);
        return;
      }

      setPayAmount(String(need.expectedPrice >= 10_000 && need.expectedPrice <= 1_000_000_000 ? need.expectedPrice : 50_000));
      setPayGatewayAvailable(false);
      setPayOpen(true);
      setPayLoading(true);
      const response = await fetch(`/api/payment-gateways?need=${encodeURIComponent(slug)}`, { cache: "no-store", credentials: "include" });
      const data = await response.json().catch(() => ({})) as { gateways?: Array<{ key: string }>; message?: string };
      if (!response.ok) throw new Error(data.message || "دریافت روش پرداخت ناموفق بود.");
      if (!data.gateways?.some((gateway) => gateway.key === "card-to-card")) {
        throw new Error(data.message || "در حال حاضر روش پرداخت واقعی برای این نیاز فعال نیست.");
      }
      setPayGatewayAvailable(true);
    } catch (cause) {
      setPayError(cause instanceof Error ? cause.message : "در حال حاضر پرداخت واقعی برای این نیاز در دسترس نیست.");
    } finally {
      setPayLoading(false);
      setPayStartPending(false);
    }
  };

  const submitNeedPayment = async () => {
    if (!slug || !payGatewayAvailable || payBusy || payLoading) return;
    const amount = Number(payAmount);
    if (!Number.isSafeInteger(amount) || amount < 10_000 || amount > 1_000_000_000) {
      setPayError("مبلغ حمایت باید عدد صحیح و بین ۱۰ هزار تا یک میلیارد تومان باشد.");
      return;
    }
    setPayBusy(true);
    setPayError("");
    try {
      const response = await fetch("/api/payments", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose: "need_support", needSlug: slug, amount,
          decision: "manual", gatewayKey: "card-to-card",
          idempotencyKey: window.crypto.randomUUID(),
        }),
      });
      const data = await response.json().catch(() => ({})) as { redirectTo?: string; message?: string };
      if (response.status === 401) {
        window.location.href = `/auth2?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`;
        return;
      }
      if (!response.ok) throw new Error(data.message || "شروع پرداخت ناموفق بود.");
      if (!data.redirectTo?.startsWith("/payment/card-to-card/")) throw new Error("مسیر ثبت رسید پرداخت معتبر نیست.");
      window.location.assign(data.redirectTo);
    } catch (cause) {
      setPayError(cause instanceof Error ? cause.message : "شروع پرداخت ناموفق بود.");
      setPayBusy(false);
    }
  };

  // بارگذاری گفت‌وگوهای واقعی این نیاز از DB (در ابتدای صفحه)
  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetch(`/api/needs/${encodeURIComponent(slug)}/discussions`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const real: Comment[] = ((d.discussions ?? []) as NeedDiscussionApiItem[]).map((x) => discussionApiToComment(x, nextServerDiscussionId.current--));
        setDiscussionItems(real);
        setDiscussionTotal(typeof d.totalCount === "number" ? d.totalCount : null);
        setReplyTotal(typeof d.totalReplyCount === "number" ? d.totalReplyCount : null);
        setDiscussionCursor(typeof d.nextCursor === "string" ? d.nextCursor : null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [slug]);

  // باز/هایلایت‌کردن یک گفت‌وگوی مشخص وقتی از داشبورد/اعلان آمده‌ایم (?discussion=ID)
  useEffect(() => scheduleEffectTask(() => {
    const id = readDiscussionDeepLinkId();
    if (id) setHighlightDbId(id);
  }), [slug]);
  useEffect(() => {
    if (!highlightDbId || hasHighlightedDiscussion) return;
    const controller = new AbortController();
    fetch(`/api/needs/${encodeURIComponent(slug)}/discussions?discussion=${encodeURIComponent(highlightDbId)}`, { credentials: "include", signal: controller.signal })
      .then((response) => response.json())
      .then((data: { discussions?: NeedDiscussionApiItem[] }) => {
        if (controller.signal.aborted || !data.discussions?.length) return;
        setDiscussionItems((current) => [...current, ...(data.discussions ?? []).filter((item) => !current.some((existing) => existing.dbId === item.id)).map((item) => discussionApiToComment(item, nextServerDiscussionId.current--))]);
      }).catch(() => undefined);
    return () => controller.abort();
  }, [highlightDbId, hasHighlightedDiscussion, slug]);
  useEffect(() => {
    if (!highlightDbId || !hasHighlightedDiscussion) return;
    return scrollToDiscussionDeepLink(highlightDbId);
  }, [highlightDbId, hasHighlightedDiscussion]);

  const addDiscussion = async () => {
    const text = newCommentText.trim();
    if (!text) return;
    const tempId = Date.now();
    setDiscussionItems((current) => [
      { id: tempId, isMine: true, name: "کاربر رواج", badge: newCommentTag, time: "همین حالا", avatar: "ر", text, likes: 0, liked: false, replies: [] },
      ...current,
    ]);
    setNewCommentText("");
    setNewCommentTag("تجربه مشابه");
    setIsComposerOpen(false);

    try {
      const res = await fetch(`/api/needs/${encodeURIComponent(slug ?? "")}/discussions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ question: text, tag: newCommentTag }),
      });
      if (res.status === 401) {
        window.location.href = `/auth2?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`;
        return;
      }
      const data = await res.json();
      if (res.ok && data.discussion) {
        setDiscussionTotal((current) => current === null ? null : current + 1);
        setDiscussionItems((current) => current.map((c) => (c.id === tempId ? {
          ...c,
          dbId: data.discussion.id,
          name: data.discussion.user ?? c.name,
          avatar: (data.discussion.user ?? c.name).slice(0, 1),
          avatarUrl: data.discussion.avatar ?? null,
          plusBadge: data.discussion.plusBadge === true,
        } : c)));
      }
    } catch {
      /* keep optimistic */
    }
  };

  const toggleDiscussionLike = (commentId: number, replyId?: number | string) => {
    let target: Comment | undefined;
    setDiscussionItems((current) =>
      current.map((comment) => {
        if (comment.id !== commentId) return comment;
        if (replyId) {
          return {
            ...comment,
            replies: comment.replies.map((reply) =>
              reply.id === replyId
                ? { ...reply, liked: !reply.liked, likes: reply.liked ? Math.max(0, reply.likes - 1) : reply.likes + 1 }
                : reply,
            ),
          };
        }
        target = comment;
        return { ...comment, liked: !comment.liked, likes: comment.liked ? Math.max(0, comment.likes - 1) : comment.likes + 1 };
      }),
    );
    // لایک گفت‌وگوی واقعی را persist کن
    if (!replyId && target?.dbId) {
      fetch(`/api/needs/${encodeURIComponent(slug ?? "")}/discussions/${encodeURIComponent(target.dbId)}/like`, { method: "POST", credentials: "include" })
        .then((r) => {
          if (r.status === 401) window.location.href = `/auth2?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`;
        })
        .catch(() => {});
    }
  };

  const toggleReplies = (commentId: number) => {
    setOpenReplyIds((current) =>
      current.includes(commentId) ? current.filter((item) => item !== commentId) : [...current, commentId],
    );
  };

  const submitReply = async (commentId: number) => {
    const text = replyText.trim();
    if (!text || !slug) return;
    const target = discussionItems.find((comment) => comment.id === commentId);
    if (!target?.dbId) return;
    try {
      const response = await fetch(
        `/api/needs/${encodeURIComponent(slug)}/discussions/${encodeURIComponent(target.dbId)}/replies`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ text }),
        },
      );
      if (response.status === 401) {
        window.location.href = `/auth2?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`;
        return;
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.reply) return;
      const nextReply: DiscussionReply = {
        id: payload.reply.id,
        name: payload.reply.user ?? "کاربر رواج",
        avatar: (payload.reply.user ?? "ر").slice(0, 1),
        avatarUrl: payload.reply.avatar ?? null,
        plusBadge: payload.reply.plusBadge === true,
        time: payload.reply.time ?? "همین حالا",
        text: payload.reply.text ?? text,
        likes: 0,
        liked: false,
      };
      setDiscussionItems((current) =>
        current.map((comment) =>
          comment.id === commentId ? { ...comment, replyCount: (comment.replyCount ?? comment.replies.length) + 1, replies: [...comment.replies, nextReply] } : comment,
        ),
      );
      setReplyTotal((current) => current === null ? null : current + 1);
      setReplyText("");
      setReplyingToId(null);
      setOpenReplyIds((current) => (current.includes(commentId) ? current : [...current, commentId]));
    } catch {
      // Keep the authored text in the composer so the user can retry.
    }
  };

  const closeReplyForm = () => {
    setReplyingToId(null);
    setReplyText("");
  };

  async function handleShare() {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";

    try {
      if (navigator.share) {
        await navigator.share({
          title: need.title,
          text: need.summary || need.description,
          url: shareUrl,
        });
        return;
      }

      if (navigator.clipboard && shareUrl) {
        await navigator.clipboard.writeText(shareUrl);
        setIsCopied(true);
        window.setTimeout(() => setIsCopied(false), 1800);
      }
    } catch {
      setIsCopied(false);
    }
  }

  if (isNeedLoading) {
    return (
      <main dir="rtl" className="persian-ui min-h-screen bg-[#f9f7fe] px-4 py-24 text-[#151126]">
        <div className="mx-auto max-w-3xl rounded-[2rem] border border-violet-100 bg-white p-8 text-center shadow-[0_22px_70px_rgba(76,29,149,0.08)]">
          <div className="mx-auto h-16 w-16 animate-pulse rounded-3xl bg-violet-100" />
          <h1 className="mt-6 text-2xl font-black text-slate-900">در حال دریافت اطلاعات نیاز...</h1>
          <p className="mt-3 text-sm font-bold leading-7 text-slate-500">چند لحظه صبر کن تا اطلاعات کامل نیاز بارگذاری شود.</p>
        </div>
      </main>
    );
  }

  if (needNotFound || !need.title) {
    return (
      <main dir="rtl" className="persian-ui min-h-screen bg-[#f9f7fe] px-4 py-24 text-[#151126]">
        <div className="mx-auto max-w-3xl rounded-[2rem] border border-violet-100 bg-white p-8 text-center shadow-[0_22px_70px_rgba(76,29,149,0.08)]">
          <h1 className="text-2xl font-black text-slate-900">این نیاز پیدا نشد</h1>
          <p className="mt-3 text-sm font-bold leading-7 text-slate-500">ممکن است این نیاز حذف شده باشد، هنوز منتشر نشده باشد یا نمایش عمومی آن غیرفعال شده باشد.</p>
          <div className="mt-6 flex justify-start">
            <Link href="/needs" className="ravaj-back-link ravaj-back-link--wide">
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
              بازگشت به نیازها
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main dir="rtl" className="persian-ui min-h-screen bg-[#f9f7fe] text-[#151126]">
      <GlobalAnimations />

      <div className="mx-auto mt-7 w-full max-w-[1560px] px-3 py-4 sm:px-5 sm:py-6 lg:px-8 lg:py-8">
        <EntityBreadcrumb
          className="mb-3 sm:mb-4"
          items={[
            { label: "خانه", href: "/" },
            { label: "نیازها", href: "/needs" },
            { label: need.title },
          ]}
        />
        <section className="need-card-animate relative overflow-hidden rounded-[1.6rem] border border-violet-100/80 bg-white/[0.95] p-4 shadow-[0_18px_60px_rgba(76,29,149,0.055)] backdrop-blur sm:rounded-[2rem] sm:p-6 lg:p-7">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-violet-200/35 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 left-10 h-72 w-72 rounded-full bg-orange-100/80 blur-3xl" />
          <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-l from-transparent via-violet-300/70 to-transparent" />

          <div className="relative">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="safe-line inline-flex items-center gap-2 rounded-full bg-violet-700 px-4 py-2 text-xs font-black text-white shadow-[0_12px_26px_rgba(109,40,217,.22)]">
                  <Icon name="package" className="h-4 w-4" />
                  {need.category}
                </span>
                {need.tag ? (
                  <span className="safe-line inline-flex items-center gap-2 rounded-full bg-orange-50 px-4 py-2 text-xs font-black text-orange-600 ring-1 ring-orange-100">
                    <Icon name="flame" className="h-4 w-4" />
                    {need.tag}
                  </span>
                ) : null}
                <span className="safe-line inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-black text-slate-500 ring-1 ring-slate-200">
                  <Icon name="star" className="h-4 w-4 text-orange-400" />
                  {need.rank}
                </span>
              </div>

              <div>
                <h1 className="safe-line max-w-4xl text-2xl font-black leading-[1.62] tracking-[-0.04em] text-[#18133D] sm:text-4xl lg:text-5xl">
                  {need.title}
                </h1>
                <p className="safe-line mt-4 max-w-3xl text-sm font-bold leading-8 text-slate-600 sm:text-base">
                  {need.summary || need.description}
                </p>
                {need.tags?.length ? <div className="mt-4 flex flex-wrap gap-2">{need.tags.map((tag) => <span key={tag} className="rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700 ring-1 ring-violet-100">#{tag}</span>)}</div> : null}
                {need.ownerPreview ? (
                  <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold leading-7 text-amber-800">
                    این صفحه پیش‌نمایش خصوصی نیاز شماست و هنوز برای دیگران نمایش داده نمی‌شود. وضعیت بررسی: <strong>{({ draft: "پیش‌نویس", pending_review: "در انتظار بررسی", needs_edit: "نیازمند اصلاح", paused: "متوقف‌شده", rejected: "ردشده" } as Record<string, string>)[need.reviewStatus ?? ""] ?? "منتشرنشده"}</strong>
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs font-black text-slate-500 sm:text-sm">
                <span className="safe-line inline-flex items-center gap-2 rounded-2xl bg-slate-50 px-3.5 py-2 ring-1 ring-slate-100">
                  <IdentityAvatar
                    avatar={need.authorAvatar}
                    name={need.author}
                    plusBadge={need.authorPlusBadge}
                    className="h-8 w-8"
                    avatarClassName="rounded-full text-[11px] ring-2 ring-white shadow-sm"
                    imgClassName="h-full w-full object-cover"
                  />
                  ثبت‌شده توسط: {need.author}
                </span>
                <span className={cn(
                  "safe-line inline-flex items-center gap-2 rounded-2xl px-3.5 py-2 ring-1",
                  need.ownerPreview
                    ? "bg-amber-50 text-amber-700 ring-amber-100"
                    : "bg-emerald-50 text-emerald-600 ring-emerald-100",
                )}>
                  <Icon name={need.ownerPreview ? "refresh" : "check"} className="h-4 w-4" />
                  {need.ownerPreview ? "در انتظار انتشار عمومی" : "اعتبارسنجی اولیه انجام شده"}
                </span>
              </div>

              {need.ownerPreview ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Link href={`/me?view=needs&item=${encodeURIComponent(need.slug)}`} className="flex h-12 items-center justify-center rounded-2xl bg-violet-700 px-4 text-sm font-black text-white shadow-[0_12px_28px_rgba(109,40,217,.22)] transition hover:bg-violet-800">
                    مدیریت و ویرایش نیاز
                  </Link>
                  <Link href="/me?view=needs" className="flex h-12 items-center justify-center rounded-2xl border border-violet-200 bg-white px-4 text-sm font-black text-violet-700 transition hover:bg-violet-50">
                    مشاهده همه نیازهای من
                  </Link>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <AnimatedButton
                      centerActionLabel icon="heart"
                      active={isSupported}
                      onClick={() => needAct("support")}
                      disabled={interaction.pending !== ""}
                      busy={interaction.pending === "support"}
                      className="w-full"
                    >
                      <StableActionLabel
                pending={interaction.pending === "support"}
                label={interaction.failedType === "support" || interaction.status === "error" ? "تلاش دوباره" : isSupported ? "حمایتت ثبت شد" : "من هم این را می‌خواهم"}
                pendingLabel="در حال ثبت حمایت"
                alternatives={["حمایتت ثبت شد","من هم این را می‌خواهم","تلاش دوباره"]}
              />
                    </AnimatedButton>
                    <AnimatedButton
                      centerActionLabel icon="flask"
                      variant="orange"
                      active={isTester}
                      onClick={() => { void toggleTester(); }}
                      disabled={testerPending}
                      busy={testerPending}
                      className="w-full"
                    >
                      <StableActionLabel
                pending={testerPending}
                label={isTester ? "آمادگیت برای تست ثبت شد" : "حاضرم تست کنم"}
                pendingLabel="در حال ثبت آمادگی"
                alternatives={["آمادگیت برای تست ثبت شد","حاضرم تست کنم"]}
              />
                    </AnimatedButton>
                    <AnimatedButton
                      centerActionLabel icon="wallet"
                      variant="violet"
                      onClick={() => { void openNeedPayment(); }}
                      disabled={payStartPending}
                      busy={payStartPending}
                      className="w-full"
                    >
                      <StableActionLabel
                pending={payStartPending}
                label={"حمایت مالی از حل نیاز"}
                pendingLabel="در حال بررسی حساب"
                alternatives={["حمایت مالی از حل نیاز"]}
              />
                    </AnimatedButton>
                  </div>
                  {(testerError || (!payOpen && payError)) ? <p role="alert" className="mt-2 text-center text-xs font-bold text-rose-600">{testerError || payError}</p> : null}
                  <p className="mt-3 text-center text-[11px] font-bold leading-6 text-slate-400">
                    اعلام نیاز و داوطلبی تست رایگان‌اند؛ حمایت مالی فقط پس از انتقال واقعی وجه، ارسال رسید و تأیید ادمین ثبت می‌شود.
                  </p>
                </>
              )}
            </div>
          </div>
        </section>

        <section className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-center sm:gap-3">
          <AnimatedButton
            icon="share"
            variant="ghost"
            onClick={handleShare}
            className="w-full sm:min-w-[145px] sm:w-auto"
          >
            {isCopied ? "لینک کپی شد" : "اشتراک‌گذاری"}
          </AnimatedButton>
          {need.ownerPreview ? (
            <Link href={`/me?view=needs&item=${encodeURIComponent(need.slug)}`} className="col-span-2 flex h-11 w-full items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 px-4 text-sm font-black text-amber-700 sm:col-span-1 sm:min-w-[180px] sm:w-auto">
              پیگیری وضعیت بررسی
            </Link>
          ) : (
            <>
              <AnimatedButton
                centerActionLabel icon="bell"
                variant="ghost"
                active={isFollowing}
                onClick={() => needAct("follow")}
                disabled={interaction.pending !== ""}
                busy={interaction.pending === "follow"}
                className="w-full sm:min-w-[145px] sm:w-auto"
              >
                <StableActionLabel
                pending={interaction.pending === "follow"}
                label={interaction.failedType === "follow" || interaction.status === "error" ? "تلاش دوباره" : isFollowing ? "دنبال می‌کنید" : "دنبال کردن"}
                pendingLabel="در حال دنبال‌کردن"
                alternatives={["دنبال می‌کنید","دنبال کردن","تلاش دوباره"]}
              />
              </AnimatedButton>
              <AnimatedButton
                centerActionLabel icon="bookmark"
                variant="ghost"
                active={isSaved}
                onClick={() => needAct("save")}
                disabled={interaction.pending !== ""}
                busy={interaction.pending === "save"}
                className="col-span-2 w-full sm:col-span-1 sm:min-w-[145px] sm:w-auto"
              >
                <StableActionLabel
                pending={interaction.pending === "save"}
                label={interaction.failedType === "save" || interaction.status === "error" ? "تلاش دوباره" : isSaved ? "ذخیره شد" : "ذخیره"}
                pendingLabel="در حال ذخیره"
                alternatives={["ذخیره شد","ذخیره","تلاش دوباره"]}
              />
              </AnimatedButton>
            </>
          )}
        </section>

        <section className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-6">
          {dynamicStats.map((stat, index) => (
            <StatCard key={stat.label} stat={stat} index={index} />
          ))}
        </section>

        <section className="mt-3 grid grid-cols-1 gap-3 lg:mt-4 lg:grid-cols-2 lg:items-start lg:gap-4">
          <div className="space-y-3 sm:space-y-4">
  <SectionCard
              title="راه‌حل‌های فعلی کاربران"
              delay={80}
              headerAction={
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-[11px] font-black leading-6 text-violet-700 shadow-[0_10px_28px_rgba(109,40,217,0.08)] sm:gap-2 sm:px-4 sm:py-2 sm:text-sm">
                  <Icon name="zap" className="h-4 w-4" />
                  راه‌حل فعلی کامل نیست
                </span>
              }
            >
              <p className="safe-line mb-3 max-w-xl text-sm font-bold leading-7 text-slate-500 sm:mb-5">
                راه‌هایی که کاربران در حال حاضر برای کنار آمدن با این مسئله استفاده می‌کنند.
              </p>

              {realNeedFacts.length > 0 ? (
                <div className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_18px_55px_rgba(15,23,42,0.04)]">
                  {realNeedFacts.map((fact, index) => (
                    <div
                      key={fact.label}
                      className="group grid gap-3 border-b border-slate-100 p-3 transition-colors duration-300 last:border-b-0 hover:bg-violet-50/[0.38] sm:grid-cols-[48px_1fr_auto] sm:items-center sm:gap-4 sm:p-4"
                    >
                      <span className={cn("grid h-10 w-10 place-items-center rounded-2xl ring-1 transition duration-300 group-hover:scale-[1.04] sm:h-12 sm:w-12", toneClasses(fact.tone))}>
                        <Icon name={fact.icon} className="h-5 w-5 sm:h-5.5 sm:w-5.5" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-[11px] font-black text-slate-400">مورد {toPersianDigits(index + 1)}</span>
                        <div className="mt-1 flex flex-wrap items-center gap-2"><h3 className="safe-line text-base font-black text-[#18133D]">{fact.label}</h3>{fact.badge ? <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black text-emerald-700 ring-1 ring-emerald-100">{fact.badge}</span> : null}</div>
                        <p className="safe-line mt-1 text-sm font-bold leading-7 text-slate-500">{fact.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-[24px] border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold leading-7 text-slate-500">
                  هنوز جزئیات تکمیلی برای این نیاز ثبت نشده است.
                </div>
              )}
            </SectionCard>

  <SectionCard title="مسئله و انتظار از راه‌حل" icon="lightbulb" delay={160}>
              <div className="grid gap-3 sm:gap-4">
                {need.problem ? (
                  <article className="relative overflow-hidden rounded-[22px] border border-orange-100 bg-gradient-to-br from-orange-50/90 via-white to-white p-4 sm:rounded-[24px] sm:p-5">
                    <div className="pointer-events-none absolute -left-8 -top-10 h-28 w-28 rounded-full bg-orange-100/55 blur-2xl" />
                    <div className="relative flex items-start gap-3 sm:gap-4">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-orange-100 text-orange-600 ring-1 ring-orange-200 sm:h-11 sm:w-11">
                        <Flame className="h-5 w-5" strokeWidth={2} />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-[#18133D] sm:text-base">مسئله</h3>
                        <p className="safe-line mt-1.5 whitespace-pre-line text-sm font-bold leading-7 text-slate-600 sm:mt-2">{need.problem}</p>
                      </div>
                    </div>
                  </article>
                ) : null}

                {need.solution ? (
                  <article className="relative overflow-hidden rounded-[22px] border border-violet-100 bg-gradient-to-br from-violet-50/85 via-white to-white p-4 sm:rounded-[24px] sm:p-5">
                    <div className="pointer-events-none absolute -right-8 -bottom-10 h-28 w-28 rounded-full bg-violet-100/60 blur-2xl" />
                    <div className="relative flex items-start gap-3 sm:gap-4">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700 ring-1 ring-violet-200 sm:h-11 sm:w-11">
                        <Check className="h-5 w-5" strokeWidth={2.2} />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-[#18133D] sm:text-base">انتظار از یک راه‌حل خوب</h3>
                        <p className="safe-line mt-1.5 whitespace-pre-line text-sm font-bold leading-7 text-slate-600 sm:mt-2">{need.solution}</p>
                      </div>
                    </div>
                  </article>
                ) : null}

                {need.audience || need.urgency ? (
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {need.audience ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-black text-slate-600">
                        <Users className="h-3.5 w-3.5 text-violet-600" strokeWidth={2} />
                        مخاطب: {need.audience}
                      </span>
                    ) : null}
                    {need.urgency ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-black text-amber-700">
                        <Zap className="h-3.5 w-3.5" strokeWidth={2} />
                        فوریت: {need.urgency}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </SectionCard>

  <section
              id="discussions"
              ref={discussionSectionRef}
              className="animate-in relative flex max-h-none scroll-mt-28 flex-col overflow-hidden rounded-[24px] border border-slate-200/80 bg-white/[0.94] p-3.5 shadow-[0_18px_54px_rgba(15,23,42,0.055)] sm:rounded-[28px] sm:p-4 lg:max-h-[640px]"
              style={{ animationDelay: "240ms" }}
            >
              <div ref={discussionHeaderRef} className="flex shrink-0 flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                    <MessageCircle className="h-5 w-5" strokeWidth={2} />
                  </span>
                  <div>
                    <h2 className="safe-line text-lg font-black text-[#18133D]">گفت‌وگو درباره این نیاز</h2>
                    <p className="safe-line mt-1 text-xs font-extrabold text-slate-400">
                      {toPersianDigits(discussionCount)} نظر · {toPersianDigits(replyCount)} پاسخ
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsComposerOpen((current) => !current)}
                  className="inline-flex min-h-10 items-center justify-center rounded-2xl bg-violet-600 px-3.5 py-2 text-xs font-black leading-6 text-white shadow-[0_12px_24px_rgba(109,40,217,0.16)] transition-[background-color,box-shadow] duration-300 hover:bg-violet-700 hover:shadow-[0_16px_30px_rgba(109,40,217,0.20)]"
                >
                  ثبت گفت‌وگو
                </button>
              </div>

              {isComposerOpen && (
                <div ref={discussionComposerRef} className="mt-4 rounded-[24px] border border-violet-200/80 bg-violet-50/[0.45] p-3">
                  <textarea
                    value={newCommentText}
                    onChange={(event) => setNewCommentText(event.target.value)}
                    placeholder="نظر، تجربه یا سوالت درباره این نیاز را بنویس..."
                    rows={3}
                    className="min-h-24 w-full resize-none rounded-2xl border border-violet-100 bg-white px-4 py-3 text-sm font-bold leading-7 text-slate-700 outline-none transition duration-300 placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100/70"
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      {discussionTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setNewCommentTag(tag)}
                          className={cn(
                            "rounded-full px-3 py-1.5 text-xs font-black ring-1 transition duration-300",
                            newCommentTag === tag
                              ? "bg-violet-600 text-white ring-violet-600"
                              : "bg-white text-slate-500 ring-slate-200 hover:text-violet-700 hover:ring-violet-200",
                          )}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsComposerOpen(false);
                          setNewCommentText("");
                        }}
                        className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-black text-slate-500 transition duration-300 hover:border-slate-300 hover:text-slate-700"
                      >
                        لغو
                      </button>
                      <button
                        type="button"
                        onClick={addDiscussion}
                        disabled={!newCommentText.trim()}
                        className="rounded-2xl bg-violet-600 px-4 py-2 text-xs font-black text-white transition duration-300 hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                      >
                        ارسال گفت‌وگو
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-3 min-h-0 flex-1 overflow-hidden">
                <div className="space-y-2.5 rounded-[22px]">
                  {previewDiscussionItems.length > 0 ? (
                    previewDiscussionItems.map((comment) => (
                      <DiscussionCommentCard
                        key={comment.id}
                        comment={comment}
                        compact
                        highlighted={Boolean(highlightDbId && comment.dbId === highlightDbId)}
                        repliesOpen={isDesktopDiscussionPreview ? false : openReplyIds.includes(comment.id)}
                        replyOpen={isDesktopDiscussionPreview ? false : replyingToId === comment.id}
                        replyText={isDesktopDiscussionPreview ? "" : replyText}
                        onReplyTextChange={setReplyText}
                        onSubmitReply={submitReply}
                        onCancelReply={closeReplyForm}
                        onToggleLike={toggleDiscussionLike}
                        onToggleReplying={(commentId) => {
                          if (!isDesktopDiscussionPreview) {
                            setReplyingToId(replyingToId === commentId ? null : commentId);
                            return;
                          }

                          setSelectedDiscussionId(commentId);
                          setIsDiscussionDrawerOpen(true);
                          setReplyingToId(commentId);
                          setOpenReplyIds((current) =>
                            current.includes(commentId) ? current : [...current, commentId],
                          );
                        }}
                        onToggleReplies={(commentId) => {
                          if (!isDesktopDiscussionPreview) {
                            toggleReplies(commentId);
                            return;
                          }

                          setSelectedDiscussionId(commentId);
                          setIsDiscussionDrawerOpen(true);
                          setReplyingToId(null);
                          setOpenReplyIds((current) =>
                            current.includes(commentId) ? current : [...current, commentId],
                          );
                        }}
                      />
                    ))
                  ) : (
                    <div className="rounded-[24px] border border-dashed border-violet-200 bg-violet-50/[0.35] p-6 text-center">
                      <p className="text-sm font-black text-[#18133D]">هنوز گفت‌وگویی برای این نیاز ثبت نشده است.</p>
                      <p className="mt-2 text-xs font-bold leading-6 text-slate-500">اولین تجربه، سوال یا پیشنهاد را ثبت کن تا بحث شروع شود.</p>
                    </div>
                  )}
                </div>
              </div>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-4 -z-10 invisible"
              >
                <div ref={discussionMeasureRef} className="space-y-2.5 rounded-[22px]">
                  {discussionItems.map((comment) => (
                    <DiscussionCommentCard
                      key={`measure-${comment.id}`}
                      comment={comment}
                      compact
                      disableAnchor
                      repliesOpen={false}
                      replyOpen={false}
                      replyText=""
                      onReplyTextChange={() => undefined}
                      onSubmitReply={() => undefined}
                      onCancelReply={() => undefined}
                      onToggleLike={() => undefined}
                      onToggleReplying={() => undefined}
                      onToggleReplies={() => undefined}
                    />
                  ))}
                </div>
              </div>

              {hasHiddenDiscussions ? (
                <button
                  ref={discussionFooterRef}
                  type="button"
                  onClick={() => {
                    setSelectedDiscussionId(null);
                    setReplyingToId(null);
                    setIsDiscussionDrawerOpen(true);
                  }}
                  className="group mt-4 inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-black text-violet-700 transition-[background-color,border-color,box-shadow,color] duration-300 hover:border-violet-300 hover:bg-violet-100 hover:shadow-[0_12px_28px_rgba(109,40,217,0.12)]"
                >
                  مشاهده همه {toPersianDigits(discussionCount)} گفت‌وگو
                  <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" strokeWidth={2} />
                </button>
              ) : (
                <span ref={discussionFooterRef} className="mt-1 block h-px shrink-0" aria-hidden="true" />
              )}
            </section>

            <RelatedCampaignsSection className="hidden lg:block" delay={300} items={need.relatedCampaigns} />

            <RelatedProductsSection className="hidden lg:block" delay={320} items={need.relatedProducts} />

          </div>

          <div className="space-y-3 sm:space-y-4">
  <SectionCard title="زمینه و تجربه مسئله" icon="doc" delay={120}>
              <p className="whitespace-pre-wrap text-sm font-bold leading-7 text-slate-600 sm:leading-8">
                {need.description}
              </p>
            </SectionCard>

  <SectionCard
              title="گزارش حمایت مالی"
              delay={200}
              headerAction={
                <span className="inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 text-[11px] font-black leading-none text-violet-700 sm:h-auto sm:gap-2 sm:px-3 sm:py-2 sm:text-xs">
                  <Icon name="users" className="h-4 w-4" />
                  <span className="safe-number sm:hidden">{payerCount} نفر</span>
                  <span className="safe-line hidden sm:inline">{payerCount} حامی مالی تأییدشده</span>
                </span>
              }
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[1.1rem] border border-orange-100 bg-orange-50/[0.45] p-3 sm:rounded-[1.35rem] sm:p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="safe-line text-xs font-black text-orange-600">
                      حمایت مالی تأییدشده
                    </p>
                    <span className="grid h-9 w-9 place-items-center rounded-2xl bg-white text-orange-600 ring-1 ring-orange-100">
                      <Icon name="wallet" className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <div className="flex items-end gap-2">
                    <p className="safe-number text-2xl font-black tracking-[-0.04em] text-[#18133D] sm:text-3xl">
                      {toPersianDigits(collectedAmount)}
                    </p>
                    <span className="safe-line pb-1 text-xs font-extrabold text-slate-500">
                      تومان
                    </span>
                  </div>
                </div>

                <div className="rounded-[1.1rem] border border-slate-200/80 bg-slate-50/[0.55] p-3 sm:rounded-[1.35rem] sm:p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="safe-line text-xs font-black text-slate-500">
                      مبلغ پیشنهادی نیاز
                    </p>
                    <span className="grid h-9 w-9 place-items-center rounded-2xl bg-white text-violet-700 ring-1 ring-violet-100">
                      <Icon name="bar" className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <p className="safe-number text-2xl font-black tracking-[-0.04em] text-[#18133D] sm:text-3xl">
                    {need.expectedPrice > 0 ? formatToman(need.expectedPrice) : "مبلغ آزاد"}
                  </p>
                </div>
              </div>

              <div className="mt-3 rounded-[1.1rem] border border-slate-200/80 bg-white p-3 sm:rounded-[1.35rem] sm:p-4">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <p className="safe-line text-sm font-black text-[#18133D]">
                    پراکندگی مبلغ پرداختی
                  </p>
                  <span className="safe-line rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-extrabold text-slate-500">
                    فقط واریز بانکی تأییدشده
                  </span>
                </div>

                <div className="space-y-3">
                  {((need.paymentDistribution ?? [])).map((row) => (
                    <div key={row.label} className="space-y-2">
                      <div className="flex items-center justify-between gap-3 text-xs font-extrabold text-slate-500">
                        <span className="safe-line">{row.label}</span>
                        <span className="safe-number text-[#18133D]">
                          {toPersianDigits(row.percent)}٪
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-violet-100/70">
                        <div
                          className="h-full rounded-full bg-violet-600 transition-[width] duration-700"
                          style={{ width: `${row.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {(need.paymentDistribution ?? []).length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 px-4 py-5 text-center text-xs font-black leading-6 text-slate-500 ring-1 ring-slate-100">هنوز پرداخت واقعی برای این نیاز ثبت نشده است.</p>
                ) : null}
              </div>

              {(need.paymentCount ?? 0) > 0 ? (
                <p className="safe-line mt-3 rounded-2xl bg-slate-50 px-4 py-3 text-xs font-bold leading-6 text-slate-500 ring-1 ring-slate-100">
                  بر اساس {toPersianDigits(need.paymentCount ?? 0)} پرداخت بانکی تأییدشده برای این نیاز.
                </p>
              ) : null}
            </SectionCard>

  <SectionCard
              title="بخش مخصوص سازنده‌ها"
              icon="rocket"
              delay={280}
              className="bg-gradient-to-br from-white via-violet-50/60 to-white"
            >
              <p className="text-sm font-bold leading-7 text-slate-600 sm:leading-8">
                اگر شما سازنده هستید، می‌توانید اعلام کنید روی این نیاز کار
                می‌کنید یا محصول مرتبط خود را معرفی کنید. این بخش برای اعتبارسنجی
                سریع، جذب کاربر اولیه و گرفتن بازخورد طراحی شده است.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {[
                  { label: "تاریخ انتشار", value: need.introducedAt || "—", icon: "doc" as IconName, tone: "violet" as Tone },
                  ...(need.builderUpdate ? [{ label: "آخرین آپدیت سازنده", value: need.builderUpdate.date || need.lastUpdate || "—", icon: "refresh" as IconName, tone: "emerald" as Tone }] : []),
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-violet-100 bg-white/[0.82] p-3 ring-1 ring-white/70 sm:p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="safe-line text-xs font-black text-slate-500">
                          {item.label}
                        </p>
                        <p className="safe-line mt-2 text-sm font-black text-[#18133D]">
                          {item.value}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "grid h-10 w-10 shrink-0 place-items-center rounded-2xl ring-1",
                          toneClasses(item.tone),
                        )}
                      >
                        <Icon name={item.icon} className="h-5 w-5" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {need.builderUpdate ? (
                <div className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 text-sm font-bold leading-7 text-emerald-800">
                  {need.builderUpdate.text}
                </div>
              ) : null}

              {(need.demoUrl || need.referenceUrl) ? <div className="mt-4 flex flex-wrap gap-3">
                {need.demoUrl ? <a href={withRawagReferral(need.demoUrl, { entityType: "need", entitySlug: need.slug, placement: "demo_link" })} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-violet-700 px-4 py-2.5 text-xs font-black text-white"><ExternalLink className="h-4 w-4" />مشاهده نمونه</a> : null}
                {need.referenceUrl ? <a href={withRawagReferral(need.referenceUrl, { entityType: "need", entitySlug: need.slug, placement: "reference_link" })} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-violet-200 bg-white px-4 py-2.5 text-xs font-black text-violet-700"><ExternalLink className="h-4 w-4" />منبع و نمونه مشابه</a> : null}
              </div> : null}

              {(need.relatedCampaigns?.length || need.relatedProducts?.length) ? (
                <div className="mt-4 rounded-2xl border border-violet-100 bg-violet-50/60 px-4 py-3 text-xs font-bold leading-6 text-violet-800">
                  {need.relatedCampaigns?.length ? `${toPersianDigits(need.relatedCampaigns.length)} همراهی` : ""}
                  {need.relatedCampaigns?.length && need.relatedProducts?.length ? " و " : ""}
                  {need.relatedProducts?.length ? `${toPersianDigits(need.relatedProducts.length)} محصول` : ""}
                  {" به این نیاز متصل است و در کارت‌های همین صفحه نمایش داده می‌شود."}
                </div>
              ) : null}

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <button type="button" onClick={() => openConnectionModal("campaign")} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-fuchsia-700 px-4 py-3 text-xs font-black text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5">
                  <Rocket className="h-4 w-4" /> راه‌اندازی همراهی
                </button>
                <button type="button" onClick={() => openConnectionModal("product")} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-4 py-3 text-xs font-black text-violet-700 transition hover:bg-violet-50">
                  <Package className="h-4 w-4" /> افزودن محصول مرتبط
                </button>
              </div>
              <p className="mt-3 text-[11px] font-bold leading-6 text-slate-400">برای این نیاز می‌توانی یک همراهی تازه راه بیندازی، محصولی ثبت کنی یا یکی از موارد قبلی خودت را اضافه کنی.</p>
            </SectionCard>

            <SimilarNeedsSection className="hidden lg:block" delay={360} items={need.similarNeeds} />

          </div>
        </section>

        <section className="mt-3 grid grid-cols-1 items-start gap-3 sm:mt-4 sm:gap-4 lg:hidden">
          <RelatedCampaignsSection delay={300} items={need.relatedCampaigns} />

          <RelatedProductsSection delay={320} items={need.relatedProducts} />

          <SimilarNeedsSection delay={360} items={need.similarNeeds} />
        </section>

        {need.showTimeline ? <SectionCard
          title="مسیر یک نیاز تا محصول"
          icon="bar"
          delay={400}
          className="mt-3 sm:mt-4"
          hover={false}
        >
          {need.timelineSteps && need.timelineSteps.length > 0 ? (
            <div className="relative grid gap-4 md:grid-cols-5">
              <div className="absolute bottom-8 right-6 top-8 w-px bg-gradient-to-b from-violet-200 via-violet-300 to-emerald-200 md:hidden" />
              <div className="absolute left-8 right-8 top-6 hidden h-px bg-gradient-to-l from-violet-200 via-violet-300 to-emerald-200 md:block" />
              {need.timelineSteps.map((item, index) => (
                <div
                  key={`${item.title}-${index}`}
                  className="relative z-10 flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-100 transition-colors duration-300 md:block md:bg-transparent md:p-0 md:text-center md:ring-0"
                >
                  <span
                    className={cn(
                      "grid h-12 w-12 shrink-0 place-items-center rounded-full border-4 border-white shadow-lg transition duration-300 md:mx-auto",
                      item.status === "done"
                        ? "bg-emerald-100 text-emerald-600 shadow-emerald-100"
                        : item.status === "current"
                          ? "bg-orange-100 text-orange-600 shadow-orange-100 ring-4 ring-orange-50"
                          : "bg-violet-100 text-violet-700 shadow-violet-100",
                    )}
                  >
                    {item.status === "done" ? <Check className="h-5 w-5" /> : <Rocket className="h-5 w-5" />}
                  </span>
                  <div>
                    <h3 className="safe-line text-sm font-black text-[#18133D] md:mt-3">
                      {item.title}
                    </h3>
                    {item.date ? (
                      <p className="safe-line mt-1 text-[11px] font-bold leading-5 text-slate-400">{item.date}</p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-violet-100 bg-violet-50/40 px-5 py-8 text-center">
              <Rocket className="mx-auto h-8 w-8 text-violet-500" />
              <p className="mt-3 text-sm font-black text-slate-800">برای این نیاز هنوز مسیر پیشرفت منتشر نشده</p>
              <p className="mt-2 text-xs font-bold leading-6 text-slate-500">با اضافه‌شدن مرحله‌های جدید، روند تبدیل این نیاز به محصول همین‌جا به‌روز می‌شود.</p>
            </div>
          )}
        </SectionCard> : null}

        <section className="need-card-animate relative mt-4 overflow-hidden rounded-[1.6rem] border border-violet-100 bg-gradient-to-l from-violet-100 via-purple-50 to-white p-5 shadow-[0_18px_60px_rgba(76,29,149,0.075)] sm:rounded-[2rem] sm:p-6">
          <div className="relative grid gap-5 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="flex items-center gap-4">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[1.4rem] bg-white text-violet-700 shadow-xl shadow-violet-200/60 ring-1 ring-violet-100">
                <Rocket className="h-8 w-8" strokeWidth={1.9} />
              </span>
              <div>
                <h2 className="safe-line text-lg font-black tracking-[-0.02em] text-[#18133D] sm:text-2xl">
                  {need.title}
                </h2>
                <p className="safe-line mt-2 text-sm font-bold leading-7 text-slate-600">
                  همین حالا از این نیاز حمایت کن تا سریع‌تر به مرحله ساخت برسد.
                </p>
              </div>
            </div>
            <AnimatedButton
              icon="share"
              variant="violet"
              onClick={handleShare}
              className="min-w-[190px]"
            >
              {isCopied ? "لینک کپی شد" : "به اشتراک‌گذاری"}
            </AnimatedButton>
          </div>
        </section>
      </div>
      {isDiscussionDrawerOpen && (
        <div
          className="fixed inset-0 z-[999] flex items-start justify-center overflow-y-auto bg-slate-950/45 px-3 pb-4 pt-20 backdrop-blur-sm sm:pt-24 lg:pt-24"
          onClick={() => setIsDiscussionDrawerOpen(false)}
        >
          <div
            className="flex max-h-[calc(100dvh-5.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-[30px] border border-violet-100 bg-white shadow-[0_30px_100px_rgba(15,23,42,0.22)] lg:max-h-[calc(100dvh-6rem)]"
            onClick={(event) => {
              event.stopPropagation();
              setIsFilterMenuOpen(false);
              setIsSortMenuOpen(false);
            }}
          >
            <div className="shrink-0 border-b border-slate-100 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="safe-line text-xl font-black text-[#18133D]">همه گفت‌وگوها</h2>
                  <p className="mt-1 text-xs font-extrabold text-slate-400">
                    {toPersianDigits(discussionCount)} نظر · {toPersianDigits(replyCount)} پاسخ درباره این نیاز
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDiscussionDrawerOpen(false)}
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-black text-slate-500 transition duration-300 hover:border-violet-200 hover:text-violet-700"
                >
                  بستن
                </button>
              </div>
              <div className="mt-3 grid items-start gap-2.5 lg:grid-cols-[minmax(260px,1fr)_150px_150px]">
                <input
                  value={discussionQuery}
                  onChange={(event) => setDiscussionQuery(event.target.value)}
                  placeholder="جستجو..."
                  className="min-h-10 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold text-slate-700 outline-none shadow-[0_8px_22px_rgba(15,23,42,0.03)] transition duration-300 placeholder:text-slate-400 hover:border-violet-200 hover:bg-white focus:border-violet-300 focus:bg-white focus:ring-4 focus:ring-violet-100/60"
                />
                <DiscussionDropdown
                  value={discussionFilter}
                  options={discussionFilterOptions}
                  isOpen={isFilterMenuOpen}
                  onToggle={() => {
                    setIsFilterMenuOpen((current) => !current);
                    setIsSortMenuOpen(false);
                  }}
                  onSelect={(value) => {
                    setDiscussionFilter(value);
                    setIsFilterMenuOpen(false);
                  }}
                />
                <DiscussionDropdown
                  value={discussionSort}
                  options={discussionSortOptions}
                  isOpen={isSortMenuOpen}
                  onToggle={() => {
                    setIsSortMenuOpen((current) => !current);
                    setIsFilterMenuOpen(false);
                  }}
                  onSelect={(value) => {
                    setDiscussionSort(value);
                    setIsSortMenuOpen(false);
                  }}
                />
              </div>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
              {drawerDiscussionItems.length > 0 ? (
                drawerDiscussionItems.map((comment) => (
                  <DiscussionCommentCard
                    key={comment.id}
                    comment={comment}
                    compact
                    repliesOpen={openReplyIds.includes(comment.id)}
                    replyOpen={replyingToId === comment.id}
                    replyText={replyText}
                    onReplyTextChange={setReplyText}
                    onSubmitReply={submitReply}
                    onCancelReply={closeReplyForm}
                    onToggleLike={toggleDiscussionLike}
                    onToggleReplying={(commentId) => {
                      setSelectedDiscussionId(commentId);
                      setReplyingToId(replyingToId === commentId ? null : commentId);
                    }}
                    onToggleReplies={(commentId) => {
                      setSelectedDiscussionId(commentId);
                      toggleReplies(commentId);
                    }}
                  />
                ))
              ) : (
                <div className="rounded-[24px] border border-dashed border-violet-200 bg-violet-50/[0.35] p-6 text-center">
                  <p className="text-sm font-black text-[#18133D]">گفت‌وگویی با این فیلتر پیدا نشد.</p>
                  <p className="mt-2 text-xs font-bold text-slate-500">فیلترها را تغییر بده یا اولین گفت‌وگوی مرتبط را ثبت کن.</p>
                </div>
              )}
                <DiscussionPager<NeedDiscussionApiItem> endpoint={`/api/needs/${encodeURIComponent(slug)}/discussions`}
                  initialCursor={discussionCursor} onCursor={setDiscussionCursor} field="discussions" label="گفت‌وگوهای بیشتر"
                  onPage={(items) => setDiscussionItems((current) => [...current, ...items.filter((item) => !current.some((existing) => existing.dbId === item.id)).map((item) => discussionApiToComment(item, nextServerDiscussionId.current--))])} />

            </div>
          </div>
        </div>
      )}

      {connectionKind && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center overflow-hidden bg-slate-950/50 px-3 pb-5 pt-[5.75rem] backdrop-blur-sm sm:px-5 sm:pb-6 sm:pt-[7.25rem] lg:pt-[7.5rem]"
          dir="rtl"
          onClick={() => { if (!connectingSlug) setConnectionKind(null); }}
        >
          <div
            className="flex max-h-[min(72dvh,560px)] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] border border-violet-100 bg-white shadow-[0_28px_80px_rgba(46,16,101,0.22)] sm:max-h-[min(68dvh,560px)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="shrink-0 border-b border-violet-100 bg-gradient-to-l from-violet-50 via-fuchsia-50/60 to-white p-4 sm:p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-700 text-white shadow-lg shadow-violet-200">
                    {connectionKind === "product" ? <Package className="h-6 w-6" /> : <Rocket className="h-6 w-6" />}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-lg font-black text-[#18133D] sm:text-xl">
                      {connectionKind === "product" ? "افزودن محصول مرتبط" : "راه‌اندازی همراهی"}
                    </h3>
                    <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                      {connectionKind === "product" ? "محصول تازه‌ای ثبت کن یا یکی از محصولات خودت را انتخاب کن." : "همراهی تازه‌ای بساز یا یکی از همراهی‌های خودت را انتخاب کن."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="بستن"
                  disabled={Boolean(connectingSlug)}
                  onClick={() => setConnectionKind(null)}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-slate-500 ring-1 ring-slate-200 transition hover:bg-rose-50 hover:text-rose-500 disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col p-4 sm:p-5">
              <Link
                href={connectionKind === "product"
                  ? `/creator/products/new?need=${encodeURIComponent(need.slug)}`
                  : `/creator/campaigns/new?need=${encodeURIComponent(need.slug)}`}
                className="group flex shrink-0 items-center justify-between gap-4 rounded-[1.3rem] border border-violet-200 bg-violet-50/70 p-3.5 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-100/70"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-violet-700 shadow-sm ring-1 ring-violet-100">
                    <Plus className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-[#18133D]">
                      {connectionKind === "product" ? "ثبت محصول جدید" : "ایجاد همراهی جدید"}
                    </p>
                    <p className="mt-1 text-[11px] font-bold leading-5 text-slate-500">
                      این نیاز به‌صورت خودکار به فرم متصل می‌شود.
                    </p>
                  </div>
                </div>
                <ArrowLeft className="h-5 w-5 shrink-0 text-violet-600 transition group-hover:-translate-x-1" />
              </Link>

              <div className="ravaj-connection-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pl-2 pr-0.5 [scrollbar-gutter:stable]">
              {managedConnections.length > 0 ? (
                <>
                  <div className="my-4 flex items-center gap-3">
                    <span className="h-px flex-1 bg-slate-100" />
                    <span className="text-[11px] font-black text-slate-400">موارد متصل قابل مدیریت</span>
                    <span className="h-px flex-1 bg-slate-100" />
                  </div>
                  <div className="space-y-2.5">
                    {managedConnections.map((option) => (
                      <div key={`managed-${option.kind}-${option.slug}`} className="rounded-[1.2rem] border border-violet-100 bg-violet-50/35 p-3">
                        <div className="flex items-start gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-violet-700 ring-1 ring-violet-100">
                            {option.kind === "product" ? <Package className="h-4.5 w-4.5" /> : <Rocket className="h-4.5 w-4.5" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-black text-[#18133D]">{option.title}</p>
                              <span className={cn("rounded-full px-2 py-0.5 text-[9px] font-black", option.isPublic ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>{option.statusLabel}</span>
                            </div>
                            <p className="mt-1 line-clamp-1 text-[11px] font-bold text-slate-500">{option.subtitle}</p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2 border-t border-violet-100 pt-3">
                          {option.canEdit ? (
                            <Link
                              href={option.kind === "product" ? `/creator/products/${encodeURIComponent(option.slug)}/edit` : `/me?view=campaigns&manage=${encodeURIComponent(option.slug)}`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-violet-700 px-3 text-[10px] font-black text-white transition hover:bg-violet-800"
                            >
                              <Pencil className="h-3.5 w-3.5" /> مدیریت
                            </Link>
                          ) : null}
                          {option.canManage ? (
                            <button
                              type="button"
                              disabled={Boolean(connectingSlug)}
                              onClick={() => { if (window.confirm(`«${option.title}» از این نیاز جدا شود؟`)) void disconnectManagedItem(option); }}
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-100 bg-white px-3 text-[10px] font-black text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                            >
                              {connectingSlug === option.slug ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
                              {connectingSlug === option.slug ? "در حال جداکردن" : "جدا کردن از نیاز"}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}

              <div className="my-4 flex items-center gap-3">
                <span className="h-px flex-1 bg-slate-100" />
                <span className="text-[11px] font-black text-slate-400">{connectionKind === "product" ? "انتخاب از محصولات من" : "انتخاب از همراهی‌های من"}</span>
                <span className="h-px flex-1 bg-slate-100" />
              </div>

              {connectionNotice ? (
                <div className="mb-4 flex items-start gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs font-black leading-6 text-emerald-700">
                  <Check className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{connectionNotice}</span>
                </div>
              ) : null}
              {connectionError ? (
                <div className="mb-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-black leading-6 text-rose-700">
                  {connectionError}
                  {connectionRequiresLogin ? (
                    <Link href={`/auth2?next=${encodeURIComponent(`/needs/${slug}`)}`} className="mr-2 inline-flex rounded-xl bg-rose-600 px-3 py-1.5 text-white">ورود به حساب</Link>
                  ) : null}
                </div>
              ) : null}

              {connectionLoading ? (
                <div className="grid min-h-36 place-items-center rounded-[1.4rem] border border-dashed border-violet-200 bg-violet-50/30">
                  <div className="text-center">
                    <RefreshCw className="mx-auto h-6 w-6 animate-spin text-violet-600" />
                    <p className="mt-3 text-xs font-black text-slate-500">در حال دریافت موارد شما...</p>
                  </div>
                </div>
              ) : !connectionRequiresLogin && connectionOptions.length > 0 ? (
                <div className="space-y-2.5">
                  {connectionOptions.map((option) => (
                    <div key={`${option.kind}-${option.slug}`} className="flex items-center justify-between gap-3 rounded-[1.2rem] border border-slate-200 bg-white p-3 transition hover:border-violet-200 hover:bg-violet-50/30">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-600">
                          {option.kind === "product" ? <Package className="h-4.5 w-4.5" /> : <Rocket className="h-4.5 w-4.5" />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-black text-[#18133D]">{option.title}</p>
                            <span className={cn(
                              "rounded-full px-2 py-0.5 text-[9px] font-black",
                              option.isPublic ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700",
                            )}>
                              {option.statusLabel}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-1 text-[11px] font-bold text-slate-500">{option.subtitle}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(connectingSlug)}
                        onClick={() => connectExistingItem(option)}
                        className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-violet-700 px-3 text-[11px] font-black text-white transition hover:bg-violet-800 disabled:cursor-wait disabled:opacity-60"
                      >
                        {connectingSlug === option.slug ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
                        {connectingSlug === option.slug ? "در حال افزودن" : "افزودن به نیاز"}
                      </button>
                    </div>
                  ))}
                </div>
              ) : !connectionRequiresLogin && !connectionError ? (
                <div className="rounded-[1.4rem] border border-dashed border-violet-200 bg-violet-50/30 p-6 text-center">
                  <Link2 className="mx-auto h-6 w-6 text-violet-500" />
                  <p className="mt-3 text-sm font-black text-[#18133D]">{connectionKind === "product" ? "محصول قابل افزودنی نداری" : "همراهی قابل افزودنی نداری"}</p>
                  <p className="mt-2 text-xs font-bold leading-6 text-slate-500">
                    مواردی که قبلاً به نیاز دیگری اضافه شده‌اند اینجا نمایش داده نمی‌شوند. از گزینه بالا می‌توانی مورد تازه‌ای بسازی.
                  </p>
                </div>
              ) : null}
              </div>
            </div>
          </div>
        </div>
      )}

      {payOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" dir="rtl" onClick={() => setPayOpen(false)}>
          <div className="w-full max-w-md rounded-[1.75rem] border border-violet-100 bg-white p-5 shadow-[0_30px_90px_rgba(76,29,149,0.18)] sm:p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-[#18133D]">حمایت مالی از حل این نیاز</h3>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">مبلغ دلخواهت را انتخاب کن. با ادامه، وارد صفحه کارت‌به‌کارت و ارسال رسید می‌شوی. حمایت فقط پس از تأیید دریافت واقعی وجه ثبت می‌شود.</p>
              </div>
              <button
                type="button"
                onClick={() => { if (!payBusy) setPayOpen(false); }}
                aria-label="بستن"
                className="group grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500 [box-shadow:inset_0_2px_5px_rgba(15,23,42,0.10)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-rose-50 hover:text-rose-500 hover:[box-shadow:inset_0_1px_3px_rgba(244,63,94,0.18),0_6px_16px_rgba(244,63,94,0.16)]"
              >
                <X className="h-4 w-4 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
              </button>
            </div>

            <label className="block text-right">
              <span className="mb-2 block text-xs font-black text-slate-600">مبلغ (تومان)</span>
              <MoneyInput
                value={payAmount}
                onValueChange={setPayAmount}
                disabled={payBusy || payLoading}
                placeholder={(need.expectedPrice || 50000).toLocaleString("en-US")}
                className="h-12 w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-4 text-left text-base font-black text-slate-800 outline-none transition focus:border-violet-300 focus:bg-white focus:ring-4 focus:ring-violet-100"
              />
            </label>

            <div className="mt-3 flex flex-wrap gap-2">
              {[need.expectedPrice || 50000, (need.expectedPrice || 50000) * 2, (need.expectedPrice || 50000) * 5].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPayAmount(String(preset))}
                  disabled={payBusy || payLoading}
                  className="rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700 transition hover:bg-violet-100"
                >
                  {formatToman(preset)}
                </button>
              ))}
            </div>

            <p className="mt-3 text-[11px] font-bold leading-6 text-slate-500">حداقل ۱۰٬۰۰۰ تومان. این پرداخت به ثبت‌کننده نیاز منتقل نمی‌شود؛ تخصیص به سازنده و بازپرداخت تابع شرایط جداگانه است. از بخش «پرداخت‌های من» می‌توانی درخواست بازپرداخت ثبت کنی.</p>
            {payLoading ? <p className="mt-3 text-xs font-bold text-violet-600">در حال بررسی روش پرداخت…</p> : null}
            {payGatewayAvailable ? <p className="mt-3 text-xs font-bold text-emerald-700">روش پرداخت: کارت‌به‌کارت با تأیید بانکی ادمین</p> : null}
            {payError ? <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold leading-6 text-rose-600">{payError}</p> : null}

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void submitNeedPayment()}
                disabled={!payGatewayAvailable || payBusy || payLoading || !payAmount || !Number.isSafeInteger(Number(payAmount)) || Number(payAmount) < 10000 || Number(payAmount) > 1_000_000_000}
                className="inline-flex h-12 w-full sm:flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 px-4 text-sm font-black text-white transition hover:-translate-y-0.5 disabled:opacity-50"
              >
                <Icon name="wallet" className="h-4 w-4" />
                {payBusy ? "در حال ایجاد درخواست…" : "ادامه به پرداخت واقعی"}
              </button>
              <button type="button" disabled={payBusy} onClick={() => setPayOpen(false)} className="inline-flex h-12 items-center justify-center rounded-2xl bg-slate-100 px-5 text-sm font-black text-slate-600 transition hover:bg-slate-200 disabled:opacity-50">
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
