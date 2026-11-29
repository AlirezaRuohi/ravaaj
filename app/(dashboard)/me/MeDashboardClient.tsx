"use client";

import { type Tone, toFa, cn, toneClasses, type WorkItem, type ProductGalleryItem, type ProductDashboardItem, normalizeProductGallery, normalizeProductBadgesForDashboard, normalizeProductUpdatesForDashboard, dashboardStringList, normalizeProductFaqForDashboard, PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH, PRODUCT_DESCRIPTION_MAX_LENGTH, ConfirmDeleteModal, DashboardEditTextArea, DashboardEditInput, DashboardEditSelect } from "./_components/DashboardShared";


import { RouteLoading } from "@/components/navigation/RouteLoading";
import { useDashboardResource, useDashboardResourceState } from "@/lib/dashboard/resource-context";

import MoneyInput from "@/components/forms/MoneyInput";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { getPublicSiteUrl } from "@/lib/site-url";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import { uploadManagedMedia } from "@/lib/media/client-upload";
/**
 * Ravaj - داشبورد تک‌صفحه‌ای «برای من» با تب‌های داخلی
 * مسیر پیشنهادی در Next.js App Router:
 * app/(dashboard)/me/page.tsx
 *
 * مسیر تصویر بنر:
 * public/images/me/cheerful-purple-mascot.png
 *
 * وابستگی‌ها:
 * - next/image
 * - next/link
 * - lucide-react
 * - Tailwind CSS
 */

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { navigateDashboardDestination } from "@/lib/dashboard/navigation";
import type DateObject from "react-date-object";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { type MouseEvent as ReactMouseEvent, type ReactNode, type SyntheticEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SquareImageCropper } from "@/components/forms/SquareImageCropper";
import { DashboardSectionShell as SectionShell } from "./_components/DashboardSectionShell";
import { ModalPortal } from "@/components/dashboard/ModalPortal";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { clearHeaderUserSnapshot } from "@/lib/hooks/useHeaderUser";
import { useHasMounted } from "@/lib/hooks/useHasMounted";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { discussionAnchorId } from "@/lib/discussion-deep-link";
import { dashboardViewUrl, goToDashboardView, updateDashboardQuery } from "@/lib/dashboard/navigation";
import { DashboardRequestError, dashboardFetch, fetchDashboardJson } from "@/lib/dashboard/client-request";
import { emojiFor } from "@/lib/emoji-icon";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { CONTENT_CATEGORIES, NEED_TAG_LIMIT, NEED_TAG_SUGGESTIONS, NEED_URGENCY_OPTIONS, normalizeNeedTags, normalizeNeedUrgency } from "@/lib/content-taxonomy";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  ExternalLink,
  FileText,
  Bell,
  Bookmark,
  Box,
  Gauge,
  Rocket,
  Play,
  Pause,
  ThumbsUp,
  Upload,
  UserPlus,
  Video,
  Zap,
  CalendarRange,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  Clock,
  Coins,
  Loader2,
  Maximize2,
  Minimize2,
  ReceiptText,
  Copy,
  CreditCard,
  Gift,
  Heart,
  HelpCircle,
  Home,
  Inbox,
  Image as ImageIcon,
  ImagePlus,
  LayoutGrid,
  Lightbulb,
  LifeBuoy,
  Link2,
  Globe2,
  Pencil,
  UploadCloud,
  LogOut,
  Menu,
  MessageCircle,
  PackageCheck,
  Plus,
  Search,
  Save,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  Star,
  Target,
  Tag,
  Ticket,
  TrendingUp,
  User,
  Users,
  WalletCards,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { SHORTCUT_VIEWS, DEFAULT_SHORTCUTS, MAX_SHORTCUTS, type ShortcutView } from "@/lib/dashboard/shortcuts";
import { MEDIA_UPLOAD_RULES, UploadRulesDialog, isProbablyUploadedMediaUrl, mediaFileNameFromUrl, validateUploadFile, type UploadRule } from "@/components/media/UploadRulesDialog";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { ResilientImage } from "@/components/media/ResilientImage";
import { CardGridSkeleton, DashboardCollectionToolbar, Paginator, usePaginated, usePersistentCollectionView, type DashboardCollectionView } from "./_components/DashboardCollectionUi";
import { normalizeLegacyNotificationSettingsParams } from "@/lib/notifications/dashboard-settings-navigation";

const DatePicker = dynamic(() => import("react-multi-date-picker"), {
  ssr: false,
  loading: () => <span aria-hidden="true" className="block h-11 w-full rounded-2xl border border-violet-100" />,
});

const dashboardFormLoading = () => (
  <RouteLoading kind="dashboard" label="در حال باز کردن بخش داشبورد…" embedded />
);
const ProductSubmitForm = dynamic(() => import("@/components/creator/ProductSubmitForm"), { ssr: false, loading: () => <RouteLoading kind="product" label="در حال آماده‌سازی فرم محصول…" embedded /> });
const NeedSubmitForm = dynamic(() => import("@/components/needs/NeedSubmitForm"), { ssr: false, loading: () => <RouteLoading kind="need" label="در حال آماده‌سازی فرم نیاز…" embedded /> });
const IdeaSubmitForm = dynamic(() => import("@/components/creator/IdeaSubmitForm"), { ssr: false, loading: dashboardFormLoading });
const CampaignSubmitForm = dynamic(() => import("@/components/creator/CampaignSubmitForm"), { ssr: false, loading: () => <RouteLoading kind="campaign" label="در حال آماده‌سازی فرم همراهی…" embedded /> });
const CampaignsDashboardPanel = dynamic(
  () => import("./_components/CampaignsDashboardPanel").then((module) => module.CampaignsDashboardPanel),
  { ssr: false, loading: dashboardFormLoading },
);
const SupportsDashboardPanel = dynamic(
  () => import("./_components/SupportsDashboardPanel").then((module) => module.SupportsDashboardPanel),
  { ssr: false, loading: dashboardFormLoading },
);
const CampaignTrackingDashboardPanel = dynamic(
  () => import("./_components/CampaignTrackingDashboardPanel").then((module) => module.CampaignTrackingDashboardPanel),
  { ssr: false, loading: dashboardFormLoading },
);
const FollowedPeopleDashboardPanel = dynamic(
  () => import("./_components/FollowedPeopleDashboardPanel"),
  { ssr: false, loading: dashboardFormLoading },
);
const WalletDashboardPanel = dynamic(
  () => import("./_components/WalletDashboardPanel").then((module) => module.WalletDashboardPanel),
  { ssr: false, loading: dashboardFormLoading },
);
const WalletTransactionsReceiptPanel = dynamic(
  () => import("./_components/WalletTransactionsReceiptPanel").then((module) => module.WalletTransactionsReceiptPanel),
  { ssr: false, loading: dashboardFormLoading },
);

// Shared dashboard types and helpers retained in the shell because other lazy panels use them.
type ReminderItem = {
  launchKey: string;
  title: string;
  subtitle: string | null;
  cover: string | null;
  href: string;
  launchAt: string | null;
  status: string;
  createdAt: string;
};
const REVIEW_STATUS_LABEL: Record<string, string> = {
  approved: "تأییدشده",
  published: "منتشرشده",
  pending: "در انتظار بررسی",
  pending_review: "در انتظار بررسی",
  in_review: "در حال بررسی",
  needs_edit: "نیازمند اصلاح",
  needs_changes: "نیازمند اصلاح",
  rejected: "ردشده",
  draft: "پیش‌نویس",
  paused: "متوقف‌شده",
  hidden: "مخفی",
  removed: "حذف‌شده",
  archived: "آرشیوشده",
};

type ManageDiscussion = { id: string; user: string; role: string; question: string; tags: string[]; time: string; replies: { user: string; role: string; text: string; time: string }[] };

type TrackedCampaignPayment = { orderCode: string; title: string; amount: number; status: string; success: boolean; createdAt: string; fulfillmentStatus: string; trackingCode?: string | null; rewardTitle?: string | null };

type TrackedCampaignUpdate = { id: string; title: string; body: string; createdAt: string };

type TrackedRoadmapStage = { id: string; title: string; description: string; status: "done" | "active" | "planned" };

type InteractionItem = { entityType: "product" | "need" | "campaign"; slug: string; title: string; subtitle: string | null; category: string | null; cover: string | null };

type MyInteractions = { saved: InteractionItem[]; supported: InteractionItem[]; following: InteractionItem[]; voted: InteractionItem[]; reminders: ReminderItem[] };

const EMPTY_INTERACTIONS: MyInteractions = { saved: [], supported: [], following: [], voted: [], reminders: [] };

const DETAIL_PREFIX: Record<InteractionItem["entityType"], string> = {
  product: "/products/",
  need: "/needs/",
  campaign: "/hamrahi/",
};

const ENTITY_LABEL: Record<InteractionItem["entityType"], string> = {
  product: "محصول",
  need: "نیاز",
  campaign: "همراهی",
};

type RemovableType = "save" | "support" | "follow";

const LIST_KEY: Record<RemovableType, "saved" | "supported" | "following"> = { save: "saved", support: "supported", follow: "following" };


type DashboardView =
  | "for-me"
  | "products"
  | "needs"
  | "campaigns"
  | "supports"
  | "campaign-tracking"
  | "messages"
  | "notifications"
  | "notification-settings"
  | "support"
  | "invite"
  | "saved"
  | "following"
  | "followed-people"
  | "reminders"
  | "rewards"
  | "wallet"
  | "payments"
  | "badges"
  | "account"
  | "product-submit"
  | "need-submit"
  | "idea-submit"
  | "hamrahi-submit";


const DASHBOARD_VIEWS: DashboardView[] = [
  "for-me",
  "products",
  "needs",
  "campaigns",
  "supports",
  "campaign-tracking",
  "messages",
  "notifications",
  "notification-settings",
  "support",
  "invite",
  "saved",
  "following",
  "followed-people",
  "reminders",
  "rewards",
  "wallet",
  "payments",
  "badges",
  "account",
  "product-submit",
  "need-submit",
  "idea-submit",
  "hamrahi-submit",
];

function isDashboardView(value: string | null): value is DashboardView {
  return !!value && (DASHBOARD_VIEWS as string[]).includes(value);
}

function resolveDashboardView(value: string | null | undefined): DashboardView {
  const normalizedValue = value ?? null;
  return isDashboardView(normalizedValue) ? normalizedValue : "for-me";
}

type NotificationBadgeSource = {
  type?: string | null;
  title?: string | null;
  body?: string | null;
  entityType?: string | null;
  entitySlug?: string | null;
};

const NOTIFICATION_BADGE_KEYWORDS: Array<{ view: DashboardView; keys: string[] }> = [
  { view: "support", keys: ["support", "ticket", "تیکت", "پشتیبانی", "پاسخ تیکت"] },
  { view: "messages", keys: ["reply", "discussion", "comment", "conversation", "گفت‌وگو", "کامنت", "پاسخ دیدگاه"] },
  { view: "wallet", keys: ["wallet", "credit", "wallet_topup", "wallet_referral", "wallet_adjustment", "کیف پول", "اعتبار هدیه", "شارژ کیف پول"] },
  { view: "invite", keys: ["referral", "invite", "دعوت", "معرفی"] },
  { view: "payments", keys: ["payment", "refund", "settlement", "invoice", "پرداخت", "بازپرداخت", "تسویه"] },
  { view: "badges", keys: ["badge", "reward", "achievement", "level", "نشان", "پاداش", "امتیاز"] },
  { view: "reminders", keys: ["reminder", "calendar", "یادآور", "یادآوری"] },
  { view: "campaign-tracking", keys: ["campaign", "hamrahi", "همراهی", "کمپین"] },
  { view: "products", keys: ["product", "محصول"] },
  { view: "needs", keys: ["need", "نیاز", "ایده"] },
];

function notificationViewKey(item: NotificationBadgeSource): DashboardView | undefined {
  if (item.type?.trim().toLowerCase().startsWith("content.product.")) return "products";
  const haystack = [item.type, item.entityType, item.entitySlug, item.title, item.body]
    .filter(Boolean)
    .join(" ")
    .trim()
    .toLowerCase();
  if (!haystack) return undefined;
  for (const row of NOTIFICATION_BADGE_KEYWORDS) {
    if (row.keys.some((key) => haystack.includes(key.toLowerCase()))) return row.view;
  }
  return undefined;
}

function notificationBadgeCounts(items: NotificationBadgeSource[] = []) {
  const out: Record<string, number> = {};
  for (const item of items) {
    const view = notificationViewKey(item);
    if (view) out[view] = (out[view] ?? 0) + 1;
  }
  return out;
}

function emitNotificationSync(detail: { notifications?: NotificationBadgeSource[]; unread?: number } = {}) {
  window.dispatchEvent(new CustomEvent("ravaj:notifications-sync", { detail }));
}

type SidebarItemId =
  | DashboardView
  | "public-identity"
  | "workspace-members";

type NavItem = {
  id: SidebarItemId;
  title: string;
  icon: LucideIcon;
  badge?: string;
  href?: string;
};

type SidebarGroupId = "manage" | "tracking" | "growth" | "identity" | "finance";

type SidebarNavGroup = {
  id: SidebarGroupId;
  title: string;
  icon: LucideIcon;
  badge?: string;
  items: NavItem[];
};


const MASCOT_IMAGE_SRC = "/images/me/cheerful-purple-mascot.webp";


const sidebarHomeItem: NavItem = { id: "for-me", title: "نمای کلی", icon: Home };
const sidebarAccountItem: NavItem = { id: "account", title: "حساب من", icon: User };

const sidebarGroups: SidebarNavGroup[] = [
  {
    id: "manage",
    title: "ساخت و مدیریت",
    icon: LayoutGrid,
    items: [
      { id: "products", title: "محصولات من", icon: Box },
      { id: "needs", title: "نیازهای من", icon: ClipboardList },
      { id: "campaigns", title: "همراهی‌های من", icon: Rocket },
    ],
  },
  {
    id: "tracking",
    title: "پیگیری‌های من",
    icon: Inbox,
    items: [
      { id: "supports", title: "حمایت‌های من", icon: Heart },
      { id: "campaign-tracking", title: "همراهی‌های حمایت‌شده", icon: Rocket },
      { id: "messages", title: "گفت‌وگوهای من", icon: MessageCircle },
      { id: "saved", title: "ذخیره‌شده‌ها", icon: Bookmark },
      { id: "following", title: "دنبال‌شده‌ها", icon: Bell },
      { id: "followed-people", title: "پروفایل‌های دنبال‌شده", icon: Users },
      { id: "reminders", title: "یادآوری‌های لانچ", icon: CalendarCheck },
    ],
  },
  {
    id: "growth",
    title: "رشد",
    icon: TrendingUp,
    items: [
      { id: "badges", title: "رشد و اعتبار", icon: Award },
    ],
  },
  {
    id: "identity",
    title: "هویت عمومی",
    icon: Globe2,
    items: [
      { id: "public-identity", title: "هویت و نمایش عمومی", icon: User, href: "/me/workspaces?view=identity" },
      { id: "workspace-members", title: "همکاران و دسترسی‌ها", icon: Users, href: "/me/workspaces?view=members" },
    ],
  },
  {
    id: "finance",
    title: "مالی و پاداش",
    icon: WalletCards,
    items: [
      { id: "rewards", title: "پاداش‌ها", icon: Gift },
      { id: "wallet", title: "کیف پول", icon: WalletCards },
      { id: "payments", title: "پرداخت‌ها و رسیدها", icon: CreditCard },
    ],
  },
];

function sidebarComparableView(view: DashboardView): DashboardView {
  if (view === "product-submit") return "products";
  if (view === "need-submit" || view === "idea-submit") return "needs";
  if (view === "hamrahi-submit") return "campaigns";
  return view;
}

function getSidebarGroupId(view: DashboardView): SidebarGroupId | null {
  const comparableView = sidebarComparableView(view);
  const group = sidebarGroups.find((item) => item.items.some((child) => child.id === comparableView));
  return group?.id ?? null;
}

function goToDashboardRoute(href: string, push: (path: string) => void) {
  if (typeof window === "undefined") return;
  const currentParams = new URLSearchParams(window.location.search);
  const target = new URL(href, window.location.origin);
  const workspaceId = currentParams.get("workspace")?.trim();
  if (workspaceId) target.searchParams.set("workspace", workspaceId);
  navigateDashboardDestination(target.href, push);
}

function dashboardViewFromHref(href: string): DashboardView | null {
  if (typeof window === "undefined") return null;

  try {
    const url = new URL(href, window.location.origin);
    if (url.origin !== window.location.origin || url.pathname !== "/me") return null;

    const view = url.searchParams.get("view");
    return view ? (isDashboardView(view) ? view : null) : "for-me";
  } catch {
    return null;
  }
}

function handleDashboardLinkClick(href: string, event: ReactMouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (event.currentTarget.target && event.currentTarget.target !== "_self") return;
  const view = dashboardViewFromHref(href);
  if (!view) return;
  const url = new URL(href, window.location.origin);
  if (url.hash || url.searchParams.has("workspace")) return;
  event.preventDefault();
  url.searchParams.delete("view");
  goToDashboardView(view, url.searchParams.toString() || undefined);
}

// نمایشِ هر مقصدِ قابل‌انتخاب برای «دسترسی سریع» (برچسب/آیکون/رنگ). کلیدها = ShortcutView.
const SHORTCUT_META: Record<ShortcutView, { label: string; description: string; icon: LucideIcon; tone: Tone }> = {
  "product-submit": { label: "ثبت محصول", description: "محصول تازه‌ای ثبت کن", icon: Box, tone: "emerald" },
  "need-submit": { label: "ثبت نیاز", description: "نیاز تازه‌ای ثبت کن", icon: ClipboardList, tone: "violet" },
  "hamrahi-submit": { label: "ساخت همراهی", description: "یک همراهی تازه بساز", icon: Heart, tone: "violet" },
  products: { label: "محصولات من", description: "محصول‌های ثبت‌شده‌ات را مدیریت کن", icon: Box, tone: "violet" },
  needs: { label: "نیازهای من", description: "نیازهای ثبت‌شده‌ات را مدیریت کن", icon: ClipboardList, tone: "violet" },
  campaigns: { label: "همراهی‌های من", description: "همراهی‌هایی که ساخته‌ای", icon: Rocket, tone: "violet" },
  supports: { label: "حمایت‌های من", description: "حمایت‌ها و پاداش‌هایت", icon: Heart, tone: "rose" },
  messages: { label: "گفت‌وگوهای من", description: "پیام‌ها و پاسخ‌هایت", icon: MessageCircle, tone: "violet" },
  saved: { label: "ذخیره‌شده‌ها", description: "چیزهایی که برای بعد نگه داشته‌ای", icon: Bookmark, tone: "sky" },
  following: { label: "دنبال‌شده‌ها", description: "چیزهایی که دنبال می‌کنی", icon: Bell, tone: "orange" },
  reminders: { label: "یادآوری‌های لانچ", description: "یادآوری‌های فعال تو", icon: CalendarCheck, tone: "violet" },
  rewards: { label: "پاداش‌ها", description: "پاداش‌هایی که گرفته‌ای", icon: Gift, tone: "emerald" },
  wallet: { label: "کیف پول", description: "موجودی و گردش کیف پول", icon: WalletCards, tone: "violet" },
  payments: { label: "پرداخت‌ها", description: "پرداخت‌ها و رسیدهای حسابت", icon: CreditCard, tone: "emerald" },
  badges: { label: "رشد و اعتبار", description: "نشان‌ها و اعتبار حسابت", icon: Award, tone: "orange" },
  account: { label: "حساب من", description: "پروفایل، امنیت و تنظیمات حسابت", icon: User, tone: "sky" },
  invite: { label: "دعوت دوستان", description: "دعوت دوستان و پاداش‌ها", icon: UserPlus, tone: "violet" },
  support: { label: "پشتیبانی", description: "درخواست‌ها و پاسخ‌های پشتیبانی", icon: LifeBuoy, tone: "rose" },
};


function MascotImage() {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div className="relative grid h-full w-full place-items-center">
        <div className="absolute inset-6 rounded-full bg-violet-100/70 blur-sm" />
        <div className="relative grid h-36 w-36 place-items-center rounded-[2.2rem] bg-[linear-gradient(135deg,#7C3AED,#8B5CF6)] text-white shadow-[0_22px_60px_rgba(109,40,217,0.22)]">
          <Rocket className="h-16 w-16" />
        </div>
      </div>
    );
  }

  return (
    <Image
      src={MASCOT_IMAGE_SRC}
      alt="کاراکتر بنر داشبورد رواج"
      fill
      priority
      sizes="(max-width: 768px) 180px, 280px"
      className="object-contain"
      onError={() => setHasError(true)}
    />
  );
}

type MeDashboardClientProps = {
  initialView?: string | null;
  initialSourceNeedSlug?: string | null;
  embedded?: boolean;
};

export default function RavajDashboardTabletHeadersFixedPage({
  initialView,
  initialSourceNeedSlug,
  embedded = false,
}: MeDashboardClientProps) {
  const dashboardSearchParams = useSearchParams();
  const dashboardQuery = dashboardSearchParams.toString();
  const dashboardWorkspaceKey = dashboardSearchParams.get("workspace")?.trim() || "default";
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeView, setActiveView] = useState<DashboardView>(() => resolveDashboardView(initialView));
  const [sourceNeedSlug, setSourceNeedSlug] = useState(() => initialSourceNeedSlug?.trim() ?? "");
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const normalizedDashboardParams = useCallback(() => {
    const url = new URL(window.location.href);
    const normalized = normalizeLegacyNotificationSettingsParams(url.searchParams);
    if (normalized.redirected) {
      const query = normalized.params.toString();
      window.history.replaceState(
        window.history.state,
        "",
        `${url.pathname}${query ? `?${query}` : ""}${url.hash}`,
      );
    }
    return normalized.params;
  }, []);

  // Shared shell navigation can update search params without remounting this
  // client, while browser Back/Forward still needs the explicit history event.
  useEffect(() => {
    const syncFromUrl = () => {
      const params = normalizedDashboardParams();
      const view = params.get("view");
      setActiveView(isDashboardView(view) ? view : "for-me");
      setSourceNeedSlug(params.get("need")?.trim() ?? "");
    };

    window.addEventListener("popstate", syncFromUrl);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
    };
  }, [normalizedDashboardParams]);

  useEffect(() => scheduleEffectTask(() => {
    const params = normalizedDashboardParams();
    const view = params.get("view");
    setActiveView(isDashboardView(view) ? view : "for-me");
    setSourceNeedSlug(params.get("need")?.trim() ?? "");
  }), [dashboardQuery, normalizedDashboardParams]);

  // بَجِ اعلانِ منوهای سایدبار (مثلاً پاسخ‌های خوانده‌نشده روی «گفت‌وگوهای من»).
  // با هر تغییرِ تب دوباره می‌خوانیم تا بعد از خواندنِ اعلان‌ها به‌روز شود.
  const [navBadges, setNavBadges] = useState<Record<string, number>>({});
  useEffect(() => {
    if (embedded) return;
    let active = true;
    const loadBadges = () => {
      fetchDashboardJson<{ badges?: Record<string, number> }>("/api/me/nav-badges")
        .then((data) => { if (active) setNavBadges(data.badges ?? {}); })
        .catch(() => { if (active) setNavBadges({}); });
    };
    const handleNotificationSync = (event: Event) => {
      const detail = (event as CustomEvent<{ notifications?: NotificationBadgeSource[] }>).detail;
      if (active && Array.isArray(detail?.notifications)) {
        setNavBadges(notificationBadgeCounts(detail.notifications));
      }
      loadBadges();
    };
    const cancelInitialLoad = scheduleEffectTask(loadBadges);
    window.addEventListener("ravaj:notifications-changed", loadBadges);
    window.addEventListener("ravaj:notifications-sync", handleNotificationSync as EventListener);
    return () => {
      active = false;
      cancelInitialLoad();
      window.removeEventListener("ravaj:notifications-changed", loadBadges);
      window.removeEventListener("ravaj:notifications-sync", handleNotificationSync as EventListener);
    };
  }, [embedded]);

  // فقط اسکلتِ بارگذاری (پیش از رسیدنِ متریک واقعی) — هیچ عددِ فیکی نشان داده نمی‌شود.
  const todayStats = useMemo(
    () => [
      { label: "گفت‌وگوهای من", value: "…", icon: MessageCircle, tone: "violet" as Tone },
      { label: "اعلان تازه", value: "…", icon: Bell, tone: "sky" as Tone },
      { label: "پرداخت موفق", value: "…", icon: WalletCards, tone: "emerald" as Tone },
      { label: "تعامل‌ها", value: "…", icon: Heart, tone: "orange" as Tone },
    ],
    [],
  );

  const handleViewChange = (view: DashboardView) => {
    setActiveView(view);
    setMobileNavOpen(false);
    // از همان مسیرِ کانونیِ goToDashboardView استفاده می‌کنیم: URL را هماهنگ می‌کند،
    // فلگِ forward را ست می‌کند تا ScrollManager موقعیت را بازنگرداند، و صفحه را به
    // بالا می‌برد. بدونِ این، رفتن از یک صفحهٔ داشبورد به صفحهٔ دیگر از وسطِ صفحه شروع
    // می‌شد (چون فقط search عوض می‌شود و ScrollManager فعال نمی‌شود).
    goToDashboardView(view);
  };

  return (
    <main dir="rtl" className="min-h-screen overflow-x-hidden rounded-[30px] bg-[#fbf9ff] text-slate-950 [&_button:not(:disabled)]:cursor-pointer [font-family:var(--font-vazirmatn),var(--font-iransans),Tahoma,sans-serif]">
      {!embedded ? <DashboardSidebar activeView={activeView} badges={navBadges} onViewChange={handleViewChange} onLogoutClick={() => setLogoutModalOpen(true)} /> : null}
      {!embedded ? (
        <MobileDrawer
          open={mobileNavOpen}
          activeView={activeView}
          badges={navBadges}
          onViewChange={handleViewChange}
          onClose={() => setMobileNavOpen(false)}
          onLogoutClick={() => {
            setMobileNavOpen(false);
            setLogoutModalOpen(true);
          }}
        />
      ) : null}

      <div className={embedded ? "rounded-[30px]" : "rounded-[30px] lg:pr-[304px] xl:pr-[320px]"}>
        {!embedded ? (
          <DashboardTopbar
            activeView={activeView}
            onOpenNav={() => setMobileNavOpen(true)}
            onViewChange={handleViewChange}
            onLogoutClick={() => setLogoutModalOpen(true)}
          />
        ) : null}

        <div className={embedded ? "w-full min-w-0 space-y-4 sm:space-y-5" : "mx-auto w-full max-w-[1560px] min-w-0 space-y-4 px-3 pb-8 pt-4 sm:space-y-5 sm:px-5 sm:pt-5 md:px-6 xl:px-8"}>
          <DashboardTabContent
            activeView={activeView}
            todayStats={todayStats}
            sourceNeedSlug={sourceNeedSlug}
            workspaceKey={dashboardWorkspaceKey}
          />
        </div>
      </div>


      <LogoutConfirmModal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={async () => {
          try {
            await dashboardFetch("/api/auth/logout", { method: "POST", credentials: "include" });
          } finally {
            clearHeaderUserSnapshot();
            window.location.href = "/";
          }
        }}
      />

      <style jsx global>{`

        button:not(:disabled) {
          cursor: pointer;
        }

        button:disabled {
          cursor: not-allowed;
        }

        .dashboard-panel-enter {
          animation: dashboardPanelEnter 0.18s ease-out both;
        }

        @keyframes dashboardPanelEnter {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @media (prefers-reduced-motion: reduce) {
          .dashboard-panel-enter { animation: none; }
        }

        @keyframes silverWave {
          0% {
            background-position: 135% 0;
            filter: brightness(1);
          }
          50% {
            background-position: 45% 0;
            filter: brightness(1.025);
          }
          100% {
            background-position: -45% 0;
            filter: brightness(1);
          }
        }

        @keyframes grayDotPulse {
          0%, 100% {
            box-shadow: 0 0 0 0 rgba(107, 114, 128, 0.24);
          }
          50% {
            box-shadow: 0 0 0 7px rgba(107, 114, 128, 0);
          }
        }

        @keyframes cornerQuiver {
          0%, 100% {
            translate: 0 0;
          }
          35% {
            translate: -1px 1px;
          }
          70% {
            translate: 1px -1px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .group {
            animation: none !important;
          }
        }

        .ravaj-sidebar-scroll,
        .ravaj-scroll {
          scrollbar-gutter: stable;
          scrollbar-width: thin;
          scrollbar-color: rgba(124, 58, 237, 0.22) transparent;
          overscroll-behavior: contain;
        }

        .ravaj-sidebar-scroll::-webkit-scrollbar,
        .ravaj-scroll::-webkit-scrollbar {
          width: 8px;
        }

        .ravaj-sidebar-scroll::-webkit-scrollbar-track,
        .ravaj-scroll::-webkit-scrollbar-track {
          background: transparent;
        }

        .ravaj-sidebar-scroll::-webkit-scrollbar-thumb,
        .ravaj-scroll::-webkit-scrollbar-thumb {
          background: rgba(124, 58, 237, 0.18);
          border-radius: 999px;
          border: 2px solid transparent;
          background-clip: padding-box;
        }

        .ravaj-sidebar-scroll::-webkit-scrollbar-thumb:hover,
        .ravaj-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(124, 58, 237, 0.4);
          background-clip: padding-box;
        }

      `}</style>
    </main>
  );
}

function DashboardTabContent({
  activeView,
  todayStats,
  sourceNeedSlug,
  workspaceKey,
}: {
  activeView: DashboardView;
  todayStats: Array<{ label: string; value: string; icon: LucideIcon; tone: Tone }>;
  sourceNeedSlug: string;
  workspaceKey: string;
}) {
  switch (activeView) {
    case "products":
      return <ProductsDashboardPanel key={workspaceKey} />;
    case "needs":
      return <NeedsDashboardPanel key={workspaceKey} />;
    case "campaigns":
      return <CampaignsDashboardPanel key={workspaceKey} />;
    case "supports":
      return <SupportsDashboardPanel />;
    case "campaign-tracking":
      return <CampaignTrackingDashboardPanel />;
    case "messages":
      return <MessagesDashboardPanel />;
    case "notifications":
      return <NotificationsDashboardPanel />;
    case "notification-settings":
      return <NotificationSettingsDashboardPanel />;
    case "support":
      return <SupportDashboardPanel />;
    case "invite":
      return <InviteFriendsDashboardPanel />;
    case "saved":
      return <SavedDashboardPanel />;
    case "following":
      return <FollowingDashboardPanel />;
    case "followed-people":
      return <FollowedPeopleDashboardPanel />;
    case "reminders":
      return <RemindersDashboardPanel />;
    case "rewards":
      return <RewardsDashboardPanel />;
    case "wallet":
      return <WalletDashboardPanel />;
    case "payments":
      return <PaymentsDashboardPanel />;
    case "badges":
      return <BadgesDashboardPanel />;
    case "account":
      return <AccountDashboardPanel />;
    case "product-submit":
      return <ProductSubmitForm key={workspaceKey} embedded needSlug={sourceNeedSlug || undefined} />;
    case "need-submit":
      return <NeedSubmitForm key={workspaceKey} embedded />;
    case "idea-submit":
      return <IdeaSubmitForm key={workspaceKey} embedded />;
    case "hamrahi-submit":
      return <CampaignSubmitForm key={workspaceKey} embedded needSlug={sourceNeedSlug || undefined} />;
    case "for-me":
    default:
      return <ForMeDashboardPanel key={workspaceKey} todayStats={todayStats} />;
  }
}

function DashboardLoadError({ message, retry }: { message: string; retry: () => Promise<unknown> }) {
  return message ? <div role="alert" className="dashboard-card rounded-2xl border border-rose-100 bg-rose-50 p-5 text-center">
    <p className="text-sm font-black text-rose-700">{message}</p>
    <button type="button" onClick={() => void retry()} className="mt-3 min-h-11 rounded-xl bg-white px-4 text-xs font-black text-rose-700">تلاش دوباره</button>
  </div> : null;
}

type OverviewMetrics = { products: number; needs: number; campaigns: number; paymentsCount: number; paymentsTotal: number; discussions: number; replies: number; interactions: number; unreadNotifications: number };
type OverviewActivity = { kind: string; title: string; detail: string; href: string | null; orderCode?: string | null; createdAt: string };

const EMPTY_OVERVIEW_METRICS: OverviewMetrics = {
  products: 0,
  needs: 0,
  campaigns: 0,
  paymentsCount: 0,
  paymentsTotal: 0,
  discussions: 0,
  replies: 0,
  interactions: 0,
  unreadNotifications: 0,
};

function ForMeDashboardPanel({
  todayStats,
}: {
  todayStats: Array<{ label: string; value: string; icon: LucideIcon; tone: Tone }>;
}) {
  const workspaceId = useSearchParams().get("workspace")?.trim();
  const overview = useDashboardResource<{ metrics?: OverviewMetrics; activity?: OverviewActivity[] }>("/api/me/overview", 30_000, workspaceId);
  const [unreadUpdate, setUnreadUpdate] = useState<{ source: typeof overview.data; unread: number }>();
  useEffect(() => {
    const sync = (event: Event) => {
      const unread = (event as CustomEvent<{ unread?: number }>).detail?.unread;
      if (typeof unread === "number") setUnreadUpdate(current =>
        current?.source === overview.data && current?.unread === unread ? current : { source: overview.data, unread });
    };
    window.addEventListener("ravaj:notifications-sync", sync);
    return () => window.removeEventListener("ravaj:notifications-sync", sync);
  }, [overview.data]);
  const original = overview.data?.metrics;
  const metrics = original && unreadUpdate && unreadUpdate.source === overview.data
    ? { ...original, unreadNotifications: unreadUpdate.unread } : original ?? null;
  const activity = overview.data?.activity ?? [];

  const realStats = metrics
    ? [
        { label: "گفت‌وگوهای من", value: toFa(metrics.discussions), icon: MessageCircle, tone: "violet" as Tone },
        { label: "اعلان نخوانده", value: toFa(metrics.unreadNotifications), icon: Bell, tone: "sky" as Tone },
        { label: "پرداخت موفق", value: toFa(metrics.paymentsCount), icon: WalletCards, tone: "emerald" as Tone },
        { label: "تعامل‌ها", value: toFa(metrics.interactions), icon: Heart, tone: "orange" as Tone },
      ]
    : todayStats;

  return (
    <div className="dashboard-panel-enter space-y-6">
      <DashboardLoadError message={overview.errorMessage} retry={overview.reload} />
      <WelcomeHero stats={realStats} />

      <ForMeCompactActions />

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px] 2xl:grid-cols-[minmax(0,1fr)_460px]">
        <div className="space-y-5">
          <ForMeOverviewCards metrics={metrics} />
          <ForMeActivityFeed activity={activity} />
        </div>
        <ForMeSidePanel />
      </section>
    </div>
  );
}

function ForMeActivityFeed({ activity }: { activity: OverviewActivity[] }) {
  const [showAll, setShowAll] = useState(false);
  const iconFor = (k: string) => (k === "payment" ? WalletCards : k === "discussion" ? MessageCircle : k === "notification" ? Bell : Heart);
  const INITIAL = 4;
  const visible = showAll ? activity : activity.slice(0, INITIAL);
  return (
    <SectionShell title="فعالیت اخیر" subtitle="آخرین فعالیت‌های حسابت را اینجا می‌بینی." icon={Bell}>
      {activity.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">
          هنوز فعالیتی نداری. وقتی گفت‌وگو، حمایت یا پرداختی انجام بدهی، اینجا نمایش داده می‌شود.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-3.5">
            {visible.map((a, i) => {
              const Icon = iconFor(a.kind);
              const row = (
                <div className="group flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-600"><Icon className="h-[18px] w-[18px]" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black text-slate-800 group-hover:text-violet-700">{a.title}</p>
                    {a.detail ? <p className="mt-1.5 line-clamp-1 text-[11px] font-bold text-slate-500">{a.detail}</p> : null}
                    <p className="mt-2 text-[10px] font-bold text-slate-400">{faDate(a.createdAt)}</p>
                  </div>
                </div>
              );
              // پرداخت → دیپ‌لینک داخلِ همان داشبورد به تبِ پرداخت‌ها و هایلایتِ همان ردیف.
              if (a.kind === "payment" && a.orderCode) {
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => goToDashboardView("payments", `payment=${encodeURIComponent(a.orderCode!)}`)}
                    className="block w-full text-right"
                  >
                    {row}
                  </button>
                );
              }
              return a.href ? (
                <Link
                  key={i}
                  href={a.href}
                  onClick={(event) => handleDashboardLinkClick(a.href!, event)}
                  className="block w-full"
                >
                  {row}
                </Link>
              ) : <div key={i} className="block w-full">{row}</div>;
            })}
          </div>
          {activity.length > INITIAL ? (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-violet-50 py-2.5 text-xs font-black text-violet-700 transition hover:bg-violet-100"
            >
              {showAll ? "نمایش کمتر" : `مشاهده همه (${toFa(activity.length)})`}
              <ChevronDown className={cn("h-4 w-4 transition", showAll && "rotate-180")} />
            </button>
          ) : null}
        </>
      )}
    </SectionShell>
  );
}


function decodeShortcuts(data: { shortcuts?: ShortcutView[] }) {
  return Array.isArray(data.shortcuts) && data.shortcuts.length > 0 ? data.shortcuts : DEFAULT_SHORTCUTS;
}

function ForMeCompactActions() {
  // میان‌برهای «دسترسی سریع» را از سرور می‌خوانیم؛ کاربر خودش می‌تواند تا MAX_SHORTCUTS مورد انتخاب کند.
  const resource = useDashboardResourceState("/api/me/shortcuts", null as ShortcutView[] | null, decodeShortcuts, 300_000);
  const views = resource.value ?? (resource.loading ? null : DEFAULT_SHORTCUTS);
  const setViews = resource.setValue;
  const [editing, setEditing] = useState(false);

  return (
    <section className="dashboard-card p-3 sm:p-4">
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-violet-50 text-violet-700"><Zap className="h-4 w-4" /></span>
          <h2 className="text-sm font-black text-slate-800">دسترسی سریع</h2>
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-violet-100 bg-white px-2.5 py-1.5 text-[11px] font-black text-violet-700 transition hover:bg-violet-50"
        >
          <Pencil className="h-3.5 w-3.5" />
          ویرایش میان‌برها
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {views === null
          ? Array.from({ length: MAX_SHORTCUTS }).map((_, i) => (
              <div key={i} className="h-[66px] animate-pulse rounded-[20px] border border-slate-200 bg-slate-100/80" />
            ))
          : views.map((view) => {
              const meta = SHORTCUT_META[view];
              const Icon = meta.icon;
              const tone = toneClasses[meta.tone];

              return (
                <button
                  key={view}
                  type="button"
                  onClick={() => goToDashboardView(view)}
                  className="group flex items-center gap-3 rounded-[20px] border border-slate-200 bg-white px-3 py-3 text-right shadow-[0_8px_22px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_12px_28px_rgba(124,58,237,0.07)]"
                >
                  <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl transition group-hover:scale-105", tone.soft, tone.text)}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-black text-slate-800">{meta.label}</span>
                    <span className="mt-1 block text-[11px] font-bold text-slate-400">{meta.description}</span>
                  </span>
                </button>
              );
            })}
      </div>
      {editing ? (
        <QuickAccessEditor
          initial={views ?? DEFAULT_SHORTCUTS}
          onClose={() => setEditing(false)}
          onSaved={(next) => {
            setViews(next);
            setEditing(false);
          }}
        />
      ) : null}
    </section>
  );
}

function QuickAccessEditor({
  initial,
  onClose,
  onSaved,
}: {
  initial: ShortcutView[];
  onClose: () => void;
  onSaved: (views: ShortcutView[]) => void;
}) {
  const [selected, setSelected] = useState<ShortcutView[]>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Portal به body: چون والدِ این کامپوننت (پنلِ داشبورد) به‌خاطر انیمیشن `transform` دارد،
  // یک `position: fixed` معمولی نسبت به همان والد جا می‌گیرد، نه نسبت به کلِ صفحه.
  const mounted = useHasMounted();
  useEffect(() => {
    // اسکرولِ صفحه را قفل کن تا چرخاندنِ لیستِ داخلِ مودال، صفحهٔ پشت را تکان ندهد.
    // (html با `scrollbar-gutter: stable` است، پس پرشِ عرض رخ نمی‌دهد.)
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, []);

  const toggle = (view: ShortcutView) => {
    setError(null);
    setSelected((prev) => {
      if (prev.includes(view)) return prev.filter((v) => v !== view);
      if (prev.length >= MAX_SHORTCUTS) {
        const message = `حداکثر ${toFa(MAX_SHORTCUTS)} مورد می‌تونی انتخاب کنی.`;
        setError(message);
        showDashboardToast({ type: "warning", title: "تعداد میان‌برها زیاد است", description: message });
        return prev;
      }
      return [...prev, view];
    });
  };

  const save = async () => {
    if (selected.length === 0) {
      const message = "حداقل یک بخش انتخاب کن.";
      setError(message);
      showDashboardToast({ type: "warning", title: "میان‌بر انتخاب نشده", description: message });
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await dashboardFetch("/api/me/shortcuts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shortcuts: selected }),
      });
      const data = await res.json();
      if (!res.ok) {
        const message = data.error ?? "خطا در ذخیره.";
        setError(message);
        showDashboardToast({ type: "error", title: "ذخیره میان‌برها ناموفق بود", description: message });
        setSaving(false);
        return;
      }
      showDashboardToast({ type: "success", title: "میان‌برهای داشبورد ذخیره شدند" });
      onSaved(data.shortcuts as ShortcutView[]);
    } catch {
      const message = "خطا در ارتباط با سرور.";
      setError(message);
      showDashboardToast({ type: "error", title: "ذخیره میان‌برها ناموفق بود", description: message });
      setSaving(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[130] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" onClick={onClose}>
      <div dir="rtl" className="flex max-h-[calc(100dvh-32px)] w-full max-w-2xl flex-col rounded-3xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-center justify-between">
          <h3 className="text-base font-black text-slate-950">شخصی‌سازی دسترسی سریع</h3>
          <button
            type="button"
            onClick={onClose}
            className="group grid h-8 w-8 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4 transition-transform duration-300 group-hover:rotate-90" />
          </button>
        </div>
        <p className="mb-3 text-xs font-bold text-slate-500">
          تا {toFa(MAX_SHORTCUTS)} بخش پرکاربردت را انتخاب کن تا سریع‌تر به آن‌ها برسی. ({toFa(selected.length)}/{toFa(MAX_SHORTCUTS)})
        </p>
        <div className="ravaj-scroll grid min-h-0 flex-1 grid-cols-2 gap-2 overflow-y-auto pl-2 sm:grid-cols-3">
          {SHORTCUT_VIEWS.map((view) => {
            const meta = SHORTCUT_META[view];
            const Icon = meta.icon;
            const isOn = selected.includes(view);
            const order = selected.indexOf(view);
            const tone = toneClasses[meta.tone];

            return (
              <button
                key={view}
                type="button"
                onClick={() => toggle(view)}
                className={cn(
                  "relative flex flex-col items-center gap-2 rounded-2xl border-2 p-3 text-center transition",
                  isOn ? "border-violet-500 bg-violet-50" : "border-slate-100 bg-white hover:border-violet-200",
                )}
              >
                {isOn ? (
                  <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-violet-600 text-[10px] font-black text-white">
                    {toFa(order + 1)}
                  </span>
                ) : null}
                <span className={cn("grid h-9 w-9 place-items-center rounded-xl", tone.soft, tone.text)}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-black leading-tight text-slate-700">{meta.label}</span>
              </button>
            );
          })}
        </div>
        {error ? <p className="mt-3 text-xs font-black text-rose-600">{error}</p> : null}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={save}
            className="flex-1 rounded-2xl bg-violet-600 py-2.5 text-sm font-black text-white transition hover:bg-violet-700 disabled:opacity-60"
          >
            {saving ? "در حال ذخیره…" : "ذخیره"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-black text-slate-600 transition hover:bg-slate-50"
          >
            انصراف
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function ForMeOverviewCards({ metrics }: { metrics: OverviewMetrics | null }) {
  const cards = [
    { title: "محصولات من", value: metrics ? toFa(metrics.products) : "…", detail: "مدیریت محصول‌های ثبت‌شده", icon: Box, tone: "violet" as Tone, href: "/me?view=products" },
    { title: "نیازهای من", value: metrics ? toFa(metrics.needs) : "…", detail: "مدیریت نیازهای ثبت‌شده", icon: Target, tone: "violet" as Tone, href: "/me?view=needs" },
    { title: "همراهی‌های من", value: metrics ? toFa(metrics.campaigns) : "…", detail: "همراهی‌هایی که ساخته‌ای", icon: Lightbulb, tone: "orange" as Tone, href: "/me?view=campaigns" },
    { title: "پرداخت‌های من", value: metrics ? toFa(metrics.paymentsCount) : "…", detail: `${metrics ? toFa(metrics.paymentsTotal) : "۰"} تومان حمایت موفق`, icon: WalletCards, tone: "emerald" as Tone, href: "/me?view=payments" },
  ];

  return (
    <section className="grid grid-cols-2 gap-2.5 sm:gap-4">
      {cards.map((item) => {
        const Icon = item.icon;
        const tone = toneClasses[item.tone];

        return (
          <Link
            key={item.title}
            href={item.href}
            onClick={(event) => handleDashboardLinkClick(item.href, event)}
            className="group flex min-h-[148px] min-w-0 flex-col rounded-[1.4rem] border border-violet-100 bg-white p-3 text-right shadow-[0_14px_38px_rgba(76,29,149,0.045)] transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_18px_46px_rgba(76,29,149,0.07)] sm:min-h-[190px] sm:rounded-[2rem] sm:p-5 lg:p-6"
          >
            <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2 sm:mb-5">
              <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl sm:h-14 sm:w-14 sm:rounded-3xl", tone.soft, tone.text)}>
                <Icon className="h-5 w-5 sm:h-7 sm:w-7" />
              </span>
              <span className={cn("min-w-0 break-words text-xl font-black sm:text-3xl [overflow-wrap:anywhere]", tone.text)}>{item.value}</span>
            </div>
            <p className="break-words text-xs font-black leading-6 text-slate-950 sm:text-lg">{item.title}</p>
            <p className="mt-1 break-words text-[11px] font-bold leading-5 text-slate-500 sm:mt-2 sm:text-sm sm:leading-7 [overflow-wrap:anywhere]">{item.detail}</p>
            <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-xs font-black text-violet-700 sm:gap-2 sm:pt-5 sm:text-sm">
              مشاهده
              <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-1" />
            </span>
          </Link>
        );
      })}
    </section>
  );
}


function ForMeSidePanel() {
  return (
    <aside className="space-y-5">
      <ProfileProgress large />
    </aside>
  );
}


function TabPageHeader({
  eyebrow,
  title,
  subtitle,
  icon: Icon,
  primaryAction,
  primaryActionView,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  primaryAction?: string;
  primaryActionView?: DashboardView;
}) {
  return (
    <section className="dashboard-card dashboard-panel-enter overflow-hidden p-4 sm:p-5 xl:p-6">
      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center">
        <div className="min-w-0 text-right">
          {eyebrow ? (
            <span className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{eyebrow}</span>
            </span>
          ) : null}
          <h1 className="break-words text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
          <p className="mt-2 max-w-3xl break-words text-sm font-bold leading-7 text-slate-500">{subtitle}</p>
        </div>

        {primaryAction ? (
          <button
            type="button"
            onClick={primaryActionView ? () => goToDashboardView(primaryActionView) : undefined}
            className="inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 py-3 text-sm font-black text-white shadow-[0_16px_34px_rgba(109,40,217,0.18)] transition hover:-translate-y-0.5 hover:bg-violet-800 sm:w-fit xl:w-auto xl:shrink-0"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="leading-6">{primaryAction}</span>
          </button>
        ) : null}
      </div>
    </section>
  );
}


function DashboardMetricCards({
  items,
}: {
  items: Array<{ label: string; value: string; detail: string; icon: LucideIcon; tone: Tone }>;
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        const tone = toneClasses[item.tone];

        return (
          <article key={item.label} className="dashboard-card min-w-0 p-3 text-right sm:p-4">
            <div className="mb-4 flex items-center justify-between">
              <span className={cn("grid h-11 w-11 place-items-center rounded-2xl", tone.soft, tone.text)}>
                <Icon className="h-5 w-5" />
              </span>
              <span className={cn("h-2.5 w-2.5 rounded-full", tone.dot)} />
            </div>
            <p className="text-xs font-bold text-slate-500">{item.label}</p>
            <p className={cn("mt-2 break-words text-xl font-black sm:text-2xl [overflow-wrap:anywhere]", tone.text)}>{item.value}</p>
            <p className="mt-1 break-words text-[11px] font-bold leading-5 text-slate-500 sm:text-xs sm:leading-6">{item.detail}</p>
          </article>
        );
      })}
    </div>
  );
}

// دکمهٔ شناورِ روی کارت (ویرایش سریع/حذف) با تول‌تیپ و انیمیشن ورود.
function HoverActionButton({ label, icon: Icon, onClick, danger }: { label: string; icon: LucideIcon; onClick: (e: ReactMouseEvent<HTMLButtonElement>) => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      data-tooltip={label}
      className={cn(
        "grid h-8 w-8 place-items-center rounded-full border border-slate-100 bg-white/95 text-slate-400 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:scale-110",
        danger ? "hover:border-rose-200 hover:text-rose-500" : "hover:border-violet-200 hover:text-violet-600",
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

// لایهٔ شناورِ اکشن‌ها که زیرِ نشانِ وضعیت (بالا-چپ کارت) و با انیمیشن وارد می‌شود.
function CardHoverActions({ onEdit, onDelete, editLabel = "مدیریت" }: { onEdit?: (e: ReactMouseEvent<HTMLButtonElement>) => void; onDelete: (e: ReactMouseEvent<HTMLButtonElement>) => void; editLabel?: string }) {
  return (
    <div className="absolute left-5 top-14 z-20 flex -translate-x-2 translate-y-1 scale-95 gap-2 opacity-0 transition-all duration-300 ease-out focus-within:translate-x-0 focus-within:translate-y-0 focus-within:scale-100 focus-within:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100">
      {onEdit ? <HoverActionButton label={editLabel} icon={Pencil} onClick={onEdit} /> : null}
      <HoverActionButton label="حذف" icon={Trash2} onClick={onDelete} danger />
    </div>
  );
}

function WorkItemCard({ item, onOpen }: { item: WorkItem; onOpen?: () => void }) {
  const Icon = item.icon;
  const tone = toneClasses[item.tone];

  return (
    <article onClick={onOpen} className={cn("group flex h-full min-h-[208px] flex-col rounded-3xl border border-violet-100 bg-white p-4 text-right transition group-hover:-translate-y-1 group-hover:border-violet-200 group-hover:shadow-[0_16px_34px_rgba(76,29,149,0.06)] sm:min-h-[216px]", onOpen && "cursor-pointer")}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl", tone.soft, tone.text)}>
          <Icon className="h-6 w-6 transition group-hover:scale-110" />
        </span>
        <span className={cn("rounded-full px-3 py-1 text-[11px] font-black", tone.soft, tone.text)}>{item.status}</span>
      </div>

      <h3 className="break-words text-sm font-black leading-7 text-slate-950 sm:text-base">{item.title}</h3>

      <p className="mt-2 max-w-3xl break-words text-sm font-bold leading-7 text-slate-500 sm:mt-3 sm:text-base sm:leading-8">{item.subtitle}</p>

      <div className="mt-auto pt-5">
        <p className={cn("mb-4 text-xs font-black leading-6", tone.text)}>{item.meta}</p>
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-100 px-4 py-2.5 text-xs font-black text-violet-700 transition hover:bg-violet-50"
        >
          {onOpen ? "مشاهده و مدیریت" : item.action}
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
}


function WorkItemListRow({ item, onOpen }: { item: WorkItem; onOpen?: () => void }) {
  const Icon = item.icon;
  const tone = toneClasses[item.tone];
  return (
    <article
      onClick={onOpen}
      className={cn(
        "group grid min-w-0 gap-3 rounded-3xl border border-violet-100 bg-white p-4 text-right transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_14px_32px_rgba(76,29,149,0.06)] sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center",
        onOpen && "cursor-pointer",
      )}
    >
      <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl", tone.soft, tone.text)}><Icon className="h-6 w-6" /></span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-black", tone.soft, tone.text)}>{item.status}</span>
          <span className="text-[10px] font-black text-slate-400">{item.meta}</span>
        </div>
        <h3 className="mt-2 line-clamp-1 text-sm font-black text-slate-950 transition group-hover:text-violet-700 sm:text-base">{item.title}</h3>
        <p className="mt-1 line-clamp-1 text-xs font-bold leading-6 text-slate-500">{item.subtitle}</p>
      </div>
      <button type="button" onClick={onOpen} className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-violet-50 px-4 text-[11px] font-black text-violet-700 transition hover:bg-violet-100">
        مشاهده و مدیریت <ArrowLeft className="h-4 w-4" />
      </button>
    </article>
  );
}


type ProductSortMode = "latest" | "needsAction" | "published" | "requests";
type ProductCollectionTab = "all" | "live" | "review" | "action";

const PRODUCT_TAGLINE_MAX_LENGTH = 60;


function dashboardTextFromList(value: string[]): string {
  return value.join("\n");
}

function dashboardNumericText(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/\D/g, "");
}


// صفحهٔ مدیریتِ واقعیِ یک محصول (جایگزینِ EntityDetailPanelِ ساختگی) — آمار، فیلدها،
// چک‌لیستِ کاملی و گفت‌وگوهای واقعیِ همان محصول را نشان می‌دهد.


type DashboardProductsResponse = { message?: string; workspaceId?: string | null; products?: Array<{ slug: string; title: string; tagline?: string; shortDescription?: string; description?: string; category?: string; stage?: string; status: string; needsEditNote?: string; rejectionReason?: string; voteCount?: number; saveCount?: number; reactionCount?: number; discussionCount?: number; supportCount?: number; followerCount?: number; cover?: string; icon?: string; videoUrl?: string; gallery?: ProductGalleryItem[]; badges?: unknown; relatedProducts?: string[]; updates?: unknown; features?: unknown; suitableFor?: unknown; faq?: unknown; tags?: unknown; contactMethods?: unknown; email?: string; telegram?: string; socialNetwork?: string; socialUrl?: string; phone?: string; allowVotes?: boolean; allowDiscussions?: boolean; allowSupport?: boolean; website?: string; demoUrl?: string; purchaseUrl?: string; platform?: string; language?: string; accessModel?: string; launchAt?: string; launchDecision?: string; scheduledApprovalAt?: string; scheduledAt?: string; price?: string; priceNote?: string; problem?: string; solution?: string; competitiveAdvantage?: string; businessModel?: string; targetMarkets?: string; relatedLinks?: string; notes?: string; createdAt?: string }> };

const EMPTY_PRODUCTS: ProductDashboardItem[] = [];

function decodeDashboardProducts(d: DashboardProductsResponse): ProductDashboardItem[] {
    const STATUS_FA: Record<string, { label: string; tone: Tone; action: string }> = {
      published: { label: "منتشر شده", tone: "emerald", action: "مشاهده محصول" },
      approved: { label: "تأییدشده", tone: "emerald", action: "مشاهده محصول" },
      pending_review: { label: "در انتظار تأیید", tone: "violet", action: "مشاهده وضعیت" },
      needs_edit: { label: "نیازمند اصلاح", tone: "orange", action: "تکمیل اطلاعات" },
      draft: { label: "پیش‌نویس", tone: "sky", action: "ادامه ویرایش" },
      paused: { label: "متوقف", tone: "orange", action: "مشاهده وضعیت" },
      rejected: { label: "ردشده", tone: "rose", action: "مشاهده دلیل" },
      removed: { label: "حذف‌شده", tone: "rose", action: "مشاهده" },
    };
        return (d.products ?? []).map((p, i) => {
          const scheduled = p.status === "pending_review" && p.launchDecision === "scheduled" && Boolean(p.scheduledApprovalAt);
          const s = scheduled
            ? { label: "تأییدشده؛ در انتظار تاریخ لانچ", tone: "violet" as Tone, action: "مشاهده زمان لانچ" }
            : STATUS_FA[p.status] ?? { label: p.status, tone: "violet" as Tone, action: "مشاهده" };
          return {
            title: p.title,
            subtitle: p.tagline || p.category || "محصول رواج",
            status: s.label,
            meta: `${(p.voteCount ?? 0).toLocaleString("fa-IR")} رأی · ${(p.saveCount ?? 0).toLocaleString("fa-IR")} ذخیره · ${(p.discussionCount ?? 0).toLocaleString("fa-IR")} گفت‌وگو`,
            icon: Box,
            tone: s.tone,
            action: s.action,
            updatedAt: i,
            requests: p.discussionCount ?? 0,
            priority: p.status === "needs_edit" ? 9 : p.status === "pending_review" ? 5 : 1,
            slug: p.slug,
            name: p.title,
            tagline: p.tagline ?? "",
            shortDescription: p.shortDescription ?? "",
            category: p.category ?? "",
            stage: p.stage ?? "",
            description: p.description ?? "",
            rawStatus: p.status,
            needsEditNote: p.needsEditNote ?? "",
             rejectionReason: p.rejectionReason ?? "",
            votes: p.voteCount ?? 0,
            saves: p.saveCount ?? 0,
            reactions: p.reactionCount ?? 0,
            discussions: p.discussionCount ?? 0,
            supports: p.supportCount ?? 0,
            followers: p.followerCount ?? 0,
            cover: p.cover ?? "",
            iconImage: p.icon ?? "",
            videoUrl: p.videoUrl ?? "",
            gallery: normalizeProductGallery(p.gallery, p.title),
            badges: normalizeProductBadgesForDashboard(p.badges),
            updates: normalizeProductUpdatesForDashboard(p.updates),
            relatedProducts: p.relatedProducts ?? [],
            website: p.website ?? "",
            demoUrl: p.demoUrl ?? "",
            purchaseUrl: p.purchaseUrl ?? "",
            platform: p.platform ?? "",
            language: p.language ?? "",
            accessModel: p.accessModel ?? "",
            launchAt: p.launchAt ?? "",
            scheduledAt: p.scheduledAt ?? "",
            price: p.price ?? "",
            priceNote: p.priceNote ?? "",
            problem: p.problem ?? "",
            solution: p.solution ?? "",
            competitiveAdvantage: p.competitiveAdvantage ?? "",
            businessModel: p.businessModel ?? "",
            targetMarkets: p.targetMarkets ?? "",
            tags: dashboardStringList(p.tags),
            contactMethods: dashboardStringList(p.contactMethods),
            email: p.email ?? "",
            telegram: p.telegram ?? p.socialUrl ?? "",
            socialNetwork: p.socialNetwork ?? "",
            socialUrl: p.socialUrl ?? p.telegram ?? "",
            phone: p.phone ?? "",
            allowVotes: p.allowVotes ?? true,
            allowDiscussions: p.allowDiscussions ?? true,
            allowSupport: p.allowSupport ?? false,
            features: Array.isArray(p.features) ? p.features.filter((item): item is string => typeof item === "string") : [],
            suitableFor: Array.isArray(p.suitableFor) ? p.suitableFor.filter((item): item is string => typeof item === "string") : [],
            faq: normalizeProductFaqForDashboard(p.faq),
            relatedLinks: p.relatedLinks ?? "",
            notes: p.notes ?? "",
            createdAtISO: p.createdAt ?? "",
          };
        });
}

const ProductManageDetail = dynamic(() => import("./_components/ProductManagementPanel"), { ssr: false });

function ProductsDashboardPanel() {
  const searchParams = useSearchParams();
  const workspaceId = searchParams.get("workspace")?.trim() || "";
  const requestedProductTab = searchParams.get("tab");
  const requestedProductSlug = searchParams.get("product")?.trim() || "";
  const [sortMode, setSortMode] = useState<ProductSortMode>("needsAction");
  const [productQuery, setProductQuery] = useState("");
  const productTab: ProductCollectionTab =
    requestedProductTab === "live" || requestedProductTab === "review" || requestedProductTab === "action"
      ? requestedProductTab : "all";
  const [productView, setProductView] = usePersistentCollectionView("rawag-dashboard-products-view");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<ProductDashboardItem | null>(null);
  const [confirmDel, setConfirmDel] = useState<ProductDashboardItem | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const perPage = 6;

  const resource = useDashboardResourceState("/api/me/products", EMPTY_PRODUCTS, decodeDashboardProducts, 30_000, workspaceId);
  const { value: products, setValue: setProducts, loading: productsLoading, errorMessage: productsError } = resource;
  const selectedProduct = products.find(item => item.slug === requestedProductSlug);
  const productPanelActiveRef = useRef(true);
  useEffect(() => {
    productPanelActiveRef.current = true;
    return () => { productPanelActiveRef.current = false; };
  }, []);

  const sortOptions: Array<{ value: ProductSortMode; label: string; hint: string }> = [
    { value: "needsAction", label: "نیازمند اقدام", hint: "اول نقص‌ها" },
    { value: "latest", label: "جدیدترین", hint: "آخرین تغییر" },
    { value: "requests", label: "بیشترین گفت‌وگو", hint: "بر اساس گفت‌وگوها" },
    { value: "published", label: "منتشرشده‌ها", hint: "فعال‌ها اول" },
  ];

  const filteredProducts = useMemo(() => {
    const normalizedQuery = productQuery.trim().toLocaleLowerCase("fa-IR");
    return products.filter((product) => {
      const live = product.rawStatus === "published" || product.rawStatus === "approved";
      const review = ["pending", "pending_review", "in_review"].includes(product.rawStatus);
      const action = ["needs_edit", "draft", "rejected", "paused"].includes(product.rawStatus);
      if (productTab === "live" && !live) return false;
      if (productTab === "review" && !review) return false;
      if (productTab === "action" && !action) return false;
      if (!normalizedQuery) return true;
      return [product.title, product.subtitle, product.category, product.stage, product.status, product.description]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase("fa-IR").includes(normalizedQuery));
    });
  }, [productQuery, productTab, products]);

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (sortMode === "needsAction") return b.priority - a.priority;
    if (sortMode === "latest") return a.updatedAt - b.updatedAt;
    if (sortMode === "requests") return b.requests - a.requests;
    const score = (item: ProductDashboardItem) => (item.status === "منتشر شده" ? 2 : item.status === "در انتظار تأیید" ? 1 : 0);
    return score(b) - score(a);
  });

  const currentPerPage = productView === "grid" ? perPage : 8;
  const pageCount = Math.max(1, Math.ceil(sortedProducts.length / currentPerPage));
  const safePage = Math.min(page, pageCount);
  const pagedProducts = sortedProducts.slice((safePage - 1) * currentPerPage, safePage * currentPerPage);

  function changeSort(nextSort: ProductSortMode) {
    setSortMode(nextSort);
    setPage(1);
  }

  const patchFields = (p: ProductDashboardItem, vals: Record<string, string>): ProductDashboardItem => ({
    ...p,
    title: vals.name,
    name: vals.name,
    tagline: vals.tagline,
    subtitle: vals.tagline || p.category || "محصول رواج",
    shortDescription: vals.shortDescription,
    description: vals.description,
    category: vals.category,
    platform: vals.platform ?? p.platform,
    language: vals.language ?? p.language,
    accessModel: vals.accessModel ?? p.accessModel,
    website: vals.website ?? p.website,
  });

  const saveEdit = async (vals: Record<string, string>) => {
    if (!editing) return;
    const slug = editing.slug;
    try {
      const result = await fetchDashboardJson<{ ok?: boolean; error?: string; message?: string }>(
        "/api/products/" + encodeURIComponent(slug),
        {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: vals.name, tagline: vals.tagline, shortDescription: vals.shortDescription,
            description: vals.description, category: vals.category, platform: vals.platform,
            language: vals.language, accessModel: vals.accessModel, website: vals.website,
          }),
        },
        { requireOk: true },
      );
      if (result.ok === false) throw new Error(result.message || result.error || "ذخیره محصول تأیید نشد.");
      if (!productPanelActiveRef.current) return;
      setProducts((items) => items.map((item) => item.slug === slug ? patchFields(item, vals) : item));
      setEditing(null);
      showDashboardToast({ type: "success", title: "تغییرات محصول ذخیره شد" });
    } catch (error) {
      if (!productPanelActiveRef.current) return;
      showDashboardToast({ type: "error", title: "ذخیره محصول ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
    }
  };

  const doDelete = async () => {
    if (!confirmDel || removing) return;
    const slug = confirmDel.slug;
    setRemoving(slug);
    try {
      const result = await fetchDashboardJson<{ ok?: boolean; message?: string; error?: string }>(
        "/api/products/" + encodeURIComponent(slug), { method: "DELETE" }, { requireOk: true },
      );
      if (result.ok === false) throw new Error(result.message || result.error || "حذف محصول تأیید نشد.");
      if (!productPanelActiveRef.current) return;
      setProducts((items) => items.filter((item) => item.slug !== slug));
      if (new URLSearchParams(window.location.search).get("product") === slug) {
        updateDashboardQuery({ product: null }, true);
      }
      setConfirmDel(null);
      showDashboardToast({ type: "success", title: "محصول حذف شد" });
    } catch (error) {
      if (!productPanelActiveRef.current) return;
      showDashboardToast({ type: "error", title: "حذف محصول ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
    } finally {
      if (productPanelActiveRef.current) setRemoving(null);
    }
  };

  const productModals = (
    <>
      {editing ? (
        <EditEntityModal
          heading="ویرایش محصول"
          fields={[
            { key: "name", label: "نام محصول" },
            { key: "tagline", label: "توضیح زیر عنوان", maxLength: PRODUCT_TAGLINE_MAX_LENGTH, hint: `${(editing.tagline ?? "").length}/${PRODUCT_TAGLINE_MAX_LENGTH} کاراکتر` },
            { key: "shortDescription", label: "توضیح کوتاه", type: "textarea", maxLength: PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH, hint: "یک توضیح کوتاه که زیر نام و آیکون صفحه محصول نمایش داده می‌شود." },
            { key: "description", label: "معرفی کامل محصول", type: "textarea", maxLength: PRODUCT_DESCRIPTION_MAX_LENGTH },
            { key: "category", label: "دسته‌بندی" },
            { key: "platform", label: "پلتفرم" },
            { key: "language", label: "زبان" },
            { key: "accessModel", label: "مدل دسترسی" },
            { key: "website", label: "لینک رسمی" },
          ]}
          initial={{
            name: editing.name,
            tagline: editing.tagline,
            shortDescription: editing.shortDescription,
            category: editing.category,
            platform: editing.platform,
            language: editing.language,
            accessModel: editing.accessModel,
            website: editing.website,
            description: editing.description,
          }}
          onSave={saveEdit}
          onCancel={() => setEditing(null)}
        />
      ) : null}
      {confirmDel ? <ConfirmDeleteModal message={`محصول «${confirmDel.title}» برای همیشه حذف شود؟`} onConfirm={doDelete} onCancel={() => setConfirmDel(null)} /> : null}
    </>
  );

  if (selectedProduct && resource.data) {
    return (
      <>
        <ProductManageDetail
          key={selectedProduct.slug}
          item={selectedProduct}
          onBack={() => updateDashboardQuery({ product: null })}
          onDelete={() => setConfirmDel(selectedProduct)}
          onMediaSaved={(media) => {
            if (!productPanelActiveRef.current) return;
            const slug = selectedProduct.slug;
            setProducts((ps) => ps.map((p) => (p.slug === slug ? { ...p, ...media } : p)));
          }}
        />
        {productModals}
      </>
    );
  }

  return (
    <div data-product-dashboard className="dashboard-product-layout dashboard-panel-enter mx-auto w-full min-w-0 max-w-[calc(100vw-24px)] space-y-4 sm:max-w-[1280px] sm:space-y-5">
      <TabPageHeader
        eyebrow="مدیریت محصولات"
        title="محصولات من"
        subtitle="همه محصول‌هایی که ثبت کرده‌ای، وضعیت بررسی، رأی‌ها، واکنش‌ها و کارهای لازم برای انتشار اینجا مدیریت می‌شوند."
        icon={Box}
        primaryAction="ثبت محصول جدید"
        primaryActionView="product-submit"
      />

      <DashboardMetricCards
        items={[
          { label: "کل محصولات", value: String(products.length), detail: "محصول ثبت‌شده", icon: Box, tone: "violet" },
          { label: "منتشر شده", value: String(products.filter((item) => item.status === "منتشر شده").length), detail: "قابل مشاهده برای کاربران", icon: CheckCircle2, tone: "emerald" },
          { label: "نیازمند اصلاح", value: String(products.filter((item) => item.status === "نیازمند اصلاح").length), detail: "برای انتشار کاملش کن", icon: ClipboardList, tone: "orange" },
          { label: "گفت‌وگوها", value: String(products.reduce((sum, item) => sum + item.discussions, 0)), detail: "روی محصول‌های تو", icon: MessageCircle, tone: "sky" },
        ]}
      />


      <SectionShell title="لیست محصولات" icon={LayoutGrid}>
        <DashboardCollectionToolbar
          query={productQuery}
          onQueryChange={(nextQuery) => { setProductQuery(nextQuery); setPage(1); }}
          searchPlaceholder="جست‌وجو در عنوان، دسته یا توضیحات محصول…"
          tabs={[
            { value: "all", label: "همه", count: products.length },
            { value: "live", label: "منتشرشده", count: products.filter((product) => product.rawStatus === "published" || product.rawStatus === "approved").length },
            { value: "review", label: "در حال بررسی", count: products.filter((product) => ["pending", "pending_review", "in_review"].includes(product.rawStatus)).length },
            { value: "action", label: "نیازمند اقدام", count: products.filter((product) => ["needs_edit", "draft", "rejected", "paused"].includes(product.rawStatus)).length },
          ]}
          activeTab={productTab}
          onTabChange={(tab) => { updateDashboardQuery({ tab: tab === "all" ? null : tab }); setPage(1); }}
          view={productView}
          onViewChange={(nextView) => { setProductView(nextView); setPage(1); }}
          resultCount={sortedProducts.length}
          resultLabel="محصول"
          extra={(
            <label className="inline-flex h-10 items-center gap-2 rounded-2xl bg-white px-3 text-[11px] font-black text-slate-500 ring-1 ring-violet-100">
              <span>مرتب‌سازی</span>
              <select value={sortMode} onChange={(event) => changeSort(event.target.value as ProductSortMode)} className="bg-transparent font-black text-violet-700 outline-none">
                {sortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
          )}
        />

        {productsLoading ? (
          productView === "grid" ? <CardGridSkeleton count={6} /> : <CardGridSkeleton count={4} compact />
        ) : productsError ? (
          <div className="rounded-[1.4rem] border border-rose-100 bg-rose-50/60 px-4 py-8 text-center">
            <AlertCircle className="mx-auto h-7 w-7 text-rose-500" />
            <p className="mt-3 text-sm font-black text-rose-700">{productsError}</p>
            <button type="button" onClick={() => void resource.reload()} className="mt-3 rounded-2xl bg-white px-4 py-2 text-xs font-black text-rose-700 ring-1 ring-rose-100">تلاش دوباره</button>
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-[1.4rem] border border-dashed border-violet-200 bg-violet-50/40 px-4 py-10 text-center">
            <p className="text-sm font-black text-slate-700">هنوز محصولی ثبت نکرده‌ای.</p>
            <Link href="/me?view=product-submit" onClick={(event) => handleDashboardLinkClick("/me?view=product-submit", event)} className="mt-3 inline-block rounded-2xl bg-[#35108E] px-5 py-2.5 text-sm font-black text-white transition hover:bg-[#18133D]">ثبت محصول جدید</Link>
          </div>
        ) : sortedProducts.length === 0 ? (
          <div className="rounded-[1.4rem] border border-dashed border-violet-200 bg-violet-50/40 px-4 py-10 text-center">
            <Search className="mx-auto h-8 w-8 text-violet-300" />
            <p className="mt-3 text-sm font-black text-slate-700">محصولی مطابق جست‌وجو یا تب انتخاب‌شده پیدا نشد.</p>
            <button type="button" onClick={() => { setProductQuery(""); updateDashboardQuery({ tab: null }); setPage(1); }} className="mt-3 text-xs font-black text-violet-700 hover:underline">پاک کردن فیلترها</button>
          </div>
        ) : (
          <div className={productView === "grid" ? "grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-3" : "min-w-0 max-w-full space-y-3"}>
            {pagedProducts.map((item) => (
              <div key={item.slug || item.title} className={cn("group relative min-w-0 max-w-full transition-all duration-200 ease-out", removing === item.slug && "scale-95 opacity-0")}>
                {productView === "grid" ? <WorkItemCard item={item} onOpen={() => updateDashboardQuery({ product: item.slug })} /> : <WorkItemListRow item={item} onOpen={() => updateDashboardQuery({ product: item.slug })} />}
                <CardHoverActions editLabel="مدیریت محصول" onEdit={item.rawStatus === "rejected" ? undefined : (e) => { e.stopPropagation(); updateDashboardQuery({ product: item.slug }); }} onDelete={(e) => { e.stopPropagation(); setConfirmDel(item); }} />
              </div>
            ))}
          </div>
        )}

        {pageCount > 1 ? (
        <div className="mt-5 flex flex-col items-center justify-between gap-3 rounded-[1.4rem] border border-violet-100 bg-white px-4 py-3 sm:flex-row">
          <p className="text-xs font-black text-slate-500">
            نمایش {(safePage - 1) * currentPerPage + 1} تا {Math.min(safePage * currentPerPage, sortedProducts.length)} از {sortedProducts.length} محصول
          </p>

          <div className="flex max-w-full flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="cursor-pointer rounded-2xl border border-violet-100 bg-white px-3 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              قبلی
            </button>

            {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                onClick={() => setPage(pageNumber)}
                className={cn(
                  "grid h-9 w-9 cursor-pointer place-items-center rounded-2xl text-xs font-black transition",
                  safePage === pageNumber
                    ? "bg-violet-700 text-white shadow-[0_10px_22px_rgba(124,58,237,0.20)]"
                    : "border border-violet-100 bg-white text-violet-700 hover:bg-violet-50",
                )}
              >
                {pageNumber}
              </button>
            ))}

            <button
              type="button"
              disabled={safePage === pageCount}
              onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
              className="cursor-pointer rounded-2xl border border-violet-100 bg-white px-3 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              بعدی
            </button>
          </div>
        </div>
        ) : null}
      </SectionShell>

      {productModals}
    </div>
  );
}
function reviewStatusFa(status: string) {
  const normalized = String(status ?? "").trim();
  return REVIEW_STATUS_LABEL[normalized] ?? (normalized || "نامشخص");
}

type DashboardNeedCurrentSolution = { title: string; description: string; badge?: string };
type DashboardNeedRelatedProduct = { slug: string; title?: string; subtitle?: string };
type DashboardNeedSimilarNeed = { slug: string; title?: string; support?: number };
type DashboardNeedTimelineStep = { title: string; date?: string; status: "done" | "current" | "planned" };

type MyNeed = {
  slug: string;
  title: string;
  subtitle: string;
  summary?: string;
  description?: string;
  category: string;
  status: string;
  wants: number;
  testers: number;
  willingToPay?: number;
  followers?: number;
  collectedAmount?: number;
  cover: string;
  expectedPrice?: string;
  urgency?: string;
  tags?: string[];
  referenceUrl?: string;
  targetAudience?: string;
  currentSolutions?: DashboardNeedCurrentSolution[];
  relatedProducts?: DashboardNeedRelatedProduct[];
  similarNeeds?: DashboardNeedSimilarNeed[];
  timelineSteps?: DashboardNeedTimelineStep[];
  builderUpdateText?: string;
  builderUpdateAt?: string;
  showTimeline?: boolean;
  allowPublic?: boolean;
  problem?: string;
  solution?: string;
  demoUrl?: string;
  createdAt: string;
};

type NeedEditValues = {
  title: string;
  summary: string;
  description: string;
  category: string;
  expectedPrice: string;
  urgency: string;
  tagsText: string;
  referenceUrl: string;
  targetAudience: string;
  currentSolutionsText: string;
  relatedProductsText: string;
  similarNeedsText: string;
  timelineStepsText: string;
  builderUpdateText: string;
  showTimeline: boolean;
  allowPublic: boolean;
  problem: string;
  solution: string;
  demoUrl: string;
};

type DashboardStructuredRow = Record<string, string | boolean | undefined>;
type DashboardStructuredField = {
  key: string;
  label: string;
  placeholder?: string;
  type?: "input" | "textarea" | "select";
  options?: { value: string; label: string }[];
};

function parseDashboardStructuredRows(value: string, fields: DashboardStructuredField[]) {
  return value
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((part) => part.trim());
      const row: DashboardStructuredRow = {};
      fields.forEach((field, index) => {
        const raw = parts[index] ?? "";
        row[field.key] = field.type === "select" ? raw === "true" : raw;
      });
      return row;
    });
}

function stringifyDashboardStructuredRows(rows: DashboardStructuredRow[], fields: DashboardStructuredField[]) {
  return rows
    .map((row) => {
      const parts = fields.map((field) => {
        const value = row[field.key];
        if (typeof value === "boolean") return value ? "true" : "false";
        return String(value ?? "").trim();
      });
      while (parts.length > 0 && !parts[parts.length - 1]) parts.pop();
      return parts.join(" | ");
    })
    .filter(Boolean)
    .join("\n");
}

const NEED_CURRENT_SOLUTION_EDITOR_FIELDS: DashboardStructuredField[] = [{ key: "title", label: "عنوان راه‌حل", placeholder: "مثلاً اکسل دستی" }, { key: "description", label: "توضیح کوتاه", placeholder: "کاربرها الان چطور این نیاز را حل می‌کنند؟", type: "textarea" }, { key: "badge", label: "برچسب", placeholder: "فعلی / دستی / گران" }];
const NEED_SIMILAR_EDITOR_FIELDS: DashboardStructuredField[] = [{ key: "slug", label: "Slug نیاز منتشرشده", placeholder: "need-slug" }];

function DashboardStructuredRowsEditor({
  title,
  hint,
  value,
  onChange,
  fields,
  emptyRow,
  addLabel,
  maxRows,
}: {
  title: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  fields: DashboardStructuredField[];
  emptyRow: DashboardStructuredRow;
  addLabel: string;
  maxRows?: number;
}) {
  const [rows, setRows] = useState<DashboardStructuredRow[]>(() => parseDashboardStructuredRows(value, fields));

  useEffect(() => scheduleEffectTask(() => {
    setRows(parseDashboardStructuredRows(value, fields));
  }), [fields, value]);

  function commit(nextRows: DashboardStructuredRow[]) {
    setRows(nextRows);
    onChange(stringifyDashboardStructuredRows(nextRows, fields));
  }

  function updateRow(index: number, patch: DashboardStructuredRow) {
    commit(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  }

  function removeRow(index: number) {
    commit(rows.filter((_, rowIndex) => rowIndex !== index));
  }

  function moveRow(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    const nextRows = [...rows];
    const [item] = nextRows.splice(index, 1);
    nextRows.splice(target, 0, item);
    commit(nextRows);
  }

  return (
    <div className="rounded-[1.5rem] border border-violet-100/80 bg-gradient-to-b from-white to-violet-50/30 p-3.5 shadow-[0_12px_32px_rgba(76,29,149,0.05)] sm:p-4">
      <div className="mb-4 flex flex-col gap-2 border-b border-violet-100/70 pb-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-black text-slate-900">{title}</p>
          {hint ? <p className="mt-1 text-[11px] font-bold leading-5 text-slate-400">{hint}</p> : null}
        </div>
        <button type="button" onClick={() => setRows((current) => maxRows && current.length >= maxRows ? current : [...current, { ...emptyRow }])} disabled={Boolean(maxRows && rows.length >= maxRows)} className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-600 px-4 text-[11px] font-black text-white shadow-sm shadow-violet-100 transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-40">
          <Plus className="h-3.5 w-3.5" /> {addLabel}
        </button>
      </div>
      {rows.length === 0 ? (
        <button type="button" onClick={() => setRows([{ ...emptyRow }])} className="flex w-full items-center justify-center rounded-2xl border border-dashed border-violet-200 bg-white/80 px-4 py-6 text-center text-xs font-black text-violet-400 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700">
          هنوز موردی ثبت نشده؛ برای اضافه کردن کلیک کن.
        </button>
      ) : (
        <div className="space-y-3">
          {rows.map((row, index) => (
            <div key={index} className="rounded-[1.25rem] border border-violet-100 bg-white p-3.5 shadow-sm shadow-violet-100/50">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-700">مورد {(index + 1).toLocaleString("fa-IR")}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={() => moveRow(index, -1)} disabled={index === 0} className="inline-flex h-8 items-center justify-center rounded-xl border border-violet-100 bg-violet-50/60 px-2.5 text-[10px] font-black text-violet-600 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-40">بالا</button>
                  <button type="button" onClick={() => moveRow(index, 1)} disabled={index === rows.length - 1} className="inline-flex h-8 items-center justify-center rounded-xl border border-violet-100 bg-violet-50/60 px-2.5 text-[10px] font-black text-violet-600 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-40">پایین</button>
                  <button type="button" onClick={() => removeRow(index)} className="inline-flex h-8 items-center justify-center gap-1 rounded-xl border border-rose-100 bg-white px-2.5 text-[10px] font-black text-rose-500 transition hover:bg-rose-50">
                    <Trash2 className="h-3.5 w-3.5" /> حذف
                  </button>
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {fields.map((field) => {
                  const fieldValue = typeof row[field.key] === "boolean" ? (row[field.key] ? "true" : "false") : String(row[field.key] ?? "");
                  if (field.type === "textarea") {
                    return <div key={field.key} className="md:col-span-2"><DashboardEditTextArea label={field.label} value={fieldValue} onChange={(next) => updateRow(index, { [field.key]: next })} placeholder={field.placeholder} rows={2} /></div>;
                  }
                  if (field.type === "select") {
                    return (
                      <label key={field.key} className="block">
                        <span className="mb-1.5 block text-xs font-black text-slate-600">{field.label}</span>
                        <select
                          value={fieldValue || "false"}
                          onChange={(event) => updateRow(index, { [field.key]: event.target.value === "true" })}
                          className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                        >
                          {(field.options ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </select>
                      </label>
                    );
                  }
                  return <DashboardEditInput key={field.key} label={field.label} value={fieldValue} onChange={(next) => updateRow(index, { [field.key]: next })} placeholder={field.placeholder} dir={field.key === "slug" || field.key === "support" ? "ltr" : "rtl"} />;
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type NeedTimelineEditorRow = { title: string; date: string; status: "done" | "current" | "planned" };

function parseNeedTimelineEditorRows(value: string): NeedTimelineEditorRow[] {
  return value
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [title = "", date = "", rawStatus = "planned"] = line.split("|").map((part) => part.trim());
      const normalized = rawStatus.toLowerCase();
      const status: NeedTimelineEditorRow["status"] = ["true", "1", "done", "completed", "انجام شده", "انجام‌شده"].includes(normalized)
        ? "done"
        : ["current", "active", "فعلی", "مرحله فعلی", "در حال انجام"].includes(normalized)
          ? "current"
          : "planned";
      return { title, date, status };
    });
}

function stringifyNeedTimelineEditorRows(rows: NeedTimelineEditorRow[]) {
  return rows.map((row) => `${row.title.trim()} | ${row.date.trim()} | ${row.status}`).join("\n");
}

function NeedTimelineEditor({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [rows, setRows] = useState<NeedTimelineEditorRow[]>(() => parseNeedTimelineEditorRows(value));

  useEffect(() => scheduleEffectTask(() => {
    setRows(parseNeedTimelineEditorRows(value));
  }), [value]);

  function commit(nextRows: NeedTimelineEditorRow[]) {
    setRows(nextRows);
    onChange(stringifyNeedTimelineEditorRows(nextRows));
  }

  function updateRow(index: number, patch: Partial<NeedTimelineEditorRow>) {
    commit(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  }

  function moveRow(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    const nextRows = [...rows];
    const [moving] = nextRows.splice(index, 1);
    nextRows.splice(target, 0, moving);
    commit(nextRows);
  }

  return (
    <div className="rounded-[1.6rem] border border-violet-100 bg-gradient-to-b from-violet-50/60 to-white p-4 shadow-[0_14px_38px_rgba(76,29,149,0.06)] sm:p-5">
      <div className="flex flex-col gap-3 border-b border-violet-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-2xl bg-violet-100 text-violet-700"><Rocket className="h-4 w-4" /></span><p className="text-sm font-black text-slate-900">مسیر یک نیاز تا محصول</p></div>
        <button type="button" onClick={() => commit([...rows, { title: "", date: "", status: "planned" }])} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-[11px] font-black text-white"><Plus className="h-4 w-4" /> افزودن مرحله</button>
      </div>
      {rows.length === 0 ? <button type="button" onClick={() => commit([{ title: "", date: "", status: "current" }])} className="mt-4 flex w-full flex-col items-center justify-center rounded-3xl border border-dashed border-violet-200 bg-white/80 px-4 py-8 text-center"><Plus className="h-5 w-5 text-violet-500" /><span className="mt-3 text-xs font-black text-violet-700">افزودن اولین مرحله</span></button> : <div className="mt-5 space-y-4">{rows.map((row, index) => (
        <div key={index} className="rounded-[1.35rem] border border-violet-100 bg-white p-4 shadow-sm">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
            <label><span className="mb-1.5 block text-[11px] font-black text-slate-600">عنوان مرحله</span><input value={row.title} onChange={(event) => updateRow(index, { title: event.target.value })} className="h-11 w-full rounded-2xl border border-violet-100 px-3 text-sm font-bold outline-none focus:border-violet-300" placeholder="مثلاً ساخت نسخه اولیه" /></label>
            <label><span className="mb-1.5 block text-[11px] font-black text-slate-600">تاریخ شمسی</span><DatePicker value={row.date || undefined} onChange={(date: DateObject | null) => updateRow(index, { date: date ? date.format("YYYY/MM/DD") : "" })} calendar={persian} locale={persian_fa} format="YYYY/MM/DD" calendarPosition="bottom-right" inputClass="h-11 w-full rounded-2xl border border-violet-100 px-3 text-sm font-bold outline-none focus:border-violet-300" /></label>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-violet-50 pt-3">
            <div className="inline-flex flex-wrap rounded-2xl bg-slate-50 p-1">{([{ value: "done", label: "انجام‌شده" }, { value: "current", label: "مرحله فعلی" }, { value: "planned", label: "برنامه‌ریزی‌شده" }] as const).map((option) => <button key={option.value} type="button" onClick={() => updateRow(index, { status: option.value })} className={cn("h-8 rounded-xl px-3 text-[10px] font-black", row.status === option.value ? "bg-violet-600 text-white" : "text-slate-500")}>{option.label}</button>)}</div>
            <div className="flex flex-wrap gap-1.5"><button type="button" disabled={index === 0} onClick={() => moveRow(index, -1)} className="h-8 rounded-xl border border-violet-100 px-2 text-[10px] font-black text-violet-600 disabled:opacity-30">بالاتر</button><button type="button" disabled={index === rows.length - 1} onClick={() => moveRow(index, 1)} className="h-8 rounded-xl border border-violet-100 px-2 text-[10px] font-black text-violet-600 disabled:opacity-30">پایین‌تر</button><button type="button" onClick={() => commit(rows.filter((_, rowIndex) => rowIndex !== index))} className="h-8 rounded-xl bg-rose-50 px-2 text-[10px] font-black text-rose-500">حذف</button></div>
          </div>
        </div>
      ))}</div>}
    </div>
  );
}

function needCurrentSolutionsToText(items: DashboardNeedCurrentSolution[] = []) {
  return items
    .map((item) => [item.title, item.description, item.badge ?? ""].join(" | ").replace(/(?:\s*\|\s*)+$/g, ""))
    .join("\n");
}

function needCurrentSolutionsFromText(value: string): DashboardNeedCurrentSolution[] {
  return value
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [title = "", description = "", badge = ""] = line.split("|").map((part) => part.trim());
      return { title: title || "راه‌حل فعلی", description: description || title, ...(badge ? { badge } : {}) };
    })
    .filter((item) => item.title || item.description)
    .slice(0, 8);
}

function needRelatedProductsToText(items: DashboardNeedRelatedProduct[] = []) {
  return items.map((item) => [item.slug, item.title, item.subtitle].filter(Boolean).join(" | ")).join("\n");
}

function needSimilarNeedsToText(items: DashboardNeedSimilarNeed[] = []) {
  return items.map((item) => [item.slug, item.title, item.support ? String(item.support) : ""].filter(Boolean).join(" | ")).join("\n");
}

function needTimelineToText(items: DashboardNeedTimelineStep[] = []) {
  return items
    .filter((item) => item.title?.trim())
    .map((item) => [item.title, item.date ?? "", item.status ?? "planned"].join(" | "))
    .join("\n");
}

function needRelatedProductsFromText(value: string): DashboardNeedRelatedProduct[] {
  return value
    .split(/\n+/)
    .map((line) => line.split("|")[0]?.trim() ?? "")
    .filter(Boolean)
    .slice(0, 8)
    .map((slug) => ({ slug }));
}

function needSimilarNeedsFromText(value: string): DashboardNeedSimilarNeed[] {
  return value
    .split(/\n+/)
    .map((line) => line.split("|")[0]?.trim() ?? "")
    .filter(Boolean)
    .slice(0, 8)
    .map((slug) => ({ slug }));
}

function needTimelineFromText(value: string): DashboardNeedTimelineStep[] {
  return parseNeedTimelineEditorRows(value)
    .filter((item) => item.title.trim())
    .slice(0, 10)
    .map((item) => ({ title: item.title.trim(), date: item.date.trim() || undefined, status: item.status }));
}

function needEditValuesFromItem(item: MyNeed): NeedEditValues {
  return {
    title: item.title ?? "",
    summary: item.summary ?? item.subtitle ?? "",
    description: item.description ?? item.subtitle ?? "",
    category: item.category ?? "",
    expectedPrice: item.expectedPrice ?? "",
    urgency: item.urgency ?? "",
    tagsText: dashboardTextFromList(item.tags ?? []),
    referenceUrl: item.referenceUrl ?? "",
    targetAudience: item.targetAudience ?? "",
    currentSolutionsText: needCurrentSolutionsToText(item.currentSolutions),
    relatedProductsText: needRelatedProductsToText(item.relatedProducts),
    similarNeedsText: needSimilarNeedsToText(item.similarNeeds),
    timelineStepsText: needTimelineToText(item.timelineSteps),
    builderUpdateText: item.builderUpdateText ?? "",
    showTimeline: item.showTimeline !== false,
    allowPublic: item.allowPublic !== false,
    problem: item.problem ?? "",
    solution: item.solution ?? "",
    demoUrl: item.demoUrl ?? "",
  };
}

function normalizeNeedEditValues(values: NeedEditValues): NeedEditValues {
  return {
    title: values.title.trim(),
    summary: values.summary.trim(),
    description: values.description.trim(),
    category: values.category.trim(),
    expectedPrice: dashboardNumericText(values.expectedPrice),
    urgency: normalizeNeedUrgency(values.urgency),
    tagsText: dashboardTextFromList(normalizeNeedTags(values.tagsText)),
    referenceUrl: values.referenceUrl.trim(),
    targetAudience: values.targetAudience.trim(),
    currentSolutionsText: values.currentSolutionsText.trim(),
    relatedProductsText: values.relatedProductsText.trim(),
    similarNeedsText: values.similarNeedsText.trim(),
    timelineStepsText: values.timelineStepsText.trim(),
    builderUpdateText: values.builderUpdateText.trim(),
    showTimeline: values.showTimeline,
    allowPublic: values.allowPublic,
    problem: values.problem.trim(),
    solution: values.solution.trim(),
    demoUrl: values.demoUrl.trim(),
  };
}

function needEditValuesSignature(values: NeedEditValues) {
  return JSON.stringify(normalizeNeedEditValues(values));
}

type MyNeedsResponse = { needs?: MyNeed[]; degraded?: boolean; workspaceId?: string | null };

const EMPTY_NEEDS: MyNeed[] = [];

function normalizeDashboardNeeds(payload: MyNeedsResponse) {
  return (payload.needs ?? []).map((need) => ({ ...need, cover: need.cover ?? "" }));
}

function NeedsDashboardPanel() {
  const searchParams = useSearchParams();
  const workspaceId = searchParams.get("workspace")?.trim() || "";
  const needsPanelActiveRef = useRef(true);
  const resource = useDashboardResourceState("/api/me/needs", EMPTY_NEEDS, normalizeDashboardNeeds, 30_000, workspaceId);
  const { value: needs, setValue: setNeeds, loading, errorMessage: loadError, reload: loadNeeds } = resource;
  const [editing, setEditing] = useState<MyNeed | null>(null);
  const [confirmDel, setConfirmDel] = useState<MyNeed | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [selectedNeed, setSelectedNeed] = useState<MyNeed | null>(null);
  const [needQuery, setNeedQuery] = useState("");
  const [needStatus, setNeedStatus] = useState<"all" | "live" | "review">("all");
  const [needView, setNeedView] = usePersistentCollectionView("rawag-dashboard-needs-view");

  useEffect(() => {
    needsPanelActiveRef.current = true;
    return () => { needsPanelActiveRef.current = false; };
  }, []);

  const saveEdit = async (vals: Record<string, string>) => {
    if (!editing) return;
    const slug = editing.slug;
    try {
      const result = await fetchDashboardJson<{ ok?: boolean; message?: string; error?: string }>(
        "/api/needs/" + encodeURIComponent(slug),
        { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: vals.title, description: vals.description, category: vals.category }) },
        { requireOk: true },
      );
      if (result.ok === false) throw new Error(result.message || result.error || "ویرایش نیاز تأیید نشد.");
      if (!needsPanelActiveRef.current) return;
      const patch = (item: typeof needs[number]) => ({
        ...item, title: vals.title, description: vals.description,
        subtitle: vals.description.slice(0, 120), category: vals.category,
      });
      setNeeds((items) => items.map((item) => item.slug === slug ? patch(item) : item));
      setSelectedNeed((item) => item?.slug === slug ? patch(item) : item);
      setEditing(null);
      showDashboardToast({ type: "success", title: "تغییرات نیاز ذخیره شد" });
    } catch (error) {
      if (!needsPanelActiveRef.current) return;
      showDashboardToast({ type: "error", title: "ذخیره نیاز ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
    }
  };

  const doDelete = async () => {
    if (!confirmDel || removing) return;
    const slug = confirmDel.slug;
    setRemoving(slug);
    try {
      const result = await fetchDashboardJson<{ ok?: boolean; message?: string; error?: string }>(
        "/api/needs/" + encodeURIComponent(slug), { method: "DELETE" }, { requireOk: true },
      );
      if (result.ok === false) throw new Error(result.message || result.error || "حذف نیاز تأیید نشد.");
      if (!needsPanelActiveRef.current) return;
      setNeeds((items) => items.filter((item) => item.slug !== slug));
      setSelectedNeed((item) => item?.slug === slug ? null : item);
      setConfirmDel(null);
      showDashboardToast({ type: "success", title: "نیاز حذف شد" });
    } catch (error) {
      if (!needsPanelActiveRef.current) return;
      showDashboardToast({ type: "error", title: "حذف نیاز ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
    } finally {
      if (needsPanelActiveRef.current) setRemoving(null);
    }
  };

  const wants = needs.reduce((s, n) => s + n.wants, 0);
  const testers = needs.reduce((s, n) => s + n.testers, 0);
  const filteredNeeds = useMemo(() => {
    const query = needQuery.trim().toLocaleLowerCase("fa-IR");
    return needs.filter((need) => {
      const live = need.status === "published" || need.status === "approved";
      if (needStatus === "live" && !live) return false;
      if (needStatus === "review" && live) return false;
      if (!query) return true;
      return [need.title, need.summary, need.subtitle, need.description, need.category, ...(need.tags ?? [])]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase("fa-IR").includes(query));
    });
  }, [needQuery, needStatus, needs]);
  const needPerPage = needView === "grid" ? 9 : 8;
  const { page, setPage, pageCount, pageItems, total } = usePaginated(filteredNeeds, needPerPage);

  return (
    <div className="dashboard-panel-enter space-y-5">
      {selectedNeed ? (
        <NeedManageDetail
          item={selectedNeed}
          onBack={() => setSelectedNeed(null)}
          onEdit={() => setEditing(selectedNeed)}
          onDelete={() => setConfirmDel(selectedNeed)}
          onCoverSaved={(cover) => {
            const slug = selectedNeed.slug;
            setNeeds((ns) => ns.map((n) => (n.slug === slug ? { ...n, cover } : n)));
            setSelectedNeed((n) => (n ? { ...n, cover } : n));
          }}
          onNeedSaved={(changes) => {
            const slug = selectedNeed.slug;
            setNeeds((ns) => ns.map((n) => (n.slug === slug ? { ...n, ...changes } : n)));
            setSelectedNeed((n) => (n ? { ...n, ...changes } : n));
          }}
        />
      ) : (
        <>
      <TabPageHeader
        eyebrow="بانک نیازهای من"
        title="نیازهای من"
        subtitle="نیازهایی که خودت در رواج ثبت کرده‌ای، میزان حمایت و آمادگی تست آن‌ها در این بخش دیده می‌شود. می‌توانی هرکدام را ویرایش یا حذف کنی."
        icon={ClipboardList}
        primaryAction="ثبت نیاز جدید"
        primaryActionView="need-submit"
      />
      <DashboardMetricCards
        items={[
          { label: "نیازهای ثبت‌شده", value: toFa(needs.length), detail: "نیازهای تو", icon: ClipboardList, tone: "violet" },
          { label: "حمایت کاربران", value: toFa(wants), detail: "روی نیازهای تو", icon: Heart, tone: "rose" },
          { label: "حاضر به تست", value: toFa(testers), detail: "کاربر علاقه‌مند", icon: CheckCircle2, tone: "emerald" },
        ]}
      />

      <SectionShell title="نیازهای من" subtitle="نیازهایی که ثبت کرده‌ای. روی کارت کلیک کن برای مدیریت کامل، ویرایش یا حذف." icon={Target}>
        <DashboardCollectionToolbar
          query={needQuery}
          onQueryChange={(nextQuery) => { setNeedQuery(nextQuery); setPage(1); }}
          searchPlaceholder="جست‌وجو در عنوان، دسته، توضیحات یا تگ نیاز…"
          tabs={[
            { value: "all", label: "همه", count: needs.length },
            { value: "live", label: "منتشرشده", count: needs.filter((need) => need.status === "published" || need.status === "approved").length },
            { value: "review", label: "در حال بررسی", count: needs.filter((need) => need.status !== "published" && need.status !== "approved").length },
          ]}
          activeTab={needStatus}
          onTabChange={(tab) => { setNeedStatus(tab as "all" | "live" | "review"); setPage(1); }}
          view={needView}
          onViewChange={(nextView) => { setNeedView(nextView); setPage(1); }}
          resultCount={filteredNeeds.length}
          resultLabel="نیاز"
          extra={<span className="inline-flex h-10 items-center rounded-2xl bg-white px-3 text-[11px] font-black text-slate-500 ring-1 ring-violet-100">{toFa(wants)} حمایت کل</span>}
        />

        {loading ? (
          needView === "grid" ? <CardGridSkeleton /> : <CardGridSkeleton compact count={4} />
        ) : loadError ? (
          <div className="rounded-3xl border border-rose-100 bg-rose-50/60 p-8 text-center">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-white text-rose-500 shadow-sm">
              <ClipboardList className="h-6 w-6" />
            </div>
            <p className="font-black text-slate-800">نیازهای حساب بارگذاری نشد</p>
            <p className="mx-auto mt-2 max-w-xl text-sm font-bold leading-7 text-slate-500">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadNeeds()}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-2xl bg-violet-600 px-5 text-xs font-black text-white transition hover:bg-violet-700"
            >
              تلاش دوباره
            </button>
          </div>
        ) : needs.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/70 p-10 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm">
              <ClipboardList className="h-7 w-7 text-slate-400" />
            </div>
            <p className="font-black text-slate-700">هنوز نیازی ثبت نکرده‌ای</p>
            <p className="mt-1 text-sm text-slate-500">از دکمه «ثبت نیاز جدید» در بالا شروع کن</p>
          </div>
        ) : filteredNeeds.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-violet-200 bg-violet-50/40 p-10 text-center">
            <Search className="mx-auto h-8 w-8 text-violet-300" />
            <p className="mt-3 font-black text-slate-700">نیازی با این جست‌وجو پیدا نشد</p>
            <button type="button" onClick={() => { setNeedQuery(""); setNeedStatus("all"); }} className="mt-3 text-xs font-black text-violet-700 hover:underline">پاک کردن فیلترها</button>
          </div>
        ) : (
          <>
            {needView === "grid" ? (
            <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {pageItems.map((n) => {
                const displayTags = (n.tags ?? []).slice(0, 2);
                
                return (
                  <article 
                    key={n.slug} 
                    className={cn(
                      "group flex h-full flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white text-right shadow-sm transition-all duration-200 hover:-translate-y-px hover:border-violet-200 hover:shadow-xl hover:shadow-violet-100/50",
                      removing === n.slug && "scale-95 opacity-40"
                    )}
                  >
                    <button 
                      type="button" 
                      onClick={() => setSelectedNeed(n)} 
                      className="flex flex-1 flex-col text-right focus:outline-none"
                    >
                      {/* تصویر / هدر کارت */}
                      <div className="relative h-32 overflow-hidden bg-gradient-to-br from-violet-50 via-violet-50 to-white">
                        {n.cover ? (
                          <RuntimeImage 
                            src={n.cover} 
                            alt={n.title} 
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" 
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center bg-[radial-gradient(#e0e7ff_0.8px,transparent_1px)] bg-[length:4px_4px] text-violet-200">
                            <ClipboardList className="h-9 w-9" />
                          </div>
                        )}
                        
                        {/* بج وضعیت */}
                        <div className="absolute right-3 top-3">
                          <span className="rounded-full bg-white/95 px-3 py-1 text-[10px] font-black text-violet-700 shadow ring-1 ring-violet-100">
                            {reviewStatusFa(n.status)}
                          </span>
                        </div>

                        {/* دسته‌بندی */}
                        {n.category && (
                          <div className="absolute left-3 top-3">
                            <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-100">
                              {n.category}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* محتوا */}
                      <div className="flex flex-1 flex-col p-5">
                        <h3 className="line-clamp-2 text-[15px] font-black leading-6 text-slate-900 transition group-hover:text-violet-700">
                          {n.title}
                        </h3>
                        
                        <p className="mt-2 line-clamp-3 text-xs font-medium leading-5 text-slate-500 flex-1">
                          {n.summary || n.subtitle || n.description}
                        </p>

                        {/* تگ‌ها (حرفه‌ای) */}
                        {displayTags.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {displayTags.map((tag: string) => (
                              <span 
                                key={tag}
                                className={`inline-block rounded-full px-2.5 py-px text-[10px] font-black ring-1 ${
                                  tag.includes("فوری") || tag.includes("نیاز فوری") 
                                    ? "bg-orange-100 text-orange-700 ring-orange-200" 
                                    : tag.includes("جدید") || tag.includes("آماده") 
                                      ? "bg-emerald-100 text-emerald-700 ring-emerald-200" 
                                      : "bg-violet-100 text-violet-700 ring-violet-200"
                                }`}
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* آمار */}
                        <div className="mt-auto pt-4 grid grid-cols-2 gap-2 text-center">
                          <div className="rounded-2xl bg-violet-50 py-2 text-xs font-black text-violet-700 ring-1 ring-violet-100">
                            {toFa(n.wants)} حمایت
                          </div>
                          <div className="rounded-2xl bg-emerald-50 py-2 text-xs font-black text-emerald-700 ring-1 ring-emerald-100">
                            {toFa(n.testers)} تستر آماده
                          </div>
                        </div>
                      </div>
                    </button>

                    {/* اکشن‌ها */}
                    <div className="grid grid-cols-2 gap-px border-t border-slate-100 bg-slate-50 p-2">
                      <button 
                        type="button" 
                        onClick={() => setSelectedNeed(n)}
                        className="flex h-10 items-center justify-center gap-2 rounded-2xl text-xs font-black text-violet-700 transition hover:bg-violet-100 active:bg-violet-200"
                      >
                        <Pencil className="h-3.5 w-3.5" /> مدیریت
                      </button>
                      <button 
                        type="button" 
                        onClick={() => setConfirmDel(n)}
                        className="flex h-10 items-center justify-center gap-2 rounded-2xl text-xs font-black text-rose-600 transition hover:bg-rose-100 active:bg-rose-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> حذف
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            ) : (
              <div className="space-y-3">
                {pageItems.map((need) => (
                  <article key={need.slug} className={cn("group overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm transition hover:border-violet-200 hover:shadow-lg", removing === need.slug && "scale-[.98] opacity-40")}>
                    <div className="grid min-w-0 gap-0 xl:grid-cols-[130px_minmax(0,1fr)_150px]">
                      <button type="button" onClick={() => setSelectedNeed(need)} className="relative block h-32 overflow-hidden bg-violet-50 xl:h-full xl:min-h-[132px]">
                        {need.cover ? <RuntimeImage src={need.cover} alt={need.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /> : <span className="grid h-full w-full place-items-center text-violet-300"><ClipboardList className="h-8 w-8" /></span>}
                      </button>
                      <button type="button" onClick={() => setSelectedNeed(need)} className="min-w-0 p-4 text-right">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-700">{reviewStatusFa(need.status)}</span>
                          {need.category ? <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-black text-slate-500">{need.category}</span> : null}
                        </div>
                        <h3 className="mt-2 line-clamp-1 text-sm font-black text-slate-950 transition group-hover:text-violet-700 sm:text-base">{need.title}</h3>
                        <p className="mt-1 line-clamp-2 text-xs font-bold leading-6 text-slate-500">{need.summary || need.subtitle || need.description}</p>
                        <div className="mt-3 flex flex-wrap gap-2 text-[10px] font-black">
                          <span className="rounded-full bg-violet-50 px-2.5 py-1 text-violet-700">{toFa(need.wants)} حمایت</span>
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">{toFa(need.testers)} تستر آماده</span>
                        </div>
                      </button>
                      <div className="flex flex-row gap-2 border-t border-slate-100 bg-slate-50/70 p-3 xl:flex-col xl:justify-center xl:border-r xl:border-t-0">
                        <button type="button" onClick={() => setSelectedNeed(need)} className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-3 text-[11px] font-black text-white transition hover:bg-violet-800"><Pencil className="h-3.5 w-3.5" /> مدیریت</button>
                        <button type="button" onClick={() => setConfirmDel(need)} className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-2xl text-[11px] font-black text-rose-600 transition hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /> حذف</button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="mt-5">
              <Paginator page={page} pageCount={pageCount} onChange={setPage} total={total} perPage={needPerPage} />
            </div>
          </>
        )}
      </SectionShell>
        </>
      )}

      {editing ? (
        <EditEntityModal
          heading="ویرایش نیاز"
          fields={[
            { key: "title", label: "عنوان نیاز" },
            { key: "category", label: "دسته‌بندی" },
            { key: "description", label: "توضیح نیاز", type: "textarea" },
          ]}
          initial={{ title: editing.title, category: editing.category, description: editing.description ?? editing.subtitle }}
          onSave={saveEdit}
          onCancel={() => setEditing(null)}
        />
      ) : null}
      {confirmDel ? <ConfirmDeleteModal message={`نیاز «${confirmDel.title}» برای همیشه حذف شود؟`} onConfirm={doDelete} onCancel={() => setConfirmDel(null)} /> : null}
    </div>
  );
}

// کارتِ آماریِ کوچک برای صفحاتِ مدیریت.
function ManageStat({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: string; tone: Tone }) {
  const t = toneClasses[tone];
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-center">
      <span className={cn("mx-auto mb-1.5 grid h-8 w-8 place-items-center rounded-xl", t.soft, t.text)}><Icon className="h-4 w-4" /></span>
      <p className="min-w-0 break-words text-[15px] font-black text-slate-900 [overflow-wrap:anywhere]">{value}</p>
      <p className="mt-0.5 text-[10px] font-bold text-slate-400">{label}</p>
    </div>
  );
}

// مدیریتِ گفت‌وگوهای یک موجودیت (نیاز/همراهی) از داشبورد: فهرست + پاسخ + حذف.
function EntityDiscussionManager({ basePath, entityLabel }: { basePath: string; entityLabel: string }) {
  const { user } = useCurrentUser();
  const [discussions, setDiscussions] = useState<ManageDiscussion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);
  const [replyOpen, setReplyOpen] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchDashboardJson<{ discussions?: ManageDiscussion[] }>(`${basePath}/discussions`, {}, { dedupe: false, requireOk: true })
      .then((data) => {
        if (active) { setDiscussions(Array.isArray(data.discussions) ? data.discussions : []); setLoadError(""); }
      })
      .catch((error) => {
        if (active) setLoadError(error instanceof Error ? error.message : "دریافت گفت‌وگوها انجام نشد.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [basePath, reloadVersion]);

  async function sendReply(id: string) {
    const text = replyText.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await fetchDashboardJson(`${basePath}/discussions/${id}/replies`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, user: user?.name ?? "سازنده", role: "سازنده" }),
      }, { requireOk: true });
      setDiscussions((rows) => rows.map((row) => row.id === id
        ? { ...row, replies: [...row.replies, { user: user?.name ?? "سازنده", role: "سازنده", text, time: "همین الان" }] }
        : row));
      setReplyText("");
      setReplyOpen(null);
      showDashboardToast({ type: "success", title: "پاسخ ارسال شد" });
    } catch (error) {
      showDashboardToast({ type: "error", title: "ارسال پاسخ ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
    } finally { setSending(false); }
  }

  async function del(id: string) {
    if (deleting) return;
    setDeleting(id);
    try {
      await fetchDashboardJson(`${basePath}/discussions/${id}`, { method: "DELETE" }, { requireOk: true });
      setDiscussions((rows) => rows.filter((row) => row.id !== id));
      setConfirmDel(null);
      showDashboardToast({ type: "success", title: "گفت‌وگو حذف شد" });
    } catch (error) {
      showDashboardToast({ type: "error", title: "حذف گفت‌وگو ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
    } finally { setDeleting(null); }
  }

  return (
    <SectionShell title="گفت‌وگوها و پرسش‌ها" subtitle={`پرسش‌های کاربران دربارهٔ این ${entityLabel}؛ می‌توانی پاسخ بدهی یا حذفشان کنی.`} action="" icon={MessageCircle}>
      {loading ? (
        <p className="py-6 text-center text-sm font-bold text-slate-400">در حال بارگذاری گفت‌وگوها…</p>
      ) : loadError ? (
        <div role="alert" className="rounded-2xl border border-rose-100 bg-rose-50 p-5 text-center"><p className="text-xs font-black text-rose-700">{loadError}</p><button type="button" onClick={() => { setLoading(true); setLoadError(""); setReloadVersion((v) => v + 1); }} className="mt-3 min-h-11 rounded-xl bg-white px-4 text-xs font-black text-rose-700">تلاش دوباره</button></div>
      ) : discussions.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">هنوز پرسشی دربارهٔ این {entityLabel} ثبت نشده است.</p>
      ) : (
        <div className="space-y-3">
          {discussions.map((d) => (
            <div key={d.id} className="rounded-2xl border border-slate-100 bg-white p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[12px] font-black text-slate-900">{d.user}<span className="mr-1.5 text-[10px] font-bold text-slate-400">· {d.role} · {d.time}</span></p>
                  <p className="mt-1 whitespace-pre-wrap text-[12px] font-semibold leading-6 text-slate-600">{d.question}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button type="button" onClick={() => { setReplyOpen(replyOpen === d.id ? null : d.id); setReplyText(""); }} className="grid h-8 w-8 place-items-center rounded-xl border border-violet-100 bg-violet-50 text-violet-700 transition hover:bg-violet-100" aria-label="پاسخ"><Send className="h-3.5 w-3.5" /></button>
                  {confirmDel === d.id ? (
                    <button type="button" onClick={() => del(d.id)} disabled={deleting === d.id} className="inline-flex h-8 items-center gap-1 rounded-xl bg-rose-500 px-2.5 text-[11px] font-black text-white">{deleting === d.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "حذف؟"}</button>
                  ) : (
                    <button type="button" onClick={() => setConfirmDel(d.id)} className="grid h-8 w-8 place-items-center rounded-xl border border-rose-100 bg-rose-50 text-rose-500 transition hover:bg-rose-100" aria-label="حذف"><Trash2 className="h-3.5 w-3.5" /></button>
                  )}
                </div>
              </div>
              {d.replies.length > 0 ? (
                <div className="mt-2 space-y-1.5 border-r-2 border-violet-100 pr-3">
                  {d.replies.map((r, i) => (
                    <p key={i} className="text-[11px] font-semibold leading-6 text-slate-500"><span className="font-black text-violet-700">{r.user}:</span> {r.text}</p>
                  ))}
                </div>
              ) : null}
              {replyOpen === d.id ? (
                <div className="mt-2.5 flex items-end gap-2">
                  <textarea value={replyText} onChange={(e) => setReplyText(e.target.value)} rows={2} placeholder="پاسخت را بنویس…" className="min-h-[44px] flex-1 resize-none rounded-xl border border-violet-100 bg-white px-3 py-2 text-[12px] font-bold leading-6 text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
                  <button type="button" onClick={() => sendReply(d.id)} disabled={sending || !replyText.trim()} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-violet-700 px-3.5 text-[12px] font-black text-white transition hover:bg-violet-800 disabled:opacity-50"><Send className="h-3.5 w-3.5" /> ارسال</button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </SectionShell>
  );
}

function NeedManageSection({
  title,
  icon: Icon,
  children,
  className,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-[1.7rem] border border-slate-200/80 bg-white p-4 shadow-[0_18px_60px_rgba(15,23,42,0.05)] transition-colors hover:border-violet-200 sm:p-5", className)}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h3 className="text-base font-black text-slate-950 sm:text-lg">{title}</h3>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-600 ring-1 ring-violet-100">
          <Icon className="h-5 w-5" />
        </span>
      </div>
      {children}
    </section>
  );
}

function NeedToggleField({ title, checked, onChange }: { title: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 transition hover:border-violet-200 hover:bg-violet-50/50">
      <span className="text-sm font-black text-slate-700">{title}</span>
      <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition", checked ? "bg-violet-600" : "bg-slate-300")}>
        <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="sr-only" />
        <span className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition", checked ? "right-6" : "right-1")} />
      </span>
    </label>
  );
}

function NeedTagsEditor({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [input, setInput] = useState("");
  const tags = normalizeNeedTags(value);
  const suggestions = NEED_TAG_SUGGESTIONS.filter((tag) => !tags.includes(tag)).slice(0, 4);

  function commit(nextTags: string[]) {
    onChange(dashboardTextFromList(normalizeNeedTags(nextTags)));
  }

  function addTag(raw = input) {
    const incoming = normalizeNeedTags(raw);
    if (!incoming.length) return;
    commit([...tags, ...incoming]);
    setInput("");
  }

  function removeTag(tag: string) {
    commit(tags.filter((item) => item !== tag));
  }

  return (
    <div>
      <span className="mb-2 block text-xs font-black text-slate-600">برچسب‌ها</span>
      <div className="rounded-3xl border border-slate-200 bg-white p-3 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-100">
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text");
            if (!/[،,؛;\n\r]/.test(pasted)) return;
            event.preventDefault();
            addTag(pasted);
          }}
          onBlur={() => { if (input.trim()) addTag(); }}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (["Enter", ",", "،", ";", "؛"].includes(event.key)) {
              event.preventDefault();
              addTag();
            }
            if (event.key === "Backspace" && !input && tags.length > 0) removeTag(tags[tags.length - 1]);
          }}
          placeholder="برچسب را بنویس و Enter بزن"
          className="mb-3 w-full border-none bg-transparent text-sm font-bold text-slate-800 outline-none placeholder:text-slate-400"
        />
        <div className="flex min-h-8 flex-wrap gap-2">
          {tags.map((tag) => (
            <button key={tag} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => removeTag(tag)} className="group inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-600 ring-1 ring-slate-200 transition hover:bg-rose-50 hover:text-rose-600 hover:ring-rose-200" title="برای حذف کلیک کن">
              {tag}
              <X className="h-3.5 w-3.5 opacity-45 transition group-hover:rotate-90 group-hover:opacity-100" />
            </button>
          ))}
          {suggestions.map((tag) => (
            <button key={tag} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => addTag(tag)} className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-600 ring-1 ring-violet-100 transition hover:bg-violet-600 hover:text-white">
              + {tag}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[10px] font-bold text-slate-400">حداکثر {NEED_TAG_LIMIT.toLocaleString("fa-IR")} برچسب</p>
    </div>
  );
}


type ManagedNeedConnection = {
  kind: "product" | "campaign";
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

type NeedConnectionsPayload = {
  products?: ManagedNeedConnection[];
  campaigns?: ManagedNeedConnection[];
  connectedProducts?: ManagedNeedConnection[];
  connectedCampaigns?: ManagedNeedConnection[];
};

function NeedConnectionsManager({ needSlug }: { needSlug: string }) {
  const [data, setData] = useState<NeedConnectionsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");

  const loadConnections = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await dashboardFetch(`/api/needs/${encodeURIComponent(needSlug)}/connections`, {
        credentials: "include",
        cache: "no-store",
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.message || "دریافت ارتباط‌های نیاز ناموفق بود.");
      setData(body);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "دریافت ارتباط‌های نیاز ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [needSlug]);

  useEffect(() => scheduleEffectTask(loadConnections), [loadConnections]);

  async function updateConnection(item: ManagedNeedConnection, method: "POST" | "DELETE") {
    const key = `${method}-${item.kind}-${item.slug}`;
    if (busyKey) return;
    setBusyKey(key);
    setError("");
    try {
      const response = await dashboardFetch(`/api/needs/${encodeURIComponent(needSlug)}/connections`, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: item.kind, entitySlug: item.slug }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.message || "انجام عملیات ناموفق بود.");
      showDashboardToast({
        type: "success",
        title: method === "POST" ? "به نیاز اضافه شد" : "از نیاز جدا شد",
        description: body?.message,
      });
      await loadConnections();
    } catch (updateError) {
      const message = updateError instanceof Error ? updateError.message : "انجام عملیات ناموفق بود.";
      setError(message);
      showDashboardToast({ type: "error", title: "عملیات انجام نشد", description: message });
    } finally {
      setBusyKey("");
    }
  }

  const connected = [...(data?.connectedCampaigns ?? []), ...(data?.connectedProducts ?? [])];
  const available = [...(data?.campaigns ?? []), ...(data?.products ?? [])];

  function manageHref(item: ManagedNeedConnection) {
    return item.kind === "product"
      ? `/creator/products/${encodeURIComponent(item.slug)}/edit`
      : `/me?view=campaigns&manage=${encodeURIComponent(item.slug)}`;
  }

  function publicHref(item: ManagedNeedConnection) {
    return item.kind === "product"
      ? `/products/${encodeURIComponent(item.slug)}`
      : `/hamrahi/${encodeURIComponent(item.slug)}`;
  }

  function itemCard(item: ManagedNeedConnection, mode: "connected" | "available") {
    const key = `${mode}-${item.kind}-${item.slug}`;
    const isBusy = busyKey.endsWith(`-${item.kind}-${item.slug}`);
    return (
      <article key={key} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
            {item.kind === "product" ? <Box className="h-4.5 w-4.5" /> : <Rocket className="h-4.5 w-4.5" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-sm font-black text-slate-900">{item.title}</p>
              <span className={cn("rounded-full px-2 py-0.5 text-[9px] font-black", item.isPublic ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>{item.statusLabel}</span>
            </div>
            <p className="mt-1 line-clamp-2 text-[11px] font-bold leading-5 text-slate-500">{item.subtitle}</p>
            {item.ownerName ? <p className="mt-1 text-[10px] font-bold text-slate-400">مالک: {item.ownerName}</p> : null}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {mode === "connected" ? (
            <>
              {item.canEdit !== false ? <Link href={manageHref(item)} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-violet-600 px-3 text-[10px] font-black text-white transition hover:bg-violet-700"><Pencil className="h-3.5 w-3.5" /> مدیریت {item.kind === "product" ? "محصول" : "همراهی"}</Link> : null}
              {item.isPublic ? <Link href={publicHref(item)} target="_blank" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-black text-slate-600 transition hover:bg-slate-50"><ExternalLink className="h-3.5 w-3.5" /> مشاهده</Link> : null}
              {item.canManage !== false ? <button type="button" disabled={Boolean(busyKey)} onClick={() => { if (window.confirm(`«${item.title}» از این نیاز جدا شود؟`)) void updateConnection(item, "DELETE"); }} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-100 bg-rose-50 px-3 text-[10px] font-black text-rose-600 transition hover:bg-rose-100 disabled:opacity-50">{isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />} جدا کردن</button> : null}
            </>
          ) : (
            <button type="button" disabled={Boolean(busyKey)} onClick={() => void updateConnection(item, "POST")} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-violet-600 px-3 text-[10px] font-black text-white transition hover:bg-violet-700 disabled:opacity-50">{isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} افزودن به نیاز</button>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-5">
      <NeedManageSection title="ساخت مورد جدید" icon={Plus}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link href={`/creator/campaigns/new?need=${encodeURIComponent(needSlug)}`} className="group flex min-h-16 items-center gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 p-3.5 transition hover:border-violet-300 hover:bg-violet-100/70">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white text-violet-700 ring-1 ring-violet-100"><Rocket className="h-4.5 w-4.5" /></span>
            <div><p className="text-xs font-black text-slate-900">راه‌اندازی همراهی جدید</p><p className="mt-1 text-[10px] font-bold text-slate-500">برای جمع‌کردن تیم، حمایت و مسیر ساخت</p></div>
          </Link>
          <Link href={`/creator/products/new?need=${encodeURIComponent(needSlug)}`} className="group flex min-h-16 items-center gap-3 rounded-2xl border border-violet-200 bg-white p-3.5 transition hover:border-violet-300 hover:bg-violet-50">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100"><Box className="h-4.5 w-4.5" /></span>
            <div><p className="text-xs font-black text-slate-900">ثبت محصول جدید</p><p className="mt-1 text-[10px] font-bold text-slate-500">محصولی که این نیاز را حل می‌کند</p></div>
          </Link>
        </div>
      </NeedManageSection>

      {error ? <p className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-black leading-6 text-rose-600">{error}</p> : null}

      {loading ? (
        <div className="grid min-h-40 place-items-center rounded-3xl border border-dashed border-violet-200 bg-violet-50/30"><div className="text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-violet-600" /><p className="mt-3 text-xs font-black text-slate-500">در حال دریافت موارد متصل…</p></div></div>
      ) : (
        <>
          <NeedManageSection title="محصول‌ها و همراهی‌های متصل" icon={Link2}>
            {connected.length ? <div className="grid gap-3 lg:grid-cols-2">{connected.map((item) => itemCard(item, "connected"))}</div> : <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-7 text-center text-xs font-bold text-slate-500">هنوز محصول یا همراهی‌ای به این نیاز اضافه نشده است.</p>}
          </NeedManageSection>

          <NeedManageSection title="افزودن از موارد قبلی من" icon={PackageCheck}>
            {available.length ? <div className="grid gap-3 lg:grid-cols-2">{available.map((item) => itemCard(item, "available"))}</div> : <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-7 text-center text-xs font-bold text-slate-500">مورد قابل افزودنی وجود ندارد. می‌توانی از بخش بالا مورد جدیدی بسازی.</p>}
          </NeedManageSection>
        </>
      )}
    </div>
  );
}

// صفحهٔ مدیریتِ یک نیاز در داشبورد: فرم کامل مدیریت نیاز، تصویر، بخش‌های عمومی و گفت‌وگوها.
function NeedManageDetail({
  item,
  onBack,
  onDelete,
  onCoverSaved,
  onNeedSaved,
}: {
  item: MyNeed;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onCoverSaved?: (cover: string) => void;
  onNeedSaved?: (changes: Partial<MyNeed>) => void;
}) {
  const isLive = item.status === "published" || item.status === "approved";
  const createdFa = item.createdAt ? new Date(item.createdAt).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }) : "—";
  const [cover, setCover] = useState(item.cover ?? "");
  const [savingCover, setSavingCover] = useState(false);
  const [coverError, setCoverError] = useState("");
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [uploadRule, setUploadRule] = useState<{ rule: UploadRule; onContinue: () => void } | null>(null);
  const [savedNeedValues, setSavedNeedValues] = useState<NeedEditValues>(() => normalizeNeedEditValues(needEditValuesFromItem(item)));
  const [needValues, setNeedValues] = useState<NeedEditValues>(() => normalizeNeedEditValues(needEditValuesFromItem(item)));
  const [savingNeedChanges, setSavingNeedChanges] = useState(false);
  const [needEditError, setNeedEditError] = useState<string | null>(null);
  const [manageTab, setManageTab] = useState<"info" | "public" | "connections" | "discussions">("info");

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [item.slug]);

  useEffect(() => scheduleEffectTask(() => {
    const next = normalizeNeedEditValues(needEditValuesFromItem(item));
    setSavedNeedValues(next);
    setNeedValues(next);
    setCover(item.cover ?? "");
    setNeedEditError(null);
    setManageTab("info");
  }), [item]);

  const hasNeedChanges = needEditValuesSignature(needValues) !== needEditValuesSignature(savedNeedValues);

  function setNeedField<K extends keyof NeedEditValues>(key: K, value: NeedEditValues[K]) {
    setNeedValues((current) => ({ ...current, [key]: value }));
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

  async function saveNeedInfoChanges() {
    if (savingNeedChanges) return;
    const normalized = normalizeNeedEditValues(needValues);
    if (!normalized.title) {
      setNeedEditError("عنوان نیاز را وارد کن.");
      showDashboardToast({ type: "warning", title: "عنوان نیاز را وارد کن" });
      return;
    }
    if (!normalized.summary) {
      setNeedEditError("متن کوتاه زیر عنوان کارت را وارد کن.");
      showDashboardToast({ type: "warning", title: "متن کوتاه نیاز را وارد کن" });
      return;
    }
    if (!normalized.category) {
      setNeedEditError("دسته‌بندی نیاز را انتخاب کن.");
      showDashboardToast({ type: "warning", title: "دسته‌بندی نیاز را انتخاب کن" });
      return;
    }
    if (!normalized.problem) {
      setNeedEditError("صورت مسئله را وارد کن.");
      showDashboardToast({ type: "warning", title: "صورت مسئله را وارد کن" });
      return;
    }
    if (!normalized.description) {
      setNeedEditError("زمینه و تجربه مسئله را وارد کن.");
      showDashboardToast({ type: "warning", title: "زمینه و تجربه مسئله را وارد کن" });
      return;
    }

    setSavingNeedChanges(true);
    setNeedEditError(null);
    try {
      const res = await dashboardFetch(`/api/needs/${encodeURIComponent(item.slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: normalized.title,
          summary: normalized.summary,
          subtitle: normalized.summary,
          description: normalized.description,
          category: normalized.category,
          expectedPrice: normalized.expectedPrice,
          urgency: normalized.urgency,
          tags: normalizeNeedTags(normalized.tagsText),
          referenceUrl: normalized.referenceUrl,
          targetAudience: normalized.targetAudience,
          audience: normalized.targetAudience,
          currentSolutions: needCurrentSolutionsFromText(normalized.currentSolutionsText),
          relatedProducts: needRelatedProductsFromText(normalized.relatedProductsText),
          similarNeeds: needSimilarNeedsFromText(normalized.similarNeedsText),
          timelineSteps: needTimelineFromText(normalized.timelineStepsText),
          builderUpdateText: normalized.builderUpdateText,
          showTimeline: normalized.showTimeline,
          allowPublic: normalized.allowPublic,
          problem: normalized.problem,
          solution: normalized.solution,
          demoUrl: normalized.demoUrl,
        }),
      });
      const responseBody = await res.json().catch(() => null) as { error?: string; message?: string; pendingReview?: boolean } | null;
      if (!res.ok) throw new Error(responseBody?.error || responseBody?.message || "ذخیره تغییرات نیاز ناموفق بود.");
      const pendingReview = responseBody?.pendingReview === true;
      setSavedNeedValues(normalized);
      setNeedValues(normalized);
      if (!pendingReview) onNeedSaved?.({
        title: normalized.title,
        summary: normalized.summary,
        subtitle: normalized.summary,
        description: normalized.description,
        category: normalized.category,
        expectedPrice: normalized.expectedPrice,
        urgency: normalized.urgency,
        tags: normalizeNeedTags(normalized.tagsText),
        referenceUrl: normalized.referenceUrl,
        targetAudience: normalized.targetAudience,
        currentSolutions: needCurrentSolutionsFromText(normalized.currentSolutionsText),
        relatedProducts: needRelatedProductsFromText(normalized.relatedProductsText),
        similarNeeds: needSimilarNeedsFromText(normalized.similarNeedsText),
        timelineSteps: needTimelineFromText(normalized.timelineStepsText),
        builderUpdateText: normalized.builderUpdateText,
        builderUpdateAt: normalized.builderUpdateText !== savedNeedValues.builderUpdateText
          ? (normalized.builderUpdateText ? new Date().toISOString() : "")
          : item.builderUpdateAt,
        showTimeline: normalized.showTimeline,
        allowPublic: normalized.allowPublic,
        problem: normalized.problem,
        solution: normalized.solution,
        demoUrl: normalized.demoUrl,
      });
      showDashboardToast({ type: pendingReview ? "info" : "success", title: pendingReview ? "تغییرات برای بررسی ادمین ارسال شد" : "تغییرات نیاز ذخیره شد" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "ذخیره تغییرات نیاز ناموفق بود. دوباره تلاش کن.";
      setNeedEditError(message);
      showDashboardToast({ type: "error", title: message });
    } finally {
      setSavingNeedChanges(false);
    }
  }

  async function saveCoverUrl(nextCover: string) {
    setSavingCover(true);
    setCoverError("");
    try {
      const res = await dashboardFetch(`/api/needs/${encodeURIComponent(item.slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverUrl: nextCover }),
      });
      if (!res.ok) { setCoverError("ذخیره کاور نیاز ناموفق بود."); showDashboardToast({ type: "error", title: "ذخیره کاور نیاز ناموفق بود" }); return; }
      setCover(nextCover);
      onCoverSaved?.(nextCover);
      showDashboardToast({ type: "success", title: nextCover ? "کاور نیاز ذخیره شد" : "کاور نیاز حذف شد" });
    } catch {
      setCoverError("خطا در ارتباط با سرور.");
      showDashboardToast({ type: "error", title: "ذخیره کاور نیاز ناموفق بود", description: "خطا در ارتباط با سرور." });
    } finally {
      setSavingCover(false);
    }
  }

  async function uploadCover(file?: File | null) {
    if (!file) return;
    const error = validateUploadFile(file, MEDIA_UPLOAD_RULES.cover);
    if (error) { setCoverError(error); showDashboardToast({ type: "error", title: "فایل انتخابی معتبر نیست", description: error }); return; }
    setSavingCover(true);
    setCoverError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "image");
      const up = await uploadManagedMedia(fd);
      const data = await up.json();
      if (!up.ok) { setCoverError(data.message ?? "آپلود کاور ناموفق بود."); return; }
      await saveCoverUrl(data.url ?? "");
    } catch {
      setCoverError("آپلود کاور ناموفق بود.");
    } finally {
      setSavingCover(false);
    }
  }

  const needChangesPanel = hasNeedChanges ? (
    <section className="rounded-[1.6rem] border border-violet-200 bg-violet-50/70 p-3.5 shadow-[0_16px_42px_rgba(124,58,237,0.10)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between xl:flex-col xl:items-stretch">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-600 text-white">
            <Save className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-black text-violet-950">تغییرات ذخیره‌نشده</p>
            <p className="mt-0.5 text-[10px] font-bold text-violet-600/70">برای اعمال تغییرات، ذخیره را بزن.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={savingNeedChanges}
            onClick={() => { setNeedValues(savedNeedValues); setNeedEditError(null); }}
            className="inline-flex h-10 items-center justify-center rounded-2xl border border-violet-200 bg-white px-3 text-[11px] font-black text-slate-500 transition hover:bg-violet-50 disabled:opacity-60"
          >
            لغو
          </button>
          <button
            type="button"
            disabled={savingNeedChanges}
            onClick={() => { void saveNeedInfoChanges(); }}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-3 text-[11px] font-black text-white transition hover:bg-violet-700 disabled:opacity-60"
          >
            {savingNeedChanges ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {savingNeedChanges ? "در حال ثبت…" : "ثبت تغییرات"}
          </button>
        </div>
      </div>
      {needEditError ? <p className="mt-3 rounded-2xl bg-rose-50 px-3 py-2 text-[10px] font-black leading-5 text-rose-600 ring-1 ring-rose-100">{needEditError}</p> : null}
    </section>
  ) : null;


  return (
    <div className="dashboard-panel-enter space-y-5">
      <UploadRulesDialog rule={uploadRule?.rule ?? null} onClose={() => setUploadRule(null)} onContinue={() => uploadRule?.onContinue()} />

      <section className="dashboard-card overflow-hidden p-0">
        <div className="relative min-h-52 overflow-hidden bg-gradient-to-br from-violet-950 via-violet-800 to-fuchsia-700 sm:min-h-60">
          {cover ? (
            <RuntimeImage src={cover} alt={item.title} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,.2)_0.8px,transparent_1px)] bg-[length:6px_6px]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-violet-950/55 to-slate-950/15" />
          <button type="button" onClick={onBack} className="absolute right-4 top-4 z-30 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/45 px-3.5 py-2 text-[11px] font-black text-white backdrop-blur transition hover:bg-slate-950/65"><ChevronRight className="h-4 w-4" /> فهرست نیازها</button>
          <span className="absolute left-4 top-4 z-20 rounded-full bg-white/90 px-3 py-1.5 text-[10px] font-black text-violet-700 shadow">{reviewStatusFa(item.status)}</span>
          <div className="relative z-10 flex min-h-52 items-end px-4 pb-5 pt-20 sm:min-h-60 sm:px-6 sm:pb-6">
            <div className="max-w-4xl text-white">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-[10px] font-black"><span className="rounded-full bg-white/15 px-2.5 py-1 backdrop-blur">{needValues.category || "بدون دسته‌بندی"}</span><span className="text-violet-100/70">ثبت در {createdFa}</span></div>
              <h2 className="break-words text-xl font-black leading-8 sm:text-3xl">{needValues.title || item.title}</h2>
              <p className="mt-2 line-clamp-2 text-xs font-bold leading-6 text-violet-100/80 sm:text-sm">{needValues.summary || item.subtitle}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 p-3 sm:gap-4 sm:p-5 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto] xl:items-center">
          <ManageStat icon={Heart} label="حمایت کاربران" value={toFa(item.wants)} tone="rose" />
          <ManageStat icon={CheckCircle2} label="حاضر به تست" value={toFa(item.testers)} tone="emerald" />
          <ManageStat icon={CircleDollarSign} label="حامی مالی تأییدشده" value={toFa(item.willingToPay ?? 0)} tone="orange" />
          <ManageStat icon={Users} label="دنبال‌کننده" value={toFa(item.followers ?? 0)} tone="violet" />
          <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2 xl:col-span-1 xl:grid-cols-1">
            {isLive ? <Link href={`/needs/${encodeURIComponent(item.slug)}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 text-[11px] font-black text-white transition hover:bg-violet-700"><Globe2 className="h-4 w-4" /> صفحه عمومی</Link> : <span className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-slate-50 px-4 text-[11px] font-black text-slate-400 ring-1 ring-slate-100"><Clock className="h-4 w-4" /> در انتظار تأیید</span>}
            <button type="button" onClick={onDelete} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-rose-100 bg-white px-4 text-[11px] font-black text-rose-500 transition hover:bg-rose-50"><Trash2 className="h-4 w-4" /> حذف نیاز</button>
          </div>
        </div>
      </section>

      <nav className="dashboard-card grid grid-cols-2 gap-2 p-2 xl:grid-cols-4" aria-label="بخش‌های مدیریت نیاز">
        {([
          { id: "info", label: "اطلاعات اصلی", icon: ClipboardList },
          { id: "public", label: "صفحه عمومی", icon: LayoutGrid },
          { id: "connections", label: "محصول و همراهی", icon: Link2 },
          { id: "discussions", label: "گفت‌وگوها", icon: MessageCircle },
        ] as const).map((tab) => {
          const Icon = tab.icon;
          const active = manageTab === tab.id;
          return <button key={tab.id} type="button" onClick={() => setManageTab(tab.id)} className={cn("flex items-center gap-3 rounded-2xl border p-3 text-right transition", active ? "border-violet-200 bg-violet-50 text-violet-800 shadow-[0_12px_30px_rgba(124,58,237,0.10)]" : "border-transparent bg-white text-slate-500 hover:border-slate-100 hover:bg-slate-50")}><span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", active ? "bg-violet-600 text-white" : "bg-slate-50 text-slate-400")}><Icon className="h-4 w-4" /></span><span className="text-xs font-black sm:text-sm">{tab.label}</span></button>;
        })}
      </nav>

      {manageTab === "info" ? (
        <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-5">
            <NeedManageSection title="اطلاعات نیاز" icon={ClipboardList}>
              <div className="grid gap-4 md:grid-cols-2">
                <DashboardEditInput label="عنوان نیاز" value={needValues.title} onChange={(v) => setNeedField("title", v)} placeholder="عنوانی کوتاه و روشن برای نیاز" maxLength={120} />
                <DashboardEditSelect label="دسته‌بندی" value={needValues.category} onChange={(v) => setNeedField("category", v)} placeholder="دسته نیاز را انتخاب کن" options={[...CONTENT_CATEGORIES]} />
                <div className="md:col-span-2">
                  <DashboardEditTextArea label="توضیح زیر عنوان" value={needValues.summary} onChange={(v) => setNeedField("summary", v)} placeholder="در یک یا دو جمله بگو این نیاز برای چه کسی و چه کاری است." maxLength={140} rows={3} />
                </div>
                <div className="md:col-span-2">
                  <DashboardEditTextArea label="زمینه و تجربه مسئله" value={needValues.description} onChange={(v) => setNeedField("description", v)} placeholder="بگو مسئله کجا و چند وقت یک‌بار رخ می‌دهد، چه کسانی درگیرش هستند و چه اثری دارد." maxLength={3000} rows={6} />
                </div>
              </div>
            </NeedManageSection>

            <NeedManageSection title="ارزیابی نیاز" icon={Target}>
              <div className="grid gap-4 md:grid-cols-2">
                <DashboardEditSelect label="فوریت نیاز" value={needValues.urgency} onChange={(v) => setNeedField("urgency", v)} placeholder="میزان فوریت را انتخاب کن" options={[...NEED_URGENCY_OPTIONS]} />
                <DashboardEditInput label="مبلغ مورد انتظار" value={needValues.expectedPrice} onChange={(v) => setNeedField("expectedPrice", v)} placeholder="مثلاً 300,000 تومان" dir="ltr" money />
                <DashboardEditInput label="مخاطب نیاز" value={needValues.targetAudience} onChange={(v) => setNeedField("targetAudience", v)} placeholder="مثلاً فروشگاه‌های کوچک آنلاین" maxLength={140} />
                <NeedToggleField title="نمایش عمومی نیاز" checked={needValues.allowPublic} onChange={(checked) => setNeedField("allowPublic", checked)} />
                <div className="md:col-span-2">
                  <NeedTagsEditor value={needValues.tagsText} onChange={(value) => setNeedField("tagsText", value)} />
                </div>
              </div>
            </NeedManageSection>

            <NeedManageSection title="مسئله و انتظار از راه‌حل" icon={FileText}>
              <div className="grid gap-4 md:grid-cols-2">
                <DashboardEditTextArea label="صورت مسئله" value={needValues.problem} onChange={(v) => setNeedField("problem", v)} placeholder="مشکل دقیق چیست و چه نتیجه نامطلوبی ایجاد می‌کند؟" rows={5} maxLength={700} />
                <DashboardEditTextArea label="انتظار از یک راه‌حل خوب" value={needValues.solution} onChange={(v) => setNeedField("solution", v)} placeholder="اختیاری؛ بگو یک راه‌حل خوب باید چه نتیجه‌ای بسازد یا چه چیزی را بهتر کند؛ لازم نیست خود راه‌حل را طراحی کنی." rows={5} maxLength={700} />
              </div>
            </NeedManageSection>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-24">
            {needChangesPanel}
            <NeedManageSection title="کاور نیاز" icon={ImageIcon}>
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-violet-50/40">
                {cover ? <RuntimeImage src={cover} alt={item.title} className="aspect-[16/10] w-full object-cover" /> : <div className="grid aspect-[16/10] w-full place-items-center text-violet-300"><ImageIcon className="h-11 w-11" /></div>}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" disabled={savingCover} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.cover, () => coverInputRef.current?.click())} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-3 text-[11px] font-black text-white transition hover:bg-violet-700 disabled:opacity-60"><Upload className={cn("h-4 w-4", savingCover && "animate-pulse")} />{cover ? "تغییر کاور" : "بارگذاری"}</button>
                <input ref={coverInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={savingCover} onChange={(e) => { void uploadCover(e.target.files?.[0]); e.currentTarget.value = ""; }} />
                <button type="button" disabled={savingCover || !cover} onClick={() => { void saveCoverUrl(""); }} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-rose-100 bg-white px-3 text-[11px] font-black text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-35"><Trash2 className="h-4 w-4" /> حذف</button>
              </div>
              {coverError ? <p className="mt-2 text-xs font-black text-rose-500">{coverError}</p> : null}
              <div className="mt-4 grid gap-2 border-t border-slate-100 pt-4">
                <Link href={`/creator/campaigns/new?need=${encodeURIComponent(item.slug)}`} className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-[11px] font-black text-violet-700 transition hover:bg-violet-50"><Rocket className="h-4 w-4" /> راه‌اندازی همراهی جدید</Link>
                <Link href={`/creator/products/new?need=${encodeURIComponent(item.slug)}`} className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-[11px] font-black text-violet-700 transition hover:bg-violet-50"><Box className="h-4 w-4" /> ثبت محصول جدید</Link>
              </div>
            </NeedManageSection>
          </aside>
        </section>
      ) : null}

      {manageTab === "public" ? (
        <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-4">
            <DashboardStructuredRowsEditor title="راه‌حل‌های فعلی کاربران" hint="اختیاری؛ از صفر تا حداکثر ۸ راه‌حل قابل ثبت است." value={needValues.currentSolutionsText} onChange={(v) => setNeedField("currentSolutionsText", v)} emptyRow={{ title: "", description: "", badge: "" }} addLabel="افزودن راه‌حل" maxRows={8} fields={NEED_CURRENT_SOLUTION_EDITOR_FIELDS} />
            <DashboardStructuredRowsEditor title="نیازهای مشابه" value={needValues.similarNeedsText} onChange={(v) => setNeedField("similarNeedsText", v)} emptyRow={{ slug: "" }} addLabel="افزودن نیاز" maxRows={8} fields={NEED_SIMILAR_EDITOR_FIELDS} />
            <NeedToggleField title="نمایش مسیر در صفحه عمومی" checked={needValues.showTimeline} onChange={(checked) => setNeedField("showTimeline", checked)} />
            <NeedTimelineEditor value={needValues.timelineStepsText} onChange={(v) => setNeedField("timelineStepsText", v)} />
            <NeedManageSection title="آخرین آپدیت سازنده" icon={Bell}>
              <DashboardEditTextArea label="متن آپدیت" value={needValues.builderUpdateText} onChange={(v) => setNeedField("builderUpdateText", v)} placeholder="آخرین خبر از اعتبارسنجی یا ساخت راه‌حل را بنویس." rows={4} maxLength={700} />
            </NeedManageSection>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-24">
            {needChangesPanel}
            <section className="overflow-hidden rounded-3xl border border-violet-100 bg-white shadow-[0_18px_55px_rgba(124,58,237,0.08)]">
              <div className="h-36 bg-gradient-to-br from-violet-100 via-fuchsia-50 to-white">{cover ? <RuntimeImage src={cover} alt={needValues.title} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-violet-300"><ClipboardList className="h-10 w-10" /></div>}</div>
              <div className="p-4"><span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-700">{needValues.category || "نیاز"}</span><h3 className="mt-3 text-sm font-black leading-6 text-slate-950">{needValues.title || item.title}</h3><p className="mt-1 line-clamp-3 text-[11px] font-bold leading-6 text-slate-500">{needValues.summary || item.subtitle}</p><div className="mt-3 grid grid-cols-2 gap-2 text-center text-[10px] font-black"><span className="rounded-xl bg-rose-50 py-2 text-rose-600">{toFa(item.wants)} حمایت</span><span className="rounded-xl bg-emerald-50 py-2 text-emerald-600">{toFa(item.testers)} تستر</span></div></div>
            </section>
          </aside>
        </section>
      ) : null}

      {manageTab === "connections" ? <NeedConnectionsManager needSlug={item.slug} /> : null}

      {manageTab === "discussions" ? <EntityDiscussionManager basePath={`/api/needs/${encodeURIComponent(item.slug)}`} entityLabel="نیاز" /> : null}

    </div>
  );
}
type TrackedCampaign = {
  slug: string;
  title: string;
  href: string;
  image: string | null;
  maker: string;
  makerRole: string;
  summary: string | null;
  statusLabel: string;
  stage: string;
  gift: string | null;
  badges: string[];
  collected: number;
  goal: number;
  progress: number;
  supporters: number;
  daysLeft: number | null;
  deliveryDate: string | null;
  lifecycleStatus: string;
  fundStatus: string;
  discussionsCount: number;
  myContribution: number;
  myPayments: TrackedCampaignPayment[];
  supported: boolean;
  following: boolean;
  roadmap: TrackedRoadmapStage[];
  updates: TrackedCampaignUpdate[];
};

// وضعیتِ نمایشیِ تحویلِ هدیه: ترکیبِ وضعیتِ تعیین‌شدهٔ سازنده و رسیدنِ همراهی به هدف.
function giftDeliveryDisplay(status: string): { label: string; cls: string; done: boolean } {
  const labels: Record<string, string> = { pending_preparation: "در انتظار آماده‌سازی", ready_to_ship: "آماده ارسال", shipped: "ارسال‌شده", delivered: "تحویل‌شده", returned: "برگشتی", canceled: "لغوشده", digital_ready: "فایل آماده", digital_delivered: "دیجیتال تحویل‌شده", service_scheduled: "خدمت زمان‌بندی‌شده", service_completed: "خدمت انجام‌شده", ready_for_pickup: "آماده دریافت حضوری", picked_up: "تحویل حضوری انجام شد", no_fulfillment_required: "بدون نیاز به تحویل" };
  const done = ["delivered", "digital_delivered", "service_completed", "picked_up", "no_fulfillment_required"].includes(status);
  return { label: labels[status] ?? "در انتظار آماده‌سازی", cls: done ? "bg-emerald-50 text-emerald-600" : status === "canceled" || status === "returned" ? "bg-rose-50 text-rose-600" : "bg-sky-50 text-sky-600", done };
}

// چیپِ «کد هدیه» با امکانِ کپی — همراهان با این کد هدیهٔ همراهی را دریافت می‌کنند.
function GiftCodeChip({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* مرورگرهای بدونِ clipboard را نادیده می‌گیریم */
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      title="کپی کد هدیه"
      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-100 bg-violet-50 px-2.5 py-1 text-[10.5px] font-black text-violet-700 transition hover:bg-violet-100"
    >
      <span className="text-slate-400">کد هدیه:</span>
      <span dir="ltr" className="font-mono tracking-wider">{code}</span>
      {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}


type SupportPaymentGatewayState = "loading" | "unavailable" | "sandbox" | "live";

function supportPaymentFaqAnswer(state: SupportPaymentGatewayState) {
  if (state === "live") {
    return "در حال حاضر دست‌کم یک درگاه پرداخت واقعی برای حسابت فعال است. پرداخت از مسیرهای مجاز انجام می‌شود و رسیدش را در «پرداخت‌ها» می‌بینی.";
  }
  if (state === "sandbox") {
    return "درگاه فعلی آزمایشی است؛ یعنی پول واقعی جابه‌جا نمی‌شود. رسید و گزارش این پرداخت‌های آزمایشی را در «پرداخت‌ها» می‌بینی.";
  }
  if (state === "unavailable") {
    return "فعلاً درگاه پرداخت قابل‌استفاده‌ای برای این حساب در دسترس نیست. وضعیت درگاه پیش از شروع هر پرداخت دوباره بررسی می‌شود.";
  }
  return "وضعیت درگاه پرداخت در حال بررسی است. پیش از شروع پرداخت، حالت فعال درگاه دوباره بررسی می‌شود.";
}

function supportFaqItems(paymentGatewayState: SupportPaymentGatewayState) {
  return [
    { q: "چطور تیکت پشتیبانی ثبت کنم؟", a: "روی «ثبت تیکت جدید» بزن، موضوع و بخش مرتبط را انتخاب کن و مشکلت را توضیح بده. بعد از ثبت، درخواستت در «تیکت‌های من» دیده می‌شود." },
    { q: "پاسخ پشتیبانی را کجا ببینم؟", a: "به «تیکت‌های من» برو و درخواستت را باز کن. پیام‌های تو و پاسخ‌های تیم پشتیبانی در همان گفت‌وگو نمایش داده می‌شوند." },
    { q: "برای بررسی مشکلم چه اطلاعاتی بنویسم؟", a: "بگو چه کاری انجام دادی، چه اتفاقی افتاد و انتظار داشتی چه شود. اگر لینک محصول، شماره پیگیری یا متن خطا داری، همان‌جا اضافه کن." },
    { q: "می‌توانم به تیکت بسته‌شده دوباره پیام بدهم؟", a: "بله. تیکت را باز کن و پیام تازه‌ای بفرست. تیکت دوباره باز می‌شود و گفت‌وگوی قبلی هم سر جایش می‌ماند." },
    { q: "اگر بعد از ثبت تیکت اطلاعات تازه‌ای داشتم، چه کار کنم؟", a: "نیازی نیست تیکت تازه بسازی. از «تیکت‌های من» همان درخواست را باز کن و اطلاعات جدید را در ادامه گفت‌وگو بفرست." },
    { q: "پرداخت‌های رواج واقعی‌اند؟", a: supportPaymentFaqAnswer(paymentGatewayState) },
    { q: "اگر درباره پرداخت یا پاداش مشکلی داشتم چه کنم؟", a: "یک تیکت جدید با بخش «پرداخت و پاداش» ثبت کن. اگر شماره پیگیری یا زمان تقریبی پرداخت را داری، در توضیحات بنویس تا بررسی دقیق‌تر شود." },
    { q: "چطور محصول، نیاز یا همراهی جدید ثبت کنم؟", a: "از «دسترسی سریع» یا منوی «ساخت و مدیریت» در داشبورد، فرم موردنظرت را باز کن و اطلاعاتش را کامل کن." },
    { q: "محصولم را از کجا ویرایش کنم؟", a: "به «محصولات من» برو و کارت محصولت را باز کن. از صفحه مدیریت می‌توانی توضیحات، تصویر و ویدیو را ویرایش کنی و پیام‌های مربوط را ببینی." },
    { q: "چرا چیزی که ثبت کردم هنوز منتشر نشده؟", a: "ثبت‌های جدید ابتدا ممکن است در وضعیت «در انتظار بررسی» باشند. وضعیت هر محصول، نیاز یا همراهی را از همان بخش در داشبورد دنبال کن." },
    { q: "کد دعوت و وضعیت پاداش‌هایم را کجا ببینم؟", a: "برای دیدن کد و اطلاعات دعوت به «دعوت دوستان» برو. وضعیت و جزئیات پاداش‌هایت هم در بخش «پاداش‌ها» نمایش داده می‌شود." },
    { q: "نام کاربری و عکس پروفایلم را چطور عوض کنم؟", a: "بخش «تنظیمات» را باز کن و اطلاعات حساب را تغییر بده. برای نام کاربری باید گزینه‌ای را انتخاب کنی که قبلاً کسی ثبت نکرده باشد." },
  ];
}


type StyledSelectOption = {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
};

function StyledTicketSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: StyledSelectOption[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value) ?? options[0];
  const selectedTone = selected?.tone ? toneClasses[selected.tone] : toneClasses.violet;

  return (
    <div className="relative text-right">
      <span className="mb-2 block text-xs font-black text-slate-700">{label}</span>

      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "group flex h-[56px] w-full items-center justify-between gap-3 rounded-[22px] border bg-white px-4 text-right shadow-[0_10px_28px_rgba(76,29,149,0.035)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_14px_34px_rgba(76,29,149,0.06)]",
          open ? "border-violet-300 ring-4 ring-violet-100" : "border-violet-100",
        )}
        aria-expanded={open}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-2xl", selectedTone.soft, selectedTone.text)}>
            <ChevronDown className={cn("h-4 w-4 transition duration-300", open ? "rotate-180" : "")} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-black text-slate-800">{selected.label}</span>
            {selected.hint ? <span className="mt-0.5 block truncate text-[11px] font-bold text-slate-400">{selected.hint}</span> : null}
          </span>
        </span>

        <span className={cn("hidden rounded-full px-2.5 py-1 text-[10px] font-black sm:inline-flex", selectedTone.soft, selectedTone.text)}>
          انتخاب شده
        </span>
      </button>

      {open ? (
        <div className="absolute inset-x-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-[24px] border border-violet-100 bg-white p-2 shadow-[0_22px_58px_rgba(76,29,149,0.14)]">
          <div className="max-h-[260px] space-y-1 overflow-auto">
            {options.map((option) => {
              const active = option.value === value;
              const tone = option.tone ? toneClasses[option.tone] : toneClasses.violet;

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-[18px] px-3 py-3 text-right transition-all duration-300 hover:bg-violet-50",
                    active ? "bg-violet-50" : "bg-white",
                  )}
                >
                  <span className="min-w-0">
                    <span className={cn("block truncate text-sm font-black", active ? "text-violet-700" : "text-slate-700")}>{option.label}</span>
                    {option.hint ? <span className="mt-0.5 block truncate text-[11px] font-bold text-slate-400">{option.hint}</span> : null}
                  </span>

                  <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-2xl", active ? tone.soft : "bg-slate-50", active ? tone.text : "text-slate-400")}>
                    {active ? <CheckCircle2 className="h-4 w-4" /> : <ChevronDown className="h-4 w-4 rotate-90" />}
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

type MyTicket = { id: string; subject: string; message: string; category: string | null; status: string; statusLabel: string; reply: string | null; createdAt: string; lastActivityAt: string; messageCount: number };
type SupportThreadMsg = { id: string; sender: "user" | "support"; body: string; createdAt: string };

const TICKET_CATEGORY_LABEL: Record<string, string> = { products: "محصولات", needs: "نیازها", campaigns: "همراهی‌ها", payments: "پرداخت و پاداش", account: "حساب کاربری" };

const EMPTY_TICKETS: MyTicket[] = [];
function decodeTickets(payload: { tickets?: MyTicket[] }) { return payload.tickets ?? EMPTY_TICKETS; }

function SupportDashboardPanel() {
  const [supportMode, setSupportMode] = useState<"overview" | "create" | "detail">("overview");
  const ticketResource = useDashboardResourceState("/api/me/support", EMPTY_TICKETS, decodeTickets, 15_000);
  const { value: tickets, setValue: setTickets } = ticketResource;
  const threadRequest = useRef<AbortController | null>(null);
  useEffect(() => () => threadRequest.current?.abort(), []);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [thread, setThread] = useState<SupportThreadMsg[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState("");
  const [replyText, setReplyText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const [reopenNote, setReopenNote] = useState(false);
  const [ticketFilter, setTicketFilter] = useState<"all" | "open" | "closed">("all");
  const [ticketSearch, setTicketSearch] = useState("");
  const [ticketView, setTicketView] = usePersistentCollectionView("rawag-dashboard-support-tickets-view", "list");
  const [query, setQuery] = useState("");
  const [ticketCategory, setTicketCategory] = useState("products");
  const [ticketPriority, setTicketPriority] = useState("normal");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [closingTicketId, setClosingTicketId] = useState<string | null>(null);
  const [paymentGatewayState, setPaymentGatewayState] = useState<SupportPaymentGatewayState>("loading");
  const threadScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/payment-gateways", { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("gateway state unavailable");
        return response.json();
      })
      .then((payload) => {
        if (!active) return;
        const gateways = Array.isArray(payload?.gateways) ? payload.gateways : [];
        const modes = gateways
          .map((gateway: { mode?: unknown }) => gateway.mode)
          .filter((mode: unknown): mode is "sandbox" | "live" => mode === "sandbox" || mode === "live");
        setPaymentGatewayState(modes.includes("live") ? "live" : modes.includes("sandbox") ? "sandbox" : "unavailable");
      })
      .catch(() => {
        if (active) setPaymentGatewayState("unavailable");
      });
    return () => {
      active = false;
    };
  }, []);

  // با هر پیامِ تازه، گفت‌وگو را تا پایین اسکرول کن تا آخرین پیام دیده شود.
  useEffect(() => {
    const el = threadScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread, threadLoading]);

  const closedCount = tickets.filter((t) => t.status === "closed").length;
  const openCount = tickets.filter((t) => t.status !== "closed").length;
  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) ?? null;

  const closeTicket = async (id: string) => {
    if (closingTicketId) return;
    setClosingTicketId(id);
    try {
      await fetchDashboardJson("/api/me/support", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: "closed" }),
      }, { requireOk: true });
      setTickets((items) => items.map((ticket) => ticket.id === id
        ? { ...ticket, status: "closed", statusLabel: "بسته شد" } : ticket));
      showDashboardToast({ type: "success", title: "تیکت بسته شد" });
    } catch (error) {
      showDashboardToast({ type: "error", title: "بستن تیکت ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
    } finally { setClosingTicketId(null); }
  };

  const faqItems = supportFaqItems(paymentGatewayState);
  const filteredFaq = faqItems.filter((item) => `${item.q} ${item.a}`.includes(query.trim()));

  async function openTicket(ticketId: string) {
    threadRequest.current?.abort();
    const controller = new AbortController();
    threadRequest.current = controller;
    setSelectedTicketId(ticketId);
    setSupportMode("detail");
    setThread([]);
    setReplyText("");
    setReopenNote(false);
    setThreadLoading(true);
    setThreadError("");
    try {
      const data = await fetchDashboardJson<{ messages: SupportThreadMsg[] }>(
        `/api/me/support/${encodeURIComponent(ticketId)}`,
        { signal: controller.signal },
        { requireOk: true },
      );
      if (!Array.isArray(data?.messages)) throw new Error("پاسخ گفت‌وگو معتبر نیست.");
      if (!controller.signal.aborted) setThread(data.messages);
    } catch (error) {
      if (!controller.signal.aborted) setThreadError(error instanceof Error ? error.message : "گفت‌وگو دریافت نشد.");
    } finally {
      if (!controller.signal.aborted) setThreadLoading(false);
    }
  }

  const sendMessage = async () => {
    const text = replyText.trim();
    if (!selectedTicketId || sendingMsg) return;
    if (!isValidTextInput(text, { min: 1, max: 5000, multiline: true })) {
      showDashboardToast({ type: "warning", title: "متن پیام معتبر نیست", description: "پیام باید حداکثر ۵۰۰۰ نویسه و غیرخالی باشد." });
      return;
    }
    const request = threadRequest.current;
    setSendingMsg(true);
    try {
      const data = await fetchDashboardJson<{ message?: SupportThreadMsg; reopened?: boolean }>(
        `/api/me/support/${selectedTicketId}/messages`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: text }),
        }, { requireOk: true });
      if (!data.message || typeof data.message !== "object") throw new Error("ثبت پیام توسط سرور تأیید نشد.");
      if (request?.signal.aborted || threadRequest.current !== request) return;
      setThread((items) => [...items, data.message!]);
      setReplyText("");
      if (data.reopened) {
        setReopenNote(true);
        setTickets((items) => items.map((ticket) => ticket.id === selectedTicketId
          ? { ...ticket, status: "open", statusLabel: "در انتظار پاسخ" } : ticket));
      }
      showDashboardToast({ type: "success", title: data.reopened ? "تیکت دوباره باز شد" : "پیام ارسال شد" });
    } catch (error) {
      showDashboardToast({ type: "error", title: "ارسال پیام ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
    } finally { setSendingMsg(false); }
  };

  const submitTicket = async () => {
    if (submitting) return;
    const subject = ticketSubject.trim();
    const message = ticketMessage.trim();
    if (!isValidTextInput(subject, { min: 3, max: 120 })) {
      showDashboardToast({ type: "warning", title: "موضوع تیکت معتبر نیست", description: "موضوع باید بین ۳ تا ۱۲۰ نویسه و در یک خط باشد." });
      return;
    }
    if (!isValidTextInput(message, { min: 5, max: 5000, multiline: true })) {
      showDashboardToast({ type: "warning", title: "توضیحات تیکت معتبر نیست", description: "توضیحات باید بین ۵ تا ۵۰۰۰ نویسه باشد." });
      return;
    }
    setSubmitting(true);
    try {
      await fetchDashboardJson("/api/me/support", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject, message,
          category: TICKET_CATEGORY_LABEL[ticketCategory] ?? ticketCategory,
        }),
      }, { requireOk: true });
      setTicketSubject("");
      setTicketMessage("");
      showDashboardToast({ type: "success", title: "تیکت ثبت شد" });
      setSupportMode("overview");
    } catch (error) {
      if (error instanceof DashboardRequestError && error.status === 401) {
        window.location.href = "/auth";
        return;
      }
      showDashboardToast({ type: "error", title: "ثبت تیکت ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
    } finally { setSubmitting(false); }
  };

  // فیلتر + جستجو + صفحه‌بندیِ فهرستِ تیکت‌ها (مقیاس‌پذیر برای تعداد زیاد)
  const filteredTickets = useMemo(() => {
    const q = ticketSearch.trim();
    return tickets.filter((t) => {
      if (ticketFilter === "open" && t.status === "closed") return false;
      if (ticketFilter === "closed" && t.status !== "closed") return false;
      if (q && !`${t.subject} ${t.category ?? ""}`.includes(q)) return false;
      return true;
    });
  }, [tickets, ticketFilter, ticketSearch]);
  const ticketPerPage = ticketView === "grid" ? 8 : 6;
  const ticketPager = usePaginated(filteredTickets, ticketPerPage);

  if (supportMode === "create") {
    return (
      <div className="dashboard-panel-enter space-y-5">
      <DashboardLoadError message={ticketResource.errorMessage} retry={ticketResource.reload} />
        <section className="dashboard-card overflow-hidden p-4 sm:p-5 lg:p-6">
          <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
            <div className="flex min-w-0 items-start gap-3 text-right sm:gap-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[22px] bg-violet-50 text-violet-700 sm:h-16 sm:w-16 sm:rounded-[24px]">
                <LifeBuoy className="h-7 w-7 sm:h-8 sm:w-8" />
              </span>
              <div>
                <button
                  type="button"
                  onClick={() => setSupportMode("overview")}
                  className="ravaj-back-link mb-3"
                >
                  <ArrowRight className="h-4 w-4" />
                  بازگشت به پشتیبانی
                </button>
                <h1 className="text-2xl font-black leading-tight text-slate-950 sm:text-3xl">ثبت تیکت پشتیبانی</h1>
                <p className="mt-2 max-w-3xl text-sm font-bold leading-7 text-slate-500">
                  بگو چه مشکلی پیش آمده و کجا اتفاق افتاده. اگر لینک یا شماره پیگیری داری، در توضیحات اضافه کن تا بررسی موضوع ساده‌تر شود.
                </p>
              </div>
            </div>

            <div className="rounded-[24px] border border-emerald-100 bg-emerald-50 px-4 py-3 text-center text-xs font-black text-emerald-700">
              پاسخ‌ها را از همین بخش پیگیری کن
            </div>
          </div>
        </section>

        <div className="relative z-10 mt-8 w-full">
          <div className="dashboard-card w-full p-4 shadow-[0_24px_70px_rgba(76,29,149,0.08)] sm:p-5 lg:p-7">
            <div className="mb-5 flex items-center gap-3 text-right">
              <span className="grid h-11 w-11 place-items-center rounded-[18px] bg-violet-50 text-violet-700">
                <Ticket className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-950">درخواستت را ثبت کن</h2>
                <p className="mt-1 text-xs font-bold text-slate-500">برای شروع، موضوع و توضیح مشکل را بنویس.</p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block text-right md:col-span-2">
                <span className="mb-2 block text-xs font-black text-slate-700">موضوع تیکت</span>
                <input
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  minLength={3}
                  maxLength={120}
                  required
                  placeholder="مثلاً: پاداش همراهی به حسابم اضافه نشده"
                  className="h-[52px] w-full rounded-[20px] border border-violet-100 bg-white px-4 text-sm font-extrabold text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                />
              </label>

              <StyledTicketSelect
                label="بخش مرتبط"
                value={ticketCategory}
                onChange={setTicketCategory}
                options={[
                  { label: "محصولات", value: "products", hint: "ثبت، ویرایش یا انتشار محصول", tone: "violet" },
                  { label: "نیازها", value: "needs", hint: "ثبت نیاز، پاسخ‌ها و اتصال به سازنده", tone: "violet" },
                  { label: "همراهی‌ها", value: "campaigns", hint: "کمپین، پاداش و گزارش ساخت", tone: "emerald" },
                  { label: "پرداخت و پاداش", value: "payments", hint: "رسید، پرداخت، پاداش و بازگشت وجه", tone: "orange" },
                  { label: "حساب کاربری", value: "account", hint: "ورود، احراز، پروفایل و تنظیمات", tone: "slate" },
                ]}
              />

              <StyledTicketSelect
                label="اولویت"
                value={ticketPriority}
                onChange={setTicketPriority}
                options={[
                  { label: "معمولی", value: "normal", hint: "برای سؤال‌ها و درخواست‌های روزمره", tone: "sky" },
                  { label: "مهم", value: "important", hint: "روی محصول، پرداخت یا انتشار اثر دارد", tone: "orange" },
                  { label: "فوری", value: "urgent", hint: "مانع انجام کار اصلی شده است", tone: "rose" },
                ]}
              />

              <label className="block text-right md:col-span-2">
                <span className="mb-2 block text-xs font-black text-slate-700">توضیحات</span>
                <textarea
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  minLength={5}
                  maxLength={5000}
                  required
                  placeholder="چه کاری انجام دادی و چه مشکلی پیش آمد؟ اگر لینک یا شماره پیگیری داری، اینجا اضافه کن."
                  className="min-h-[150px] w-full resize-none rounded-[22px] border border-violet-100 bg-white p-4 text-sm font-semibold leading-8 text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                />
              </label>

              <label className="flex min-h-[86px] cursor-pointer items-center justify-center gap-3 rounded-[22px] border border-dashed border-violet-200 bg-violet-50/45 p-4 text-center transition hover:bg-violet-50 md:col-span-2">
                <input type="file" className="hidden" />
                <UploadCloud className="h-6 w-6 shrink-0 text-violet-700" />
                <span className="text-right">
                  <span className="block text-sm font-black text-slate-700">افزودن فایل یا تصویر</span>
                  <span className="mt-1 block text-xs font-bold text-slate-400">اختیاری، برای خطاها یا رسید پرداخت مفید است.</span>
                </span>
              </label>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setSupportMode("overview")}
                className="ravaj-back-link ravaj-back-link--outlined ravaj-back-link--wide flex-1"
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                انصراف و بازگشت
              </button>
              <button
                type="button"
                onClick={submitTicket}
                disabled={submitting || !ticketSubject.trim() || !ticketMessage.trim()}
                className="group relative min-h-[50px] flex-1 overflow-hidden rounded-[20px] bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.20)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
                <span className="relative inline-flex items-center gap-2">{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}ثبت تیکت</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (supportMode === "detail" && selectedTicket) {
    const isClosed = selectedTicket.status === "closed";
    const answered = selectedTicket.status === "answered";
    const headTone = isClosed ? "bg-slate-100 text-slate-500" : answered ? "bg-emerald-50 text-emerald-600" : "bg-violet-50 text-violet-700";
    const badgeTone = isClosed ? "border-slate-200 bg-slate-50 text-slate-500" : answered ? "border-emerald-100 bg-emerald-50 text-emerald-600" : "border-violet-100 bg-violet-50 text-violet-700";
    return (
      <div className="dashboard-panel-enter space-y-5">
        <section className="dashboard-card p-4 sm:p-5 lg:p-6">
          <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
            <div className="flex items-start gap-3 text-right">
              <span className={cn("grid h-14 w-14 shrink-0 place-items-center rounded-[22px]", headTone)}>
                <Ticket className="h-7 w-7" />
              </span>
              <div>
                <button
                  type="button"
                  onClick={() => setSupportMode("overview")}
                  className="ravaj-back-link mb-3"
                >
                  <ArrowRight className="h-4 w-4" />
                  بازگشت به لیست تیکت‌ها
                </button>
                <h1 className="text-2xl font-black leading-tight text-slate-950 sm:text-3xl">{selectedTicket.subject}</h1>
                <p className="mt-2 text-sm font-bold leading-7 text-slate-500">
                  کد #{selectedTicket.id.slice(-6).toUpperCase()}{selectedTicket.category ? ` · ${selectedTicket.category}` : ""} · ثبت: {faDate(selectedTicket.createdAt)}
                </p>
              </div>
            </div>

            <span className={cn("w-fit rounded-[20px] border px-4 py-2 text-sm font-black", badgeTone)}>
              {selectedTicket.statusLabel}
            </span>
          </div>
        </section>

        <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="dashboard-card flex h-[620px] max-h-[calc(100vh-160px)] flex-col overflow-hidden p-4 sm:p-5 lg:h-[680px] lg:p-6">
            <div className="mb-4 flex shrink-0 items-center gap-3 text-right">
              <span className="grid h-11 w-11 place-items-center rounded-[18px] bg-violet-50 text-violet-700"><MessageCircle className="h-5 w-5" /></span>
              <div>
                <h2 className="text-lg font-black text-slate-950">گفت‌وگوی تیکت</h2>
                <p className="mt-0.5 text-xs font-bold text-slate-500">همه پیام‌ها و پاسخ‌های پشتیبانی را همین‌جا می‌بینی.</p>
              </div>
            </div>

            {/* ناحیهٔ پیام‌ها فضای باقی‌مانده را پر می‌کند و در صورتِ زیادشدنِ پیام‌ها
                اسکرول می‌خورد؛ کادرِ ارسال همیشه پایینِ کارت می‌ماند (نمی‌چسبد به پیام). */}
            <div ref={threadScrollRef} dir="rtl" className="ravaj-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden px-2 py-3 text-right sm:px-4">
              {threadLoading ? (
                <p className="py-8 text-center text-sm font-bold text-slate-400">در حال بارگذاری گفت‌وگو…</p>
              ) : threadError ? (
                <DashboardLoadError message={threadError} retry={() => openTicket(selectedTicket.id)} />
              ) : (
                thread.map((m) =>
                  m.sender === "user" ? (
                    <div key={m.id} dir="rtl" className="w-fit max-w-[min(86%,720px)] self-start rounded-3xl rounded-tr-md bg-violet-600 px-4 py-3.5 text-right text-white shadow-[0_8px_22px_rgba(124,58,237,0.18)] sm:px-5 sm:py-4">
                      <p className="text-[11px] font-black text-violet-100">شما</p>
                      <p className="mt-1.5 whitespace-pre-wrap break-words text-sm font-bold leading-7 [overflow-wrap:anywhere]">{m.body}</p>
                      <p className="mt-2 text-[10px] font-bold text-violet-200">{faDate(m.createdAt)}</p>
                    </div>
                  ) : (
                    <div key={m.id} dir="rtl" className="w-fit max-w-[min(86%,720px)] self-end rounded-3xl rounded-tl-md bg-white px-4 py-3.5 text-right shadow-sm ring-1 ring-slate-100 sm:px-5 sm:py-4">
                      <p className="text-[11px] font-black text-emerald-600">پشتیبانی رواج</p>
                      <p className="mt-1.5 whitespace-pre-wrap break-words text-sm font-bold leading-7 text-slate-600 [overflow-wrap:anywhere]">{m.body}</p>
                      <p className="mt-2 text-[10px] font-bold text-slate-400">{faDate(m.createdAt)}</p>
                    </div>
                  ),
                )
              )}
            </div>

            <div className="mt-4 shrink-0">
              {reopenNote ? (
                <p className="mb-2 rounded-2xl bg-emerald-50 px-3 py-2 text-center text-[11px] font-black text-emerald-700">تیکت دوباره باز شد؛ می‌توانی گفت‌وگو را ادامه بدهی ✓</p>
              ) : isClosed ? (
                <p className="mb-2 rounded-2xl bg-slate-50 px-3 py-2 text-center text-[11px] font-black text-slate-500">این گفت‌وگو بسته شده است. اگر هنوز سؤالی داری، پیام تازه‌ای بفرست تا دوباره باز شود.</p>
              ) : null}
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  maxLength={5000}
                  rows={2}
                  placeholder="پیامت را بنویس…"
                  dir="rtl" className="min-h-[56px] w-full resize-none rounded-[22px] border border-violet-100 bg-white px-4 py-3 text-right text-sm font-bold leading-7 text-slate-700 outline-none transition placeholder:text-right placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                />
                <button
                  type="button"
                  onClick={sendMessage}
                  disabled={sendingMsg || threadLoading || Boolean(threadError) || !replyText.trim()}
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white transition hover:bg-violet-800 disabled:opacity-50"
                >
                  <Send className={cn("h-4 w-4", sendingMsg && "animate-pulse")} /> ارسال
                </button>
              </div>
            </div>
          </div>

          <aside className="space-y-5">
            <div className="dashboard-card p-4">
              <h3 className="text-base font-black text-slate-950">خلاصه تیکت</h3>
              <div className="mt-4 space-y-3">
                {[
                  ["شماره تیکت", `#${selectedTicket.id.slice(-6).toUpperCase()}`],
                  ["بخش مرتبط", selectedTicket.category ?? "—"],
                  ["وضعیت", selectedTicket.statusLabel],
                  ["تعداد پیام‌ها", toFa(thread.length || selectedTicket.messageCount)],
                  ["ثبت", faDate(selectedTicket.createdAt)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl border border-violet-100 bg-white px-3 py-3">
                    <p className="text-[11px] font-bold text-slate-400">{label}</p>
                    <p className="mt-1 text-xs font-black text-slate-700">{value}</p>
                  </div>
                ))}
              </div>
              {!isClosed ? (
                <button
                  type="button"
                  onClick={() => closeTicket(selectedTicket.id)}
                  disabled={closingTicketId !== null}
                  className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-sm font-black text-slate-600 transition hover:-translate-y-0.5 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                >
                  <CheckCircle2 className="h-4 w-4" /> بستن تیکت
                </button>
              ) : (
                <p className="mt-4 rounded-2xl bg-slate-50 px-3 py-3 text-center text-xs font-black text-slate-500">این تیکت بسته شده است.</p>
              )}
            </div>
          </aside>
        </section>
      </div>
    );
  }

  return (
    <div className="dashboard-panel-enter space-y-5">
      <section className="dashboard-card overflow-hidden p-4 sm:p-5 lg:p-6">
        <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
          <div className="flex min-w-0 items-start gap-3 text-right sm:gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[22px] bg-violet-50 text-violet-700 sm:h-16 sm:w-16 sm:rounded-[24px]">
              <LifeBuoy className="h-7 w-7 sm:h-8 sm:w-8" />
            </span>
            <div>
              <h1 className="text-2xl font-black leading-tight text-slate-950 sm:text-3xl">پشتیبانی رواج</h1>
              <p className="mt-2 max-w-3xl text-xs font-semibold leading-7 text-slate-500 sm:text-sm lg:text-[15px]">
                اگر درباره حسابت، ثبت محصول یا پرداخت سؤالی داری، راهنمای پایین صفحه را ببین. اگر جواب نگرفتی، تیکت بفرست و پاسخ را همین‌جا پیگیری کن.
              </p>
            </div>
          </div>

          <div className="grid w-full max-w-[320px] grid-cols-3 gap-1.5 rounded-[24px] border border-violet-100 bg-violet-50/60 p-2 text-center sm:gap-2 xl:w-[320px] xl:shrink-0">
            <div className="min-w-0 rounded-[18px] bg-white px-1.5 py-2.5 sm:px-2">
              <p className="text-base font-black text-slate-950">{toFa(tickets.length)}</p>
              <p className="whitespace-nowrap text-[10px] font-bold leading-5 text-slate-500">تیکت</p>
            </div>
            <div className="min-w-0 rounded-[18px] bg-white px-1.5 py-2.5 sm:px-2">
              <p className="text-base font-black text-violet-700">{toFa(openCount)}</p>
              <p className="whitespace-nowrap text-[10px] font-bold leading-5 text-slate-500">در جریان</p>
            </div>
            <div className="min-w-0 rounded-[18px] bg-white px-1.5 py-2.5 sm:px-2">
              <p className="text-base font-black text-slate-500">{toFa(closedCount)}</p>
              <p className="whitespace-nowrap text-[10px] font-bold leading-5 text-slate-500">بسته‌شده</p>
            </div>
          </div>
        </div>
      </section>

      <div className="relative z-20 mx-auto !-mt-5 mb-10 flex w-full max-w-[520px] justify-center px-4">
        <button
          type="button"
          onClick={() => setSupportMode("create")}
          className="group relative -translate-y-px flex min-h-[76px] w-full items-stretch overflow-hidden rounded-b-[34px] rounded-t-none border-x border-b border-violet-200 bg-white text-right shadow-[0_24px_60px_rgba(124,58,237,0.16)] transition duration-300 hover:shadow-[0_28px_74px_rgba(124,58,237,0.22)]"
        >
          <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(124,58,237,0.10)_0%,rgba(255,255,255,0.96)_45%,rgba(255,255,255,1)_100%)]" />
          <span className="pointer-events-none absolute inset-x-8 top-0 h-px bg-violet-200" />
          <span className="pointer-events-none absolute -bottom-16 right-1/2 h-28 w-56 translate-x-1/2 rounded-full bg-violet-200/35 blur-2xl transition group-hover:bg-violet-300/40" />

          <span className="relative flex w-[92px] shrink-0 items-center justify-center rounded-br-[34px] bg-gradient-to-b from-violet-500 to-violet-700 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] sm:w-[108px]">
            <Plus className="h-7 w-7 transition duration-300 group-hover:rotate-90 group-hover:scale-110" />
          </span>

          <span className="relative flex min-w-0 flex-1 flex-col justify-center px-4 sm:px-5">
            <span className="text-base font-black text-slate-950 sm:text-lg">ثبت تیکت جدید</span>
            <span className="mt-1 text-xs font-bold leading-5 text-slate-500">موضوعت را بنویس و درخواستت را ثبت کن</span>
          </span>

          <span className="relative ml-4 hidden items-center text-violet-700 sm:flex">
            <ArrowLeft className="h-5 w-5 transition group-hover:-translate-x-1" />
          </span>
        </button>
      </div>

      <section className="dashboard-card p-4 sm:p-5 lg:p-6">
        <div className="mb-4 flex items-center gap-3 text-right">
          <span className="grid h-12 w-12 place-items-center rounded-[20px] bg-violet-50 text-violet-700"><Ticket className="h-6 w-6" /></span>
          <div>
            <h2 className="text-xl font-black text-slate-950">تیکت‌های من</h2>
            <p className="mt-0.5 text-xs font-bold text-slate-500">برای دیدن پاسخ‌ها یا فرستادن پیام جدید، تیکت موردنظرت را باز کن.</p>
          </div>
        </div>

        <DashboardCollectionToolbar
          query={ticketSearch}
          onQueryChange={(nextQuery) => { setTicketSearch(nextQuery); ticketPager.setPage(1); }}
          searchPlaceholder="جست‌وجو در عنوان یا دسته تیکت…"
          tabs={[
            { value: "all", label: "همه", count: tickets.length },
            { value: "open", label: "در جریان", count: openCount },
            { value: "closed", label: "بسته‌شده", count: closedCount },
          ]}
          activeTab={ticketFilter}
          onTabChange={(tab) => { setTicketFilter(tab as "all" | "open" | "closed"); ticketPager.setPage(1); }}
          view={ticketView}
          onViewChange={(nextView) => { setTicketView(nextView); ticketPager.setPage(1); }}
          resultCount={filteredTickets.length}
          resultLabel="تیکت"
        />

        {tickets.length === 0 ? (
          <p className="rounded-[22px] border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm font-bold text-slate-400">هنوز درخواستی ثبت نکرده‌ای. برای شروع روی «ثبت تیکت جدید» بزن.</p>
        ) : filteredTickets.length === 0 ? (
          <p className="rounded-[22px] border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm font-bold text-slate-400">تیکتی مطابق جست‌وجو یا فیلتر انتخابی پیدا نشد.</p>
        ) : (
          <>
            <div className={ticketView === "grid" ? "grid items-stretch gap-3 md:grid-cols-2" : "space-y-2.5"}>
              {ticketPager.pageItems.map((ticket) => {
                const closed = ticket.status === "closed";
                const answered = ticket.status === "answered";
                const tone = closed ? "bg-slate-100 text-slate-500" : answered ? "bg-emerald-50 text-emerald-600" : "bg-violet-50 text-violet-700";
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => openTicket(ticket.id)}
                    className={cn(
                      "group w-full rounded-[22px] border border-violet-100 bg-white p-3.5 text-right transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_12px_28px_rgba(76,29,149,0.06)]",
                      ticketView === "grid" ? "flex min-h-[170px] flex-col items-start" : "flex items-center gap-3",
                    )}
                  >
                    <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", tone)}><Ticket className="h-5 w-5" /></span>
                    <div className={cn("min-w-0 flex-1", ticketView === "grid" && "mt-3 w-full")}>
                      <h3 className="truncate text-sm font-black text-slate-950">{ticket.subject}</h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] font-black">
                        <span className={cn("rounded-full px-2 py-0.5", tone)}>{ticket.statusLabel}</span>
                        {ticket.category ? <span className="rounded-full bg-slate-50 px-2 py-0.5 text-slate-500">{ticket.category}</span> : null}
                        <span className="inline-flex items-center gap-1 text-slate-400"><MessageCircle className="h-3 w-3" /> {toFa(ticket.messageCount)}</span>
                        <span className="text-slate-400">· {faDate(ticket.lastActivityAt)}</span>
                      </div>
                    </div>
                    <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-violet-700 shadow-sm ring-1 ring-violet-100 transition group-hover:-translate-x-0.5", ticketView === "grid" && "mt-auto self-end")}><ArrowLeft className="h-4 w-4" /></span>
                  </button>
                );
              })}
            </div>
            <Paginator page={ticketPager.page} pageCount={ticketPager.pageCount} onChange={ticketPager.setPage} total={ticketPager.total} perPage={ticketPerPage} />
          </>
        )}
      </section>

      <section className="dashboard-card p-4 sm:p-5 lg:p-6">
        <div className="mb-4 flex items-center gap-3 text-right">
          <span className="grid h-12 w-12 place-items-center rounded-[20px] bg-amber-50 text-amber-600"><Search className="h-6 w-6" /></span>
          <div>
            <h2 className="text-xl font-black text-slate-950">سؤال‌های پرتکرار</h2>
            <p className="mt-0.5 text-xs font-bold text-slate-500">شاید جواب سؤالت همین‌جا باشد؛ قبل از ثبت تیکت نگاهی بینداز.</p>
          </div>
        </div>

        <div className="relative mb-4 flex h-12 items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4">
          <Search className="h-5 w-5 shrink-0 text-violet-600" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-full min-w-0 flex-1 bg-transparent text-sm font-bold text-slate-700 outline-none placeholder:text-slate-300"
            placeholder="سؤالت را اینجا جست‌وجو کن…"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(query.trim() ? filteredFaq : faqItems).map((item) => (
            <div key={item.q} className="rounded-2xl border border-violet-100 bg-white p-4 text-right transition hover:bg-violet-50/35">
              <h3 className="text-sm font-black text-slate-950">{item.q}</h3>
              <p className="mt-2 text-xs font-bold leading-6 text-slate-500">{item.a}</p>
            </div>
          ))}
          {query.trim() && filteredFaq.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-5 text-center text-xs font-bold text-slate-400 sm:col-span-2">جوابی پیدا نشد؟ از «ثبت تیکت جدید» سؤالت را برایمان بفرست.</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}


type DiscEntity = "product" | "need" | "campaign";
type MyDiscussion = { id: string; question: string; tag: string; createdAt: string; entityType: DiscEntity; entitySlug: string; entityName: string; replyCount: number; unreadReplies?: number };
type MyReply = { id: string; discussionId: string; question: string; text: string; createdAt: string; entityType: DiscEntity; entitySlug: string; entityName: string };

const DISC_PREFIX: Record<DiscEntity, string> = { product: "/products/", need: "/needs/", campaign: "/hamrahi/" };
const DISC_LABEL: Record<DiscEntity, string> = { product: "محصول", need: "نیاز", campaign: "همراهی" };

function faDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
  } catch {
    return "";
  }
}

// دیپ‌لینک به همان گفت‌وگوی مشخص (?discussion=) برای هر سه نوع؛ هر صفحه آن را هایلایت/اسکرول می‌کند.
function discussionHref(entityType: DiscEntity, entitySlug: string, discussionId: string) {
  const base = `${DISC_PREFIX[entityType]}${encodeURIComponent(entitySlug)}`;
  return `${base}?discussion=${encodeURIComponent(discussionId)}#${discussionAnchorId(discussionId)}`;
}

type MessagesCollectionTab = "all" | "discussions" | "replies" | "liked";
type MessagesCollectionItem =
  | { key: string; kind: "discussion" | "liked"; createdAt: string; discussion: MyDiscussion }
  | { key: string; kind: "reply"; createdAt: string; reply: MyReply };

function messageCollectionHref(item: MessagesCollectionItem) {
  if (item.kind === "reply") {
    return discussionHref(item.reply.entityType, item.reply.entitySlug, item.reply.discussionId);
  }
  return discussionHref(item.discussion.entityType, item.discussion.entitySlug, item.discussion.id);
}

function MessageCollectionCard({ item, view }: { item: MessagesCollectionItem; view: DashboardCollectionView }) {
  const isReply = item.kind === "reply";
  const isLiked = item.kind === "liked";
  const discussion = isReply ? null : item.discussion;
  const reply = isReply ? item.reply : null;
  const entityType = reply?.entityType ?? discussion?.entityType ?? "product";
  const entityName = reply?.entityName ?? discussion?.entityName ?? "";
  const title = reply?.text ?? discussion?.question ?? "";
  const context = reply ? `در پاسخ به: ${reply.question}` : discussion?.tag ?? "گفت‌وگو";
  const hasNew = !isReply && (discussion?.unreadReplies ?? 0) > 0;
  const tone = isLiked
    ? { soft: "bg-rose-50", text: "text-rose-600", border: "hover:border-rose-200", icon: Heart, label: "لایک‌شده" }
    : isReply
      ? { soft: "bg-sky-50", text: "text-sky-600", border: "hover:border-sky-200", icon: Inbox, label: "پاسخ من" }
      : { soft: "bg-violet-50", text: "text-violet-600", border: "hover:border-violet-200", icon: MessageCircle, label: "گفت‌وگوی من" };
  const Icon = tone.icon;

  return (
    <Link
      href={messageCollectionHref(item)}
      className={cn(
        "group relative border border-slate-100 bg-white text-right shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
        tone.border,
        view === "grid" ? "flex h-full min-h-[190px] flex-col rounded-3xl p-4" : "grid gap-3 rounded-2xl p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center",
        hasNew && "border-rose-200 ring-1 ring-rose-100",
      )}
    >
      {hasNew ? <span className="absolute right-3 top-3 h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500 ring-2 ring-white" /> : null}
      <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", tone.soft, tone.text)}><Icon className="h-5 w-5" /></span>
      <div className={cn("min-w-0 flex-1", view === "grid" && "mt-3")}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-black", tone.soft, tone.text)}>{tone.label}</span>
          <span className="text-[10px] font-black text-slate-400">{DISC_LABEL[entityType]}: «{entityName}»</span>
        </div>
        <p className="mt-2 line-clamp-2 text-sm font-black leading-7 text-slate-800 transition group-hover:text-violet-700">{title}</p>
        <p className="mt-1 line-clamp-1 text-[10px] font-bold text-slate-400">{context}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] font-bold text-slate-400">
          <span>{faDate(item.createdAt)}</span>
          {discussion ? <span className="rounded-full bg-slate-50 px-2 py-1 font-black text-slate-500">{toFa(discussion.replyCount)} پاسخ</span> : null}
          {hasNew ? <span className="rounded-full bg-rose-50 px-2 py-1 font-black text-rose-600">{toFa(discussion?.unreadReplies ?? 0)} پاسخ جدید</span> : null}
        </div>
      </div>
      <span className={cn("inline-flex items-center gap-1 text-[10px] font-black text-violet-700", view === "grid" ? "mt-auto pt-3" : "sm:justify-self-end")}>مشاهده <ArrowLeft className="h-3.5 w-3.5" /></span>
    </Link>
  );
}

const EMPTY_DISCUSSIONS: MyDiscussion[] = [];
const EMPTY_REPLIES: MyReply[] = [];

function MessagesDashboardPanel() {
  const resource = useDashboardResource<{ discussions?: MyDiscussion[]; liked?: MyDiscussion[]; replies?: MyReply[] }>("/api/me/discussions", 15_000);
  const { discussions = EMPTY_DISCUSSIONS, liked = EMPTY_DISCUSSIONS, replies: myReplies = EMPTY_REPLIES } = resource.data ?? {};
  const loading = resource.loading;
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<MessagesCollectionTab>("all");
  const [view, setView] = usePersistentCollectionView("rawag-dashboard-messages-view");

  const allItems = useMemo<MessagesCollectionItem[]>(() => [
    ...discussions.map((discussion) => ({ key: `discussion:${discussion.id}`, kind: "discussion" as const, createdAt: discussion.createdAt, discussion })),
    ...myReplies.map((reply) => ({ key: `reply:${reply.id}`, kind: "reply" as const, createdAt: reply.createdAt, reply })),
    ...liked.map((discussion) => ({ key: `liked:${discussion.id}`, kind: "liked" as const, createdAt: discussion.createdAt, discussion })),
  ].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), [discussions, liked, myReplies]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fa-IR");
    return allItems.filter((item) => {
      if (activeTab !== "all" && item.kind !== (activeTab === "discussions" ? "discussion" : activeTab === "replies" ? "reply" : "liked")) return false;
      if (!normalizedQuery) return true;
      const values = item.kind === "reply"
        ? [item.reply.text, item.reply.question, item.reply.entityName, DISC_LABEL[item.reply.entityType]]
        : [item.discussion.question, item.discussion.tag, item.discussion.entityName, DISC_LABEL[item.discussion.entityType]];
      return values.some((value) => value.toLocaleLowerCase("fa-IR").includes(normalizedQuery));
    });
  }, [activeTab, allItems, query]);

  const perPage = view === "grid" ? 9 : 8;
  const collection = usePaginated(filteredItems, perPage);

  function changeTab(nextTab: string) {
    setActiveTab(nextTab as MessagesCollectionTab);
    collection.setPage(1);
  }

  function changeQuery(nextQuery: string) {
    setQuery(nextQuery);
    collection.setPage(1);
  }

  function changeView(nextView: DashboardCollectionView) {
    setView(nextView);
    collection.setPage(1);
  }

  return (
    <div className="dashboard-panel-enter space-y-5">
      <DashboardLoadError message={resource.errorMessage} retry={resource.reload} />
      <TabPageHeader
        eyebrow="مرکز گفت‌وگو"
        title="گفت‌وگوهای من"
        subtitle="گفت‌وگوها، پاسخ‌ها و موارد لایک‌شده را یک‌جا جست‌وجو و مدیریت کن. تب «همه» تمام موارد را بدون دسته‌بندی جداگانه نمایش می‌دهد."
        icon={MessageCircle}
      />

      <DashboardMetricCards
        items={[
          { label: "گفت‌وگوهای من", value: toFa(discussions.length), detail: "پرسش‌های ثبت‌شده تو", icon: MessageCircle, tone: "violet" },
          { label: "پاسخ‌های من", value: toFa(myReplies.length), detail: "پاسخ‌هایی که نوشتی", icon: Inbox, tone: "sky" },
          { label: "لایک‌شده", value: toFa(liked.length), detail: "گفت‌وگوهایی که لایک کردی", icon: Heart, tone: "rose" },
        ]}
      />

      <SectionShell title="فهرست گفت‌وگوها" subtitle="از تب‌ها، جست‌وجو و نوع نمایش برای پیدا کردن سریع‌تر استفاده کن." action="" icon={Inbox}>
        <DashboardCollectionToolbar
          query={query}
          onQueryChange={changeQuery}
          searchPlaceholder="جست‌وجو در متن گفت‌وگو، پاسخ یا نام صفحه…"
          tabs={[
            { value: "all", label: "همه", count: allItems.length },
            { value: "discussions", label: "گفت‌وگوهای من", count: discussions.length },
            { value: "replies", label: "پاسخ‌های من", count: myReplies.length },
            { value: "liked", label: "لایک‌شده", count: liked.length },
          ]}
          activeTab={activeTab}
          onTabChange={changeTab}
          view={view}
          onViewChange={changeView}
          resultCount={filteredItems.length}
          resultLabel="مورد"
        />

        {loading ? (
          view === "grid" ? <CardGridSkeleton count={6} /> : <CardGridSkeleton count={4} compact />
        ) : filteredItems.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-violet-200 bg-violet-50/35 px-4 py-10 text-center">
            <Search className="mx-auto h-8 w-8 text-violet-300" />
            <p className="mt-3 text-sm font-black text-slate-700">موردی مطابق این فیلتر پیدا نشد</p>
            <button type="button" onClick={() => { setQuery(""); setActiveTab("all"); collection.setPage(1); }} className="mt-3 text-xs font-black text-violet-700 hover:underline">پاک کردن فیلترها</button>
          </div>
        ) : (
          <>
            <div className={view === "grid" ? "grid items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3" : "space-y-3"}>
              {collection.pageItems.map((item) => <MessageCollectionCard key={item.key} item={item} view={view} />)}
            </div>
            <Paginator page={collection.page} pageCount={collection.pageCount} onChange={collection.setPage} total={collection.total} perPage={perPage} />
          </>
        )}
      </SectionShell>
    </div>
  );
}


function decodeInteractions(data: Partial<MyInteractions>): MyInteractions {
  return { saved: data.saved ?? [], supported: data.supported ?? [], following: data.following ?? [], voted: data.voted ?? [], reminders: data.reminders ?? [] };
}

function useMyInteractions() {
  const resource = useDashboardResourceState("/api/me/interactions", EMPTY_INTERACTIONS, decodeInteractions);
  const { value: data, setValue: setData, loading, errorMessage: loadError, reload } = resource;

  const removeInteraction = async (type: RemovableType, item: InteractionItem) => {
    try {
      const result = await fetchDashboardJson<{ ok: boolean; active: boolean }>("/api/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityType: item.entityType, slug: item.slug, type, desiredState: false }),
      }, { requireOk: true });
      if (!result.ok || result.active !== false) throw new Error("حذف تعامل توسط سرور تأیید نشد.");
      const key = LIST_KEY[type];
      setData((current) => ({ ...current, [key]: current[key].filter((entry) => !(entry.entityType === item.entityType && entry.slug === item.slug)) }));
      showDashboardToast({ type: "success", title: "مورد از فهرست حذف شد" });
    } catch (error) {
      showDashboardToast({ type: "error", title: "حذف انجام نشد", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
      throw error;
    }
  };

  const removeReminder = async (launchKey: string) => {
    try {
      const result = await fetchDashboardJson<{ ok: boolean }>(
        "/api/launch-reminders?launchKey=" + encodeURIComponent(launchKey),
        { method: "DELETE" }, { requireOk: true },
      );
      if (!result.ok) throw new Error("لغو یادآوری تأیید نشد.");
      setData((current) => ({ ...current, reminders: current.reminders.filter((item) => item.launchKey !== launchKey) }));
      showDashboardToast({ type: "success", title: "یادآوری لانچ لغو شد" });
    } catch (error) {
      showDashboardToast({ type: "error", title: "لغو یادآوری ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
      throw error;
    }
  };
  return { data, loading, loadError, reload, removeInteraction, removeReminder };
}

// مودال تأیید حذف — قابل استفاده مجدد در داشبورد
// مودالِ پایه: با Portal به body می‌رود تا از والدِ transform‌دارِ پنل خارج شود (وگرنه `fixed`
// نسبت به همان والد جا می‌گیرد، تمام‌صفحه نمی‌شود و کاربر باید اسکرول کند). اسکرولِ پس‌زمینه هم قفل می‌شود.


// مودال ویرایش موجودیت‌های خود کاربر (نیاز/محصول/کمپین)
type EditField = { key: string; label: string; type?: "input" | "textarea" | "select"; options?: { value: string; label: string }[]; maxLength?: number; hint?: string };
function EditEntityModal({ heading, fields, initial, onSave, onCancel }: { heading: string; fields: EditField[]; initial: Record<string, string>; onSave: (values: Record<string, string>) => void; onCancel: () => void }) {
  const [values, setValues] = useState<Record<string, string>>(initial);
  const set = (k: string, v: string) => setValues((s) => ({ ...s, [k]: v }));

  return (
    <ModalPortal onClose={onCancel}>
      <div className="dashboard-panel-enter relative flex max-h-[calc(100dvh-32px)] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-violet-100/80 bg-white text-right shadow-[0_34px_110px_rgba(49,32,105,0.24)]" onClick={(e) => e.stopPropagation()}>
        <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-violet-100/90 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-8 h-40 w-40 rounded-full bg-fuchsia-100/70 blur-3xl" />

        <div className="relative border-b border-violet-100/80 bg-gradient-to-l from-violet-50 via-white to-white px-5 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[1.2rem] bg-white text-violet-700 shadow-sm ring-1 ring-violet-100">
                <Pencil className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-black leading-7 text-slate-950">{heading}</h3>
                <p className="mt-1 text-[11px] font-bold leading-5 text-slate-400">تغییرات را بررسی کن و در پایان ذخیره کن.</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onCancel}
              aria-label="بستن فرم ویرایش"
              className="group grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-100 transition hover:-translate-y-0.5 hover:bg-rose-50 hover:text-rose-600 hover:ring-rose-100"
            >
              <X className="h-5 w-5 transition-transform duration-300 group-hover:rotate-90" />
            </button>
          </div>
        </div>

        <div className="ravaj-scroll relative flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((f) => {
              const isTextarea = f.type === "textarea";
              const value = values[f.key] ?? "";

              return (
                <label key={f.key} className={cn("group block rounded-[1.35rem] border border-slate-100 bg-slate-50/70 p-3 transition focus-within:border-violet-200 focus-within:bg-white focus-within:shadow-[0_16px_34px_rgba(124,58,237,0.08)]", isTextarea ? "sm:col-span-2" : "")}>
                  <span className="mb-1.5 block text-xs font-black text-slate-700 transition group-focus-within:text-violet-700">{f.label}</span>
                  {f.hint ? <span className="mb-2 block text-[11px] font-bold leading-5 text-slate-400">{f.hint}</span> : null}
                  {isTextarea ? (
                    <div className="relative">
                      <textarea
                        value={value}
                        maxLength={f.maxLength}
                        rows={f.key === "description" ? 5 : 3}
                        onChange={(e) => set(f.key, e.target.value)}
                        className="min-h-24 w-full resize-none rounded-[1.05rem] border border-transparent bg-white px-3 py-2.5 text-sm font-semibold leading-7 text-slate-700 outline-none ring-1 ring-slate-100 transition placeholder:text-slate-300 focus:ring-2 focus:ring-violet-200"
                      />
                      {f.maxLength ? <span className="pointer-events-none absolute bottom-2 left-3 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-black text-slate-400 shadow-sm ring-1 ring-slate-100">{value.length}/{f.maxLength}</span> : null}
                    </div>
                  ) : f.type === "select" ? (
                    <div className="relative">
                      <select
                        value={value}
                        onChange={(e) => set(f.key, e.target.value)}
                        className="h-12 w-full cursor-pointer appearance-none rounded-[1.05rem] border border-transparent bg-white px-3 pl-10 text-sm font-bold text-slate-800 outline-none ring-1 ring-slate-100 transition focus:ring-2 focus:ring-violet-200"
                      >
                        {(f.options ?? []).some((o) => o.value === "") ? null : <option value="">انتخاب کن</option>}
                        {(f.options ?? []).map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    </div>
                  ) : (
                    <input
                      value={value}
                      maxLength={f.maxLength}
                      onChange={(e) => set(f.key, e.target.value)}
                      className="h-12 w-full rounded-[1.05rem] border border-transparent bg-white px-3 text-sm font-bold text-slate-800 outline-none ring-1 ring-slate-100 transition placeholder:text-slate-300 focus:ring-2 focus:ring-violet-200"
                    />
                  )}
                </label>
              );
            })}
          </div>
        </div>

        <div className="relative border-t border-violet-100/70 bg-white/92 px-5 py-4 backdrop-blur-xl sm:px-6">
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <button type="button" onClick={() => onSave(values)} className="inline-flex h-12 items-center justify-center gap-2 rounded-[1.15rem] bg-gradient-to-l from-violet-700 to-purple-500 px-5 text-sm font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_22px_44px_rgba(124,58,237,0.28)]">
              <CheckCircle2 className="h-4 w-4" /> ذخیره تغییرات
            </button>
            <button type="button" onClick={onCancel} className="inline-flex h-12 items-center justify-center rounded-[1.15rem] border border-slate-200 bg-white px-5 text-sm font-black text-slate-600 transition hover:bg-slate-50 hover:text-slate-800">انصراف</button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

type InteractionCollectionTab = "all" | InteractionItem["entityType"];

function InteractionGrid({
  items,
  empty,
  onDelete,
  view,
  loading = false,
}: {
  items: InteractionItem[];
  empty: string;
  onDelete?: (item: InteractionItem) => Promise<void>;
  view: DashboardCollectionView;
  loading?: boolean;
}) {
  const [confirm, setConfirm] = useState<InteractionItem | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const keyOf = (item: InteractionItem) => `${item.entityType}:${item.slug}`;
  const perPage = view === "grid" ? 9 : 8;
  const collection = usePaginated(items, perPage);

  if (loading) return view === "grid" ? <CardGridSkeleton count={6} /> : <CardGridSkeleton count={4} compact />;
  if (items.length === 0) {
    return <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm font-bold text-slate-400">{empty}</p>;
  }

  const doDelete = async () => {
    if (!confirm || removing) return;
    const target = confirm;
    setRemoving(keyOf(target));
    try { await onDelete?.(target); setConfirm(null); }
    catch { /* Keep the modal open and allow retry. */ }
    finally { setRemoving(null); }
  };

  return (
    <>
      <div className={view === "grid" ? "grid items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3" : "space-y-3"}>
        {collection.pageItems.map((item) => {
          const key = keyOf(item);
          const href = `${DETAIL_PREFIX[item.entityType]}${encodeURIComponent(item.slug)}`;
          return (
            <div key={key} className={cn("group relative h-full transition-all duration-200 ease-out", removing === key && "opacity-75")}>
              <Link
                href={href}
                className={cn(
                  "border border-slate-100 bg-white text-right shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md",
                  view === "grid" ? "flex h-full min-h-[170px] flex-col rounded-3xl p-4" : "grid min-w-0 gap-3 rounded-2xl p-3 sm:grid-cols-[64px_minmax(0,1fr)_auto] sm:items-center sm:p-4",
                )}
              >
                <span className={cn("shrink-0 overflow-hidden bg-slate-100", view === "grid" ? "h-11 w-11 rounded-2xl" : "h-16 w-16 rounded-2xl")}>
                  {item.cover ? (
                    <ResilientImage src={item.cover} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="grid h-full w-full place-items-center bg-violet-50 text-xl" aria-hidden="true">{emojiFor(`${item.entityType}:${item.slug}`)}</span>
                  )}
                </span>
                <div className={cn("min-w-0 flex-1", view === "grid" && "mt-3")}>
                  <span className="inline-block rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-black text-violet-600">{ENTITY_LABEL[item.entityType]}</span>
                  <p className="mt-2 line-clamp-1 text-sm font-black text-slate-900 transition group-hover:text-violet-700">{item.title}</p>
                  <p className={cn("mt-1 line-clamp-2 text-xs font-bold leading-6 text-slate-500", view === "grid" && "min-h-[3rem]")}>{item.subtitle || item.category || "رواج"}</p>
                </div>
                <span className={cn("inline-flex items-center gap-1 text-[11px] font-black text-violet-600", view === "grid" ? "mt-auto pt-3" : "sm:justify-self-end")}>مشاهده <ArrowLeft className="h-3.5 w-3.5" /></span>
              </Link>
              {onDelete ? (
                <button
                  type="button"
                  onClick={(event) => { event.preventDefault(); event.stopPropagation(); setConfirm(item); }}
                  aria-label="حذف از داشبورد"
                  className="absolute left-2 top-2 z-10 grid h-8 w-8 place-items-center rounded-full border border-slate-100 bg-white/95 text-slate-400 shadow-sm transition hover:scale-110 hover:border-rose-200 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
      <Paginator page={collection.page} pageCount={collection.pageCount} onChange={collection.setPage} total={collection.total} perPage={perPage} />
      {confirm ? <ConfirmDeleteModal message={`«${confirm.title}» از این بخش داشبورد حذف شود؟`} onConfirm={() => { void doDelete(); }} onCancel={() => setConfirm(null)} busy={Boolean(removing)} /> : null}
    </>
  );
}

function InteractionDashboardPanel({
  source,
  removeType,
  title,
  subtitle,
  icon: Icon,
  tone,
  storageKey,
  empty,
}: {
  source: "saved" | "following";
  removeType: "save" | "follow";
  title: string;
  subtitle: string;
  icon: LucideIcon;
  tone: Tone;
  storageKey: string;
  empty: string;
}) {
  const { data, loading, loadError, reload, removeInteraction } = useMyInteractions();
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<InteractionCollectionTab>("all");
  const [view, setView] = usePersistentCollectionView(storageKey);
  const items = data[source];
  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fa-IR");
    return items.filter((item) => {
      if (activeTab !== "all" && item.entityType !== activeTab) return false;
      if (!normalizedQuery) return true;
      return [item.title, item.subtitle ?? "", item.category ?? "", ENTITY_LABEL[item.entityType]]
        .some((value) => value.toLocaleLowerCase("fa-IR").includes(normalizedQuery));
    });
  }, [activeTab, items, query]);

  const counts = {
    product: items.filter((item) => item.entityType === "product").length,
    need: items.filter((item) => item.entityType === "need").length,
    campaign: items.filter((item) => item.entityType === "campaign").length,
  };

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader eyebrow="پیگیری‌های من" title={title} subtitle={subtitle} icon={Icon} />
      <DashboardMetricCards items={[
        { label: title, value: toFa(items.length), detail: "همه موارد تو", icon: Icon, tone },
        { label: "محصول", value: toFa(counts.product), detail: "محصول", icon: Box, tone: "violet" },
        { label: "نیاز", value: toFa(counts.need), detail: "نیاز", icon: Lightbulb, tone: "orange" },
        { label: "همراهی", value: toFa(counts.campaign), detail: "همراهی", icon: Rocket, tone: "sky" },
      ]} />
      {loadError ? <p className="rounded-2xl border border-rose-100 bg-rose-50 p-4 text-xs font-bold text-rose-700">{loadError} <button type="button" onClick={() => void reload()} className="mr-3 min-h-11 cursor-pointer font-black underline">تلاش دوباره</button></p> : null}
      <SectionShell title={title} subtitle="تب «همه» تمام موارد را بدون گروه‌بندی نمایش می‌دهد." action="" icon={Icon}>
        <DashboardCollectionToolbar
          query={query}
          onQueryChange={setQuery}
          searchPlaceholder={`جست‌وجو در ${title}…`}
          tabs={[
            { value: "all", label: "همه", count: items.length },
            { value: "product", label: "محصول‌ها", count: counts.product },
            { value: "need", label: "نیازها", count: counts.need },
            { value: "campaign", label: "همراهی‌ها", count: counts.campaign },
          ]}
          activeTab={activeTab}
          onTabChange={(tab) => setActiveTab(tab as InteractionCollectionTab)}
          view={view}
          onViewChange={setView}
          resultCount={filteredItems.length}
          resultLabel="مورد"
        />
        <InteractionGrid
          key={`${activeTab}:${query}:${view}`}
          loading={loading}
          items={filteredItems}
          view={view}
          onDelete={(item) => removeInteraction(removeType, item)}
          empty={items.length ? "موردی مطابق جست‌وجو یا تب انتخاب‌شده پیدا نشد." : empty}
        />
      </SectionShell>
    </div>
  );
}

function SavedDashboardPanel() {
  return (
    <InteractionDashboardPanel
      source="saved"
      removeType="save"
      title="ذخیره‌شده‌ها"
      subtitle="محصول‌ها، نیازها و همراهی‌هایی که در رواج ذخیره کرده‌ای، یک‌جا جست‌وجو و مرتب می‌شوند."
      icon={Bookmark}
      tone="violet"
      storageKey="rawag-dashboard-saved-view"
      empty="هنوز چیزی ذخیره نکرده‌ای. از کارت هر محصول، نیاز یا همراهی دکمه ذخیره را بزن."
    />
  );
}

function FollowingDashboardPanel() {
  return (
    <InteractionDashboardPanel
      source="following"
      removeType="follow"
      title="دنبال‌شده‌ها"
      subtitle="محصول‌ها، نیازها و همراهی‌هایی که دنبال می‌کنی تا از آپدیت‌هایشان باخبر شوی."
      icon={Bell}
      tone="emerald"
      storageKey="rawag-dashboard-following-view"
      empty="هنوز چیزی را دنبال نمی‌کنی. از کارت یا صفحه هر محصول، نیاز یا همراهی دکمه دنبال کردن را بزن."
    />
  );
}

function RemindersDashboardPanel() {
  const { data, loading, loadError, reload, removeReminder } = useMyInteractions();
  const [confirm, setConfirm] = useState<ReminderItem | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = usePersistentCollectionView("rawag-dashboard-reminders-view");
  const filteredReminders = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fa-IR");
    if (!normalizedQuery) return data.reminders;
    return data.reminders.filter((reminder) => [reminder.title, reminder.subtitle ?? "", reminder.launchKey]
      .some((value) => value.toLocaleLowerCase("fa-IR").includes(normalizedQuery)));
  }, [data.reminders, query]);
  const perPage = view === "grid" ? 9 : 8;
  const collection = usePaginated(filteredReminders, perPage);

  const doDelete = async () => {
    if (!confirm || removing) return;
    const key = confirm.launchKey;
    setRemoving(key);
    try { await removeReminder(key); setConfirm(null); }
    catch { /* Keep the confirmation available for retry. */ }
    finally { setRemoving(null); }
  };

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow=""
        title="یادآوری‌های لانچ"
        subtitle="وقتی محصول در زمان اعلام‌شده به‌صورت عمومی رونمایی شود، رواج یک پیامک شامل نام محصول و لینک صفحه آن برای شماره تأییدشده حساب تو می‌فرستد. این یادآوری فقط برای اطلاع‌رسانی است؛ رزرو، خرید یا تعهد پرداخت نیست و تا پیش از ارسال می‌توانی هر زمان آن را لغو کنی."
        icon={CalendarCheck}
      />

      {loadError ? <p className="rounded-2xl border border-rose-100 bg-rose-50 p-4 text-xs font-bold text-rose-700">{loadError} <button type="button" onClick={() => void reload()} className="mr-3 min-h-11 cursor-pointer font-black underline">تلاش دوباره</button></p> : null}
      <SectionShell title="رونمایی‌های در انتظار" action="" icon={CalendarCheck}>
        <DashboardCollectionToolbar
          query={query}
          onQueryChange={(nextQuery) => { setQuery(nextQuery); collection.setPage(1); }}
          searchPlaceholder="جست‌وجو در نام محصول یا عنوان رونمایی…"
          tabs={[{ value: "all", label: "همه", count: data.reminders.length }]}
          activeTab="all"
          view={view}
          onViewChange={(nextView) => { setView(nextView); collection.setPage(1); }}
          resultCount={filteredReminders.length}
          resultLabel="یادآوری"
        />
        {loading ? (
          view === "grid" ? <CardGridSkeleton count={6} /> : <CardGridSkeleton count={4} compact />
        ) : filteredReminders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
            <p className="text-sm font-black text-slate-600">{data.reminders.length ? "یادآوری‌ای مطابق جست‌وجو پیدا نشد." : "هنوز برای رونمایی محصولی یادآوری فعال نکرده‌ای."}</p>
            {!data.reminders.length ? <p className="mt-2 text-xs font-bold leading-6 text-slate-400">در بخش رونمایی‌های آینده، دکمه «یادآوری لانچ» را بزن تا زمان انتشار محصول را از دست ندهی.</p> : null}
          </div>
        ) : (
          <>
            <div className={view === "grid" ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-3" : "space-y-3"}>
              {collection.pageItems.map((reminder) => (
                <article key={reminder.launchKey} className={cn(
                  "group relative overflow-hidden border border-orange-100 bg-orange-50/45 transition-all duration-200 ease-out",
                  view === "grid" ? "flex min-h-[190px] flex-col rounded-3xl p-4" : "flex items-center gap-3 rounded-2xl p-3 sm:p-4",
                  removing === reminder.launchKey && "opacity-75",
                )}>
                  <Link href={reminder.href} className={cn("min-w-0 flex flex-1", view === "grid" ? "flex-col" : "items-center gap-3")} aria-label={`مشاهده محصول ${reminder.title}`}>
                    <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white text-orange-500 ring-1 ring-orange-100">
                      {reminder.cover ? <RuntimeImage src={reminder.cover} alt="" className="h-full w-full object-cover" /> : <Bell className="h-5 w-5" />}
                    </span>
                    <div className={cn("min-w-0 flex-1", view === "grid" && "mt-3")}>
                      <p className="line-clamp-2 text-sm font-black leading-7 text-slate-900 transition group-hover:text-violet-700">{reminder.title}</p>
                      {reminder.subtitle ? <p className="mt-1 line-clamp-2 text-[11px] font-bold leading-6 text-slate-500">{reminder.subtitle}</p> : null}
                      <div className="mt-3 flex flex-wrap gap-2 text-[10px] font-black">
                        <span className="rounded-full bg-white px-2.5 py-1 text-orange-700 ring-1 ring-orange-100">یادآوری فعال</span>
                        <span className="rounded-full bg-white px-2.5 py-1 text-slate-500 ring-1 ring-slate-100">فعال‌شده در {faDate(reminder.createdAt)}</span>
                        {reminder.launchAt ? <span className="rounded-full bg-violet-50 px-2.5 py-1 text-violet-700 ring-1 ring-violet-100">رونمایی: {faDate(reminder.launchAt)}</span> : null}
                      </div>
                    </div>
                    <span className={cn("inline-flex items-center gap-1 text-[10px] font-black text-violet-700", view === "grid" ? "mt-auto pt-4" : "hidden sm:inline-flex")}><span>مشاهده محصول</span><ArrowLeft className="h-3.5 w-3.5" /></span>
                  </Link>
                  <button type="button" onClick={() => setConfirm(reminder)} aria-label={`لغو یادآوری ${reminder.title}`} title="لغو یادآوری" className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full border border-orange-100 bg-white text-slate-400 transition hover:scale-105 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-500", view === "grid" && "absolute left-3 top-3")}><Trash2 className="h-4 w-4" /></button>
                </article>
              ))}
            </div>
            <Paginator page={collection.page} pageCount={collection.pageCount} onChange={collection.setPage} total={collection.total} perPage={perPage} />
          </>
        )}
      </SectionShell>
      {confirm ? <ConfirmDeleteModal title="لغو یادآوری لانچ" confirmLabel="لغو یادآوری" message={`یادآوری رونمایی «${confirm.title}» لغو شود؟ پس از لغو، هنگام انتشار این محصول پیامکی دریافت نمی‌کنی.`} onConfirm={() => { void doDelete(); }} onCancel={() => setConfirm(null)} busy={Boolean(removing)} /> : null}
    </div>
  );
}

type ReferralData = {
  code: string;
  successful: number;
  pending: number;
  creditEarned: number;
  rewardPerInvite: number;
  friends: Array<{ name: string; status: "joined" | "pending"; joinedAt: string }>;
};

function InviteFriendsDashboardPanel() {
  const resource = useDashboardResource<ReferralData>("/api/me/referrals");
  const { data, loading } = resource;
  const [copied, setCopied] = useState(false);
  const [inviteTo, setInviteTo] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteNotice, setInviteNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const referralCode = data?.code ?? "------";
  const referralLink = data?.code ? `${getPublicSiteUrl()}/?ref=${encodeURIComponent(data.code)}` : "";
  const successful = data?.successful ?? 0;
  const pending = data?.pending ?? 0;
  const creditEarned = data?.creditEarned ?? 0;
  const friends = data?.friends ?? [];
  const rewardFa = (data?.rewardPerInvite ?? 5000).toLocaleString("fa-IR");

  // سطحِ معرف بر اساس تعداد دعوتِ موفق
  const tier = successful >= 15 ? { name: "طلایی", next: null as number | null, base: 15 } : successful >= 5 ? { name: "نقره‌ای", next: 15, base: 5 } : { name: "برنزی", next: 5, base: 0 };
  const progressPct = tier.next ? Math.min(100, Math.round(((successful - tier.base) / (tier.next - tier.base)) * 100)) : 100;
  const remaining = tier.next ? Math.max(0, tier.next - successful) : 0;

  const copyReferral = () => {
    if (!referralLink) return;
    navigator.clipboard?.writeText(referralLink).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const sendQuickInvite = async () => {
    const recipient = inviteTo.trim();
    if (!referralLink || !recipient || sendingInvite) return;

    setSendingInvite(true);
    setInviteNotice(null);
    try {
      const response = await dashboardFetch("/api/me/referrals/invite", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipient }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; message?: string; channel?: "email" | "sms" }
        | null;
      if (!response.ok || !payload?.ok) {
        throw new Error(payload?.message || "ارسال دعوت انجام نشد.");
      }

      setInviteTo("");
      setInviteNotice({
        tone: "success",
        text: payload.message || (payload.channel === "email" ? "ایمیل دعوت ارسال شد." : "پیامک دعوت ارسال شد."),
      });
    } catch (error) {
      setInviteNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "ارسال دعوت انجام نشد. کمی بعد دوباره تلاش کن.",
      });
    } finally {
      setSendingInvite(false);
    }
  };

  return (
    <div className="dashboard-panel-enter space-y-5">
      <DashboardLoadError message={resource.errorMessage} retry={resource.reload} />
      <section className="dashboard-card relative overflow-hidden p-4 sm:p-5 lg:p-7">
        <div className="pointer-events-none absolute -left-20 -top-24 h-56 w-56 rounded-full bg-violet-100/45 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 right-20 h-52 w-52 rounded-full bg-orange-100/40 blur-2xl" />

        <div className="relative">
          <div className="flex min-w-0 items-start gap-4 text-right">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[26px] bg-violet-50 text-violet-700 shadow-sm">
              <Share2 className="h-8 w-8" />
            </span>

            <div>
              <p className="mb-2 inline-flex rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700">معرفی رواج</p>
              <h1 className="text-3xl font-black leading-tight text-slate-950 sm:text-4xl">دعوت دوستان</h1>
              <p className="mt-3 max-w-3xl text-sm font-bold leading-8 text-slate-500">
                رواج را به آدم‌هایی معرفی کن که می‌توانند محصول بسازند، نیاز ثبت کنند یا از ایده‌های خوب حمایت کنند.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "دعوت موفق", value: toFa(successful), icon: Users, tone: "violet" as Tone },
          { label: "اعتبار (تومان)", value: creditEarned.toLocaleString("fa-IR"), icon: WalletCards, tone: "orange" as Tone },
          { label: "در انتظار", value: toFa(pending), icon: Send, tone: "sky" as Tone },
        ].map((item) => {
          const Icon = item.icon;
          const tone = toneClasses[item.tone];

          return (
            <div key={item.label} className="flex items-center justify-between gap-3 rounded-[1.5rem] border border-violet-100 bg-white/80 px-4 py-3 shadow-[0_6px_18px_rgba(76,29,149,0.03)] backdrop-blur-md">
              <div className="text-right">
                <p className="text-2xl font-black text-violet-700">{item.value}</p>
                <p className="mt-1 text-xs font-bold text-slate-400">{item.label}</p>
              </div>
              <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", tone.soft, tone.text)}>
                <Icon className="h-5 w-5" />
              </span>
            </div>
          );
        })}
      </section>

      <section className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="dashboard-card overflow-hidden p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-3 text-right">
            <span className="grid h-11 w-11 place-items-center rounded-[18px] bg-violet-50 text-violet-700">
              <Copy className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-950">لینک دعوت اختصاصی</h2>
              <p className="mt-1 text-xs font-bold text-slate-500">این لینک مخصوص توست. وقتی دوستت با آن عضو شود و پروفایلش را کامل کند، {rewardFa} تومان اعتبار هدیه می‌گیری. پاداش دعوت‌های موفق قبلی هم با همین مبلغ محاسبه می‌شود.</p>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[1.7rem] border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-white p-4">
            <div className="pointer-events-none absolute -left-20 top-4 h-40 w-40 rounded-full bg-violet-200/40 blur-2xl" />

            <div className="relative flex flex-col gap-4 xl:flex-row xl:items-center lg:justify-between">
              <div>
                <p className="text-xs font-black text-slate-500">کد دعوت</p>
                <p className="mt-1 text-3xl font-black tracking-[0.2em] text-violet-700" dir="ltr">{referralCode}</p>
              </div>

              <button
                type="button"
                onClick={copyReferral}
                disabled={!referralLink}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[20px] bg-violet-700 px-5 text-sm font-black text-white shadow-[0_8px_18px_rgba(124,58,237,0.14)] transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50 lg:w-auto"
              >
                <Copy className="h-4 w-4" />
                {copied ? "لینک کپی شد ✓" : "کپی لینک دعوت"}
              </button>
            </div>

            <div className="relative mt-4 rounded-[1.25rem] border border-violet-100 bg-white px-4 py-3">
              <p className="truncate text-left text-sm font-black text-slate-500" dir="ltr">{referralLink || (loading ? "در حال آماده‌سازی لینک…" : "—")}</p>
            </div>
          </div>
        </div>

        <aside className="dashboard-card p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-3 text-right">
            <span className="grid h-11 w-11 place-items-center rounded-[18px] bg-orange-50 text-orange-700">
              <Award className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-950">پاداش بعدی</h2>
              <p className="mt-1 text-xs font-bold text-slate-500">
                {tier.next ? `${toFa(remaining)} دعوت موفق دیگر تا سطح بعدی.` : "بالاترین سطح را داری 🎉"}
              </p>
            </div>
          </div>

          <div className="rounded-[1.5rem] bg-violet-50/75 p-4 text-center">
            <p className="text-xs font-black text-slate-500">سطح فعلی</p>
            <p className="mt-1 text-2xl font-black text-violet-700">{tier.name}</p>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-violet-700 transition-all duration-500" style={{ width: `${progressPct}%` }} />
            </div>
            <p className="mt-3 text-xs font-bold text-slate-500">
              {tier.next ? `${toFa(successful)} از ${toFa(tier.next)} دعوت موفق` : `${toFa(successful)} دعوت موفق`}
            </p>
          </div>
        </aside>
      </section>

      <section className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="dashboard-card p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-3 text-right">
            <span className="grid h-11 w-11 place-items-center rounded-[18px] bg-violet-50 text-violet-700">
              <Send className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-950">دعوت سریع</h2>
              <p className="mt-1 text-xs font-bold text-slate-500">شماره موبایل یا ایمیل را وارد کن؛ دعوت مستقیماً برای مخاطب ارسال می‌شود.</p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_170px]">
            <input
              dir="ltr"
              value={inviteTo}
              onChange={(e) => {
                setInviteTo(e.target.value);
                if (inviteNotice) setInviteNotice(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") void sendQuickInvite();
              }}
              placeholder="example@email.com یا 09123456789"
              className="h-[54px] rounded-[22px] border border-violet-100 bg-white px-4 text-left text-sm font-extrabold text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
            />
            <button
              type="button"
              onClick={sendQuickInvite}
              disabled={!referralLink || !inviteTo.trim() || sendingInvite}
              className="group relative h-[54px] overflow-hidden rounded-[22px] bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-black text-white shadow-[0_8px_20px_rgba(124,58,237,0.12)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
              <span className="relative inline-flex items-center gap-2">
                {sendingInvite ? "در حال ارسال…" : "ارسال دعوت"}
                {sendingInvite ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </span>
            </button>
          </div>
          {inviteNotice ? (
            <p className={cn("mt-3 text-xs font-black", inviteNotice.tone === "success" ? "text-emerald-600" : "text-rose-600")}>
              {inviteNotice.text}
            </p>
          ) : null}
        </div>

        <aside className="dashboard-card p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-3 text-right">
            <span className="grid h-11 w-11 place-items-center rounded-[18px] bg-emerald-50 text-emerald-700">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-950">آخرین دعوت‌ها</h2>
              <p className="mt-1 text-xs font-bold text-slate-500">خلاصه وضعیت دعوت‌های اخیر.</p>
            </div>
          </div>

          <div className="space-y-2">
            {loading ? (
              <p className="rounded-[1.15rem] border border-dashed border-violet-100 bg-white px-4 py-6 text-center text-xs font-bold text-slate-400">در حال بارگذاری…</p>
            ) : friends.length === 0 ? (
              <p className="rounded-[1.15rem] border border-dashed border-violet-100 bg-white px-4 py-6 text-center text-xs font-bold text-slate-400">هنوز کسی با لینک تو ثبت‌نام نکرده. لینک بالا را برای دوستانت بفرست.</p>
            ) : (
              friends.map((friend, i) => (
                <div key={`${friend.name}-${i}`} className="flex items-center justify-between gap-3 rounded-[1.15rem] border border-violet-100 bg-white p-3 text-right transition hover:bg-violet-50/25">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-black text-slate-950">{friend.name}</h3>
                    <p className="mt-1 text-[11px] font-bold text-slate-400">{new Date(friend.joinedAt).toLocaleDateString("fa-IR")}</p>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black", friend.status === "joined" ? "bg-emerald-50 text-emerald-600" : "bg-orange-50 text-orange-500")}>
                    {friend.status === "joined" ? "عضو شد" : "در انتظار تکمیل"}
                  </span>
                </div>
              ))
            )}
          </div>
        </aside>
      </section>
    </div>
  );
}


type RewardItem = {
  orderCode: string;
  gift: string;
  campaignTitle: string;
  campaignHref: string;
  amount: number;
  fulfillmentStatus: string;
  trackingCode?: string | null;
  createdAt: string;
};

type RewardCollectionTab = "all" | "ready" | "pending";

function RewardsDashboardPanel() {
  const resource = useDashboardResource<{ campaigns?: TrackedCampaign[] }>("/api/me/campaign-tracking", 15_000);
  const campaigns = resource.data?.campaigns;
  const loading = resource.loading;
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<RewardCollectionTab>("all");
  const [view, setView] = usePersistentCollectionView("rawag-dashboard-rewards-view", "list");

  // هر پرداخت موفق همراهی یک پاداش مستقل با کد هدیه خودش است.
  const rewards: RewardItem[] = (campaigns ?? []).flatMap((campaign) =>
    campaign.myPayments
      .filter((payment) => payment.success)
      .map((payment) => ({
        orderCode: payment.orderCode,
        gift: payment.title,
        campaignTitle: campaign.title,
        campaignHref: campaign.href,
        amount: payment.amount,
        fulfillmentStatus: payment.fulfillmentStatus,
        trackingCode: payment.trackingCode,
        createdAt: payment.createdAt,
      })),
  );
  const ready = rewards.filter((reward) => giftDeliveryDisplay(reward.fulfillmentStatus).done).length;
  const pending = rewards.length - ready;
  const filteredRewards = rewards.filter((reward) => {
    const done = giftDeliveryDisplay(reward.fulfillmentStatus).done;
    if (activeTab === "ready" && !done) return false;
    if (activeTab === "pending" && done) return false;
    const normalizedQuery = query.trim().toLocaleLowerCase("fa-IR");
    if (!normalizedQuery) return true;
    return [reward.gift, reward.campaignTitle, reward.orderCode, reward.trackingCode ?? ""]
      .some((value) => value.toLocaleLowerCase("fa-IR").includes(normalizedQuery));
  });
  const perPage = view === "grid" ? 8 : 7;
  const collection = usePaginated(filteredRewards, perPage);

  return (
    <div className="dashboard-panel-enter space-y-5">
      <DashboardLoadError message={resource.errorMessage} retry={resource.reload} />
      <TabPageHeader
        eyebrow="پاداش‌های من"
        title="پاداش‌ها"
        subtitle="هدیه‌ها و امتیازهای همراهی‌ها را با جست‌وجو، تب وضعیت و نمایش دلخواه مدیریت کن."
        icon={Gift}
      />
      <DashboardMetricCards
        items={[
          { label: "کل پاداش‌ها", value: toFa(rewards.length), detail: "هدیه", icon: Gift, tone: "violet" },
          { label: "آماده دریافت", value: toFa(ready), detail: "هدیه آماده", icon: CheckCircle2, tone: "emerald" },
          { label: "در انتظار", value: toFa(pending), detail: "در حال آماده‌سازی", icon: Clock, tone: "orange" },
        ]}
      />

      <SectionShell title="هدیه‌ها و امتیازهای ویژه تو" subtitle="تب «همه» تمام پاداش‌ها را بدون دسته‌بندی جداگانه نمایش می‌دهد." action="" icon={Gift}>
        <DashboardCollectionToolbar
          query={query}
          onQueryChange={(nextQuery) => { setQuery(nextQuery); collection.setPage(1); }}
          searchPlaceholder="جست‌وجو در نام هدیه، همراهی یا کد سفارش…"
          tabs={[
            { value: "all", label: "همه", count: rewards.length },
            { value: "ready", label: "آماده دریافت", count: ready },
            { value: "pending", label: "در انتظار", count: pending },
          ]}
          activeTab={activeTab}
          onTabChange={(tab) => { setActiveTab(tab as RewardCollectionTab); collection.setPage(1); }}
          view={view}
          onViewChange={(nextView) => { setView(nextView); collection.setPage(1); }}
          resultCount={filteredRewards.length}
          resultLabel="پاداش"
        />

        {loading ? (
          view === "grid" ? <CardGridSkeleton count={6} /> : <CardGridSkeleton count={4} compact />
        ) : rewards.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm font-bold text-slate-400">
            هنوز پاداشی نداری. پس از حمایت از یک همراهی دارای هدیه، پاداشت اینجا نمایش داده می‌شود.
          </p>
        ) : filteredRewards.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm font-bold text-slate-400">پاداشی مطابق جست‌وجو یا تب انتخاب‌شده پیدا نشد.</p>
        ) : (
          <>
            <div className={view === "grid" ? "grid items-stretch gap-3 md:grid-cols-2" : "space-y-3"}>
              {collection.pageItems.map((reward) => {
                const delivery = giftDeliveryDisplay(reward.fulfillmentStatus);
                return (
                  <article key={reward.orderCode} className={cn(
                    "rounded-2xl border border-violet-100 bg-white p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md",
                    view === "grid" ? "flex min-h-[230px] flex-col" : "flex flex-col gap-3 sm:flex-row sm:items-center",
                  )}>
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Gift className="h-6 w-6" /></span>
                    <div className={cn("min-w-0 flex-1", view === "grid" && "mt-3")}>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-black text-slate-900">{reward.gift}</p>
                        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black", delivery.cls)}>
                          {delivery.done ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                          {delivery.label}
                        </span>
                      </div>
                      <Link href={reward.campaignHref} className="mt-1 inline-block text-[11px] font-bold text-slate-400 transition hover:text-violet-700">از همراهی «{reward.campaignTitle}»</Link>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <GiftCodeChip code={reward.orderCode} />
                        <span className="text-[10.5px] font-black text-slate-400">{toFa(reward.amount)} تومان</span>
                        {reward.trackingCode ? <span className="text-[10.5px] font-black text-sky-600">رهگیری: {reward.trackingCode}</span> : null}
                      </div>
                    </div>
                    <Link href={`/payment/receipt?order=${encodeURIComponent(reward.orderCode)}`} aria-label="مشاهده رسید" className={cn("inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-violet-100 bg-violet-50 px-3 py-2 text-[11px] font-black text-violet-700 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-100", view === "grid" && "mt-auto self-start")}>
                      <ReceiptText className="h-4 w-4" /> رسید
                    </Link>
                  </article>
                );
              })}
            </div>
            <Paginator page={collection.page} pageCount={collection.pageCount} onChange={collection.setPage} total={collection.total} perPage={perPage} />
          </>
        )}
      </SectionShell>
    </div>
  );
}


type MyPayment = { orderCode: string; title: string; amount: number; status: string; method: string; purpose?: string; mock?: boolean; cardTransferId?: string | null; cardTransferStatus?: string | null; refundRequestable?: boolean; walletCashAmount?: number; walletBonusAmount?: number; gatewayAmount?: number; entityKind?: string | null; entityLabel?: string | null; entityName?: string | null; entityHref?: string | null; createdAt: string };

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  success: "پرداخت موفق",
  succeeded: "پرداخت موفق",
  paid: "پرداخت موفق",
  failed: "ناموفق",
  created: "در انتظار",
  pending: "در انتظار",
  pending_gateway: "در انتظار تأیید واریز",
  refunded: "بازگشت داده شد",
};
function paymentStatusFa(s: string) {
  return PAYMENT_STATUS_LABEL[s] ?? s;
}
function isPaymentSuccess(s: string) {
  return s === "success" || s === "succeeded" || s === "paid";
}
function paymentTone(s: string): Tone {
  if (isPaymentSuccess(s)) return "emerald";
  if (s === "failed") return "rose";
  if (s === "refunded") return "violet";
  return "orange";
}

type PaymentCollectionTab = "all" | "success" | "pending" | "failed" | "refunded" | "needs";

const EMPTY_PAYMENTS: MyPayment[] = [];

function PaymentsDashboardPanel() {
  const receiptResource = useDashboardResource<{ payments?: MyPayment[] }>("/api/me/payments", 5_000);
  const { loading, errorMessage } = receiptResource;
  const payments = receiptResource.data?.payments ?? EMPTY_PAYMENTS;
  const requestedPayment = useSearchParams().get("payment")?.trim() || null;
  const [highlight, setHighlight] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<PaymentCollectionTab>("all");
  const [refundBusy, setRefundBusy] = useState<string | null>(null);
  const [view, setView] = usePersistentCollectionView("rawag-dashboard-payments-view", "list");

  useEffect(() => scheduleEffectTask(() => {
    setHighlight(requestedPayment);
    if (requestedPayment) {
      setActiveTab("all");
      setQuery("");
    }
  }), [requestedPayment]);

  async function requestNeedRefund(orderCode: string) {
    if (refundBusy || !window.confirm("درخواست بررسی بازپرداخت ثبت شود؟ این اقدام وجه را خودکار به حساب تو برنمی‌گرداند.")) return;
    setRefundBusy(orderCode);
    try {
      const response = await dashboardFetch("/api/me/need-refund-requests", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderCode }),
      });
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || "ثبت درخواست بازپرداخت ناموفق بود.");
      const supportUrl = dashboardViewUrl(new URL(window.location.href), "support");
      showDashboardToast({ type: "info", title: "درخواست بازپرداخت ثبت شد", description: data.message || "برای پیگیری به پشتیبانی مراجعه کن.", actionLabel: "پیگیری درخواست", actionHref: supportUrl.pathname + supportUrl.search });
    } catch (cause) {
      showDashboardToast({ type: "error", title: "ثبت درخواست بازپرداخت ناموفق بود", description: cause instanceof Error ? cause.message : "دوباره تلاش کن." });
    } finally {
      setRefundBusy(null);
    }
  }

  const successful = payments.filter((payment) => isPaymentSuccess(payment.status));
  const supportPayments = successful.filter((payment) => payment.purpose !== "wallet_topup" && !payment.mock);
  const totalPaid = supportPayments.reduce((sum, payment) => sum + payment.amount, 0);
  const pendingCount = payments.filter((payment) => ["created", "pending", "pending_gateway"].includes(payment.status)).length;
  const needsCount = payments.filter((payment) => payment.purpose === "need_support").length;
  const failedCount = payments.filter((payment) => payment.status === "failed").length;
  const refundedCount = payments.filter((payment) => payment.status === "refunded").length;
  const filteredPayments = useMemo(() => payments.filter((payment) => {
    if (activeTab === "success" && !isPaymentSuccess(payment.status)) return false;
    if (activeTab === "pending" && !["created", "pending", "pending_gateway"].includes(payment.status)) return false;
    if (activeTab === "needs" && payment.purpose !== "need_support") return false;
    if (activeTab === "failed" && payment.status !== "failed") return false;
    if (activeTab === "refunded" && payment.status !== "refunded") return false;
    const normalizedQuery = query.trim().toLocaleLowerCase("fa-IR");
    if (!normalizedQuery) return true;
    return [payment.title, payment.orderCode, payment.method, payment.entityName ?? "", payment.entityLabel ?? "", paymentStatusFa(payment.status)]
      .some((value) => value.toLocaleLowerCase("fa-IR").includes(normalizedQuery));
  }), [activeTab, payments, query]);
  const perPage = view === "grid" ? 8 : 7;
  const collection = usePaginated(filteredPayments, perPage);
  const paymentPage = collection.page;
  const setPaymentPage = collection.setPage;

  useEffect(() => {
    if (!highlight || loading) return;
    const index = filteredPayments.findIndex((payment) => payment.orderCode === highlight);
    if (index < 0) return;
    const targetPage = Math.floor(index / perPage) + 1;
    if (paymentPage !== targetPage) {
      return scheduleEffectTask(() => setPaymentPage(targetPage));
    }
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`payment-${highlight}`)?.scrollIntoView({ behavior: "auto", block: "center" });
    });
    const timeout = window.setTimeout(() => setHighlight(null), 2600);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
    };
  }, [filteredPayments, highlight, loading, paymentPage, perPage, setPaymentPage]);

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="مالی و رسیدها"
        title="پرداخت‌ها و رسیدها"
        subtitle="پرداخت‌ها را براساس وضعیت فیلتر کن، در همه رسیدها جست‌وجو کن و نوع نمایش را تغییر بده."
        icon={CreditCard}
      />
      <DashboardMetricCards
        items={[
          { label: "کل پرداخت‌ها", value: toFa(payments.length), detail: `${toFa(successful.length)} موفق`, icon: CreditCard, tone: "violet" },
          { label: "مبلغ حمایت‌ها", value: toFa(totalPaid), detail: "تومان؛ پرداخت موفق و غیرآزمایشی", icon: WalletCards, tone: "emerald" },
          { label: "در انتظار", value: toFa(pendingCount), detail: "تراکنش در جریان", icon: Clock, tone: "orange" },
          { label: "ناموفق", value: toFa(failedCount), detail: "تراکنش ناموفق", icon: ShieldCheck, tone: "sky" },
        ]}
      />

      <SectionShell title="رسیدهای پرداخت" subtitle="تب «همه» تمام پرداخت‌ها را بدون دسته‌بندی جداگانه نمایش می‌دهد." action="" icon={CircleDollarSign}>
        <DashboardCollectionToolbar
          query={query}
          onQueryChange={(nextQuery) => { setQuery(nextQuery); collection.setPage(1); }}
          searchPlaceholder="جست‌وجو در عنوان، شماره پیگیری یا روش پرداخت…"
          tabs={[
            { value: "all", label: "همه", count: payments.length },
            { value: "success", label: "موفق", count: successful.length },
            { value: "pending", label: "در انتظار", count: pendingCount },
            { value: "failed", label: "ناموفق", count: failedCount },
            { value: "refunded", label: "بازگشت داده‌شده", count: refundedCount },
            { value: "needs", label: "حمایت از نیازها", count: needsCount },
          ]}
          activeTab={activeTab}
          onTabChange={(tab) => { setActiveTab(tab as PaymentCollectionTab); collection.setPage(1); }}
          view={view}
          onViewChange={(nextView) => { setView(nextView); collection.setPage(1); }}
          resultCount={filteredPayments.length}
          resultLabel="پرداخت"
        />

        {loading ? (
          view === "grid" ? <CardGridSkeleton count={6} /> : <CardGridSkeleton count={4} compact />
        ) : errorMessage && !receiptResource.data ? (
          <DashboardLoadError message={errorMessage} retry={receiptResource.reload} />
        ) : payments.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">هنوز پرداختی نداشته‌ای.</p>
        ) : filteredPayments.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm font-bold text-slate-400">پرداختی مطابق جست‌وجو یا تب انتخاب‌شده پیدا نشد.</p>
        ) : (
          <>
            <div className={view === "grid" ? "grid items-stretch gap-3 md:grid-cols-2" : "space-y-3"}>
              {collection.pageItems.map((payment) => {
                const tone = paymentTone(payment.status);
                const toneCls = tone === "emerald" ? "border-emerald-100 text-emerald-600" : tone === "rose" ? "border-rose-100 text-rose-500" : "border-orange-100 text-orange-500";
                return (
                  <article
                    key={payment.orderCode}
                    id={`payment-${payment.orderCode}`}
                    className={cn(
                      "group rounded-2xl border bg-white p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md",
                      view === "grid" ? "flex min-h-[210px] flex-col" : "flex flex-wrap items-center gap-3",
                      highlight === payment.orderCode ? "border-violet-400 ring-2 ring-violet-300" : "border-slate-100",
                    )}
                  >
                    <Link href={payment.entityHref ?? `/payment/receipt?order=${encodeURIComponent(payment.orderCode)}`} className={cn("min-w-0 flex-1", view === "grid" ? "flex flex-col" : "flex items-center gap-3")}>
                      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl border bg-slate-50", toneCls)}><Coins className="h-5 w-5" /></span>
                      <div className={cn("min-w-0 flex-1", view === "grid" && "mt-3")}>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-black text-slate-800 group-hover:text-violet-700">{payment.title}</p>
                          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-black", tone === "emerald" ? "bg-emerald-50 text-emerald-600" : tone === "rose" ? "bg-rose-50 text-rose-500" : "bg-orange-50 text-orange-500")}>{paymentStatusFa(payment.status)}</span>
                        </div>
                        <p className="mt-1 text-[11px] font-bold text-slate-400">{toFa(payment.amount)} تومان · {payment.method} · پیگیری {payment.orderCode}</p>
                        {(payment.walletBonusAmount ?? 0) + (payment.walletCashAmount ?? 0) > 0 ? <p className="mt-1 text-[10px] font-bold text-violet-500">کیف پول: {toFa((payment.walletBonusAmount ?? 0) + (payment.walletCashAmount ?? 0))} تومان{(payment.gatewayAmount ?? 0) > 0 ? ` · درگاه: ${toFa(payment.gatewayAmount ?? 0)} تومان` : ""}</p> : null}
                      </div>
                    </Link>
                    <Link href={payment.cardTransferId && payment.cardTransferStatus !== "approved" ? `/payment/card-to-card/${encodeURIComponent(payment.cardTransferId)}` : `/payment/receipt?order=${encodeURIComponent(payment.orderCode)}`} aria-label={payment.cardTransferId && payment.cardTransferStatus !== "approved" ? "پیگیری کارت‌به‌کارت" : "مشاهده رسید"} className={cn("inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-violet-100 bg-violet-50 px-3 py-2 text-[11px] font-black text-violet-700 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-100", view === "grid" && "mt-auto self-start")}>
                      <ReceiptText className="h-4 w-4" /> {payment.cardTransferId && payment.cardTransferStatus !== "approved" ? "پیگیری و ارسال رسید" : "رسید"}
                    </Link>
                    {payment.refundRequestable ? (
                      <button type="button" disabled={Boolean(refundBusy)} onClick={() => void requestNeedRefund(payment.orderCode)} className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-3 text-[11px] font-black text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50">
                        {refundBusy === payment.orderCode ? "در حال ثبت…" : "درخواست بازپرداخت"}
                      </button>
                    ) : null}
                  </article>
                );
              })}
            </div>
            <Paginator page={collection.page} pageCount={collection.pageCount} onChange={collection.setPage} total={collection.total} perPage={perPage} />
          </>
        )}
      </SectionShell>

      <WalletTransactionsReceiptPanel />
    </div>
  );
}


function BadgesDashboardPanel() {
  const { data, loading } = useMyInteractions();

  // امتیاز واقعی از فعالیت کاربر
  const points = data.voted.length * 5 + data.supported.length * 4 + data.following.length * 2 + data.saved.length * 1;
  const nextLevel = 100;
  const levelPct = Math.min(100, Math.round((points % nextLevel) / nextLevel * 100));

  const badges = [
    { title: "حامی فعال", target: 3, current: data.supported.length, icon: Award, tone: "violet" as Tone },
    { title: "رأی‌دهنده", target: 3, current: data.voted.length, icon: Star, tone: "orange" as Tone },
    { title: "دنبال‌کننده", target: 5, current: data.following.length, icon: Bell, tone: "emerald" as Tone },
    { title: "کاوشگر", target: 5, current: data.saved.length, icon: Bookmark, tone: "sky" as Tone },
  ];

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="رشد و مشارکت"
        title="امتیازها و نشان‌ها"
        subtitle="امتیاز و نشان‌های تو بر اساس فعالیت واقعی‌ات در رواج (حمایت، رأی، دنبال‌کردن و ذخیره) محاسبه می‌شوند."
        icon={Award}
      />

      <section className="grid items-start gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        <SectionShell title="امتیاز من" subtitle="بر اساس فعالیت واقعی تو." icon={Star}>
          <div className="rounded-[1.6rem] border border-violet-100 bg-violet-50/65 p-4 text-right">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-black text-slate-500">امتیاز کل</p>
                <p className="mt-1 text-4xl font-black leading-none text-violet-700">{loading ? "…" : toFa(points)}</p>
              </div>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-violet-700 shadow-sm">
                <Star className="h-6 w-6" />
              </span>
            </div>
            <div className="mb-3 flex items-center justify-between text-xs font-black text-slate-500">
              <span>سطح فعلی: {toFa(Math.floor(points / nextLevel) + 1)}</span>
              <span>{toFa(levelPct)}٪ تا سطح بعدی</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-violet-700 transition-all" style={{ width: `${levelPct}%` }} />
            </div>
          </div>
        </SectionShell>

        <SectionShell title="نشان‌های من" subtitle="با فعالیت بیشتر، نشان‌های بیشتری باز می‌شوند." icon={Award}>
          <div className="grid gap-3 sm:grid-cols-2">
            {badges.map((b) => {
              const earned = b.current >= b.target;
              const Icon = b.icon;
              return (
                <div key={b.title} className={cn("rounded-2xl border p-4 text-right", earned ? "border-violet-200 bg-violet-50/60" : "border-slate-100 bg-white")}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("grid h-10 w-10 place-items-center rounded-2xl", earned ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-400")}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-black", earned ? "bg-violet-100 text-violet-700" : "bg-slate-100 text-slate-400")}>
                      {earned ? "گرفته شد" : `${toFa(b.current)}/${toFa(b.target)}`}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-black text-slate-900">{b.title}</p>
                  <p className="mt-1 text-[11px] font-bold text-slate-500">{earned ? "این نشان را گرفته‌ای." : `${toFa(b.target - b.current)} مورد دیگر تا دریافت این نشان.`}</p>
                </div>
              );
            })}
          </div>
        </SectionShell>
      </section>
    </div>
  );
}

const NotificationsDashboardPanel = dynamic(
  () => import("./_components/NotificationCenterPanel").then((module) => module.NotificationsDashboardPanel),
  {
    ssr: false,
    loading: () => <div className="dashboard-card p-8 text-center text-sm font-black text-slate-400">در حال بارگذاری اعلان‌ها…</div>,
  },
);

const NotificationSettingsDashboardPanel = dynamic(
  () => import("./_components/NotificationCenterPanel").then((module) => module.NotificationSettingsDashboardPanel),
  {
    ssr: false,
    loading: () => <div className="dashboard-card p-8 text-center text-sm font-black text-slate-400">در حال بارگذاری تنظیمات اعلان…</div>,
  },
);

const AccountDashboardPanel = dynamic(() => import("./_components/AccountDashboardPanel"), {
  ssr: false,
  loading: () => <div className="dashboard-card p-8 text-center text-sm font-black text-slate-400">در حال بارگذاری تنظیمات حساب…</div>,
});


function LogoutConfirmModal({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/35 px-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      onClick={onClose}
    >
      <div
        className="dashboard-panel-enter w-full max-w-[420px] rounded-[32px] border border-rose-100 bg-white p-5 text-right shadow-[0_28px_90px_rgba(127,29,29,0.18)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-5 flex items-start gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <LogOut className="h-6 w-6" strokeWidth={2.35} />
          </span>

          <div className="min-w-0">
            <h2 id="logout-confirm-title" className="text-lg font-black text-slate-950">
              خروج از حساب؟
            </h2>
            <p className="mt-2 text-sm font-bold leading-7 text-slate-500">
              مطمئنی می‌خواهی از حساب کاربری خودت خارج شوی؟ برای ادامه باید دوباره وارد شوی.
            </p>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={onClose}
            className="h-12 cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 transition hover:bg-slate-50"
          >
            نه، بمانم
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-12 cursor-pointer rounded-2xl bg-rose-600 px-4 text-sm font-black text-white shadow-[0_16px_34px_rgba(225,29,72,0.20)] transition hover:-translate-y-0.5 hover:bg-rose-700"
          >
            بله، خارج شوم
          </button>
        </div>
      </div>
    </div>
  );
}


type TopbarNotif = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  entityType: "product" | "need" | "campaign" | null;
  entitySlug: string | null;
  discussionId: string | null;
  targetHref: string | null;
  read: boolean;
  createdAt: string;
};

function dashboardPaymentNotificationHref(targetHref: string | null | undefined): string | null {
  const raw = targetHref?.trim();
  if (!raw?.startsWith("/") || raw.startsWith("//")) return null;

  try {
    const parsed = new URL(raw, "https://ravaj.local");
    if (!["/payment/success", "/payment/failed", "/payment/receipt"].includes(parsed.pathname)) return null;
    const orderCode = parsed.searchParams.get("order")?.trim();
    return orderCode
      ? `/me?view=payments&payment=${encodeURIComponent(orderCode)}`
      : "/me?view=payments";
  } catch {
    return null;
  }
}

function notificationActionLabel(notification: TopbarNotif): string {
  const view = notificationViewKey(notification);
  if (view === "support") return "مشاهده تیکت پشتیبانی";
  if (view === "messages") return "مشاهده گفت‌وگو";
  if (view === "wallet") return "مشاهده کیف پول";
  if (view === "invite") return "مشاهده دعوت‌ها";
  if (view === "payments") return "مشاهده پرداخت‌ها و رسیدها";
  if (view === "badges") return "مشاهده پاداش‌ها و نشان‌ها";
  if (view === "reminders") return "مشاهده یادآورها";
  if (view === "campaign-tracking" || notification.entityType === "campaign") return "مشاهده همراهی";
  if (view === "products" || notification.entityType === "product") return "مشاهده محصول";
  if (view === "needs" || notification.entityType === "need") return "مشاهده نیاز یا ایده";
  return "مشاهده اعلان";
}

function DashboardTopbar({
  activeView,
  onOpenNav,
  onViewChange,
  onLogoutClick,
}: {
  activeView: DashboardView;
  onOpenNav: () => void;
  onViewChange: (view: DashboardView) => void;
  onLogoutClick: () => void;
}) {
  const router = useRouter();
  const [openPanel, setOpenPanel] = useState<"messages" | "notifications" | "profile" | null>(null);
  const [notifs, setNotifs] = useState<TopbarNotif[]>([]);
  const [unread, setUnread] = useState(0);
  const topbarRootRef = useRef<HTMLElement | null>(null);
  const notifSignatureRef = useRef("");
  const { user } = useCurrentUser();
  const userName = user?.name?.trim() || "رواجی";

  const closePanel = () => setOpenPanel(null);

  useEffect(() => {
    if (!openPanel) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && topbarRootRef.current?.contains(target)) return;
      setOpenPanel(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenPanel(null);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openPanel]);

  const navigateTo = (view: DashboardView) => {
    onViewChange(view);
    closePanel();
  };

  const normalizeUnreadNotifications = (items: TopbarNotif[] = []) => items
    .filter((item) => !item.read)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const publishNotificationSnapshot = useCallback((items: TopbarNotif[], count: number, force = false) => {
    const signature = `${count}:${items.map((item) => item.id).join(",")}`;
    if (!force && notifSignatureRef.current === signature) return;
    notifSignatureRef.current = signature;
    emitNotificationSync({ notifications: items, unread: count });
  }, []);

  const loadNotifications = useCallback(() => {
    return fetchDashboardJson<{ notifications?: TopbarNotif[]; unread?: number }>("/api/me/notifications")
      .then((data) => {
        const items = normalizeUnreadNotifications(data.notifications ?? []);
        const count = data.unread ?? items.length;
        setNotifs(items);
        setUnread(count);
        publishNotificationSnapshot(items, count);
        return data;
      })
      .catch(() => {
        setNotifs([]);
        setUnread(0);
        return null;
      });
  }, [publishNotificationSnapshot]);

  const notifyNotificationsChanged = (items = notifs, count = unread) => {
    publishNotificationSnapshot(items, count, true);
    window.dispatchEvent(new Event("ravaj:notifications-changed"));
  };

  useEffect(() => {
    let active = true;
    const load = () => {
      if (!active) return;
      void loadNotifications();
    };
    const cancelInitialLoad = scheduleEffectTask(load);
    window.addEventListener("ravaj:notifications-changed", load);
    const t = window.setInterval(load, 30000);
    return () => {
      active = false;
      cancelInitialLoad();
      window.removeEventListener("ravaj:notifications-changed", load);
      window.clearInterval(t);
    };
  }, [loadNotifications]);

  const openNotif = async (n: TopbarNotif) => {
    const nextNotifs = notifs.filter((x) => x.id !== n.id);
    const nextUnread = Math.max(0, unread - (n.read ? 0 : 1));
    setNotifs(nextNotifs);
    setUnread(nextUnread);
    publishNotificationSnapshot(nextNotifs, nextUnread, true);
    dashboardFetch("/api/me/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ids: [n.id] }),
    })
      .then(() => notifyNotificationsChanged(nextNotifs, nextUnread))
      .catch(() => {});

    const view = notificationViewKey(n);
    const paymentDashboardHref = dashboardPaymentNotificationHref(n.targetHref);
    if (paymentDashboardHref) {
      window.location.assign(paymentDashboardHref);
      return;
    }
    if (n.targetHref?.startsWith("/") && !n.targetHref.startsWith("//")) {
      navigateDashboardDestination(n.targetHref, router.push);
      return;
    }

    const entityHref = n.entityType && n.entitySlug
      ? `${n.entityType === "product" ? "/products/" : n.entityType === "need" ? "/needs/" : "/hamrahi/"}${encodeURIComponent(n.entitySlug)}`
      : null;

    if (view === "messages" && entityHref) {
      navigateDashboardDestination(
        n.discussionId
          ? `${entityHref}?discussion=${encodeURIComponent(n.discussionId)}#discussions`
          : entityHref,
        router.push,
      );
      return;
    }

    if ((view === "products" || view === "needs" || view === "campaign-tracking") && entityHref) {
      navigateDashboardDestination(entityHref, router.push);
      return;
    }

    if (view) {
      navigateTo(view);
      return;
    }

    if (entityHref) {
      navigateDashboardDestination(entityHref, router.push);
      return;
    }

    navigateTo("for-me");
  };

  const primaryNotification = notifs[0] ?? null;
  const primaryNotificationAction = primaryNotification
    ? notificationActionLabel(primaryNotification)
    : null;

  const dropdownBase =
    "ravaj-animate-dropdown-in fixed inset-x-3 top-[82px] z-[9991] max-h-[calc(100dvh-104px)] overflow-auto pointer-events-auto rounded-[24px] border border-violet-100 bg-white p-2 text-right shadow-[0_24px_70px_rgba(76,29,149,0.18)] sm:inset-x-auto sm:left-0 sm:top-[calc(100%+10px)]";

  const stopPanelEvent = (event: SyntheticEvent<HTMLElement>) => {
    event.stopPropagation();
    const nativeEvent = event.nativeEvent as Event & { stopImmediatePropagation?: () => void };
    nativeEvent.stopImmediatePropagation?.();
  };

  return (
    <header ref={topbarRootRef} className="sticky top-2 z-40 mx-auto w-full max-w-[1560px] px-2 sm:top-4 sm:px-5 md:px-6 xl:px-8">
      <div className="rounded-[24px] border border-violet-100/80 bg-white p-2 shadow-[0_14px_46px_rgba(76,29,149,0.07)] sm:rounded-[30px] sm:p-3 sm:shadow-[0_18px_70px_rgba(76,29,149,0.08)]">
        <div className="flex items-center justify-between gap-2 sm:gap-3" dir="rtl">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => navigateTo("products")}
              className="group relative hidden h-[56px] items-center gap-3 overflow-hidden rounded-[22px] bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#A855F7] px-6 text-[15px] font-black text-white shadow-[0_18px_40px_rgba(124,58,237,0.28)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_50px_rgba(124,58,237,0.35)] lg:flex"
            >
              <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.22),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
              <span className="relative z-10">ساخت جدید</span>
              <span className="relative z-10 grid h-10 w-10 place-items-center rounded-[16px] bg-white/18 backdrop-blur-sm transition-transform duration-300 group-hover:rotate-90 group-hover:bg-white/24">
                <Plus className="h-5 w-5" strokeWidth={2.7} />
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenNav}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 transition hover:bg-violet-100 sm:h-12 sm:w-12 lg:hidden"
              aria-label="باز کردن منو"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>

          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => navigateTo("messages")}
                className={cn(
                  "group relative grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-2xl border shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_14px_30px_rgba(124,58,237,0.12)] sm:h-12 sm:w-12",
                  activeView === "messages" ? "border-violet-200 bg-violet-50 text-violet-700 ring-4 ring-violet-100" : "border-slate-100 bg-slate-50 text-slate-700",
                )}
                aria-label="گفت‌وگوهای من"
              >
                <Inbox className="h-5 w-5" />
                <span className="pointer-events-none absolute -bottom-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-xl bg-slate-950 px-3 py-1.5 text-[11px] font-extrabold text-white opacity-0 shadow-lg transition group-hover:opacity-100 md:block">
                  گفت‌وگوهای من
                </span>
              </button>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  // بازکردن پنل چیزی را خوانده‌شده نمی‌کند؛ انتخاب خود اعلان یا دکمهٔ
                  // مرتبط با جدیدترین اعلان، همان مورد را می‌خواند و مورد بعدی را جلو می‌آورد.
                  setOpenPanel(openPanel === "notifications" ? null : "notifications");
                }}
                className={cn(
                  "group relative grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-2xl border shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_14px_30px_rgba(124,58,237,0.12)] sm:h-12 sm:w-12",
                  openPanel === "notifications" ? "border-violet-200 bg-violet-50 text-violet-700 ring-4 ring-violet-100" : "border-slate-100 bg-slate-50 text-slate-700",
                )}
                aria-label="مشاهده اعلان‌ها"
                aria-expanded={openPanel === "notifications"}
              >
                <Bell className="h-5 w-5" />
                {unread > 0 ? (
                  <>
                    <span className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
                    <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white ring-2 ring-white">{toFa(unread)}</span>
                  </>
                ) : null}
                <span className="pointer-events-none absolute -bottom-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-xl bg-slate-950 px-3 py-1.5 text-[11px] font-extrabold text-white opacity-0 shadow-lg transition group-hover:opacity-100 md:block">
                  اعلان‌ها
                </span>
              </button>

              {openPanel === "notifications" ? (
                <div
                  className={cn(dropdownBase, "sm:w-[330px]")}
                  onPointerDown={stopPanelEvent}
                  onMouseDown={stopPanelEvent}
                  onClick={stopPanelEvent}
                >
                  <div className="mb-2 flex items-center justify-between gap-2 rounded-[20px] bg-gradient-to-l from-violet-50 to-white p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-600">
                        <Bell className="h-[18px] w-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-black text-slate-800">اعلان‌ها</p>
                        <p className="mt-0.5 text-[11px] font-bold text-slate-500">
                          {unread > 0 ? `${toFa(unread)} اعلان خوانده‌نشده` : "همه را خوانده‌ای ✓"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {notifs.length === 0 ? (
                    <p className="rounded-[18px] border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs font-bold text-slate-400">
                      هنوز اعلان خوانده‌نشده‌ای نداری.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {notifs.slice(0, 8).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => openNotif(n)}
                          className={cn(
                            "flex w-full cursor-pointer items-start gap-3 rounded-[16px] p-3 text-right transition hover:bg-violet-50",
                            n.read ? "bg-white" : "bg-violet-50/60",
                          )}
                        >
                          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-600"><MessageCircle className="h-4.5 w-4.5" /></span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              {!n.read ? <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" /> : null}
                              <span className="line-clamp-1 text-[13px] font-black text-slate-800">{n.title}</span>
                            </span>
                            {n.body ? <span className="mt-0.5 line-clamp-1 block text-[11px] font-bold text-slate-500">{n.body}</span> : null}
                            <span className="mt-0.5 block text-[10px] font-bold text-slate-400">{faDate(n.createdAt)}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {primaryNotification && primaryNotificationAction ? (
                    <button
                      type="button"
                      onClick={() => void openNotif(primaryNotification)}
                      className="mt-2 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[18px] bg-violet-700 px-4 text-xs font-black text-white shadow-[0_12px_28px_rgba(109,40,217,0.18)] transition hover:-translate-y-0.5 hover:bg-violet-800"
                    >
                      {primaryNotificationAction}
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPanel(openPanel === "profile" ? null : "profile")}
                className={cn(
                  "flex h-11 shrink-0 items-center gap-2 rounded-2xl border bg-white px-2 shadow-sm transition-all duration-300 hover:border-violet-200 hover:bg-white hover:shadow-[0_14px_30px_rgba(124,58,237,0.10)] sm:h-auto sm:gap-3 sm:rounded-[24px] sm:px-3 sm:py-2",
                  openPanel === "profile" ? "border-violet-200 bg-white ring-4 ring-violet-100" : "border-slate-100",
                )}
                aria-label="منوی پروفایل"
                aria-expanded={openPanel === "profile"}
              >
                <ChevronDown className={cn("hidden h-4 w-4 text-slate-400 transition-transform duration-300 sm:block", openPanel === "profile" && "rotate-180 text-violet-700")} />
                <div className="hidden text-right sm:block">
                  <p className="max-w-[128px] truncate text-sm font-extrabold text-slate-800 lg:max-w-none">سلام، {userName}</p>
                  <p className="text-xs font-bold text-slate-400">حساب من</p>
                </div>
                <IdentityAvatar
                  avatar={user?.avatar}
                  name={userName}
                  plusBadge={user?.plusBadge === true}
                  className="h-9 w-9 sm:h-10 sm:w-10"
                  avatarClassName="rounded-2xl text-xs shadow-[0_10px_25px_rgba(124,58,237,0.18)] sm:text-sm"
                />
              </button>

              {openPanel === "profile" ? (
                <div
                  className={cn(dropdownBase, "sm:w-[280px]")}
                  onPointerDown={stopPanelEvent}
                  onMouseDown={stopPanelEvent}
                  onClick={stopPanelEvent}
                >
                  <div className="mb-2 rounded-[20px] bg-violet-50 p-3">
                    <p className="text-sm font-black text-slate-800">{userName}</p>
                    <p className="mt-1 text-xs font-bold text-slate-500" dir="ltr">{user?.maskedPhone ?? "داشبورد رواج"}</p>
                  </div>

                  {[
                    { title: "حساب و تنظیمات", desc: "پروفایل، امنیت و فعالیت اخیر", icon: Settings, view: "account" as DashboardView, tone: "violet" as Tone },
                    { title: "دعوت دوستان", desc: "لینک دعوت و پاداش معرفی", icon: Share2, view: "invite" as DashboardView, tone: "rose" as Tone },
                    { title: "پاداش‌ها", desc: "پاداش‌های قابل استفاده", icon: Gift, view: "rewards" as DashboardView, tone: "emerald" as Tone },
                  ].map((item) => (
                    <HeaderMenuRow key={item.title} item={item} onClick={() => navigateTo(item.view)} />
                  ))}

                  <Link
                    href="/me/public-profile"
                    onClick={() => closePanel()}
                    className="flex w-full items-center gap-3 rounded-[18px] px-3 py-3 text-right text-sm font-extrabold text-slate-700 no-underline transition hover:bg-violet-50 hover:text-violet-700"
                  >
                    <span className="grid h-9 w-9 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                      <Globe2 className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block">پروفایل عمومی من</span>
                      <span className="mt-0.5 block text-[10px] font-bold text-slate-400">صفحه شخصی، نمونه‌کار و لینک‌ها</span>
                    </span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      closePanel();
                      onLogoutClick();
                    }}
                    className="mt-2 flex w-full items-center gap-3 rounded-[18px] px-3 py-3 text-right text-sm font-extrabold text-rose-600 transition hover:bg-rose-50 hover:text-rose-700"
                  >
                    <span className="grid h-9 w-9 place-items-center rounded-2xl bg-rose-50 text-rose-600">
                      <LogOut className="h-4 w-4" />
                    </span>
                    خروج از حساب
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-2 lg:hidden">
          <button
            type="button"
            onClick={() => navigateTo("products")}
            className="group relative flex h-[50px] w-full items-center justify-center gap-3 overflow-hidden rounded-[20px] bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#A855F7] px-5 text-[14px] font-black text-white shadow-[0_14px_32px_rgba(124,58,237,0.22)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_22px_46px_rgba(124,58,237,0.30)] sm:mt-3 sm:h-[52px]"
          >
            <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
            <span className="relative z-10">ساخت جدید</span>
            <span className="relative z-10 grid h-9 w-9 place-items-center rounded-[14px] bg-white/18 backdrop-blur-sm transition-transform duration-300 group-hover:rotate-90 group-hover:bg-white/24">
              <Plus className="h-5 w-5" strokeWidth={2.7} />
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}


function HeaderMenuRow({
  item,
  onClick,
}: {
  item: { title: string; desc: string; icon: LucideIcon; tone: Tone };
  onClick: () => void;
}) {
  const Icon = item.icon;
  const tone = toneClasses[item.tone];

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-[18px] px-3 py-3 text-right text-sm font-extrabold text-slate-700 transition hover:bg-violet-50 hover:text-violet-700"
    >
      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-2xl", tone.soft, tone.text)}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{item.title}</span>
        <span className="mt-1 block truncate text-xs font-bold text-slate-400">{item.desc}</span>
      </span>
      <ArrowLeft className="h-4 w-4 text-violet-600 opacity-0 transition group-hover:-translate-x-1 group-hover:opacity-100" />
    </button>
  );
}


function DashboardSidebar({
  activeView,
  badges,
  onViewChange,
  onLogoutClick,
}: {
  activeView: DashboardView;
  badges: Record<string, number>;
  onViewChange: (view: DashboardView) => void;
  onLogoutClick: () => void;
}) {
  return (
    <aside className="fixed bottom-0 right-0 top-0 z-50 hidden w-[304px] p-3 lg:block xl:w-[320px]">
      <div className="h-[100dvh] min-h-0 max-h-full">
        <SidebarContent activeView={activeView} badges={badges} onViewChange={onViewChange} onLogoutClick={onLogoutClick} />
      </div>
    </aside>
  );
}

function MobileDrawer({
  open,
  activeView,
  badges,
  onViewChange,
  onClose,
  onLogoutClick,
}: {
  open: boolean;
  activeView: DashboardView;
  badges: Record<string, number>;
  onViewChange: (view: DashboardView) => void;
  onClose: () => void;
  onLogoutClick: () => void;
}) {
  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-[70] bg-slate-950/30 backdrop-blur-sm transition lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
      />

      <aside
        className={cn(
          "fixed bottom-0 right-0 top-0 z-[80] flex h-[100dvh] w-[88vw] max-w-[min(340px,calc(100vw-24px))] p-3 transition-transform duration-300 sm:p-4 lg:hidden",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <SidebarContent activeView={activeView} badges={badges} onViewChange={onViewChange} onClose={onClose} onLogoutClick={onLogoutClick} />
      </aside>
    </>
  );
}

function SidebarContent({
  activeView,
  badges,
  onViewChange,
  onClose,
  onLogoutClick,
}: {
  activeView: DashboardView;
  badges: Record<string, number>;
  onViewChange: (view: DashboardView) => void;
  onClose?: () => void;
  onLogoutClick: () => void;
}) {
  const router = useRouter();
  const activeGroupId = getSidebarGroupId(activeView);
  const [openGroupId, setOpenGroupId] = useState<SidebarGroupId | null>(activeGroupId);

  function selectHome() {
    setOpenGroupId(null);
    onViewChange("for-me");
    onClose?.();
  }

  function activateItem(item: NavItem) {
    if (item.href) {
      goToDashboardRoute(item.href, router.push);
      onClose?.();
      return;
    }
    onViewChange(item.id as DashboardView);
    onClose?.();
  }

  function selectDirect(item: NavItem) {
    setOpenGroupId(null);
    activateItem(item);
  }

  function selectGroup(group: SidebarNavGroup) {
    setOpenGroupId(group.id);
    activateItem(group.items[0]);
  }

  function toggleGroup(group: SidebarNavGroup) {
    setOpenGroupId((current) => (current === group.id ? null : group.id));
  }

  function selectChild(item: NavItem) {
    if (!item.href) {
      setOpenGroupId(getSidebarGroupId(item.id as DashboardView));
    }
    activateItem(item);
  }

  return (
    <aside
      dir="rtl"
      className="flex h-full min-h-0 max-h-full w-full flex-col overflow-hidden rounded-[24px] border border-violet-100/80 bg-white shadow-[0_24px_80px_rgba(76,29,149,0.10)] sm:rounded-[30px]"
    >
      <div className="shrink-0 px-5 pb-4 pt-5">
        <div className="flex items-start justify-between gap-3">
          <DashboardLogo />

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="group grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-slate-50 text-slate-600 transition hover:bg-rose-50 hover:text-rose-500 lg:hidden"
              aria-label="بستن منو"
            >
              <X className="h-5 w-5 transition-transform duration-300 group-hover:rotate-90" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="ravaj-sidebar-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-3.5 pb-4">
        <nav className="space-y-2 pt-1">
          <SidebarHomeButton item={sidebarHomeItem} active={activeView === "for-me"} onSelect={selectHome} />

          {sidebarGroups.map((group) => (
            <SidebarSubmenuGroup
              key={group.id}
              group={group}
              badges={badges}
              open={openGroupId === group.id}
              activeView={activeView}
              onSelectGroup={() => selectGroup(group)}
              onToggleGroup={() => toggleGroup(group)}
              onSelectChild={selectChild}
            />
          ))}

        </nav>

        <div className="my-3 h-px shrink-0 bg-violet-100/80" />

        <SidebarActionGrid
          activeView={activeView}
          badges={badges}
          onSelectSettings={() => selectDirect(sidebarAccountItem)}
          onSelectTickets={() => selectDirect({ id: "support", title: "پشتیبانی", icon: LifeBuoy })}
          onSelectInvite={() => selectDirect({ id: "invite", title: "دعوت دوستان", icon: Share2 })}
          onLogoutClick={onLogoutClick}
        />
      </div>
    </aside>
  );
}

function DashboardLogo() {
  return (
    <Link href="/" className="flex items-center gap-3 px-1" aria-label="رفتن به صفحه اصلی رواج">
      <span className="grid h-[54px] w-[54px] shrink-0 place-items-center overflow-hidden rounded-[20px] bg-white shadow-[0_14px_34px_rgba(124,58,237,0.16)] ring-1 ring-violet-100">
        <Image
          src="/images/brand/pwa-512.png"
          alt="نشان رواج"
          width={54}
          height={54}
          priority
          className="h-full w-full object-contain"
        />
      </span>

      <div className="min-w-0 text-right">
        <h2 className="text-[28px] font-black leading-none tracking-tight text-slate-950">رواج</h2>
        <p className="mt-2 whitespace-nowrap text-[12px] font-extrabold text-slate-500">داشبورد کاربری</p>
      </div>
    </Link>
  );
}

function RippleBadge({ value, active }: { value: string; active?: boolean }) {
  return (
    <span
      className={cn(
        "relative mr-1 grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1.5 text-[11px] font-black transition-all duration-300 group-hover:scale-105 group-hover:shadow-[0_0_0_8px_rgba(139,92,246,0.08)]",
        active
          ? "bg-white text-violet-700"
          : "bg-violet-100/70 text-violet-600 group-hover:bg-violet-100",
      )}
    >
      <span className="pointer-events-none absolute inset-0 rounded-full border border-violet-400 opacity-0 group-hover:animate-ping group-hover:opacity-60" />
      <span className="pointer-events-none absolute inset-0 rounded-full border border-violet-300 opacity-0 [animation-delay:220ms] group-hover:animate-ping group-hover:opacity-45" />
      <span className="relative z-10">{value}</span>
    </span>
  );
}

function SidebarHomeButton({
  item,
  active,
  onSelect,
}: {
  item: NavItem;
  active: boolean;
  onSelect: () => void;
}) {
  const Icon = item.icon;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "group relative flex h-[54px] w-full cursor-pointer items-center justify-between gap-2 overflow-visible rounded-[18px] px-3 text-right transition-all duration-300 ease-out",
        "before:absolute before:inset-y-3 before:right-0 before:w-1 before:rounded-full before:transition-all before:duration-300",
        active
          ? "border border-violet-200 bg-violet-100 text-violet-700 shadow-[0_12px_30px_rgba(124,58,237,0.14)] before:bg-violet-600"
          : "border border-transparent text-slate-500 before:bg-transparent hover:-translate-x-1 hover:border-violet-100 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_10px_26px_rgba(124,58,237,0.08)] hover:before:bg-violet-400",
      )}
    >
      <span className="flex min-w-0 flex-1 items-center gap-2.5">
        <span
          className={cn(
            "grid h-9 w-9 shrink-0 place-items-center rounded-[14px] transition-all duration-300 ease-out",
            active
              ? "bg-white text-violet-700 shadow-sm"
              : "bg-slate-50 text-slate-500 group-hover:scale-105 group-hover:bg-white group-hover:text-violet-700",
          )}
        >
          <Icon className="h-5 w-5" strokeWidth={2.35} />
        </span>

        <span className="min-w-0 flex-1 whitespace-nowrap text-[14px] font-black leading-none">{item.title}</span>
      </span>
    </button>
  );
}

function SidebarSubmenuGroup({
  group,
  badges,
  open,
  activeView,
  onSelectGroup,
  onToggleGroup,
  onSelectChild,
}: {
  group: SidebarNavGroup;
  badges: Record<string, number>;
  open: boolean;
  activeView: DashboardView;
  onSelectGroup: () => void;
  onToggleGroup: () => void;
  onSelectChild: (item: NavItem) => void;
}) {
  const Icon = group.icon;
  const comparableActiveView = sidebarComparableView(activeView);
  const hasActiveChild = group.items.some((item) => item.id === comparableActiveView);
  // مجموعِ بَجِ زیرآیتم‌ها روی خودِ گروه نمایش داده می‌شود (وقتی گروه بسته است هم دیده شود).
  const groupCount = group.items.reduce((sum, item) => sum + (badges[item.id] ?? 0), 0);

  return (
    <div>
      <div
        className={cn(
          "group relative flex h-[54px] w-full items-center justify-between gap-1 overflow-visible rounded-[18px] px-2 text-right transition-all duration-300 ease-out",
          "before:absolute before:inset-y-3 before:right-0 before:w-1 before:rounded-full before:transition-all before:duration-300",
          hasActiveChild
            ? "border border-violet-200 bg-violet-100 text-violet-700 shadow-[0_12px_30px_rgba(124,58,237,0.14)] before:bg-violet-600"
            : "border border-transparent text-slate-500 before:bg-transparent hover:-translate-x-1 hover:border-violet-100 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_10px_26px_rgba(124,58,237,0.08)] hover:before:bg-violet-400",
        )}
      >
        <button
          type="button"
          onClick={onSelectGroup}
          className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-[16px] px-1 text-right"
          aria-label={`باز کردن ${group.title}`}
        >
          <span
            className={cn(
              "grid h-9 w-9 shrink-0 place-items-center rounded-[14px] transition-all duration-300 ease-out",
              hasActiveChild
                ? "bg-white text-violet-700 shadow-sm"
                : "bg-slate-50 text-slate-500 group-hover:scale-105 group-hover:bg-white group-hover:text-violet-700",
            )}
          >
            <Icon className="h-5 w-5" strokeWidth={2.35} />
          </span>

          <span className="min-w-0 flex-1 whitespace-nowrap text-[14px] font-black leading-none">{group.title}</span>
        </button>

        <span className="flex shrink-0 items-center gap-1.5">
          {groupCount > 0 ? <RippleBadge value={toFa(groupCount)} active={hasActiveChild} /> : group.badge ? <RippleBadge value={group.badge} active={hasActiveChild} /> : null}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onToggleGroup();
            }}
            className={cn(
              "grid h-8 w-8 cursor-pointer place-items-center rounded-xl transition-all duration-300",
              open
                ? "bg-white text-violet-700 shadow-sm"
                : "text-slate-500 hover:bg-white hover:text-violet-700 hover:shadow-sm",
            )}
            aria-label={open ? `بستن زیرمنوی ${group.title}` : `باز کردن زیرمنوی ${group.title}`}
            aria-expanded={open}
          >
            <ChevronDown className={cn("h-4 w-4 shrink-0 transition duration-300", open && "rotate-180")} />
          </button>
        </span>
      </div>

      <div
        className={cn(
          "grid transition-all duration-300",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <div className="mr-5 mt-2 space-y-1.5 border-r border-violet-100 pr-2.5 pl-1">
            {group.items.map((child) => {
              const ChildIcon = child.icon;
              const active = comparableActiveView === child.id;

              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => onSelectChild(child)}
                  className={cn(
                    "group flex h-[44px] w-full cursor-pointer items-center justify-between rounded-[16px] px-3 text-right text-[13px] font-black transition-all duration-300",
                    active
                      ? "bg-violet-700 text-white"
                      : "text-slate-500 hover:-translate-x-0.5 hover:bg-violet-50 hover:text-violet-700",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn(
                        "grid h-8 w-8 shrink-0 place-items-center rounded-[13px] transition-all duration-300",
                        active
                          ? "bg-white/18 text-white"
                          : "bg-slate-50 text-slate-500 group-hover:bg-white group-hover:text-violet-700",
                      )}
                    >
                      <ChildIcon className="h-4 w-4" strokeWidth={2.35} />
                    </span>
                    <span className="min-w-0 flex-1 whitespace-nowrap text-[12.5px] leading-none">{child.title}</span>
                  </span>

                  {badges[child.id] ? (
                    <RippleBadge value={toFa(badges[child.id])} active={active} />
                  ) : child.badge ? (
                    <RippleBadge value={child.badge} active={active} />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}


function SidebarActionGrid({
  activeView,
  badges,
  onSelectSettings,
  onSelectTickets,
  onSelectInvite,
  onLogoutClick,
}: {
  activeView: DashboardView;
  badges: Record<string, number>;
  onSelectSettings: () => void;
  onSelectTickets: () => void;
  onSelectInvite: () => void;
  onLogoutClick: () => void;
}) {
  return (
    <div className="mt-auto shrink-0 pt-1">
      <div className="grid w-full grid-cols-2 gap-3">
        <SidebarActionTile icon={Settings} title="تنظیمات" active={activeView === "account"} onClick={onSelectSettings} tone="violet" />
        <SidebarActionTile icon={LifeBuoy} title="پشتیبانی" active={activeView === "support"} onClick={onSelectTickets} tone="emerald" badge={badges.support} />
        <SidebarActionTile icon={Share2} title="دعوت دوستان" active={activeView === "invite"} onClick={onSelectInvite} tone="orchid" badge={badges.invite} />
        <SidebarActionTile icon={LogOut} title="خروج" onClick={onLogoutClick} danger />
      </div>
    </div>
  );
}

type SidebarActionTone = "violet" | "emerald" | "orchid";

const sidebarActionTones: Record<
  SidebarActionTone,
  { baseText: string; hoverText: string; hoverBg: string; activeBg: string; activeSurface: string; activeBorder: string; iconBg: string; iconText: string; activeIcon: string }
> = {
  violet: {
    baseText: "text-slate-500",
    hoverText: "hover:text-violet-700",
    hoverBg: "hover:bg-violet-50/75",
    activeBg: "is-active border-violet-200 bg-violet-100 text-violet-800 shadow-[0_10px_24px_rgba(124,58,237,0.08)]",
    activeSurface: "#ede9fe",
    activeBorder: "#ddd6fe",
    iconBg: "bg-violet-50 group-hover:bg-violet-100/75",
    iconText: "text-violet-600 group-hover:text-violet-700",
    activeIcon: "bg-violet-200/80 text-violet-800 ring-1 ring-violet-200",
  },
  emerald: {
    baseText: "text-slate-500",
    hoverText: "hover:text-emerald-700",
    hoverBg: "hover:bg-emerald-50/75",
    activeBg: "is-active border-emerald-100 bg-emerald-50 text-emerald-800 shadow-[0_10px_24px_rgba(16,185,129,0.10)]",
    activeSurface: "#ecfdf5",
    activeBorder: "#d1fae5",
    iconBg: "bg-emerald-50 group-hover:bg-emerald-100/80",
    iconText: "text-emerald-600 group-hover:text-emerald-700",
    activeIcon: "bg-emerald-200/80 text-emerald-800 ring-1 ring-emerald-200",
  },
  orchid: {
    baseText: "text-slate-500",
    hoverText: "hover:text-fuchsia-700",
    hoverBg: "hover:bg-fuchsia-50/75",
    activeBg: "is-active border-fuchsia-100 bg-fuchsia-50 text-fuchsia-800 shadow-[0_10px_24px_rgba(192,38,211,0.10)]",
    activeSurface: "#fdf4ff",
    activeBorder: "#fae8ff",
    iconBg: "bg-fuchsia-50 group-hover:bg-fuchsia-100/80",
    iconText: "text-fuchsia-600 group-hover:text-fuchsia-700",
    activeIcon: "bg-fuchsia-200/80 text-fuchsia-800 ring-1 ring-fuchsia-200",
  },
};

function SidebarActionTile({
  icon: Icon,
  title,
  active,
  onClick,
  danger,
  tone = "violet",
  badge,
}: {
  icon: LucideIcon;
  title: string;
  active?: boolean;
  onClick?: () => void;
  danger?: boolean;
  tone?: SidebarActionTone;
  badge?: number;
}) {
  const current = sidebarActionTones[tone];
  const selected = Boolean(active && !danger);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? "page" : undefined}
      style={selected ? { backgroundColor: current.activeSurface, borderColor: current.activeBorder } : undefined}
      className={cn(
        "group relative flex h-[96px] w-full cursor-pointer flex-col items-start justify-between overflow-hidden rounded-[22px] border p-3 text-right transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200",
        danger
          ? "border-transparent bg-transparent text-rose-500 hover:-translate-y-0.5 hover:bg-rose-50/70 hover:text-rose-600 active:scale-[0.98]"
          : selected
            ? current.activeBg
            : cn("border-transparent bg-transparent", current.baseText, current.hoverBg, current.hoverText, "hover:-translate-y-0.5 active:scale-[0.98]"),
      )}
    >
      {badge ? (
        <span className="absolute left-2.5 top-2.5 z-20 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow-[0_4px_12px_rgba(244,63,94,0.35)]">
          {toFa(badge)}
        </span>
      ) : null}

      <span
        className={cn(
          "relative z-10 grid h-[37px] w-[37px] place-items-center rounded-[15px] transition-all duration-300 ease-out group-hover:-translate-y-0.5 group-hover:scale-[1.07]",
          danger
            ? "bg-rose-50 text-rose-500 group-hover:bg-rose-100/80"
            : selected ? current.activeIcon : cn(current.iconBg, current.iconText),
        )}
      >
        <Icon className="h-5 w-5" strokeWidth={2.35} />
      </span>

      <span className="relative z-10 max-w-full text-[12px] font-black leading-[1.45]">{title}</span>
    </button>
  );
}


function WelcomeHero({
  stats,
}: {
  stats: Array<{ label: string; value: string; icon: LucideIcon; tone: Tone }>;
}) {
  const { user } = useCurrentUser();
  const firstName = user?.name?.trim().split(" ")[0] || "رواجی";
  return (
    <section className="dashboard-card overflow-hidden p-4 sm:p-5 xl:p-6">
      <div className="grid items-center gap-5 xl:grid-cols-[280px_minmax(0,1fr)] xl:[direction:ltr] 2xl:grid-cols-[320px_minmax(0,1fr)]">
        <div className="relative mx-auto h-[180px] w-full max-w-[min(250px,calc(100vw-24px))] sm:h-[220px] sm:max-w-[290px] xl:mx-0 xl:h-[250px] xl:max-w-none 2xl:h-[280px]">
          <MascotImage />
        </div>

        <div dir="rtl" className="min-w-0 text-center xl:text-right">
          <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
            <Star className="h-4 w-4" />
            رواج، مخصوص تو
          </span>
          <h1 className="text-3xl font-black tracking-tight text-slate-950 sm:text-4xl xl:text-5xl">
            سلام {firstName} 👋
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm font-bold leading-7 text-slate-500 xl:mx-0">
            اینجا همه‌چیزِ مهم برای تو جمع شده.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
            {stats.map((item) => {
              const Icon = item.icon;
              const tone = toneClasses[item.tone];

              return (
                <div
                  key={item.label}
                  className="group min-w-0 rounded-[1.55rem] border border-violet-100/80 bg-white/82 p-3.5 shadow-[0_12px_30px_rgba(76,29,149,0.035)] transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-white hover:shadow-[0_16px_38px_rgba(76,29,149,0.06)]"
                >
                  <div className="flex min-w-0 items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-[1.05rem] transition group-hover:scale-105 sm:h-12 sm:w-12 sm:rounded-[1.15rem]", tone.soft, tone.text)}>
                        <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                      </span>

                      <div className="min-w-0 text-right">
                        <p className="truncate text-sm font-black text-slate-700">{item.label}</p>
                        <p className="mt-1 truncate text-[11px] font-bold text-slate-400">تا این لحظه</p>
                      </div>
                    </div>

                    <p className={cn("shrink-0 text-2xl font-black leading-none sm:text-3xl", tone.text)}>{item.value}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}


function ProfileProgress({ large = false }: { large?: boolean }) {
  const { user } = useCurrentUser();
  const profileProgress = user?.profileCompletion ?? 0;

  return (
    <div className={cn("dashboard-card", large ? "p-6 lg:p-7" : "p-4")}>
      <div className="mb-5 flex items-center justify-between">
        <h3 className={cn("font-black text-slate-950", large ? "text-xl" : "text-sm")}>پروفایل من</h3>
        <User className={cn("text-slate-400", large ? "h-6 w-6" : "h-5 w-5")} />
      </div>

      <div className={cn("flex items-center", large ? "gap-5" : "gap-4")}>
        <div
          className={cn(
            "grid shrink-0 place-items-center rounded-full p-2",
            large ? "h-28 w-28" : "h-20 w-20",
          )}
          style={{
            background: `conic-gradient(#7c3aed 0 ${profileProgress}%, #ede9fe ${profileProgress}% 100%)`,
          }}
          aria-label={`تکمیل پروفایل ${profileProgress} درصد`}
        >
          <div
            className={cn(
              "grid place-items-center rounded-full bg-white font-black text-violet-700 shadow-[inset_0_0_0_1px_rgba(237,233,254,0.9)]",
              large ? "h-[88px] w-[88px] text-xl" : "h-16 w-16 text-sm",
            )}
          >
            {profileProgress}٪
          </div>
        </div>

        <div className="min-w-0">
          <p className={cn("font-black text-slate-950", large ? "text-lg" : "text-sm")}>پروفایل شما {profileProgress}٪ کامل است</p>
          <p className={cn("mt-2 leading-7 text-slate-500", large ? "text-sm" : "text-xs")}>تکمیل پروفایل اعتماد بیشتری برای محصولات و همراهی‌هایت می‌سازد.</p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => goToDashboardView("account")}
        className={cn("mt-6 w-full rounded-2xl bg-violet-50 px-4 font-black text-violet-700 transition hover:bg-violet-100", large ? "py-3 text-sm" : "py-2 text-xs")}
      >
        مشاهده و تکمیل پروفایل
      </button>
    </div>
  );
}


